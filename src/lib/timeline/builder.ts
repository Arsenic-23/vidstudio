

import {
  TimelineClip,
  TimelineData,
  ClipTransition,
  TransitionType,
  indexLayers,
  roundTime,
  TIMELINE_SCHEMA_VERSION,
} from "./types";
import type { WordTiming } from "@/lib/narration/types";
import { planShotMotion, planTransition } from "./motion";

export interface BuilderScene {
  id: string;
  sceneNumber: number;
  text: string;
  startWord: number;
  endWord: number;
  visualType: string;
}

export interface BuilderAsset {
  sceneId: string | null;
  url: string;
  type: string; 
  source: string;
  duration?: number | null;
}

export interface BuilderSettings {
  fps: number;
  width: number;
  height: number;
}

export interface BuilderShot {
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
  source: string;
  trimIn: number;
  trimOut: number;
  narrativeRole?: string;
}

export interface BuildTimelineInput {
  title: string;
  format: string;
  scenes: BuilderScene[];
  wordTimings: WordTiming[];
  audioUrl?: string | null;
  assets: BuilderAsset[];
  
  shots?: BuilderShot[];
  settings: BuilderSettings;
  metadata?: {
    avatarUrl?: string;
    voiceVolume?: number;
    captionStyle?: string;
    transitionStyle?: TransitionType;
    captionsEnabled?: boolean;
    titleEnabled?: boolean;
  } | null;
}

const DEFAULT_TRANSITION: TransitionType = "dissolve";
const TRANSITION_DURATION = 0.5;
const CAPTION_GROUP_SIZE = 6;
const FALLBACK_SCENE_SECONDS = 6;


function sceneWindow(
  scene: BuilderScene,
  wordTimings: WordTiming[],
  sceneIndex: number,
  sceneCount: number,
  totalDuration: number
): { start: number; end: number } {
  const startTiming = wordTimings[scene.startWord - 1];
  const endIdx = Math.min(scene.endWord - 1, wordTimings.length - 1);
  const endTiming = wordTimings[endIdx];

  if (startTiming && endTiming && endTiming.end > startTiming.start) {
    return { start: roundTime(startTiming.start), end: roundTime(endTiming.end) };
  }
  
  const slice = totalDuration / Math.max(1, sceneCount);
  return {
    start: roundTime(sceneIndex * slice),
    end: roundTime((sceneIndex + 1) * slice),
  };
}

