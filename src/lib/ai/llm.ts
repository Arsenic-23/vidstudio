

import { withTimeout, retry, HttpError } from "@/lib/async";
import { createLogger } from "@/lib/logger";
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";

const logger = createLogger("llm");

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmRequest {
  system?: string;
  messages: LlmMessage[];
  maxTokens?: number;
  
  json?: boolean;
  timeoutMs?: number;
}

export type LlmProvider = "ollama" | "anthropic" | "gemini" | "bedrock";

export interface LlmResponse {
  text: string;
  provider: LlmProvider;
}

const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";
const BEDROCK_MODEL_ID = process.env.BEDROCK_MODEL_ID || "us.anthropic.claude-sonnet-4-6";

async function callOllama(req: LlmRequest): Promise<string | null> {
  const ollamaUrl = process.env.OLLAMA_URL;
  if (!ollamaUrl) return null; // not configured — not "in use", stay quiet
  const model = process.env.OLLAMA_MODEL || "llama3";

  const messages = req.system ? [{ role: "system", content: req.system }, ...req.messages] : req.messages;
  const startedAt = Date.now();

  try {
    const data = await withTimeout(
      async (signal) => {
        const res = await fetch(`${ollamaUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model, messages, stream: false, ...(req.json ? { format: "json" } : {}) }),
          signal,
        });
        if (!res.ok) {
          const body = await res.text().catch(() => "");
          throw new HttpError(res.status, "ollama", body.slice(0, 200));
        }
        return res.json();
      },
      req.timeoutMs ?? 45_000,
      "ollama"
    );
    const text = (data?.message?.content || "").trim();
    if (!text) {
      // Configured and reached, but produced nothing usable — surface it loudly.
      logger.error("ollama returned an empty response", { model, ms: Date.now() - startedAt, json: !!req.json });
      return null;
    }
    return text;
  } catch (err) {
    // Ollama is configured (in use) and the call failed — this must NEVER be
    // swallowed. Log at error level with enough detail to diagnose (connection
    // refused, timeout, model missing, etc.).
    const e = err as Error;
    const reason = e.name === "TimeoutError" ? "timeout" : e.message;
    logger.error("ollama call failed", { url: ollamaUrl, model, reason, ms: Date.now() - startedAt });
    return null;
  }
}

async function callBedrock(req: LlmRequest): Promise<string | null> {
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!region || !accessKeyId || !secretAccessKey) return null;

  return retry(
    async () => {
      const client = new BedrockRuntimeClient({
        region,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });

      const payload = {
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: req.maxTokens ?? 2048,
        messages: req.messages,
        ...(req.system ? { system: req.system } : {}),
      };

      const command = new InvokeModelCommand({
        modelId: BEDROCK_MODEL_ID,
        contentType: "application/json",
        accept: "application/json",
        body: JSON.stringify(payload),
      });

      const response = await withTimeout(
        async () => client.send(command),
        req.timeoutMs ?? 60_000,
        "bedrock"
      );

      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      const text = responseBody?.content?.[0]?.text?.trim();
      return text || null;
    },
    { attempts: 2, label: "bedrock" }
  ).catch((err) => {
    logger.error("bedrock call failed", { error: (err as Error).message });
    return null;
  });
}

async function callAnthropic(req: LlmRequest): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  
  
  const baseUrl = (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, "");

  return retry(
    async () => {
      const data = await withTimeout(
        async (signal) => {
          const res = await fetch(`${baseUrl}/v1/messages`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-api-key": apiKey,
              "anthropic-version": "2023-06-01",
            },
            body: JSON.stringify({
              model: ANTHROPIC_MODEL,
              max_tokens: req.maxTokens ?? 2048,
              ...(req.system ? { system: req.system } : {}),
              messages: req.messages,
            }),
            signal,
          });
          if (!res.ok) {
            const body = await res.text().catch(() => "");
            throw new HttpError(res.status, "anthropic", body);
          }
          return res.json();
        },
        req.timeoutMs ?? 60_000,
        "anthropic"
      );
      const text = data?.content?.[0]?.text?.trim();
      return text || null;
    },
    { attempts: 2, label: "anthropic" }
  ).catch((err) => {
    logger.error("anthropic call failed", { error: (err as Error).message });
    return null;
  });
}


/**
 * Google Gemini provider. Strong, low-cost structured-JSON reasoning — a good
 * fit for the story-analysis / visual-direction / validation prompts when no
 * local model (or a weak one) is available. Accepts either GOOGLE_AI_API_KEY or
 * GEMINI_API_KEY.
 */
async function callGemini(req: LlmRequest): Promise<string | null> {
  const apiKey = process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  // Gemini has no separate system role — prepend it to the first user turn.
  const contents = req.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  if (req.system && contents.length > 0) {
    contents[0] = { ...contents[0], parts: [{ text: `${req.system}\n\n${contents[0].parts[0].text}` }] };
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  return retry(
    async () => {
      const data = await withTimeout(
        async (signal) => {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents,
              generationConfig: {
                maxOutputTokens: req.maxTokens ?? 2048,
                temperature: 0.4,
                ...(req.json ? { responseMimeType: "application/json" } : {}),
              },
            }),
            signal,
          });
          if (!res.ok) {
            const body = await res.text().catch(() => "");
            throw new HttpError(res.status, "gemini", body);
          }
          return res.json();
        },
        req.timeoutMs ?? 60_000,
        "gemini"
      );
      const parts = data?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts) ? parts.map((p: { text?: string }) => p?.text || "").join("").trim() : "";
      return text || null;
    },
    { attempts: 2, label: "gemini" }
  ).catch((err) => {
    logger.error("gemini call failed", { error: (err as Error).message });
    return null;
  });
}


export async function generateText(req: LlmRequest): Promise<LlmResponse | null> {
  // Which providers are configured ("in use") this call.
  const configured = {
    ollama: !!process.env.OLLAMA_URL,
    bedrock: !!(process.env.AWS_REGION && process.env.AWS_ACCESS_KEY_ID),
    anthropic: !!process.env.ANTHROPIC_API_KEY,
    gemini: !!(process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY),
  };

  // Highest quality cloud model first.
  const bedrock = await callBedrock(req);
  if (bedrock) return { text: bedrock, provider: "bedrock" };

  // Fallback to local model.
  const ollama = await callOllama(req);
  if (ollama) return { text: ollama, provider: "ollama" };

  const anthropic = await callAnthropic(req);
  if (anthropic) return { text: anthropic, provider: "anthropic" };

  const gemini = await callGemini(req);
  if (gemini) return { text: gemini, provider: "gemini" };

  // Never fail silently. If at least one provider was configured, this is a real
  // failure (it ran and produced nothing). If none were configured, it's a
  // misconfiguration. Either way, callers must see it in the logs before they
  // fall back to heuristics.
  const anyConfigured = configured.ollama || configured.anthropic || configured.gemini;
  if (anyConfigured) {
    logger.error("all configured LLM providers failed — falling back to heuristics", { configured });
  } else {
    logger.error("no LLM provider configured (set OLLAMA_URL, ANTHROPIC_API_KEY, or GOOGLE_AI_API_KEY)", { configured });
  }
  return null;
}


export function stripFences(text: string): string {
  return text.replace(/```[a-z]*\n?/gi, "").replace(/```/g, "").trim();
}


export function extractJson<T = unknown>(text: string): T | null {
  const cleaned = stripFences(text);

  // Try, in order: the largest array, the largest object, the whole string.
  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  const objMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidates = [arrayMatch?.[0], objMatch?.[0], cleaned].filter(Boolean) as string[];

  for (const raw of candidates) {
    const parsed = tryParse<T>(raw);
    if (parsed !== null) return parsed;
  }
  return null;
}

/** Parse with a couple of forgiving repairs common in small-model output. */
function tryParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    // Repair: strip trailing commas before } or ], collapse smart quotes.
    const repaired = raw
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'");
    try {
      return JSON.parse(repaired) as T;
    } catch {
      return null;
    }
  }
}
