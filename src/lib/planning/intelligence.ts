

/**
 * Shared contracts for the visual-intelligence pipeline.
 *
 * The pipeline is meaning-first, not keyword-first. Three understanding models
 * flow downstream and are injected into every retrieval decision:
 *
 *   StoryContext   — whole-video understanding (computed once per script)
 *   VisualBrief    — per-scene editorial intent ("what should we be seeing?")
 *   ShotPlan       — per-shot visual instruction with typed intent + layered search
 *
 * Every visual that ends up on screen can be traced back through these so we can
 * answer WHY a clip is shown at a given second.
 */

/**
 * The 16 visual intent categories. The retrieval system must know exactly what
 * KIND of visual a shot needs before it searches, so generic "computer / tech"
 * fallbacks never win. Ordered loosely concrete → abstract.
 */
export const VISUAL_INTENTS = [
  "PERSON",       // a named human — founder, leader, figure
  "COMPANY",      // a brand / org — logos, HQ, offices, branded product
  "PRODUCT",      // a specific physical or digital product
  "LOCATION",     // a real place — city, country, landmark
  "MAP",          // cartographic / geographic visualization
  "TIMELINE",     // chronology, progression over time
  "FACTORY",      // manufacturing, production lines, industrial
  "PROCESS",      // a sequence of actions / how-something-works
  "TECHNOLOGY",   // hardware, infrastructure, machinery, systems
  "DOCUMENT",     // papers, letters, headlines, filings, screenshots
  "STATISTIC",    // a single number / metric made visual
  "INFOGRAPHIC",  // composed data visualization, charts
  "EVENT",        // a moment in time — launch, crash, protest, ceremony
  "CONCEPT",      // a tangible stand-in for an abstract idea
  "ABSTRACT",     // texture / mood / atmosphere with no literal subject
  "COMPARISON",   // two things set against each other
] as const;

export type VisualIntent = (typeof VISUAL_INTENTS)[number];

export function isVisualIntent(v: unknown): v is VisualIntent {
  return typeof v === "string" && (VISUAL_INTENTS as readonly string[]).includes(v);
}

/** Whether an intent should normally resolve to motion footage vs a still. */
export function intentPrefersVideo(intent: VisualIntent): boolean {
  switch (intent) {
    case "DOCUMENT":
    case "STATISTIC":
    case "INFOGRAPHIC":
    case "MAP":
    case "TIMELINE":
    case "COMPARISON":
      return false; // these read better as designed stills / overlays
    default:
      return true;
  }
}

export type NarrativeRole =
  | "hook"        // grab attention, raise a question
  | "context"     // set up background / stakes
  | "development" // advance the core argument
  | "evidence"    // prove a claim with a concrete fact
  | "turn"        // a pivot, twist, or escalation
  | "climax"      // peak tension / payoff
  | "resolution"; // land the takeaway

export const NARRATIVE_ROLES: NarrativeRole[] = [
  "hook", "context", "development", "evidence", "turn", "climax", "resolution",
];

export type EmotionalTone =
  | "neutral" | "curious" | "tense" | "ominous" | "hopeful"
  | "triumphant" | "somber" | "awe" | "urgent";

/**
 * Whole-script understanding. Computed once, injected into every scene and shot.
 * This is the "entire video context" and "story context" the spec demands.
 */
export interface StoryContext {
  mainTopic: string;
  subTopics: string[];
  entities: string[];      // every proper noun worth searching for
  people: string[];        // named humans (subset of entities)
  companies: string[];
  products: string[];
  locations: string[];
  countries: string[];
  industries: string[];
  technologies: string[];
  timePeriods: string[];
  concepts: string[];      // abstract ideas the story is about
  /** A one-line summary of how the story moves start → end. */
  narrativeArc: string;
  /** Ordered emotional beats across the video. */
  emotionalArc: EmotionalTone[];
  /** Editorial look the footage should converge toward. */
  visualStyle: string[];
  /** Why the viewer is watching — informs tone of shot selection. */
  audienceIntent: string;
}

export function emptyStoryContext(mainTopic = ""): StoryContext {
  return {
    mainTopic,
    subTopics: [],
    entities: [],
    people: [],
    companies: [],
    products: [],
    locations: [],
    countries: [],
    industries: [],
    technologies: [],
    timePeriods: [],
    concepts: [],
    narrativeArc: "",
    emotionalArc: [],
    visualStyle: [],
    audienceIntent: "",
  };
}

/**
 * Per-scene editorial direction produced by the Visual Director. This is the
 * answer to "what should the viewer be seeing right now?" expressed as intent,
 * not keywords.
 */
export interface VisualBrief {
  scenePurpose: string;          // why this scene exists in the story
  narrativeRole: NarrativeRole;
  emotionalTone: EmotionalTone;
  /** Concrete things we WANT on screen (subjects, not search strings). */
  visualGoals: string[];
  /** Things that would be wrong / generic / off-topic to show. */
  visualAvoid: string[];
  keyEntities: string[];         // entities this scene is actually about
  concepts: string[];            // abstract ideas active in this scene
  /** 1 (background filler) → 5 (must be a precise, specific visual). */
  visualPriority: number;
  /** The director's preferred default intent for the scene. */
  dominantIntent: VisualIntent;
}

export function defaultVisualBrief(): VisualBrief {
  return {
    scenePurpose: "",
    narrativeRole: "development",
    emotionalTone: "neutral",
    visualGoals: [],
    visualAvoid: [],
    keyEntities: [],
    concepts: [],
    visualPriority: 3,
    dominantIntent: "CONCEPT",
  };
}

/**
 * Five-layer search strategy. We never rely on one keyword set — each layer
 * widens the net from the exact subject out to safe visual alternatives, so a
 * shot can degrade gracefully instead of falling back to generic stock.
 */
export interface SearchStrategy {
  /** Layer 1 — exact entity / subject queries. */
  exact: string[];
  /** Layer 2 — closely related entities. */
  related: string[];
  /** Layer 3 — the industry / domain the subject lives in. */
  industry: string[];
  /** Layer 4 — context queries from the surrounding story. */
  context: string[];
  /** Layer 5 — safe visual alternatives when nothing specific exists. */
  alternative: string[];
}

export function flattenStrategy(s: SearchStrategy): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const layer of [s.exact, s.related, s.industry, s.context, s.alternative]) {
    for (const q of layer) {
      const v = q.trim().replace(/\s+/g, " ");
      const key = v.toLowerCase();
      if (v.length > 2 && !seen.has(key)) {
        seen.add(key);
        out.push(v);
      }
    }
  }
  return out;
}

/** Characteristics a retrieved asset should ideally have for this shot. */
export interface AssetCharacteristics {
  motion: "static" | "slow" | "dynamic" | "any";
  framing: "wide" | "medium" | "close" | "any";
  setting: string;            // e.g. "datacenter", "boardroom", "street"
  mustInclude: string[];      // tokens that strongly indicate a correct match
  mustAvoid: string[];        // tokens that indicate a wrong match
}

export function defaultCharacteristics(): AssetCharacteristics {
  return { motion: "any", framing: "any", setting: "", mustInclude: [], mustAvoid: [] };
}
