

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
  
  score: number;
  passed: boolean;
  issues: string[];
}

const TARGET_AVG_SHOT = 3.0;
const MIN_SCORE = 65;

export function computeQuality(shots: ShotAsset[]): QualityMetrics {
  const shotCount = shots.length;
  const totalDuration = shots.reduce((s, x) => s + x.duration, 0);
  const issues: string[] = [];

  if (shotCount === 0) {
    return {
      totalDuration: 0, shotCount: 0, visualChangeRate: 0, assetDiversity: 0, shotDiversity: 0,
      maxAssetShare: 1, avgShotLength: 0, videoShare: 0, score: 0, passed: false, issues: ["no shots"],
    };
  }

  const key = (u: string) => u.split("?")[0].toLowerCase();
  const distinct = new Set(shots.map((s) => key(s.url)));
  const assetDiversity = distinct.size / shotCount;

  let changes = 0;
  for (let i = 1; i < shots.length; i++) if (key(shots[i].url) !== key(shots[i - 1].url)) changes++;
  const shotDiversity = shotCount > 1 ? changes / (shotCount - 1) : 1;

  const visualChangeRate = totalDuration > 0 ? (shotCount / totalDuration) * 60 : 0;

  const screenTime = new Map<string, number>();
  for (const s of shots) screenTime.set(key(s.url), (screenTime.get(key(s.url)) || 0) + s.duration);
  const maxAssetShare = totalDuration > 0 ? Math.max(...screenTime.values()) / totalDuration : 1;

  const avgShotLength = totalDuration / shotCount;
  const videoShare = shots.filter((s) => s.assetType === "VIDEO").length / shotCount;

  
  let score = 0;
  
  score += clamp((visualChangeRate / 20) * 30, 0, 30);
  
  score += assetDiversity * 25;
  
  score += shotDiversity * 20;
  
  score += clamp((1 - maxAssetShare) * 15, 0, 15);
  
  score += clamp(10 - Math.abs(avgShotLength - TARGET_AVG_SHOT) * 3, 0, 10);

  if (visualChangeRate < 10) issues.push(`low visual change rate (${visualChangeRate.toFixed(1)}/min)`);
  if (assetDiversity < 0.6) issues.push(`low asset diversity (${(assetDiversity * 100).toFixed(0)}%)`);
  if (maxAssetShare > 0.35) issues.push(`one asset dominates (${(maxAssetShare * 100).toFixed(0)}% screen time)`);
  if (avgShotLength > 5) issues.push(`shots too long (avg ${avgShotLength.toFixed(1)}s)`);

  score = Math.round(clamp(score, 0, 100));
  return {
    totalDuration: round(totalDuration), shotCount, visualChangeRate: round(visualChangeRate),
    assetDiversity: round(assetDiversity), shotDiversity: round(shotDiversity), maxAssetShare: round(maxAssetShare),
    avgShotLength: round(avgShotLength), videoShare: round(videoShare), score, passed: score >= MIN_SCORE, issues,
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
function round(n: number): number {
  return Math.round(n * 100) / 100;
}
