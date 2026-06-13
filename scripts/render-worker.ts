import { createServer } from "http";
import { PrismaClient } from "@prisma/client";
import { processRenderJob } from "../src/lib/render-worker";

const prisma = new PrismaClient();
const PORT = process.env.PORT || 3002;
const WEBHOOK_SECRET = process.env.RENDER_WEBHOOK_SECRET;

const server = createServer(async (req, res) => {
  // Set headers
  res.setHeader("Content-Type", "application/json");

  // Only allow POST /render
  if (req.method !== "POST" || req.url !== "/render") {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: "Not Found" }));
    return;
  }

  // Verify Bearer Token
  const authHeader = req.headers["authorization"];
  if (WEBHOOK_SECRET && authHeader !== `Bearer ${WEBHOOK_SECRET}`) {
    res.statusCode = 401;
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  // Parse Body
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
  });

  req.on("end", async () => {
    try {
      const { renderId, jobId } = JSON.parse(body);

      if (!renderId || !jobId) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "renderId and jobId are required" }));
        return;
      }

      console.log(`[Worker] Received render request for Render ID: ${renderId}, Job ID: ${jobId}`);

      // Fetch the job from DB to get the payload
      const job = await prisma.renderJob.findUnique({
        where: { id: jobId },
      });

      if (!job) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: "Job not found" }));
        return;
      }

      // Respond immediately with 202 Accepted to release the main API thread
      res.statusCode = 202;
      res.end(JSON.stringify({ status: "PROCESSING" }));

      // Run rendering in the background
      const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/render/webhook`;
      
      console.log(`[Worker] Starting render process in background. Webhook URL: ${webhookUrl}`);
      
      // Update status to RENDERING in DB
      await prisma.render.update({
        where: { id: renderId },
        data: { status: "RENDERING", startedAt: new Date() },
      });

      processRenderJob(
        renderId,
        job.payload as any,
        (progress) => {
          console.log(`[Worker] Render progress for ${renderId}: ${progress}%`);
        },
        webhookUrl
      ).then((result) => {
        console.log(`[Worker] Render completed successfully! Output: ${result.outputUrl} (${result.fileSize} bytes)`);
      }).catch(async (err) => {
        console.error(`[Worker] Render failed for ${renderId}:`, err);
        // Fallback update in case the worker process hook fails to request NEXT
        try {
          await prisma.render.update({
            where: { id: renderId },
            data: { status: "FAILED", error: err.message || "Unknown rendering error" },
          });
        } catch (dbErr) {
          console.error(`[Worker] Failed to write failure status to DB:`, dbErr);
        }
      });

    } catch (err: any) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: "Internal Server Error", details: err.message }));
    }
  });
});

server.listen(PORT, () => {
  console.log(`[Worker] Hetzner Render Node running on port ${PORT}`);
});
