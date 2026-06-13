import { z } from "zod";
import { route, badRequest } from "@/lib/http";
import { withTimeout } from "@/lib/async";
import {
  searchPexels,
  searchPixabay,
  searchVecteezy,
  searchGoogleImages,
  searchEnvato,
  getKeylessStockAsset,
} from "@/lib/footage/sources";
import type { AssetResult } from "@/lib/footage/types";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api:search");



const Query = z.object({
  q: z.string().min(1).max(120),
  kind: z.enum(["video", "image", "all"]).optional(),
});

export const GET = route(async ({ req }) => {
  const url = new URL(req.url);
  const parsed = Query.safeParse({
    q: url.searchParams.get("q") ?? "",
    kind: url.searchParams.get("kind") ?? "all",
  });
  if (!parsed.success) throw badRequest("Query 'q' is required");
  const { q, kind } = parsed.data;
  const wantVideo = kind !== "image";
  const wantImage = kind !== "video";

  const tasks: Promise<AssetResult[]>[] = [];
  const run = (fn: (q: string, s: AbortSignal) => Promise<AssetResult[]>, ms: number) =>
    tasks.push(withTimeout((s) => fn(q, s), ms, "search").catch(() => []));

  if (wantVideo) {
    run(searchPexels, 8000);
    run(searchPixabay, 8000);
    run(searchEnvato, 20000);
  }
  if (wantImage) {
    run(searchVecteezy, 8000);
    run(searchGoogleImages, 8000);
  }

  const settled = await Promise.all(tasks);
  const merged = settled.flat();

  
  const seen = new Set<string>();
  const deduped = merged.filter((a) => {
    if (!a.url) return false;
    const key = a.url.split("?")[0].toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  
  deduped.sort((a, b) => b.qualityScore - a.qualityScore);
  const results = deduped.slice(0, 24);

  
  if (results.length === 0) {
    results.push(getKeylessStockAsset(q, wantVideo));
  }

  logger.info("library search", { q, kind, count: results.length });

  return {
    query: q,
    results: results.map((r) => ({
      name: r.name || q,
      url: r.url,
      thumbnailUrl: r.thumbnailUrl,
      type: r.type,
      source: r.source,
      duration: r.duration ?? null,
      width: r.width ?? null,
      height: r.height ?? null,
    })),
  };
});
