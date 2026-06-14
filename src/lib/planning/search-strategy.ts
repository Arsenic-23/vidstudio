

/**
 * Visual Intent Classification + Multi-Stage Search Generation.
 *
 * Before any asset is retrieved we answer two questions deterministically from
 * the rich scene/story context:
 *
 *   1. WHAT KIND of visual does this shot need?  → one of 16 VisualIntent types
 *   2. HOW do we search for it?                  → a 5-layer SearchStrategy
 *
 * The five layers widen from the exact subject out to safe visual alternatives,
 * so retrieval degrades gracefully instead of collapsing to one weak keyword set.
 * The "meaning" comes from the StoryContext and VisualBrief flowing in — this
 * module turns that meaning into precise, ordered queries.
 */

import {
  StoryContext,
  VisualBrief,
  VisualIntent,
  SearchStrategy,
  AssetCharacteristics,
  defaultCharacteristics,
} from "./intelligence";

interface ClassifyContext {
  entities: string[];
  locations: string[];
  concepts: string[];
}

const PERSON_HINT = /\b(he|she|his|her|founder|ceo|president|born|grew up|chairman|engineer|scientist|investor|himself|herself)\b/i;
const COMPANY_HINT = /\b(company|corporation|firm|startup|brand|founded|acquired|headquarters|ipo|stock|shares|revenue|merger)\b/i;
const PRODUCT_HINT = /\b(product|launched|released|device|model|chip|phone|app|car|engine|software|platform|the\s+\w+\s+(pro|max|plus))\b/i;
const FACTORY_HINT = /\b(factory|gigafactory|plant|manufactur|assembly|production line|fabricat|foundry|warehouse|industrial)\b/i;
const PROCESS_HINT = /\b(process|how it works|step|stages|pipeline|workflow|method|builds?|trains?|refin|convert)\b/i;
const TECH_HINT = /\b(technology|gpu|cpu|server|datacenter|data center|infrastructure|hardware|machine|robot|network|ai|algorithm|semiconductor|chip)\b/i;
const DOCUMENT_HINT = /\b(said|quote|wrote|letter|document|report|filing|headline|memo|statement|according to|email|tweet|posted)\b/i;
const STAT_HINT = /\b\d+(\.\d+)?\s*(%|percent|million|billion|trillion|thousand|x|times)\b|\$[\d,.]+/i;
const INFOGRAPHIC_HINT = /\b(growth|chart|graph|compared|rate|trend|share|distribution|breakdown|statistics|data shows)\b/i;
const MAP_HINT = /\b(map|region|across the|country|countries|border|global|worldwide|located|geography|continent|north|south|east|west)\b/i;
const TIMELINE_HINT = /\b(timeline|over the years|decade|century|history|evolution|era|in \d{4}|by \d{4}|chronolog)\b/i;
const EVENT_HINT = /\b(launch|crash|collapse|crisis|protest|war|election|ceremony|announcement|conference|keynote|disaster|attack)\b/i;
const COMPARISON_HINT = /\b(versus|vs\.?|compared to|unlike|whereas|on the other hand|while .* the other|outpaced|overtook)\b/i;
const ABSTRACT_HINT = /\b(idea|imagine|feeling|sense|meaning|philosophy|belief|dream|fear|power|future of)\b/i;

/**
 * Classify a shot/scene into one of the 16 visual intents. Order matters: more
 * specific, higher-signal categories are tested first so a sentence with a
 * statistic and a company resolves to STATISTIC rather than COMPANY.
 */
