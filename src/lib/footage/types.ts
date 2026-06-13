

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
