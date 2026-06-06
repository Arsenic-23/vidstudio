import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Render Worker Webhook
 * Called by the Hetzner render worker to update progress/completion
 */

export async function POST(req: Request) {
  try {
    // Verify webhook secret
    const authHeader = req.headers.get("authorization");
    const webhookSecret = process.env.RENDER_WEBHOOK_SECRET;

    if (webhookSecret && authHeader !== `Bearer ${webhookSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { renderId, status, progress, outputUrl, error } = body;

    if (!renderId) {
      return NextResponse.json({ error: "renderId required" }, { status: 400 });
    }

    const render = await prisma.render.findUnique({ where: { id: renderId } });
    if (!render) {
      return NextResponse.json({ error: "Render not found" }, { status: 404 });
    }

    const updateData: any = {};

    if (status) updateData.status = status;
    if (progress !== undefined) updateData.progress = progress;
    if (outputUrl) updateData.outputUrl = outputUrl;
    if (error) updateData.error = error;

    if (status === "RENDERING" && !render.startedAt) {
      updateData.startedAt = new Date();
    }
    if (status === "COMPLETED") {
      updateData.completedAt = new Date();
      updateData.progress = 100;

      // Update project status
      await prisma.project.update({
        where: { id: render.projectId },
        data: { status: "COMPLETED" },
      });
    }
    if (status === "FAILED") {
      await prisma.project.update({
        where: { id: render.projectId },
        data: { status: "FAILED" },
      });
    }

    await prisma.render.update({
      where: { id: renderId },
      data: updateData,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
