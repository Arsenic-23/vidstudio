

import { storage } from "@/lib/storage";
import { withTimeout, retry, HttpError } from "@/lib/async";
import { tokenizeScript, type WordToken } from "@/lib/text/tokenize";
import { createLogger } from "@/lib/logger";
import type { WordTiming, NarrationResult } from "./types";

const logger = createLogger("narration");

interface RawTiming {
  word: string;
  start: number;
  end: number;
}



async function elevenLabs(script: string, voiceId: string): Promise<{ audio: Uint8Array; timings: RawTiming[] }> {
  const apiKey = process.env.ELEVENLABS_API_KEY!;
  const data = await retry(
    () =>
      withTimeout(
        async (signal) => {
          const res = await fetch(
            `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "xi-api-key": apiKey },
              body: JSON.stringify({
                text: script,
                model_id: process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2",
                voice_settings: { stability: 0.5, similarity_boost: 0.75 },
              }),
              signal,
            }
          );
          if (!res.ok) throw new HttpError(res.status, "elevenlabs", (await res.text().catch(() => "")).slice(0, 300));
          return res.json();
        },
        60_000,
        "elevenlabs"
      ),
    { attempts: 3, label: "elevenlabs" }
  );

  if (!data.audio_base64) throw new Error("ElevenLabs returned no audio");
  const audio = new Uint8Array(Buffer.from(data.audio_base64, "base64"));
  const timings = parseCharAlignment(data.alignment);
  return { audio, timings };
}


function parseCharAlignment(alignment: {
  characters?: string[];
  character_start_times_seconds?: number[];
  character_end_times_seconds?: number[];
} | undefined): RawTiming[] {
  const timings: RawTiming[] = [];
  if (!alignment?.characters) return timings;
  const chars = alignment.characters;
  const starts = alignment.character_start_times_seconds || [];
  const ends = alignment.character_end_times_seconds || [];

  let word = "";
  let wStart = 0;
  let wEnd = 0;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (/\s/.test(c)) {
      if (word) timings.push({ word, start: wStart, end: wEnd });
      word = "";
    } else {
      if (!word) wStart = starts[i];
      word += c;
      wEnd = ends[i];
    }
  }
  if (word) timings.push({ word, start: wStart, end: wEnd });
  return timings;
}



async function abhibots(script: string, voiceId: string): Promise<{ audioUrl: string; timings: RawTiming[]; duration: number }> {
  const apiKey = process.env.ABHIBOTS_API_KEY!;
  const data = await retry(
    () =>
      withTimeout(
        async (signal) => {
          const res = await fetch("https://api.abhibots.com/v1/tts/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ text: script, voice_id: voiceId, output_format: "mp3", include_timestamps: true }),
            signal,
          });
          if (!res.ok) throw new HttpError(res.status, "abhibots", (await res.text().catch(() => "")).slice(0, 300));
          return res.json();
        },
        60_000,
        "abhibots"
      ),
    { attempts: 3, label: "abhibots" }
  );
  return {
    audioUrl: data.audio_url,
    timings: (data.word_timings || []) as RawTiming[],
    duration: data.duration || 0,
  };
}



const DEEPGRAM_TTS_MODEL = process.env.DEEPGRAM_TTS_MODEL || "aura-2-thalia-en";
const DEEPGRAM_STT_MODEL = process.env.DEEPGRAM_STT_MODEL || "nova-2";
const DEEPGRAM_MAX_CHARS = 1900; 

function deepgramKeys(): string[] {
  return [process.env.DEEPGRAM_API_KEY, process.env.DEEPGRAM_API_KEY_FALLBACK].filter(Boolean) as string[];
}


function chunkText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const chunks: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (cur.length + s.length > maxChars && cur) {
      chunks.push(cur.trim());
      cur = "";
    }
    cur += s;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}


async function deepgram(script: string, voiceId?: string | null): Promise<{ audio: Uint8Array; timings: RawTiming[] }> {
  const keys = deepgramKeys();
  if (keys.length === 0) throw new Error("Deepgram not configured");

  const model = voiceId && voiceId.startsWith("aura-") ? voiceId : DEEPGRAM_TTS_MODEL;

  const chunks = chunkText(script, DEEPGRAM_MAX_CHARS);
  const speak = async (apiKey: string, text: string): Promise<Uint8Array> =>
    withTimeout(
      async (signal) => {
        const res = await fetch(
          `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}`,
          {
            method: "POST",
            headers: { Authorization: `Token ${apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
            signal,
          }
        );
        if (!res.ok) throw new HttpError(res.status, "deepgram-speak", (await res.text().catch(() => "")).slice(0, 300));
        return new Uint8Array(await res.arrayBuffer());
      },
      45_000,
      "deepgram-speak"
    );

  let usedKey = keys[0];
  let audioParts: Uint8Array[] | null = null;
  let lastErr: unknown;
  for (const apiKey of keys) {
    try {
      const parts: Uint8Array[] = [];
      for (const chunk of chunks) parts.push(await retry(() => speak(apiKey, chunk), { attempts: 2, label: "deepgram-speak" }));
      audioParts = parts;
      usedKey = apiKey;
      break;
    } catch (err) {
      lastErr = err;
      logger.warn("Deepgram speak failed for key, trying next", { error: (err as Error).message });
    }
  }
  if (!audioParts) throw lastErr instanceof Error ? lastErr : new Error("Deepgram speak failed");

  const audio = concatBytes(audioParts);

  const listenUrl = new URL("https://api.deepgram.com/v1/listen");
  listenUrl.searchParams.set("model", DEEPGRAM_STT_MODEL);
  listenUrl.searchParams.set("punctuate", "true");
  listenUrl.searchParams.set("smart_format", "true");

  const data = await retry(
    () =>
      withTimeout(
        async (signal) => {
          const res = await fetch(listenUrl.toString(), {
            method: "POST",
            headers: { Authorization: `Token ${usedKey}`, "Content-Type": "audio/mpeg" },
            body: audio as unknown as BodyInit,
            signal,
          });
          if (!res.ok) throw new HttpError(res.status, "deepgram-listen", (await res.text().catch(() => "")).slice(0, 300));
          return res.json();
        },
        60_000,
        "deepgram-listen"
      ),
    { attempts: 2, label: "deepgram-listen" }
  );

  const words: Array<{ word?: string; punctuated_word?: string; start?: number; end?: number }> =
    data?.results?.channels?.[0]?.alternatives?.[0]?.words || [];
  const timings: RawTiming[] = words
    .filter((w) => w.start != null && w.end != null)
    .map((w) => ({ word: w.punctuated_word || w.word || "", start: w.start as number, end: w.end as number }));

  logger.info("Deepgram narration generated", { chunks: chunks.length, words: timings.length });
  return { audio, timings };
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}




