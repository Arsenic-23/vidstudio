"use client";

import { useRef, useEffect, useState } from "react";
import { useEditorStore } from "@/stores/editor-store";
import { Player, PlayerRef } from "@remotion/player";
import { VideoComposition } from "@/components/remotion/Composition";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Maximize,
  Volume2,
  VolumeX,
  Film,
} from "lucide-react";

export function EditorPreview() {
  const {
    clips,
    duration,
    fps,
    width,
    height,
    background,
    currentTime,
    isPlaying,
    volume,
    setCurrentTime,
    setIsPlaying,
    setVolume,
  } = useEditorStore();

  const playerRef = useRef<PlayerRef>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredTime, setHoveredTime] = useState<number | null>(null);
  const [tooltipX, setTooltipX] = useState<number>(0);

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

  
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onTimeUpdate = () => {
      const frame = player.getCurrentFrame();
      if (frame !== null) {
        const time = frame / fps;
        const storeTime = useEditorStore.getState().currentTime;
        if (Math.abs(time - storeTime) > 0.03) {
          setCurrentTime(time);
        }
      }
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    player.addEventListener("frameupdate", onTimeUpdate as any);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    player.addEventListener("ended", onEnded);

    return () => {
      player.removeEventListener("frameupdate", onTimeUpdate as any);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
      player.removeEventListener("ended", onEnded);
    };
  }, [fps, setCurrentTime, setIsPlaying]);

  
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const targetFrame = Math.round(currentTime * fps);
    const currentFrame = player.getCurrentFrame();

    if (currentFrame !== null && Math.abs(targetFrame - currentFrame) > 1) {
      player.seekTo(targetFrame);
    }
  }, [currentTime, fps]);

  
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    if (isPlaying) {
      player.play();
    } else {
      player.pause();
    }
  }, [isPlaying]);

  const handlePlayPause = () => setIsPlaying(!isPlaying);
  const handleSkipBack = () => setCurrentTime(Math.max(0, currentTime - 5));
  const handleSkipForward = () => setCurrentTime(Math.min(duration, currentTime + 5));
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCurrentTime(parseFloat(e.target.value));
  };
  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(parseFloat(e.target.value));
  };
  const handleToggleMute = () => setVolume(volume > 0 ? 0 : 1);

  const handleFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen();
      }
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const frames = Math.floor((seconds % 1) * fps);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}:${frames.toString().padStart(2, "0")}`;
  };

  const handleSliderMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    setHoveredTime(percentage * duration);
    setTooltipX(x);
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-background/40 p-6 select-none gap-5">
      {}
      <div
        ref={containerRef}
        className="relative w-full max-w-4xl bg-black/60 rounded-2xl overflow-hidden border border-border/80 shadow-[0_24px_50px_rgba(0,0,0,0.7)] flex items-center justify-center transition-all duration-300"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {duration > 0 ? (
          <Player
            ref={playerRef}
            component={VideoComposition}
            inputProps={{ timeline, background }}
            durationInFrames={durationInFrames}
            fps={fps}
            compositionWidth={width}
            compositionHeight={height}
            style={{ width: "100%", height: "100%" }}
            autoPlay={false}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-card/45 p-6 min-h-[350px]">
            <div className="text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-secondary/30 border border-border/60 flex items-center justify-center text-muted-foreground/60 mx-auto shadow-[inset_0_1px_3px_rgba(255,255,255,0.05)]">
                <Film className="w-6 h-6 text-muted-foreground/50 animate-pulse" />
              </div>
              <p className="text-sm font-bold text-foreground">Timeline is Empty</p>
              <p className="text-xs text-muted-foreground/70 max-w-xs mx-auto leading-relaxed">
                Add video clips, text titles, animations, or backing music from the sidebar library to compose your project.
              </p>
            </div>
          </div>
        )}
      </div>

      {}
      <div className="w-full max-w-4xl space-y-3 bg-card/30 border border-border/40 p-4 rounded-2xl">
        <div
          className="relative group cursor-pointer"
          onMouseMove={handleSliderMouseMove}
          onMouseLeave={() => setHoveredTime(null)}
        >
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.01}
            value={currentTime}
            onChange={handleSeek}
            className="w-full h-1 bg-secondary rounded-full appearance-none cursor-pointer accent-primary relative z-10
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary
              [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(99,102,241,0.8)]
              [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-125"
          />
          {}
          <div
            className="absolute top-1/2 left-0 h-1 bg-gradient-to-r from-primary to-indigo-500 rounded-full -translate-y-1/2 pointer-events-none z-0"
            style={{ width: duration > 0 ? `${(currentTime / duration) * 100}%` : "0%" }}
          />

          {}
          {hoveredTime !== null && duration > 0 && (
            <div
              className="absolute -top-8 bg-card border border-border px-2 py-0.5 rounded text-[9.5px] font-bold font-mono text-foreground shadow-xl -translate-x-1/2 pointer-events-none transition-all duration-75 z-20"
              style={{ left: `${tooltipX}px` }}
            >
              {formatTime(hoveredTime)}
            </div>
          )}
        </div>

        {}
        <div className="flex items-center justify-between">
          {}
          <div className="flex items-center gap-3">
            <button
              onClick={handleToggleMute}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-all cursor-pointer"
              title={volume === 0 ? "Unmute" : "Mute"}
            >
              {volume === 0 ? <VolumeX className="w-4 h-4 text-destructive" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={handleVolumeChange}
              className="w-20 h-1 bg-secondary rounded-full appearance-none cursor-pointer accent-primary
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-muted-foreground"
            />
            <div className="h-4 w-px bg-border/60 mx-1" />
            <div className="text-[11px] font-mono text-muted-foreground/80 font-bold tabular-nums">
              <span className="text-foreground">{formatTime(currentTime)}</span>
              <span className="text-muted-foreground/40 font-medium mx-1.5">/</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {}
          <div className="flex items-center gap-3">
            <button
              onClick={handleSkipBack}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-all cursor-pointer"
              title="Skip back 5s"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={handlePlayPause}
              className="p-3.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 shadow-[0_4px_15px_rgba(99,102,241,0.35)] hover:shadow-[0_4px_22px_rgba(99,102,241,0.65)] hover:scale-105 cursor-pointer flex items-center justify-center"
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-white text-white" /> : <Play className="w-4 h-4 fill-white text-white ml-0.5" />}
            </button>
            <button
              onClick={handleSkipForward}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-all cursor-pointer"
              title="Skip forward 5s"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {}
          <div className="flex items-center gap-2">
            <div className="text-[9.5px] font-black tracking-widest text-muted-foreground/50 border border-border/80 px-2 py-0.5 rounded uppercase font-sans">
              {width}x{height}
            </div>
            <button
              onClick={handleFullscreen}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-all cursor-pointer"
              title="Fullscreen"
            >
              <Maximize className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
