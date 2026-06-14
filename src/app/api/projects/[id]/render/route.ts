import prisma from "@/lib/prisma";
import { route, notFound, badRequest } from "@/lib/http";
import { chargeCredits, costFor } from "@/lib/credits";
import { dispatchRender } from "@/lib/render/dispatch";
import { storage } from "@/lib/storage";
import { sanitizeTimelineForRender, type TimelineData } from "@/lib/timeline/types";
import { validateTimelineAssets } from "@/lib/render/validate-assets";
import { createLogger } from "@/lib/logger";
import type { Prisma } from "@prisma/client";

const logger = createLogger("api:render");


export const POST = route(async ({ user, params }) => {
  const { id } = params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: { timeline: true },
  });
  if (!project) throw notFound("Project not found");
  if (!project.timeline) throw badRequest("No timeline found. Generate timeline first.");

  const timeline = project.timeline.data as unknown as TimelineData;

  // Strip any non-renderable clips (e.g. video-platform page URLs) BEFORE the
  // render so a single bad asset can't crash the compositor mid-render.
  const { stripped } = sanitizeTimelineForRender(timeline);
  if (stripped > 0) logger.warn("stripped non-renderable clips before render", { projectId: id, stripped });


  for (const clip of timeline.clips || []) {
    if (clip.asset?.url) clip.asset.url = storage.absolutize(clip.asset.url);
  }
  if (timeline.audioUrl) timeline.audioUrl = storage.absolutize(timeline.audioUrl);

  // Pre-flight reachability check: probe every footage URL and strip any that
  // won't actually fetch (403/404/rate-limited/too slow). Unreachable clips
  // become a neutral fill instead of hanging the compositor — this is what makes
  // renders of any length succeed regardless of which CDN is up.
  const validation = await validateTimelineAssets(timeline);
  if (validation.stripped > 0) {
    logger.warn("stripped unreachable assets before render", {
      projectId: id, stripped: validation.stripped, checked: validation.checked,
    });
  }


  await chargeCredits({
    userId: user.id,
    amount: costFor("render"),
    reason: "render",
    projectId: id,
    idempotencyKey: `render:${id}:${project.timeline.updatedAt.getTime()}`,
  });

  const render = await prisma.render.create({
    data: { projectId: id, userId: user.id, status: "QUEUED" },
  });

  const renderJob = await prisma.renderJob.create({
    data: {
      renderId: render.id,
      priority: 0,
      payload: {
        projectId: id,
        timelineId: project.timeline.id,
        timeline,
        settings: {
          width: project.timeline.width,
          height: project.timeline.height,
          fps: project.timeline.fps,
          codec: "h264",
          format: "mp4",
          quality: "high",
        },
      } as unknown as Prisma.InputJsonValue,
    },
  });

  await prisma.project.update({ where: { id }, data: { status: "RENDERING" } });

  
  await dispatchRender(render.id, renderJob.id);

  return { renderId: render.id, jobId: renderJob.id, status: "QUEUED" };
});

export const GET = route(async ({ user, params }) => {
  const { id } = params;
  const renders = await prisma.render.findMany({
    where: { projectId: id, userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { renderJob: true },
  });
  return { renders };
});
