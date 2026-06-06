import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const renders = await prisma.render.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        project: { select: { title: true } },
      },
    });

    return NextResponse.json({ renders });
  } catch (error) {
    console.error("Fetch renders error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
