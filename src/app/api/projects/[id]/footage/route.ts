import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Visual Intelligence Engine
 * - Searches multiple sources for assets (YouTube, Envato, Vecteezy, Google Images)
 * - Generates search queries from scene metadata
 * - Ranks assets by relevance, quality, and entity match
 * - Falls back to AI generation (Google Veo) when no suitable asset found
 */

interface AssetResult {
  url: string;
  thumbnailUrl: string;
  source: string;
  type: string;
  relevanceScore: number;
  qualityScore: number;
  entityMatchScore: number;
  duration?: number;
  width?: number;
  height?: number;
  name?: string;
}

interface SceneAssetMatch {
  sceneId: string;
  sceneNumber: number;
  assets: AssetResult[];
  selectedAsset: AssetResult | null;
  strategy: string;
}

async function searchYouTube(query: string): Promise<AssetResult[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return [];

  try {
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=5&key=${apiKey}`
    );

    if (!response.ok) return [];
    const data = await response.json();

    return (data.items || []).map((item: any) => ({
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
      thumbnailUrl: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
      source: "YOUTUBE",
      type: "VIDEO",
      relevanceScore: 70,
      qualityScore: 80,
      entityMatchScore: 60,
      name: item.snippet.title,
    }));
  } catch {
    return [];
  }
}

async function searchGoogleImages(query: string): Promise<AssetResult[]> {
  const apiKey = process.env.GOOGLE_CUSTOM_SEARCH_KEY;
  const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
  if (!apiKey || !searchEngineId) return [];

  try {
    const response = await fetch(
      `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(query)}&searchType=image&num=5&imgSize=large`
    );

    if (!response.ok) return [];
    const data = await response.json();

    return (data.items || []).map((item: any) => ({
      url: item.link,
      thumbnailUrl: item.image?.thumbnailLink || item.link,
      source: "GOOGLE_IMAGES",
      type: "IMAGE",
      relevanceScore: 75,
      qualityScore: 70,
      entityMatchScore: 65,
      width: item.image?.width,
      height: item.image?.height,
      name: item.title,
    }));
  } catch {
    return [];
  }
}

async function searchEnvato(query: string): Promise<AssetResult[]> {
  const apiKey = process.env.ENVATO_API_KEY;
  if (!apiKey) return [];

  try {
    const response = await fetch(
      `https://api.envato.com/v1/discovery/search/search/item?term=${encodeURIComponent(query)}&site=videohive&page_size=5`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );

    if (!response.ok) return [];
    const data = await response.json();

    return (data.matches || []).map((item: any) => ({
      url: item.url,
      thumbnailUrl: item.previews?.landscape_preview?.landscape_url || "",
      source: "ENVATO",
      type: "VIDEO",
      relevanceScore: 85,
      qualityScore: 90,
      entityMatchScore: 70,
      name: item.name,
    }));
  } catch {
    return [];
  }
}

async function searchVecteezy(query: string): Promise<AssetResult[]> {
  const apiKey = process.env.VECTEEZY_API_KEY;
  if (!apiKey) return [];

  try {
    const response = await fetch(
      `https://api.vecteezy.com/v1/resources?query=${encodeURIComponent(query)}&type=photo&per_page=5`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );

    if (!response.ok) return [];
    const data = await response.json();

    return (data.data || []).map((item: any) => ({
      url: item.url,
      thumbnailUrl: item.thumbnail || item.url,
      source: "VECTEEZY",
      type: "IMAGE",
      relevanceScore: 75,
      qualityScore: 85,
      entityMatchScore: 60,
      name: item.title,
    }));
  } catch {
    return [];
  }
}

async function generateWithVeo(prompt: string): Promise<AssetResult | null> {
  const apiKey = process.env.GOOGLE_VEO_API_KEY;
  if (!apiKey) return null;

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/veo-2.0-generate-001:predictLongRunning",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: {
            aspectRatio: "16:9",
            durationSeconds: 5,
          },
        }),
      }
    );

    if (!response.ok) return null;
    const data = await response.json();

    return {
      url: data.predictions?.[0]?.videoUri || "",
      thumbnailUrl: "",
      source: "AI_GENERATED",
      type: "VIDEO",
      relevanceScore: 95,
      qualityScore: 80,
      entityMatchScore: 90,
      duration: 5,
      name: `AI Generated: ${prompt.slice(0, 50)}`,
    };
  } catch {
    return null;
  }
}

