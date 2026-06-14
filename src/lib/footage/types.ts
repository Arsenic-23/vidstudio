

export type MediaType = "VIDEO" | "IMAGE";

export interface AssetResult {
  url: string;
  thumbnailUrl: string;
  source: string;
  type: MediaType;
  name: string;
  relevanceScore: number;
  qualityScore: number;
  entityMatchScore: number;
  compositeScore?: number;
  duration?: number;
  width?: number;
  height?: number;
}

export interface SourceReport {
  source: string;
  status: "success" | "failed" | "timeout" | "skipped";
  resultCount: number;
  durationMs: number;
  error?: string;
}

export interface SceneAssetMatch {
  sceneId: string;
  sceneNumber: number;
  assets: AssetResult[];
  selectedAsset: AssetResult | null;
  strategy: string;
  diagnostics: SourceReport[];
}


export const SOURCE_TIER: Record<string, number> = {
  ENVATO_ELEMENTS: 18,
  VECTEEZY: 14,
  PEXELS: 12,
  PIXABAY: 10,
  AI_GENERATED: 15,
  YOUTUBE: 6,
  GOOGLE_IMAGES: 4,
  STOCK: 0,
};


export function isUsableUrl(url: string | undefined | null): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url);
}

/**
 * URLs that are web PAGES, not decodable media files. Remotion's compositor
 * (ffmpeg) cannot decode these — a single one in the timeline crashes the whole
 * render with "Invalid data found when processing input". They must never reach
 * the asset pool or the timeline.
 */
const NON_RENDERABLE_HOST = /(?:^|\.)(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com)$/i;
const PAGE_PATH = /\/(?:watch|embed|video|shorts|playlist)\b/i;
const MEDIA_EXT = /\.(?:mp4|webm|mov|m4v|ogv|jpg|jpeg|png|webp|gif|avif|bmp)(?:[?#]|$)/i;

/**
 * True only if the URL plausibly points at a directly playable/decodable media
 * file. Rejects video-platform watch pages and obvious HTML endpoints. Permits
 * extension-less CDN URLs (Pexels/Pixabay/Envato deliver these) as long as they
 * are not a known page host.
 */
export function isRenderableAssetUrl(url: string | undefined | null): url is string {
  if (!isUsableUrl(url)) return false;
  let host = "";
  let pathname = "";
  try {
    const u = new URL(url);
    host = u.hostname;
    pathname = u.pathname;
  } catch {
    return false;
  }
  // Hard block: known streaming-site page hosts and page-style paths.
  if (NON_RENDERABLE_HOST.test(host)) return false;
  if (PAGE_PATH.test(pathname) && !MEDIA_EXT.test(pathname)) return false;
  return true;
}
