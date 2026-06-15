

/**
 * Visual Director.
 *
 * The script writer decides what is SAID. The Visual Director decides what is
 * SEEN. These are deliberately separate responsibilities — a professional
 * documentary editor reads a line of narration and asks "what should be on
 * screen right now, and what would be wrong to show?" rather than extracting
 * keywords.
 *
 * For every scene the director produces a VisualBrief: its purpose in the story,
 * its narrative role, the concrete things we want on screen, the things to
 * avoid, and how precise the visual must be. This brief is the bridge between
 * global story understanding and shot-level retrieval.
 */

import { generateText, extractJson } from "@/lib/ai/llm";
import { createLogger } from "@/lib/logger";
import {
  StoryContext,
  VisualBrief,
  NarrativeRole,
  NARRATIVE_ROLES,
  EmotionalTone,
  VisualIntent,
  isVisualIntent,
  defaultVisualBrief,
} from "./intelligence";
import { classifyVisualIntent } from "./search-strategy";

const logger = createLogger("visual-director");

export interface DirectableScene {
  sceneNumber: number;
  text: string;
  entities: string[];
  locations: string[];
  mood: string | null;
}

const VALID_TONES = new Set<EmotionalTone>([
  "neutral", "curious", "tense", "ominous", "hopeful",
  "triumphant", "somber", "awe", "urgent",
]);

function validRole(v: unknown): NarrativeRole {
  return NARRATIVE_ROLES.includes(v as NarrativeRole) ? (v as NarrativeRole) : "development";
}
function validTone(v: unknown): EmotionalTone {
  const s = String(v).toLowerCase() as EmotionalTone;
  return VALID_TONES.has(s) ? s : "neutral";
}
function strArr(v: unknown, limit: number): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.map((x) => String(x).trim()).filter((x) => x.length > 1))].slice(0, limit);
}

// ----------------------------------------------------------------------------
// Heuristic director — used when no LLM is available. Still meaning-aware: it
// reasons from the scene's role in the arc and the entities the story is about.
// ----------------------------------------------------------------------------

function inferRole(index: number, total: number, text: string): NarrativeRole {
  const t = text.toLowerCase();
  if (/\?$|imagine|what if|but how|consider/.test(t) && index < total * 0.25) return "hook";
  if (/\b\d|percent|million|billion|according to|data|study|report\b/.test(t)) return "evidence";
  if (/but |however|suddenly|until|then everything|changed|turned/.test(t)) return "turn";
  const pos = index / Math.max(1, total - 1);
  if (pos < 0.12) return "hook";
  if (pos < 0.3) return "context";
  if (pos > 0.88) return "resolution";
  if (pos > 0.7) return "climax";
  return "development";
}

function inferTone(text: string, story: StoryContext): EmotionalTone {
  const t = text.toLowerCase();
  if (/secret|hidden|mystery|conspiracy|nobody knew/.test(t)) return "ominous";
  if (/crisis|collapse|crash|threat|danger|war|fail/.test(t)) return "tense";
  if (/breakthrough|revolution|soared|dominat|record|triumph|success/.test(t)) return "triumphant";
  if (/loss|death|decline|fell|tragedy|struggle/.test(t)) return "somber";
  if (/future|discover|unprecedented|never before|imagine/.test(t)) return "awe";
  if (/\bnow\b|today|urgent|race|fast/.test(t)) return "urgent";
  return story.emotionalArc[0] || "neutral";
}

/** Pull the entities/concepts this specific scene is actually about. */
function sceneEntities(scene: DirectableScene, story: StoryContext): string[] {
  const text = scene.text.toLowerCase();
  const fromStory = story.entities.filter((e) => text.includes(e.toLowerCase()));
  const merged = [...new Set([...scene.entities, ...fromStory])];
  return merged.slice(0, 6);
}

function sceneConcepts(scene: DirectableScene, story: StoryContext): string[] {
  const text = scene.text.toLowerCase();
  const hits = [...story.concepts, ...story.technologies, ...story.industries]
    .filter((c) => text.includes(c.toLowerCase()));
  return [...new Set(hits)].slice(0, 5);
}

