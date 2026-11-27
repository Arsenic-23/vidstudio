import type { ClipType } from "./types";

export interface SubtitleWord {
  word: string;
  start: number;
  end: number;
}

export interface SubtitleClipInput {
  id: string;
  type: ClipType | string;
  layer?: number;
  start: number;
  end: number;
  caption?: {
    words?: SubtitleWord[];
    style?: string;
  };
  text?: {
    content?: string;
    style?: string;
  };
}

export interface SubtitleCue {
  index: number;
  start: number;
  end: number;
  text: string;
}

export interface SubtitleExportOptions {
  maxWordsPerCue?: number;
  maxCharsPerLine?: number;
  includeTextOverlays?: boolean;
}

export interface TimelineLayerStats {
  type: string;
  clipCount: number;
  totalDurationSec: number;
}

export interface TimelineAnalysis {
  totalClips: number;
  durationSec: number;
  wordCount: number;
  wordsPerMinute: number;
  layerBreakdown: TimelineLayerStats[];
  hasAudioTrack: boolean;
  hasMusicTrack: boolean;
  hasCaptions: boolean;
  overlaps: Array<{ layer: number; clipA: string; clipB: string }>;
}

const DEFAULT_OPTIONS: Required<SubtitleExportOptions> = {
  maxWordsPerCue: 7,
  maxCharsPerLine: 42,
  includeTextOverlays: false,
};

function clampSeconds(sec: number): number {
  if (!Number.isFinite(sec) || sec < 0) return 0;
  return sec;
}

/**
 * Formats seconds into SubRip (.srt) timestamp: HH:MM:SS,mmm
 */
export function formatSrtTimestamp(seconds: number): string {
  const totalMs = Math.round(clampSeconds(seconds) * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  return (
    String(hours).padStart(2, "0") +
    ":" +
    String(minutes).padStart(2, "0") +
    ":" +
    String(secs).padStart(2, "0") +
    "," +
    String(ms).padStart(3, "0")
  );
}

/**
 * Formats seconds into WebVTT (.vtt) timestamp: HH:MM:SS.mmm
 */
export function formatVttTimestamp(seconds: number): string {
  return formatSrtTimestamp(seconds).replace(",", ".");
}

/**
 * Wraps cue text into at most two balanced lines when exceeding maxCharsPerLine.
 */
export function wrapCueText(text: string, maxCharsPerLine: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxCharsPerLine || maxCharsPerLine < 10) {
    return cleaned;
  }

  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= 2) {
    return lines.join("\n");
  }
  return `${lines[0]}\n${lines.slice(1).join(" ")}`;
}

/**
 * Extracts ordered, non-overlapping subtitle cues from timeline clips.
 */
export function extractSubtitleCues(
  clips: SubtitleClipInput[],
  options: SubtitleExportOptions = {}
): SubtitleCue[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const rawCues: Array<{ start: number; end: number; text: string }> = [];

  const sorted = [...clips].sort((a, b) => a.start - b.start);

  for (const clip of sorted) {
    if (clip.type === "caption") {
      const words = clip.caption?.words?.filter((w) => w.word?.trim().length > 0) ?? [];
      if (words.length > 0) {
        for (let i = 0; i < words.length; i += opts.maxWordsPerCue) {
          const chunk = words.slice(i, i + opts.maxWordsPerCue);
          const first = chunk[0];
          const last = chunk[chunk.length - 1];
          const start = clampSeconds(first.start);
          const end = Math.max(start + 0.1, clampSeconds(last.end));
          const text = wrapCueText(
            chunk.map((w) => w.word.trim()).join(" "),
            opts.maxCharsPerLine
          );
          if (text) {
            rawCues.push({ start, end, text });
          }
        }
      } else if (clip.text?.content?.trim()) {
        rawCues.push({
          start: clampSeconds(clip.start),
          end: Math.max(clampSeconds(clip.start) + 0.1, clampSeconds(clip.end)),
          text: wrapCueText(clip.text.content, opts.maxCharsPerLine),
        });
      }
    } else if (opts.includeTextOverlays && clip.type === "text" && clip.text?.content?.trim()) {
      rawCues.push({
        start: clampSeconds(clip.start),
        end: Math.max(clampSeconds(clip.start) + 0.1, clampSeconds(clip.end)),
        text: wrapCueText(clip.text.content, opts.maxCharsPerLine),
      });
    }
  }

  rawCues.sort((a, b) => a.start - b.start || a.end - b.end);

  return rawCues.map((cue, idx) => ({
    index: idx + 1,
    start: cue.start,
    end: cue.end,
    text: cue.text,
  }));
}

/**
 * Serializes timeline caption clips into a standard SubRip (.srt) string.
 */
export function generateSrt(
  clips: SubtitleClipInput[],
  options: SubtitleExportOptions = {}
): string {
  const cues = extractSubtitleCues(clips, options);
  if (cues.length === 0) return "";

  return (
    cues
      .map(
        (cue) =>
          `${cue.index}\n${formatSrtTimestamp(cue.start)} --> ${formatSrtTimestamp(cue.end)}\n${cue.text}`
      )
      .join("\n\n") + "\n"
  );
}

/**
 * Serializes timeline caption clips into a standard WebVTT (.vtt) string.
 */
