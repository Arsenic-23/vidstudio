

/**
 * Shot-level planning.
 *
 * Scene-level planning is not enough — a 20s scene must become 5-7 distinct
 * shots, each with its own visual instruction. Every shot is classified into a
 * typed VisualIntent BEFORE retrieval, carries a 5-layer search strategy, and
 * declares the characteristics a correct asset must have. The global StoryContext
 * and the scene's VisualBrief are injected so each shot decision is made with
 * full knowledge of what the video is about.
 */

import type { WordTiming } from "@/lib/narration/types";
import {
  type StoryContext,
  type VisualBrief,
  type VisualIntent,
  type SearchStrategy,
  type AssetCharacteristics,
  defaultVisualBrief,
  emptyStoryContext,
  intentPrefersVideo,
  flattenStrategy,
} from "./intelligence";
import {
  classifyVisualIntent,
  characteristicsFor,
  buildSearchStrategy,
} from "./search-strategy";

export interface Shot {
  id: string;
  sceneId: string;
  sceneNumber: number;
  order: number;
  start: number;
  end: number;
  duration: number;
  text: string;
  /** Typed intent — the retrieval system keys off this. */
  intent: VisualIntent;
  /** Human-readable phrase describing what the shot should show. */
  visualIntent: string;
  entities: string[];
  locations: string[];
  concepts: string[];
  /** 5-layer search strategy (exact → alternative). */
  searchStrategy: SearchStrategy;
  /** Flattened, ordered query list derived from the strategy. */
  searchQueries: string[];
  requiredAssetCharacteristics: AssetCharacteristics;
  assetType: "VIDEO" | "IMAGE";
  priority: number;
  narrativeRole: string;
}

export interface SceneForShots {
  id: string;
  sceneNumber: number;
  text: string;
  startWord: number;
  endWord: number;
  visualType: string;
  entities: string[];
  locations: string[];
  mood: string | null;
  searchQueries: string[];
  /** Injected editorial intent for this scene. */
  brief?: VisualBrief;
}

const MIN_SHOT = 1.5;
const MAX_SHOT = 4;
const FALLBACK_SHOT = 3;

const STOP = new Set([
  "the","a","an","and","or","but","of","to","in","on","at","for","with","from","by","as","is","are","was","were",
  "be","been","being","this","that","these","those","it","its","he","she","they","them","his","her","their","we",
  "you","your","our","i","me","my","not","no","so","if","then","than","too","very","just","about","into","over",
  "after","before","more","most","some","all","any","can","will","would","could","should","may","might","one","two",
  "had","has","have","do","does","did","up","out","who","what","when","where","why","how","which","there","here",
  "also","because","while","during","through","between","against","upon","such","each","other","many","much","still",
]);

