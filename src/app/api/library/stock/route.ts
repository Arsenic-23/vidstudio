import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * Asset Library API - Stock Footage
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const type = searchParams.get("type") || "";
    const source = searchParams.get("source") || "";

    const where: any = {};
    if (search) {
      where.name = { contains: search, mode: "insensitive" };
    }
    if (type) where.type = type;
    if (source) where.source = source;

    const assets = await prisma.asset.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ assets });
  } catch (error) {
    console.error("Fetch stock error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