export function generateVtt(
  clips: SubtitleClipInput[],
  options: SubtitleExportOptions = {}
): string {
  const cues = extractSubtitleCues(clips, options);
  if (cues.length === 0) return "WEBVTT\n\n";

  const body = cues
    .map(
      (cue) =>
        `${cue.index}\n${formatVttTimestamp(cue.start)} --> ${formatVttTimestamp(cue.end)}\n${cue.text}`
    )
    .join("\n\n");

  return `WEBVTT\n\n${body}\n`;
}

/**
 * Computes structural statistics and detects same-layer overlaps on a timeline.
 */
export function analyzeTimeline(
  clips: SubtitleClipInput[],
  declaredDurationSec?: number
): TimelineAnalysis {
  const byType = new Map<string, { count: number; duration: number }>();
  const byLayer = new Map<number, SubtitleClipInput[]>();
  let maxEnd = 0;
  let wordCount = 0;

  for (const clip of clips) {
    const dur = Math.max(0, (clip.end ?? 0) - (clip.start ?? 0));
    maxEnd = Math.max(maxEnd, clip.end ?? 0);

    const typeEntry = byType.get(clip.type) ?? { count: 0, duration: 0 };
    typeEntry.count += 1;
    typeEntry.duration += dur;
    byType.set(clip.type, typeEntry);

    if (typeof clip.layer === "number") {
      const layerList = byLayer.get(clip.layer) ?? [];
      layerList.push(clip);
      byLayer.set(clip.layer, layerList);
    }

    if (clip.type === "caption" && clip.caption?.words) {
      wordCount += clip.caption.words.length;
    } else if (clip.type === "text" && clip.text?.content) {
      wordCount += clip.text.content.trim().split(/\s+/).filter(Boolean).length;
    }
  }

  const overlaps: Array<{ layer: number; clipA: string; clipB: string }> = [];
  for (const [layer, layerClips] of byLayer.entries()) {
    const sorted = [...layerClips].sort((a, b) => a.start - b.start);
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      if (current.end - next.start > 0.05) {
        overlaps.push({ layer, clipA: current.id, clipB: next.id });
      }
    }
  }

  const durationSec = Math.max(declaredDurationSec ?? 0, maxEnd);
  const wordsPerMinute = durationSec > 0 ? Math.round((wordCount / durationSec) * 60) : 0;

  return {
    totalClips: clips.length,
    durationSec: Number(durationSec.toFixed(2)),
    wordCount,
    wordsPerMinute,
    layerBreakdown: Array.from(byType.entries()).map(([type, stats]) => ({
      type,
      clipCount: stats.count,
      totalDurationSec: Number(stats.duration.toFixed(2)),
    })),
    hasAudioTrack: byType.has("audio"),
    hasMusicTrack: byType.has("music"),
    hasCaptions: byType.has("caption"),
    overlaps,
  };
}

function parseTimestampToSeconds(ts: string): number {
  const normalized = ts.trim().replace(",", ".");
  const parts = normalized.split(":");
  if (parts.length !== 3) return 0;
  const hours = Number(parts[0]) || 0;
  const minutes = Number(parts[1]) || 0;
  const seconds = Number(parts[2]) || 0;
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Parses a standard .srt or .vtt string into structured SubtitleCue entries.
 */
export function parseSubtitleText(input: string): SubtitleCue[] {
  const cleaned = input.replace(/\r\n/g, "\n").replace(/^WEBVTT[^\n]*\n+/i, "").trim();
  if (!cleaned) return [];

  const blocks = cleaned.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    const timingLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timingLineIdx === -1) continue;

    const [rawStart, rawEnd] = lines[timingLineIdx].split("-->").map((s) => s.trim().split(" ")[0]);
    const start = parseTimestampToSeconds(rawStart || "");
    const end = Math.max(start + 0.1, parseTimestampToSeconds(rawEnd || ""));
    const text = lines.slice(timingLineIdx + 1).join("\n").trim();

    if (text) {
      cues.push({
        index: cues.length + 1,
        start: Number(start.toFixed(3)),
        end: Number(end.toFixed(3)),
        text,
      });
    }
  }

  return cues;
}

/**
 * Shifts all cue timestamps by offsetSeconds (clamped at 0) and serializes to SRT or VTT.
 */
export function shiftAndFormatSubtitles(
  cues: SubtitleCue[],
  offsetSeconds: number,
  format: "srt" | "vtt"
): string {
  const shifted = cues.map((cue, idx) => {
    const start = Math.max(0, cue.start + offsetSeconds);
    const end = Math.max(start + 0.1, cue.end + offsetSeconds);
    return { ...cue, index: idx + 1, start, end };
  });

  if (format === "vtt") {
    if (shifted.length === 0) return "WEBVTT\n\n";
    return (
      "WEBVTT\n\n" +
      shifted
        .map(
          (c) =>
            `${c.index}\n${formatVttTimestamp(c.start)} --> ${formatVttTimestamp(c.end)}\n${c.text}`
        )
        .join("\n\n") +
      "\n"
    );
  }

  return (
    shifted
      .map(
        (c) =>
          `${c.index}\n${formatSrtTimestamp(c.start)} --> ${formatSrtTimestamp(c.end)}\n${c.text}`
      )
      .join("\n\n") + (shifted.length ? "\n" : "")
  );
}
