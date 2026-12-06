import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * GET /api/health
 * Lightweight health check verifying database connectivity and runtime status.
 */
export async function GET() {
  const startedAt = Date.now();
  let databaseStatus: "connected" | "error" = "connected";
  let databaseLatencyMs = 0;

  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseLatencyMs = Date.now() - startedAt;
  } catch {
    databaseStatus = "error";
    databaseLatencyMs = Date.now() - startedAt;
  }

  const healthy = databaseStatus === "connected";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      nodeVersion: process.version,
      database: {
        status: databaseStatus,
        latencyMs: databaseLatencyMs,
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
