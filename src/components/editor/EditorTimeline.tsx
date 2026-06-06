"use client";

import { useRef, useState } from "react";
import { useEditorStore, EditorClip } from "@/stores/editor-store";
import { ZoomIn, ZoomOut, Magnet, Sparkles, Music, Split, Trash2, Film, Type, Subtitles, Layers, Scissors } from "lucide-react";

const LAYER_HEIGHT = 44;
const LAYER_INFO = [
  { name: "Footage", icon: Film },
  { name: "Text", icon: Type },
  { name: "Captions", icon: Subtitles },
  { name: "Transitions", icon: Layers },
  { name: "Animations", icon: Sparkles },
  { name: "Audio", icon: Music },
];
const LAYER_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  footage: { bg: "bg-blue-950/40", border: "border-blue-500/40", text: "text-blue-300" },
  text: { bg: "bg-purple-950/40", border: "border-purple-500/40", text: "text-purple-300" },
  caption: { bg: "bg-emerald-950/40", border: "border-emerald-500/40", text: "text-emerald-300" },
  transition: { bg: "bg-amber-950/40", border: "border-amber-500/40", text: "text-amber-300" },
  animation: { bg: "bg-fuchsia-950/40", border: "border-fuchsia-500/40", text: "text-fuchsia-300" },
  audio: { bg: "bg-orange-950/40", border: "border-orange-500/40", text: "text-orange-300" },
  music: { bg: "bg-orange-950/40", border: "border-orange-500/40", text: "text-orange-300" },
};

