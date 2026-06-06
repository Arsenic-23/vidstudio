"use client";

import { useState } from "react";
import { useEditorStore } from "@/stores/editor-store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
  Scissors,
  Layers,
  ChevronRight,
  UploadCloud,
  Heading,
  TextCursorInput,
  Quote,
  Smile
} from "lucide-react";

type SidebarTab = "footage" | "text" | "audio" | "animations" | "uploads" | "captions";

export function EditorSidebar() {
  const [activeTab, setActiveTab] = useState<SidebarTab>("footage");
  const { addClip, duration } = useEditorStore();

  const tabs = [
    { id: "footage" as const, label: "Assets", icon: Film },
    { id: "text" as const, label: "Text", icon: Type },
    { id: "audio" as const, label: "Audio", icon: Music },
    { id: "animations" as const, label: "Anim", icon: Sparkles },
    { id: "uploads" as const, label: "Uploads", icon: Upload },
    { id: "captions" as const, label: "Caps", icon: Subtitles },
  ];

  const handleAddTextClip = (content: string, style: string) => {
    const id = `text-${Date.now()}`;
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

  const handleAddAudioClip = (name: string, url: string) => {
    const id = `music-${Date.now()}`;
    addClip({
      id,
      type: "music",
      layer: 4,
      start: 0,
      end: duration || 10,
      duration: duration || 10,
      asset: { url, type: "AUDIO", source: "STOCK", name },
    });
  };

  const handleAddFootageClip = (name: string, url: string, dur: number, thumbnail: string) => {
    const id = `footage-${Date.now()}`;
    const start = useEditorStore.getState().currentTime;
    addClip({
      id,
      type: "footage",
      layer: 0,
      start,
      end: start + dur,
      duration: dur,
      asset: { url, type: "VIDEO", source: "STOCK", name, thumbnail },
    });
  };

  return (
    <div className="w-76 bg-background border-r border-border flex flex-col font-sans text-muted-foreground">
      {/* Tabs list */}
      <div className="grid grid-cols-6 border-b border-border bg-background/80">
        {tabs.map((tab) => {
          const TabIcon = tab.icon;
          const Selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 text-center transition-all flex flex-col items-center justify-center relative cursor-pointer ${
                Selected
                  ? "text-primary bg-secondary/25"
                  : "text-muted-foreground/70 hover:text-foreground hover:bg-secondary/10"
              }`}
              title={tab.label}
            >
              <TabIcon className="w-3.5 h-3.5 transition-colors" />
              <span className="text-[9px] font-semibold mt-1 leading-none">{tab.label}</span>
              {Selected && (
                <div className="absolute bottom-0 left-2 right-2 h-[1.5px] rounded-t bg-primary shadow-[0_-1px_4px_rgba(99,102,241,0.5)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab components */}
      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
        {activeTab === "footage" && <FootagePanel onAdd={handleAddFootageClip} />}
        {activeTab === "text" && <TextPanel onAdd={handleAddTextClip} />}
        {activeTab === "audio" && <AudioPanel onAdd={handleAddAudioClip} />}
        {activeTab === "animations" && <AnimationsPanel />}
        {activeTab === "uploads" && <UploadsPanel />}
        {activeTab === "captions" && <CaptionsPanel />}
      </div>
    </div>
  );
}

function FootagePanel({ onAdd }: { onAdd: (name: string, url: string, duration: number, thumbnail: string) => void }) {
  const [search, setSearch] = useState("");

  const stockClips = [
    { id: "s1", name: "City Aerial", thumbnail: "🏙️", duration: 10, url: "/video/stock-city.mp4" },
    { id: "s2", name: "Nature Forest", thumbnail: "🌲", duration: 15, url: "/video/stock-forest.mp4" },
    { id: "s3", name: "Ocean Waves", thumbnail: "🌊", duration: 12, url: "/video/stock-ocean.mp4" },
    { id: "s4", name: "Traffic Night", thumbnail: "🚗", duration: 8, url: "/video/stock-traffic.mp4" },
    { id: "s5", name: "People Walking", thumbnail: "🚶", duration: 10, url: "/video/stock-people.mp4" },
    { id: "s6", name: "Technology Lab", thumbnail: "💻", duration: 12, url: "/video/stock-tech.mp4" },
  ];

  const filtered = stockClips.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground/60" />
        <input
          placeholder="Search stock footage..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-9 pl-8 pr-3 py-1.5 rounded-lg border border-border bg-muted text-xs text-foreground outline-none focus:border-primary transition-all placeholder:text-muted-foreground/50"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {filtered.map((clip) => (
          <div
            key={clip.id}
            onClick={() => onAdd(clip.name, clip.url, clip.duration, clip.thumbnail)}
            className="group bg-secondary/20 border border-border rounded-xl p-2 cursor-pointer hover:border-border/80 hover:bg-secondary/40 transition-all flex flex-col justify-between"
          >
            <div className="aspect-video bg-background rounded-lg flex items-center justify-center text-2xl mb-2 relative group-hover:shadow-[0_0_10px_rgba(99,102,241,0.1)] transition-all">
              {clip.thumbnail}
              <div className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/60 text-[9px] text-muted-foreground font-mono">
                {clip.duration}s
              </div>
            </div>
            <p className="text-[10.5px] font-bold text-foreground truncate leading-none px-1">{clip.name}</p>
            <div className="flex items-center justify-between mt-2 px-1">
              <span className="text-[9px] text-muted-foreground/60 font-medium uppercase tracking-wider font-mono">Stock</span>
              <Plus className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TextPanel({ onAdd }: { onAdd: (content: string, style: string) => void }) {
  const textStyles = [
    { style: "title", label: "Heading Title", preview: "Add bold titles", icon: Heading },
    { style: "subtitle", label: "Subheading Text", preview: "Add support text", icon: TextCursorInput },
    { style: "stat", label: "Statistic Pill", preview: "100% Impactful", icon: Sparkles },
    { style: "quote", label: "Famous Quote", preview: '"Inspirational words"', icon: Quote },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {textStyles.map((item) => {
          const TextIcon = item.icon;
          return (
            <button
              key={item.style}
              onClick={() => onAdd(item.preview, item.style)}
              className="group w-full p-3 bg-secondary/20 border border-border rounded-xl text-left hover:border-border/80 hover:bg-secondary/40 transition-all flex items-center gap-3"
            >
              <div className="p-2 rounded-lg bg-background border border-border text-muted-foreground group-hover:text-primary transition-colors">
                <TextIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white leading-none">{item.label}</p>
                <p className="text-[10.5px] text-muted-foreground/60 mt-1 leading-none truncate">{item.preview}</p>
              </div>
              <Plus className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-primary transition-colors" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AudioPanel({ onAdd }: { onAdd: (name: string, url: string) => void }) {
  const [search, setSearch] = useState("");

  const tracks = [
    { id: "m1", name: "Cinematic Epic", genre: "Ambient", duration: "3:45" },
    { id: "m2", name: "Upbeat Corporate", genre: "Pop", duration: "2:55" },
    { id: "m3", name: "Lo-Fi Coffee beats", genre: "Lo-Fi", duration: "4:00" },
  ];

  const sfx = [
    { id: "sfx1", name: "Whoosh Transition", category: "Transition" },
    { id: "sfx2", name: "Deep Impact Hit", category: "Hit" },
    { id: "sfx3", name: "UI Digital Click", category: "UI" },
  ];

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground/60" />
        <input
          placeholder="Search audio library..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-9 pl-8 pr-3 py-1.5 rounded-lg border border-border bg-muted text-xs text-foreground outline-none focus:border-primary transition-all placeholder:text-muted-foreground/50"
        />
      </div>

      <div className="space-y-3.5">
        <div>
          <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest mb-2 px-1">Music Tracks</p>
          <div className="space-y-1.5">
            {tracks.map((track) => (
              <button
                key={track.id}
                onClick={() => onAdd(track.name, `/audio/music/${track.id}.mp3`)}
                className="group w-full p-2.5 bg-secondary/20 border border-border rounded-xl text-left hover:border-border/80 hover:bg-secondary/40 transition-all flex items-center gap-3"
              >
                <div className="w-8 h-8 rounded-lg bg-background border border-border flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                  <Music className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-white truncate leading-none">{track.name}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1 leading-none">{track.genre}</p>
                </div>
                <span className="text-[10px] text-muted-foreground/60 font-mono pr-1">{track.duration}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest mb-2 px-1">Sound Effects</p>
          <div className="grid grid-cols-2 gap-2">
            {sfx.map((s) => (
              <button
                key={s.id}
                className="group p-2.5 bg-secondary/20 border border-border rounded-xl text-left hover:border-border/80 hover:bg-secondary/40 transition-all flex flex-col justify-between"
              >
                <p className="text-xs font-bold text-white truncate leading-none w-full">{s.name}</p>
                <div className="flex items-center justify-between w-full mt-2">
                  <span className="text-[9px] text-muted-foreground/60 font-mono leading-none">{s.category}</span>
                  <Plus className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-primary transition-colors" />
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
  const categories = [
    { name: "Entrances Reveals", count: 30, icon: Sparkles },
    { name: "Dynamic Exits", count: 15, icon: Scissors },
    { name: "Keyframe Emphasis", count: 10, icon: Layers },
    { name: "Motion Transitions", count: 30, icon: ChevronRight },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {categories.map((cat) => {
          const AnimIcon = cat.icon;
          return (
            <button
              key={cat.name}
              className="group w-full p-3 bg-secondary/20 border border-border rounded-xl text-left hover:border-border/80 hover:bg-secondary/40 transition-all flex items-center gap-3.5"
            >
              <div className="p-2 rounded-lg bg-background border border-border text-muted-foreground group-hover:text-primary transition-colors">
                <AnimIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white leading-none">{cat.name}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-1 leading-none">{cat.count} templates available</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground/40" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function UploadsPanel() {
  return (
    <div className="space-y-4">
      <div className="border border-dashed border-border bg-card/20 rounded-xl p-5 text-center hover:border-border/80 hover:bg-secondary/10 transition-all cursor-pointer group">
        <UploadCloud className="w-8 h-8 mx-auto text-muted-foreground/60 group-hover:text-primary transition-colors mb-2" />
        <p className="text-xs font-bold text-foreground">Drag files here</p>
        <p className="text-[10px] text-muted-foreground/60 mt-1.5">Or browse to upload MP4, PNG, JPG, MP3</p>
      </div>

      <div className="space-y-2">
        <button className="w-full p-3 bg-secondary/20 border border-border rounded-xl text-left hover:border-border/80 hover:bg-secondary/40 transition-all flex items-center gap-3">
          <Film className="w-4.5 h-4.5 text-primary" />
          <div>
            <p className="text-xs font-bold text-white leading-none">Upload Local Video</p>
            <p className="text-[9px] text-muted-foreground/60 mt-1 leading-none">Support MP4, MOV, WebM</p>
          </div>
        </button>
        <button className="w-full p-3 bg-secondary/20 border border-border rounded-xl text-left hover:border-border/80 hover:bg-secondary/40 transition-all flex items-center gap-3">
          <Upload className="w-4.5 h-4.5 text-primary" />
          <div>
            <p className="text-xs font-bold text-white leading-none">Upload Local Image</p>
            <p className="text-[9px] text-muted-foreground/60 mt-1 leading-none">Support PNG, JPG, SVG</p>
          </div>
        </button>
      </div>
    </div>
  );
}

function CaptionsPanel() {
  const { clips, toggleCaptions, showCaptions } = useEditorStore();
  const captionClips = clips.filter((c) => c.type === "caption");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest">Subtitles</span>
        <button
          onClick={toggleCaptions}
          className={`px-2 py-0.5 text-[10px] font-bold rounded-lg border transition-all ${
            showCaptions
              ? "bg-emerald-950/20 border-emerald-900/40 text-emerald-400"
              : "bg-secondary border border-border text-muted-foreground/60"
          }`}
        >
          {showCaptions ? "Enabled" : "Disabled"}
        </button>
      </div>

      <div className="space-y-2">
        <button className="w-full p-3 bg-primary/10 border border-primary/30 rounded-xl text-left hover:bg-primary/20 transition-all flex items-center gap-3">
          <Subtitles className="w-4.5 h-4.5 text-primary" />
          <div>
            <p className="text-xs font-bold text-primary leading-none">Auto Generate Captions</p>
            <p className="text-[10px] text-muted-foreground/60 mt-1 leading-none">Transcribe AI narrator voice</p>
          </div>
        </button>

        <button className="w-full p-3 bg-secondary/20 border border-border rounded-xl text-left hover:border-border/80 hover:bg-secondary/40 transition-all flex items-center gap-3">
          <Upload className="w-4.5 h-4.5 text-muted-foreground" />
          <div>
            <p className="text-xs font-bold text-white leading-none">Upload SRT / VTT</p>
            <p className="text-[10px] text-muted-foreground/60 mt-1 leading-none">Import manually created subtitle logs</p>
          </div>
        </button>
      </div>

      {captionClips.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest px-1">Segments ({captionClips.length})</p>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {captionClips.slice(0, 15).map((clip) => (
              <div key={clip.id} className="p-2.5 bg-secondary/40 border border-border rounded-lg text-[10px] text-muted-foreground leading-relaxed font-mono">
                {clip.caption?.words?.map((w: any) => w.word).join(" ") || "..."}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