function heuristicBrief(scene: DirectableScene, story: StoryContext, index: number, total: number): VisualBrief {
  const brief = defaultVisualBrief();
  const ents = sceneEntities(scene, story);
  const concepts = sceneConcepts(scene, story);

  brief.narrativeRole = inferRole(index, total, scene.text);
  brief.emotionalTone = inferTone(scene.text, story);
  brief.keyEntities = ents;
  brief.concepts = concepts;
  brief.dominantIntent = classifyVisualIntent(scene.text, { entities: ents, locations: scene.locations, concepts }, story);

  // Visual goals: lead with the concrete subject, then story-grounded context.
  const goals: string[] = [];
  if (ents.length) goals.push(...ents.slice(0, 2));
  if (scene.locations.length) goals.push(scene.locations[0]);
  if (concepts.length) goals.push(concepts[0]);
  if (goals.length === 0) {
    // no named subject — fall back to the story's domain so we still stay on-topic
    if (story.technologies[0]) goals.push(story.technologies[0]);
    if (story.industries[0]) goals.push(story.industries[0]);
    goals.push(story.mainTopic);
  }
  brief.visualGoals = [...new Set(goals)].slice(0, 4);

  // Avoid: the classic generic-stock traps.
  brief.visualAvoid = ["generic stock people", "abstract motion graphics", "unrelated office b-roll"];

  brief.scenePurpose = `Show ${brief.visualGoals[0] || story.mainTopic} to ${
    brief.narrativeRole === "evidence" ? "back the claim with something concrete" :
    brief.narrativeRole === "hook" ? "pull the viewer in" :
    brief.narrativeRole === "turn" ? "mark the shift in the story" :
    "advance the story"
  }.`;

  // Priority: precise visuals matter more when there's a named subject or a fact.
  let priority = 2;
  if (ents.length) priority += 2;
  if (/\b\d|percent|million|billion\b/.test(scene.text)) priority += 1;
  if (brief.narrativeRole === "hook" || brief.narrativeRole === "climax") priority += 1;
  brief.visualPriority = Math.min(5, priority);

  return brief;
}

// ----------------------------------------------------------------------------
// LLM director — batched, one brief per scene, in order.
// ----------------------------------------------------------------------------

