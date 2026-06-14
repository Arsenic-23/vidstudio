import prisma from "@/lib/prisma";
import { z } from "zod";
import { route, notFound, badRequest, parseBody } from "@/lib/http";
import { storage } from "@/lib/storage";
import { buildTimeline, type BuilderScene, type BuilderAsset, type BuilderShot } from "@/lib/timeline/builder";
import { indexLayers, roundTime, TIMELINE_SCHEMA_VERSION, type TimelineClip, type TimelineData } from "@/lib/timeline/types";
import type { WordTiming } from "@/lib/narration/types";
import { createLogger } from "@/lib/logger";
import type { Prisma } from "@prisma/client";

const logger = createLogger("api:timeline");



export const POST = route(async ({ user, params }) => {
  const { id } = params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: {
      scenes: { orderBy: { sceneNumber: "asc" }, include: { assets: true } },
      // Any narrated video, newest first. NOT filtered to status "narrated":
      // after a render completes the video's status becomes "completed", and we
      // must still recover its word timings to rebuild the timeline correctly.
      videos: { orderBy: { updatedAt: "desc" } },
    },
  });
  if (!project) throw notFound("Project not found");
  if (project.scenes.length === 0) throw badRequest("No scenes found. Run scene planning first.");

  // Prefer the most recent video that actually carries word timings.
  const narration =
    project.videos.find((v) => Array.isArray(v.wordTimings) && (v.wordTimings as unknown[]).length > 0) ||
    project.videos[0];
  const wordTimings = ((narration?.wordTimings as unknown as WordTiming[]) || []).map((w) => ({
    ...w,
    start: roundTime(w.start),
    end: roundTime(w.end),
  }));

  const scenes: BuilderScene[] = project.scenes.map((s) => ({
    id: s.id,
    sceneNumber: s.sceneNumber,
    text: s.text,
    startWord: s.startWord,
    endWord: s.endWord,
    visualType: s.visualType,
  }));

  
  const assets: BuilderAsset[] = project.scenes
    .flatMap((s) => s.assets)
    .map((a) => ({
      sceneId: a.sceneId,
      url: storage.absolutize(a.url),
      type: a.type,
      source: a.source,
      duration: a.duration,
    }));

  const metadata = (project.metadata as Record<string, unknown>) || {};

  
  
  const rawShots = (metadata.shots as BuilderShot[] | undefined) || [];
  const shots: BuilderShot[] = rawShots.map((sh) => ({ ...sh, url: storage.absolutize(sh.url) }));

  const timelineData = buildTimeline({
    title: project.title,
    format: project.format,
    scenes,
    wordTimings,
    audioUrl: narration?.audioUrl ? storage.absolutize(narration.audioUrl) : null,
    assets,
    shots,
    settings: { fps: 30, width: 1920, height: 1080 },
    metadata: {
      avatarUrl: metadata.avatarUrl as string | undefined,
      voiceVolume: metadata.voiceVolume as number | undefined,
      captionStyle: metadata.captionStyle as string | undefined,
      transitionStyle: metadata.transitionStyle as never,
      captionsEnabled: metadata.captionsEnabled as boolean | undefined,
    },
  });

  const timeline = await prisma.timeline.upsert({
    where: { projectId: id },
    create: {
      projectId: id,
      data: timelineData as unknown as Prisma.InputJsonValue,
      duration: timelineData.duration,
      fps: timelineData.fps,
      width: timelineData.width,
      height: timelineData.height,
    },
    update: {
      data: timelineData as unknown as Prisma.InputJsonValue,
      duration: timelineData.duration,
      fps: timelineData.fps,
      width: timelineData.width,
      height: timelineData.height,
    },
  });

  await prisma.project.update({ where: { id }, data: { status: "EDITING" } });
  logger.info("timeline generated", { projectId: id, clips: timelineData.clips.length, duration: timelineData.duration });

  return { timeline: timelineData, timelineId: timeline.id };
});

export const GET = route(async ({ user, params }) => {
  const { id } = params;
  
  const project = await prisma.project.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!project) throw notFound("Project not found");

  const timeline = await prisma.timeline.findUnique({ where: { projectId: id } });
  if (!timeline) throw notFound("Timeline not found");
  return { timeline: timeline.data };
});

const ClipSchema = z.object({
  id: z.string(),
  type: z.enum(["footage", "text", "caption", "transition", "animation", "audio", "music"]),
  layer: z.number(),
  start: z.number().min(0),
  end: z.number().min(0),
  duration: z.number().min(0),
  asset: z.unknown().optional(),
  text: z.unknown().optional(),
  transition: z.unknown().optional(),
  animation: z.unknown().optional(),
  caption: z.unknown().optional(),
  locked: z.boolean().optional(),
  visible: z.boolean().optional(),
});

const PutSchema = z.object({
  clips: z.array(ClipSchema),
  duration: z.number().min(0).optional(),
  fps: z.number().int().positive().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  audioUrl: z.string().url().optional(),
});

export const PUT = route(async ({ req, user, params }) => {
  const { id } = params;
  const project = await prisma.project.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!project) throw notFound("Project not found");

  const body = await parseBody(req, PutSchema);
  const clips = body.clips as unknown as TimelineClip[];

  const timelineData: TimelineData = {
    version: TIMELINE_SCHEMA_VERSION,
    fps: body.fps || 30,
    width: body.width || 1920,
    height: body.height || 1080,
    duration: body.duration ?? clips.reduce((max, c) => Math.max(max, c.end), 0),
    audioUrl: body.audioUrl,
    clips,
    layers: indexLayers(clips),
  };

  const timeline = await prisma.timeline.upsert({
    where: { projectId: id },
    create: {
      projectId: id,
      data: timelineData as unknown as Prisma.InputJsonValue,
      duration: timelineData.duration,
      fps: timelineData.fps,
      width: timelineData.width,
      height: timelineData.height,
    },
    update: {
      data: timelineData as unknown as Prisma.InputJsonValue,
      duration: timelineData.duration,
      fps: timelineData.fps,
      width: timelineData.width,
      height: timelineData.height,
    },
  });

  return { success: true, timelineId: timeline.id };
});
