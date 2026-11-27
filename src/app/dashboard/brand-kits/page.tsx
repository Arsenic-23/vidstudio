"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_BRAND_KITS,
  computeContrastRatio,
  classifyContrast,
  type BrandKit,
} from "@/lib/brand-kits/presets";
import {
  Palette,
  Plus,
  Copy,
  Trash2,
  Check,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const STORAGE_KEY = "vidstudio_brand_kits_v1";

export default function BrandKitsPage() {
  const [kits, setKits] = useState<BrandKit[]>(DEFAULT_BRAND_KITS);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_BRAND_KITS[0].id);
  const [savedBanner, setSavedBanner] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BrandKit[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setKits(parsed);
          setSelectedId(parsed[0].id);
        }
      }
    } catch {
      // keep defaults
    }
  }, []);

  const persistKits = (next: BrandKit[], message?: string) => {
    setKits(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    if (message) {
      setSavedBanner(message);
      setTimeout(() => setSavedBanner(""), 2500);
    }
  };

  const activeKit = useMemo(
    () => kits.find((k) => k.id === selectedId) || kits[0],
    [kits, selectedId]
  );

  const contrastRatio = useMemo(
    () =>
      activeKit
        ? computeContrastRatio(activeKit.textColor, activeKit.backgroundColor)
        : 1,
    [activeKit]
  );
  const contrastBadge = useMemo(
    () => classifyContrast(contrastRatio),
    [contrastRatio]
  );

  const updateActiveKit = (patch: Partial<BrandKit>) => {
    if (!activeKit) return;
    const next = kits.map((k) =>
      k.id === activeKit.id
        ? { ...k, ...patch, updatedAt: new Date().toISOString() }
        : k
    );
    persistKits(next);
  };

  const handleCreateKit = () => {
    const newKit: BrandKit = {
      id: `kit-${Date.now()}`,
      name: `Custom Kit ${kits.length + 1}`,
      tagline: "Custom studio brand identity",
      primaryColor: "#6366f1",
      secondaryColor: "#4f46e5",
      accentColor: "#38bdf8",
      backgroundColor: "#09090b",
      textColor: "#f8fafc",
      fontFamily: "Inter",
      captionStyle: "karaoke-highlight",
      watermarkPosition: "top-right",
      introDurationSec: 1.5,
      outroDurationSec: 2.0,
      updatedAt: new Date().toISOString(),
    };
    const next = [...kits, newKit];
    persistKits(next, "Created new brand kit");
    setSelectedId(newKit.id);
  };

  const handleDuplicateKit = () => {
    if (!activeKit) return;
    const copy: BrandKit = {
      ...activeKit,
      id: `kit-${Date.now()}`,
      name: `${activeKit.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    const next = [...kits, copy];
    persistKits(next, "Duplicated brand kit");
    setSelectedId(copy.id);
  };

  const handleDeleteKit = () => {
    if (!activeKit || kits.length <= 1) return;
    const next = kits.filter((k) => k.id !== activeKit.id);
    persistKits(next, "Deleted brand kit");
    setSelectedId(next[0].id);
  };

  if (!activeKit) return null;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              Brand Kits & Visual Identity
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Configure reusable palettes, caption styles, and WCAG-verified contrast presets
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedBanner && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-semibold mr-2">
              <Check className="w-3.5 h-3.5" />
              {savedBanner}
            </span>
          )}
          <Button size="sm" onClick={handleCreateKit} className="gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            <span>New Brand Kit</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2.5">
          {kits.map((kit) => {
            const active = kit.id === activeKit.id;
            return (
              <button
                key={kit.id}
                onClick={() => setSelectedId(kit.id)}
                className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? "bg-primary/10 border-primary/40 shadow-sm"
                    : "bg-card/30 border-border/40 hover:border-border/80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white truncate">{kit.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {[kit.primaryColor, kit.secondaryColor, kit.accentColor].map((c, idx) => (
                      <span
                        key={idx}
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground/75 mt-1 line-clamp-1">
                  {kit.fontFamily} • {kit.captionStyle}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-6">
          <Card className="bg-card/30 border border-border/40 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
                Live Canvas Preview
              </h2>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono border ${
                    contrastBadge.level === "Fail"
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  {contrastBadge.label} ({contrastRatio}:1)
                </span>
              </div>
            </div>

            <div
              className="relative rounded-xl border border-white/10 p-6 min-h-[190px] flex flex-col justify-between overflow-hidden"
              style={{
                backgroundColor: activeKit.backgroundColor,
                color: activeKit.textColor,
                fontFamily: activeKit.fontFamily,
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: activeKit.primaryColor,
                    color: "#ffffff",
                  }}
                >
                  {activeKit.name}
                </span>
                {activeKit.watermarkPosition !== "none" && (
                  <span className="text-[10px] opacity-60 font-mono">
                    Watermark: {activeKit.watermarkPosition}
                  </span>
                )}
              </div>

              <div className="my-4 space-y-1.5">
                <p className="text-xl font-extrabold tracking-tight">
                  Automate Your Video Production Pipeline
                </p>
                <p className="text-xs opacity-75">{activeKit.tagline}</p>
              </div>

              <div className="flex items-center justify-between">
                <span
                  className="px-3 py-1 rounded-lg text-xs font-bold"
                  style={{
                    backgroundColor: activeKit.accentColor,
                    color: "#09090b",
                  }}
                >
                  Sample Highlighted Caption
                </span>
                <span className="text-[10px] font-mono opacity-60">
                  Intro {activeKit.introDurationSec}s / Outro {activeKit.outroDurationSec}s
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Kit Name
                </label>
                <input
                  type="text"
                  value={activeKit.name}
                  onChange={(e) => updateActiveKit({ name: e.target.value })}
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Font Family
                </label>
                <input
                  type="text"
                  value={activeKit.fontFamily}
                  onChange={(e) => updateActiveKit({ fontFamily: e.target.value })}
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(
                [
                  ["primaryColor", "Primary"],
                  ["secondaryColor", "Secondary"],
                  ["accentColor", "Accent"],
                  ["backgroundColor", "Background"],
                  ["textColor", "Text"],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                    {label}
                  </label>
                  <div className="flex items-center gap-2 bg-secondary/15 border border-border/40 px-2 py-1.5 rounded-lg">
                    <input
                      type="color"
                      value={activeKit[field]}
                      onChange={(e) => updateActiveKit({ [field]: e.target.value })}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-[10px] font-mono text-foreground">
                      {activeKit[field]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Caption Style
                </label>
                <select
                  value={activeKit.captionStyle}
                  onChange={(e) =>
                    updateActiveKit({
                      captionStyle: e.target.value as BrandKit["captionStyle"],
                    })
                  }
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                >
                  <option value="karaoke-highlight">Karaoke Highlight</option>
                  <option value="bold-box">Bold Box</option>
                  <option value="minimal-shadow">Minimal Shadow</option>
                  <option value="editorial-serif">Editorial Serif</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                  Watermark Position
                </label>
                <select
                  value={activeKit.watermarkPosition}
                  onChange={(e) =>
                    updateActiveKit({
                      watermarkPosition: e.target.value as BrandKit["watermarkPosition"],
                    })
                  }
                  className="w-full bg-secondary/15 border border-border/40 px-3 py-2 rounded-lg text-xs text-white outline-none focus:border-primary/50"
                >
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border/30">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDuplicateKit}
                  className="gap-1.5 text-xs cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={kits.length <= 1}
                  onClick={handleDeleteKit}
                  className="gap-1.5 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => persistKits(kits, "Brand kit saved locally")}
                className="gap-1.5 text-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Save Kit</span>
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
