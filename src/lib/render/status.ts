

import prisma from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";
import { createLogger } from "@/lib/logger";

const logger = createLogger("render");

export interface RenderStatusUpdate {
  status?: "PENDING" | "QUEUED" | "RENDERING" | "COMPLETED" | "FAILED";
  progress?: number;
  outputUrl?: string;
  error?: string;
  fileSize?: number;
  duration?: number | null;
  width?: number;
  height?: number;
  fps?: number;
}

export async function applyRenderStatus(renderId: string, update: RenderStatusUpdate): Promise<void> {
  const render = await prisma.render.findUnique({ where: { id: renderId } });
  if (!render) return;

  const data: Record<string, unknown> = {};
  if (update.status) data.status = update.status;
  if (update.progress !== undefined) data.progress = update.progress;
  if (update.outputUrl) data.outputUrl = update.outputUrl;
  if (update.error) data.error = update.error;
  if (update.fileSize !== undefined) data.fileSize = update.fileSize;
  if (update.duration != null) data.duration = update.duration;
  if (update.width !== undefined) data.width = update.width;
  if (update.height !== undefined) data.height = update.height;
  if (update.fps !== undefined) data.fps = update.fps;
  if (update.status === "RENDERING" && !render.startedAt) data.startedAt = new Date();

  if (update.status === "COMPLETED") {
    data.completedAt = new Date();
    data.progress = 100;
    const project = await prisma.project.update({ where: { id: render.projectId }, data: { status: "COMPLETED" } });
    
    // Find the first scene asset with a valid thumbnail
    const firstAsset = await prisma.asset.findFirst({
      where: {
        scene: { projectId: render.projectId },
        type: { in: ["IMAGE", "VIDEO"] },
        thumbnailUrl: { not: "" }
      },
      orderBy: {
        scene: { sceneNumber: "asc" }
      }
    });

    await prisma.video.updateMany({
      where: { projectId: render.projectId },
      data: { 
        outputUrl: update.outputUrl, 
        status: "completed",
        thumbnailUrl: firstAsset?.thumbnailUrl || null,
        duration: update.duration || null
      },
    });
    await createNotification(render.userId, "Video Rendered", `"${project.title}" finished rendering.`, "success");
  }
  if (update.status === "FAILED") {
    const project = await prisma.project.update({ where: { id: render.projectId }, data: { status: "FAILED" } });
    await createNotification(render.userId, "Render Failed", `"${project.title}" failed to render.`, "warning");
  }

  await prisma.render.update({ where: { id: renderId }, data });
  logger.info("render status", { renderId, ...update });
}
