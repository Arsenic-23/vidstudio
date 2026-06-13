import { z } from "zod";
import { publicRoute, unauthorized, badRequest, parseBody } from "@/lib/http";
import { applyRenderStatus } from "@/lib/render/status";



const Body = z.object({
  renderId: z.string().min(1),
  status: z.enum(["PENDING", "QUEUED", "RENDERING", "COMPLETED", "FAILED"]).optional(),
  progress: z.number().min(0).max(100).optional(),
  outputUrl: z.string().url().optional(),
  error: z.string().optional(),
  fileSize: z.number().int().nonnegative().optional(),
  duration: z.number().nonnegative().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  fps: z.number().int().positive().optional(),
});

export const POST = publicRoute(async ({ req }) => {
  const secret = process.env.RENDER_WEBHOOK_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) throw unauthorized();
  }

  const body = await parseBody(req, Body);
  if (!body.renderId) throw badRequest("renderId required");

  await applyRenderStatus(body.renderId, {
    status: body.status,
    progress: body.progress,
    outputUrl: body.outputUrl,
    error: body.error,
    fileSize: body.fileSize,
    duration: body.duration,
    width: body.width,
    height: body.height,
    fps: body.fps,
  });

  return { success: true };
});
