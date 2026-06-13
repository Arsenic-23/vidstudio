

import { tokenizeScript, type WordToken } from "@/lib/text/tokenize";
import { generateText, extractJson } from "@/lib/ai/llm";
import { createLogger } from "@/lib/logger";

const logger = createLogger("planning");

export const VISUAL_TYPES = ["PHOTO", "VIDEO", "MAP", "DOCUMENT", "STAT_CARD", "ANIMATION"] as const;
export type VisualType = (typeof VISUAL_TYPES)[number];

export const MOODS = ["suspense", "historical", "dark", "uplifting", "neutral", "dramatic", "informative"] as const;
export type Mood = (typeof MOODS)[number];

export interface ScenePlan {
  scene: number;
  startWord: number; 
  endWord: number; 
  text: string;
  visualType: VisualType;
  entities: string[];
  locations: string[];
  mood: Mood;
  searchQueries: string[];
}

const TARGET_WORDS = 30;
const MAX_WORDS = 48;

interface Segment {
  startWord: number;
  endWord: number;
  text: string;
  tokens: WordToken[];
}


function segmentScenes(tokens: WordToken[]): Segment[] {
  if (tokens.length === 0) return [];

  
  const sentences: WordToken[][] = [];
  let current: WordToken[] = [];
  for (const tok of tokens) {
    current.push(tok);
    if (/[.!?…]["')\]]?$/.test(tok.text)) {
      sentences.push(current);
      current = [];
    }
  }
  if (current.length > 0) sentences.push(current);

  
  const segments: Segment[] = [];
  let bucket: WordToken[] = [];
  const flush = () => {
    if (bucket.length === 0) return;
    const startWord = bucket[0].index + 1;
    const endWord = bucket[bucket.length - 1].index + 1;
    segments.push({
      startWord,
      endWord,
      text: bucket.map((t) => t.text).join(" "),
      tokens: bucket,
    });
    bucket = [];
  };

  for (const sentence of sentences) {
    if (bucket.length > 0 && bucket.length + sentence.length > MAX_WORDS) {
      flush();
    }
    bucket.push(...sentence);
    if (bucket.length >= TARGET_WORDS) flush();
  }
  flush();

  return segments;
}



function heuristicEnrich(seg: Segment, title: string): Omit<ScenePlan, "scene" | "startWord" | "endWord" | "text"> {
  const text = seg.text;
  const entities = [...new Set(text.match(/[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g) || [])].slice(0, 5);

  const locationKeywords = ["street", "city", "town", "avenue", "park", "bridge", "river", "mountain", "country", "nation"];
  const locations = entities
    .filter(() => locationKeywords.some((k) => text.toLowerCase().includes(k)))
    .slice(0, 3);

  let visualType: VisualType = "PHOTO";
  if (/\d+%|\$[\d,]+|million|billion|thousand|percent/i.test(text)) visualType = "STAT_CARD";
  else if (locations.length > 0 || /located|geography|map|north|south|east|west/i.test(text)) visualType = "MAP";
  else if (/said|quote|according|statement|letter|document/i.test(text)) visualType = "DOCUMENT";
  else if (/moving|running|flowing|action|motion|fast|dynamic/i.test(text)) visualType = "VIDEO";

  let mood: Mood = "neutral";
  if (/murder|kill|death|dark|crime|blood/i.test(text)) mood = "dark";
  else if (/history|century|ancient|era|period/i.test(text)) mood = "historical";
  else if (/secret|mystery|unknown|hidden|suspicious/i.test(text)) mood = "suspense";
  else if (/success|win|achieve|grow|hope|positive/i.test(text)) mood = "uplifting";
  else if (/dramatic|explosive|shocking|incredible/i.test(text)) mood = "dramatic";

  const searchQueries = [...new Set([
    `${title} ${entities[0] || ""}`.trim(),
    seg.tokens.slice(0, 5).map((t) => t.text).join(" "),
    `${mood} ${entities.join(" ")}`.trim(),
  ].filter((q) => q.length > 2))].slice(0, 4);

  return { visualType, entities, locations, mood, searchQueries };
}



const EnrichSchema = {
  validateVisual: (v: unknown): VisualType => (VISUAL_TYPES.includes(v as VisualType) ? (v as VisualType) : "PHOTO"),
  validateMood: (v: unknown): Mood => (MOODS.includes(v as Mood) ? (v as Mood) : "neutral"),
};

async function aiEnrich(title: string, segments: Segment[]): Promise<Array<Partial<ScenePlan>> | null> {
  const sceneList = segments
    .map((s, i) => `Scene ${i + 1}: ${s.text}`)
    .join("\n");

  const system =
    "You are a video art director. For each numbered scene you are given, return enrichment " +
    "metadata. You MUST return ONLY a JSON array, one object per scene IN ORDER, no prose, no markdown.";

  const user = `Title: ${title}

Scenes (do NOT re-split or merge — return exactly ${segments.length} objects in order):
${sceneList}

For each scene return an object:
{
  "visualType": "PHOTO|VIDEO|MAP|DOCUMENT|STAT_CARD|ANIMATION",
  "entities": ["named people/orgs/events"],
  "locations": ["places"],
  "mood": "suspense|historical|dark|uplifting|neutral|dramatic|informative",
  "searchQueries": ["2-4 footage search queries"]
}
Rules: MAP for prominent locations, STAT_CARD for numbers/stats, DOCUMENT for quotes, VIDEO for motion.`;

  const result = await generateText({
    system,
    messages: [{ role: "user", content: user }],
    json: true,
    maxTokens: 4096,
  });
  if (!result?.text) return null;

  const parsed = extractJson<Array<Record<string, unknown>>>(result.text);
  if (!Array.isArray(parsed) || parsed.length === 0) return null;

  logger.info("ai enrichment succeeded", { provider: result.provider, scenes: parsed.length });
  return parsed.map((obj) => ({
    visualType: EnrichSchema.validateVisual(obj.visualType),
    mood: EnrichSchema.validateMood(obj.mood),
    entities: Array.isArray(obj.entities) ? (obj.entities as unknown[]).map(String).slice(0, 6) : [],
    locations: Array.isArray(obj.locations) ? (obj.locations as unknown[]).map(String).slice(0, 4) : [],
    searchQueries: Array.isArray(obj.searchQueries)
      ? (obj.searchQueries as unknown[]).map(String).filter((q) => q.length > 2).slice(0, 5)
      : [],
  }));
}


export async function planScenes(title: string, script: string): Promise<ScenePlan[]> {
  const tokens = tokenizeScript(script);
  const segments = segmentScenes(tokens);
  if (segments.length === 0) return [];

  let aiMeta: Array<Partial<ScenePlan>> | null = null;
  try {
    aiMeta = await aiEnrich(title, segments);
  } catch (err) {
    logger.warn("ai enrichment failed, using heuristics", { error: (err as Error).message });
  }

  return segments.map((seg, i) => {
    const heuristic = heuristicEnrich(seg, title);
    const ai = aiMeta?.[i];
    
    return {
      scene: i + 1,
      startWord: seg.startWord,
      endWord: seg.endWord,
      text: seg.text,
      visualType: ai?.visualType || heuristic.visualType,
      mood: ai?.mood || heuristic.mood,
      entities: ai?.entities?.length ? ai.entities : heuristic.entities,
      locations: ai?.locations?.length ? ai.locations : heuristic.locations,
      searchQueries: ai?.searchQueries?.length ? ai.searchQueries : heuristic.searchQueries,
    };
  });
}
