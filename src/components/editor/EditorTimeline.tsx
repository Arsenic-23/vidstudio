"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { useEditorStore, EditorClip } from "@/stores/editor-store";
import {
  ZoomIn,
  ZoomOut,
  Magnet,
  Sparkles,
  Music,
  Film,
  Type,
  Subtitles,
  Layers,
  Scissors,
  Trash2,
  Copy,
  Lock,
  Unlock,
} from "lucide-react";

const LAYER_HEIGHT = 44;
const LAYER_INFO = [
  { name: "Footage", icon: Film },
  { name: "Text", icon: Type },
  { name: "Captions", icon: Subtitles },
  { name: "Transitions", icon: Layers },
  { name: "Animations", icon: Sparkles },
  { name: "Audio", icon: Music },
];
const LAYER_COLORS: Record<string, { bg: string; border: string; text: string; accent: string }> = {
  footage: { bg: "bg-gradient-to-r from-blue-950/65 to-blue-900/40", border: "border-blue-500/50", text: "text-blue-200", accent: "bg-blue-500" },
  text: { bg: "bg-gradient-to-r from-purple-950/65 to-purple-900/40", border: "border-purple-500/50", text: "text-purple-200", accent: "bg-purple-500" },
  caption: { bg: "bg-gradient-to-r from-emerald-950/65 to-emerald-900/40", border: "border-emerald-500/50", text: "text-emerald-200", accent: "bg-emerald-500" },
  transition: { bg: "bg-gradient-to-r from-amber-950/65 to-amber-900/40", border: "border-amber-500/50", text: "text-amber-200", accent: "bg-amber-500" },
  animation: { bg: "bg-gradient-to-r from-fuchsia-950/65 to-fuchsia-900/40", border: "border-fuchsia-500/50", text: "text-fuchsia-200", accent: "bg-fuchsia-500" },
  audio: { bg: "bg-gradient-to-r from-orange-950/65 to-orange-900/40", border: "border-orange-500/50", text: "text-orange-200", accent: "bg-orange-500" },
  music: { bg: "bg-gradient-to-r from-orange-950/65 to-orange-900/40", border: "border-orange-500/50", text: "text-orange-200", accent: "bg-orange-500" },
};

type DragMode = "move" | "resize-left" | "resize-right" | null;

interface ContextMenuState {
  x: number;
  y: number;
  clipId: string;
}

