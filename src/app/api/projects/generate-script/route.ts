import { z } from "zod";
import { route, parseBody } from "@/lib/http";
import { generateText, stripFences } from "@/lib/ai/llm";
import { createLogger } from "@/lib/logger";

const logger = createLogger("script");

const Body = z.object({
  prompt: z.string().min(3).max(2000),
  tone: z.string().max(40).optional(),
  length: z.enum(["short", "medium", "long"]).optional(),
});

const SYSTEM_PROMPT =
  "You are a professional video script writer. Generate an engaging, clear, narrative " +
  "script based on the user's topic and specifications. Keep the text clean. You must NOT " +
  "add scene numbers, camera directions, video editing cues, timestamps, speaker tags " +
  "(like 'Narrator:'), or audio cues. Return ONLY the spoken narration text itself.";

const TARGET_LENGTH: Record<string, string> = {
  short: "around 50-60 words",
  medium: "around 100-120 words",
  long: "around 200-250 words",
};

export const POST = route(async ({ req }) => {
  const { prompt, tone, length } = await parseBody(req, Body);
  const targetLength = TARGET_LENGTH[length || "medium"];

  const userContent = `Topic/Prompt: ${prompt}
Tone: ${tone || "informative"}
Approximate Length: ${targetLength}

Provide only the spoken narration text.`;

  const result = await generateText({
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userContent }],
    maxTokens: 1024,
  });

  if (result?.text) {
    logger.info("script generated", { provider: result.provider });
    return { script: stripFences(result.text), provider: result.provider };
  }

  
  logger.warn("no LLM provider available, using template fallback");
  const fallback =
    `Welcome to this presentation on "${prompt}". Let's explore the topic and its key aspects. ` +
    `First, we'll look at the core principles that define it. Next, we'll see how these elements ` +
    `connect into a larger picture. Finally, we'll consider what this means going forward. ` +
    `Thanks for watching, and let's get started.`;
  return { script: fallback, provider: "fallback" };
});