export function EditorTimeline() {
  const {
    clips,
    selectedClipId,
    zoom,
    currentTime,
    duration,
    selectClip,
    setCurrentTime,
    setZoom,
    moveClip,
    splitClip,
    removeClip,
    magneticSnapping,
    toggleMagneticSnapping
  } = useEditorStore();

  const timelineRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const pixelsPerSecond = 80 * zoom;
  const totalWidth = Math.max(duration * pixelsPerSecond, 1200);

  const handleTimelineClick = (e: React.MouseEvent) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + timelineRef.current.scrollLeft;
    const time = x / pixelsPerSecond;
    setCurrentTime(Math.max(0, Math.min(time, duration)));
  };

  const handleClipMouseDown = (e: React.MouseEvent, clip: EditorClip) => {
    e.stopPropagation();
    selectClip(clip.id);
    setDragging(clip.id);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + timelineRef.current.scrollLeft;
    const time = Math.max(0, x / pixelsPerSecond);
    moveClip(dragging, time);
  };

  const handleMouseUp = () => {
    setDragging(null);
  };

  const handleSplitClip = (clipId: string) => {
    splitClip(clipId, currentTime);
  };

  const handleRemoveClip = (clipId: string) => {
    removeClip(clipId);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}:${ms.toString().padStart(2, "0")}`;
  };

  return (
    <div className="h-72 bg-background border-t border-border flex flex-col font-sans select-none text-muted-foreground relative">
      {/* Timeline controls */}
      <div className="h-10 flex items-center px-6 gap-6 border-b border-border bg-background/80">
        {/* Playhead Time */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-bold">Time</span>
          <span className="text-xs text-foreground font-mono bg-secondary border border-border px-2 py-0.5 rounded">
            {formatTime(currentTime)}
          </span>
          <span className="text-[10px] text-muted-foreground/60 font-mono">/ {formatTime(duration)}</span>
        </div>

        {/* Action quick shortcut */}
        <div className="flex items-center gap-1.5 border-l border-border pl-6">
          <button
            onClick={toggleMagneticSnapping}
            className={`p-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-[10px] font-bold ${
              magneticSnapping
                ? "bg-primary/10 border-primary/30 text-primary"
                : "bg-secondary/40 border-border text-muted-foreground/60 hover:text-foreground"
            }`}
            title="Toggle Snapping"
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>Snapping</span>
          </button>

          {selectedClipId && (
            <div className="flex items-center gap-1.5 border-l border-border pl-4 ml-2.5">
              <button
                onClick={() => handleSplitClip(selectedClipId)}
                className="p-1.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-muted-foreground hover:text-foreground transition-all flex items-center gap-1 text-[10px] font-bold"
                title="Split selected clip at playhead"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>
              <button
                onClick={() => handleRemoveClip(selectedClipId)}
                className="p-1.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-destructive hover:text-destructive/80 transition-all flex items-center gap-1 text-[10px] font-bold"
                title="Delete selected clip"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Zoom Control Slider */}
        <div className="flex items-center gap-2 ml-auto">
          <button
            onClick={() => setZoom(zoom - 0.2)}
            className="p-1.5 rounded-lg border border-border hover:bg-secondary text-muted-foreground/60 hover:text-foreground transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] text-muted-foreground w-12 text-center font-bold font-mono">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 0.2)}
            className="p-1.5 rounded-lg border border-border hover:bg-secondary text-muted-foreground/60 hover:text-foreground transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Timeline main tracks container */}
      <div className="flex-1 flex overflow-hidden bg-background/30">
        {/* Track Category Labels */}
        <div className="w-28 flex-shrink-0 border-r border-border bg-background/60 z-10">
          {LAYER_INFO.map((layer) => {
            const Icon = layer.icon;
            return (
              <div
                key={layer.name}
                className="flex items-center gap-2 px-3 text-[10px] font-bold text-muted-foreground/60 border-b border-border/40 uppercase tracking-wider bg-background/20"
                style={{ height: LAYER_HEIGHT }}
              >
                <Icon className="w-3.5 h-3.5 text-muted-foreground/45 shrink-0" />
                <span className="truncate">{layer.name}</span>
              </div>
            );
          })}
        </div>

        {/* Timeline Horizontal Tracks Grid */}
        <div
          ref={timelineRef}
          className="flex-1 overflow-x-auto overflow-y-hidden relative cursor-crosshair scrollbar-thin bg-background/10"
          onClick={handleTimelineClick}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Timeline Time Ruler */}
          <div className="sticky top-0 h-0 z-10 pointer-events-none">
            {Array.from({ length: Math.ceil(duration) + 1 }, (_, i) => (
              <div
                key={i}
                className="absolute top-0 h-full border-l border-border/60"
                style={{ left: i * pixelsPerSecond }}
              >
                <span className="text-[9px] text-muted-foreground/45 font-bold font-mono ml-1.5 mt-1 block">
                  {i}s
                </span>
              </div>
            ))}
          </div>

          {/* Layer Clip Slots */}
          <div style={{ width: totalWidth, position: "relative" }}>
            {LAYER_INFO.map((_, layerIndex) => (
              <div
                key={layerIndex}
                className="border-b border-border/40 relative"
                style={{ height: LAYER_HEIGHT }}
              >
                {clips
                  .filter((clip) => clip.layer === layerIndex)
                  .map((clip) => {
                    const selected = selectedClipId === clip.id;
                    const col = LAYER_COLORS[clip.type] || { bg: "bg-secondary", border: "border-border", text: "text-foreground" };
                    return (
                      <div
                        key={clip.id}
                        className={`absolute top-1.5 bottom-1.5 rounded-lg cursor-pointer border transition-all flex items-center justify-between px-2.5 overflow-hidden shadow-md ${col.bg} ${col.border} ${col.text} ${
                          selected
                            ? "ring-2 ring-primary shadow-[0_0_15px_rgba(99,102,241,0.2)] border-primary/80 scale-[1.01]"
                            : "hover:brightness-110"
                        }`}
                        style={{
                          left: clip.start * pixelsPerSecond,
                          width: Math.max(clip.duration * pixelsPerSecond, 30),
                        }}
                        onMouseDown={(e) => handleClipMouseDown(e, clip)}
                      >
                        <span className="text-[10px] font-bold truncate leading-none flex-1 pr-2">
                          {clip.text?.content || clip.asset?.name || clip.type}
                        </span>
                        <span className="text-[9px] font-mono text-muted-foreground/60 leading-none shrink-0">
                          {clip.duration.toFixed(1)}s
                        </span>
                      </div>
                    );
                  })}
              </div>
            ))}
          </div>

          {/* Time indicator vertical line (Playhead) */}
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-red-500 z-20 pointer-events-none shadow-[0_0_8px_red]"
            style={{ left: currentTime * pixelsPerSecond }}
          >
            <div className="w-2.5 h-2.5 bg-red-500 rounded-full -ml-[4px] -mt-1 shadow-[0_0_6px_red]" />
          </div>
        </div>
      </div>
    </div>
  );
}