export function EditorTimeline() {
  const {
    clips,
    selectedClipId,
    zoom,
    currentTime,
    duration,
    isPlaying,
    fps,
    selectClip,
    setCurrentTime,
    setZoom,
    moveClip,
    resizeClip,
    splitClip,
    removeClip,
    duplicateClip,
    magneticSnapping,
    toggleMagneticSnapping,
  } = useEditorStore();

  const timelineRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const pixelsPerSecond = 80 * zoom;
  const totalWidth = Math.max(duration * pixelsPerSecond, 1200);

  
  useEffect(() => {
    if (!isPlaying) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }

    let lastTime = performance.now();

    const animate = (now: number) => {
      const delta = (now - lastTime) / 1000;
      lastTime = now;

      const state = useEditorStore.getState();
      const newTime = state.currentTime + delta;

      if (newTime >= state.duration) {
        state.setCurrentTime(0);
        state.setIsPlaying(false);
        return;
      }

      state.setCurrentTime(newTime);

      
      if (timelineRef.current) {
        const playheadX = newTime * pixelsPerSecond;
        const scrollLeft = timelineRef.current.scrollLeft;
        const viewportWidth = timelineRef.current.clientWidth;
        if (playheadX > scrollLeft + viewportWidth - 100 || playheadX < scrollLeft) {
          timelineRef.current.scrollLeft = playheadX - viewportWidth / 3;
        }
      }

      animFrameRef.current = requestAnimationFrame(animate);
    };

    animFrameRef.current = requestAnimationFrame(animate);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, pixelsPerSecond]);

  const [isScrubbing, setIsScrubbing] = useState(false);

  const updateScrubTime = useCallback((clientX: number) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const relativeX = clientX - rect.left + timelineRef.current.scrollLeft;
    const time = relativeX / pixelsPerSecond;
    setCurrentTime(Math.max(0, Math.min(time, duration)));
  }, [pixelsPerSecond, duration, setCurrentTime]);

  const handleRulerMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; 
    e.stopPropagation();
    setIsScrubbing(true);
    updateScrubTime(e.clientX);
  };

  useEffect(() => {
    if (!isScrubbing) return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      updateScrubTime(e.clientX);
    };

    const handleGlobalMouseUp = () => {
      setIsScrubbing(false);
    };

    window.addEventListener("mousemove", handleGlobalMouseMove);
    window.addEventListener("mouseup", handleGlobalMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      window.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [isScrubbing, updateScrubTime]);

  const handleTimelineClick = (e: React.MouseEvent) => {
    if (contextMenu) {
      setContextMenu(null);
      return;
    }
    if (dragging) return;
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    
    const relativeX = e.clientX - rect.left + timelineRef.current.scrollLeft;
    if (relativeX < 0) return;
    const time = relativeX / pixelsPerSecond;
    setCurrentTime(Math.max(0, Math.min(time, duration)));
    selectClip(null);
  };

  const handleClipMouseDown = (e: React.MouseEvent, clip: EditorClip, mode: DragMode = "move") => {
    e.stopPropagation();
    if (clip.locked) return;
    selectClip(clip.id);
    setDragging(clip.id);
    setDragMode(mode);

    if (mode === "move" && timelineRef.current) {
      const rect = timelineRef.current.getBoundingClientRect();
      const relativeX = e.clientX - rect.left + timelineRef.current.scrollLeft;
      setDragOffset(relativeX / pixelsPerSecond - clip.start);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !dragMode || !timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const relativeX = e.clientX - rect.left + timelineRef.current.scrollLeft;
    const time = Math.max(0, relativeX / pixelsPerSecond);

    const clip = clips.find((c) => c.id === dragging);
    if (!clip) return;

    if (dragMode === "move") {
      moveClip(dragging, time - dragOffset);
    } else if (dragMode === "resize-left") {
      const newStart = Math.min(time, clip.end - 0.1);
      resizeClip(dragging, newStart, clip.end);
    } else if (dragMode === "resize-right") {
      const newEnd = Math.max(time, clip.start + 0.1);
      resizeClip(dragging, clip.start, newEnd);
    }
  };

  const handleMouseUp = () => {
    setDragging(null);
    setDragMode(null);
  };

  const handleContextMenu = (e: React.MouseEvent, clipId: string) => {
    e.preventDefault();
    e.stopPropagation();
    selectClip(clipId);
    setContextMenu({ x: e.clientX, y: e.clientY, clipId });
  };

  useEffect(() => {
    const handler = () => setContextMenu(null);
    if (contextMenu) {
      window.addEventListener("click", handler);
      return () => window.removeEventListener("click", handler);
    }
  }, [contextMenu]);

  const handleSplitClip = (clipId: string) => {
    splitClip(clipId, currentTime);
    setContextMenu(null);
  };

  const handleRemoveClip = (clipId: string) => {
    removeClip(clipId);
    setContextMenu(null);
  };

  const handleDuplicateClip = (clipId: string) => {
    duplicateClip(clipId);
    setContextMenu(null);
  };

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoom(zoom + (e.deltaY > 0 ? -0.15 : 0.15));
      }
    },
    [zoom, setZoom]
  );

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}:${ms.toString().padStart(2, "0")}`;
  };

  return (
    <div className="h-72 bg-background border-t border-border flex flex-col font-sans select-none text-muted-foreground relative z-30">
      {}
      <div className="h-11 flex items-center px-6 gap-6 border-b border-border bg-background/80 backdrop-blur-sm">
        {}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/60">Time</span>
          <span className="text-xs text-foreground font-bold font-mono bg-secondary/80 border border-border/80 px-2 py-0.5 rounded shadow-[inset_0_1px_2px_rgba(255,255,255,0.02)]">
            {formatTime(currentTime)}
          </span>
          <span className="text-[10px] text-muted-foreground/50 font-bold font-mono">/ {formatTime(duration)}</span>
        </div>

        {}
        <div className="flex items-center gap-1.5 border-l border-border/60 pl-6">
          <button
            onClick={toggleMagneticSnapping}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider ${
              magneticSnapping
                ? "bg-primary/15 border-primary/40 text-primary shadow-[0_0_8px_rgba(99,102,241,0.15)]"
                : "bg-secondary/40 border-border text-muted-foreground/50 hover:text-foreground"
            }`}
            title="Toggle Snapping"
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>Snap</span>
          </button>

          {selectedClipId && (
            <div className="flex items-center gap-1.5 border-l border-border/50 pl-4 ml-2.5">
              <button
                onClick={() => handleSplitClip(selectedClipId)}
                className="p-1.5 rounded-lg border border-border bg-secondary/30 hover:bg-secondary text-muted-foreground hover:text-foreground transition-all flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider cursor-pointer"
                title="Split at playhead (S)"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>
              <button
                onClick={() => handleDuplicateClip(selectedClipId)}
                className="p-1.5 rounded-lg border border-border bg-secondary/30 hover:bg-secondary text-muted-foreground hover:text-foreground transition-all flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider cursor-pointer"
                title="Duplicate (Ctrl+D)"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Dupe</span>
              </button>
              <button
                onClick={() => handleRemoveClip(selectedClipId)}
                className="p-1.5 rounded-lg border border-border/80 bg-secondary/30 hover:bg-destructive/10 text-destructive hover:text-destructive transition-all flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider cursor-pointer"
                title="Delete (Del)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Del</span>
              </button>
            </div>
          )}
        </div>

        {}
        <div className="flex items-center gap-3.5 ml-auto">
          <button
            onClick={() => setZoom(zoom - 0.25)}
            className="p-1.5 rounded-lg border border-border bg-secondary/20 hover:bg-secondary text-muted-foreground/50 hover:text-foreground transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <div className="relative flex items-center">
            <input
              type="range"
              min={0.2}
              max={5}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="w-20 h-1 bg-secondary rounded-full appearance-none cursor-pointer accent-primary relative z-10
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
            />
            {}
            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-primary/40 rounded-full z-0 pointer-events-none"
              style={{ width: `${((zoom - 0.2) / 4.8) * 100}%` }}
            />
          </div>
          <span className="text-[10px] text-muted-foreground w-11 text-center font-black font-mono">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 0.25)}
            className="p-1.5 rounded-lg border border-border bg-secondary/20 hover:bg-secondary text-muted-foreground/50 hover:text-foreground transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {}
      <div className="flex-1 flex overflow-hidden bg-background/25">
        {}
        <div className="w-28 flex-shrink-0 border-r border-border bg-background/60 z-10 flex flex-col pt-6">
          {LAYER_INFO.map((layer) => {
            const Icon = layer.icon;
            return (
              <div
                key={layer.name}
                className="flex items-center gap-2 px-3.5 text-[9.5px] font-black text-muted-foreground/50 border-b border-border/40 uppercase tracking-widest bg-background/10 font-sans"
                style={{ height: LAYER_HEIGHT }}
              >
                <Icon className="w-3.5 h-3.5 text-muted-foreground/35 shrink-0" />
                <span className="truncate">{layer.name}</span>
              </div>
            );
          })}
        </div>

        {}
        <div
          ref={timelineRef}
          className="flex-1 overflow-x-auto overflow-y-hidden relative cursor-crosshair scrollbar-thin bg-background/5"
          onClick={handleTimelineClick}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          {}
          <div
            className="h-6 bg-background/60 border-b border-border/40 relative select-none sticky top-0 z-10 pointer-events-auto cursor-ew-resize"
            style={{ width: totalWidth }}
            onMouseDown={handleRulerMouseDown}
          >
            {Array.from({ length: Math.ceil(duration) * 5 + 1 }, (_, index) => {
              const seconds = index * 0.2;
              const isMajor = Math.abs(seconds % 1) < 0.01;
              const isMedium = Math.abs(seconds % 0.5) < 0.01;
              const left = seconds * pixelsPerSecond;
              if (left > totalWidth) return null;
              return (
                <div
                  key={index}
                  className={`absolute bottom-0 border-l ${
                    isMajor ? "h-3.5 border-muted-foreground/50" : isMedium ? "h-2 border-muted-foreground/30" : "h-1 border-muted-foreground/20"
                  }`}
                  style={{ left }}
                >
                  {isMajor && (
                    <span className="absolute bottom-4 left-1 text-[8.5px] font-bold font-mono text-muted-foreground/50 leading-none">
                      {Math.round(seconds)}s
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {}
          <div style={{ width: totalWidth, position: "relative" }} className="pt-0">
            {LAYER_INFO.map((_, layerIndex) => (
              <div
                key={layerIndex}
                className="border-b border-border/30 relative"
                style={{ height: LAYER_HEIGHT }}
              >
                {clips
                  .filter((clip) => clip.layer === layerIndex)
                  .map((clip) => {
                    const selected = selectedClipId === clip.id;
                    const col = LAYER_COLORS[clip.type] || { bg: "bg-secondary", border: "border-border", text: "text-foreground", accent: "bg-primary" };
                    const clipWidth = Math.max(clip.duration * pixelsPerSecond, 35);

                    return (
                      <div
                        key={clip.id}
                        className={`absolute top-1.5 bottom-1.5 rounded-lg cursor-pointer border transition-all flex items-center overflow-hidden shadow-sm group ${col.bg} ${col.border} ${col.text} ${
                          selected
                            ? "ring-2 ring-primary shadow-[0_0_12px_rgba(99,102,241,0.25)] border-primary/80 z-10"
                            : "hover:brightness-110"
                        } ${clip.locked ? "opacity-60" : ""}`}
                        style={{
                          left: clip.start * pixelsPerSecond,
                          width: clipWidth,
                        }}
                        onMouseDown={(e) => handleClipMouseDown(e, clip, "move")}
                        onContextMenu={(e) => handleContextMenu(e, clip.id)}
                      >
                        {}
                        <div
                          className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-20 hover:bg-white/20 transition-all flex items-center justify-center group-hover:bg-black/10"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            handleClipMouseDown(e, clip, "resize-left");
                          }}
                        >
                          <div className="w-[1px] h-3.5 bg-white/30 rounded-full" />
                        </div>

                        {}
                        <div className="flex-1 flex items-center justify-between px-2.5 min-w-0">
                          <span className="text-[10px] font-bold truncate leading-none flex-1 pr-2">
                            {clip.text?.content || clip.caption?.words?.slice(0, 3).map((w: any) => w.word).join(" ") || clip.asset?.name || clip.type}
                          </span>
                          <span className="text-[9px] font-mono text-muted-foreground/60 leading-none shrink-0 font-bold">
                            {clip.duration.toFixed(1)}s
                          </span>
                        </div>

                        {}
                        <div
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize z-20 hover:bg-white/20 transition-all flex items-center justify-center group-hover:bg-black/10"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            handleClipMouseDown(e, clip, "resize-right");
                          }}
                        >
                          <div className="w-[1px] h-3.5 bg-white/30 rounded-full" />
                        </div>

                        {}
                        {clip.locked && (
                          <div className="absolute top-0.5 right-1">
                            <Lock className="w-2.5 h-2.5 text-amber-400/60" />
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            ))}
          </div>

          {}
          <div
            className="absolute top-0 bottom-0 w-[1.5px] bg-rose-500 z-20 pointer-events-none shadow-[0_0_6px_rgba(244,63,94,0.4)]"
            style={{ left: currentTime * pixelsPerSecond }}
          >
            {}
            <div className="absolute -top-[1px] -left-[5px] w-[11px] h-[14px] filter drop-shadow-[0_2px_4px_rgba(244,63,94,0.4)] cursor-ew-resize">
              <svg width="11" height="14" viewBox="0 0 11 14" fill="none">
                <path d="M0 1C0 0.447715 0.447715 0 1 0H10C10.5523 0 11 0.447715 11 1V9L5.5 13L0 9V1Z" fill="#f43f5e" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {}
      {contextMenu && (
        <div
          className="fixed z-50 bg-[#111116]/90 backdrop-blur-md border border-border/80 rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.5)] py-1.5 min-w-[170px] animate-in fade-in-0 zoom-in-95"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button
            onClick={() => handleSplitClip(contextMenu.clipId)}
            className="w-full px-3 py-2 text-xs text-foreground hover:bg-secondary/60 flex items-center gap-2.5 transition-colors cursor-pointer font-bold"
          >
            <Scissors className="w-3.5 h-3.5 text-muted-foreground/60" />
            <span>Split at Playhead</span>
            <span className="ml-auto text-[10px] text-muted-foreground/40 font-mono">S</span>
          </button>
          <button
            onClick={() => handleDuplicateClip(contextMenu.clipId)}
            className="w-full px-3 py-2 text-xs text-foreground hover:bg-secondary/60 flex items-center gap-2.5 transition-colors cursor-pointer font-bold"
          >
            <Copy className="w-3.5 h-3.5 text-muted-foreground/60" />
            <span>Duplicate</span>
            <span className="ml-auto text-[10px] text-muted-foreground/40 font-mono">⌘D</span>
          </button>
          <div className="h-px bg-border/40 mx-2.5 my-1" />
          <button
            onClick={() => {
              const clip = clips.find((c) => c.id === contextMenu.clipId);
              if (clip) {
                useEditorStore.getState().updateClip(clip.id, { locked: !clip.locked });
              }
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 text-xs text-foreground hover:bg-secondary/60 flex items-center gap-2.5 transition-colors cursor-pointer font-bold"
          >
            {clips.find((c) => c.id === contextMenu.clipId)?.locked ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-muted-foreground/60" />
                <span>Unlock Clip</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-muted-foreground/60" />
                <span>Lock Clip</span>
              </>
            )}
          </button>
          <div className="h-px bg-border/40 mx-2.5 my-1" />
          <button
            onClick={() => handleRemoveClip(contextMenu.clipId)}
            className="w-full px-3 py-2 text-xs text-destructive hover:bg-destructive/10 flex items-center gap-2.5 transition-colors cursor-pointer font-bold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Clip</span>
            <span className="ml-auto text-[10px] text-muted-foreground/40 font-mono">⌫</span>
          </button>
        </div>
      )}
    </div>
  );
}