export function buildTimeline(input: BuildTimelineInput): TimelineData {
  const { scenes, wordTimings, assets, settings, metadata } = input;
  const transitionType = metadata?.transitionStyle || DEFAULT_TRANSITION;
  const captionsEnabled = metadata?.captionsEnabled !== false;
  const titleEnabled = metadata?.titleEnabled !== false;

  const clips: TimelineClip[] = [];

  const lastTiming = wordTimings[wordTimings.length - 1];
  const totalDuration =
    lastTiming?.end != null
      ? roundTime(lastTiming.end + 0.5)
      : roundTime(scenes.length * FALLBACK_SCENE_SECONDS);

  const assetBySceneId = new Map<string, BuilderAsset>();
  for (const a of assets) {
    if (a.sceneId && !assetBySceneId.has(a.sceneId)) assetBySceneId.set(a.sceneId, a);
  }

  
  if (input.format === "AVATAR" && metadata?.avatarUrl) {
    clips.push({
      id: "footage-avatar-base",
      type: "footage",
      layer: 0,
      start: 0,
      end: totalDuration,
      duration: totalDuration,
      asset: {
        url: metadata.avatarUrl,
        type: "VIDEO",
        source: "USER_UPLOAD",
        muted: wordTimings.length > 0,
      },
    });
  }

  
  
  
  
  if (input.shots && input.shots.length > 0) {
    const shots = [...input.shots].sort((a, b) => a.start - b.start);
    shots.forEach((shot, i) => {
      const isSceneStart = i === 0 || shots[i - 1].sceneNumber !== shot.sceneNumber;

      // Varied, intent-aware transition INTO this shot (unless user forced "none").
      const planned = transitionType === "none" ? undefined : planTransition(i, isSceneStart, transitionType);
      const transition: ClipTransition | undefined = planned
        ? { type: planned.type, duration: planned.duration, ...(planned.direction ? { direction: planned.direction } : {}) }
        : undefined;
      const transDur = transition?.duration ?? TRANSITION_DURATION;

      const hasIncomingTransition = Boolean(transition);
      const start = hasIncomingTransition ? roundTime(Math.max(0, shot.start - transDur)) : roundTime(shot.start);
      const end = roundTime(shot.end);

      clips.push({
        id: `footage-${shot.shotId}`,
        type: "footage",
        layer: 0,
        start,
        end,
        duration: roundTime(end - start),
        asset: {
          url: shot.url,
          type: shot.assetType,
          source: shot.source,
          muted: true,
          ...(shot.assetType === "VIDEO" ? { trimIn: shot.trimIn, trimOut: shot.trimOut } : {}),
        },
        transition,
        visible: true,
      });

      // Motion design: stills get a gentle Ken Burns / drift so they don't read
      // as dead frames. VIDEO plays natively (motion "none") — scaling decoded
      // video per-frame causes shimmer, so we never apply a camera move to it.
      const motion = planShotMotion({
        order: shot.order,
        intent: shot.intent,
        assetType: shot.assetType,
        narrativeRole: shot.narrativeRole || "development",
        durationSec: roundTime(end - shot.start),
      });
      if (motion.templateId !== "none") {
        clips.push({
          id: `animation-${shot.shotId}`,
          type: "animation",
          layer: 4,
          start: roundTime(shot.start),
          end,
          duration: roundTime(end - shot.start),
          animation: { templateId: motion.templateId, params: motion.params },
        });
      }
    });
  } else {
    
    const sceneCount = scenes.length;
    scenes.forEach((scene, i) => {
      const win = sceneWindow(scene, wordTimings, i, sceneCount, totalDuration);
      const asset = assetBySceneId.get(scene.id);

      const hasIncomingTransition = i > 0 && transitionType !== "none";
      const start = hasIncomingTransition ? roundTime(Math.max(0, win.start - TRANSITION_DURATION)) : win.start;
      const end = win.end;

      const transition: ClipTransition | undefined = hasIncomingTransition
        ? { type: transitionType, duration: TRANSITION_DURATION }
        : undefined;

      const clip: TimelineClip = {
        id: `footage-${scene.sceneNumber}`,
        type: "footage",
        layer: 0,
        start,
        end,
        duration: roundTime(end - start),
        asset: asset
          ? { url: asset.url, type: (asset.type as "VIDEO" | "IMAGE") || "IMAGE", source: asset.source, muted: true }
          : undefined,
        transition,
        visible: true,
      };
      clips.push(clip);

      if (asset && asset.type === "IMAGE") {
        clips.push({
          id: `animation-${scene.sceneNumber}`,
          type: "animation",
          layer: 4,
          start: clip.start,
          end: clip.end,
          duration: clip.duration,
          animation: {
            templateId: "ken-burns-zoom",
            params: { startScale: 1.0, endScale: 1.15, direction: "center" },
          },
        });
      }
    });
  }

  
  if (titleEnabled && input.title) {
    const titleEnd = roundTime(Math.min(3, totalDuration));
    clips.push({
      id: "text-title",
      type: "text",
      layer: 1,
      start: 0,
      end: titleEnd,
      duration: titleEnd,
      text: { content: input.title, style: "title", position: { x: 50, y: 50 }, fontSize: 48 },
    });
  }

  
  if (captionsEnabled) {
    for (let i = 0; i < wordTimings.length; i += CAPTION_GROUP_SIZE) {
      const group = wordTimings.slice(i, i + CAPTION_GROUP_SIZE);
      if (group.length === 0) continue;
      const start = roundTime(group[0].start);
      const end = roundTime(group[group.length - 1].end);
      clips.push({
        id: `caption-${i / CAPTION_GROUP_SIZE}`,
        type: "caption",
        layer: 2,
        start,
        end,
        duration: roundTime(end - start),
        caption: {
          words: group.map((w) => ({ word: w.word, start: roundTime(w.start), end: roundTime(w.end) })),
          style: metadata?.captionStyle || "default",
        },
      });
    }
  }

  
  if (input.audioUrl) {
    clips.push({
      id: "audio-narration",
      type: "audio",
      layer: 5,
      start: 0,
      end: totalDuration,
      duration: totalDuration,
      asset: {
        url: input.audioUrl,
        type: "AUDIO",
        source: "GENERATED",
        volume: clampVolume(metadata?.voiceVolume),
      },
    });
  }

  // Safety floor: the timeline duration must never be shorter than the content
  // it lays down, otherwise the render truncates footage/audio. Take the max of
  // the narration-derived duration and the furthest clip end.
  const lastClipEnd = clips.reduce((max, c) => Math.max(max, c.end), 0);
  const finalDuration = roundTime(Math.max(totalDuration, lastClipEnd));

  return {
    version: TIMELINE_SCHEMA_VERSION,
    fps: settings.fps,
    width: settings.width,
    height: settings.height,
    duration: finalDuration,
    audioUrl: input.audioUrl || undefined,
    clips,
    layers: indexLayers(clips),
  };
}

function clampVolume(v: number | undefined): number {
  if (v == null || Number.isNaN(v)) return 1;
  
  const normalized = v > 1 ? v / 100 : v;
  return Math.max(0, Math.min(1, normalized));
}
