

/**
 * Shot assembly + Semantic Asset Matching.
 *
 * Retrieval is meaning-first. For each scene we collect a candidate pool using
 * the shot's layered search strategy, then rank candidates against the shot's
 * MEANING (intent, entities, concepts, location) — not just word overlap. The
 * most attractive clip does NOT win if it is contextually wrong.
 *
 * Ranking weights (per spec):
 *   40% semantic relevance · 20% entity match · 10% location · 10% concept
 *   10% visual quality · 5% motion quality · 5% diversity
 */

import { withTimeout } from "@/lib/async";
import { createLogger } from "@/lib/logger";
import { similarity } from "./engine";
import { AssetResult, SourceReport, SOURCE_TIER, isRenderableAssetUrl } from "./types";
import {
  searchPexels,
  searchPixabay,
  searchPexelsPhotos,
  searchPixabayImages,
  searchGoogleImages,
  searchEnvato,
  searchYouTube,
  getKeylessStockAsset,
} from "./sources";
import { extractClip, UsageTracker, type ExtractedClip } from "./clip-extraction";
import type { Shot } from "@/lib/planning/shots";
import type { AssetCharacteristics, StoryContext } from "@/lib/planning/intelligence";

const logger = createLogger("shots");

const API_TIMEOUT_MS = 8_000;
const SCRAPER_TIMEOUT_MS = 22_000;
const ENVATO_ANONYMOUS = !process.env.ENVATO_ELEMENTS_EMAIL;

export interface ShotAsset {
  shotId: string;
  sceneId: string;
  sceneNumber: number;
  order: number;
  start: number;
  end: number;
  duration: number;
  intent: string;
  narrativeRole: string;
  assetType: "VIDEO" | "IMAGE";
  url: string;
  thumbnailUrl: string;
  source: string;
  name: string;
  sourceDuration?: number;
  trimIn: number;
  trimOut: number;
  score: number;
  /** Component breakdown of the semantic score, for diagnostics + validation. */
  relevanceBreakdown?: ScoreBreakdown;
}

export interface ScoreBreakdown {
  semantic: number;
  entity: number;
  location: number;
  concept: number;
  quality: number;
  motion: number;
  total: number; // 0-100, pre-diversity
}

export interface SceneShotResult {
  sceneId: string;
  sceneNumber: number;
  shots: ShotAsset[];
  candidatesFound: number;
  /** The full deduped candidate pool — retained so validation can re-select. */
  pool: AssetResult[];
  diagnostics: SourceReport[];
}

async function execSource(
  source: string,
  fn: (s: AbortSignal) => Promise<AssetResult[]>,
  timeoutMs: number
): Promise<{ results: AssetResult[]; report: SourceReport }> {
  const start = Date.now();
  try {
    const results = await withTimeout(fn, timeoutMs, source);
    return { results, report: { source, status: "success", resultCount: results.length, durationMs: Date.now() - start } };
  } catch (err) {
    const status = (err as Error).name === "TimeoutError" ? "timeout" : "failed";
    return { results: [], report: { source, status, resultCount: 0, durationMs: Date.now() - start, error: (err as Error).message } };
  }
}