async function aiDirect(
  title: string,
  story: StoryContext,
  scenes: DirectableScene[]
): Promise<Array<Partial<VisualBrief>> | null> {
  const sceneList = scenes.map((s) => `Scene ${s.sceneNumber}: ${s.text}`).join("\n");

  const system =
    "You are the Visual Director of a high-end documentary studio. You are NOT the writer — " +
    "your job is to decide what the viewer SEES. For each scene you return editorial intent: " +
    "purpose, role, what to show, what to avoid. Think like the editors at MagnatesMedia, " +
    "Johnny Harris, Fern, or Business Casual. Return ONLY a JSON array, one object per scene IN ORDER.";

  const user = `VIDEO TITLE: ${title}
MAIN TOPIC: ${story.mainTopic}
NARRATIVE ARC: ${story.narrativeArc}
KEY ENTITIES: ${story.entities.slice(0, 16).join(", ")}
INDUSTRIES: ${story.industries.join(", ")}
TECHNOLOGIES: ${story.technologies.join(", ")}
VISUAL STYLE: ${story.visualStyle.join(", ")}

SCENES (return exactly ${scenes.length} objects, in order):
${sceneList}

For each scene return:
{
  "scenePurpose": "why this scene exists in the story",
  "narrativeRole": "one of: hook,context,development,evidence,turn,climax,resolution",
  "emotionalTone": "one of: neutral,curious,tense,ominous,hopeful,triumphant,somber,awe,urgent",
  "visualGoals": ["CONCRETE subjects to show on screen — these become SEARCH QUERIES for stock footage APIs. Be SPECIFIC and SEARCHABLE."],
  "visualAvoid": ["things that would be generic, off-topic or wrong to show"],
  "keyEntities": ["entities this scene is actually about"],
  "concepts": ["abstract ideas active in this scene"],
  "visualPriority": 1-5,
  "dominantIntent": "one of: PERSON,COMPANY,PRODUCT,LOCATION,MAP,TIMELINE,FACTORY,PROCESS,TECHNOLOGY,DOCUMENT,STATISTIC,INFOGRAPHIC,EVENT,CONCEPT,ABSTRACT,COMPARISON"
}

CRITICAL RULES FOR visualGoals:
- These are LITERAL SEARCH QUERIES sent to Pexels/Envato/Pixabay. They must be things those APIs can actually find.
- GOOD: ["Tesla Gigafactory Nevada", "electric car assembly line", "lithium battery cells", "Elon Musk presentation"]
- GOOD: ["Wall Street trading floor", "stock market screens", "Federal Reserve building Washington"]
- BAD: ["innovation", "growth", "technology", "business"] — these return NOTHING useful.
- Each goal should be 2-5 words, describing a CONCRETE visual scene or object.
- If narration mentions a person, the goal should be that person's name.
- If narration mentions a place, the goal should be that place's name.
- If narration mentions a product, the goal should be that product.`;

  const result = await generateText({
    system,
    messages: [{ role: "user", content: user }],
    json: true,
    maxTokens: 4096,
  });
  if (!result?.text) return null;

  const parsed = extractJson<Array<Record<string, unknown>>>(result.text);
  if (!Array.isArray(parsed) || parsed.length === 0) return null;

  logger.info("ai visual direction succeeded", { provider: result.provider, scenes: parsed.length });
  return parsed.map((o) => {
    const intent = o.dominantIntent;
    return {
      scenePurpose: String(o.scenePurpose || "").trim(),
      narrativeRole: validRole(o.narrativeRole),
      emotionalTone: validTone(o.emotionalTone),
      visualGoals: strArr(o.visualGoals, 6),
      visualAvoid: strArr(o.visualAvoid, 6),
      keyEntities: strArr(o.keyEntities, 8),
      concepts: strArr(o.concepts, 6),
      visualPriority: Math.max(1, Math.min(5, Math.round(Number(o.visualPriority) || 3))),
      dominantIntent: (isVisualIntent(intent) ? intent : undefined) as VisualIntent | undefined,
    };
  });
}

/**
 * Produce a VisualBrief for every scene. Merges the AI director's editorial
 * intent over a heuristic baseline so missing fields are always filled.
 */
export async function directScenes(
  title: string,
  story: StoryContext,
  scenes: DirectableScene[]
): Promise<VisualBrief[]> {
  if (scenes.length === 0) return [];

  let ai: Array<Partial<VisualBrief>> | null = null;
  try {
    ai = await aiDirect(title, story, scenes);
    if (!ai) logger.warn("visual direction fell back to heuristics (no usable LLM output)", { scenes: scenes.length });
  } catch (err) {
    logger.error("ai visual direction threw, using heuristics", { error: (err as Error).message });
  }

  return scenes.map((scene, i) => {
    const base = heuristicBrief(scene, story, i, scenes.length);
    const a = ai?.[i];
    if (!a) return base;
    return {
      scenePurpose: a.scenePurpose || base.scenePurpose,
      narrativeRole: a.narrativeRole || base.narrativeRole,
      emotionalTone: a.emotionalTone || base.emotionalTone,
      visualGoals: a.visualGoals?.length ? a.visualGoals : base.visualGoals,
      visualAvoid: a.visualAvoid?.length ? a.visualAvoid : base.visualAvoid,
      keyEntities: a.keyEntities?.length ? a.keyEntities : base.keyEntities,
      concepts: a.concepts?.length ? a.concepts : base.concepts,
      visualPriority: a.visualPriority ?? base.visualPriority,
      dominantIntent: a.dominantIntent || base.dominantIntent,
    };
  });
}
