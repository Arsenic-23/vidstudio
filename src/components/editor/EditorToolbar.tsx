"use client";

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
  Sparkles,
  FileText
} from "lucide-react";

interface EditorToolbarProps {
  projectId: string;
}

export function EditorToolbar({ projectId }: EditorToolbarProps) {
  const router = useRouter();
  const {
    undo,
    redo,
    history,
    setAspectRatio,
    aspectRatio,
    toggleMagneticSnapping,
    magneticSnapping
  } = useEditorStore();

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

  const handleRender = async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/render`, {
        method: "POST",
      });
      if (res.ok) {
        // Automatically redirect to the render queue route
        router.push(`/videos/${projectId}/render`);
      } else {
        alert("Failed to queue render");
      }
    } catch {
      alert("Failed to queue render");
    }
  };

  return (
    <div className="h-14 bg-background border-b border-border flex items-center px-6 gap-3 select-none text-foreground">
      {/* Left - Navigation Back */}
      <Link href="/dashboard" className="p-2 -ml-2 text-muted-foreground hover:text-foreground rounded-lg border border-transparent hover:border-border hover:bg-secondary/40 transition-all">
        <ArrowLeft className="w-4 h-4" />
      </Link>

      <div className="flex items-center gap-2 border-r border-border pr-4 mr-2 pl-1">
        <div className="w-5 h-5 rounded bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center text-white shadow-[0_0_8px_rgba(99,102,241,0.4)]">
          <span className="text-[10px] font-black text-white font-mono leading-none">S</span>
        </div>
        <span className="text-xs font-black text-foreground uppercase tracking-wider">
          Studio
        </span>
      </div>

      {/* Undo/Redo */}
      <div className="flex items-center gap-1.5 border-r border-border pr-4 mr-2">
        <button
          onClick={undo}
          disabled={history.past.length === 0}
          className="p-1.5 rounded-lg border border-transparent hover:border-border hover:bg-secondary/40 disabled:opacity-30 disabled:pointer-events-none text-muted-foreground hover:text-foreground transition-all"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={redo}
          disabled={history.future.length === 0}
          className="p-1.5 rounded-lg border border-transparent hover:border-border hover:bg-secondary/40 disabled:opacity-30 disabled:pointer-events-none text-muted-foreground hover:text-foreground transition-all"
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>

      {/* Aspect Ratio Presets */}
      <div className="flex items-center gap-1.5 border-r border-border pr-4 mr-2">
        {["16:9", "9:16", "1:1", "4:3"].map((ratio) => {
          const Selected = aspectRatio === ratio;
          return (
            <button
              key={ratio}
              onClick={() => setAspectRatio(ratio)}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all ${
                Selected
                  ? "bg-primary/20 border-primary text-primary"
                  : "bg-secondary/20 border-border text-muted-foreground hover:text-foreground hover:border-border/80"
              }`}
            >
              {ratio}
            </button>
          );
        })}
      </div>

      {/* Snapping Trigger */}
      <button
        onClick={toggleMagneticSnapping}
        className={`p-1.5 rounded-lg border transition-all ${
          magneticSnapping
            ? "bg-primary/20 border-primary/50 text-primary"
            : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/40"
        }`}
        title="Magnetic Snapping"
      >
        <Magnet className="w-4 h-4" />
      </button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Export options */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleExportTranscript}
          className="px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground border border-transparent hover:border-border hover:bg-secondary/40 rounded-lg transition-all flex items-center gap-1.5"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Transcript</span>
        </button>
        <button
          onClick={handleExportTemplate}
          className="px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground border border-transparent hover:border-border hover:bg-secondary/40 rounded-lg transition-all flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Template</span>
        </button>
        <Button size="sm" onClick={handleRender} className="h-9 gap-1.5">
          <Cpu className="w-3.5 h-3.5" />
          Render MP4
        </Button>
      </div>
    </div>
  );
}
