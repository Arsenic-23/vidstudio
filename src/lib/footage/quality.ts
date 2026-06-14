

import type { ShotAsset } from "./shot-assembler";

export interface QualityMetrics {
  totalDuration: number;
  shotCount: number;
  
  visualChangeRate: number;
  
  assetDiversity: number;
  
  shotDiversity: number;
  
  maxAssetShare: number;
  
  avgShotLength: number;

  videoShare: number;

  /** Count of meaningful visual changes (cuts to a different asset). */
  meaningfulChanges: number;
  /** Documentary target band for this duration. */
  changeTarget: { min: number; max: number };
  /** Whether the edit lands inside the documentary change-rate band. */
  documentaryPacing: boolean;

  score: number;
  passed: boolean;
  issues: string[];
}

const TARGET_AVG_SHOT = 3.0;
const MIN_SCORE = 65;

/**
 * Documentary-grade "meaningful visual change" targets, expressed as a range of
 * total visual changes for a given video length (per the brief):
 *   60s → 15-30 · 5min → 80-150 · 10min → 150-300
 * We interpolate a target band from these anchors and grade how close the edit's
 * actual change count lands inside it.
 */
function changeTargetBand(durationSec: number): { min: number; max: number } {
  // anchors as (seconds, minChanges, maxChanges)
  const anchors: Array<[number, number, number]> = [
    [60, 15, 30],
    [300, 80, 150],
    [600, 150, 300],
  ];
  if (durationSec <= anchors[0][0]) {
    const r = durationSec / anchors[0][0];
    return { min: anchors[0][1] * r, max: anchors[0][2] * r };
  }
  for (let i = 0; i < anchors.length - 1; i++) {
    const [s0, lo0, hi0] = anchors[i];
    const [s1, lo1, hi1] = anchors[i + 1];
    if (durationSec <= s1) {
      const t = (durationSec - s0) / (s1 - s0);
      return { min: lo0 + (lo1 - lo0) * t, max: hi0 + (hi1 - hi0) * t };
    }
  }
  // beyond 10min: extrapolate linearly from the last segment's slope
  const perSecMin = 300 / 600;
  const perSecMax = 600 / 600; // ~ upper bound grows ~1/sec
  return { min: durationSec * perSecMin * 0.5, max: durationSec * perSecMax * 0.5 };
}

export function computeQuality(shots: ShotAsset[]): QualityMetrics {
  const shotCount = shots.length;
  const totalDuration = shots.reduce((s, x) => s + x.duration, 0);
  const issues: string[] = [];

  if (shotCount === 0) {
    return {
      totalDuration: 0, shotCount: 0, visualChangeRate: 0, assetDiversity: 0, shotDiversity: 0,
      maxAssetShare: 1, avgShotLength: 0, videoShare: 0, meaningfulChanges: 0,
      changeTarget: { min: 0, max: 0 }, documentaryPacing: false,
      score: 0, passed: false, issues: ["no shots"],
    };
  }

  const key = (u: string) => u.split("?")[0].toLowerCase();
  const distinct = new Set(shots.map((s) => key(s.url)));
  const assetDiversity = distinct.size / shotCount;

  let changes = 0;
  for (let i = 1; i < shots.length; i++) if (key(shots[i].url) !== key(shots[i - 1].url)) changes++;
  const shotDiversity = shotCount > 1 ? changes / (shotCount - 1) : 1;
  // meaningful changes = first shot + every cut to a different asset
  const meaningfulChanges = shotCount > 0 ? changes + 1 : 0;
  const changeTarget = changeTargetBand(totalDuration);
  const documentaryPacing = meaningfulChanges >= changeTarget.min;

  const visualChangeRate = totalDuration > 0 ? (shotCount / totalDuration) * 60 : 0;

  const screenTime = new Map<string, number>();
  for (const s of shots) screenTime.set(key(s.url), (screenTime.get(key(s.url)) || 0) + s.duration);
  const maxAssetShare = totalDuration > 0 ? Math.max(...screenTime.values()) / totalDuration : 1;

  const avgShotLength = totalDuration / shotCount;
  const videoShare = shots.filter((s) => s.assetType === "VIDEO").length / shotCount;

  // Score weights documentary pacing against the duration-aware target band
  // instead of a fixed per-minute rate, so a 10-min film isn't judged like a 60s one.
  const pacingRatio = changeTarget.min > 0 ? clamp(meaningfulChanges / changeTarget.min, 0, 1) : 0;
  let score = 0;
  // 30 — meaningful-change pacing vs the documentary target band
  score += pacingRatio * 30;
  // 25 — asset diversity (distinct assets / shots)
  score += assetDiversity * 25;
  // 20 — shot-to-shot change rate
  score += shotDiversity * 20;
  // 15 — no single asset dominating screen time
  score += clamp((1 - maxAssetShare) * 15, 0, 15);
  // 10 — average shot length near the documentary sweet spot
  score += clamp(10 - Math.abs(avgShotLength - TARGET_AVG_SHOT) * 3, 0, 10);

  if (!documentaryPacing) {
    issues.push(`below documentary pacing (${meaningfulChanges} changes, target ≥ ${Math.round(changeTarget.min)})`);
  }
  if (assetDiversity < 0.6) issues.push(`low asset diversity (${(assetDiversity * 100).toFixed(0)}%)`);
  if (maxAssetShare > 0.35) issues.push(`one asset dominates (${(maxAssetShare * 100).toFixed(0)}% screen time)`);
  if (avgShotLength > 5) issues.push(`shots too long (avg ${avgShotLength.toFixed(1)}s)`);

  score = Math.round(clamp(score, 0, 100));
  return {
    totalDuration: round(totalDuration), shotCount, visualChangeRate: round(visualChangeRate),
    assetDiversity: round(assetDiversity), shotDiversity: round(shotDiversity), maxAssetShare: round(maxAssetShare),
    avgShotLength: round(avgShotLength), videoShare: round(videoShare),
    meaningfulChanges, changeTarget: { min: Math.round(changeTarget.min), max: Math.round(changeTarget.max) },
    documentaryPacing,
    score, passed: score >= MIN_SCORE, issues,
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
function round(n: number): number {
  return Math.round(n * 100) / 100;
}
