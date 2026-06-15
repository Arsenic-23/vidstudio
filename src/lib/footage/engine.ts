

import { withTimeout } from "@/lib/async";
import { createLogger } from "@/lib/logger";
import {
  AssetResult,
  SceneAssetMatch,
  SourceReport,
  SOURCE_TIER,
  isRenderableAssetUrl,
} from "./types";
import {
  searchEnvato,
  searchPexels,
  searchPixabay,
  searchYouTube,
  searchGoogleImages,
  generateWithVeo,
  getKeylessStockAsset,
} from "./sources";

const logger = createLogger("footage");

const API_TIMEOUT_MS = 8_000;
const SCRAPER_TIMEOUT_MS = 25_000;
const MIN_ACCEPTABLE_SCORE = 52;


const ENVATO_ANONYMOUS = !process.env.ENVATO_ELEMENTS_EMAIL;

interface PlanScene {
  id: string;
  sceneNumber: number;
  text: string;
  visualType: string;
  entities: string[];
  locations: string[];
  mood: string | null;
  metadata: unknown;
}



const STOP_WORDS = new Set([
  "the","and","for","with","from","that","this","are","was","were","been","have","has","had","not","but","what","all",
  "when","who","will","can","more","into","its","also","how","than","then","them","these","some","her","him","his","they",
  "you","your","our","out","about","just","over","after","stock","footage","video","image","photo","clip","preview","free",
  "download","hd","4k","cinematic","aerial",
]);

function tokens(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function bigrams(words: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < words.length - 1; i++) out.add(`${words[i]} ${words[i + 1]}`);
  return out;
}


export function similarity(a: string, b: string): number {
  const wa = tokens(a);
  const wb = tokens(b);
  if (wa.length === 0 || wb.length === 0) return 0;
  const sa = new Set(wa);
  const sb = new Set(wb);
  let inter = 0;
  for (const w of sa) if (sb.has(w)) inter++;
  const union = new Set([...sa, ...sb]).size;
  const jaccard = union === 0 ? 0 : inter / union;

  const ba = bigrams(wa);
  const bb = bigrams(wb);
  let phrase = 0;
  for (const g of ba) if (bb.has(g)) phrase++;
  const phraseBonus = Math.min(0.3, phrase * 0.15);

  return Math.min(1, jaccard + phraseBonus);
}

function rankAssets(assets: AssetResult[], scene: PlanScene): AssetResult[] {
  const entities = scene.entities.map((e) => e.toLowerCase());
  const locations = scene.locations.map((l) => l.toLowerCase());
  const sceneText = `${entities.join(" ")} ${locations.join(" ")} ${scene.text}`;
  const wantsVideo = scene.visualType === "VIDEO" || scene.visualType === "ANIMATION";
  const idealDuration = Math.max(2, tokens(scene.text).length * 0.4);

  return assets
    .map((asset) => {
      let score = 0;
      const name = (asset.name || "").toLowerCase();

      
      score += Math.round(similarity(asset.name || "", sceneText) * 34);

      
      score += SOURCE_TIER[asset.source] ?? 0;

      
      if (wantsVideo && asset.type === "VIDEO") score += 40;
      else if (!wantsVideo && asset.type === "IMAGE") score += 15;
      else if (wantsVideo && asset.type === "IMAGE") score -= 30;
      else score += 6; 

      
      if (asset.width && asset.width >= 1920) score += 10;
      else if (asset.width && asset.width >= 1280) score += 5;

      
      if (asset.duration && wantsVideo) {
        const diff = Math.abs(asset.duration - idealDuration);
        if (diff <= 2) score += 10;
        else if (diff <= 5) score += 6;
        else if (diff <= 10) score += 3;
      }

      // Strongly prefer clips that literally name the entity/location in metadata.
      if (entities.some((e) => e && name.includes(e))) score += 18;
      if (locations.some((l) => l && name.includes(l))) score += 12;

      
      const rawAvg = (asset.relevanceScore + asset.qualityScore + asset.entityMatchScore) / 3;
      score += Math.round((rawAvg / 100) * 12);

      
      if (asset.source === "STOCK") score -= 10;

      
      
      
      
      if (asset.source === "ENVATO_ELEMENTS" && ENVATO_ANONYMOUS) score -= 40;

      const compositeScore = Math.max(0, Math.min(115, score));
      return { ...asset, compositeScore, relevanceScore: compositeScore };
    })
    .sort((a, b) => (b.compositeScore || 0) - (a.compositeScore || 0));
}



function generateQueries(scene: PlanScene): string[] {
  const queries: string[] = [];
  const metadata = scene.metadata as { searchQueries?: string[] } | null;

  // Trust the AI planner's curated search queries first — they come from the
  // 5-layer search strategy that was built with full story context.
  if (metadata?.searchQueries?.length) {
    queries.push(...metadata.searchQueries);
  }

  // Only add supplementary queries if the planner didn't provide enough.
  if (queries.length < 3) {
    const [entity] = scene.entities;
    const [location] = scene.locations;
    // Clean entity queries — no 'stock footage' or 'cinematic' noise.
    if (entity) {
      queries.push(entity);
      if (location) queries.push(`${entity} ${location}`);
    }
    if (location && !entity) {
      queries.push(location);
    }
  }

  return [...new Set(queries.filter((q) => q.length > 2))].slice(0, 8);
}

