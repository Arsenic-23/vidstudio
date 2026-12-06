import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/api-helpers";
import { estimateScriptPacing } from "@/lib/video/specs";
import { estimateProjectCredits } from "@/lib/credits";

interface BatchItemInput {
  title: string;
  script: string;
  format?: "TRADITIONAL" | "AVATAR" | "VEO";
  aspectRatio?: "16:9" | "9:16" | "1:1";
  tone?: string;
}

/**
 * POST /api/projects/batch
 * Creates up to 10 video projects in a single transactional batch.
 */
export const POST = withAuth(async (req: Request, user: { id: string }) => {
  try {
    const body = await req.json();
    const items = (body?.items || []) as BatchItemInput[];

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Provide at least 1 project item" }, { status: 400 });
    }
    if (items.length > 10) {
      return NextResponse.json({ error: "Maximum 10 projects per batch" }, { status: 400 });
    }

    const validated = items.map((item, idx) => {
      const title = (item.title || "").trim();
      const script = (item.script || "").trim();
      if (!title) {
        throw new Error(`Row ${idx + 1}: title is required`);
      }
      if (script.length < 10) {
        throw new Error(`Row ${idx + 1}: script must be at least 10 characters`);
      }
      const format: "TRADITIONAL" | "AVATAR" | "VEO" =
        item.format === "AVATAR" || item.format === "VEO" ? item.format : "TRADITIONAL";
      const aspectRatio =
        item.aspectRatio === "9:16" || item.aspectRatio === "1:1"
          ? item.aspectRatio
          : "16:9";
      const pacing = estimateScriptPacing(script);
      const estimatedCredits = estimateProjectCredits({
        format,
        wordCount: pacing.wordCount,
      });

      return {
        title,
        script,
        format,
        aspectRatio,
        tone: (item.tone || "Professional").trim(),
        pacing,
        estimatedCredits,
      };
    });

    const createdProjects = await prisma.$transaction(
      validated.map((entry) =>
        prisma.project.create({
          data: {
            userId: user.id,
            title: entry.title,
            format: entry.format,
            status: "DRAFT",
            script: entry.script,
            estimation: {
              duration: entry.pacing.estimatedDurationSec,
              wordCount: entry.pacing.wordCount,
              cost: entry.estimatedCredits,
              aspectRatio: entry.aspectRatio,
            },
            metadata: {
              batchCreated: true,
              aspectRatio: entry.aspectRatio,
              tone: entry.tone,
            },
          },
          select: {
            id: true,
            title: true,
            format: true,
            status: true,
            createdAt: true,
          },
        })
      )
    );

    return NextResponse.json(
      {
        createdCount: createdProjects.length,
        projects: createdProjects,
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    const status = message.startsWith("Row ") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
});
