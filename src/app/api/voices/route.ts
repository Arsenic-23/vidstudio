import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

let lastSyncTime = 0;
const SYNC_INTERVAL = 10 * 60 * 1000; 

export async function GET() {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    const now = Date.now();

    if (apiKey && now - lastSyncTime > SYNC_INTERVAL) {
      try {
        console.log("Syncing voices from ElevenLabs...");
        const response = await fetch("https://api.elevenlabs.io/v1/voices", {
          headers: {
            "xi-api-key": apiKey,
          },
        });

        if (response.ok) {
          const data = await response.json();
          const elevenLabsVoices = data.voices || [];

          for (const elVoice of elevenLabsVoices) {
            
            const existingVoice = await prisma.voice.findFirst({
              where: {
                OR: [
                  { providerId: elVoice.voice_id },
                  { id: elVoice.voice_id },
                  { id: `voice-${elVoice.voice_id}` },
                  {
                    AND: [
                      { name: elVoice.name },
                      { provider: "ELEVENLABS" }
                    ]
                  }
                ]
              }
            });

            const voiceData = {
              name: elVoice.name,
              provider: "ELEVENLABS" as const,
              providerId: elVoice.voice_id,
              previewUrl: elVoice.preview_url || null,
              gender: elVoice.labels?.gender || elVoice.labels?.Gender || null,
              accent: elVoice.labels?.accent || elVoice.labels?.accentuation || elVoice.labels?.Accent || null,
              isActive: true,
            };

            if (existingVoice) {
              await prisma.voice.update({
                where: { id: existingVoice.id },
                data: voiceData,
              });
            } else {
              await prisma.voice.create({
                data: {
                  id: `voice-${elVoice.voice_id}`,
                  ...voiceData,
                },
              });
            }
          }
          lastSyncTime = now;
          console.log(`Successfully synced ${elevenLabsVoices.length} ElevenLabs voices to the database.`);
        } else {
          console.error("ElevenLabs list voices API returned error:", await response.text());
        }
      } catch (err) {
        console.error("Failed to sync voices from ElevenLabs:", err);
      }
    }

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
