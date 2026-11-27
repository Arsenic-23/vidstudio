"use client";

import { useState } from "react";
import { useEditorStore } from "@/stores/editor-store";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Magnet,
  Download,
  Cpu,
  FileText,
  Save,
  Check,
  Loader2,
  Captions,
} from "lucide-react";
import { generateSrt, generateVtt } from "@/lib/timeline/subtitles";

interface EditorToolbarProps {
  projectId: string;
  onSave: () => Promise<void>;
}

export function EditorToolbar({ projectId, onSave }: EditorToolbarProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const {
    undo,
    redo,
    history,
    setAspectRatio,
    aspectRatio,
    toggleMagneticSnapping,
    magneticSnapping,
    isSaved,
  } = useEditorStore();

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave();
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportTranscript = async () => {
    const clips = useEditorStore.getState().clips;
    const textClips = clips.filter((c) => c.type === "caption" || c.type === "text");
    const transcript = textClips
      .sort((a, b) => a.start - b.start)
      .map((c) => c.caption?.words?.map((w: any) => w.word).join(" ") || c.text?.content || "")
      .join("\n");

    const blob = new Blob([transcript], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transcript.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportTemplate = async () => {
    const state = useEditorStore.getState();
    const template = {
      clips: state.clips,
      duration: state.duration,
      fps: state.fps,
      width: state.width,
      height: state.height,
      background: state.background,
    };
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSubtitles = (format: "srt" | "vtt") => {
    const clips = useEditorStore.getState().clips;
    const content =
      format === "srt"
        ? generateSrt(clips, { includeTextOverlays: true })
        : generateVtt(clips, { includeTextOverlays: true });
    if (!content.trim()) {
      alert("No captions or text clips available to export.");
      return;
    }
    const blob = new Blob([content], {
      type: format === "srt" ? "application/x-subrip" : "text/vtt",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `subtitles.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRender = async () => {
    
    await handleSave();
    try {
      const res = await fetch(`/api/projects/${projectId}/render`, {
        method: "POST",
      });
      if (res.ok) {
        router.push(`/videos/${projectId}/render`);
      } else {
        alert("Failed to queue render");
      }
    } catch {
      alert("Failed to queue render");
    }
  };

  return (
    <div className="h-14 bg-background/80 backdrop-blur-md border-b border-border flex items-center px-6 gap-3 select-none text-foreground sticky top-0 z-40">
      {}
      <Link
        href="/dashboard"
        className="p-2 -ml-1 text-muted-foreground hover:text-foreground rounded-lg border border-border/40 hover:border-border bg-secondary/20 hover:bg-secondary/60 transition-all duration-200 cursor-pointer"
        title="Back to Dashboard"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
      </Link>

      <div className="flex items-center gap-2 border-r border-border/60 pr-4 mr-2 pl-1">
        <div className="w-5 h-5 rounded bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center text-white shadow-[0_0_8px_rgba(99,102,241,0.4)]">
          <span className="text-[10px] font-black text-white font-mono leading-none">S</span>
        </div>
        <span className="text-[11px] font-extrabold text-foreground uppercase tracking-wider">
          Studio
        </span>
      </div>

      {}
      <div className="flex items-center gap-1.5 border-r border-border/60 pr-4 mr-2">
        <button
          onClick={undo}
          disabled={history.past.length === 0}
          className="p-1.5 rounded-lg border border-border/30 bg-secondary/15 hover:bg-secondary/50 disabled:opacity-20 disabled:pointer-events-none text-muted-foreground hover:text-foreground transition-all cursor-pointer"
          title="Undo (⌘Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={redo}
          disabled={history.future.length === 0}
          className="p-1.5 rounded-lg border border-border/30 bg-secondary/15 hover:bg-secondary/50 disabled:opacity-20 disabled:pointer-events-none text-muted-foreground hover:text-foreground transition-all cursor-pointer"
          title="Redo (⌘⇧Z)"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {}
      <div className="flex items-center bg-secondary/35 border border-border/55 p-0.5 rounded-lg gap-0.5 mr-2">
        {["16:9", "9:16", "1:1", "4:3"].map((ratio) => {
          const Selected = aspectRatio === ratio;
          return (
            <button
              key={ratio}
              onClick={() => setAspectRatio(ratio)}
              className={`px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider rounded-md transition-all duration-200 cursor-pointer ${
                Selected
                  ? "bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(99,102,241,0.35)] border border-primary/50"
                  : "border border-transparent text-muted-foreground/80 hover:text-foreground hover:bg-secondary/50"
              }`}
            >
              {ratio}
            </button>
          );
        })}
      </div>

      {}
      <button
        onClick={toggleMagneticSnapping}
        className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
          magneticSnapping
            ? "bg-primary/15 border-primary/40 text-primary shadow-[0_0_10px_rgba(99,102,241,0.15)]"
            : "border-border/30 bg-secondary/10 text-muted-foreground hover:text-foreground hover:bg-secondary/40"
        }`}
        title="Magnetic Snapping"
      >
        <Magnet className="w-3.5 h-3.5" />
      </button>

      {}
      <div className="flex items-center ml-2">
        {isSaved ? (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-black text-emerald-400 font-sans tracking-wider">
            <span className="w-1 h-1 rounded-full bg-emerald-400" />
            SAVED
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-[9px] font-black text-amber-400 font-sans tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            UNSAVED
          </div>
        )}
      </div>

      {}
      <div className="flex-1" />

      {}
      <div className="flex items-center gap-2">
        <button
          onClick={handleSave}
          disabled={isSaving || isSaved}
          className="px-3.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground border border-border bg-secondary/20 hover:bg-secondary/50 rounded-lg transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          title="Save Timeline (⌘S)"
        >
          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>Save</span>
        </button>
        <button
          onClick={handleExportTranscript}
          className="px-3.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground border border-border bg-secondary/20 hover:bg-secondary/50 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
          title="Export Script Transcript"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Transcript</span>
        </button>
        <button
          onClick={() => handleExportSubtitles("srt")}
          className="px-3 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground border border-border bg-secondary/20 hover:bg-secondary/50 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
          title="Export SubRip (.srt) Subtitles"
        >
          <Captions className="w-3.5 h-3.5" />
          <span>SRT</span>
        </button>
        <button
          onClick={() => handleExportSubtitles("vtt")}
          className="px-3 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground border border-border bg-secondary/20 hover:bg-secondary/50 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
          title="Export WebVTT (.vtt) Subtitles"
        >
          <Captions className="w-3.5 h-3.5" />
          <span>VTT</span>
        </button>
        <button
          onClick={handleExportTemplate}
          className="px-3.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground border border-border bg-secondary/20 hover:bg-secondary/50 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
          title="Export Timeline JSON Template"
        >
          <Download className="w-3.5 h-3.5" />
          <span>JSON</span>
        </button>
        <Button
          size="sm"
          onClick={handleRender}
          className="h-8.5 px-4 gap-1.5 text-[11px] font-bold bg-gradient-to-r from-indigo-600 via-primary to-violet-600 hover:shadow-[0_0_15px_rgba(99,102,241,0.4)] border border-primary/40 text-white rounded-lg transition-all duration-200 cursor-pointer"
        >
          <Cpu className="w-3.5 h-3.5" />
          Render Video
        </Button>
      </div>
    </div>
  );
}
