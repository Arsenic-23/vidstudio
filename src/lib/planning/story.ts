

/**
 * Global Story Intelligence.
 *
 * Before any scene or shot is planned, we read the ENTIRE script and build a
 * structured understanding model. This is the top of the pyramid:
 *
 *     Story → Context → Meaning → Visual Intent → Shot Selection
 *
 * The resulting StoryContext is injected into every downstream planner so each
 * visual decision is made with full knowledge of what the video is about, where
 * it's going, and how it should feel — not just the words in one sentence.
 */

import { generateText, extractJson } from "@/lib/ai/llm";
import { createLogger } from "@/lib/logger";
import {
  StoryContext,
  EmotionalTone,
  emptyStoryContext,
} from "./intelligence";

const logger = createLogger("story-intelligence");

const VALID_TONES: EmotionalTone[] = [
  "neutral", "curious", "tense", "ominous", "hopeful",
  "triumphant", "somber", "awe", "urgent",
];

function strArray(v: unknown, limit: number): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.map((x) => String(x).trim()).filter((x) => x.length > 1))].slice(0, limit);
}

function toneArray(v: unknown, limit: number): EmotionalTone[] {
  if (!Array.isArray(v)) return [];
  const out = v
    .map((x) => String(x).toLowerCase().trim())
    .filter((x): x is EmotionalTone => (VALID_TONES as string[]).includes(x));
  return [...new Set(out)].slice(0, limit);
}

// ----------------------------------------------------------------------------
// Heuristic fallback — always produces a usable StoryContext even with no LLM.
// ----------------------------------------------------------------------------

const STOP = new Set([
  "the","a","an","and","or","but","of","to","in","on","at","for","with","from","by","as","is","are","was","were",
  "be","this","that","these","those","it","its","he","she","they","them","his","her","their","we","you","your","our",
  "had","has","have","will","would","could","should","about","into","over","after","before","than","then","when",
  "what","which","there","here","also","because","while","during","through","between","one","two","new","first",
]);

/** Proper-noun-ish n-grams. Captures multi-word entities like "Jensen Huang". */
function extractProperNouns(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  const matches = text.match(/\b[A-Z][a-zA-Z0-9.&'-]+(?:\s+[A-Z][a-zA-Z0-9.&'-]+){0,3}\b/g) || [];
  for (const raw of matches) {
    const m = raw.trim();
    // skip sentence-initial single common words ("The", "And", …)
    if (m.split(/\s+/).length === 1 && STOP.has(m.toLowerCase())) continue;
    counts.set(m, (counts.get(m) || 0) + 1);
  }
  return counts;
}

const COUNTRY_HINTS = [
  "United States","America","China","Russia","India","Japan","Germany","France","Britain","England",
  "Taiwan","Korea","Israel","Ukraine","Canada","Brazil","Mexico","Italy","Spain","Netherlands",
];
const INDUSTRY_HINTS: Record<string, string> = {
  "semiconductor": "Semiconductors", "chip": "Semiconductors", "gpu": "Semiconductors",
  "ai ": "Artificial Intelligence", "artificial intelligence": "Artificial Intelligence",
  "machine learning": "Machine Learning", "datacenter": "Cloud & Datacenters", "data center": "Cloud & Datacenters",
  "electric vehicle": "Automotive", "automotive": "Automotive", "battery": "Energy",
  "finance": "Finance", "bank": "Finance", "startup": "Technology", "software": "Software",
  "pharma": "Pharmaceuticals", "biotech": "Biotechnology", "social media": "Social Media",
  "oil": "Energy", "energy": "Energy", "retail": "Retail", "ecommerce": "E-commerce",
};
const TECH_HINTS = [
  "AI","CUDA","GPU","CPU","cloud","blockchain","crypto","neural network","algorithm","robotics",
  "automation","5G","quantum","LLM","transformer","API","datacenter","server","semiconductor",
];

