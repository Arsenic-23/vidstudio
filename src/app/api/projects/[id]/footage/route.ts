import prisma from "@/lib/prisma";
import { route, notFound, badRequest } from "@/lib/http";
import { planAllShots, type SceneForShots } from "@/lib/planning/shots";
import { assembleSceneShots, type ShotAsset } from "@/lib/footage/shot-assembler";
import { UsageTracker } from "@/lib/footage/clip-extraction";
import { computeQuality } from "@/lib/footage/quality";
import type { SourceReport } from "@/lib/footage/types";
import type { WordTiming } from "@/lib/narration/types";
import { chargeCredits, costFor } from "@/lib/credits";
import { createLogger } from "@/lib/logger";
import type { Prisma } from "@prisma/client";

const logger = createLogger("api:footage");

const SOURCE_ENUM: Record<string, Prisma.AssetCreateInput["source"]> = {
  ENVATO_ELEMENTS: "ENVATO", ENVATO: "ENVATO", VECTEEZY: "VECTEEZY", PEXELS: "PEXELS",
  PIXABAY: "PIXABAY", YOUTUBE: "YOUTUBE", GOOGLE_IMAGES: "GOOGLE_IMAGES", AI_GENERATED: "AI_GENERATED", STOCK: "STOCK",
};


export const POST = route(async ({ user, params }) => {
  const { id } = params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: {
      scenes: { orderBy: { sceneNumber: "asc" } },
      videos: { where: { status: "narrated" }, take: 1 },
    },
  });
  if (!project) throw notFound("Project not found");
  if (project.scenes.length === 0) throw badRequest("No scenes found. Run scene planning first.");

  const wordTimings = ((project.videos[0]?.wordTimings as unknown as WordTiming[]) || []);
  if (wordTimings.length === 0) throw badRequest("No narration timings. Run narration first.");

  await chargeCredits({
    userId: user.id, amount: costFor("footage"), reason: "footage", projectId: id,
    idempotencyKey: `footage:${id}:${project.updatedAt.getTime()}`,
  });

  const startTime = Date.now();

  
  const scenesForShots: SceneForShots[] = project.scenes.map((s) => ({
    id: s.id, sceneNumber: s.sceneNumber, text: s.text, startWord: s.startWord, endWord: s.endWord,
    visualType: s.visualType, entities: (s.entities as string[]) || [], locations: (s.locations as string[]) || [],
    mood: s.mood, searchQueries: ((s.metadata as { searchQueries?: string[] })?.searchQueries) || [],
  }));
  const allShots = planAllShots(scenesForShots, wordTimings);

  
  const tracker = new UsageTracker();
  const shotsByScene = new Map<number, typeof allShots>();
  for (const shot of allShots) {
    const arr = shotsByScene.get(shot.sceneNumber) || [];
    arr.push(shot);
    shotsByScene.set(shot.sceneNumber, arr);
  }

  const assembledShots: ShotAsset[] = [];
  const aggregated: Record<string, SourceReport> = {};
  
  for (const scene of project.scenes) {
    const shots = shotsByScene.get(scene.sceneNumber) || [];
    if (shots.length === 0) continue;
    let result;
    try {
      result = await assembleSceneShots(shots, tracker);
    } catch (err) {
      logger.error("scene assembly failed", { scene: scene.sceneNumber, error: (err as Error).message });
      continue;
    }
    assembledShots.push(...result.shots);
    for (const d of result.diagnostics) {
      if (!aggregated[d.source]) aggregated[d.source] = { ...d };
      else {
        aggregated[d.source].resultCount += d.resultCount;
        aggregated[d.source].durationMs = Math.max(aggregated[d.source].durationMs, d.durationMs);
        if (d.status === "failed") aggregated[d.source].status = "failed";
      }
    }
  }

  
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
          metadata: { ...existingMeta, shots: assembledShots, quality } as unknown as Prisma.InputJsonValue,
        },
      });
    },
    { timeout: 60_000, maxWait: 10_000 }
  );

  logger.info("footage assembled", {
    projectId: id, scenes: project.scenes.length, shots: assembledShots.length,
    qualityScore: quality.score, distinct: new Set(assembledShots.map((s) => s.url)).size,
  });

  return {
    totalScenes: project.scenes.length,
    totalShots: assembledShots.length,
    distinctAssets: new Set(assembledShots.map((s) => s.url)).size,
    quality,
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
