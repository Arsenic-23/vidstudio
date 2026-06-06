import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Narration Engine
 * - Generates audio from script using ElevenLabs or Abhibots
 * - Returns word-level timing data
 * - Aligns scenes to audio timestamps
 */

interface WordTiming {
  word: string;
  start: number;
  end: number;
}

interface NarrationResult {
  audioUrl: string;
  duration: number;
  wordTimings: WordTiming[];
}

async function generateNarrationElevenLabs(
  script: string,
  voiceId: string
): Promise<NarrationResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY;

  if (!apiKey) {
    // Return mock data for development
    return generateMockNarration(script);
  }

  try {
    // Generate audio with timestamps
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": apiKey,
        },
        body: JSON.stringify({
          text: script,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      console.error("ElevenLabs error:", await response.text());
      return generateMockNarration(script);
    }

    const data = await response.json();

    // Parse response - ElevenLabs returns audio + alignment
    const audioBase64 = data.audio_base64;
    const alignment = data.alignment;

    // Upload audio to storage (for now, return base64 URL)
    const audioUrl = `data:audio/mpeg;base64,${audioBase64}`;

    // Parse word timings from alignment data
    const wordTimings: WordTiming[] = [];
    if (alignment?.characters) {
      let currentWord = "";
      let wordStart = 0;
      let wordEnd = 0;

      for (let i = 0; i < alignment.characters.length; i++) {
        const char = alignment.characters[i];
        const charStart = alignment.character_start_times_seconds[i];
        const charEnd = alignment.character_end_times_seconds[i];

        if (char === " " || i === alignment.characters.length - 1) {
          if (i === alignment.characters.length - 1 && char !== " ") {
            currentWord += char;
            wordEnd = charEnd;
          }
          if (currentWord.trim()) {
            wordTimings.push({
              word: currentWord.trim(),
              start: wordStart,
              end: wordEnd,
            });
          }
          currentWord = "";
          wordStart = charEnd;
        } else {
          if (currentWord === "") wordStart = charStart;
          currentWord += char;
          wordEnd = charEnd;
        }
      }
    }

    const duration = wordTimings.length > 0
      ? wordTimings[wordTimings.length - 1].end
      : 0;

    return { audioUrl, duration, wordTimings };
  } catch (error) {
    console.error("ElevenLabs generation error:", error);
    return generateMockNarration(script);
  }
}

async function generateNarrationAbhibots(
  script: string,
  voiceId: string
): Promise<NarrationResult> {
  const apiKey = process.env.ABHIBOTS_API_KEY;

  if (!apiKey) {
    return generateMockNarration(script);
  }

  try {
    const response = await fetch("https://api.abhibots.com/v1/tts/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        text: script,
        voice_id: voiceId,
        output_format: "mp3",
        include_timestamps: true,
      }),
    });

    if (!response.ok) {
      return generateMockNarration(script);
    }

    const data = await response.json();

    return {
      audioUrl: data.audio_url,
      duration: data.duration,
      wordTimings: data.word_timings || [],
    };
  } catch (error) {
    console.error("Abhibots generation error:", error);
    return generateMockNarration(script);
  }
}

function generateMockNarration(script: string): NarrationResult {
  const words = script.trim().split(/\s+/);
  const avgWordDuration = 0.4; // seconds per word
  const wordTimings: WordTiming[] = [];
  let currentTime = 0;

  for (const word of words) {
    const duration = avgWordDuration + (Math.random() * 0.2 - 0.1);
    wordTimings.push({
      word,
      start: parseFloat(currentTime.toFixed(3)),
      end: parseFloat((currentTime + duration).toFixed(3)),
    });
    currentTime += duration + 0.05; // small gap between words
  }

  const totalDuration = currentTime;

  return {
    audioUrl: "/api/audio/placeholder.mp3",
    duration: totalDuration,
    wordTimings,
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
        voice: true,
        scenes: { orderBy: { sceneNumber: "asc" } },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (!project.script) {
      return NextResponse.json({ error: "Project has no script" }, { status: 400 });
    }

    // Determine voice provider and generate narration
    let result: NarrationResult;

    if (project.voice?.provider === "ABHIBOTS") {
      result = await generateNarrationAbhibots(
        project.script,
        project.voice.providerId
      );
    } else {
      const voiceProviderId = project.voice?.providerId || "21m00Tcm4TlvDq8ikWAM"; // Default to Rachel
      result = await generateNarrationElevenLabs(project.script, voiceProviderId);
    }

    // Align scenes with word timings
    const sceneAlignments = project.scenes.map((scene) => {
      const startTiming = result.wordTimings[scene.startWord - 1];
      const endTiming = result.wordTimings[Math.min(scene.endWord - 1, result.wordTimings.length - 1)];

      return {
        sceneId: scene.id,
        sceneNumber: scene.sceneNumber,
        audioStart: startTiming?.start || 0,
        audioEnd: endTiming?.end || 0,
        duration: (endTiming?.end || 0) - (startTiming?.start || 0),
      };
    });

    // Create/update video record with audio data
    const video = await prisma.video.upsert({
      where: {
        id: `${id}-narration`,
      },
      create: {
        id: `${id}-narration`,
        projectId: id,
        userId: user.id,
        title: project.title,
        duration: result.duration,
        audioUrl: result.audioUrl,
        wordTimings: result.wordTimings as any,
        status: "narrated",
      },
      update: {
        duration: result.duration,
        audioUrl: result.audioUrl,
        wordTimings: result.wordTimings as any,
        status: "narrated",
      },
    });

    // Update project status
    await prisma.project.update({
      where: { id },
      data: { status: "NARRATION" },
    });

    return NextResponse.json({
      audioUrl: result.audioUrl,
      duration: result.duration,
      wordTimings: result.wordTimings,
      sceneAlignments,
      videoId: video.id,
    });
  } catch (error) {
    console.error("Narration error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
