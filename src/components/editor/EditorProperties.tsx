"use client";

import { useEditorStore, EditorClip } from "@/stores/editor-store";
import { Input } from "@/components/ui/input";
import {
  Settings,
  Type,
  Layout,
  Sliders,
  Palette,
  Maximize,
  Unlock,
  Lock,
  Eye,
  EyeOff,
  Trash2,
  Clock
} from "lucide-react";

export function EditorProperties() {
  const {
    clips,
    selectedClipId,
    updateClip,
    removeClip,
    aspectRatio,
    setAspectRatio,
    background,
    setBackground,
    duration,
    fps,
    width,
    height
  } = useEditorStore();

  const selectedClip = clips.find((c) => c.id === selectedClipId);

  const handleTextChange = (content: string) => {
    if (!selectedClip) return;
    updateClip(selectedClip.id, {
      text: {
        ...selectedClip.text,
        content
      }
    });
  };

  const handleFontSizeChange = (val: number) => {
    if (!selectedClip) return;
    updateClip(selectedClip.id, {
      text: {
        ...selectedClip.text,
        fontSize: val
      }
    });
  };

  const handlePositionChange = (axis: "x" | "y", val: number) => {
    if (!selectedClip || !selectedClip.text) return;
    updateClip(selectedClip.id, {
      text: {
        ...selectedClip.text,
        position: {
          ...selectedClip.text.position,
          [axis]: val
        }
      }
    });
  };

  const handlePropertyChange = (field: keyof EditorClip, val: any) => {
    if (!selectedClip) return;
    updateClip(selectedClip.id, { [field]: val });
  };

  return (
    <div className="w-80 bg-background border-l border-border flex flex-col font-sans select-none text-muted-foreground">
      {/* Title Header */}
      <div className="h-12 border-b border-border flex items-center px-4 gap-2 bg-background/80">
        <Settings className="w-4 h-4 text-primary" />
        <span className="text-xs font-bold text-foreground uppercase tracking-wider">Properties Panel</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {selectedClip ? (
          <div className="space-y-6">
            {/* Quick Actions Bar */}
            <div className="flex items-center justify-between p-2 bg-secondary/40 border border-border rounded-xl">
              <span className="text-[10px] uppercase font-mono tracking-widest text-muted-foreground/60 font-bold px-1">
                {selectedClip.type}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handlePropertyChange("visible", !selectedClip.visible)}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    selectedClip.visible !== false ? "text-muted-foreground border-transparent hover:text-foreground" : "text-destructive border-destructive/30 bg-destructive/10"
                  }`}
                  title="Toggle Visibility"
                >
                  {selectedClip.visible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => handlePropertyChange("locked", !selectedClip.locked)}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    selectedClip.locked ? "text-amber-400 border-amber-950/30 bg-amber-950/10" : "text-muted-foreground border-transparent hover:text-foreground"
                  }`}
                  title="Lock Clip"
                >
                  {selectedClip.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => removeClip(selectedClip.id)}
                  className="p-1.5 rounded-lg border border-transparent hover:border-destructive/40 hover:bg-destructive/10 text-muted-foreground/60 hover:text-destructive transition-colors"
                  title="Delete Clip"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Transform Controls */}
            <div className="space-y-3">
              <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-muted-foreground/60" />
                <span>Timing Details</span>
              </h4>
              <div className="grid grid-cols-2 gap-3 bg-secondary/20 border border-border p-3 rounded-xl">
                <div>
                  <label className="text-[10px] text-muted-foreground/60 font-mono">Start (sec)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={Number(selectedClip.start.toFixed(2))}
                    onChange={(e) => handlePropertyChange("start", parseFloat(e.target.value) || 0)}
                    className="w-full h-8 mt-1 rounded bg-muted border border-border text-xs font-mono text-foreground px-2 outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground/60 font-mono">Duration (sec)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={Number(selectedClip.duration.toFixed(2))}
                    onChange={(e) => handlePropertyChange("duration", parseFloat(e.target.value) || 0)}
                    className="w-full h-8 mt-1 rounded bg-muted border border-border text-xs font-mono text-foreground px-2 outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* Conditional Text Settings */}
            {selectedClip.type === "text" && selectedClip.text && (
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                  <Type className="w-3 h-3 text-muted-foreground/60" />
                  <span>Typography Settings</span>
                </h4>

                <div className="space-y-3 bg-secondary/20 border border-border p-3 rounded-xl">
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground/60 font-mono">Content</label>
                    <textarea
                      value={selectedClip.text.content || ""}
                      onChange={(e) => handleTextChange(e.target.value)}
                      className="w-full min-h-[60px] p-2 mt-1 rounded bg-muted border border-border text-xs text-foreground outline-none focus:border-primary resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground/60 font-mono">
                      <span>Font Size</span>
                      <span>{selectedClip.text.fontSize || 32}px</span>
                    </div>
                    <input
                      type="range"
                      min="12"
                      max="120"
                      value={selectedClip.text.fontSize || 32}
                      onChange={(e) => handleFontSizeChange(parseInt(e.target.value))}
                      className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary mt-2"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground/60 font-mono">Pos X (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={selectedClip.text.position?.x || 50}
                        onChange={(e) => handlePositionChange("x", parseInt(e.target.value) || 0)}
                        className="w-full h-8 mt-1 rounded bg-muted border border-border text-xs font-mono text-foreground px-2 outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground/60 font-mono">Pos Y (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={selectedClip.text.position?.y || 50}
                        onChange={(e) => handlePositionChange("y", parseInt(e.target.value) || 0)}
                        className="w-full h-8 mt-1 rounded bg-muted border border-border text-xs font-mono text-foreground px-2 outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Global Settings */}
            <div className="space-y-3">
              <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                <Layout className="w-3 h-3 text-muted-foreground/60" />
                <span>Aspect Ratio</span>
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "16:9", label: "Desktop (16:9)" },
                  { id: "9:16", label: "Vertical (9:16)" },
                  { id: "1:1", label: "Square (1:1)" },
                  { id: "4:3", label: "Tablet (4:3)" }
                ].map((item) => {
                  const Selected = aspectRatio === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setAspectRatio(item.id)}
                      className={`py-2 text-[10px] font-bold rounded-xl border text-center transition-all ${
                        Selected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-secondary/10 text-muted-foreground hover:text-foreground hover:border-border/80"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background Selector */}
            <div className="space-y-3">
              <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                <Palette className="w-3 h-3 text-muted-foreground/60" />
                <span>Canvas Background</span>
              </h4>
              <div className="bg-secondary/20 border border-border p-3 rounded-xl space-y-4">
                <div className="flex gap-2">
                  {["color", "gradient"].map((type) => {
                    const Selected = background.type === type;
                    return (
                      <button
                        key={type}
                        onClick={() => setBackground({ type, value: type === "color" ? "#000000" : "linear-gradient(135deg, #180c2e 0%, #000000 100%)" })}
                        className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg border transition-all ${
                          Selected
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-border/80 hover:text-foreground"
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>

                {background.type === "color" ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={background.value}
                      onChange={(e) => setBackground({ type: "color", value: e.target.value })}
                      className="w-8 h-8 rounded border border-border bg-transparent p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={background.value}
                      onChange={(e) => setBackground({ type: "color", value: e.target.value })}
                      className="flex-1 h-8 bg-muted border border-border rounded text-xs font-mono text-foreground px-2 outline-none focus:border-primary"
                    />
                  </div>
                ) : (
                  <input
                    type="text"
                    value={background.value}
                    onChange={(e) => setBackground({ type: "gradient", value: e.target.value })}
                    className="w-full h-8 bg-muted border border-border rounded text-xs font-mono text-foreground px-2 outline-none focus:border-primary"
                    placeholder="Gradient string..."
                  />
                )}
              </div>
            </div>

            {/* Video Metrics */}
            <div className="space-y-3">
              <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                <Sliders className="w-3 h-3 text-muted-foreground/60" />
                <span>Composition Specs</span>
              </h4>
              <div className="bg-secondary/20 border border-border p-3 rounded-xl divide-y divide-border text-xs text-muted-foreground space-y-3">
                <div className="flex justify-between items-center pt-3">
                  <span>Frame Rate</span>
                  <span className="font-bold text-foreground font-mono">{fps} FPS</span>
                </div>
                <div className="flex justify-between items-center pt-3">
                  <span>Dimensions</span>
                  <span className="font-bold text-foreground font-mono">{width} x {height}</span>
                </div>
                <div className="flex justify-between items-center pt-3">
                  <span>Total Duration</span>
                  <span className="font-bold text-foreground font-mono">{duration.toFixed(1)}s</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