function generateSearchQueries(scene: any): string[] {
  const queries: string[] = [];
  const metadata = scene.metadata as any;

  // Use pre-generated search queries from planning
  if (metadata?.searchQueries) {
    queries.push(...metadata.searchQueries);
  }

  // Generate additional queries from entities
  const entities = scene.entities as string[] || [];
  const locations = scene.locations as string[] || [];

  if (entities.length > 0) {
    queries.push(entities[0]);
    if (locations.length > 0) {
      queries.push(`${entities[0]} ${locations[0]}`);
    }
  }

  if (locations.length > 0) {
    queries.push(`${locations[0]} aerial view`);
  }

  // Add text-based query
  const textWords = scene.text.split(/\s+/).slice(0, 5).join(" ");
  queries.push(textWords);

  return [...new Set(queries)].slice(0, 5);
}

function rankAssets(assets: AssetResult[], scene: any): AssetResult[] {
  const entities = (scene.entities as string[] || []).map((e: string) => e.toLowerCase());
  const locations = (scene.locations as string[] || []).map((l: string) => l.toLowerCase());

  return assets.map((asset) => {
    let entityMatchScore = asset.entityMatchScore;
    const assetName = (asset.name || "").toLowerCase();

    // Boost score if asset name contains entities
    for (const entity of entities) {
      if (assetName.includes(entity)) {
        entityMatchScore = Math.min(100, entityMatchScore + 20);
      }
    }

    // Boost score if asset name contains locations
    for (const location of locations) {
      if (assetName.includes(location)) {
        entityMatchScore = Math.min(100, entityMatchScore + 15);
      }
    }

    const overallScore = (asset.relevanceScore + asset.qualityScore + entityMatchScore) / 3;

    return {
      ...asset,
      entityMatchScore,
      relevanceScore: Math.round(overallScore),
    };
  }).sort((a, b) => b.relevanceScore - a.relevanceScore);
}

function selectStrategy(visualType: string): string {
  switch (visualType) {
    case "PHOTO": return "image_search";
    case "VIDEO": return "video_search";
    case "MAP": return "map_generation";
    case "DOCUMENT": return "text_overlay";
    case "STAT_CARD": return "stat_generation";
    case "ANIMATION": return "animation_template";
    default: return "image_search";
  }
}

async function findAssetsForScene(scene: any): Promise<SceneAssetMatch> {
  const queries = generateSearchQueries(scene);
  const strategy = selectStrategy(scene.visualType);
  let allAssets: AssetResult[] = [];

  // Search across all sources in parallel
  for (const query of queries.slice(0, 3)) {
    const [youtube, google, envato, vecteezy] = await Promise.all([
      strategy === "video_search" ? searchYouTube(query) : Promise.resolve([]),
      searchGoogleImages(query),
      strategy === "video_search" ? searchEnvato(query) : Promise.resolve([]),
      searchVecteezy(query),
    ]);

    allAssets.push(...youtube, ...google, ...envato, ...vecteezy);
  }

  // Rank all found assets
  const rankedAssets = rankAssets(allAssets, scene);

  // Select best asset or fall back to AI generation
  let selectedAsset: AssetResult | null = rankedAssets[0] || null;

  if (!selectedAsset || selectedAsset.relevanceScore < 50) {
    // AI generation fallback
    const generationPrompt = `${scene.text.slice(0, 100)}, ${scene.mood} mood, cinematic, high quality`;
    const generated = await generateWithVeo(generationPrompt);
    if (generated) {
      selectedAsset = generated;
      rankedAssets.unshift(generated);
    }
  }

  return {
    sceneId: scene.id,
    sceneNumber: scene.sceneNumber,
    assets: rankedAssets.slice(0, 5),
    selectedAsset,
    strategy,
  };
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
      include: {
        scenes: { orderBy: { sceneNumber: "asc" } },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (project.scenes.length === 0) {
      return NextResponse.json({ error: "No scenes found. Run scene planning first." }, { status: 400 });
    }

    // Find assets for each scene
    const sceneMatches: SceneAssetMatch[] = [];

    for (const scene of project.scenes) {
      const match = await findAssetsForScene(scene);
      sceneMatches.push(match);

      // Save selected asset to database
      if (match.selectedAsset) {
        await prisma.asset.create({
          data: {
            sceneId: scene.id,
            type: match.selectedAsset.type as any,
            source: match.selectedAsset.source as any,
            url: match.selectedAsset.url,
            thumbnailUrl: match.selectedAsset.thumbnailUrl,
            name: match.selectedAsset.name,
            duration: match.selectedAsset.duration,
            width: match.selectedAsset.width,
            height: match.selectedAsset.height,
            relevanceScore: match.selectedAsset.relevanceScore,
            qualityScore: match.selectedAsset.qualityScore,
            entityMatchScore: match.selectedAsset.entityMatchScore,
          },
        });
      }
    }

    // Update project status
    await prisma.project.update({
      where: { id },
      data: { status: "FOOTAGE" },
    });

    return NextResponse.json({
      sceneMatches,
      totalScenes: project.scenes.length,
      matchedScenes: sceneMatches.filter((m) => m.selectedAsset).length,
    });
  } catch (error) {
    console.error("Visual intelligence error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
