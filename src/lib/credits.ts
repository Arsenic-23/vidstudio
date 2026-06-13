

import prisma from "./prisma";
import { paymentRequired, ApiError } from "./http";
import { createLogger } from "./logger";

const logger = createLogger("credits");

export type ChargeReason =
  | "project.create"
  | "script.generate"
  | "narration"
  | "footage"
  | "render";


const BASE_COST: Record<ChargeReason, number> = {
  "project.create": 5,
  "script.generate": 2,
  narration: 8,
  footage: 6,
  render: 10,
};

export interface EstimateInput {
  format?: string;
  wordCount?: number;
  hasVoice?: boolean;
  hasTheme?: boolean;
}


export function estimateProjectCredits(input: EstimateInput): number {
  let total =
    BASE_COST["project.create"] +
    BASE_COST["script.generate"] +
    BASE_COST.narration +
    BASE_COST.footage +
    BASE_COST.render;

  if (input.format === "AVATAR") total += 15;
  if (input.format === "VEO") total += 30;
  if (input.hasVoice) total += 3;
  if (input.hasTheme) total += 2;
  if (input.wordCount) total += Math.ceil(input.wordCount / 50);
  return total;
}

export function costFor(reason: ChargeReason, multiplier = 1): number {
  return Math.max(0, Math.round(BASE_COST[reason] * multiplier));
}

export interface ChargeOptions {
  userId: string;
  amount: number;
  reason: ChargeReason | string;
  projectId?: string;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
}


export async function chargeCredits(opts: ChargeOptions): Promise<{ balance: number; charged: boolean }> {
  const { userId, amount, reason, projectId, idempotencyKey, metadata } = opts;
  if (amount <= 0) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { credits: true } });
    return { balance: user?.credits ?? 0, charged: false };
  }

  return prisma.$transaction(async (tx) => {
    if (idempotencyKey) {
      const existing = await tx.creditTransaction.findUnique({ where: { idempotencyKey } });
      if (existing) {
        const u = await tx.user.findUnique({ where: { id: userId }, select: { credits: true } });
        return { balance: u?.credits ?? existing.balanceAfter, charged: false };
      }
    }

    const user = await tx.user.findUnique({ where: { id: userId }, select: { credits: true } });
    if (!user) throw new ApiError(404, "User not found", "not_found");
    if (user.credits < amount) {
      throw paymentRequired(`This action costs ${amount} credits but you have ${user.credits}.`);
    }

    const balanceAfter = user.credits - amount;
    await tx.user.update({ where: { id: userId }, data: { credits: balanceAfter } });
    await tx.creditTransaction.create({
      data: {
        userId,
        amount: -amount,
        type: "DEBIT",
        reason,
        projectId,
        balanceAfter,
        idempotencyKey,
        metadata: metadata as object,
      },
    });
    logger.info("charged credits", { userId, amount, reason, balanceAfter });
    return { balance: balanceAfter, charged: true };
  });
}


export async function refundCredits(opts: ChargeOptions): Promise<void> {
  const { userId, amount, reason, projectId, metadata } = opts;
  if (amount <= 0) return;
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { credits: true } });
      if (!user) return;
      const balanceAfter = user.credits + amount;
      await tx.user.update({ where: { id: userId }, data: { credits: balanceAfter } });
      await tx.creditTransaction.create({
        data: {
          userId,
          amount,
          type: "REFUND",
          reason: `refund:${reason}`,
          projectId,
          balanceAfter,
          metadata: metadata as object,
        },
      });
    });
    logger.info("refunded credits", { userId, amount, reason });
  } catch (err) {
    logger.error("refund failed", { userId, amount, reason, error: (err as Error).message });
  }
}

export async function getBalance(userId: string): Promise<number> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { credits: true } });
  return u?.credits ?? 0;
}
