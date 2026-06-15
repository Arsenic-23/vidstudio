

import { withTimeout, HttpError } from "@/lib/async";
import { searchEnvatoElements } from "@/lib/envato-elements";
import { AssetResult, isUsableUrl, isRenderableAssetUrl } from "./types";

async function getJson<T>(url: string, signal: AbortSignal, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal });
  if (!res.ok) throw new HttpError(res.status, url, (await res.text().catch(() => "")).slice(0, 200));
  return res.json() as Promise<T>;
}

/**
 * YouTube is intentionally disabled as a footage source.
 *
 * The YouTube Data API only returns metadata + a `watch?v=` PAGE URL — never a
 * downloadable video stream. Feeding such a URL to Remotion's compositor crashes
 * the entire render ("Invalid data found when processing input"). Producing a
 * renderable clip would require a server-side downloader (e.g. yt-dlp) plus
 * re-hosting, which we don't run. Until that exists, returning YouTube results
 * does more harm than good, so this is a no-op.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function searchYouTube(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  return [];
}

export async function searchGoogleImages(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const apiKey = process.env.GOOGLE_CUSTOM_SEARCH_KEY;
  const cx = process.env.GOOGLE_SEARCH_ENGINE_ID;
  if (!apiKey || !cx) return [];
  const url = new URL("https://www.googleapis.com/customsearch/v1");
  url.searchParams.set("key", apiKey);
  url.searchParams.set("cx", cx);
  url.searchParams.set("q", query);
  url.searchParams.set("searchType", "image");
  url.searchParams.set("num", "5");
  url.searchParams.set("imgSize", "large");
  url.searchParams.set("safe", "active");
  interface GImage {
    link: string;
    title?: string;
    image?: { thumbnailLink?: string; width?: number; height?: number };
  }
  const data = await getJson<{ items?: GImage[] }>(url.toString(), signal);
  return (data.items || [])
    .map((item) => ({
      url: item.link,
      thumbnailUrl: item.image?.thumbnailLink || item.link,
      source: "GOOGLE_IMAGES",
      type: "IMAGE" as const,
      relevanceScore: 70,
      qualityScore: 65,
      entityMatchScore: 55,
      width: item.image?.width,
      height: item.image?.height,
      name: item.title || "",
    }))
    // Google can return links to HTML pages or unsupported formats — keep only
    // directly decodable image files so renders never choke on them.
    .filter((a) => isRenderableAssetUrl(a.url));
}

export async function searchVecteezy(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const apiKey = process.env.VECTEEZY_API_KEY;
  if (!apiKey) return [];
  const url = new URL("https://api.vecteezy.com/v1/resources");
  url.searchParams.set("query", query);
  url.searchParams.set("type", "photo");
  url.searchParams.set("per_page", "5");
  interface VzItem { url: string; thumbnail?: string; title?: string }
  const data = await getJson<{ data?: VzItem[] }>(url.toString(), signal, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  return (data.data || [])
    .map((item) => ({
      url: item.url,
      thumbnailUrl: item.thumbnail || item.url,
      source: "VECTEEZY",
      type: "IMAGE" as const,
      relevanceScore: 72,
      qualityScore: 82,
      entityMatchScore: 55,
      name: item.title || "",
    }))
    .filter((a) => isUsableUrl(a.url));
}

export async function searchPexels(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) return [];
  const url = new URL("https://api.pexels.com/videos/search");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "5");
  url.searchParams.set("size", "medium");
  url.searchParams.set("orientation", "landscape");
  interface PxFile { quality: string; width: number; height?: number; link: string }
  interface PxVideo { video_files?: PxFile[]; image?: string; duration?: number; url?: string }
  const data = await getJson<{ videos?: PxVideo[] }>(url.toString(), signal, {
    headers: { Authorization: apiKey },
  });
  return (data.videos || [])
    .map((video) => {
      const files = video.video_files || [];
      const best =
        files.find((f) => f.quality === "hd" && f.width >= 1920) ||
        files.find((f) => f.quality === "hd") ||
        files.find((f) => f.quality === "sd") ||
        files[0];
      return {
        url: best?.link || "",
        thumbnailUrl: video.image || "",
        source: "PEXELS",
        type: "VIDEO" as const,
        relevanceScore: 75,
        qualityScore: 85,
        entityMatchScore: 60,
        duration: video.duration || undefined,
        width: best?.width,
        height: best?.height,
        name: video.url?.split("/").filter(Boolean).pop()?.replace(/-/g, " ") || "Pexels Video",
      };
    })
    .filter((a) => isUsableUrl(a.url));
}

export async function searchPixabay(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const apiKey = process.env.PIXABAY_API_KEY;
  if (!apiKey) return [];
  const url = new URL("https://pixabay.com/api/videos/");
  url.searchParams.set("key", apiKey);
  url.searchParams.set("q", query);
  url.searchParams.set("per_page", "5");
  url.searchParams.set("safesearch", "true");
  interface PbFile { url: string; width?: number; height?: number }
  interface PbHit { videos?: { large?: PbFile; medium?: PbFile }; picture_id?: string; duration?: number; tags?: string }
  const data = await getJson<{ hits?: PbHit[] }>(url.toString(), signal);
  return (data.hits || [])
    .map((hit) => {
      const best = hit.videos?.large || hit.videos?.medium;
      return {
        url: best?.url || "",
        thumbnailUrl: hit.picture_id ? `https://i.vimeocdn.com/video/${hit.picture_id}_640x360.jpg` : "",
        source: "PIXABAY",
        type: "VIDEO" as const,
        relevanceScore: 70,
        qualityScore: 78,
        entityMatchScore: 55,
        duration: hit.duration || undefined,
        width: best?.width,
        height: best?.height,
        name: hit.tags || "Pixabay Video",
      };
    })
    .filter((a) => isUsableUrl(a.url));
}

export async function searchPexelsPhotos(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) return [];
  const url = new URL("https://api.pexels.com/v1/search");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "8");
  url.searchParams.set("orientation", "landscape");
  interface PxPhoto { src?: { large2x?: string; large?: string; original?: string; medium?: string }; width?: number; height?: number; alt?: string }
  const data = await getJson<{ photos?: PxPhoto[] }>(url.toString(), signal, { headers: { Authorization: apiKey } });
  return (data.photos || [])
    .map((p) => ({
      url: p.src?.large2x || p.src?.original || p.src?.large || "",
      thumbnailUrl: p.src?.medium || p.src?.large || "",
      source: "PEXELS",
      type: "IMAGE" as const,
      relevanceScore: 74,
      qualityScore: 84,
      entityMatchScore: 58,
      width: p.width,
      height: p.height,
      name: p.alt || "Pexels Photo",
    }))
    .filter((a) => isUsableUrl(a.url));
}

export async function searchPixabayImages(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const apiKey = process.env.PIXABAY_API_KEY;
  if (!apiKey) return [];
  const url = new URL("https://pixabay.com/api/");
  url.searchParams.set("key", apiKey);
  url.searchParams.set("q", query);
  url.searchParams.set("per_page", "8");
  url.searchParams.set("image_type", "photo");
  url.searchParams.set("safesearch", "true");
  url.searchParams.set("orientation", "horizontal");
  interface PbImg { largeImageURL?: string; webformatURL?: string; previewURL?: string; imageWidth?: number; imageHeight?: number; tags?: string }
  const data = await getJson<{ hits?: PbImg[] }>(url.toString(), signal);
  return (data.hits || [])
    .map((h) => ({
      url: h.largeImageURL || h.webformatURL || "",
      thumbnailUrl: h.previewURL || h.webformatURL || "",
      source: "PIXABAY",
      type: "IMAGE" as const,
      relevanceScore: 70,
      qualityScore: 80,
      entityMatchScore: 55,
      width: h.imageWidth,
      height: h.imageHeight,
      name: h.tags || "Pixabay Photo",
    }))
    .filter((a) => isUsableUrl(a.url));
}

export async function searchEnvato(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const results = await searchEnvatoElements(query, 5, signal);
  return results
    .filter((item) => isUsableUrl(item.previewVideoUrl))
    .map((item) => ({
      url: item.previewVideoUrl as string,
      thumbnailUrl: item.thumbnailUrl,
      source: "ENVATO_ELEMENTS",
      type: "VIDEO" as const,
      relevanceScore: 85,
      qualityScore: 92,
      entityMatchScore: 75,
      name: item.title || "",
    }));
}

export async function generateWithVeo(prompt: string): Promise<AssetResult | null> {
  const apiKey = process.env.GOOGLE_VEO_API_KEY;
  if (!apiKey) return null;
  try {
    const data = await withTimeout(
      async (signal) =>
        getJson<{ predictions?: Array<{ videoUri?: string }> }>(
          "https://generativelanguage.googleapis.com/v1beta/models/veo-2.0-generate-001:predictLongRunning",
          signal,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ instances: [{ prompt }], parameters: { aspectRatio: "16:9", durationSeconds: 5 } }),
          }
        ),
      30_000,
      "veo"
    );
    const url = data.predictions?.[0]?.videoUri;
    if (!isUsableUrl(url)) return null;
    return {
      url,
      thumbnailUrl: "",
      source: "AI_GENERATED",
      type: "VIDEO",
      relevanceScore: 90,
      qualityScore: 80,
      entityMatchScore: 85,
      duration: 5,
      name: `AI Generated: ${prompt.slice(0, 50)}`,
    };
  } catch {
    return null;
  }
}



/**
 * Last-resort keyless stock asset.
 *
 * Previously this returned mixkit preview videos, but mixkit now blocks hotlink
 * fetches (HTTP 403) — those URLs hang Remotion's compositor and FAIL the whole
 * render. There is no free stock-VIDEO CDN we can rely on without an API key, so
 * the keyless fallback always returns a reachable still image (picsum, which is
 * stable and serves 200). A still with a gentle Ken Burns move is a perfectly
 * acceptable last resort and — critically — never breaks the render. Real
 * footage from Pexels/Pixabay/Google still wins; this only appears when a shot
 * found nothing at all. The `isVideo` arg is kept for signature compatibility.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function getKeylessStockAsset(query: string, isVideo: boolean, salt?: string): AssetResult {
  const baseSeed = query.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "default";
  const seed = salt ? `${baseSeed}-${salt}` : baseSeed;
  return {
    url: `https://picsum.photos/seed/${seed}/1920/1080`,
    thumbnailUrl: `https://picsum.photos/seed/${seed}/400/225`,
    source: "STOCK",
    type: "IMAGE",
    relevanceScore: 20,
    qualityScore: 55,
    entityMatchScore: 10,
    compositeScore: 20,
    name: `Stock Photo: ${query}`,
  };
}
