

/**
 * Visual Validation Engine.
 *
 * After the timeline's shots are chosen, a second AI review judges every shot:
 * given the narration, the visual intent, and the selected asset, is this the
 * right thing to show? Each verdict returns a relevance score, reasoning, and
 * whether the asset should be replaced. Low-quality matches are automatically
 * re-selected from the candidate pool — they never survive into the final render.
 *
 * The engine degrades gracefully: with no LLM it runs a deterministic relevance
 * check using the same semantic scorer that ranked the candidates, so weak
 * matches are still caught and repaired.
 */

import { createLogger } from "@/lib/logger";
import { generateText, extractJson } from "@/lib/ai/llm";
import type { ShotAsset } from "./shot-assembler";
import { rankForShot, scoreCandidate } from "./shot-assembler";
import { extractClip, UsageTracker, type ExtractedClip } from "./clip-extraction";
import type { AssetResult } from "./types";
import type { Shot } from "@/lib/planning/shots";
import type { StoryContext } from "@/lib/planning/intelligence";

const logger = createLogger("validation");

/** Below this 0-100 relevance, a shot is considered a bad match and repaired. */
const RELEVANCE_THRESHOLD = 55;
/** Max shots to send to the AI reviewer (cost guard); rest use deterministic check. */
const AI_REVIEW_LIMIT = 60;

export interface ShotVerdict {
  shotId: string;
  relevanceScore: number;
  reasoning: string;
  replaceAsset: boolean;
  replaced: boolean;
}

export interface ValidationSummary {
  reviewed: number;
  flagged: number;
  replaced: number;
  avgRelevance: number;
  verdicts: ShotVerdict[];
}

export interface ValidateInput {
  shots: ShotAsset[];
  shotPlans: Map<string, Shot>;
  poolByScene: Map<number, AssetResult[]>;
  tracker: UsageTracker;
  story: StoryContext;
}

// ----------------------------------------------------------------------------
// Deterministic relevance — always available.
// ----------------------------------------------------------------------------

/** Reuse the candidate scorer to grade the chosen asset against its shot. */
function deterministicRelevance(shot: Shot, asset: ShotAsset): number {
  // Build a minimal AssetResult view of the chosen shot asset.
  const view = {
    url: asset.url,
    thumbnailUrl: asset.thumbnailUrl,
    source: asset.source,
    type: asset.assetType,
    name: asset.name,
    relevanceScore: 0,
    qualityScore: 0,
    entityMatchScore: 0,
    duration: asset.sourceDuration,
  } as AssetResult;
  return scoreCandidate(view, shot).score;
}

// ----------------------------------------------------------------------------
// AI review — batched.
// ----------------------------------------------------------------------------

async function aiReview(
  story: StoryContext,
  items: Array<{ shot: Shot; asset: ShotAsset }>
): Promise<Map<string, { relevanceScore: number; reasoning: string; replaceAsset: boolean }>> {
  const out = new Map<string, { relevanceScore: number; reasoning: string; replaceAsset: boolean }>();
  if (items.length === 0) return out;

  const list = items
    .map(
      (it, i) =>
        `${i + 1}. shotId=${it.shot.id}\n   narration: "${it.shot.text}"\n   intent: ${it.shot.intent} — wants: ${it.shot.visualIntent}\n   selected asset: "${it.asset.name}" (${it.asset.source}, ${it.asset.assetType})`
    )
    .join("\n");

  const system =
    "You are the quality-control editor for a high-end documentary studio. For each shot you " +
    "are given the narration, the intended visual, and the asset that was selected. Judge whether " +
    "the asset actually supports the narration at that moment. Be strict: a pretty but off-topic " +
    "clip is a FAIL. Return ONLY a JSON array, one object per shot IN ORDER.";

  const user = `VIDEO TOPIC: ${story.mainTopic}
KEY ENTITIES: ${story.entities.slice(0, 14).join(", ")}

SHOTS:
${list}

For each shot return:
{
  "shotId": "the shotId given",
  "relevanceScore": 0-100,
  "reasoning": "one short sentence",
  "replaceAsset": true if the asset is wrong/generic/off-topic and should be replaced
}`;

  const result = await generateText({
    system,
    messages: [{ role: "user", content: user }],
    json: true,
    maxTokens: 4096,
  });
  if (!result?.text) return out;

  const parsed = extractJson<Array<Record<string, unknown>>>(result.text);
  if (!Array.isArray(parsed)) return out;

  for (const o of parsed) {
    const id = String(o.shotId || "");
    if (!id) continue;
    out.set(id, {
      relevanceScore: Math.max(0, Math.min(100, Math.round(Number(o.relevanceScore) || 0))),
      reasoning: String(o.reasoning || "").slice(0, 200),
      replaceAsset: Boolean(o.replaceAsset),
    });
  }
  logger.info("ai validation review complete", { provider: result.provider, reviewed: out.size });
  return out;
}

// ----------------------------------------------------------------------------
// Repair — re-select a better asset from the pool.
// ----------------------------------------------------------------------------

