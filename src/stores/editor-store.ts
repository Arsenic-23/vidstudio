"use client";

import { create } from "zustand";

export interface EditorClip {
  id: string;
  type: "footage" | "text" | "caption" | "transition" | "animation" | "audio" | "music";
  layer: number;
  start: number;
  end: number;
  duration: number;
  asset?: any;
  text?: any;
  transition?: any;
  animation?: any;
  caption?: any;
  locked?: boolean;
  visible?: boolean;
}

interface EditorHistory {
  past: EditorClip[][];
  future: EditorClip[][];
}

interface EditorState {
  clips: EditorClip[];
  selectedClipId: string | null;
  zoom: number;
  currentTime: number;
  isPlaying: boolean;
  duration: number;
  fps: number;
  width: number;
  height: number;
  aspectRatio: string;
  history: EditorHistory;
  magneticSnapping: boolean;
  showCaptions: boolean;
  background: { type: string; value: string };
  volume: number;
  activeTab: string;
  isSaved: boolean;
  projectId: string | null;

  
  setClips: (clips: EditorClip[]) => void;
  addClip: (clip: EditorClip) => void;
  updateClip: (id: string, updates: Partial<EditorClip>, skipHistory?: boolean) => void;
  removeClip: (id: string) => void;
  selectClip: (id: string | null) => void;
  setZoom: (zoom: number) => void;
  setCurrentTime: (time: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setDuration: (duration: number) => void;
  setAspectRatio: (ratio: string) => void;
  setBackground: (bg: { type: string; value: string }) => void;
  toggleMagneticSnapping: () => void;
  toggleCaptions: () => void;
  setVolume: (volume: number) => void;
  setActiveTab: (tab: string) => void;
  setFps: (fps: number) => void;
  setWidth: (width: number) => void;
  setHeight: (height: number) => void;
  setIsSaved: (saved: boolean) => void;
  setProjectId: (id: string | null) => void;
  markUnsaved: () => void;

  
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;

  
  moveClip: (id: string, newStart: number) => void;
  resizeClip: (id: string, newStart: number, newEnd: number) => void;
  duplicateClip: (id: string) => void;
  splitClip: (id: string, splitTime: number) => void;
  replaceClipAsset: (id: string, asset: any) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  clips: [],
  selectedClipId: null,
  zoom: 1,
  currentTime: 0,
  isPlaying: false,
  duration: 0,
  fps: 30,
  width: 1920,
  height: 1080,
  aspectRatio: "16:9",
  history: { past: [], future: [] },
  magneticSnapping: true,
  showCaptions: true,
  background: { type: "color", value: "#000000" },
  volume: 1,
  activeTab: "footage",
  isSaved: true,
  projectId: null,

  setClips: (clips) => {
    get().pushHistory();
    set({ clips, isSaved: false });
  },
  addClip: (clip) => {
    get().pushHistory();
    set((state) => ({ clips: [...state.clips, clip], isSaved: false }));
  },
  updateClip: (id, updates, skipHistory = false) => {
    if (!skipHistory) {
      get().pushHistory();
    }
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      isSaved: false,
    }));
  },
  removeClip: (id) => {
    get().pushHistory();
    set((state) => ({
      clips: state.clips.filter((c) => c.id !== id),
      selectedClipId: state.selectedClipId === id ? null : state.selectedClipId,
      isSaved: false,
    }));
  },
  selectClip: (id) => set({ selectedClipId: id }),
  setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(10, zoom)) }),
  setCurrentTime: (time) => set({ currentTime: time }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setDuration: (duration) => set({ duration }),
  setAspectRatio: (ratio) => {
    const dimensions: Record<string, { width: number; height: number }> = {
      "16:9": { width: 1920, height: 1080 },
      "9:16": { width: 1080, height: 1920 },
      "1:1": { width: 1080, height: 1080 },
      "4:3": { width: 1440, height: 1080 },
    };
    const dim = dimensions[ratio] || dimensions["16:9"];
    set({ aspectRatio: ratio, width: dim.width, height: dim.height });
  },
  setBackground: (background) => set({ background }),
  toggleMagneticSnapping: () => set((state) => ({ magneticSnapping: !state.magneticSnapping })),
  toggleCaptions: () => set((state) => ({ showCaptions: !state.showCaptions })),
  setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)) }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setFps: (fps) => set({ fps }),
  setWidth: (width) => set({ width }),
  setHeight: (height) => set({ height }),
  setIsSaved: (isSaved) => set({ isSaved }),
  setProjectId: (projectId) => set({ projectId }),
  markUnsaved: () => set({ isSaved: false }),

  undo: () => {
    const { history, clips } = get();
    if (history.past.length === 0) return;
    const previous = history.past[history.past.length - 1];
    set({
      clips: previous,
      history: {
        past: history.past.slice(0, -1),
        future: [clips, ...history.future],
      },
    });
  },
  redo: () => {
    const { history, clips } = get();
    if (history.future.length === 0) return;
    const next = history.future[0];
    set({
      clips: next,
      history: {
        past: [...history.past, clips],
        future: history.future.slice(1),
      },
    });
  },
  pushHistory: () => {
    const { clips, history } = get();
    set({
      history: {
        past: [...history.past.slice(-50), clips], 
        future: [],
      },
    });
  },

  moveClip: (id, newStart) => {
    const { clips, magneticSnapping } = get();
    const clip = clips.find((c) => c.id === id);
    if (!clip) return;

    let finalStart = newStart;

    
    if (magneticSnapping) {
      const snapThreshold = 0.1;
      for (const other of clips) {
        if (other.id === id) continue;
        if (Math.abs(newStart - other.end) < snapThreshold) {
          finalStart = other.end;
          break;
        }
        if (Math.abs(newStart + clip.duration - other.start) < snapThreshold) {
          finalStart = other.start - clip.duration;
          break;
        }
      }
    }

    get().updateClip(id, {
      start: finalStart,
      end: finalStart + clip.duration,
    });
  },
  resizeClip: (id, newStart, newEnd) => {
    get().updateClip(id, {
      start: newStart,
      end: newEnd,
      duration: newEnd - newStart,
    });
  },
  duplicateClip: (id) => {
    const clip = get().clips.find((c) => c.id === id);
    if (!clip) return;
    const newClip = {
      ...clip,
      id: `${clip.id}-copy-${Date.now()}`,
      start: clip.end,
      end: clip.end + clip.duration,
    };
    get().addClip(newClip);
  },
  splitClip: (id, splitTime) => {
    const clips = get().clips;
    const clip = clips.find((c) => c.id === id);
    if (!clip || splitTime <= clip.start || splitTime >= clip.end) return;

    const clip1 = { ...clip, end: splitTime, duration: splitTime - clip.start };
    const clip2 = {
      ...clip,
      id: `${clip.id}-split-${Date.now()}`,
      start: splitTime,
      duration: clip.end - splitTime,
    };

    get().pushHistory();
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? clip1 : c)).concat([clip2]),
    }));
  },
  replaceClipAsset: (id, asset) => {
    get().updateClip(id, { asset });
  },
}));
