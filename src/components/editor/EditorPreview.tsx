"use client";

import { useEditorStore } from "@/stores/editor-store";
import { Player } from "@remotion/player";
import { VideoComposition } from "@/components/remotion/Composition";
import { Play, Pause, Film } from "lucide-react";

export function EditorPreview() {
  const { clips, duration, fps, width, height, background } = useEditorStore();

  const timeline = {
    fps,
    width,
    height,
    duration,
    clips,
    layers: {
      footage: clips.filter((c) => c.type === "footage"),
      text: clips.filter((c) => c.type === "text"),
      captions: clips.filter((c) => c.type === "caption"),
      transitions: clips.filter((c) => c.type === "transition"),
      animations: clips.filter((c) => c.type === "animation"),
      audio: clips.filter((c) => c.type === "audio" || c.type === "music"),
    },
  };

  const durationInFrames = Math.max(1, Math.round(duration * fps));

  return (
    <div className="flex-1 flex items-center justify-center bg-background/50 p-6 select-none">
      <div className="relative w-full max-w-4xl aspect-video bg-black/40 rounded-xl overflow-hidden border border-border shadow-[0_12px_40px_rgba(0,0,0,0.6)] flex items-center justify-center">
        {duration > 0 ? (
          <Player
            component={VideoComposition}
            inputProps={{ timeline, background }}
            durationInFrames={durationInFrames}
            fps={fps}
            compositionWidth={width}
            compositionHeight={height}
            style={{ width: "100%", height: "100%" }}
            controls
            autoPlay={false}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-card/60 p-4">
            <div className="text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-secondary/40 border border-border flex items-center justify-center text-muted-foreground mx-auto">
                <Film className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-foreground">No Timeline Data Found</p>
              <p className="text-[10px] text-muted-foreground/80 max-w-xs mx-auto">
                Please add text or stock footage from the assets library to initialize your preview player.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
