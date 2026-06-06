import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const voices = await prisma.voice.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ voices });
  } catch (error) {
    console.error("Fetch voices error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