function dedupe(assets: AssetResult[]): AssetResult[] {
  const seen = new Set<string>();
  return assets.filter((a) => {
    // Renderable guard: only directly decodable media files survive, so a bad
    // URL can never reach the timeline and crash the compositor.
    if (!isRenderableAssetUrl(a.url)) return false;
    const key = a.url.split("?")[0].replace(/\/+$/, "").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Collect a candidate pool for a scene's shots. We prioritize the high-signal
 * layers of each shot's search strategy (exact/related), then back-fill with the
 * wider layers, so the pool is dense with on-topic assets before generic ones.
 */
async function collectCandidates(
  shots: Shot[],
  story?: StoryContext
): Promise<{ pool: AssetResult[]; diagnostics: SourceReport[] }> {
  // Rank queries by layer priority: a query appearing in an early layer of any
  // shot is more valuable than one only in a late fallback layer.
  const queryScore = new Map<string, number>();
  for (const shot of shots) {
    const layers: Array<[string[], number]> = [
      [shot.searchStrategy.exact, 5],
      [shot.searchStrategy.related, 4],
      [shot.searchStrategy.industry, 3],
      [shot.searchStrategy.context, 2],
      [shot.searchStrategy.alternative, 1],
    ];
    for (const [arr, weight] of layers) {
      for (const q of arr) {
        const k = q.toLowerCase();
        queryScore.set(k, Math.max(queryScore.get(k) || 0, weight));
      }
    }
  }

  // Inject story global topic/industries/technologies as broad on-topic safety net queries
  if (story) {
    const fallbacks = [
      story.mainTopic,
      ...story.industries,
      ...story.technologies,
    ].filter(Boolean).map((q) => q.toLowerCase());
    for (const f of fallbacks) {
      if (!queryScore.has(f)) {
        queryScore.set(f, 2); // lower priority, but present in the pool
      }
    }
  }

  // Slice queries to 6 to prevent API rate limit floods (Pexels, Pixabay, Google)
  let queries = [...queryScore.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([q]) => q)
    .slice(0, 6);

  // Guarantee mainTopic is always searched if not already included
  if (story?.mainTopic && !queries.includes(story.mainTopic.toLowerCase())) {
    queries.push(story.mainTopic.toLowerCase());
  }

  const wantsImages = shots.some((s) => s.assetType === "IMAGE");
  const wantsVideo = shots.some((s) => s.assetType === "VIDEO");

  // Named entities (people, companies, products) almost never appear in generic
  // stock VIDEO — Google Images is the reliable way to get the actual subject on
  // screen, then we Ken-Burns it. So we query Google for any shot that names a
  // specific entity, even video shots.
  const entityQueries = [
    ...new Set(
      shots
        .filter((s) => s.entities.length > 0 && ["PERSON", "COMPANY", "PRODUCT", "DOCUMENT", "EVENT"].includes(s.intent))
        .flatMap((s) => s.searchStrategy.exact.slice(0, 2))
        .map((q) => q.toLowerCase())
    ),
  ].slice(0, 6);

  const tasks: Promise<{ results: AssetResult[]; report: SourceReport }>[] = [];
  for (const q of queries) {
    if (wantsVideo) {
      tasks.push(execSource("PEXELS", (s) => searchPexels(q, s), API_TIMEOUT_MS));
      tasks.push(execSource("PIXABAY", (s) => searchPixabay(q, s), API_TIMEOUT_MS));
    }
    if (wantsImages) {
      tasks.push(execSource("PEXELS", (s) => searchPexelsPhotos(q, s), API_TIMEOUT_MS));
      tasks.push(execSource("PIXABAY", (s) => searchPixabayImages(q, s), API_TIMEOUT_MS));
      tasks.push(execSource("GOOGLE_IMAGES", (s) => searchGoogleImages(q, s), API_TIMEOUT_MS));
    }
  }
  // Google Images for the actual named subjects, regardless of media preference.
  for (const q of entityQueries) {
    tasks.push(execSource("GOOGLE_IMAGES", (s) => searchGoogleImages(q, s), API_TIMEOUT_MS));
  }
  // Premium scraped source on the two strongest queries only (it's slow).
  for (const primary of queries.slice(0, 2)) {
    tasks.push(execSource("ENVATO_ELEMENTS", (s) => searchEnvato(primary, s), SCRAPER_TIMEOUT_MS));
    tasks.push(execSource("YOUTUBE", (s) => searchYouTube(primary, s), API_TIMEOUT_MS));
  }

  const settled = await Promise.allSettled(tasks);
  const pool: AssetResult[] = [];
  const diagBySource = new Map<string, SourceReport>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    pool.push(...r.value.results);
    const rep = r.value.report;
    const ex = diagBySource.get(rep.source);
    if (ex) {
      ex.resultCount += rep.resultCount;
      ex.durationMs = Math.max(ex.durationMs, rep.durationMs);
      if (rep.status === "failed") ex.status = "failed";
    } else {
      diagBySource.set(rep.source, { ...rep });
    }
  }

  return { pool: dedupe(pool), diagnostics: [...diagBySource.values()] };
}

// ----------------------------------------------------------------------------
// Semantic scoring — the heart of meaning-first matching.
// ----------------------------------------------------------------------------

function tokenIncludes(haystack: string, needles: string[]): boolean {
  return needles.some((n) => n && haystack.includes(n.toLowerCase()));
}

/**
 * Score a candidate against a shot's MEANING. Returns a 0-100 composite with a
 * component breakdown. Correct context outweighs aesthetics by design.
 */
export function scoreCandidate(asset: AssetResult, shot: Shot): { score: number; breakdown: ScoreBreakdown } {
  const name = (asset.name || "").toLowerCase();
  const chars: AssetCharacteristics = shot.requiredAssetCharacteristics;

  // 50% — semantic relevance: similarity of the asset name to the full shot
  // meaning (intent phrase + entities + concepts + narration text).
  const meaning = `${shot.visualIntent} ${shot.entities.join(" ")} ${shot.concepts.join(" ")} ${chars.setting} ${shot.text}`;
  let semantic = similarity(asset.name || "", meaning) * 100;
  // hard guard: penalize candidates that hit an explicit "avoid" token
  if (chars.mustAvoid.length && tokenIncludes(name, chars.mustAvoid)) semantic *= 0.3;
  const semanticPts = (Math.min(100, semantic) / 100) * 50;

  // 25% — entity match: does the asset actually depict the named subject?
  let entity = 0;
  if (shot.entities.length === 0) {
    entity = 55; // no entity to match → neutral, not penalized
  } else if (tokenIncludes(name, shot.entities)) {
    entity = 100;
  } else if (tokenIncludes(name, chars.mustInclude)) {
    entity = 70;
  } else {
    entity = 10; // heavily penalize assets that don't match any entity
  }
  const entityPts = (entity / 100) * 25;

  // 10% — location match.
  const location = shot.locations.length === 0 ? 55 : tokenIncludes(name, shot.locations) ? 100 : 25;
  const locationPts = (location / 100) * 10;

  // 10% — concept match.
  const concept = shot.concepts.length === 0 ? 55 : tokenIncludes(name, shot.concepts) ? 100 : 30;
  const conceptPts = (concept / 100) * 10;

  // 5% — visual quality (resolution + source tier).
  let quality = 40;
  if (asset.width && asset.width >= 1920) quality += 35;
  else if (asset.width && asset.width >= 1280) quality += 18;
  quality += Math.min(25, (SOURCE_TIER[asset.source] ?? 0) * 1.4);
  const qualityPts = (Math.min(100, quality) / 100) * 5;

  // 5% — motion quality: right media type + motion expectation.
  let motion = 50;
  if (shot.assetType === "VIDEO" && asset.type === "VIDEO") motion = 100;
  else if (shot.assetType === "IMAGE" && asset.type === "IMAGE") motion = 100;
  else if (shot.assetType === "IMAGE" && asset.type === "VIDEO") motion = 55;
  else motion = 30;
  if (chars.motion === "static" && asset.type === "IMAGE") motion = Math.min(100, motion + 10);
  if (chars.motion === "dynamic" && asset.type === "VIDEO") motion = Math.min(100, motion + 5);
  const motionPts = (motion / 100) * 5;

  let total = semanticPts + entityPts + locationPts + conceptPts + qualityPts + motionPts;

  // Severe penalty for media type mismatch to ensure we get videos when requested
  if (shot.assetType === "VIDEO" && asset.type === "IMAGE") {
    total -= 40;
  } else if (shot.assetType === "IMAGE" && asset.type === "VIDEO") {
    total -= 10;
  }

  // source guards that aren't about meaning
  if (asset.source === "STOCK") total -= 12;
  if (asset.source === "ENVATO_ELEMENTS" && ENVATO_ANONYMOUS) total -= 40;

  total = Math.max(0, Math.min(100, total));
  return {
    score: total,
    breakdown: {
      semantic: round(semanticPts), entity: round(entityPts), location: round(locationPts),
      concept: round(conceptPts), quality: round(qualityPts), motion: round(motionPts), total: round(total),
    },
  };
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Rank the pool for a shot, applying the 5% diversity weight via the tracker's
 * multi-axis repetition penalty.
 */
export function rankForShot(
  shot: Shot,
  pool: AssetResult[],
  tracker: UsageTracker
): Array<{ asset: AssetResult; score: number; breakdown: ScoreBreakdown }> {
  return pool
    .map((asset) => {
      const { score, breakdown } = scoreCandidate(asset, shot);
      // diversity is worth up to ~5 pts; penalty can exceed that to break ties
      // and actively discourage repetition (its own weighted axis).
      const penalty = tracker.penalty(asset.url, shot.order, {
        source: asset.source,
        visualType: shot.intent,
        entities: shot.entities,
      });
      return { asset, score: score - penalty * 0.8, breakdown };
    })
    .sort((a, b) => b.score - a.score);
}

function assignShots(shots: Shot[], pool: AssetResult[], tracker: UsageTracker): ShotAsset[] {
  const out: ShotAsset[] = [];

  for (const shot of shots) {
    const ranked = rankForShot(shot, pool, tracker);
    let chosen = ranked[0];

    // ALWAYS prefer a fresh asset over a reused one. For IMAGES, we absolutely
    // forbid reuse to prevent repetition. For videos, we only reuse if the fresh
    // candidate scores dramatically lower (40+ points).
    if (chosen && tracker.get(chosen.asset.url)) {
      const fresh = ranked.find((r) => !tracker.get(r.asset.url));
      if (fresh) {
        const isImage = chosen.asset.type === "IMAGE" || fresh.asset.type === "IMAGE";
        if (isImage || fresh.score > chosen.score - 40) {
          chosen = fresh;
        }
      }
    }

    let assetResult: AssetResult;
    let breakdown: ScoreBreakdown | undefined;
    if (chosen && chosen.score > 20) {
      assetResult = chosen.asset;
      breakdown = chosen.breakdown;
    } else {
      assetResult = getKeylessStockAsset(shot.visualIntent || shot.text, shot.assetType === "VIDEO", shot.id);
    }

    let clip: ExtractedClip;
    if (assetResult.type === "VIDEO") {
      clip = extractClip(assetResult.duration, shot.duration, shot.order, tracker.usedWindows(assetResult.url));
    } else {
      clip = { trimIn: 0, trimOut: shot.duration };
    }
    tracker.record(assetResult.url, shot.order, clip, {
      source: assetResult.source,
      visualType: shot.intent,
      entities: shot.entities,
    });

    out.push({
      shotId: shot.id,
      sceneId: shot.sceneId,
      sceneNumber: shot.sceneNumber,
      order: shot.order,
      start: shot.start,
      end: shot.end,
      duration: shot.duration,
      intent: shot.intent,
      narrativeRole: shot.narrativeRole,
      assetType: assetResult.type === "VIDEO" ? "VIDEO" : "IMAGE",
      url: assetResult.url,
      thumbnailUrl: assetResult.thumbnailUrl,
      source: assetResult.source,
      name: assetResult.name || shot.visualIntent,
      sourceDuration: assetResult.duration,
      trimIn: clip.trimIn,
      trimOut: clip.trimOut,
      score: chosen?.score ?? 0,
      relevanceBreakdown: breakdown,
    });
  }

  return out;
}

export async function assembleSceneShots(
  shots: Shot[],
  tracker: UsageTracker,
  story?: StoryContext
): Promise<SceneShotResult> {
  if (shots.length === 0) {
    return { sceneId: "", sceneNumber: 0, shots: [], candidatesFound: 0, pool: [], diagnostics: [] };
  }
  const { pool, diagnostics } = await collectCandidates(shots, story);
  const assigned = assignShots(shots, pool, tracker);
  logger.info("scene shots assembled", {
    scene: shots[0].sceneNumber,
    shots: shots.length,
    candidates: pool.length,
    distinctAssets: new Set(assigned.map((a) => a.url)).size,
  });
  return {
    sceneId: shots[0].sceneId,
    sceneNumber: shots[0].sceneNumber,
    shots: assigned,
    candidatesFound: pool.length,
    pool,
    diagnostics,
  };
}
