import prisma from "@/lib/prisma";
import { route, notFound, badRequest } from "@/lib/http";
import { planAllShots, type SceneForShots } from "@/lib/planning/shots";
import { assembleSceneShots, type ShotAsset } from "@/lib/footage/shot-assembler";
import { validateAndRepair } from "@/lib/footage/validation";
import { generateWithVeo } from "@/lib/footage/sources";
import type { Shot } from "@/lib/planning/shots";
import { UsageTracker } from "@/lib/footage/clip-extraction";
import { computeQuality } from "@/lib/footage/quality";
import type { SourceReport } from "@/lib/footage/types";
import type { WordTiming } from "@/lib/narration/types";
import { emptyStoryContext, defaultVisualBrief, type StoryContext, type VisualBrief } from "@/lib/planning/intelligence";
import { chargeCredits, costFor } from "@/lib/credits";
import { createLogger } from "@/lib/logger";
import type { Prisma } from "@prisma/client";

const logger = createLogger("api:footage");

const SOURCE_ENUM: Record<string, Prisma.AssetCreateInput["source"]> = {
  ENVATO_ELEMENTS: "ENVATO", ENVATO: "ENVATO", VECTEEZY: "VECTEEZY", PEXELS: "PEXELS",
  PIXABAY: "PIXABAY", YOUTUBE: "YOUTUBE", GOOGLE_IMAGES: "GOOGLE_IMAGES", AI_GENERATED: "AI_GENERATED", STOCK: "STOCK",
};

/** Max Veo generations per video — generation is slow/costly, reserve for the
 *  most important shots that couldn't be sourced from real footage. */
const MAX_VEO_PER_VIDEO = 4;

/**
 * Replace generic STOCK assets on the highest-priority shots with AI-generated
 * footage so key moments are always intentional. Mutates `shots` in place;
 * returns how many were generated. No-op without GOOGLE_VEO_API_KEY.
 */
async function fillStockGapsWithVeo(
  shots: ShotAsset[],
  shotPlans: Map<string, Shot>,
  story: { mainTopic: string; visualStyle: string[] }
): Promise<number> {
  if (!process.env.GOOGLE_VEO_API_KEY) return 0;

  const candidates = shots
    .map((asset) => ({ asset, shot: shotPlans.get(asset.shotId) }))
    .filter((x): x is { asset: ShotAsset; shot: Shot } => Boolean(x.shot) && x.asset.source === "STOCK")
    .sort((a, b) => b.shot.priority - a.shot.priority)
    .slice(0, MAX_VEO_PER_VIDEO);

  let count = 0;
  for (const { asset, shot } of candidates) {
    const style = story.visualStyle.slice(0, 3).join(", ") || "cinematic, documentary";
    const subject = [shot.visualIntent, ...shot.entities, ...shot.concepts].filter(Boolean).slice(0, 4).join(", ") || shot.text.slice(0, 100);
    const prompt = `${subject}. ${style}, high quality, 4K, ${shot.intent.toLowerCase()} shot`;
    try {
      const veo = await generateWithVeo(prompt);
      if (!veo) continue;
      asset.url = veo.url;
      asset.thumbnailUrl = veo.thumbnailUrl;
      asset.source = "AI_GENERATED";
      asset.assetType = "VIDEO";
      asset.name = veo.name;
      asset.sourceDuration = veo.duration;
      asset.trimIn = 0;
      asset.trimOut = Math.min(veo.duration ?? shot.duration, shot.duration);
      asset.score = 70;
      count++;
    } catch (err) {
      logger.warn("veo generation failed", { shot: shot.id, error: (err as Error).message });
    }
  }
  if (count > 0) logger.info("veo gap-fill complete", { generated: count });
  return count;
}