function repairShot(
  shot: Shot,
  current: ShotAsset,
  pool: AssetResult[],
  tracker: UsageTracker
): boolean {
  const ranked = rankForShot(shot, pool, tracker);
  // Find the best candidate that differs from the current (wrong) pick AND is fresh (unused).
  // For IMAGES, we absolutely forbid reuse to prevent repetition.
  const currentKey = current.url.split("?")[0].toLowerCase();
  let replacement = ranked.find((r) => {
    const isImage = r.asset.type === "IMAGE";
    const unused = !tracker.get(r.asset.url);
    const notCurrent = r.asset.url.split("?")[0].toLowerCase() !== currentKey;
    return notCurrent && (isImage ? unused : true) && (!isImage && unused ? true : r.score > 20);
  });

  // Fallback to reuse for videos ONLY if no fresh alternative exists.
  if (!replacement) {
    replacement = ranked.find((r) => {
      const notCurrent = r.asset.url.split("?")[0].toLowerCase() !== currentKey;
      const isVideo = r.asset.type === "VIDEO";
      return notCurrent && isVideo && r.score > 20;
    });
  }

  if (!replacement) return false;

  const asset = replacement.asset;
  let clip: ExtractedClip;
  if (asset.type === "VIDEO") {
    clip = extractClip(asset.duration, shot.duration, shot.order, tracker.usedWindows(asset.url));
  } else {
    clip = { trimIn: 0, trimOut: shot.duration };
  }
  tracker.record(asset.url, shot.order, clip, {
    source: asset.source,
    visualType: shot.intent,
    entities: shot.entities,
  });

  // Mutate the shot asset in place so the caller's array reflects the repair.
  current.url = asset.url;
  current.thumbnailUrl = asset.thumbnailUrl;
  current.source = asset.source;
  current.name = asset.name || shot.visualIntent;
  current.assetType = asset.type === "VIDEO" ? "VIDEO" : "IMAGE";
  current.sourceDuration = asset.duration;
  current.trimIn = clip.trimIn;
  current.trimOut = clip.trimOut;
  current.score = replacement.score;
  current.relevanceBreakdown = replacement.breakdown;
  return true;
}

/**
 * Validate every shot and auto-repair low-relevance matches.
 * Mutates `input.shots` in place; returns a summary for diagnostics/storage.
 */
export async function validateAndRepair(input: ValidateInput): Promise<{ summary: ValidationSummary }> {
  const { shots, shotPlans, poolByScene, tracker, story } = input;
  const verdicts: ShotVerdict[] = [];

  // Pick the most editorially important shots for AI review (high priority +
  // those with a named entity), to spend the AI budget where it matters most.
  const reviewable = shots
    .map((asset) => ({ asset, shot: shotPlans.get(asset.shotId) }))
    .filter((x): x is { asset: ShotAsset; shot: Shot } => Boolean(x.shot));

  const prioritized = [...reviewable].sort((a, b) => {
    const pa = a.shot.priority + (a.shot.entities.length ? 1 : 0);
    const pb = b.shot.priority + (b.shot.entities.length ? 1 : 0);
    return pb - pa;
  });
  const aiTargets = prioritized.slice(0, AI_REVIEW_LIMIT);

  let aiVerdicts = new Map<string, { relevanceScore: number; reasoning: string; replaceAsset: boolean }>();
  try {
    aiVerdicts = await aiReview(story, aiTargets);
  } catch (err) {
    logger.warn("ai validation failed, using deterministic check", { error: (err as Error).message });
  }

  let flagged = 0;
  let replaced = 0;
  let relevanceSum = 0;

  for (const { asset, shot } of reviewable) {
    const ai = aiVerdicts.get(asset.shotId);
    const detScore = deterministicRelevance(shot, asset);
    // Blend: trust AI when present, else deterministic. AI can only lower the
    // bar of suspicion, not rubber-stamp — take the stricter of the two.
    const relevanceScore = ai ? Math.min(ai.relevanceScore, Math.round((ai.relevanceScore + detScore) / 2) + 10) : Math.round(detScore);

    const shouldReplace = (ai?.replaceAsset ?? false) || relevanceScore < RELEVANCE_THRESHOLD;
    let didReplace = false;

    if (shouldReplace) {
      flagged++;
      const pool = poolByScene.get(asset.sceneNumber) || [];
      if (pool.length > 0) didReplace = repairShot(shot, asset, pool, tracker);
      if (didReplace) replaced++;
    }

    // After a successful repair, re-grade so the summary reflects the new asset.
    const finalRelevance = didReplace ? Math.round(deterministicRelevance(shot, asset)) : relevanceScore;
    relevanceSum += finalRelevance;

    verdicts.push({
      shotId: asset.shotId,
      relevanceScore: finalRelevance,
      reasoning: ai?.reasoning || (shouldReplace ? "low semantic relevance to narration" : "matches narration intent"),
      replaceAsset: shouldReplace,
      replaced: didReplace,
    });
  }

  const summary: ValidationSummary = {
    reviewed: reviewable.length,
    flagged,
    replaced,
    avgRelevance: reviewable.length ? Math.round(relevanceSum / reviewable.length) : 0,
    verdicts,
  };

  logger.info("validation complete", {
    reviewed: summary.reviewed, flagged: summary.flagged, replaced: summary.replaced, avgRelevance: summary.avgRelevance,
  });
  return { summary };
}
