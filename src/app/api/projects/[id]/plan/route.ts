import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Scene Planning Engine
 * Uses Claude AI to split a script into scenes with metadata:
 * - Scene splits (word ranges)
 * - Visual type per scene
 * - Entity extraction
 * - Location extraction
 * - Mood detection
 */

interface ScenePlan {
  scene: number;
  startWord: number;
  endWord: number;
  text: string;
  visualType: string;
  entities: string[];
  locations: string[];
  mood: string;
  searchQueries: string[];
}

const VISUAL_TYPES = ["PHOTO", "VIDEO", "MAP", "DOCUMENT", "STAT_CARD", "ANIMATION"];

async function planScenesWithAI(title: string, script: string): Promise<ScenePlan[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    // Fallback: algorithmic scene planning
    return algorithmicScenePlanning(title, script);
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 4096,
        messages: [
          {
            role: "user",
            content: `You are a video scene planning AI. Given a script, split it into scenes and provide metadata for each.

Title: ${title}

Script:
${script}

Return ONLY valid JSON array with this structure:
[
  {
    "scene": 1,
    "startWord": 1,
    "endWord": 32,
    "text": "the text for this scene",
    "visualType": "PHOTO|VIDEO|MAP|DOCUMENT|STAT_CARD|ANIMATION",
    "entities": ["Person Name", "Organization"],
    "locations": ["City", "Country"],
    "mood": "suspense|historical|dark|uplifting|neutral|dramatic|informative",
    "searchQueries": ["query1", "query2", "query3"]
  }
]

Rules:
- Each scene should be 20-40 words
- visualType must be one of: PHOTO, VIDEO, MAP, DOCUMENT, STAT_CARD, ANIMATION
- Choose MAP when locations are mentioned prominently
- Choose STAT_CARD for statistics or numbers
- Choose DOCUMENT for quotes or text references
- Extract all named entities (people, organizations, events)
- Extract all locations mentioned
- Provide 2-3 search queries that would find relevant footage/images
- The mood should reflect the emotional tone of the scene
- startWord and endWord are 1-indexed positions in the script`,
          },
        ],
      }),
    });

    if (!response.ok) {
      console.error("Claude API error:", await response.text());
      return algorithmicScenePlanning(title, script);
    }

    const data = await response.json();
    const content = data.content[0]?.text || "";

    // Extract JSON from response
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return algorithmicScenePlanning(title, script);
    }

    const scenes: ScenePlan[] = JSON.parse(jsonMatch[0]);
    return scenes;
  } catch (error) {
    console.error("Scene planning AI error:", error);
    return algorithmicScenePlanning(title, script);
  }
}

function algorithmicScenePlanning(title: string, script: string): ScenePlan[] {
  const words = script.trim().split(/\s+/);
  const totalWords = words.length;
  const targetSceneLength = 30; // words per scene
  const numScenes = Math.max(1, Math.ceil(totalWords / targetSceneLength));
  const scenes: ScenePlan[] = [];

  for (let i = 0; i < numScenes; i++) {
    const startWord = i * targetSceneLength + 1;
    const endWord = Math.min((i + 1) * targetSceneLength, totalWords);
    const sceneWords = words.slice(startWord - 1, endWord);
    const text = sceneWords.join(" ");

    // Basic entity extraction (capitalized words)
    const entities = text.match(/[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g) || [];
    
    // Basic location detection
    const locationKeywords = ["street", "city", "town", "avenue", "park", "bridge", "river", "mountain"];
    const locations = entities.filter((e) =>
      locationKeywords.some((k) => text.toLowerCase().includes(k))
    );

    // Determine visual type based on content
    let visualType = "PHOTO";
    if (text.match(/\d+%|\$[\d,]+|million|billion|thousand/i)) {
      visualType = "STAT_CARD";
    } else if (locations.length > 0 || text.match(/located|geography|map|north|south|east|west/i)) {
      visualType = "MAP";
    } else if (text.match(/said|quote|according|statement|letter|document/i)) {
      visualType = "DOCUMENT";
    } else if (i % 3 === 0) {
      visualType = "VIDEO";
    }

    // Mood detection
    let mood = "neutral";
    if (text.match(/murder|kill|death|dark|crime|blood/i)) mood = "dark";
    else if (text.match(/history|century|ancient|era|period/i)) mood = "historical";
    else if (text.match(/secret|mystery|unknown|hidden|suspicious/i)) mood = "suspense";
    else if (text.match(/success|win|achieve|grow|hope|positive/i)) mood = "uplifting";
    else if (text.match(/dramatic|explosive|shocking|incredible/i)) mood = "dramatic";

    // Generate search queries
    const searchQueries = [
      `${title} ${entities[0] || ""}`.trim(),
      sceneWords.slice(0, 5).join(" "),
      `${visualType.toLowerCase()} ${entities.join(" ")}`.trim(),
    ].filter(Boolean);

    scenes.push({
      scene: i + 1,
      startWord,
      endWord,
      text,
      visualType,
      entities: [...new Set(entities)].slice(0, 5),
      locations: [...new Set(locations)].slice(0, 3),
      mood,
      searchQueries,
    });
  }

  return scenes;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const project = await prisma.project.findFirst({
      where: { id, userId: user.id },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (!project.script) {
      return NextResponse.json({ error: "Project has no script" }, { status: 400 });
    }

    // Plan scenes
    const scenePlans = await planScenesWithAI(project.title, project.script);

    // Delete existing scenes
    await prisma.scene.deleteMany({ where: { projectId: id } });

    // Create scenes in database
    const createdScenes = await Promise.all(
      scenePlans.map((plan) =>
        prisma.scene.create({
          data: {
            projectId: id,
            sceneNumber: plan.scene,
            text: plan.text,
            startWord: plan.startWord,
            endWord: plan.endWord,
            visualType: plan.visualType as any,
            entities: plan.entities,
            locations: plan.locations,
            mood: plan.mood,
            metadata: {
              searchQueries: plan.searchQueries,
            },
          },
        })
      )
    );

    // Update project status
    await prisma.project.update({
      where: { id },
      data: { status: "PLANNING" },
    });

    return NextResponse.json({
      scenes: createdScenes,
      count: createdScenes.length,
    });
  } catch (error) {
    console.error("Scene planning error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
