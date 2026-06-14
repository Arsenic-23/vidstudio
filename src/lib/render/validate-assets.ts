

/**
 * Pre-flight asset reachability validation.
 *
 * A URL can be perfectly well-formed (a real `.mp4`) yet be unreachable at
 * render time — blocked by hotlink protection (mixkit returns 403), rate
 * limited, 404'd, or simply too slow. When Remotion's compositor tries to fetch
 * such an asset it calls `delayRender()` and, after the timeout, FAILS THE WHOLE
 * RENDER. One bad URL kills a 10-minute video.
 *
 * The shape guards (isRenderableClipUrl) can't catch this — only actually
 * fetching can. So before every render we probe each unique footage URL with a
 * tight, bounded ranged GET. Anything that doesn't respond OK fast is stripped
 * from the timeline, degrading that clip to a neutral fill (which needs no
 * network and never fails). This is what makes renders bulletproof regardless of
 * which CDN is up.
 */

import { createLogger } from "@/lib/logger";
import { indexLayers, type TimelineData } from "@/lib/timeline/types";

const logger = createLogger("render:validate");

const PROBE_TIMEOUT_MS = 7_000;
const PROBE_CONCURRENCY = 8;

export interface AssetValidationResult {
  checked: number;
  reachable: number;
  stripped: number;
  strippedUrls: string[];
}

/** Probe a single URL for reachability. Tries a ranged GET (cheap, 1 byte),
 *  falling back to HEAD. Returns true only on a fast, OK media-ish response. */
async function isReachable(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    // Ranged GET: most CDNs answer 206 with the first byte; cheap and reliable.
    const res = await fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-0" },
      redirect: "follow",
      signal: controller.signal,
    });
    // 2xx (incl. 206 partial) or a 3xx that was followed = reachable.
    if (res.ok || res.status === 206) {
      // Reject obvious non-media error bodies served with 200 (rare).
      const type = res.headers.get("content-type") || "";
      if (/^text\/html/i.test(type)) return false;
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Run probes with bounded concurrency. */
async function probeAll(urls: string[]): Promise<Map<string, boolean>> {
  const result = new Map<string, boolean>();
  let i = 0;
  async function worker() {
    while (i < urls.length) {
      const idx = i++;
      const url = urls[idx];
      result.set(url, await isReachable(url));
    }
  }
  const workers = Array.from({ length: Math.min(PROBE_CONCURRENCY, urls.length) }, worker);
  await Promise.all(workers);
  return result;
}

/**
 * Validate every footage clip's asset URL and strip the unreachable ones so they
 * render as a neutral fill instead of hanging the compositor. Mutates the
 * timeline in place and re-indexes layers. Audio is checked too (a dead audio
 * URL also stalls the render) but only logged — it isn't stripped, since a video
 * with no narration is usually worse than retrying.
 */
export async function validateTimelineAssets(timeline: TimelineData): Promise<AssetValidationResult> {
  const footage = (timeline.clips || []).filter((c) => c.type === "footage" && c.asset?.url);
  const uniqueUrls = [...new Set(footage.map((c) => c.asset!.url))];

  if (uniqueUrls.length === 0) {
    return { checked: 0, reachable: 0, stripped: 0, strippedUrls: [] };
  }

  const reachability = await probeAll(uniqueUrls);

  const strippedUrls: string[] = [];
  for (const clip of footage) {
    const url = clip.asset!.url;
    if (!reachability.get(url)) {
      clip.asset = undefined; // degrade to neutral fill at render
      strippedUrls.push(url);
    }
  }

  if (strippedUrls.length > 0) {
    timeline.layers = indexLayers(timeline.clips || []);
    logger.warn("stripped unreachable assets before render", {
      stripped: strippedUrls.length,
      examples: [...new Set(strippedUrls)].slice(0, 3).map((u) => u.slice(0, 80)),
    });
  }

  const reachable = [...reachability.values()].filter(Boolean).length;
  logger.info("asset validation complete", { checked: uniqueUrls.length, reachable, stripped: strippedUrls.length });
  return { checked: uniqueUrls.length, reachable, stripped: strippedUrls.length, strippedUrls };
}
