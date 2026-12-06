import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/api-helpers";
import { filterTemplates, VIDEO_TEMPLATE_CATALOG } from "@/lib/templates/catalog";

/**
 * GET /api/templates
 * Lists curated video blueprint templates with optional category, format, and search filters.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || undefined;
  const format = searchParams.get("format") || undefined;
  const search = searchParams.get("search") || undefined;

  const templates = filterTemplates({ category, format, search });
  return NextResponse.json({ templates, total: templates.length });
}

/**
 * POST /api/templates
 * Instantiates a new Project from a selected template blueprint.
 */
export const POST = withAuth(async (req: Request, user: { id: string }) => {
  try {
    const body = await req.json();
    const { templateId, title } = body as { templateId?: string; title?: string };

    if (!templateId) {
      return NextResponse.json({ error: "templateId is required" }, { status: 400 });
    }

    const template = VIDEO_TEMPLATE_CATALOG.find((t) => t.id === templateId);
    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const project = await prisma.project.create({
      data: {
        userId: user.id,
        title: title?.trim() || template.name,
        format: "TRADITIONAL",
        status: "DRAFT",
        script: template.sampleScript,
        estimation: {
          duration: template.estimatedDurationSec,
          wordCount: template.sampleScript.split(/\s+/).filter(Boolean).length,
          aspectRatio: template.format,
        },
        metadata: {
          templateId: template.id,
          templateSlug: template.slug,
          aspectRatio: template.format,
          recommendedTone: template.recommendedTone,
        },
      },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error("Instantiate template error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
