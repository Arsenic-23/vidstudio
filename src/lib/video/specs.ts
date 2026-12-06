export interface PlatformExportPreset {
  id: string;
  platform: string;
  label: string;
  aspectRatio: "16:9" | "9:16" | "1:1" | "4:3";
  width: number;
  height: number;
  fps: number;
  recommendedVideoBitrateMbps: number;
  recommendedAudioBitrateKbps: number;
  maxDurationSec: number;
  safeZoneNote: string;
}

export const PLATFORM_EXPORT_PRESETS: PlatformExportPreset[] = [
  {
    id: "youtube-1080p",
    platform: "YouTube",
    label: "YouTube 1080p HD",
    aspectRatio: "16:9",
    width: 1920,
    height: 1080,
    fps: 30,
    recommendedVideoBitrateMbps: 10,
    recommendedAudioBitrateKbps: 192,
    maxDurationSec: 43200,
    safeZoneNote: "Keep lower-third titles at least 8% above the bottom edge for player controls.",
  },
  {
    id: "youtube-4k",
    platform: "YouTube",
    label: "YouTube 4K UHD",
    aspectRatio: "16:9",
    width: 3840,
    height: 2160,
    fps: 60,
    recommendedVideoBitrateMbps: 35,
    recommendedAudioBitrateKbps: 320,
    maxDurationSec: 43200,
    safeZoneNote: "Use high-resolution 4K stock clips to avoid upscaling artifacts.",
  },
  {
    id: "tiktok-reels",
    platform: "TikTok / Reels",
    label: "Vertical Short 1080x1920",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    fps: 30,
    recommendedVideoBitrateMbps: 8,
    recommendedAudioBitrateKbps: 192,
    maxDurationSec: 180,
    safeZoneNote: "Avoid placing captions in the bottom 22% or rightmost 15% (like/share UI overlay).",
  },
  {
    id: "youtube-shorts",
    platform: "YouTube Shorts",
    label: "YouTube Shorts 9:16",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    fps: 60,
    recommendedVideoBitrateMbps: 12,
    recommendedAudioBitrateKbps: 192,
    maxDurationSec: 60,
    safeZoneNote: "Keep key subjects centered in the middle 65% vertical band.",
  },
  {
    id: "linkedin-square",
    platform: "LinkedIn",
    label: "LinkedIn Square Feed",
    aspectRatio: "1:1",
    width: 1080,
    height: 1080,
    fps: 30,
    recommendedVideoBitrateMbps: 6,
    recommendedAudioBitrateKbps: 160,
    maxDurationSec: 600,
    safeZoneNote: "Burned-in captions are strongly recommended since feed videos autoplay muted.",
  },
  {
    id: "x-twitter",
    platform: "X (Twitter)",
    label: "X Landscape 720p/1080p",
    aspectRatio: "16:9",
    width: 1280,
    height: 720,
    fps: 30,
    recommendedVideoBitrateMbps: 5,
    recommendedAudioBitrateKbps: 128,
    maxDurationSec: 140,
    safeZoneNote: "Keep file size under 512 MB for standard accounts.",
  },
];

export interface FileSizeEstimate {
  videoBytes: number;
  audioBytes: number;
  totalBytes: number;
  totalMegabytes: number;
  formattedSize: string;
}

/**
 * Estimates final MP4 size from duration and target video/audio bitrates.
 */
export function estimateOutputFileSize(
  durationSec: number,
  videoBitrateMbps: number,
  audioBitrateKbps: number
): FileSizeEstimate {
  const safeDuration = Math.max(0, durationSec);
  const videoBytes = (safeDuration * videoBitrateMbps * 1_000_000) / 8;
  const audioBytes = (safeDuration * audioBitrateKbps * 1_000) / 8;
  const totalBytes = Math.round(videoBytes + audioBytes);
  const totalMegabytes = Number((totalBytes / (1024 * 1024)).toFixed(2));

  const formattedSize =
    totalMegabytes >= 1024
      ? `${(totalMegabytes / 1024).toFixed(2)} GB`
      : `${totalMegabytes.toFixed(1)} MB`;

  return {
    videoBytes: Math.round(videoBytes),
    audioBytes: Math.round(audioBytes),
    totalBytes,
    totalMegabytes,
    formattedSize,
  };
}

export interface ScriptPacingEstimate {
  wordCount: number;
  characterCount: number;
  sentenceCount: number;
  estimatedDurationSec: number;
  formattedDuration: string;
  recommendedScenes: number;
}

/**
 * Estimates spoken narration duration and ideal scene count from a raw script.
 */
export function estimateScriptPacing(
  script: string,
  wordsPerMinute: number = 145
): ScriptPacingEstimate {
  const trimmed = script.trim();
  if (!trimmed) {
    return {
      wordCount: 0,
      characterCount: 0,
      sentenceCount: 0,
      estimatedDurationSec: 0,
      formattedDuration: "0:00",
      recommendedScenes: 0,
    };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const sentences = trimmed.split(/[.!?…]+/).filter((s) => s.trim().length > 0);
  const safeWpm = Math.max(60, Math.min(260, wordsPerMinute));
  const estimatedDurationSec = Math.max(1, Math.round((words.length / safeWpm) * 60));

  const mins = Math.floor(estimatedDurationSec / 60);
  const secs = estimatedDurationSec % 60;
  const formattedDuration = `${mins}:${String(secs).padStart(2, "0")}`;

  const recommendedScenes = Math.max(1, Math.min(24, sentences.length || Math.ceil(words.length / 25)));

  return {
    wordCount: words.length,
    characterCount: trimmed.length,
    sentenceCount: sentences.length,
    estimatedDurationSec,
    formattedDuration,
    recommendedScenes,
  };
}