function syntheticTimings(tokens: WordToken[]): RawTiming[] {
  const timings: RawTiming[] = [];
  let t = 0;
  for (const tok of tokens) {
    const dur = 0.18 + Math.min(0.6, tok.normalized.length * 0.06); 
    timings.push({ word: tok.text, start: round(t), end: round(t + dur) });
    t += dur + 0.06;
  }
  return timings;
}


function silentWav(seconds: number): Uint8Array {
  const sampleRate = 22050;
  const numSamples = Math.max(1, Math.ceil(seconds * sampleRate));
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); 
  view.setUint16(22, 1, true); 
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);
  return new Uint8Array(buffer); 
}




export function alignToTokens(tokens: WordToken[], raw: RawTiming[]): WordTiming[] {
  if (tokens.length === 0) return [];

  
  if (raw.length === tokens.length) {
    return tokens.map((tok, i) => ({ index: i, word: tok.text, start: round(raw[i].start), end: round(raw[i].end) }));
  }

  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
  const result: WordTiming[] = [];
  let j = 0;
  let matched = 0;

  for (let i = 0; i < tokens.length; i++) {
    const target = tokens[i].normalized;
    if (j >= raw.length) {
      result.push({ index: i, word: tokens[i].text, start: 0, end: 0 });
      continue;
    }
    let acc = "";
    const start = raw[j].start;
    let end = raw[j].end;
    while (j < raw.length) {
      acc += norm(raw[j].word);
      end = raw[j].end;
      j++;
      if (acc.length >= target.length) break;
    }
    if (acc === target || acc.startsWith(target) || target.startsWith(acc)) matched++;
    result.push({ index: i, word: tokens[i].text, start: round(start), end: round(end) });
  }

  
  const totalDuration = raw.length ? raw[raw.length - 1].end : 0;
  if (matched < tokens.length * 0.6 && totalDuration > 0) {
    logger.warn("low alignment confidence, distributing proportionally", { matched, tokens: tokens.length });
    return distributeProportional(tokens, totalDuration);
  }

  return enforceMonotonic(result);
}

function distributeProportional(tokens: WordToken[], total: number): WordTiming[] {
  const totalChars = tokens.reduce((s, t) => s + Math.max(1, t.normalized.length), 0);
  let t = 0;
  return tokens.map((tok, i) => {
    const share = (Math.max(1, tok.normalized.length) / totalChars) * total;
    const start = round(t);
    t += share;
    return { index: i, word: tok.text, start, end: round(t) };
  });
}


