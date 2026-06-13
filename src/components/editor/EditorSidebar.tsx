"use client";

import { useState, useRef, useCallback } from "react";
import { useEditorStore } from "@/stores/editor-store";
import {
  Film,
  Type,
  Music,
  Sparkles,
  Upload,
  Subtitles,
  Search,
  Plus,
  Play,
  Image as ImageIcon,
  Heading,
  TextCursorInput,
  Quote,
  Loader2,
  UploadCloud,
  ChevronRight,
} from "lucide-react";


let clipIdCounter = 0;
function nextClipId(prefix: string): string {
  clipIdCounter += 1;
  return `${prefix}-user-${clipIdCounter}`;
}

export function EditorSidebar({ projectId }: { projectId: string }) {
  const { activeTab, setActiveTab, addClip } = useEditorStore();
  const tabs = [
    { id: "footage" as const, label: "Assets", icon: Film },
    { id: "text" as const, label: "Text", icon: Type },
    { id: "audio" as const, label: "Audio", icon: Music },
    { id: "animations" as const, label: "Anim", icon: Sparkles },
    { id: "uploads" as const, label: "Uploads", icon: Upload },
    { id: "captions" as const, label: "Caps", icon: Subtitles },
  ];

  const handleAddTextClip = (content: string, style: string) => {
    const id = nextClipId("text");
    const start = useEditorStore.getState().currentTime;
    addClip({
      id,
      type: "text",
      layer: 1,
      start,
      end: start + 3,
      duration: 3,
      text: {
        content,
        style,
        position: { x: 50, y: 50 },
        fontSize: style === "title" ? 48 : style === "subtitle" ? 32 : 24,
      },
    });
  };

  const handleAddAudioClip = (name: string, url: string, dur: number) => {
    const id = nextClipId("music");
    addClip({
      id,
      type: "music",
      layer: 5,
      start: 0,
      end: dur,
      duration: dur,
      asset: { url, type: "AUDIO", source: "STOCK", name },
    });
  };

  const handleAddFootageClip = (name: string, url: string, dur: number, thumbnail: string, assetType: string = "VIDEO") => {
    const id = nextClipId("footage");
    const start = useEditorStore.getState().currentTime;
    addClip({
      id,
      type: "footage",
      layer: 0,
      start,
      end: start + dur,
      duration: dur,
      asset: { url, type: assetType, source: "STOCK", name, thumbnail },
    });
  };

  return (
    <div className="w-72 bg-background border-r border-border flex flex-col font-sans text-muted-foreground select-none">
      {}
      <div className="grid grid-cols-6 border-b border-border bg-background/90 backdrop-blur-sm sticky top-0 z-10">
        {tabs.map((tab) => {
          const TabIcon = tab.icon;
          const Selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 text-center transition-all flex flex-col items-center justify-center relative cursor-pointer group ${
                Selected
                  ? "text-primary bg-secondary/15"
                  : "text-muted-foreground/60 hover:text-foreground hover:bg-secondary/10"
              }`}
              title={tab.label}
            >
              <TabIcon className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110 ${Selected ? "text-primary" : "text-muted-foreground/60 group-hover:text-foreground"}`} />
              <span className="text-[9px] font-black mt-1.5 tracking-wider uppercase leading-none scale-[0.95]">{tab.label}</span>
              {Selected && (
                <div className="absolute bottom-0 left-1 right-1 h-[2px] rounded-t-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              )}
            </button>
          );
        })}
      </div>

      {}
      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin space-y-4">
        {activeTab === "footage" && <FootagePanel onAdd={handleAddFootageClip} />}
        {activeTab === "text" && <TextPanel onAdd={handleAddTextClip} />}
        {activeTab === "audio" && <AudioPanel onAdd={handleAddAudioClip} />}
        {activeTab === "animations" && <AnimationsPanel />}
        {activeTab === "uploads" && <UploadsPanel onAdd={handleAddFootageClip} />}
        {activeTab === "captions" && <CaptionsPanel projectId={projectId} />}
      </div>
    </div>
  );
}


interface SearchAsset {
  name: string;
  url: string;
  thumbnailUrl: string;
  type: string;
  source: string;
  duration: number | null;
}

