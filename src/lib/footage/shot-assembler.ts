

import { withTimeout } from "@/lib/async";
import { createLogger } from "@/lib/logger";
import { similarity } from "./engine";
import { AssetResult, SourceReport, SOURCE_TIER, isUsableUrl } from "./types";
import {
  searchPexels,
  searchPixabay,
  searchPexelsPhotos,
  searchPixabayImages,
  searchVecteezy,
  searchGoogleImages,
  searchEnvato,
  searchYouTube,
  getKeylessStockAsset,
} from "./sources";
import { extractClip, UsageTracker, type ExtractedClip } from "./clip-extraction";
import type { Shot } from "@/lib/planning/shots";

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
  assetType: "VIDEO" | "IMAGE";
  url: string;
  thumbnailUrl: string;
  source: string;
  name: string;
  sourceDuration?: number;
  trimIn: number;
  trimOut: number;
  score: number;
}

export interface SceneShotResult {
  sceneId: string;
  sceneNumber: number;
  shots: ShotAsset[];
  candidatesFound: number;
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
    if (!isUsableUrl(a.url)) return false;
    const key = a.url.split("?")[0].replace(/\/+$/, "").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}


async function collectCandidates(shots: Shot[]): Promise<{ pool: AssetResult[]; diagnostics: SourceReport[] }> {
  
  const queries = [...new Set(shots.flatMap((s) => s.searchQueries))].slice(0, 12);
  const wantsImages = shots.some((s) => s.assetType === "IMAGE");

  const tasks: Promise<{ results: AssetResult[]; report: SourceReport }>[] = [];
  for (const q of queries) {
    tasks.push(execSource("PEXELS", (s) => searchPexels(q, s), API_TIMEOUT_MS));
    tasks.push(execSource("PIXABAY", (s) => searchPixabay(q, s), API_TIMEOUT_MS));
    if (wantsImages) {
      
      
      tasks.push(execSource("PEXELS", (s) => searchPexelsPhotos(q, s), API_TIMEOUT_MS));
      tasks.push(execSource("PIXABAY", (s) => searchPixabayImages(q, s), API_TIMEOUT_MS));
      tasks.push(execSource("VECTEEZY", (s) => searchVecteezy(q, s), API_TIMEOUT_MS));
      tasks.push(execSource("GOOGLE_IMAGES", (s) => searchGoogleImages(q, s), API_TIMEOUT_MS));
    }
  }
  
  const primary = queries[0];
  if (primary) {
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


function scoreCandidate(asset: AssetResult, shot: Shot): number {
  const ctx = `${shot.entities.join(" ")} ${shot.locations.join(" ")} ${shot.visualIntent} ${shot.text}`;
  let score = Math.round(similarity(asset.name || "", ctx) * 40);
  score += SOURCE_TIER[asset.source] ?? 0;

  
  if (shot.assetType === "VIDEO" && asset.type === "VIDEO") score += 16;
  else if (shot.assetType === "IMAGE" && asset.type === "IMAGE") score += 16;
  else if (shot.assetType === "IMAGE" && asset.type === "VIDEO") score += 4; 
  else score += 2;

  if (asset.width && asset.width >= 1920) score += 8;
  else if (asset.width && asset.width >= 1280) score += 4;

  
  const name = (asset.name || "").toLowerCase();
  if (shot.entities.some((e) => e && name.includes(e.toLowerCase()))) score += 8;
  if (shot.locations.some((l) => l && name.includes(l.toLowerCase()))) score += 6;

  if (asset.source === "STOCK") score -= 12;
  if (asset.source === "ENVATO_ELEMENTS" && ENVATO_ANONYMOUS) score -= 40;
  return score;
}


function assignShots(shots: Shot[], pool: AssetResult[], tracker: UsageTracker): ShotAsset[] {
  const out: ShotAsset[] = [];

  for (const shot of shots) {
    
    const ranked = pool
      .map((asset) => ({ asset, score: scoreCandidate(asset, shot) - tracker.penalty(asset.url, shot.order) }))
      .sort((a, b) => b.score - a.score);

    let chosen = ranked[0];
    
    if (chosen && tracker.get(chosen.asset.url)) {
      const fresh = ranked.find((r) => !tracker.get(r.asset.url));
      if (fresh && fresh.score > chosen.score - 25) chosen = fresh;
    }

    let assetResult: AssetResult;
    if (chosen && chosen.score > 0) {
      assetResult = chosen.asset;
    } else {
      
      assetResult = getKeylessStockAsset(shot.visualIntent || shot.text, shot.assetType === "VIDEO");
    }

    
    let clip: ExtractedClip;
    if (assetResult.type === "VIDEO") {
      clip = extractClip(assetResult.duration, shot.duration, shot.order, tracker.usedWindows(assetResult.url));
    } else {
      clip = { trimIn: 0, trimOut: shot.duration };
    }
    tracker.record(assetResult.url, shot.order, clip);

    out.push({
      shotId: shot.id,
      sceneId: shot.sceneId,
      sceneNumber: shot.sceneNumber,
      order: shot.order,
      start: shot.start,
      end: shot.end,
      duration: shot.duration,
      intent: shot.intent,
      assetType: assetResult.type === "VIDEO" ? "VIDEO" : "IMAGE",
      url: assetResult.url,
      thumbnailUrl: assetResult.thumbnailUrl,
      source: assetResult.source,
      name: assetResult.name || shot.visualIntent,
      sourceDuration: assetResult.duration,
      trimIn: clip.trimIn,
      trimOut: clip.trimOut,
      score: chosen?.score ?? 0,
    });
  }

  return out;
}


export async function assembleSceneShots(shots: Shot[], tracker: UsageTracker): Promise<SceneShotResult> {
  if (shots.length === 0) {
    return { sceneId: "", sceneNumber: 0, shots: [], candidatesFound: 0, diagnostics: [] };
  }
  const { pool, diagnostics } = await collectCandidates(shots);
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
    diagnostics,
  };
}
