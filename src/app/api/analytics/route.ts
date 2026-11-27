import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/api-helpers";

/**
 * GET /api/analytics
 * Aggregates project, render, and credit analytics for the authenticated user.
 */
export const GET = withAuth(async (_req: Request, user: { id: string }) => {
  try {
    const [projects, renders, transactions, dbUser] = await Promise.all([
      prisma.project.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          format: true,
          status: true,
          createdAt: true,
          estimation: true,
          _count: { select: { scenes: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.render.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          status: true,
          progress: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.creditTransaction.findMany({
        where: { userId: user.id },
        select: {
          amount: true,
          type: true,
          reason: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findUnique({
        where: { id: user.id },
        select: { credits: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    const formatCounts: Record<string, number> = {};
    let totalScenes = 0;

    for (const p of projects) {
      statusCounts[p.status] = (statusCounts[p.status] || 0) + 1;
      formatCounts[p.format] = (formatCounts[p.format] || 0) + 1;
      totalScenes += p._count.scenes;
    }

    const completedRenders = renders.filter((r) => r.status === "COMPLETED");
    const failedRenders = renders.filter((r) => r.status === "FAILED");
    const finishedCount = completedRenders.length + failedRenders.length;
    const renderSuccessRate =
      finishedCount > 0 ? Math.round((completedRenders.length / finishedCount) * 100) : 100;

    let avgRenderDurationSec = 0;
    if (completedRenders.length > 0) {
      const totalMs = completedRenders.reduce((acc, r) => {
        const diff = new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime();
        return acc + Math.max(0, diff);
      }, 0);
      avgRenderDurationSec = Math.round(totalMs / completedRenders.length / 1000);
    }

    const creditByReason: Record<string, number> = {};
    let totalCreditsSpent = 0;
    for (const txn of transactions) {
      if (txn.type === "DEBIT") {
        const spent = Math.abs(txn.amount);
        totalCreditsSpent += spent;
        creditByReason[txn.reason] = (creditByReason[txn.reason] || 0) + spent;
      }
    }

    // Build 14-day activity series
    const days = 14;
    const activityMap = new Map<string, { date: string; projects: number; renders: number }>();
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      activityMap.set(key, { date: key, projects: 0, renders: 0 });
    }

    for (const p of projects) {
      const key = new Date(p.createdAt).toISOString().slice(0, 10);
      const entry = activityMap.get(key);
      if (entry) entry.projects += 1;
    }
    for (const r of renders) {
      const key = new Date(r.createdAt).toISOString().slice(0, 10);
      const entry = activityMap.get(key);
      if (entry) entry.renders += 1;
    }

    return NextResponse.json({
      overview: {
        totalProjects: projects.length,
        totalScenes,
        totalRenders: renders.length,
        completedRenders: completedRenders.length,
        failedRenders: failedRenders.length,
        renderSuccessRate,
        avgRenderDurationSec,
        currentCredits: dbUser?.credits ?? 0,
        totalCreditsSpent,
      },
      statusCounts,
      formatCounts,
      creditByReason,
      activitySeries: Array.from(activityMap.values()),
    });
  } catch (error) {
    console.error("Fetch analytics error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