function enforceMonotonic(timings: WordTiming[]): WordTiming[] {
  let prevEnd = 0;
  for (const wt of timings) {
    if (wt.start < prevEnd) wt.start = prevEnd;
    if (wt.end < wt.start) wt.end = wt.start + 0.05;
    prevEnd = wt.end;
  }
  return timings;
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}



export interface GenerateNarrationInput {
  script: string;
  provider?: "ELEVENLABS" | "ABHIBOTS" | "DEEPGRAM" | "SYNTHETIC" | null;
  voiceProviderId?: string | null;
}

export async function generateNarration(input: GenerateNarrationInput): Promise<NarrationResult> {
  const tokens = tokenizeScript(input.script);
  const hasEleven = Boolean(process.env.ELEVENLABS_API_KEY);
  const hasAbhi = Boolean(process.env.ABHIBOTS_API_KEY);

  // 1. If provider is ABHIBOTS, try that first.
  if (input.provider === "ABHIBOTS" && hasAbhi) {
    try {
      const { audioUrl, timings, duration } = await abhibots(input.script, input.voiceProviderId || "default");
      const aligned = alignToTokens(tokens, timings);
      return {
        audioUrl: storage.absolutize(audioUrl),
        duration: duration || aligned[aligned.length - 1]?.end || 0,
        wordTimings: aligned,
        provider: "ABHIBOTS",
      };
    } catch (err) {
      logger.warn("Abhibots failed, trying ElevenLabs/synthetic", { error: (err as Error).message });
    }
  }

  // 2. If provider is DEEPGRAM, try that first.
  if (input.provider === "DEEPGRAM" && deepgramKeys().length > 0) {
    try {
      const { audio, timings } = await deepgram(input.script, input.voiceProviderId);
      const audioUrl = await storage.upload("audio", `${hash(input.script + "dg")}.mp3`, audio, "audio/mpeg");
      const aligned = alignToTokens(tokens, timings);
      logger.info("narration via Deepgram", { duration: aligned[aligned.length - 1]?.end });
      return { audioUrl, duration: aligned[aligned.length - 1]?.end || 0, wordTimings: aligned, provider: "DEEPGRAM" };
    } catch (err) {
      logger.warn("Deepgram failed, trying ElevenLabs/synthetic", { error: (err as Error).message });
    }
  }

  // 3. Try ElevenLabs
  if (hasEleven) {
    const candidateVoices = [...new Set([input.voiceProviderId, DEFAULT_ELEVEN_VOICE].filter(Boolean) as string[])];
    for (const voiceId of candidateVoices) {
      try {
        const { audio, timings } = await elevenLabs(input.script, voiceId);
        const filename = `${hash(input.script + voiceId)}.mp3`;
        const audioUrl = await storage.upload("audio", filename, audio, "audio/mpeg");
        const aligned = alignToTokens(tokens, timings);
        logger.info("narration via ElevenLabs", { voiceId, duration: aligned[aligned.length - 1]?.end });
        return { audioUrl, duration: aligned[aligned.length - 1]?.end || 0, wordTimings: aligned, provider: "ELEVENLABS" };
      } catch (err) {
        logger.warn("ElevenLabs voice failed", { voiceId, error: (err as Error).message });
      }
    }
    logger.warn("all ElevenLabs attempts failed — trying Deepgram");
  }

  // 4. Try Deepgram as a fallback
  if (deepgramKeys().length > 0) {
    try {
      const { audio, timings } = await deepgram(input.script, input.voiceProviderId);
      const audioUrl = await storage.upload("audio", `${hash(input.script + "dg")}.mp3`, audio, "audio/mpeg");
      const aligned = alignToTokens(tokens, timings);
      logger.info("narration via Deepgram", { duration: aligned[aligned.length - 1]?.end });
      return { audioUrl, duration: aligned[aligned.length - 1]?.end || 0, wordTimings: aligned, provider: "DEEPGRAM" };
    } catch (err) {
      logger.warn("Deepgram failed — falling back to synthetic narration", { error: (err as Error).message });
    }
  }

  // 5. Fallback to synthetic
  logger.warn("using synthetic narration", { reason: hasEleven ? "tts_failed" : "tts_unconfigured" });
  const timings = syntheticTimings(tokens);
  const aligned = alignToTokens(tokens, timings);
  const duration = aligned[aligned.length - 1]?.end || 1;
  const wav = silentWav(duration);
  const audioUrl = await storage.upload("audio", `${hash(input.script)}.wav`, wav, "audio/wav");
  return { audioUrl, duration, wordTimings: aligned, provider: "SYNTHETIC" };
}

const DEFAULT_ELEVEN_VOICE = "21m00Tcm4TlvDq8ikWAM"; 


function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
