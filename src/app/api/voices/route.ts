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

    // Ensure default Deepgram Aura v2 voices exist and are up to date in the database (stored under ELEVENLABS with aura-2-* providerIds)
    const dgVoices = [
      { id: "voice-aura-asteria", name: "Asteria (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-asteria-en", gender: "Female", accent: "American", isActive: true, language: "en" },
      { id: "voice-aura-orion", name: "Orion (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-orion-en", gender: "Male", accent: "American", isActive: true, language: "en" },
      { id: "voice-aura-stella", name: "Stella (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-stella-en", gender: "Female", accent: "American", isActive: true, language: "en" },
      { id: "voice-aura-athena", name: "Athena (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-athena-en", gender: "Female", accent: "American", isActive: true, language: "en" },
      { id: "voice-aura-arcas", name: "Arcas (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-arcas-en", gender: "Male", accent: "American", isActive: true, language: "en" },
      { id: "voice-aura-perseus", name: "Zeus (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-zeus-en", gender: "Male", accent: "American", isActive: true, language: "en" },
      // Additional high-quality Aura v2 voices
      { id: "voice-aura-thalia", name: "Thalia (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-thalia-en", gender: "Female", accent: "American", isActive: true, language: "en" },
      { id: "voice-aura-draco", name: "Draco (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-draco-en", gender: "Male", accent: "British", isActive: true, language: "en" },
      { id: "voice-aura-pandora", name: "Pandora (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-pandora-en", gender: "Female", accent: "British", isActive: true, language: "en" },
      { id: "voice-aura-hyperion", name: "Hyperion (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-hyperion-en", gender: "Male", accent: "Australian", isActive: true, language: "en" },
      { id: "voice-aura-theia", name: "Theia (Deepgram v2)", provider: "ELEVENLABS" as const, providerId: "aura-2-theia-en", gender: "Female", accent: "Australian", isActive: true, language: "en" },
    ];

    for (const v of dgVoices) {
      await prisma.voice.upsert({
        where: { id: v.id },
        update: {
          name: v.name,
          providerId: v.providerId,
          gender: v.gender,
          accent: v.accent,
          isActive: v.isActive,
          language: v.language,
        },
        create: v,
      }).catch((err) => {
        console.error(`Error syncing voice ${v.id}:`, err);
      });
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
