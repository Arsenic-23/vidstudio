import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/api-helpers";
import { runProjectPreflight } from "@/lib/render/preflight";
import type { SubtitleClipInput } from "@/lib/timeline/subtitles";

/**
 * GET /api/projects/:id/preflight
 * Runs pre-render diagnostics on the project's script, scenes, assets, and timeline.
 */
export const GET = withAuth(
  async (
    _req: Request,
    user: { id: string },
    context?: { params: Promise<{ id: string }> }
  ) => {
    try {
      const resolvedParams = context?.params ? await context.params : null;
      const projectId = resolvedParams?.id;
      if (!projectId) {
        return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
      }

      const project = await prisma.project.findFirst({
        where: { id: projectId, userId: user.id },
        include: {
          scenes: {
            include: { _count: { select: { assets: true } } },
          },
          timeline: true,
        },
      });

      if (!project) {
        return NextResponse.json({ error: "Project not found" }, { status: 404 });
      }

      const assetCount = project.scenes.reduce((acc, s) => acc + s._count.assets, 0);
      const timelineData = project.timeline?.data as
        | { clips?: SubtitleClipInput[] }
        | null
        | undefined;
      const meta = project.metadata as { aspectRatio?: string } | null | undefined;

      const report = runProjectPreflight({
        id: project.id,
        title: project.title,
        format: meta?.aspectRatio || "16:9",
        script: project.script,
        status: project.status,
        sceneCount: project.scenes.length,
        assetCount,
        timeline: project.timeline
          ? {
              duration: project.timeline.duration ?? 0,
              fps: project.timeline.fps,
              width: project.timeline.width,
              height: project.timeline.height,
              clips: Array.isArray(timelineData?.clips) ? timelineData.clips : [],
            }
          : null,
      });

      return NextResponse.json({ report });
    } catch (error) {
      console.error("Project preflight error:", error);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  }
);
