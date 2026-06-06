import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Render Infrastructure
 * - Queues render jobs
 * - Manages render workers (Hetzner)
 * - Outputs 1080p MP4
 */

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const project = await prisma.project.findFirst({
      where: { id, userId: user.id },
      include: { timeline: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (!project.timeline) {
      return NextResponse.json({ error: "No timeline found. Generate timeline first." }, { status: 400 });
    }

    // Create render record
    const render = await prisma.render.create({
      data: {
        projectId: id,
        userId: user.id,
        status: "QUEUED",
      },
    });

    // Create render job
    const renderJob = await prisma.renderJob.create({
      data: {
        renderId: render.id,
        priority: 0,
        payload: {
          projectId: id,
          timelineId: project.timeline.id,
          timeline: project.timeline.data,
          settings: {
            width: project.timeline.width,
            height: project.timeline.height,
            fps: project.timeline.fps,
            codec: "h264",
            format: "mp4",
            quality: "high",
          },
        },
      },
    });

    // Update project status
    await prisma.project.update({
      where: { id },
      data: { status: "RENDERING" },
    });

    // In production, dispatch to Hetzner render worker
    // For now, simulate render process
    dispatchRenderJob(render.id, renderJob.id);

    return NextResponse.json({
      renderId: render.id,
      jobId: renderJob.id,
      status: "QUEUED",
    });
  } catch (error) {
    console.error("Render error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const renders = await prisma.render.findMany({
      where: { projectId: id, userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { renderJob: true },
    });

    return NextResponse.json({ renders });
  } catch (error) {
    console.error("Get renders error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * Dispatches render job to worker (simulated for development)
 * In production, this sends to a Hetzner render server
 */
async function dispatchRenderJob(renderId: string, jobId: string) {
  const RENDER_WORKER_URL = process.env.RENDER_WORKER_URL;

  if (RENDER_WORKER_URL) {
    // Production: send to Hetzner worker
    try {
      await fetch(`${RENDER_WORKER_URL}/render`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.RENDER_WEBHOOK_SECRET}`,
        },
        body: JSON.stringify({ renderId, jobId }),
      });
    } catch (error) {
      console.error("Failed to dispatch to render worker:", error);
      await prisma.render.update({
        where: { id: renderId },
        data: { status: "FAILED", error: "Failed to dispatch to render worker" },
      });
    }
  } else {
    // Development: simulate render progress
    simulateRender(renderId, jobId);
  }
}

async function simulateRender(renderId: string, jobId: string) {
  // Simulate render progress
  const stages = [
    { progress: 10, delay: 1000 },
    { progress: 25, delay: 2000 },
    { progress: 50, delay: 3000 },
    { progress: 75, delay: 2000 },
    { progress: 90, delay: 2000 },
    { progress: 100, delay: 1000 },
  ];

  await prisma.render.update({
    where: { id: renderId },
    data: { status: "RENDERING", startedAt: new Date() },
  });

  for (const stage of stages) {
    await new Promise((resolve) => setTimeout(resolve, stage.delay));
    await prisma.render.update({
      where: { id: renderId },
      data: { progress: stage.progress },
    });
  }

  // Complete render
  await prisma.render.update({
    where: { id: renderId },
    data: {
      status: "COMPLETED",
      progress: 100,
      outputUrl: `/renders/${renderId}/output.mp4`,
      completedAt: new Date(),
    },
  });

  await prisma.renderJob.update({
    where: { id: jobId },
    data: {
      result: { outputUrl: `/renders/${renderId}/output.mp4`, duration: 120 },
    },
  });
}
