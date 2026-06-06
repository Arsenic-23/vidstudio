import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const themes = await prisma.theme.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ themes });
  } catch (error) {
    console.error("Fetch themes error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
