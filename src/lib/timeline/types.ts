

export const TIMELINE_SCHEMA_VERSION = 2;

export type ClipType =
  | "footage"
  | "text"
  | "caption"
  | "transition"
  | "animation"
  | "audio"
  | "music";

export type AssetKind = "VIDEO" | "IMAGE" | "AUDIO";

export interface ClipAsset {
  url: string;
  type: AssetKind;
  source: string;
  muted?: boolean;
  
  volume?: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  
  trimIn?: number;
  trimOut?: number;
}

export interface ClipText {
  content: string;
  style: "title" | "subtitle" | "stat" | "quote" | string;
  position: { x: number; y: number };
  fontSize: number;
}

export type TransitionType = "fade" | "dissolve" | "slide" | "wipe" | "none";

export interface ClipTransition {
  type: TransitionType;
  duration: number;
  
  direction?: "left" | "right" | "up" | "down";
}

export interface ClipAnimation {
  templateId: string;
  params: Record<string, unknown>;
}

export interface CaptionWord {
  word: string;
  start: number;
  end: number;
}

export interface ClipCaption {
  words: CaptionWord[];
  style: string;
}

export interface TimelineClip {
  id: string;
  type: ClipType;
  layer: number;
  start: number;
  end: number;
  duration: number;
  asset?: ClipAsset;
  text?: ClipText;
  transition?: ClipTransition;
  animation?: ClipAnimation;
  caption?: ClipCaption;
  locked?: boolean;
  visible?: boolean;
}

export interface TimelineLayers {
  footage: TimelineClip[];
  text: TimelineClip[];
  captions: TimelineClip[];
  transitions: TimelineClip[];
  animations: TimelineClip[];
  audio: TimelineClip[];
}

export interface TimelineData {
  version: number;
  fps: number;
  width: number;
  height: number;
  duration: number;
  
  audioUrl?: string;
  clips: TimelineClip[];
  layers: TimelineLayers;
}


export function indexLayers(clips: TimelineClip[]): TimelineLayers {
  return {
    footage: clips.filter((c) => c.type === "footage"),
    text: clips.filter((c) => c.type === "text"),
    captions: clips.filter((c) => c.type === "caption"),
    transitions: clips.filter((c) => c.type === "transition"),
    animations: clips.filter((c) => c.type === "animation"),
    audio: clips.filter((c) => c.type === "audio" || c.type === "music"),
  };
}


export function roundTime(t: number): number {
  return Math.round(t * 1000) / 1000;
}


// ---------------------------------------------------------------------------
// Render safety
// ---------------------------------------------------------------------------

const NON_RENDERABLE_HOST = /(?:^|\.)(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com)$/i;
const PAGE_PATH = /\/(?:watch|embed|video|shorts|playlist)\b/i;
const MEDIA_EXT = /\.(?:mp4|webm|mov|m4v|ogv|jpg|jpeg|png|webp|gif|avif|bmp)(?:[?#]|$)/i;

/**
 * True only if a clip asset URL points at a directly decodable media file.
 * Web pages (YouTube/Vimeo watch links, HTML endpoints) crash Remotion's
 * compositor, so they must be neutralized before rendering.
 */
export function isRenderableClipUrl(url: string | undefined | null): url is string {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  let host = "";
  let pathname = "";
  try {
    const u = new URL(url);
    host = u.hostname;
    pathname = u.pathname;
  } catch {
    return false;
  }
  if (NON_RENDERABLE_HOST.test(host)) return false;
  if (PAGE_PATH.test(pathname) && !MEDIA_EXT.test(pathname)) return false;
  return true;
}

/**
 * Defensive pass over a timeline before rendering: any footage clip whose asset
 * URL is not directly renderable has its asset stripped, so it degrades to a
 * neutral fill instead of crashing the entire render. Mutates and returns the
 * same object. Returns the count of neutralized clips for diagnostics.
 */
export function sanitizeTimelineForRender(timeline: TimelineData): { timeline: TimelineData; stripped: number } {
  let stripped = 0;
  for (const clip of timeline.clips || []) {
    if (clip.type !== "footage") continue;
    if (clip.asset?.url && !isRenderableClipUrl(clip.asset.url)) {
      clip.asset = undefined;
      stripped++;
    }
  }
  // keep the layer index consistent with the (possibly) mutated clips
  timeline.layers = indexLayers(timeline.clips || []);
  return { timeline, stripped };
}
