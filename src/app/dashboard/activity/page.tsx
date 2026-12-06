"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { ActivityEvent } from "@/app/api/activity/route";
import {
  History,
  Clapperboard,
  Cpu,
  Coins,
  Bell,
  Search,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";

type KindFilter = "all" | "project" | "render" | "credit" | "notification";

const FILTERS: Array<{ id: KindFilter; label: string }> = [
  { id: "all", label: "All Events" },
  { id: "project", label: "Projects" },
  { id: "render", label: "Renders" },
  { id: "credit", label: "Credits" },
  { id: "notification", label: "Notifications" },
];

export default function ActivityFeedPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [kind, setKind] = useState<KindFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchEvents = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/activity?limit=80");
      if (!res.ok) {
        throw new Error("Failed to load workspace activity");
      }
      const data = await res.json();
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load activity");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const visibleEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (kind !== "all" && ev.kind !== kind) return false;
      if (q) {
        const hay = `${ev.title} ${ev.description} ${ev.status || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, kind, search]);

  const countsByKind = useMemo(() => {
    const counts: Record<KindFilter, number> = {
      all: events.length,
      project: 0,
      render: 0,
      credit: 0,
      notification: 0,
    };
    for (const ev of events) {
      counts[ev.kind] += 1;
    }
    return counts;
  }, [events]);

  const getKindIcon = (k: ActivityEvent["kind"]) => {
    switch (k) {
      case "project":
        return { Icon: Clapperboard, cls: "text-primary bg-primary/10 border-primary/25" };
      case "render":
        return { Icon: Cpu, cls: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25" };
      case "credit":
        return { Icon: Coins, cls: "text-amber-400 bg-amber-500/10 border-amber-500/25" };
      case "notification":
        return { Icon: Bell, cls: "text-cyan-400 bg-cyan-500/10 border-cyan-500/25" };
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              Workspace Activity Feed
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Unified audit log across projects, render jobs, credit charges, and alerts
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={fetchEvents}
          className="gap-1.5 text-xs cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border/40 pb-4">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setKind(f.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                kind === f.id
                  ? "bg-primary/15 border-primary/40 text-white"
                  : "bg-secondary/15 border-border/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{f.label}</span>
              <span className="px-1.5 py-0.5 rounded bg-background/60 text-[10px] font-mono">
                {countsByKind[f.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-secondary/20 border border-border/50 focus-within:border-primary/50 rounded-lg px-3 py-2 w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter activity..."
            className="bg-transparent border-none outline-none text-xs w-full text-foreground placeholder:text-muted-foreground/50"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-xl bg-card/30 border border-border/30 animate-pulse"
            />
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <Card className="p-12 text-center bg-card/20 border border-dashed border-border/40 rounded-xl">
          <p className="text-sm text-muted-foreground">
            No workspace activity matches your filters.
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {visibleEvents.map((ev) => {
            const { Icon, cls } = getKindIcon(ev.kind);
            return (
              <Card
                key={ev.id}
                className="bg-card/30 border border-border/40 hover:border-border/80 rounded-xl p-4 flex items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`p-2 rounded-lg border shrink-0 ${cls}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{ev.title}</p>
                    <p className="text-[11px] text-muted-foreground/80 truncate mt-0.5">
                      {ev.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground/60">
                    {new Date(ev.timestamp).toLocaleString()}
                  </span>
                  {ev.href && (
                    <Link
                      href={ev.href}
                      className="p-1.5 rounded-lg border border-border/40 text-muted-foreground hover:text-white hover:border-primary/40 transition-colors"
                      title="Open item"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
