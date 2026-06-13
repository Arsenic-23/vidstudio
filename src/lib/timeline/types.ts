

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