function keywords(text: string, limit = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)) {
    if (raw.length < 4 || STOP.has(raw) || seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Documentary pacing: aim for frequent, intentional cuts. Denser scenes (lots of
 * named subjects / facts) get shorter shots so each subject gets its own visual.
 */
function targetShotLength(scene: SceneForShots): number {
  const words = scene.text.split(/\s+/).filter(Boolean).length || 1;
  const numbers = (scene.text.match(/\d[\d,.%$]*/g) || []).length;
  const density = (scene.entities.length + scene.locations.length + numbers * 2) / words;
  if (density > 0.22) return 2.0;
  if (density > 0.12) return 2.5;
  return 3.0;
}

/** Which entities/concepts/locations does THIS shot's text actually reference? */
function localContext(
  shotText: string,
  scene: SceneForShots,
  story: StoryContext,
  brief: VisualBrief
): { entities: string[]; locations: string[]; concepts: string[] } {
  const lower = shotText.toLowerCase();
  const pool = [...new Set([...brief.keyEntities, ...scene.entities, ...story.entities])];

  // Entities explicitly named in this shot win; otherwise inherit the scene's.
  const named = pool.filter((e) => lower.includes(e.toLowerCase()));
  const entities = (named.length ? named : brief.keyEntities.length ? brief.keyEntities : scene.entities).slice(0, 4);

  const locations = scene.locations.filter((l) => lower.includes(l.toLowerCase()));
  const resolvedLocations = (locations.length ? locations : scene.locations).slice(0, 2);

  const concepts = [...new Set([...brief.concepts, ...story.concepts])]
    .filter((c) => lower.includes(c.toLowerCase()));
  const resolvedConcepts = (concepts.length ? concepts : brief.concepts).slice(0, 3);

  return { entities, locations: resolvedLocations, concepts: resolvedConcepts };
}

export function planSceneShots(
  scene: SceneForShots,
  wordTimings: WordTiming[],
  startOrder: number,
  story: StoryContext
): Shot[] {
  const brief = scene.brief || defaultVisualBrief();
  const startIdx = scene.startWord - 1;
  const endIdx = Math.min(scene.endWord - 1, wordTimings.length - 1);
  const sceneWords = wordTimings.slice(Math.max(0, startIdx), endIdx + 1);
  if (sceneWords.length === 0) return [];

  const target = targetShotLength(scene);

  type Bucket = { words: WordTiming[]; start: number; end: number };
  const buckets: Bucket[] = [];
  let cur: WordTiming[] = [];
  let curStart = sceneWords[0].start;
  for (const w of sceneWords) {
    if (cur.length === 0) curStart = w.start;
    cur.push(w);
    if (w.end - curStart >= target) {
      buckets.push({ words: cur, start: curStart, end: w.end });
      cur = [];
    }
  }
  if (cur.length > 0) buckets.push({ words: cur, start: curStart, end: cur[cur.length - 1].end });

  // Merge a too-short trailing bucket back into its neighbor.
  if (buckets.length >= 2) {
    const last = buckets[buckets.length - 1];
    if (last.end - last.start < MIN_SHOT) {
      const prev = buckets[buckets.length - 2];
      prev.words.push(...last.words);
      prev.end = last.end;
      buckets.pop();
    }
  }

  return buckets.map((b, i) => {
    const text = b.words.map((w) => w.word).join(" ");
    const ctx = localContext(text, scene, story, brief);

    // Classify intent for THIS shot. The first shot of a scene inherits the
    // director's dominant intent; later shots are classified from their own text
    // so a scene can move PERSON → TECHNOLOGY → STATISTIC across its shots.
    const intent: VisualIntent =
      i === 0
        ? brief.dominantIntent
        : classifyVisualIntent(text, ctx, story);

    const strategy = buildSearchStrategy({
      shotText: text,
      intent,
      entities: ctx.entities,
      locations: ctx.locations,
      concepts: ctx.concepts,
      // Distribute the director's visual goals across ALL shots in the scene,
      // cycling through them so each shot gets a different specific goal.
      // Previously only shot 0 received goals; shots 1+ got nothing and fell
      // back to generic keywords — the single biggest accuracy killer.
      visualGoals: brief.visualGoals.length > 0
        ? [brief.visualGoals[i % brief.visualGoals.length]]
        : [],
      story,
    });
    const queries = flattenStrategy(strategy).slice(0, 8);
    const characteristics = characteristicsFor(intent, ctx, story);
    // The director's avoid-list hardens the "must avoid" tokens.
    characteristics.mustAvoid = [
      ...new Set([...characteristics.mustAvoid, ...brief.visualAvoid.map((s) => s.toLowerCase())]),
    ].slice(0, 6);

    const phrase =
      ctx.entities[0] ||
      brief.visualGoals[0] ||
      keywords(text, 4).join(" ") ||
      story.mainTopic;

    const duration = Math.max(MIN_SHOT, Math.min(MAX_SHOT, b.end - b.start));
    return {
      id: `shot-${scene.sceneNumber}-${i}`,
      sceneId: scene.id,
      sceneNumber: scene.sceneNumber,
      order: startOrder + i,
      start: b.start,
      end: b.end,
      duration,
      text,
      intent,
      visualIntent: phrase,
      entities: ctx.entities,
      locations: ctx.locations,
      concepts: ctx.concepts,
      searchStrategy: strategy,
      searchQueries: queries.length ? queries : [phrase],
      requiredAssetCharacteristics: characteristics,
      assetType: intentPrefersVideo(intent) ? "VIDEO" : "IMAGE",
      priority: brief.visualPriority,
      narrativeRole: brief.narrativeRole,
    };
  });
}

export function planAllShots(
  scenes: SceneForShots[],
  wordTimings: WordTiming[],
  story: StoryContext = emptyStoryContext()
): Shot[] {
  const shots: Shot[] = [];
  let order = 0;
  for (const scene of scenes) {
    const sceneShots = planSceneShots(scene, wordTimings, order, story);
    if (sceneShots.length === 0) {
      const brief = scene.brief || defaultVisualBrief();
      const intent = brief.dominantIntent;
      const ctx = { entities: brief.keyEntities.length ? brief.keyEntities : scene.entities, locations: scene.locations, concepts: brief.concepts };
      const strategy = buildSearchStrategy({
        shotText: scene.text,
        intent,
        entities: ctx.entities,
        locations: ctx.locations,
        concepts: ctx.concepts,
        visualGoals: brief.visualGoals,
        story,
      });
      shots.push({
        id: `shot-${scene.sceneNumber}-0`,
        sceneId: scene.id,
        sceneNumber: scene.sceneNumber,
        order,
        start: 0,
        end: FALLBACK_SHOT,
        duration: FALLBACK_SHOT,
        text: scene.text,
        intent,
        visualIntent: brief.visualGoals[0] || keywords(scene.text, 4).join(" ") || story.mainTopic,
        entities: ctx.entities,
        locations: ctx.locations,
        concepts: ctx.concepts,
        searchStrategy: strategy,
        searchQueries: flattenStrategy(strategy).slice(0, 8),
        requiredAssetCharacteristics: characteristicsFor(intent, ctx, story),
        assetType: intentPrefersVideo(intent) ? "VIDEO" : "IMAGE",
        priority: brief.visualPriority,
        narrativeRole: brief.narrativeRole,
      });
      order += 1;
      continue;
    }
    shots.push(...sceneShots);
    order += sceneShots.length;
  }
  return shots;
}
