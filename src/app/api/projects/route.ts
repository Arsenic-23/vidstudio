import { z } from "zod";
import prisma from "@/lib/prisma";
import { route, parseBody, paymentRequired } from "@/lib/http";
import { estimateProjectCredits, chargeCredits, costFor, getBalance } from "@/lib/credits";
import { countWords } from "@/lib/text/tokenize";
import type { Prisma } from "@prisma/client";

const CreateSchema = z.object({
  title: z.string().min(1).max(200),
  format: z.enum(["TRADITIONAL", "AVATAR", "VEO"]).optional(),
  themeId: z.string().optional().nullable(),
  script: z.string().max(20_000).optional().nullable(),
  voiceId: z.string().optional().nullable(),
  background: z.unknown().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const GET = route(async ({ user }) => {
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      theme: { select: { name: true } },
      voice: { select: { name: true } },
      _count: { select: { scenes: true } },
    },
  });
  return { projects };
});

export const POST = route(async ({ req, user }) => {
  const body = await parseBody(req, CreateSchema);

  
  let finalThemeId: string | null = null;
  if (body.themeId) {
    const theme = await prisma.theme.findFirst({ where: { OR: [{ id: body.themeId }, { slug: body.themeId }] } });
    finalThemeId = theme?.id ?? null;
  }
  let finalVoiceId: string | null = null;
  if (body.voiceId) {
    const voice = await prisma.voice.findFirst({
      where: { OR: [{ id: body.voiceId }, { providerId: body.voiceId }, { name: body.voiceId }] },
    });
    finalVoiceId = voice?.id ?? null;
  }

  
  const estimate = estimateProjectCredits({
    format: body.format,
    wordCount: body.script ? countWords(body.script) : 0,
    hasVoice: Boolean(finalVoiceId),
    hasTheme: Boolean(finalThemeId),
  });
  const balance = await getBalance(user.id);
  if (balance < estimate) {
    throw paymentRequired(`This project needs ~${estimate} credits but you have ${balance}.`);
  }

  const project = await prisma.project.create({
    data: {
      userId: user.id,
      title: body.title,
      format: body.format || "TRADITIONAL",
      themeId: finalThemeId,
      script: body.script ?? undefined,
      voiceId: finalVoiceId,
      background: body.background as Prisma.InputJsonValue,
      metadata: (body.metadata as Prisma.InputJsonValue) ?? undefined,
    },
  });

  
  await chargeCredits({
    userId: user.id,
    amount: costFor("project.create"),
    reason: "project.create",
    projectId: project.id,
    idempotencyKey: `create:${project.id}`,
  });

  return { project, estimate };
});
