import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/api-helpers";

export interface ActivityEvent {
  id: string;
  kind: "project" | "render" | "credit" | "notification";
  title: string;
  description: string;
  status?: string;
  href?: string;
  timestamp: string;
}

/**
 * GET /api/activity
 * Combines recent projects, renders, credit transactions, and notifications
 * into a unified chronological workspace activity feed.
 */
export const GET = withAuth(async (req: Request, user: { id: string }) => {
  try {
    const { searchParams } = new URL(req.url);
    const kindFilter = searchParams.get("kind") || "all";
    const limitParam = Number(searchParams.get("limit") || "50");
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 5), 100) : 50;

    const [projects, renders, transactions, notifications] = await Promise.all([
      prisma.project.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
        take: 25,
        select: {
          id: true,
          title: true,
          format: true,
          status: true,
          updatedAt: true,
        },
      }),
      prisma.render.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
        take: 25,
        select: {
          id: true,
          projectId: true,
          status: true,
          progress: true,
          updatedAt: true,
          project: { select: { title: true } },
        },
      }),
      prisma.creditTransaction.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          amount: true,
          type: true,
          reason: true,
          balanceAfter: true,
          createdAt: true,
        },
      }),
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          title: true,
          message: true,
          type: true,
          createdAt: true,
        },
      }),
    ]);

    const events: ActivityEvent[] = [];

    for (const p of projects) {
      events.push({
        id: `proj-${p.id}`,
        kind: "project",
        title: `Project: ${p.title}`,
        description: `${p.format} pipeline • Status ${p.status}`,
        status: p.status,
        href: `/project/${p.id}/editor`,
        timestamp: p.updatedAt.toISOString(),
      });
    }

    for (const r of renders) {
      events.push({
        id: `ren-${r.id}`,
        kind: "render",
        title: `Render ${r.status.toLowerCase()}: ${r.project?.title || r.projectId}`,
        description: `Progress ${r.progress}%`,
        status: r.status,
        href: `/videos/${r.projectId}/render`,
        timestamp: r.updatedAt.toISOString(),
      });
    }

    for (const t of transactions) {
      const signed = t.amount > 0 ? `+${t.amount}` : `${t.amount}`;
      events.push({
        id: `cred-${t.id}`,
        kind: "credit",
        title: `Credits ${signed} (${t.reason})`,
        description: `Type ${t.type} • Balance after: ${t.balanceAfter}`,
        status: t.type,
        href: "/dashboard/settings",
        timestamp: t.createdAt.toISOString(),
      });
    }

    for (const n of notifications) {
      events.push({
        id: `notif-${n.id}`,
        kind: "notification",
        title: n.title,
        description: n.message,
        status: n.type,
        timestamp: n.createdAt.toISOString(),
      });
    }

    const filtered =
      kindFilter === "all"
        ? events
        : events.filter((e) => e.kind === kindFilter);

    filtered.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return NextResponse.json({
      events: filtered.slice(0, limit),
      total: filtered.length,
    });
  } catch (error) {
    console.error("Fetch activity feed error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
