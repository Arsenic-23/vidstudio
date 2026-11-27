"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { estimateScriptPacing } from "@/lib/video/specs";
import {
  FileText,
  Sparkles,
  Rocket,
  Loader2,
  Clock,
  SplitSquareVertical,
  Wand2,
} from "lucide-react";

const HOOK_STARTERS: Record<string, string[]> = {
  "Problem / Agitation": [
    "Most teams waste hours every week on manual video edits that could be automated in seconds.",
    "If your content pipeline still relies on copy-pasting clips, you are leaving growth on the table.",
  ],
  "Curiosity Gap": [
    "Almost everyone gets this one detail wrong about short-form retention.",
    "What happens when you replace a five-person editing workflow with a single structured prompt?",
  ],
  "Bold Stat": [
    "Videos with word-synchronized captions retain up to forty percent more viewers past the first ten seconds.",
    "Teams shipping three clips a week grow twice as fast as teams shipping one polished video a month.",
  ],
};

export default function ScriptLabPage() {
  const router = useRouter();
  const [title, setTitle] = useState("Untitled Script Lab Project");
  const [format, setFormat] = useState<"TRADITIONAL" | "AVATAR" | "VEO">("TRADITIONAL");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [script, setScript] = useState(
    "Most teams waste hours every week on manual video edits that could be automated in seconds. With Vidstudio, you start from a clean script, split it into visual scenes, synthesize lifelike narration, and render broadcast-ready MP4s in minutes."
  );
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const pacing = useMemo(() => estimateScriptPacing(script, 145), [script]);

  const segmentedScenes = useMemo(() => {
    const sentences = script
      .split(/(?<=[.!?…])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    return sentences.map((sentence, idx) => {
      const words = sentence.split(/\s+/).filter(Boolean).length;
      const durationSec = Math.max(2, Math.round((words / 145) * 60));
      let suggestedVisual = "VIDEO";
      if (/\d+%|\$\d+|\d+x/i.test(sentence)) suggestedVisual = "STAT_CARD";
      else if (/"[^"]+"/.test(sentence)) suggestedVisual = "QUOTE";

      return {
        index: idx + 1,
        text: sentence,
        words,
        durationSec,
        suggestedVisual,
      };
    });
  }, [script]);

  const insertHook = (hook: string) => {
    setScript((prev) => `${hook} ${prev.trim()}`.trim());
  };

  const handleCreateProject = async () => {
    setError("");
    if (!title.trim() || script.trim().length < 10) {
      setError("Please enter a title and at least 10 characters of script.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/projects/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            {
              title: title.trim(),
              script: script.trim(),
              format,
              aspectRatio,
              tone: "Clear & Engaging",
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.projects?.[0]) {
        throw new Error(data.error || "Failed to create project");
      }
      router.push(`/project/${data.projects[0].id}/plan`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              Script & Storyboard Lab
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Draft narration scripts, test hooks, preview scene segmentation, and launch straight into planning
            </p>
          </div>
        </div>

        <Button
          size="sm"
          disabled={creating}
          onClick={handleCreateProject}
          className="gap-2 cursor-pointer"
        >
          {creating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Rocket className="w-4 h-4" />
          )}
          <span>Launch Project</span>
        </Button>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1 space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Project Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Format
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as typeof format)}
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none"
                >
                  <option value="TRADITIONAL">Traditional</option>
                  <option value="AVATAR">AI Avatar</option>
                  <option value="VEO">Veo Generative</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Aspect Ratio
                </label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Narration Script
                </label>
                <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1.5">
                  <Clock className="w-3 h-3 text-cyan-400" />
                  {pacing.wordCount} words • ~{pacing.formattedDuration}
                </span>
              </div>
              <textarea
                rows={8}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="w-full bg-secondary/15 border border-border/40 rounded-xl p-3.5 text-xs text-white leading-relaxed outline-none focus:border-primary/50"
              />
            </div>
          </Card>

          <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-primary" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
                One-Click Hook Starters
              </h2>
            </div>
            <div className="space-y-3">
              {Object.entries(HOOK_STARTERS).map(([group, hooks]) => (
                <div key={group} className="space-y-1.5">
                  <p className="text-[10px] font-mono uppercase text-muted-foreground/60">
                    {group}
                  </p>
                  <div className="space-y-1.5">
                    {hooks.map((hook) => (
                      <button
                        key={hook}
                        type="button"
                        onClick={() => insertHook(hook)}
                        className="w-full text-left p-2.5 rounded-lg border border-border/30 bg-secondary/10 hover:border-primary/40 hover:bg-primary/5 text-xs text-foreground transition-colors cursor-pointer flex items-center justify-between gap-3"
                      >
                        <span>{hook}</span>
                        <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SplitSquareVertical className="w-4 h-4 text-primary" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
                  Auto-Segmented Scenes ({segmentedScenes.length})
                </h2>
              </div>
            </div>

            {segmentedScenes.length === 0 ? (
              <p className="text-xs text-muted-foreground/60 py-8 text-center">
                Start typing a script to preview scene segmentation.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {segmentedScenes.map((scene) => (
                  <div
                    key={scene.index}
                    className="p-3.5 rounded-xl border border-border/40 bg-secondary/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-primary font-bold">SCENE {scene.index}</span>
                      <span className="text-muted-foreground">
                        {scene.suggestedVisual} • ~{scene.durationSec}s ({scene.words}w)
                      </span>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">{scene.text}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
