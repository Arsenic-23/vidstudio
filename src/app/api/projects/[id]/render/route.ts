import prisma from "@/lib/prisma";
import { route, notFound, badRequest } from "@/lib/http";
import { chargeCredits, costFor } from "@/lib/credits";
import { dispatchRender } from "@/lib/render/dispatch";
import { storage } from "@/lib/storage";
import type { TimelineData } from "@/lib/timeline/types";
import type { Prisma } from "@prisma/client";


export const POST = route(async ({ user, params }) => {
  const { id } = params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: { timeline: true },
  });
  if (!project) throw notFound("Project not found");
  if (!project.timeline) throw badRequest("No timeline found. Generate timeline first.");

  const timeline = project.timeline.data as unknown as TimelineData;

  
  for (const clip of timeline.clips || []) {
    if (clip.asset?.url) clip.asset.url = storage.absolutize(clip.asset.url);
  }
  if (timeline.audioUrl) timeline.audioUrl = storage.absolutize(timeline.audioUrl);

  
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