export function classifyVisualIntent(
  text: string,
  ctx: ClassifyContext,
  story: StoryContext,
  brief?: VisualBrief
): VisualIntent {
  // The director's explicit choice wins if present.
  if (brief?.dominantIntent) return brief.dominantIntent;

  const t = text.toLowerCase();
  const hasNamedEntity = ctx.entities.length > 0;

  // Data / evidence shots first — they read best as designed graphics.
  if (STAT_HINT.test(text) && INFOGRAPHIC_HINT.test(t)) return "INFOGRAPHIC";
  if (STAT_HINT.test(text)) return "STATISTIC";
  if (DOCUMENT_HINT.test(t)) return "DOCUMENT";
  if (COMPARISON_HINT.test(t)) return "COMPARISON";
  if (TIMELINE_HINT.test(t)) return "TIMELINE";

  // Place / geography.
  if (ctx.locations.length > 0 && MAP_HINT.test(t)) return "MAP";

  // Industrial / mechanical.
  if (FACTORY_HINT.test(t)) return "FACTORY";

  // Subject-driven categories — need a named entity to be meaningful.
  if (hasNamedEntity) {
    const ent = ctx.entities[0];
    const isPerson = story.people.some((p) => p === ent) || PERSON_HINT.test(t);
    const isCompany = story.companies.some((c) => c === ent) || COMPANY_HINT.test(t);
    const isProduct = story.products.some((p) => p === ent) || PRODUCT_HINT.test(t);
    if (isPerson && !isCompany) return "PERSON";
    if (isProduct) return "PRODUCT";
    if (isCompany) return "COMPANY";
  }

  if (EVENT_HINT.test(t)) return "EVENT";
  if (PROCESS_HINT.test(t)) return "PROCESS";
  if (TECH_HINT.test(t) || ctx.concepts.some((c) => story.technologies.includes(c))) return "TECHNOLOGY";
  if (ctx.locations.length > 0) return "LOCATION";
  if (ABSTRACT_HINT.test(t) && ctx.entities.length === 0) return "ABSTRACT";

  return "CONCEPT";
}

// ----------------------------------------------------------------------------
// Asset characteristics — what a "correct" clip should look like for an intent.
// ----------------------------------------------------------------------------

export function characteristicsFor(
  intent: VisualIntent,
  ctx: ClassifyContext,
  story: StoryContext
): AssetCharacteristics {
  const c = defaultCharacteristics();
  c.mustInclude = ctx.entities.map((e) => e.toLowerCase());

  switch (intent) {
    case "PERSON":
      c.motion = "any"; c.framing = "medium"; c.setting = "portrait / interview / public appearance";
      c.mustAvoid = ["crowd of strangers", "generic businessman"]; break;
    case "COMPANY":
      c.motion = "slow"; c.framing = "wide"; c.setting = "headquarters, logo, office exterior";
      c.mustAvoid = ["unrelated brand"]; break;
    case "PRODUCT":
      c.motion = "dynamic"; c.framing = "close"; c.setting = "product on display / in use"; break;
    case "FACTORY":
      c.motion = "dynamic"; c.framing = "wide"; c.setting = "production line, robots, assembly";
      c.mustAvoid = ["office", "person at desk"]; break;
    case "TECHNOLOGY":
      c.motion = "dynamic"; c.framing = "close"; c.setting = "hardware, servers, datacenter, circuitry";
      c.mustAvoid = ["cartoon", "generic typing hands"]; break;
    case "PROCESS":
      c.motion = "dynamic"; c.framing = "medium"; c.setting = "machinery / steps in action"; break;
    case "LOCATION":
      c.motion = "slow"; c.framing = "wide"; c.setting = story.locations[0] || "establishing aerial"; break;
    case "MAP":
      c.motion = "slow"; c.framing = "wide"; c.setting = "map / satellite / globe"; break;
    case "EVENT":
      c.motion = "dynamic"; c.framing = "wide"; c.setting = "the event as it happened"; break;
    case "STATISTIC":
    case "INFOGRAPHIC":
      c.motion = "static"; c.framing = "any"; c.setting = "data visualization"; break;
    case "DOCUMENT":
    case "TIMELINE":
      c.motion = "static"; c.framing = "close"; c.setting = "paper / screen / archival"; break;
    case "COMPARISON":
      c.motion = "any"; c.framing = "any"; c.setting = "two contrasting subjects"; break;
    case "ABSTRACT":
      c.motion = "slow"; c.framing = "any"; c.setting = "atmospheric texture"; break;
    default: // CONCEPT
      c.motion = "any"; c.framing = "medium"; c.setting = "tangible stand-in for the idea";
  }
  return c;
}

// ----------------------------------------------------------------------------
// Multi-stage search generation.
// ----------------------------------------------------------------------------

const QUALIFIERS = "cinematic 4k";

