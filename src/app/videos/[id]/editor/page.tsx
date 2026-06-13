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
  const {
    setClips,
    setDuration,
    setFps,
    setWidth,
    setHeight,
    setAspectRatio,
    setProjectId,
    setIsSaved,
    undo,
    redo,
    fps,
  } = useEditorStore();

  
  useEffect(() => {
    async function loadTimeline() {
      try {
        setProjectId(projectId);
        const res = await fetch(`/api/projects/${projectId}/timeline`);
        if (res.ok) {
          const data = await res.json();
          if (data.timeline) {
            setClips(data.timeline.clips || []);
            setDuration(data.timeline.duration || 0);
            if (data.timeline.fps) setFps(data.timeline.fps);
            if (data.timeline.width) setWidth(data.timeline.width);
            if (data.timeline.height) setHeight(data.timeline.height);
            
            if (data.timeline.width && data.timeline.height) {
              const ratio = data.timeline.width / data.timeline.height;
              if (Math.abs(ratio - 16 / 9) < 0.1) setAspectRatio("16:9");
              else if (Math.abs(ratio - 9 / 16) < 0.1) setAspectRatio("9:16");
              else if (Math.abs(ratio - 1) < 0.1) setAspectRatio("1:1");
              else if (Math.abs(ratio - 4 / 3) < 0.1) setAspectRatio("4:3");
            }
            setIsSaved(true);
          }
        }
      } catch (error) {
        console.error("Failed to load timeline:", error);
      } finally {
        setIsLoading(false);
      }
    }
    loadTimeline();
  }, [projectId, setClips, setDuration, setFps, setWidth, setHeight, setAspectRatio, setProjectId, setIsSaved]);

  
  const saveTimeline = useCallback(async () => {
    const state = useEditorStore.getState();
    try {
      const res = await fetch(`/api/projects/${projectId}/timeline`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clips: state.clips,
          duration: state.duration,
          fps: state.fps,
          width: state.width,
          height: state.height,
        }),
      });
      if (res.ok) {
        setIsSaved(true);
      }
    } catch (error) {
      console.error("Failed to save timeline:", error);
    }
  }, [projectId, setIsSaved]);

  
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const state = useEditorStore.getState();

      
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      
      if ((e.metaKey || e.ctrlKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
      
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        saveTimeline();
      }
      
      if ((e.metaKey || e.ctrlKey) && e.key === "d") {
        e.preventDefault();
        if (state.selectedClipId) {
          state.duplicateClip(state.selectedClipId);
        }
      }
      
      if (e.key === " ") {
        e.preventDefault();
        state.setIsPlaying(!state.isPlaying);
      }
      
      if (e.key === "Delete" || e.key === "Backspace") {
        if (state.selectedClipId) {
          e.preventDefault();
          state.removeClip(state.selectedClipId);
        }
      }
      
      if (e.key === "ArrowLeft" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        const step = e.shiftKey ? 1 : 1 / state.fps;
        state.setCurrentTime(Math.max(0, state.currentTime - step));
      }
      
      if (e.key === "ArrowRight" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        const step = e.shiftKey ? 1 : 1 / state.fps;
        state.setCurrentTime(Math.min(state.duration, state.currentTime + step));
      }
      
      if (e.key === "Home") {
        e.preventDefault();
        state.setCurrentTime(0);
      }
      
      if (e.key === "End") {
        e.preventDefault();
        state.setCurrentTime(state.duration);
      }
    },
    [undo, redo, saveTimeline]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  
  useEffect(() => {
    const interval = setInterval(() => {
      const state = useEditorStore.getState();
      if (!state.isSaved && state.clips.length > 0) {
        saveTimeline();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [saveTimeline]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-10 h-10">
            <div className="absolute inset-0 border-2 border-primary/20 rounded-full" />
            <div className="absolute inset-0 border-2 border-t-primary rounded-full animate-spin" />
          </div>
          <p className="text-xs text-muted-foreground font-medium">Loading editor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden font-sans select-none">
      {}
      <EditorToolbar projectId={projectId} onSave={saveTimeline} />

      {}
      <div className="flex-1 flex overflow-hidden">
        {}
        <EditorSidebar projectId={projectId} />

        {}
        <div className="flex-1 flex flex-col min-w-0">
          <EditorPreview />
        </div>

        {}
        <EditorProperties />
      </div>

      {}
      <EditorTimeline />
    </div>
  );
}
