import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create themes
  const themes = await Promise.all([
    prisma.theme.upsert({
      where: { slug: "archive" },
      update: {},
      create: {
        name: "Archive",
        slug: "archive",
        description: "Dark, vintage documentary style",
        colors: { primary: "#1a1a2e", secondary: "#e94560", accent: "#f5e6cc", background: "#0f0f23" },
        fonts: { heading: "Playfair Display", body: "Source Sans Pro" },
      },
    }),
    prisma.theme.upsert({
      where: { slug: "clean" },
      update: {},
      create: {
        name: "Clean",
        slug: "clean",
        description: "Minimalist, modern and clean",
        colors: { primary: "#ffffff", secondary: "#3b82f6", accent: "#10b981", background: "#f8fafc" },
        fonts: { heading: "Inter", body: "Inter" },
      },
    }),
    prisma.theme.upsert({
      where: { slug: "bold" },
      update: {},
      create: {
        name: "Bold",
        slug: "bold",
        description: "High contrast, impactful visuals",
        colors: { primary: "#000000", secondary: "#ff0000", accent: "#ffff00", background: "#111111" },
        fonts: { heading: "Bebas Neue", body: "Roboto" },
      },
    }),
    prisma.theme.upsert({
      where: { slug: "minimal" },
      update: {},
      create: {
        name: "Minimal",
        slug: "minimal",
        description: "Subtle, elegant presentations",
        colors: { primary: "#2d2d2d", secondary: "#6366f1", accent: "#a78bfa", background: "#fafafa" },
        fonts: { heading: "DM Sans", body: "DM Sans" },
      },
    }),
  ]);

  console.log(`Created ${themes.length} themes`);

  // Create voices
  const voices = await Promise.all([
    prisma.voice.upsert({
      where: { id: "voice-daniel" },
      update: {},
      create: {
        id: "voice-daniel",
        name: "Daniel",
        provider: "ELEVENLABS",
        providerId: "onwK4e9ZLuTAKqWW03F9",
        language: "en",
        gender: "Male",
        accent: "British",
      },
    }),
    prisma.voice.upsert({
      where: { id: "voice-marcus" },
      update: {},
      create: {
        id: "voice-marcus",
        name: "Marcus",
        provider: "ELEVENLABS",
        providerId: "pFZP5JQG7iQjIQuC4Bku",
        language: "en",
        gender: "Male",
        accent: "American",
      },
    }),
    prisma.voice.upsert({
      where: { id: "voice-abi" },
      update: {},
      create: {
        id: "voice-abi",
        name: "Abi EN",
        provider: "ABHIBOTS",
        providerId: "abi-en-v1",
        language: "en",
        gender: "Female",
        accent: "Neutral",
      },
    }),
    prisma.voice.upsert({
      where: { id: "voice-sarah" },
      update: {},
      create: {
        id: "voice-sarah",
        name: "Sarah",
        provider: "ELEVENLABS",
        providerId: "EXAVITQu4vr4xnSDxMaL",
        language: "en",
        gender: "Female",
        accent: "American",
      },
    }),
    prisma.voice.upsert({
      where: { id: "voice-adam" },
      update: {},
      create: {
        id: "voice-adam",
        name: "Adam",
        provider: "ELEVENLABS",
        providerId: "pNInz6obpgDQGcFmaJgB",
        language: "en",
        gender: "Male",
        accent: "American Deep",
      },
    }),
  ]);

  console.log(`Created ${voices.length} voices`);

  // Create sample fonts
  const fonts = await Promise.all([
    prisma.font.upsert({
      where: { id: "font-inter" },
      update: {},
      create: {
        id: "font-inter",
        name: "Inter",
        family: "Inter",
        category: "sans-serif",
        variants: { weights: [400, 500, 600, 700, 800] },
        url: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800",
      },
    }),
    prisma.font.upsert({
      where: { id: "font-playfair" },
      update: {},
      create: {
        id: "font-playfair",
        name: "Playfair Display",
        family: "Playfair Display",
        category: "serif",
        variants: { weights: [400, 700, 900] },
        url: "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900",
      },
    }),
    prisma.font.upsert({
      where: { id: "font-roboto" },
      update: {},
      create: {
        id: "font-roboto",
        name: "Roboto",
        family: "Roboto",
        category: "sans-serif",
        variants: { weights: [300, 400, 500, 700] },
        url: "https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700",
      },
    }),
    prisma.font.upsert({
      where: { id: "font-bebas" },
      update: {},
      create: {
        id: "font-bebas",
        name: "Bebas Neue",
        family: "Bebas Neue",
        category: "display",
        variants: { weights: [400] },
        url: "https://fonts.googleapis.com/css2?family=Bebas+Neue",
      },
    }),
    prisma.font.upsert({
      where: { id: "font-montserrat" },
      update: {},
      create: {
        id: "font-montserrat",
        name: "Montserrat",
        family: "Montserrat",
        category: "sans-serif",
        variants: { weights: [300, 400, 500, 600, 700, 800] },
        url: "https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700;800",
      },
    }),
  ]);

  console.log(`Created ${fonts.length} fonts`);

  // Create sample music tracks
  const tracks = await Promise.all([
    prisma.musicTrack.upsert({
      where: { id: "track-cinematic-epic" },
      update: {},
      create: {
        id: "track-cinematic-epic",
        title: "Cinematic Epic",
        artist: "Studio Orchestra",
        genre: "Cinematic",
        mood: "dramatic",
        duration: 225,
        bpm: 120,
        url: "/audio/music/cinematic-epic.mp3",
      },
    }),
    prisma.musicTrack.upsert({
      where: { id: "track-dark-ambient" },
      update: {},
      create: {
        id: "track-dark-ambient",
        title: "Dark Ambient",
        artist: "Atmosphere",
        genre: "Ambient",
        mood: "dark",
        duration: 260,
        bpm: 80,
        url: "/audio/music/dark-ambient.mp3",
      },
    }),
    prisma.musicTrack.upsert({
      where: { id: "track-suspense" },
      update: {},
      create: {
        id: "track-suspense",
        title: "Suspense Thriller",
        artist: "Tension Works",
        genre: "Thriller",
        mood: "suspense",
        duration: 190,
        bpm: 90,
        url: "/audio/music/suspense-thriller.mp3",
      },
    }),
  ]);

  console.log(`Created ${tracks.length} music tracks`);

  // Create sample sound effects
  const sfx = await Promise.all([
    prisma.soundEffect.upsert({
      where: { id: "sfx-whoosh" },
      update: {},
      create: { id: "sfx-whoosh", name: "Whoosh", category: "Transition", duration: 0.8, url: "/audio/sfx/whoosh.mp3", tags: ["transition", "swoosh"] },
    }),
    prisma.soundEffect.upsert({
      where: { id: "sfx-impact" },
      update: {},
      create: { id: "sfx-impact", name: "Impact", category: "Hit", duration: 0.5, url: "/audio/sfx/impact.mp3", tags: ["hit", "bass", "impact"] },
    }),
    prisma.soundEffect.upsert({
      where: { id: "sfx-reveal" },
      update: {},
      create: { id: "sfx-reveal", name: "Reveal", category: "Transition", duration: 1.2, url: "/audio/sfx/reveal.mp3", tags: ["reveal", "shimmer"] },
    }),
    prisma.soundEffect.upsert({
      where: { id: "sfx-glitch" },
      update: {},
      create: { id: "sfx-glitch", name: "Glitch", category: "Effect", duration: 0.6, url: "/audio/sfx/glitch.mp3", tags: ["glitch", "digital", "error"] },
    }),
  ]);

  console.log(`Created ${sfx.length} sound effects`);

  console.log("Seeding complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
