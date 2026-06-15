import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const videos = await prisma.video.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    // Dynamically repair and save missing thumbnails and durations for existing videos
    for (const video of videos) {
      let updated = false;
      const dataToUpdate: Record<string, any> = {};

      if (!video.thumbnailUrl) {
        const firstAsset = await prisma.asset.findFirst({
          where: {
            scene: { projectId: video.projectId },
            type: { in: ["IMAGE", "VIDEO"] },
            thumbnailUrl: { not: "" }
          },
          orderBy: {
            scene: { sceneNumber: "asc" }
          }
        });
        if (firstAsset?.thumbnailUrl) {
          video.thumbnailUrl = firstAsset.thumbnailUrl;
          dataToUpdate.thumbnailUrl = firstAsset.thumbnailUrl;
          updated = true;
        }
      }

      if (!video.duration) {
        const timeline = await prisma.timeline.findUnique({
          where: { projectId: video.projectId }
        });
        if (timeline?.duration) {
          video.duration = timeline.duration;
          dataToUpdate.duration = timeline.duration;
          updated = true;
        }
      }

      if (updated) {
        await prisma.video.update({
          where: { id: video.id },
          data: dataToUpdate,
        }).catch((err) => console.error(`Error repairing video ${video.id}:`, err));
      }
    }

    return NextResponse.json({ videos });
  } catch (error) {
    console.error("Fetch videos error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
