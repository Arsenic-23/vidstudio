"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  VIDEO_TEMPLATE_CATALOG,
  filterTemplates,
  type VideoTemplate,
} from "@/lib/templates/catalog";
import {
  LayoutTemplate,
  Search,
  Clock,
  Sparkles,
  ArrowRight,
  X,
  Loader2,
  Film,
} from "lucide-react";

const CATEGORIES = [
  "All",
  "Product",
  "Education",
  "Social",
  "Marketing",
  "News",
  "Storytelling",
];

const FORMATS = ["All", "16:9", "9:16", "1:1"];

export default function TemplatesPage() {
  const router = useRouter();
  const [category, setCategory] = useState("All");
  const [format, setFormat] = useState("All");
  const [search, setSearch] = useState("");
  const [previewTemplate, setPreviewTemplate] = useState<VideoTemplate | null>(null);
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const templates = useMemo(
    () =>
      filterTemplates({
        category,
        format,
        search,
      }),
    [category, format, search]
  );

  const handleUseTemplate = async (template: VideoTemplate) => {
    setError("");
    setCreatingId(template.id);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: template.id,
          title: template.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create project from template");
      }
      router.push(`/project/${data.project.id}/plan`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to instantiate template");
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <LayoutTemplate className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              Video Blueprints & Templates
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Start with proven scene structures, pacing, and sample scripts ({VIDEO_TEMPLATE_CATALOG.length} blueprints)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-secondary/20 border border-border/50 focus-within:border-primary/50 rounded-lg px-3 py-2 w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates, tags..."
            className="bg-transparent border-none outline-none text-xs w-full text-foreground placeholder:text-muted-foreground/50"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border/40 pb-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                category === cat
                  ? "bg-primary/15 border-primary/40 text-white"
                  : "bg-secondary/15 border-border/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {FORMATS.map((fmt) => (
            <button
              key={fmt}
              onClick={() => setFormat(fmt)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                format === fmt
                  ? "bg-secondary/70 border-border text-white"
                  : "bg-transparent border-border/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {templates.length === 0 ? (
        <Card className="p-12 text-center bg-card/20 border border-dashed border-border/40 rounded-xl">
          <p className="text-sm text-muted-foreground">
            No templates match your current filters.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <Card
              key={tpl.id}
              className="bg-card/30 border border-border/40 hover:border-primary/40 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-primary/10 border border-primary/25 text-primary text-[10px] font-bold uppercase tracking-wider">
                    {tpl.category}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
                    <span>{tpl.format}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {tpl.estimatedDurationSec}s
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-white">{tpl.name}</h3>
                  <p className="text-xs text-muted-foreground/75 mt-1.5 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {tpl.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded bg-secondary/35 text-[10px] font-mono text-muted-foreground"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-border/30 flex items-center justify-between gap-2">
                <button
                  onClick={() => setPreviewTemplate(tpl)}
                  className="text-xs font-semibold text-muted-foreground hover:text-white transition-colors cursor-pointer"
                >
                  Inspect {tpl.scenes.length} Scenes
                </button>
                <Button
                  size="sm"
                  disabled={creatingId === tpl.id}
                  onClick={() => handleUseTemplate(tpl)}
                  className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  {creatingId === tpl.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Use Blueprint</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {previewTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <Card className="w-full max-w-2xl bg-card border border-border/70 rounded-2xl p-6 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-primary">
                  <span>{previewTemplate.category}</span>
                  <span>•</span>
                  <span>{previewTemplate.format}</span>
                  <span>•</span>
                  <span>{previewTemplate.recommendedTone}</span>
                </div>
                <h2 className="text-lg font-bold text-white mt-1">
                  {previewTemplate.name}
                </h2>
              </div>
              <button
                onClick={() => setPreviewTemplate(null)}
                className="p-1.5 rounded-lg border border-border/50 text-muted-foreground hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                Sample Script
              </h3>
              <p className="text-xs text-foreground/90 leading-relaxed p-3.5 rounded-xl bg-secondary/20 border border-border/40">
                {previewTemplate.sampleScript}
              </p>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                Scene-by-Scene Structure
              </h3>
              <div className="space-y-2">
                {previewTemplate.scenes.map((scene, idx) => (
                  <div
                    key={scene.title}
                    className="p-3 rounded-xl border border-border/40 bg-secondary/10 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-md bg-primary/15 border border-primary/30 text-primary text-[11px] font-mono font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">{scene.title}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {scene.narrationHint}
                        </p>
                        <p className="text-[10px] font-mono text-muted-foreground/60 mt-1">
                          Query: &ldquo;{scene.searchQuery}&rdquo;
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-secondary/40 text-[10px] font-mono text-foreground">
                        <Film className="w-3 h-3 text-primary" />
                        {scene.visualType}
                      </span>
                      <p className="text-[10px] font-mono text-muted-foreground mt-1">
                        {scene.durationSec}s
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewTemplate(null)}
                className="cursor-pointer"
              >
                Close
              </Button>
              <Button
                size="sm"
                disabled={creatingId === previewTemplate.id}
                onClick={() => handleUseTemplate(previewTemplate)}
                className="gap-1.5 cursor-pointer"
              >
                <span>Create Project</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
