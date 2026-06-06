import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * Asset Library API - Sound Effects
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";

    const where: any = { isActive: true };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { tags: { has: search.toLowerCase() } },
      ];
    }
    if (category) where.category = category;

    const sfx = await prisma.soundEffect.findMany({
      where,
      orderBy: { name: "asc" },
      take: 50,
    });

    return NextResponse.json({ sfx });
  } catch (error) {
    console.error("Fetch SFX error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