function clean(q: string): string {
  return q.replace(/\s+/g, " ").trim();
}

/** Intent-specific visual qualifier appended to firm up the look. */
function intentQualifier(intent: VisualIntent): string {
  switch (intent) {
    case "FACTORY": return "factory production line";
    case "TECHNOLOGY": return "technology hardware datacenter";
    case "MAP": return "map animation aerial";
    case "STATISTIC":
    case "INFOGRAPHIC": return "data visualization infographic";
    case "DOCUMENT": return "document archival close up";
    case "PERSON": return "portrait";
    case "COMPANY": return "headquarters building";
    case "PRODUCT": return "product close up";
    case "LOCATION": return "aerial establishing shot";
    case "EVENT": return "news event footage";
    case "TIMELINE": return "historical archival";
    case "COMPARISON": return "split comparison";
    case "ABSTRACT": return "abstract atmospheric";
    default: return "cinematic b-roll";
  }
}

/**
 * Build the five-layer search strategy for a single shot. Every layer is
 * grounded in the story so even the widest fallback stays on-topic.
 */
export function buildSearchStrategy(opts: {
  shotText: string;
  intent: VisualIntent;
  entities: string[];
  locations: string[];
  concepts: string[];
  visualGoals: string[];
  story: StoryContext;
}): SearchStrategy {
  const { shotText, intent, entities, locations, concepts, visualGoals, story } = opts;
  const entity = entities[0] || "";
  const location = locations[0] || "";
  const qual = intentQualifier(intent);

  // Layer 1 — exact entity / director's concrete goals.
  const exact: string[] = [];
  for (const g of visualGoals.slice(0, 3)) exact.push(g);
  if (entity) {
    exact.push(`${entity} ${qual}`);
    if (location) exact.push(`${entity} ${location}`);
  }
  if (exact.length === 0 && location) exact.push(`${location} ${qual}`);

  // Layer 2 — closely related entities from the story.
  const related: string[] = [];
  const otherEntities = story.entities.filter((e) => e !== entity).slice(0, 3);
  for (const e of otherEntities) {
    if (shotText.toLowerCase().includes(e.toLowerCase())) related.push(`${e} ${qual}`);
  }
  for (const p of story.products.slice(0, 2)) related.push(`${p} ${intentQualifier("PRODUCT")}`);
  if (entity && story.companies.includes(entity)) {
    for (const prod of story.products.slice(0, 1)) related.push(`${entity} ${prod}`);
  }

  // Layer 3 — the industry / domain.
  const industry: string[] = [];
  for (const ind of story.industries.slice(0, 2)) industry.push(`${ind} ${qual}`);
  for (const tech of story.technologies.slice(0, 2)) industry.push(`${tech} ${QUALIFIERS}`);

  // Layer 4 — surrounding story context.
  const context: string[] = [];
  for (const c of concepts.slice(0, 2)) context.push(`${c} ${QUALIFIERS}`);
  if (story.mainTopic && entity !== story.mainTopic) context.push(`${story.mainTopic} ${qual}`);
  const style = story.visualStyle[0];
  if (style) context.push(`${style} ${concepts[0] || story.industries[0] || qual}`);

  // Layer 5 — safe visual alternatives that still match the intent.
  const alternative: string[] = [intentQualifier(intent)];
  if (intent === "TECHNOLOGY") alternative.push("server racks datacenter", "circuit board macro");
  else if (intent === "FACTORY") alternative.push("industrial robotics", "automated assembly line");
  else if (intent === "PERSON") alternative.push("professional portrait interview");
  else if (intent === "MAP") alternative.push("world map animation", "satellite earth view");
  else if (intent === "STATISTIC" || intent === "INFOGRAPHIC") alternative.push("animated chart graph", "stock market data screen");
  else alternative.push(`${story.visualStyle[0] || "cinematic"} establishing shot`);

  return {
    exact: exact.map(clean).filter((q) => q.length > 2),
    related: related.map(clean).filter((q) => q.length > 2),
    industry: industry.map(clean).filter((q) => q.length > 2),
    context: context.map(clean).filter((q) => q.length > 2),
    alternative: alternative.map(clean).filter((q) => q.length > 2),
  };
}
