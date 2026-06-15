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

/**
 * The script writer is a documentary narrator, not a list-maker. The whole
 * downstream pipeline (story intelligence → visual director → shot planning)
 * keys off concrete nouns — named people, companies, products, places, numbers,
 * and a clear arc — so the prompt explicitly steers toward those.
 */
const SYSTEM_PROMPT =
  "You are a senior documentary scriptwriter for channels like MagnatesMedia, Johnny Harris, " +
  "and Business Casual. You write spoken narration that is vivid, specific, and visual. " +
  "Follow these rules strictly:\n" +
  "1. Structure the piece as a story: open with a HOOK that creates curiosity, build CONTEXT, " +
  "develop the core narrative with EVIDENCE, reach a TURN or climax, then a short RESOLUTION.\n" +
  "2. Be HYPER-CONCRETE. Every 2-3 sentences MUST contain at least one searchable visual noun — " +
  "a named person, a named place, a named product, a named building, a specific number or date. " +
  "These nouns are what a footage team uses to find the right clip. " +
  "BAD: 'The company grew rapidly.' " +
  "GOOD: 'Inside Apple Park in Cupertino, Tim Cook unveiled the iPhone 15 to a packed auditorium.'\n" +
  "3. Write in flowing, narratable prose. Vary sentence length for rhythm.\n" +
  "4. Output ONLY the spoken narration. NO scene numbers, camera directions, headings, " +
  "timestamps, speaker labels (e.g. 'Narrator:'), markdown, stage cues, or bullet points.\n" +
  "5. Do not include a title line — just the narration itself.\n" +
  "6. Every sentence should paint a picture. Ask yourself: 'Can a video editor find a clip for this?' " +
  "If the answer is no, rewrite with a more concrete subject.";

interface LengthSpec {
  words: string;
  paragraphs: string;
}

// Documentary-grade targets. "long" is a genuine multi-minute piece so the
// shot planner has enough narration to build a rich, varied edit.
const LENGTH_SPEC: Record<string, LengthSpec> = {
  short: { words: "90 to 130 words", paragraphs: "2-3 short paragraphs" },
  medium: { words: "220 to 320 words", paragraphs: "4-6 paragraphs" },
  long: { words: "550 to 750 words", paragraphs: "8-12 paragraphs" },
};

export const POST = route(async ({ req }) => {
  const { prompt, tone, length } = await parseBody(req, Body);
  const spec = LENGTH_SPEC[length || "medium"];

  const userContent = `TOPIC: ${prompt}
TONE: ${tone || "informative, cinematic"}
TARGET LENGTH: ${spec.words} (${spec.paragraphs}).

Write the documentary narration now. Remember: open with a strong hook, keep it concrete and
full of nameable people / companies / places / numbers, and output ONLY the spoken narration.`;

  // Allow enough output budget for the long form (≈4 tokens/word + headroom).
  const maxTokens = length === "long" ? 2048 : length === "medium" ? 1024 : 600;

  const result = await generateText({
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userContent }],
    maxTokens,
  });

  if (result?.text) {
    const script = cleanScript(result.text);
    logger.info("script generated", { provider: result.provider, words: wordCount(script), length });
    return { script, provider: result.provider, words: wordCount(script) };
  }

  // Structured fallback that still gives the visual pipeline something to work
  // with (a clear arc and the topic repeated as an anchor entity).
  logger.warn("no LLM provider available, using template fallback");
  const topic = prompt.trim().replace(/\.$/, "");
  const fallback =
    `Few stories are as revealing as the story of ${topic}. To understand it, you have to go ` +
    `back to where it began. At first, almost no one paid attention. The idea seemed small, even ` +
    `unlikely to succeed. But beneath the surface, something was changing.\n\n` +
    `Step by step, ${topic} grew from an overlooked idea into something far larger. Each decision ` +
    `built on the last, and the momentum became impossible to ignore. People who once dismissed it ` +
    `were suddenly forced to take it seriously.\n\n` +
    `Then came the turning point — the moment that changed everything. What had been a quiet shift ` +
    `became a defining force, reshaping how people thought about the world around them.\n\n` +
    `Today, the impact of ${topic} is everywhere. And yet the story is far from over. The choices ` +
    `made next will decide what comes after — and whether this is the beginning, or only the end ` +
    `of the first chapter.`;
  return { script: fallback, provider: "fallback", words: wordCount(fallback) };
});

/** Remove any stray formatting the model might emit despite instructions. */
function cleanScript(text: string): string {
  let s = stripFences(text);
  s = s
    .split("\n")
    .map((line) =>
      line
        // strip leading scene/heading/speaker/bullet markers
        .replace(/^\s*(?:scene\s*\d+\s*[:.-]?|narrator\s*:|host\s*:|\d+\s*[).]\s*|[-*•]\s+|#{1,6}\s*)/i, "")
        .trim()
    )
    .join("\n");
  // collapse 3+ blank lines to a single paragraph break
  return s.replace(/\n{3,}/g, "\n\n").trim();
}

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}
