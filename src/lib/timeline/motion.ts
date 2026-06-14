

/**
 * Motion design pass.
 *
 * A documentary feels "cutting edge" when nothing on screen is static — every
 * shot has subtle, intentional movement, and cuts are varied rather than a
 * single repeated dissolve. This module assigns a motion profile to every shot
 * based on its visual intent, media type, narrative role, and position in the
 * edit, plus a transition into it.
 *
 * The renderer (Composition.tsx) reads these profiles. Images get stronger Ken
 * Burns moves; video gets a gentle push/zoom so it never sits flat; data/document
 * shots get a slow, controlled drift. Transitions rotate through a curated set so
 * the cut rhythm stays interesting without feeling gimmicky.
 */

import type { TransitionType } from "./types";

export interface MotionProfile {
  /** Animation template id understood by the Composition renderer. */
  templateId: string;
  params: Record<string, number | string>;
}

export interface ShotMotionInput {
  order: number;
  intent: string;          // VisualIntent
  assetType: "VIDEO" | "IMAGE";
  narrativeRole: string;
  durationSec: number;
}

// Ken Burns directions cycled for variety so no two adjacent image shots move
// the same way.
const KEN_DIRECTIONS = ["center", "left", "right", "up", "down"] as const;

/**
 * Choose a motion profile for a shot. Deterministic in `order` so re-runs are
 * stable and adjacent shots differ.
 */
export function planShotMotion(input: ShotMotionInput): MotionProfile {
  const { order, intent, assetType } = input;
  const dir = KEN_DIRECTIONS[order % KEN_DIRECTIONS.length];

  // VIDEO plays natively. Scaling/panning decoded video frame-by-frame resamples
  // every frame and makes the footage shimmer / look "breaky", so video clips get
  // NO camera move — the clip's own motion is what we want. This is also how real
  // documentary editors treat live footage.
  if (assetType === "VIDEO") {
    return { templateId: "none", params: {} };
  }

  // Data / document / map STILLS: slow, controlled drift — never bouncy.
  if (["STATISTIC", "INFOGRAPHIC", "DOCUMENT", "TIMELINE", "MAP", "COMPARISON"].includes(intent)) {
    return { templateId: "drift", params: { startScale: 1.0, endScale: 1.05, direction: dir, pan: 2 } };
  }

  // Other STILLS must move or they read as dead frames — gentle Ken Burns.
  // Alternate push-in / pull-out so the rhythm breathes. Kept subtle to avoid jitter.
  const pullOut = order % 3 === 2;
  const startScale = pullOut ? 1.12 : 1.04;
  const endScale = pullOut ? 1.02 : 1.12;
  return { templateId: "ken-burns", params: { startScale, endScale, direction: dir, pan: 4 } };
}

// A curated rotation of transitions — varied but all tasteful for documentary.
const TRANSITION_CYCLE: TransitionType[] = ["dissolve", "fade", "slide", "dissolve", "wipe", "fade"];
const SLIDE_DIRS = ["left", "right", "up", "down"] as const;

/**
 * Pick the transition INTO a shot. The first shot has none. A scene's opening
 * shot gets a slightly more pronounced transition than within-scene cuts.
 */
export function planTransition(
  order: number,
  isSceneStart: boolean,
  preferred?: TransitionType
): { type: TransitionType; duration: number; direction?: "left" | "right" | "up" | "down" } | undefined {
  if (order === 0) return undefined;
  if (preferred && preferred !== "dissolve") {
    // Respect an explicit user choice when it's not the default.
    return { type: preferred, duration: 0.5 };
  }

  const type = TRANSITION_CYCLE[order % TRANSITION_CYCLE.length];
  const duration = isSceneStart ? 0.55 : 0.4;
  if (type === "slide") {
    return { type, duration, direction: SLIDE_DIRS[order % SLIDE_DIRS.length] };
  }
  return { type, duration };
}
