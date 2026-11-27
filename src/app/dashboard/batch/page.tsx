"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { estimateScriptPacing } from "@/lib/video/specs";
import { estimateProjectCredits } from "@/lib/credits";
import {
  Layers,
  Plus,
  Trash2,
  Rocket,
  Loader2,
  CheckCircle2,
  FileSpreadsheet,
  Coins,
  Clock,
  ExternalLink,
} from "lucide-react";

interface BatchRow {
  id: string;
  title: string;
  script: string;
  format: "TRADITIONAL" | "AVATAR" | "VEO";
  aspectRatio: "16:9" | "9:16" | "1:1";
  tone: string;
}

interface CreatedResult {
  id: string;
  title: string;
  format: string;
  status: string;
}

function createEmptyRow(index: number): BatchRow {
  return {
    id: `row-${Date.now()}-${index}`,
    title: "",
    script: "",
    format: "TRADITIONAL",
    aspectRatio: "16:9",
    tone: "Professional",
  };
}

export default function BatchStudioPage() {
  const [rows, setRows] = useState<BatchRow[]>([
    {
      id: "row-initial-1",
      title: "Q4 Product Release Highlights",
      script:
        "This quarter we shipped faster timeline snapping, one-click subtitle exports, and a unified asset library for creators.",
      format: "TRADITIONAL",
      aspectRatio: "16:9",
      tone: "Energetic",
    },
    createEmptyRow(2),
  ]);

  const [bulkInput, setBulkInput] = useState("");
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedResult[]>([]);

  const updateRow = (id: string, patch: Partial<BatchRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    if (rows.length >= 10) return;
    setRows((prev) => [...prev, createEmptyRow(prev.length + 1)]);
  };

  const removeRow = (id: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleParseBulk = () => {
    const lines = bulkInput
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 10);

    if (lines.length === 0) return;
    const parsed: BatchRow[] = lines.map((line, idx) => {
      const [rawTitle, ...rest] = line.split("|");
      const title = (rawTitle || `Batch Video ${idx + 1}`).trim();
      const script =
        rest.join("|").trim() ||
        `Create an engaging short video covering ${title} with clear takeaways.`;
      return {
        id: `bulk-${Date.now()}-${idx}`,
        title,
        script,
        format: "TRADITIONAL",
        aspectRatio: "16:9",
        tone: "Professional",
      };
    });

    setRows(parsed);
    setBulkInput("");
    setShowBulkImport(false);
  };

  const totals = useMemo(() => {
    let totalCredits = 0;
    let totalSec = 0;
    for (const row of rows) {
      const pacing = estimateScriptPacing(row.script);
      totalSec += pacing.estimatedDurationSec;
      totalCredits += estimateProjectCredits({
        format: row.format,
        wordCount: pacing.wordCount,
      });
    }
    return { totalCredits, totalSec };
  }, [rows]);

  const handleSubmitBatch = async () => {
    setError("");
    setCreated([]);
    const validRows = rows.filter((r) => r.title.trim() && r.script.trim().length >= 10);
    if (validRows.length === 0) {
      setError("Please provide at least one row with a title and a script (min 10 chars).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/projects/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: validRows.map(({ title, script, format, aspectRatio, tone }) => ({
            title,
            script,
            format,
            aspectRatio,
            tone,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Batch creation failed");
      }
      setCreated(data.projects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit batch");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              Batch Video Studio
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Queue up to 10 video projects simultaneously with pacing & credit estimates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowBulkImport((v) => !v)}
            className="gap-1.5 text-xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Bulk Paste</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={rows.length >= 10}
            onClick={addRow}
            className="gap-1.5 text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row ({rows.length}/10)</span>
          </Button>
        </div>
      </div>

      {showBulkImport && (
        <Card className="bg-card/40 border border-primary/30 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
              Paste Lines (Format: Title | Script)
            </h2>
            <span className="text-[11px] text-muted-foreground">Max 10 lines</span>
          </div>
          <textarea
            rows={4}
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            placeholder={"AI Productivity Tips | Three ways to automate your daily standups...\nLaunch Teaser | Meet the fastest video studio built for teams."}
            className="w-full bg-secondary/20 border border-border/50 rounded-lg p-3 text-xs text-white outline-none focus:border-primary/50"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBulkImport(false)}
              className="text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleParseBulk} className="text-xs cursor-pointer">
              Import Rows
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      {created.length > 0 && (
        <Card className="bg-emerald-500/5 border border-emerald-500/25 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-400 text-sm font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>Created {created.length} project(s) in batch!</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {created.map((p) => (
              <Link
                key={p.id}
                href={`/project/${p.id}/plan`}
                className="flex items-center justify-between p-3 rounded-lg bg-background/50 border border-border/40 hover:border-primary/40 transition-colors text-xs"
              >
                <span className="font-semibold text-white truncate">{p.title}</span>
                <span className="inline-flex items-center gap-1 text-primary font-mono shrink-0">
                  Open Plan
                  <ExternalLink className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
        </Card>
      )}

      <div className="space-y-4">
        {rows.map((row, idx) => {
          const pacing = estimateScriptPacing(row.script);
          const estCost = estimateProjectCredits({
            format: row.format,
            wordCount: pacing.wordCount,
          });

          return (
            <Card
              key={row.id}
              className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-primary/15 border border-primary/30 text-primary text-xs font-mono font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground">
                    ~{pacing.formattedDuration} ({pacing.wordCount} words) • Est. {estCost} credits
                  </span>
                </div>
                <button
                  type="button"
                  disabled={rows.length <= 1}
                  onClick={() => removeRow(row.id)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                  title="Remove row"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                    Project Title
                  </label>
                  <input
                    type="text"
                    value={row.title}
                    onChange={(e) => updateRow(row.id, { title: e.target.value })}
                    placeholder="e.g. Product Launch Walkthrough"
                    className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                    Engine Format
                  </label>
                  <select
                    value={row.format}
                    onChange={(e) =>
                      updateRow(row.id, { format: e.target.value as BatchRow["format"] })
                    }
                    className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                  >
                    <option value="TRADITIONAL">Traditional B-Roll</option>
                    <option value="AVATAR">AI Avatar</option>
                    <option value="VEO">Veo Generative</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                    Aspect Ratio
                  </label>
                  <select
                    value={row.aspectRatio}
                    onChange={(e) =>
                      updateRow(row.id, {
                        aspectRatio: e.target.value as BatchRow["aspectRatio"],
                      })
                    }
                    className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                  >
                    <option value="16:9">16:9 Landscape</option>
                    <option value="9:16">9:16 Vertical</option>
                    <option value="1:1">1:1 Square</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Script / Narration Text
                </label>
                <textarea
                  rows={2}
                  value={row.script}
                  onChange={(e) => updateRow(row.id, { script: e.target.value })}
                  placeholder="Enter narration script (minimum 10 characters)..."
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                />
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="bg-card/40 border border-border/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Clock className="w-4 h-4 text-cyan-400" />
            Total Est. Runtime: <strong className="text-white">{totals.totalSec}s</strong>
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Coins className="w-4 h-4 text-amber-400" />
            Full Pipeline Est.: <strong className="text-amber-300">{totals.totalCredits} credits</strong>
          </span>
        </div>

        <Button
          size="sm"
          disabled={submitting}
          onClick={handleSubmitBatch}
          className="gap-2 px-5 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Rocket className="w-4 h-4" />
          )}
          <span>Create {rows.length} Draft Project(s)</span>
        </Button>
      </Card>
    </div>
  );
}
