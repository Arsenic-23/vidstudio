"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import {
  BarChart3,
  Clapperboard,
  CheckCircle2,
  Coins,
  Clock,
  Layers,
  Activity,
  TrendingUp,
} from "lucide-react";

interface AnalyticsPayload {
  overview: {
    totalProjects: number;
    totalScenes: number;
    totalRenders: number;
    completedRenders: number;
    failedRenders: number;
    renderSuccessRate: number;
    avgRenderDurationSec: number;
    currentCredits: number;
    totalCreditsSpent: number;
  };
  statusCounts: Record<string, number>;
  formatCounts: Record<string, number>;
  creditByReason: Record<string, number>;
  activitySeries: Array<{
    date: string;
    projects: number;
    renders: number;
  }>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/analytics");
        if (!res.ok) {
          throw new Error("Failed to load analytics");
        }
        const json = (await res.json()) as AnalyticsPayload;
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load analytics");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const maxActivity = useMemo(() => {
    if (!data?.activitySeries?.length) return 1;
    return Math.max(
      1,
      ...data.activitySeries.map((d) => Math.max(d.projects, d.renders))
    );
  }, [data]);

  const totalCreditReasons = useMemo(() => {
    if (!data?.creditByReason) return 1;
    const sum = Object.values(data.creditByReason).reduce((a, b) => a + b, 0);
    return Math.max(1, sum);
  }, [data]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="h-12 w-64 rounded-xl bg-card/30 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-card/30 border border-border/30 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-card/30 border border-border/30 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-6xl mx-auto">
        <Card className="p-8 text-center bg-card/30 border border-border/40 rounded-xl">
          <p className="text-sm font-semibold text-rose-400">{error || "No analytics data"}</p>
        </Card>
      </div>
    );
  }

  const { overview } = data;

  const kpis = [
    {
      label: "Total Projects",
      value: overview.totalProjects,
      sub: `${overview.totalScenes} scenes planned`,
      icon: Clapperboard,
      accent: "text-primary bg-primary/10 border-primary/25",
    },
    {
      label: "Render Success Rate",
      value: `${overview.renderSuccessRate}%`,
      sub: `${overview.completedRenders} completed / ${overview.failedRenders} failed`,
      icon: CheckCircle2,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
    },
    {
      label: "Avg Render Time",
      value: `${overview.avgRenderDurationSec}s`,
      sub: `${overview.totalRenders} total render jobs`,
      icon: Clock,
      accent: "text-cyan-400 bg-cyan-500/10 border-cyan-500/25",
    },
    {
      label: "Credits Spent",
      value: overview.totalCreditsSpent,
      sub: `${overview.currentCredits} credits remaining`,
      icon: Coins,
      accent: "text-amber-400 bg-amber-500/10 border-amber-500/25",
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
          <BarChart3 className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-white leading-none">
            Studio Analytics & Insights
          </h1>
          <p className="text-xs text-muted-foreground mt-1.5">
            Track production velocity, render reliability, and credit utilization
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={kpi.label}
              className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  {kpi.label}
                </span>
                <div className={`p-2 rounded-lg border ${kpi.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-bold text-white tracking-tight">{kpi.value}</p>
                <p className="text-[11px] text-muted-foreground/70 mt-1">{kpi.sub}</p>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="bg-card/30 border border-border/40 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              14-Day Activity Timeline
            </h2>
            <p className="text-xs text-muted-foreground/60 mt-1">
              Daily projects created vs. video renders dispatched
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
              Projects
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
              Renders
            </span>
          </div>
        </div>

        <div className="h-48 flex items-end gap-2 pt-4 border-b border-border/40 pb-2">
          {data.activitySeries.map((day) => {
            const projHeight = Math.round((day.projects / maxActivity) * 100);
            const renHeight = Math.round((day.renders / maxActivity) * 100);
            return (
              <div
                key={day.date}
                className="flex-1 flex flex-col items-center gap-1.5 group h-full justify-end"
                title={`${day.date}: ${day.projects} project(s), ${day.renders} render(s)`}
              >
                <div className="w-full flex items-end justify-center gap-1 h-full">
                  <div
                    className="w-2.5 rounded-t bg-primary/80 group-hover:bg-primary transition-all"
                    style={{ height: `${Math.max(day.projects > 0 ? 12 : 3, projHeight)}%` }}
                  />
                  <div
                    className="w-2.5 rounded-t bg-emerald-400/80 group-hover:bg-emerald-400 transition-all"
                    style={{ height: `${Math.max(day.renders > 0 ? 12 : 3, renHeight)}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono text-muted-foreground/60">
                  {day.date.slice(5)}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white font-mono flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            Projects by Status
          </h3>
          {Object.keys(data.statusCounts).length === 0 ? (
            <p className="text-xs text-muted-foreground/60 py-6 text-center">
              No projects yet
            </p>
          ) : (
            <div className="space-y-2.5">
              {Object.entries(data.statusCounts).map(([status, count]) => {
                const pct = Math.round(
                  (count / Math.max(1, overview.totalProjects)) * 100
                );
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground font-medium">{status}</span>
                      <span className="font-mono text-muted-foreground">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary/40 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white font-mono flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            Format Breakdown
          </h3>
          {Object.keys(data.formatCounts).length === 0 ? (
            <p className="text-xs text-muted-foreground/60 py-6 text-center">
              No format data yet
            </p>
          ) : (
            <div className="space-y-2.5">
              {Object.entries(data.formatCounts).map(([format, count]) => {
                const pct = Math.round(
                  (count / Math.max(1, overview.totalProjects)) * 100
                );
                return (
                  <div key={format} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground font-medium">{format}</span>
                      <span className="font-mono text-muted-foreground">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary/40 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-cyan-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white font-mono flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-400" />
            Credit Spend by Stage
          </h3>
          {Object.keys(data.creditByReason).length === 0 ? (
            <p className="text-xs text-muted-foreground/60 py-6 text-center">
              No credit charges recorded yet
            </p>
          ) : (
            <div className="space-y-2.5">
              {Object.entries(data.creditByReason).map(([reason, amount]) => {
                const pct = Math.round((amount / totalCreditReasons) * 100);
                return (
                  <div key={reason} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground font-mono">{reason}</span>
                      <span className="font-mono text-amber-400">
                        {amount} cr ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary/40 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
