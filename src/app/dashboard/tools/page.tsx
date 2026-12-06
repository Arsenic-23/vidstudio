"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import {
  PLATFORM_EXPORT_PRESETS,
  estimateOutputFileSize,
  estimateScriptPacing,
} from "@/lib/video/specs";
import { estimateProjectCredits } from "@/lib/credits";
import {
  Wrench,
  Calculator,
  Clock,
  HardDrive,
  MonitorPlay,
  Coins,
} from "lucide-react";

export default function StudioToolsPage() {
  const [scriptText, setScriptText] = useState(
    "Teams spend too much time editing repetitive clips by hand. With Vidstudio, you can plan scenes, synthesize narration, match stock footage, and render crisp MP4s in minutes."
  );
  const [wpm, setWpm] = useState(145);
  const [format, setFormat] = useState<"TRADITIONAL" | "AVATAR" | "VEO">("TRADITIONAL");

  const [durationSec, setDurationSec] = useState(60);
  const [videoMbps, setVideoMbps] = useState(10);
  const [audioKbps, setAudioKbps] = useState(192);

  const pacing = useMemo(
    () => estimateScriptPacing(scriptText, wpm),
    [scriptText, wpm]
  );

  const estimatedCredits = useMemo(
    () =>
      estimateProjectCredits({
        format,
        wordCount: pacing.wordCount,
        hasVoice: true,
        hasTheme: true,
      }),
    [format, pacing.wordCount]
  );

  const fileSize = useMemo(
    () => estimateOutputFileSize(durationSec, videoMbps, audioKbps),
    [durationSec, videoMbps, audioKbps]
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
          <Wrench className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-white leading-none">
            Studio Tools & Calculators
          </h1>
          <p className="text-xs text-muted-foreground mt-1.5">
            Plan script pacing, estimate render credits, calculate MP4 file sizes, and check platform specs
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card/30 border border-border/40 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
              Script Pacing & Credit Estimator
            </h2>
          </div>

          <textarea
            rows={5}
            value={scriptText}
            onChange={(e) => setScriptText(e.target.value)}
            placeholder="Paste your narration script here..."
            className="w-full bg-secondary/15 border border-border/40 rounded-lg p-3 text-xs text-white outline-none focus:border-primary/50"
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                Speaking Speed ({wpm} WPM)
              </label>
              <input
                type="range"
                min={100}
                max={200}
                value={wpm}
                onChange={(e) => setWpm(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                Pipeline Mode
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as typeof format)}
                className="w-full bg-secondary/15 border border-border/40 px-3 py-1.5 rounded-lg text-xs text-white outline-none"
              >
                <option value="TRADITIONAL">Traditional</option>
                <option value="AVATAR">AI Avatar</option>
                <option value="VEO">Veo Generative</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded-lg bg-secondary/20 border border-border/30">
              <p className="text-[10px] font-mono text-muted-foreground">Words</p>
              <p className="text-base font-bold text-white">{pacing.wordCount}</p>
            </div>
            <div className="p-3 rounded-lg bg-secondary/20 border border-border/30">
              <p className="text-[10px] font-mono text-muted-foreground">Runtime</p>
              <p className="text-base font-bold text-cyan-400">{pacing.formattedDuration}</p>
            </div>
            <div className="p-3 rounded-lg bg-secondary/20 border border-border/30">
              <p className="text-[10px] font-mono text-muted-foreground">Scenes</p>
              <p className="text-base font-bold text-white">{pacing.recommendedScenes}</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25">
              <p className="text-[10px] font-mono text-amber-400/80 flex items-center gap-1">
                <Coins className="w-3 h-3" /> Credits
              </p>
              <p className="text-base font-bold text-amber-300">{estimatedCredits}</p>
            </div>
          </div>
        </Card>

        <Card className="bg-card/30 border border-border/40 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
              MP4 Bitrate & File Size Calculator
            </h2>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Video Duration</span>
                <span className="font-mono text-white">{durationSec}s</span>
              </div>
              <input
                type="range"
                min={5}
                max={600}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Video Bitrate</span>
                <span className="font-mono text-white">{videoMbps} Mbps</span>
              </div>
              <input
                type="range"
                min={2}
                max={50}
                value={videoMbps}
                onChange={(e) => setVideoMbps(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Audio Bitrate</span>
                <span className="font-mono text-white">{audioKbps} kbps</span>
              </div>
              <input
                type="range"
                min={96}
                max={320}
                step={32}
                value={audioKbps}
                onChange={(e) => setAudioKbps(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-secondary/20 border border-border/40 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <HardDrive className="w-5 h-5 text-emerald-400" />
              <div>
                <p className="text-[10px] font-mono uppercase text-muted-foreground">
                  Estimated Output Size
                </p>
                <p className="text-xl font-extrabold text-white font-mono">
                  {fileSize.formattedSize}
                </p>
              </div>
            </div>
            <div className="text-right text-[11px] font-mono text-muted-foreground">
              <p>Video: {(fileSize.videoBytes / (1024 * 1024)).toFixed(1)} MB</p>
              <p>Audio: {(fileSize.audioBytes / (1024 * 1024)).toFixed(2)} MB</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="bg-card/30 border border-border/40 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MonitorPlay className="w-4 h-4 text-primary" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
            Platform Export Specs & Safe Zones
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PLATFORM_EXPORT_PRESETS.map((preset) => (
            <div
              key={preset.id}
              onClick={() => {
                setVideoMbps(preset.recommendedVideoBitrateMbps);
                setAudioKbps(preset.recommendedAudioBitrateKbps);
              }}
              className="p-4 rounded-xl border border-border/40 bg-secondary/10 hover:border-primary/40 transition-colors cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">{preset.label}</span>
                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-mono">
                  {preset.aspectRatio}
                </span>
              </div>
              <p className="text-[11px] font-mono text-muted-foreground">
                {preset.width}x{preset.height} • {preset.fps}fps • {preset.recommendedVideoBitrateMbps} Mbps
              </p>
              <p className="text-[11px] text-muted-foreground/75 leading-relaxed">
                {preset.safeZoneNote}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
