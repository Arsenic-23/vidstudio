"use client";

import { useEffect, useCallback, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useEditorStore } from "@/stores/editor-store";
import { EditorTimeline } from "@/components/editor/EditorTimeline";
import { EditorPreview } from "@/components/editor/EditorPreview";
import { EditorSidebar } from "@/components/editor/EditorSidebar";
import { EditorToolbar } from "@/components/editor/EditorToolbar";
import { EditorProperties } from "@/components/editor/EditorProperties";

export default function VideoEditorPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const [isLoading, setIsLoading] = useState(true);
  const { setClips, setDuration, undo, redo } = useEditorStore();

  // Load timeline data
  useEffect(() => {
    async function loadTimeline() {
      try {
        const res = await fetch(`/api/projects/${projectId}/timeline`);
        if (res.ok) {
          const data = await res.json();
          if (data.timeline) {
            setClips(data.timeline.clips || []);
            setDuration(data.timeline.duration || 0);
          }
        }
      } catch (error) {
        console.error("Failed to load timeline:", error);
      } finally {
        setIsLoading(false);
      }
    }
    loadTimeline();
  }, [projectId, setClips, setDuration]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      // Ctrl/Cmd+Z = Undo
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      // Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y = Redo
      if ((e.metaKey || e.ctrlKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
      // Space = Play/Pause
      if (e.key === " ") {
        e.preventDefault();
        useEditorStore.getState().setIsPlaying(!useEditorStore.getState().isPlaying);
      }
      // Delete/Backspace = Remove selected clip
      if (e.key === "Delete" || e.key === "Backspace") {
        const selectedId = useEditorStore.getState().selectedClipId;
        if (selectedId) {
          e.preventDefault();
          useEditorStore.getState().removeClip(selectedId);
        }
      }
    },
    [undo, redo]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 border-2 border-primary/20 rounded-full" />
          <div className="absolute inset-0 border-2 border-t-primary rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden font-sans select-none">
      {/* Top Toolbar */}
      <EditorToolbar projectId={projectId} />

      {/* Main workspace layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Tabbed Library */}
        <EditorSidebar />

        {/* Center Preview Player */}
        <div className="flex-1 flex flex-col min-w-0">
          <EditorPreview />
        </div>

        {/* Right Sidebar - Properties Controller */}
        <EditorProperties />
      </div>

      {/* Bottom Timeline Tracks */}
      <EditorTimeline />
    </div>
  );
}