function FootagePanel({ onAdd }: { onAdd: (name: string, url: string, duration: number, thumbnail: string, type?: string) => void }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchAsset[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const runSearch = useCallback(async (q: string) => {
    if (!q.trim()) return;
    setIsLoading(true);
    setError("");
    setHasSearched(true);
    try {
      const res = await fetch(`/api/library/search?q=${encodeURIComponent(q)}&kind=all`);
      const data = await res.json();
      if (res.ok) {
        setResults(data.results || []);
      } else {
        setError(data.error || "Search failed");
        setResults([]);
      }
    } catch {
      setError("Search failed");
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(search);
        }}
        className="relative"
      >
        <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted-foreground/50" />
        <input
          placeholder="Search Pexels, Pixabay, Envato…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-9 pl-9 pr-3 py-1.5 rounded-lg border border-border bg-muted/40 text-xs text-foreground outline-none focus:border-primary/80 focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-muted-foreground/40 font-medium"
        />
      </form>

      {isLoading && (
        <div className="flex items-center justify-center py-10 text-muted-foreground/60 gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin" /> Searching sources…
        </div>
      )}

      {error && <p className="text-xs text-destructive px-1">{error}</p>}

      {!isLoading && hasSearched && results.length === 0 && !error && (
        <p className="text-xs text-muted-foreground/60 px-1 py-6 text-center">No results. Try another query.</p>
      )}

      {!isLoading && !hasSearched && (
        <p className="text-[11px] text-muted-foreground/50 px-1 py-6 text-center leading-relaxed">
          Search live stock footage and images across all connected providers, then click to add to your timeline.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        {results.map((clip, i) => (
          <div
            key={`${clip.source}-${i}`}
            onClick={() => onAdd(clip.name, clip.url, clip.duration || 8, clip.thumbnailUrl, clip.type)}
            className="group bg-secondary/15 border border-border/80 rounded-xl p-1.5 cursor-pointer hover:border-primary/50 hover:bg-secondary/40 transition-all duration-300 flex flex-col relative overflow-hidden"
          >
            <div className="aspect-video bg-background/50 rounded-lg overflow-hidden relative">
              {}
              <img
                src={clip.thumbnailUrl}
                alt={clip.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                <div className="p-2 rounded-full bg-primary/20 border border-primary/40 text-primary shadow-[0_0_12px_rgba(99,102,241,0.5)]">
                  <Play className="w-4 h-4 fill-primary/20" />
                </div>
              </div>
              <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/85 text-[8px] text-primary/90 font-black font-mono uppercase">
                {clip.source.replace("_ELEMENTS", "")}
              </div>
              {clip.duration ? (
                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/85 text-[8.5px] text-muted-foreground font-black font-mono">
                  {Math.round(clip.duration)}s
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-between mt-2 px-1">
              <p className="text-[10px] font-bold text-foreground/90 truncate leading-none flex-1 pr-1">{clip.name}</p>
              <Plus className="w-3 h-3 text-muted-foreground/40 group-hover:text-primary transition-colors shrink-0" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


function TextPanel({ onAdd }: { onAdd: (content: string, style: string) => void }) {
  const textStyles = [
    { style: "title", label: "Heading Title", preview: "Add bold titles", icon: Heading, grad: "from-blue-500/20 to-indigo-500/20 text-indigo-400 border-indigo-500/30" },
    { style: "subtitle", label: "Subheading Text", preview: "Add support text", icon: TextCursorInput, grad: "from-purple-500/20 to-fuchsia-500/20 text-purple-400 border-purple-500/30" },
    { style: "stat", label: "Statistic Pill", preview: "100% Impactful", icon: Sparkles, grad: "from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30" },
    { style: "quote", label: "Famous Quote", preview: '"Inspirational words"', icon: Quote, grad: "from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30" },
  ];

  return (
    <div className="space-y-3">
      <p className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest px-1">Text Overlays</p>
      <div className="space-y-2">
        {textStyles.map((item) => {
          const TextIcon = item.icon;
          return (
            <button
              key={item.style}
              onClick={() => onAdd(item.preview, item.style)}
              className="group w-full p-3 bg-secondary/15 border border-border/80 rounded-xl text-left hover:border-primary/50 hover:bg-secondary/35 transition-all duration-200 flex items-center gap-3 cursor-pointer"
            >
              <div className={`p-2 rounded-lg bg-gradient-to-tr border ${item.grad} group-hover:brightness-110 transition-all`}>
                <TextIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground leading-none">{item.label}</p>
                <p className="text-[10.5px] text-muted-foreground/60 mt-1.5 leading-none truncate font-medium">{item.preview}</p>
              </div>
              <Plus className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-primary transition-colors" />
            </button>
          );
        })}
      </div>
    </div>
  );
}


function AudioPanel({ onAdd }: { onAdd: (name: string, url: string, duration: number) => void }) {
  const [search, setSearch] = useState("");

  const tracks = [
    { id: "m1", name: "Dreamy Ambient", genre: "Ambient", duration: 120, url: "https://assets.mixkit.co/music/preview/mixkit-dreaming-big-31.mp3" },
    { id: "m2", name: "Tech Corporate", genre: "Corporate", duration: 90, url: "https://assets.mixkit.co/music/preview/mixkit-tech-house-vibes-130.mp3" },
    { id: "m3", name: "Sleepy Cat", genre: "Lo-Fi", duration: 150, url: "https://assets.mixkit.co/music/preview/mixkit-sleepy-cat-135.mp3" },
    { id: "m4", name: "Hip Hop Moose", genre: "Hip-Hop", duration: 100, url: "https://assets.mixkit.co/music/preview/mixkit-hip-hop-moose-32.mp3" },
  ];

  const sfx = [
    { id: "sfx1", name: "Swoosh", category: "Transition", url: "https://assets.mixkit.co/sfx/preview/mixkit-fast-small-sweep-transition-166.mp3" },
    { id: "sfx2", name: "Impact Hit", category: "Hit", url: "https://assets.mixkit.co/sfx/preview/mixkit-cinematic-impact-bass-718.mp3" },
    { id: "sfx3", name: "UI Click", category: "UI", url: "https://assets.mixkit.co/sfx/preview/mixkit-select-click-1109.mp3" },
    { id: "sfx4", name: "Notification", category: "Alert", url: "https://assets.mixkit.co/sfx/preview/mixkit-software-interface-back-2575.mp3" },
  ];

  const formatDuration = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const filteredTracks = tracks.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted-foreground/50" />
        <input
          placeholder="Search music & sound effects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-9 pl-9 pr-3 py-1.5 rounded-lg border border-border bg-muted/40 text-xs text-foreground outline-none focus:border-primary/80 focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-muted-foreground/40 font-medium"
        />
      </div>

      <div className="space-y-4">
        <div>
          <p className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest mb-2 px-1">Music Tracks</p>
          <div className="space-y-2">
            {filteredTracks.map((track) => (
              <button
                key={track.id}
                onClick={() => onAdd(track.name, track.url, track.duration)}
                className="group w-full p-2.5 bg-secondary/15 border border-border/80 rounded-xl text-left hover:border-primary/50 hover:bg-secondary/35 transition-all duration-200 flex items-center gap-3 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-background border border-border flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors shrink-0 relative overflow-hidden">
                  <Music className="w-3.5 h-3.5 text-muted-foreground/75" />
                  {}
                  <div className="absolute inset-0 bg-primary/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-0.5">
                    <span className="w-0.5 h-3 bg-primary rounded-full animate-pulse" />
                    <span className="w-0.5 h-4 bg-primary rounded-full animate-pulse delay-75" />
                    <span className="w-0.5 h-2.5 bg-primary rounded-full animate-pulse delay-150" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-foreground truncate leading-none">{track.name}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1 leading-none font-medium">{track.genre}</p>
                </div>
                <span className="text-[10px] text-muted-foreground/50 font-black font-mono pr-1">{formatDuration(track.duration)}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest mb-2 px-1">SFX</p>
          <div className="grid grid-cols-2 gap-2">
            {sfx.map((s) => (
              <button
                key={s.id}
                onClick={() => onAdd(s.name, s.url, 2)}
                className="group p-2.5 bg-secondary/15 border border-border/80 rounded-xl text-left hover:border-primary/50 hover:bg-secondary/35 transition-all duration-200 flex flex-col justify-between cursor-pointer"
              >
                <p className="text-xs font-bold text-foreground truncate leading-none w-full">{s.name}</p>
                <div className="flex items-center justify-between w-full mt-2.5">
                  <span className="text-[9px] text-muted-foreground/50 font-black uppercase tracking-wider leading-none font-sans">{s.category}</span>
                  <Plus className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-primary transition-colors" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


function AnimationsPanel() {
  const { addClip } = useEditorStore();

  const animations = [
    { id: "fade-in", name: "Fade In", category: "Entrances", icon: Sparkles, grad: "from-fuchsia-500/20 to-pink-500/20 text-fuchsia-400 border-fuchsia-500/30" },
    { id: "slide-up", name: "Slide Up", category: "Entrances", icon: ChevronRight, grad: "from-blue-500/20 to-teal-500/20 text-blue-400 border-blue-500/30" },
    { id: "ken-burns-zoom", name: "Ken Burns Zoom", category: "Motion", icon: Film, grad: "from-violet-500/20 to-indigo-500/20 text-violet-400 border-violet-500/30" },
  ];

  const handleAddAnimation = (templateId: string) => {
    const start = useEditorStore.getState().currentTime;
    addClip({
      id: nextClipId("animation"),
      type: "animation",
      layer: 4,
      start,
      end: start + 2,
      duration: 2,
      animation: {
        templateId,
        params: templateId === "ken-burns-zoom" ? { startScale: 1, endScale: 1.2 } : {},
      },
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest px-1">Animations</p>
      <div className="space-y-2">
        {animations.map((anim) => {
          const AnimIcon = anim.icon;
          return (
            <button
              key={anim.id}
              onClick={() => handleAddAnimation(anim.id)}
              className="group w-full p-3 bg-secondary/15 border border-border/80 rounded-xl text-left hover:border-primary/50 hover:bg-secondary/35 transition-all duration-200 flex items-center gap-3.5 cursor-pointer"
            >
              <div className={`p-2 rounded-lg bg-gradient-to-tr border ${anim.grad} group-hover:brightness-110 transition-all`}>
                <AnimIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground leading-none">{anim.name}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-1.5 leading-none font-medium">{anim.category}</p>
              </div>
              <Plus className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-primary transition-colors" />
            </button>
          );
        })}
      </div>
    </div>
  );
}


function UploadsPanel({ onAdd }: { onAdd: (name: string, url: string, dur: number, thumb: string, type?: string) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<Array<{ name: string; url: string; type: string; uploading?: boolean; error?: boolean }>>([]);
  const [isDragActive, setIsDragActive] = useState(false);

  const uploadFile = useCallback(async (file: File) => {
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    const kind = isVideo ? "VIDEO" : isImage ? "IMAGE" : "AUDIO";
    const uploadType = isVideo ? "video" : isImage ? "image" : "audio";

    
    const placeholder = { name: file.name, url: "", type: kind, uploading: true };
    setUploads((prev) => [...prev, placeholder]);

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("type", uploadType);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      
      setUploads((prev) =>
        prev.map((u) => (u === placeholder ? { name: file.name, url: data.url, type: kind } : u))
      );
    } catch {
      setUploads((prev) => prev.map((u) => (u === placeholder ? { ...u, uploading: false, error: true } : u)));
    }
  }, []);

  const handleFileSelect = useCallback(
    (files: FileList | null) => {
      if (!files) return;
      Array.from(files).forEach((file) => void uploadFile(file));
    },
    [uploadFile]
  );

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setIsDragActive(true);
    else if (e.type === "dragleave") setIsDragActive(false);
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);
      handleFileSelect(e.dataTransfer.files);
    },
    [handleFileSelect]
  );

  return (
    <div className="space-y-4">
      <div
        className={`border-2 border-dashed rounded-xl p-6 text-center transition-all duration-300 cursor-pointer group select-none ${
          isDragActive
            ? "border-primary bg-primary/10 scale-[0.98] shadow-[0_0_15px_rgba(99,102,241,0.25)]"
            : "border-border/80 bg-card/10 hover:border-primary/40 hover:bg-secondary/10"
        }`}
        onClick={() => fileInputRef.current?.click()}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
      >
        <UploadCloud
          className={`w-8 h-8 mx-auto transition-transform duration-300 mb-2 ${
            isDragActive ? "text-primary scale-110" : "text-muted-foreground/50 group-hover:text-primary"
          }`}
        />
        <p className="text-xs font-bold text-foreground">
          {isDragActive ? "Drop files to Upload" : "Drop files here or click"}
        </p>
        <p className="text-[10px] text-muted-foreground/50 mt-1.5 font-medium">MP4, PNG, JPG, MP3 · uploaded to your library</p>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,image/*,audio/*"
          multiple
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files)}
        />
      </div>

      {uploads.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest px-1">
            Uploaded Assets ({uploads.length})
          </p>
          <div className="space-y-2">
            {uploads.map((file, i) => (
              <button
                key={i}
                disabled={file.uploading || file.error || !file.url}
                onClick={() => file.url && onAdd(file.name, file.url, 5, "", file.type)}
                className="group w-full p-2.5 bg-secondary/15 border border-border/80 rounded-xl text-left hover:border-primary/50 hover:bg-secondary/35 transition-all duration-200 flex items-center gap-3 cursor-pointer disabled:opacity-50 disabled:cursor-default"
              >
                <div className="w-8 h-8 rounded-lg bg-background border border-border flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors shrink-0">
                  {file.uploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : file.type === "VIDEO" ? (
                    <Film className="w-3.5 h-3.5" />
                  ) : file.type === "IMAGE" ? (
                    <ImageIcon className="w-3.5 h-3.5" />
                  ) : (
                    <Music className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-foreground truncate leading-none">{file.name}</p>
                  <p className="text-[9.5px] text-muted-foreground/50 mt-1 leading-none font-bold uppercase tracking-wider">
                    {file.error ? "Upload failed" : file.uploading ? "Uploading…" : file.type}
                  </p>
                </div>
                {!file.uploading && !file.error && (
                  <Plus className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-primary transition-colors" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


function CaptionsPanel({ projectId }: { projectId: string }) {
  const { clips, toggleCaptions, showCaptions, setClips } = useEditorStore();
  const [isGenerating, setIsGenerating] = useState(false);
  const captionClips = clips.filter((c) => c.type === "caption");

  const handleAutoGenerate = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/narrate`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        const wordTimings: Array<{ word: string; start: number; end: number }> = data.wordTimings || [];
        const groupSize = 6;
        const newCaptions = [];
        for (let i = 0; i < wordTimings.length; i += groupSize) {
          const groupWords = wordTimings.slice(i, i + groupSize);
          if (groupWords.length === 0) continue;
          newCaptions.push({
            id: `caption-${i / groupSize}`,
            type: "caption" as const,
            layer: 2,
            start: groupWords[0].start,
            end: groupWords[groupWords.length - 1].end,
            duration: groupWords[groupWords.length - 1].end - groupWords[0].start,
            caption: { words: groupWords, style: "default" },
          });
        }
        
        const current = useEditorStore.getState().clips;
        const withoutCaptions = current.filter((c) => c.type !== "caption");
        setClips([...withoutCaptions, ...newCaptions]);
      }
    } catch (error) {
      console.error("Failed to generate captions:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest">Subtitles</span>
        <button
          onClick={toggleCaptions}
          className={`px-3 py-1 text-[9.5px] font-bold rounded-lg border transition-all cursor-pointer ${
            showCaptions
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.15)]"
              : "bg-secondary border border-border text-muted-foreground/60 hover:text-foreground"
          }`}
        >
          {showCaptions ? "VISIBLE" : "HIDDEN"}
        </button>
      </div>

      <div className="space-y-2">
        <button
          onClick={handleAutoGenerate}
          disabled={isGenerating}
          className="w-full p-3.5 bg-primary/10 border border-primary/30 rounded-xl text-left hover:bg-primary/20 transition-all flex items-center gap-3.5 disabled:opacity-50 cursor-pointer group"
        >
          {isGenerating ? (
            <Loader2 className="w-4.5 h-4.5 text-primary animate-spin" />
          ) : (
            <Subtitles className="w-4.5 h-4.5 text-primary group-hover:scale-110 transition-transform" />
          )}
          <div>
            <p className="text-xs font-bold text-primary leading-none">
              {isGenerating ? "Transcribing Voice..." : "Auto Transcribe Video"}
            </p>
            <p className="text-[10px] text-muted-foreground/60 mt-1.5 leading-none font-medium">Extract word-level captions from narration</p>
          </div>
        </button>
      </div>

      {captionClips.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest px-1">
            Caption Segments ({captionClips.length})
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
            {captionClips.slice(0, 20).map((clip) => (
              <div
                key={clip.id}
                className="p-3 bg-secondary/20 border border-border/80 rounded-xl text-[10.5px] text-muted-foreground leading-relaxed font-mono cursor-pointer hover:border-primary/40 hover:bg-secondary/40 transition-colors"
                onClick={() => {
                  useEditorStore.getState().selectClip(clip.id);
                  useEditorStore.getState().setCurrentTime(clip.start);
                }}
              >
                <span className="text-[8.5px] text-primary/80 font-black block mb-1 font-sans">
                  {clip.start.toFixed(2)}s → {clip.end.toFixed(2)}s
                </span>
                {clip.caption?.words?.map((w: { word: string }) => w.word).join(" ") || "..."}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