function heuristicStory(title: string, script: string): StoryContext {
  const ctx = emptyStoryContext(title.trim() || "Untitled");
  const lower = script.toLowerCase();

  const nouns = extractProperNouns(`${title}. ${script}`);
  const ranked = [...nouns.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  ctx.entities = ranked.slice(0, 16);

  // main topic: the title's strongest entity, else most frequent noun
  ctx.mainTopic = ctx.entities[0] || title.trim() || "Untitled";

  ctx.companies = ranked.filter((e) => /\b(Inc|Corp|Ltd|LLC|Company|Technologies|Labs|Motors|Systems)\b/.test(e)).slice(0, 8);
  ctx.countries = COUNTRY_HINTS.filter((c) => new RegExp(`\\b${c}\\b`, "i").test(script)).slice(0, 8);
  ctx.locations = ctx.countries.slice();

  ctx.industries = [...new Set(
    Object.entries(INDUSTRY_HINTS).filter(([k]) => lower.includes(k)).map(([, v]) => v)
  )].slice(0, 6);

  ctx.technologies = TECH_HINTS.filter((t) => new RegExp(`\\b${t}\\b`, "i").test(script)).slice(0, 8);

  // time periods: years and decades
  ctx.timePeriods = [...new Set((script.match(/\b(1[89]\d{2}|20\d{2}|\d{2}s|\d{4}s)\b/g) || []))].slice(0, 8);

  // subtopics: frequent meaningful lowercase words
  const freq = new Map<string, number>();
  for (const w of lower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/)) {
    if (w.length < 5 || STOP.has(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  ctx.subTopics = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
  ctx.concepts = ctx.subTopics.slice(0, 6);

  // emotional + visual defaults inferred from vocabulary
  const tone: EmotionalTone[] = [];
  if (/secret|mystery|hidden|unknown|conspiracy/.test(lower)) tone.push("ominous");
  if (/crisis|collapse|crash|war|threat|danger/.test(lower)) tone.push("tense");
  if (/success|breakthrough|revolution|rise|dominat|triumph/.test(lower)) tone.push("triumphant");
  if (/future|innovation|discover|explore/.test(lower)) tone.push("awe");
  if (/loss|death|decline|fall|tragedy/.test(lower)) tone.push("somber");
  ctx.emotionalArc = tone.length ? tone : ["curious", "neutral"];

  const style = new Set<string>(["cinematic", "documentary"]);
  if (ctx.technologies.length || ctx.industries.includes("Artificial Intelligence")) {
    style.add("modern"); style.add("high-end technology"); style.add("futuristic");
  }
  if (ctx.companies.length || ctx.industries.includes("Finance")) { style.add("corporate"); style.add("sleek"); }
  if (/history|century|ancient|past|era/.test(lower)) { style.add("archival"); style.add("historical"); }
  ctx.visualStyle = [...style].slice(0, 6);

  ctx.narrativeArc = `A documentary exploration of ${ctx.mainTopic}.`;
  ctx.audienceIntent = `Understand ${ctx.mainTopic} and why it matters.`;
  return ctx;
}

// ----------------------------------------------------------------------------
// LLM analysis — the primary path.
// ----------------------------------------------------------------------------

async function aiStory(title: string, script: string): Promise<StoryContext | null> {
  // Keep the prompt bounded for very long scripts but give the model enough to
  // understand arc and emotion — sample head, middle, and tail.
  const clipped =
    script.length > 9000
      ? `${script.slice(0, 4500)}\n...\n${script.slice(Math.floor(script.length / 2) - 1000, Math.floor(script.length / 2) + 1000)}\n...\n${script.slice(-2500)}`
      : script;

  const system =
    "You are the lead researcher and story analyst for a high-end documentary studio " +
    "(think MagnatesMedia, Johnny Harris, James Jani). You read a full script and produce a " +
    "structured understanding model that the visual team will use to choose every shot. " +
    "Return ONLY a single JSON object, no prose, no markdown.";

  const user = `TITLE: ${title}

SCRIPT:
${clipped}

Analyze the ENTIRE story and return this exact JSON shape:
{
  "mainTopic": "the single core subject of the video",
  "subTopics": ["secondary threads"],
  "entities": ["every proper noun worth showing on screen — people, orgs, products, places"],
  "people": ["named humans"],
  "companies": ["named organizations/brands"],
  "products": ["named products"],
  "locations": ["specific places"],
  "countries": ["countries mentioned"],
  "industries": ["industries/domains this lives in"],
  "technologies": ["technologies/systems referenced"],
  "timePeriods": ["years, decades, eras referenced"],
  "concepts": ["abstract ideas the story is really about"],
  "narrativeArc": "one sentence describing how the story moves start to end",
  "emotionalArc": ["ordered tone beats from this set: neutral,curious,tense,ominous,hopeful,triumphant,somber,awe,urgent"],
  "visualStyle": ["editorial look the footage should converge toward, e.g. 'high-end technology','corporate','modern','futuristic','archival'"],
  "audienceIntent": "why a viewer is watching, in one phrase"
}
Be specific and exhaustive with entities — they drive footage search. Never return generic placeholders.`;

  const result = await generateText({
    system,
    messages: [{ role: "user", content: user }],
    json: true,
    maxTokens: 2048,
  });
  if (!result?.text) return null;

  const parsed = extractJson<Record<string, unknown>>(result.text);
  if (!parsed || typeof parsed !== "object") return null;

  const ctx = emptyStoryContext(String(parsed.mainTopic || title).trim() || title);
  ctx.subTopics = strArray(parsed.subTopics, 10);
  ctx.entities = strArray(parsed.entities, 24);
  ctx.people = strArray(parsed.people, 12);
  ctx.companies = strArray(parsed.companies, 12);
  ctx.products = strArray(parsed.products, 12);
  ctx.locations = strArray(parsed.locations, 12);
  ctx.countries = strArray(parsed.countries, 10);
  ctx.industries = strArray(parsed.industries, 8);
  ctx.technologies = strArray(parsed.technologies, 12);
  ctx.timePeriods = strArray(parsed.timePeriods, 10);
  ctx.concepts = strArray(parsed.concepts, 10);
  ctx.narrativeArc = String(parsed.narrativeArc || "").trim();
  ctx.emotionalArc = toneArray(parsed.emotionalArc, 10);
  ctx.visualStyle = strArray(parsed.visualStyle, 8);
  ctx.audienceIntent = String(parsed.audienceIntent || "").trim();

  logger.info("ai story analysis succeeded", {
    provider: result.provider,
    entities: ctx.entities.length,
    topic: ctx.mainTopic,
  });
  return ctx;
}

/**
 * Merge AI + heuristic results so we never lose entities the regex caught but
 * the model missed (and vice versa). AI wins on the narrative/emotional fields.
 */
function merge(ai: StoryContext, h: StoryContext): StoryContext {
  const union = (a: string[], b: string[], limit: number) =>
    [...new Set([...a, ...b].map((s) => s.trim()).filter((s) => s.length > 1))].slice(0, limit);

  return {
    mainTopic: ai.mainTopic || h.mainTopic,
    subTopics: union(ai.subTopics, h.subTopics, 10),
    entities: union(ai.entities, h.entities, 28),
    people: union(ai.people, h.people, 14),
    companies: union(ai.companies, h.companies, 14),
    products: union(ai.products, h.products, 14),
    locations: union(ai.locations, h.locations, 14),
    countries: union(ai.countries, h.countries, 10),
    industries: union(ai.industries, h.industries, 8),
    technologies: union(ai.technologies, h.technologies, 12),
    timePeriods: union(ai.timePeriods, h.timePeriods, 10),
    concepts: union(ai.concepts, h.concepts, 10),
    narrativeArc: ai.narrativeArc || h.narrativeArc,
    emotionalArc: ai.emotionalArc.length ? ai.emotionalArc : h.emotionalArc,
    visualStyle: union(ai.visualStyle, h.visualStyle, 8),
    audienceIntent: ai.audienceIntent || h.audienceIntent,
  };
}

/**
 * Build the whole-video understanding model. Always resolves to a usable
 * StoryContext — AI-enriched when possible, heuristic otherwise.
 */
export async function analyzeStory(title: string, script: string): Promise<StoryContext> {
  const heuristic = heuristicStory(title, script);
  try {
    const ai = await aiStory(title, script);
    if (ai) return merge(ai, heuristic);
    // ai === null: the LLM ran but produced nothing parseable (generateText has
    // already logged the provider failure). Make the fallback explicit too.
    logger.warn("story analysis fell back to heuristics (no usable LLM output)", { topic: heuristic.mainTopic });
  } catch (err) {
    logger.error("ai story analysis threw, using heuristics", { error: (err as Error).message });
  }
  return heuristic;
}
