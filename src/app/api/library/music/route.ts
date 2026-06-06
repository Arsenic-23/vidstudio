import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * Asset Library API - Music
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const genre = searchParams.get("genre") || "";
    const mood = searchParams.get("mood") || "";

    const where: any = { isActive: true };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { artist: { contains: search, mode: "insensitive" } },
      ];
    }
    if (genre) where.genre = genre;
    if (mood) where.mood = mood;

    const tracks = await prisma.musicTrack.findMany({
      where,
      orderBy: { title: "asc" },
      take: 50,
    });

    return NextResponse.json({ tracks });
  } catch (error) {
    console.error("Fetch music error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
