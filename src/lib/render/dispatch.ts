

import prisma from "@/lib/prisma";
import { ApiError } from "@/lib/http";
import { createLogger } from "@/lib/logger";
import { applyRenderStatus } from "./status";

const logger = createLogger("render");


export async function dispatchRender(renderId: string, jobId: string): Promise<void> {
  const workerUrl = process.env.RENDER_WORKER_URL;

  if (workerUrl) {
    try {
      const res = await fetch(`${workerUrl.replace(/\/+$/, "")}/render`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.RENDER_WEBHOOK_SECRET || ""}`,
        },
        body: JSON.stringify({ renderId, jobId }),
      });
      if (!res.ok) throw new Error(`worker responded ${res.status}`);
      logger.info("dispatched to external worker", { renderId });
    } catch (err) {
      logger.error("worker dispatch failed", { renderId, error: (err as Error).message });
      await applyRenderStatus(renderId, { status: "FAILED", error: `Dispatch failed: ${(err as Error).message}` });
    }
    return;
  }

  const inlineAllowed = process.env.RENDER_INLINE === "true" || process.env.NODE_ENV !== "production";
  if (!inlineAllowed) {
    throw new ApiError(
      503,
      "No render worker configured. Set RENDER_WORKER_URL (production) or RENDER_INLINE=true.",
      "render_unconfigured"
    );
  }

  
  void runInlineRender(renderId, jobId);
}

async function runInlineRender(renderId: string, jobId: string): Promise<void> {
  try {
    const job = await prisma.renderJob.findUnique({ where: { id: jobId } });
    if (!job) throw new Error("Render job not found");
    await applyRenderStatus(renderId, { status: "RENDERING", progress: 0 });

    
    
    const { processRenderJob } = await import("@/lib/render-worker");
    const result = await processRenderJob(
      renderId,
      job.payload as never,
      (progress: number) => {
        void applyRenderStatus(renderId, { status: "RENDERING", progress });
      }
    );
    await applyRenderStatus(renderId, {
      status: "COMPLETED",
      outputUrl: result.outputUrl,
      fileSize: result.fileSize,
      duration: result.duration,
      width: result.width,
      height: result.height,
      fps: result.fps,
    });
  } catch (err) {
    logger.error("inline render failed", { renderId, error: (err as Error).message });
    await applyRenderStatus(renderId, { status: "FAILED", error: (err as Error).message });
  }
}
