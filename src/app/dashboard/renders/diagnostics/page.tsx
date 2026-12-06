"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { PreflightReport } from "@/lib/render/preflight";
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ArrowRight,
  Cpu,
} from "lucide-react";

interface ProjectOption {
  id: string;
  title: string;
  status: string;
  format: string;
}

export default function RenderDiagnosticsPage() {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [report, setReport] = useState<PreflightReport | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [runningCheck, setRunningCheck] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/projects")
      .then((res) => (res.ok ? res.json() : { projects: [] }))
      .then((data) => {
        if (!cancelled) {
          const list = (data.projects || []) as ProjectOption[];
          setProjects(list);
          if (list.length > 0) setSelectedId(list[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const runPreflight = async (projectId: string) => {
    if (!projectId) return;
    setError("");
    setRunningCheck(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/preflight`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Preflight check failed");
      }
      setReport(data.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to run preflight check");
      setReport(null);
    } finally {
      setRunningCheck(false);
    }
  };

  useEffect(() => {
    if (selectedId) {
      runPreflight(selectedId);
    }
  }, [selectedId]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              Render Preflight & Diagnostics
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Validate script, scene plan, audio sync, and timeline integrity before rendering
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/renders"
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
        >
          <span>Back to Render Queue</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <Card className="bg-card/30 border border-border/40 rounded-xl p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1 space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
            Select Project to Inspect
          </label>
          <select
            disabled={loadingProjects || projects.length === 0}
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full bg-secondary/20 border border-border/50 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
          >
            {projects.length === 0 ? (
              <option value="">No projects found</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.format} • {p.status})
                </option>
              ))
            )}
          </select>
        </div>
        <Button
          size="sm"
          disabled={!selectedId || runningCheck}
          onClick={() => runPreflight(selectedId)}
          className="gap-1.5 sm:mt-5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${runningCheck ? "animate-spin" : ""}`} />
          <span>Re-run Preflight</span>
        </Button>
      </Card>

      {error && (
        <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      {report && (
        <div className="space-y-4">
          <Card className="bg-card/30 border border-border/40 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold text-white">{report.projectTitle}</h2>
              </div>
              <p className="text-xs text-muted-foreground">
                {report.summary.passed} passed • {report.summary.warnings} warning(s) •{" "}
                {report.summary.failures} failure(s)
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[10px] font-mono uppercase text-muted-foreground/60">
                  Readiness Score
                </p>
                <p
                  className={`text-2xl font-extrabold font-mono ${
                    report.readyToRender ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  {report.score}%
                </p>
              </div>
              <Link href={`/project/${report.projectId}/editor`}>
                <Button size="sm" variant="outline" className="text-xs cursor-pointer">
                  Open in Editor
                </Button>
              </Link>
            </div>
          </Card>

          <div className="space-y-2.5">
            {report.checks.map((check) => {
              const Icon =
                check.severity === "pass"
                  ? CheckCircle2
                  : check.severity === "warn"
                  ? AlertTriangle
                  : XCircle;
              const badgeColor =
                check.severity === "pass"
                  ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/25"
                  : check.severity === "warn"
                  ? "text-amber-400 bg-amber-500/10 border-amber-500/25"
                  : "text-rose-400 bg-rose-500/10 border-rose-500/25";

              return (
                <Card
                  key={check.id}
                  className="bg-card/30 border border-border/40 rounded-xl p-4 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg border shrink-0 ${badgeColor}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold text-white">{check.title}</h3>
                        <span className="px-1.5 py-0.5 rounded bg-secondary/40 text-[9px] font-mono text-muted-foreground uppercase">
                          {check.category}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground/80 mt-1">{check.detail}</p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase border shrink-0 ${badgeColor}`}
                  >
                    {check.severity}
                  </span>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
