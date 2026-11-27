"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  parseSubtitleText,
  shiftAndFormatSubtitles,
} from "@/lib/timeline/subtitles";
import {
  Captions,
  Download,
  Clock,
  ArrowRightLeft,
} from "lucide-react";

const SAMPLE_SRT = `1
00:00:00,500 --> 00:00:03,200
Welcome to Vidstudio, your automated video workspace.

2
00:00:03,400 --> 00:00:06,800
Edit timelines, preview assets, and export crisp captions.

3
00:00:07,000 --> 00:00:10,500
Let's ship your next video in record time.
`;

export default function CaptionsConverterPage() {
  const [rawInput, setRawInput] = useState(SAMPLE_SRT);
  const [offsetSec, setOffsetSec] = useState(0);
  const [targetFormat, setTargetFormat] = useState<"srt" | "vtt">("vtt");

  const parsedCues = useMemo(() => parseSubtitleText(rawInput), [rawInput]);
  const outputText = useMemo(
    () => shiftAndFormatSubtitles(parsedCues, offsetSec, targetFormat),
    [parsedCues, offsetSec, targetFormat]
  );

  const handleDownload = () => {
    if (!outputText.trim()) return;
    const blob = new Blob([outputText], {
      type: targetFormat === "srt" ? "application/x-subrip" : "text/vtt",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `converted.${targetFormat}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <Captions className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              SRT / WebVTT Caption Converter
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Parse subtitles, shift cue timings, and convert between .srt and .vtt formats
            </p>
          </div>
        </div>

        <Button
          size="sm"
          disabled={parsedCues.length === 0}
          onClick={handleDownload}
          className="gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download .{targetFormat}</span>
        </Button>
      </div>

      <Card className="bg-card/30 border border-border/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span className="text-muted-foreground">Time Shift (seconds):</span>
            <input
              type="number"
              step="0.5"
              value={offsetSec}
              onChange={(e) => setOffsetSec(Number(e.target.value) || 0)}
              className="w-20 bg-secondary/20 border border-border/50 px-2.5 py-1 rounded-md text-xs text-white font-mono outline-none"
            />
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            Parsed cues: <strong className="text-white">{parsedCues.length}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ArrowRightLeft className="w-3.5 h-3.5 text-muted-foreground" />
          {(["srt", "vtt"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setTargetFormat(fmt)}
              className={`px-3 py-1 rounded-md text-xs font-mono uppercase border cursor-pointer ${
                targetFormat === fmt
                  ? "bg-primary/20 border-primary/40 text-white"
                  : "bg-secondary/20 border-border/40 text-muted-foreground"
              }`}
            >
              .{fmt}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
            Input Subtitles (SRT or VTT)
          </h2>
          <textarea
            rows={14}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            className="w-full bg-secondary/15 border border-border/40 rounded-xl p-3.5 text-xs font-mono text-white outline-none focus:border-primary/50"
          />
        </Card>

        <Card className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white font-mono">
            Converted Output (.{targetFormat})
          </h2>
          <textarea
            rows={14}
            readOnly
            value={outputText}
            className="w-full bg-secondary/10 border border-border/40 rounded-xl p-3.5 text-xs font-mono text-emerald-300 outline-none"
          />
        </Card>
      </div>
    </div>
  );
}