export const POST = route(async ({ user, params }) => {
  const { id } = params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: {
      scenes: { orderBy: { sceneNumber: "asc" } },
      // newest-first; recover timings regardless of post-render status change
      videos: { orderBy: { updatedAt: "desc" } },
    },
  });
  if (!project) throw notFound("Project not found");
  if (project.scenes.length === 0) throw badRequest("No scenes found. Run scene planning first.");

  const narration =
    project.videos.find((v) => Array.isArray(v.wordTimings) && (v.wordTimings as unknown[]).length > 0) ||
    project.videos[0];
  const wordTimings = ((narration?.wordTimings as unknown as WordTiming[]) || []);
  if (wordTimings.length === 0) throw badRequest("No narration timings. Run narration first.");

  await chargeCredits({
    userId: user.id, amount: costFor("footage"), reason: "footage", projectId: id,
    idempotencyKey: `footage:${id}:${project.updatedAt.getTime()}`,
  });

  const startTime = Date.now();

  // Recover the whole-video understanding model produced during planning so the
  // shot planner, retrieval, ranking and validation all share the same context.
  const projectMeta = (project.metadata as Record<string, unknown>) || {};
  const story: StoryContext = (projectMeta.story as StoryContext) || emptyStoryContext(project.title);

  const scenesForShots: SceneForShots[] = project.scenes.map((s) => {
    const meta = (s.metadata as { searchQueries?: string[]; brief?: VisualBrief }) || {};
    return {
      id: s.id, sceneNumber: s.sceneNumber, text: s.text, startWord: s.startWord, endWord: s.endWord,
      visualType: s.visualType, entities: (s.entities as string[]) || [], locations: (s.locations as string[]) || [],
      mood: s.mood, searchQueries: meta.searchQueries || [],
      brief: meta.brief || defaultVisualBrief(),
    };
  });
  const allShots = planAllShots(scenesForShots, wordTimings, story);

  
  const tracker = new UsageTracker();
  const shotsByScene = new Map<number, typeof allShots>();
  for (const shot of allShots) {
    const arr = shotsByScene.get(shot.sceneNumber) || [];
    arr.push(shot);
    shotsByScene.set(shot.sceneNumber, arr);
  }

  const assembledShots: ShotAsset[] = [];
  const aggregated: Record<string, SourceReport> = {};
  // Keep each scene's candidate pool + shot plans so the validation engine can
  // re-rank and swap in a better asset without re-searching.
  const poolByScene = new Map<number, import("@/lib/footage/types").AssetResult[]>();
  const shotPlanById = new Map<string, (typeof allShots)[number]>();
  for (const s of allShots) shotPlanById.set(s.id, s);

  for (const scene of project.scenes) {
    const shots = shotsByScene.get(scene.sceneNumber) || [];
    if (shots.length === 0) continue;
    let result;
    try {
      result = await assembleSceneShots(shots, tracker, story);
    } catch (err) {
      logger.error("scene assembly failed", { scene: scene.sceneNumber, error: (err as Error).message });
      continue;
    }
    assembledShots.push(...result.shots);
    poolByScene.set(scene.sceneNumber, result.pool);
    for (const d of result.diagnostics) {
      if (!aggregated[d.source]) aggregated[d.source] = { ...d };
      else {
        aggregated[d.source].resultCount += d.resultCount;
        aggregated[d.source].durationMs = Math.max(aggregated[d.source].durationMs, d.durationMs);
        if (d.status === "failed") aggregated[d.source].status = "failed";
      }
    }
  }

  // Visual Validation Engine: a second AI review of every shot's narration vs
  // selected asset. Low-relevance matches are auto-replaced from the pool before
  // they ever reach the timeline.
  const validation = await validateAndRepair({
    shots: assembledShots,
    shotPlans: shotPlanById,
    poolByScene,
    tracker,
    story,
  });

  // Last-resort generation: any high-priority shot still stuck on generic STOCK
  // gets an AI-generated clip (Google Veo) so the most important moments are
  // never filler. No-op when GOOGLE_VEO_API_KEY is unset.
  const generated = await fillStockGapsWithVeo(assembledShots, shotPlanById, story);

  const quality = computeQuality(assembledShots);

  
  
  const existingMeta = (project.metadata as Record<string, unknown>) || {};
  await prisma.$transaction(
    async (tx) => {
      
      await tx.asset.deleteMany({ where: { sceneId: { in: project.scenes.map((s) => s.id) } } });
      for (const sh of assembledShots) {
        await tx.asset.create({
          data: {
            sceneId: sh.sceneId,
            type: sh.assetType,
            source: SOURCE_ENUM[sh.source] ?? "STOCK",
            url: sh.url,
            thumbnailUrl: sh.thumbnailUrl,
            name: sh.name,
            duration: sh.trimOut - sh.trimIn,
            relevanceScore: Math.round(sh.score),
            metadata: {
              shotId: sh.shotId, order: sh.order, intent: sh.intent,
              trimIn: sh.trimIn, trimOut: sh.trimOut, sourceDuration: sh.sourceDuration,
            } as Prisma.InputJsonValue,
          },
        });
      }
      await tx.project.update({
        where: { id },
        data: {
          status: "FOOTAGE",
          metadata: {
            ...existingMeta,
            shots: assembledShots,
            quality,
            validation: validation.summary,
          } as unknown as Prisma.InputJsonValue,
        },
      });
    },
    { timeout: 60_000, maxWait: 10_000 }
  );

  logger.info("footage assembled", {
    projectId: id, scenes: project.scenes.length, shots: assembledShots.length,
    qualityScore: quality.score, distinct: new Set(assembledShots.map((s) => s.url)).size,
    replaced: validation.summary.replaced, avgRelevance: validation.summary.avgRelevance,
    veoGenerated: generated,
  });

  return {
    totalScenes: project.scenes.length,
    totalShots: assembledShots.length,
    distinctAssets: new Set(assembledShots.map((s) => s.url)).size,
    quality,
    validation: validation.summary,
    veoGenerated: generated,
    totalDurationMs: Date.now() - startTime,
    sourceDiagnostics: Object.values(aggregated),
    
    matchedScenes: project.scenes.length,
    sceneMatches: project.scenes.map((s) => {
      const sceneShots = assembledShots.filter((a) => a.sceneNumber === s.sceneNumber);
      return {
        sceneNumber: s.sceneNumber,
        selectedAsset: sceneShots[0]
          ? { source: sceneShots[0].source, type: sceneShots[0].assetType, compositeScore: Math.round(sceneShots[0].score) }
          : null,
        shotCount: sceneShots.length,
      };
    }),
  };
});
