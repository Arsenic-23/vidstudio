import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/api-helpers";

/**
 * GET /api/credits
 * Returns the authenticated user's current credit balance, transaction ledger,
 * and aggregated usage breakdown by reason.
 */
export const GET = withAuth(async (req: Request, user: { id: string }) => {
  try {
    const { searchParams } = new URL(req.url);
    const limitParam = Number(searchParams.get("limit") || "50");
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 50;
    const typeFilter = searchParams.get("type") || "";

    const where: { userId: string; type?: "DEBIT" | "CREDIT" | "REFUND" } = {
      userId: user.id,
    };
    if (typeFilter === "DEBIT" || typeFilter === "CREDIT" || typeFilter === "REFUND") {
      where.type = typeFilter;
    }

    const [dbUser, transactions, allTransactions] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: { credits: true },
      }),
      prisma.creditTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          amount: true,
          type: true,
          reason: true,
          projectId: true,
          balanceAfter: true,
          createdAt: true,
        },
      }),
      prisma.creditTransaction.findMany({
        where: { userId: user.id },
        select: {
          amount: true,
          type: true,
          reason: true,
        },
      }),
    ]);

    let totalSpent = 0;
    let totalRefunded = 0;
    let totalCredited = 0;
    const byReason: Record<string, { count: number; totalAmount: number }> = {};

    for (const txn of allTransactions) {
      if (txn.type === "DEBIT") {
        totalSpent += Math.abs(txn.amount);
      } else if (txn.type === "REFUND") {
        totalRefunded += Math.abs(txn.amount);
      } else if (txn.type === "CREDIT") {
        totalCredited += Math.abs(txn.amount);
      }

      const bucket = byReason[txn.reason] ?? { count: 0, totalAmount: 0 };
      bucket.count += 1;
      bucket.totalAmount += txn.amount;
      byReason[txn.reason] = bucket;
    }

    return NextResponse.json({
      balance: dbUser?.credits ?? 0,
      summary: {
        totalSpent,
        totalRefunded,
        totalCredited,
        transactionCount: allTransactions.length,
        byReason,
      },
      transactions,
    });
  } catch (error) {
    console.error("Fetch credits error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
