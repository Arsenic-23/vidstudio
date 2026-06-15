import prisma from "@/lib/prisma";
import { route, notFound, badRequest } from "@/lib/http";
import { generateNarration } from "@/lib/narration/engine";
import { chargeCredits, costFor, refundCredits } from "@/lib/credits";
import { createNotification } from "@/lib/notifications";
import { createLogger } from "@/lib/logger";
import type { Prisma } from "@prisma/client";

const logger = createLogger("api:narrate");


export const POST = route(async ({ user, params }) => {
  const { id } = params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: { voice: true, scenes: { orderBy: { sceneNumber: "asc" } } },
  });
  if (!project) throw notFound("Project not found");
  if (!project.script) throw badRequest("Project has no script");

  const cost = costFor("narration");
  await chargeCredits({
    userId: user.id,
    amount: cost,
    reason: "narration",
    projectId: id,
    idempotencyKey: `narrate:${id}:${project.updatedAt.getTime()}`,
  });

  let result;
  try {
    const isDeepgram = project.voice?.providerId?.startsWith("aura-");
    result = await generateNarration({
      script: project.script,
      provider: isDeepgram ? "DEEPGRAM" : (project.voice?.provider ?? null),
      voiceProviderId: project.voice?.providerId ?? null,
    });
  } catch (err) {
    
    await refundCredits({ userId: user.id, amount: cost, reason: "narration", projectId: id });
    throw err;
  }

  
  const sceneAlignments = project.scenes.map((scene) => {
    const startTiming = result.wordTimings[scene.startWord - 1];
    const endTiming = result.wordTimings[Math.min(scene.endWord - 1, result.wordTimings.length - 1)];
    const audioStart = startTiming?.start ?? 0;
    const audioEnd = endTiming?.end ?? 0;
    return {
      sceneId: scene.id,
      sceneNumber: scene.sceneNumber,
      audioStart,
      audioEnd,
      duration: Math.max(0, audioEnd - audioStart),
    };
  });

  const video = await prisma.video.upsert({
    where: { id: `${id}-narration` },
    create: {
      id: `${id}-narration`,
      projectId: id,
      userId: user.id,
      title: project.title,
      duration: result.duration,
      audioUrl: result.audioUrl,
      wordTimings: result.wordTimings as unknown as Prisma.InputJsonValue,
      status: "narrated",
    },
    update: {
      duration: result.duration,
      audioUrl: result.audioUrl,
      wordTimings: result.wordTimings as unknown as Prisma.InputJsonValue,
      status: "narrated",
    },
  });

  await prisma.project.update({ where: { id }, data: { status: "NARRATION" } });

  logger.info("narration complete", { projectId: id, provider: result.provider, duration: result.duration });

  await createNotification(
    user.id,
    "Narration Generated",
    `Voiceover for "${project.title}" is ready (${result.duration.toFixed(1)}s).`,
    "success"
  );

  return {
    audioUrl: result.audioUrl,
    duration: result.duration,
    provider: result.provider,
    wordTimings: result.wordTimings,
    sceneAlignments,
    videoId: video.id,
  };
});