function dedupe(assets: AssetResult[]): AssetResult[] {
  const seen = new Set<string>();
  return assets.filter((a) => {
    if (!isRenderableAssetUrl(a.url)) return false;
    const key = a.url.split("?")[0].replace(/\/+$/, "").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function strategyFor(visualType: string): string {
  switch (visualType) {
    case "VIDEO":
    case "ANIMATION":
      return "video_search";
    case "MAP":
      return "map_generation";
    case "DOCUMENT":
      return "text_overlay";
    case "STAT_CARD":
      return "stat_generation";
    default:
      return "image_search";
  }
}



async function execSource(
  source: string,
  fn: (signal: AbortSignal) => Promise<AssetResult[]>,
  timeoutMs: number
): Promise<{ results: AssetResult[]; report: SourceReport }> {
  const start = Date.now();
  try {
    const results = await withTimeout(fn, timeoutMs, source);
    return { results, report: { source, status: "success", resultCount: results.length, durationMs: Date.now() - start } };
  } catch (err) {
    const status = (err as Error).name === "TimeoutError" ? "timeout" : "failed";
    logger.warn("source failed", { source, status, error: (err as Error).message });
    return {
      results: [],
      report: { source, status, resultCount: 0, durationMs: Date.now() - start, error: (err as Error).message },
    };
  }
}

export async function findAssetsForScene(scene: PlanScene): Promise<SceneAssetMatch> {
  const queries = generateQueries(scene);
  const strategy = strategyFor(scene.visualType);
  
  
  
  const prefersVideo = strategy === "video_search";

  const tasks: Promise<{ results: AssetResult[]; report: SourceReport }>[] = [];

  // Use the top 3 queries for the main free APIs (instead of all queries
  // for each source — that causes API floods with diminishing returns).
  const topQueries = queries.slice(0, 3);
  for (const query of topQueries) {
    tasks.push(execSource("PEXELS", (s) => searchPexels(query, s), API_TIMEOUT_MS));
    tasks.push(execSource("PIXABAY", (s) => searchPixabay(query, s), API_TIMEOUT_MS));
  }

  // Google Images for the most specific query only (usually a named person/entity).
  if (queries[0]) {
    tasks.push(execSource("GOOGLE_IMAGES", (s) => searchGoogleImages(queries[0], s), API_TIMEOUT_MS));
  }

  // ALWAYS search Envato — it has the best quality library. Use the top query.
  if (queries[0]) {
    tasks.push(execSource("ENVATO_ELEMENTS", (s) => searchEnvato(queries[0], s), SCRAPER_TIMEOUT_MS));
  }

  // YouTube only for video-preferred scenes.
  if (prefersVideo && queries[0]) {
    tasks.push(execSource("YOUTUBE", (s) => searchYouTube(queries[0], s), API_TIMEOUT_MS));
  }

  const settled = await Promise.allSettled(tasks);

  let all: AssetResult[] = [];
  const diagnostics: SourceReport[] = [];
  const seenSource = new Map<string, SourceReport>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    all.push(...r.value.results);
    const rep = r.value.report;
    const existing = seenSource.get(rep.source);
    if (existing) {
      existing.resultCount += rep.resultCount;
      existing.durationMs = Math.max(existing.durationMs, rep.durationMs);
      if (rep.status === "failed") existing.status = "failed";
      else if (rep.status === "timeout" && existing.status === "success") existing.status = "timeout";
      if (rep.error && !existing.error) existing.error = rep.error;
    } else {
      const copy = { ...rep };
      seenSource.set(rep.source, copy);
      diagnostics.push(copy);
    }
  }

  all = dedupe(all);
  const ranked = rankAssets(all, scene);
  let selected: AssetResult | null = ranked[0] || null;

  
  if (!selected || (selected.compositeScore || 0) < MIN_ACCEPTABLE_SCORE) {
    const prompt = `${scene.text.slice(0, 100)}, ${scene.mood || "cinematic"} mood, cinematic, high quality, 4K`;
    const generated = await generateWithVeo(prompt);
    if (generated) {
      generated.compositeScore = 70;
      selected = generated;
      ranked.unshift(generated);
      diagnostics.push({ source: "AI_GENERATED", status: "success", resultCount: 1, durationMs: 0 });
    }
  }

  
  if (!selected) {
    const primary = queries[0] || tokens(scene.text).slice(0, 3).join(" ") || "abstract";
    selected = getKeylessStockAsset(primary, prefersVideo, scene.id);
    ranked.push(selected);
    diagnostics.push({ source: "STOCK", status: "success", resultCount: 1, durationMs: 0 });
  }

  logger.info("scene matched", {
    scene: scene.sceneNumber,
    found: all.length,
    best: selected?.source,
    score: selected?.compositeScore,
  });

  return {
    sceneId: scene.id,
    sceneNumber: scene.sceneNumber,
    assets: ranked.slice(0, 10),
    selectedAsset: selected,
    strategy,
    diagnostics,
  };
}
