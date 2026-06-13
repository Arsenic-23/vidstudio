

import { withTimeout, HttpError } from "@/lib/async";
import { searchEnvatoElements } from "@/lib/envato-elements";
import { AssetResult, isUsableUrl } from "./types";

async function getJson<T>(url: string, signal: AbortSignal, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal });
  if (!res.ok) throw new HttpError(res.status, url, (await res.text().catch(() => "")).slice(0, 200));
  return res.json() as Promise<T>;
}

export async function searchYouTube(query: string, signal: AbortSignal): Promise<AssetResult[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return [];
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("q", `${query} stock footage cinematic`);
  url.searchParams.set("type", "video");
  url.searchParams.set("videoLicense", "creativeCommon");
  url.searchParams.set("videoDuration", "short");
  url.searchParams.set("maxResults", "5");
  url.searchParams.set("key", apiKey);
  interface YtItem {
    id: { videoId: string };
    snippet: { title?: string; thumbnails: { high?: { url: string }; default?: { url: string } } };
  }
  const data = await getJson<{ items?: YtItem[] }>(url.toString(), signal);
  return (data.items || []).map((item) => ({
    url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
    thumbnailUrl: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url || "",
    source: "YOUTUBE",
    type: "VIDEO" as const,
    relevanceScore: 65,
    qualityScore: 70,
    entityMatchScore: 50,
    name: item.snippet.title || "",
  }));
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
    .filter((a) => isUsableUrl(a.url));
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



const VIDEO_LIBRARY: Array<{ keywords: string[]; videoUrl: string; thumbnailUrl: string }> = [
  { keywords: ["tech", "code", "computer", "ai", "data", "digital", "software", "programming", "cyber"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-hands-typing-on-a-computer-keyboard-40534-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400&fit=crop" },
  { keywords: ["work", "business", "office", "corporate", "finance", "meeting", "money", "economy", "market"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-office-worker-typing-on-a-computer-keyboard-41584-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&fit=crop" },
  { keywords: ["nature", "forest", "water", "green", "sky", "mountain", "river", "tree", "ocean", "sunset"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-stream-in-a-lush-forest-51829-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=400&fit=crop" },
  { keywords: ["city", "street", "building", "traffic", "travel", "urban", "car", "road", "night", "lights"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-aerial-view-of-a-city-at-sunset-51908-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&fit=crop" },
  { keywords: ["people", "person", "human", "crowd", "social", "community", "group", "family"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-group-of-friends-having-fun-at-a-park-4812-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400&fit=crop" },
  { keywords: ["health", "medical", "doctor", "hospital", "medicine", "science", "lab", "research"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-scientist-working-in-the-laboratory-4013-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=400&fit=crop" },
  { keywords: ["education", "school", "learn", "book", "study", "university", "teach", "class"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-young-woman-reading-a-book-on-the-sofa-40966-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&fit=crop" },
  { keywords: ["food", "cook", "kitchen", "eat", "restaurant", "chef", "meal"], videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-top-view-of-a-chef-cooking-a-steak-on-a-grill-41741-large.mp4", thumbnailUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&fit=crop" },
];

export function getKeylessStockAsset(query: string, isVideo: boolean): AssetResult {
  const q = query.toLowerCase();
  if (isVideo) {
    let best = VIDEO_LIBRARY[0];
    let bestScore = 0;
    for (const entry of VIDEO_LIBRARY) {
      const matches = entry.keywords.filter((kw) => q.includes(kw)).length;
      if (matches > bestScore) { bestScore = matches; best = entry; }
    }
    return {
      url: bestScore > 0 ? best.videoUrl : "https://assets.mixkit.co/videos/preview/mixkit-stream-in-a-lush-forest-51829-large.mp4",
      thumbnailUrl: bestScore > 0 ? best.thumbnailUrl : "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&fit=crop",
      source: "STOCK",
      type: "VIDEO",
      relevanceScore: 20,
      qualityScore: 60,
      entityMatchScore: 15,
      compositeScore: 20,
      duration: 10,
      name: `Stock Video: ${query}`,
    };
  }
  const seed = query.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "default";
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
