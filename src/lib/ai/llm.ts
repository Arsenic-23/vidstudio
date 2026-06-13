

import { withTimeout, retry, HttpError } from "@/lib/async";
import { createLogger } from "@/lib/logger";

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

export type LlmProvider = "ollama" | "anthropic";

export interface LlmResponse {
  text: string;
  provider: LlmProvider;
}

const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";

async function callOllama(req: LlmRequest): Promise<string | null> {
  const ollamaUrl = process.env.OLLAMA_URL;
  if (!ollamaUrl) return null; 
  const model = process.env.OLLAMA_MODEL || "llama3";

  const messages = req.system ? [{ role: "system", content: req.system }, ...req.messages] : req.messages;

  try {
    const data = await withTimeout(
      async (signal) => {
        const res = await fetch(`${ollamaUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model, messages, stream: false, ...(req.json ? { format: "json" } : {}) }),
          signal,
        });
        if (!res.ok) throw new HttpError(res.status, "ollama");
        return res.json();
      },
      req.timeoutMs ?? 45_000,
      "ollama"
    );
    const text = (data?.message?.content || "").trim();
    return text || null;
  } catch (err) {
    logger.warn("ollama call failed", { error: (err as Error).message });
    return null;
  }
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


export async function generateText(req: LlmRequest): Promise<LlmResponse | null> {
  const ollama = await callOllama(req);
  if (ollama) return { text: ollama, provider: "ollama" };

  const anthropic = await callAnthropic(req);
  if (anthropic) return { text: anthropic, provider: "anthropic" };

  return null;
}


export function stripFences(text: string): string {
  return text.replace(/```[a-z]*\n?/gi, "").replace(/```/g, "").trim();
}


export function extractJson<T = unknown>(text: string): T | null {
  const cleaned = stripFences(text);
  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  const objMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidate = arrayMatch?.[0] || objMatch?.[0] || cleaned;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    return null;
  }
}
