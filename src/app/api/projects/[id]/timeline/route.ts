import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Timeline Generator
 * - Takes scenes, audio, and assets
 * - Outputs timeline.json with all placements
 * - Handles: scene, asset, caption, transition, animation placement
 */

interface TimelineClip {
  id: string;
  type: "footage" | "text" | "caption" | "transition" | "animation" | "audio" | "music";
  layer: number;
  start: number;
  end: number;
  duration: number;
  asset?: {
    url: string;
    type: string;
    source: string;
    muted?: boolean;
  };
  text?: {
    content: string;
    style: string;
    position: { x: number; y: number };
    fontSize: number;
  };
  transition?: {
    type: string;
    duration: number;
  };
  animation?: {
    templateId: string;
    params: any;
  };
  caption?: {
    words: Array<{ word: string; start: number; end: number }>;
    style: string;
  };
}

interface TimelineData {
  fps: number;
  width: number;
  height: number;
  duration: number;
  clips: TimelineClip[];
  layers: {
    footage: TimelineClip[];
    text: TimelineClip[];
    captions: TimelineClip[];
    transitions: TimelineClip[];
    animations: TimelineClip[];
    audio: TimelineClip[];
  };
}

function generateTimeline(
  scenes: any[],
  wordTimings: any[],
  assets: any[],
  projectTitle: string,
  projectFormat: string,
  projectMetadata: any
): TimelineData {
  const clips: TimelineClip[] = [];
  let clipIndex = 0;

  // Calculate total duration from word timings
  const totalDuration = wordTimings.length > 0
    ? wordTimings[wordTimings.length - 1].end + 0.5
    : scenes.length * 8;

  // Layer 1: Footage/Asset placement
  const footageClips: TimelineClip[] = [];

  // Add Avatar base video if format is AVATAR
  const avatarUrl = projectMetadata?.avatarUrl;
  if (projectFormat === "AVATAR" && avatarUrl) {
    const avatarClip: TimelineClip = {
      id: `avatar-base-${clipIndex++}`,
      type: "footage",
      layer: 0,
      start: 0,
      end: totalDuration,
      duration: totalDuration,
      asset: {
        url: avatarUrl,
        type: "VIDEO",
        source: "USER_UPLOAD",
        muted: wordTimings.length > 0, // Mute original audio if we have generated narration
      },
    };
    footageClips.push(avatarClip);
    clips.push(avatarClip);
  }
  for (const scene of scenes) {
    const sceneStart = wordTimings[scene.startWord - 1]?.start || (scene.sceneNumber - 1) * (totalDuration / scenes.length);
    const sceneEnd = wordTimings[Math.min(scene.endWord - 1, wordTimings.length - 1)]?.end || scene.sceneNumber * (totalDuration / scenes.length);

    const sceneAsset = assets.find((a: any) => a.sceneId === scene.id);

    const clip: TimelineClip = {
      id: `footage-${clipIndex++}`,
      type: "footage",
      layer: 0,
      start: sceneStart,
      end: sceneEnd,
      duration: sceneEnd - sceneStart,
      asset: sceneAsset ? {
        url: sceneAsset.url,
        type: sceneAsset.type,
        source: sceneAsset.source,
      } : undefined,
    };

    footageClips.push(clip);
    clips.push(clip);
  }

  // Layer 2: Title text
  const textClips: TimelineClip[] = [];
  const titleClip: TimelineClip = {
    id: `text-${clipIndex++}`,
    type: "text",
    layer: 1,
    start: 0,
    end: 3,
    duration: 3,
    text: {
      content: projectTitle,
      style: "title",
      position: { x: 50, y: 50 },
      fontSize: 48,
    },
  };
  textClips.push(titleClip);
  clips.push(titleClip);

  // Layer 3: Captions (word-by-word synchronized)
  const captionClips: TimelineClip[] = [];
  const captionGroupSize = 6; // words per caption group
  for (let i = 0; i < wordTimings.length; i += captionGroupSize) {
    const groupWords = wordTimings.slice(i, i + captionGroupSize);
    if (groupWords.length === 0) continue;

    const captionClip: TimelineClip = {
      id: `caption-${clipIndex++}`,
      type: "caption",
      layer: 2,
      start: groupWords[0].start,
      end: groupWords[groupWords.length - 1].end,
      duration: groupWords[groupWords.length - 1].end - groupWords[0].start,
      caption: {
        words: groupWords,
        style: "default",
      },
    };

    captionClips.push(captionClip);
    clips.push(captionClip);
  }

  // Layer 4: Transitions between scenes
  const transitionClips: TimelineClip[] = [];
  for (let i = 0; i < footageClips.length - 1; i++) {
    const transitionDuration = 0.5;
    const transitionStart = footageClips[i].end - transitionDuration / 2;

    const transitionClip: TimelineClip = {
      id: `transition-${clipIndex++}`,
      type: "transition",
      layer: 3,
      start: transitionStart,
      end: transitionStart + transitionDuration,
      duration: transitionDuration,
      transition: {
        type: i % 3 === 0 ? "dissolve" : i % 3 === 1 ? "fade" : "slide",
        duration: transitionDuration,
      },
    };

    transitionClips.push(transitionClip);
    clips.push(transitionClip);
  }

  // Layer 5: Animations (Ken Burns effect on images)
  const animationClips: TimelineClip[] = [];
  for (const footageClip of footageClips) {
    if (footageClip.asset?.type === "IMAGE") {
      const animClip: TimelineClip = {
        id: `animation-${clipIndex++}`,
        type: "animation",
        layer: 4,
        start: footageClip.start,
        end: footageClip.end,
        duration: footageClip.duration,
        animation: {
          templateId: "ken-burns-zoom",
          params: {
            startScale: 1.0,
            endScale: 1.2,
            direction: "center",
          },
        },
      };
      animationClips.push(animClip);
      clips.push(animClip);
    }
  }

  // Layer 6: Audio (narration track)
  const audioClips: TimelineClip[] = [];
  if (wordTimings.length > 0) {
    audioClips.push({
      id: `audio-narration`,
      type: "audio",
      layer: 5,
      start: 0,
      end: totalDuration,
      duration: totalDuration,
      asset: {
        url: "narration.mp3",
        type: "AUDIO",
        source: "GENERATED",
      },
    });
    clips.push(...audioClips);
  }

  return {
    fps: 30,
    width: 1920,
    height: 1080,
    duration: totalDuration,
    clips,
    layers: {
      footage: footageClips,
      text: textClips,
      captions: captionClips,
      transitions: transitionClips,
      animations: animationClips,
      audio: audioClips,
    },
  };
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const project = await prisma.project.findFirst({
      where: { id, userId: user.id },
      include: {
        scenes: {
          orderBy: { sceneNumber: "asc" },
          include: { assets: true },
        },
        videos: { where: { status: "narrated" }, take: 1 },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (project.scenes.length === 0) {
      return NextResponse.json({ error: "No scenes found" }, { status: 400 });
    }

    // Get word timings from video record
    const video = project.videos[0];
    const wordTimings = (video?.wordTimings as any[]) || [];

    // Get all assets for this project's scenes
    const allAssets = project.scenes.flatMap((s: any) => s.assets);

    // Generate timeline
    const timelineData = generateTimeline(
      project.scenes,
      wordTimings,
      allAssets,
      project.title,
      project.format,
      project.metadata
    );

    // Save timeline to database
    const timeline = await prisma.timeline.upsert({
      where: { projectId: id },
      create: {
        projectId: id,
        data: timelineData as any,
        duration: timelineData.duration,
        fps: timelineData.fps,
        width: timelineData.width,
        height: timelineData.height,
      },
      update: {
        data: timelineData as any,
        duration: timelineData.duration,
        fps: timelineData.fps,
        width: timelineData.width,
        height: timelineData.height,
      },
    });

    // Update project status
    await prisma.project.update({
      where: { id },
      data: { status: "EDITING" },
    });

    return NextResponse.json({
      timeline: timelineData,
      timelineId: timeline.id,
    });
  } catch (error) {
    console.error("Timeline generation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const timeline = await prisma.timeline.findUnique({
      where: { projectId: id },
    });

    if (!timeline) {
      return NextResponse.json({ error: "Timeline not found" }, { status: 404 });
    }

    return NextResponse.json({ timeline: timeline.data });
  } catch (error) {
    console.error("Get timeline error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
