"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import {
  Library,
  Palette,
  Mic,
  Music,
  Volume2,
  Type,
  Search,
  Play,
  Square,
  Sparkles,
} from "lucide-react";

type LibraryTab = "themes" | "voices" | "music" | "sfx" | "fonts";

interface ThemeItem {
  id: string;
  name: string;
  description?: string | null;
  colors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
  } | null;
  fonts?: {
    heading?: string;
    body?: string;
  } | null;
}

interface VoiceItem {
  id: string;
  name: string;
  provider: string;
  gender?: string | null;
  accent?: string | null;
  language?: string | null;
  previewUrl?: string | null;
}

interface MusicItem {
  id: string;
  title: string;
  artist?: string | null;
  genre?: string | null;
  mood?: string | null;
  bpm?: number | null;
  duration?: number | null;
  url: string;
}

interface SfxItem {
  id: string;
  name: string;
  category?: string | null;
  duration?: number | null;
  tags?: string[];
  url: string;
}

interface FontItem {
  id: string;
  name: string;
  family: string;
  category?: string | null;
  weights?: string[];
}

export default function LibraryPage() {
  const [activeTab, setActiveTab] = useState<LibraryTab>("themes");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [themes, setThemes] = useState<ThemeItem[]>([]);
  const [voices, setVoices] = useState<VoiceItem[]>([]);
  const [tracks, setTracks] = useState<MusicItem[]>([]);
  const [sfxList, setSfxList] = useState<SfxItem[]>([]);
  const [fonts, setFonts] = useState<FontItem[]>([]);

  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      setLoading(true);
      try {
        const [tRes, vRes, mRes, sRes, fRes] = await Promise.all([
          fetch("/api/themes"),
          fetch("/api/voices"),
          fetch("/api/library/music"),
          fetch("/api/library/sfx"),
          fetch("/api/library/fonts"),
        ]);

        const [tData, vData, mData, sData, fData] = await Promise.all([
          tRes.ok ? tRes.json() : { themes: [] },
          vRes.ok ? vRes.json() : { voices: [] },
          mRes.ok ? mRes.json() : { tracks: [] },
          sRes.ok ? sRes.json() : { sfx: [] },
          fRes.ok ? fRes.json() : { fonts: [] },
        ]);

        if (!cancelled) {
          setThemes(tData.themes || []);
          setVoices(vData.voices || []);
          setTracks(mData.tracks || []);
          setSfxList(sData.sfx || []);
          setFonts(fData.fonts || []);
        }
      } catch (err) {
        console.error("Failed to load asset library:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAll();
    return () => {
      cancelled = true;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleAudio = (id: string, url?: string | null) => {
    if (!url) return;
    if (playingId === id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingId(id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
  };

  const q = search.trim().toLowerCase();

  const filteredThemes = useMemo(
    () =>
      themes.filter(
        (t) =>
          !q ||
          t.name.toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          (t.fonts?.heading || "").toLowerCase().includes(q)
      ),
    [themes, q]
  );

  const filteredVoices = useMemo(
    () =>
      voices.filter(
        (v) =>
          !q ||
          v.name.toLowerCase().includes(q) ||
          (v.accent || "").toLowerCase().includes(q) ||
          (v.gender || "").toLowerCase().includes(q)
      ),
    [voices, q]
  );

  const filteredTracks = useMemo(
    () =>
      tracks.filter(
        (m) =>
          !q ||
          m.title.toLowerCase().includes(q) ||
          (m.artist || "").toLowerCase().includes(q) ||
          (m.genre || "").toLowerCase().includes(q) ||
          (m.mood || "").toLowerCase().includes(q)
      ),
    [tracks, q]
  );

  const filteredSfx = useMemo(
    () =>
      sfxList.filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.category || "").toLowerCase().includes(q) ||
          (s.tags || []).some((tag) => tag.toLowerCase().includes(q))
      ),
    [sfxList, q]
  );

  const filteredFonts = useMemo(
    () =>
      fonts.filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.family.toLowerCase().includes(q) ||
          (f.category || "").toLowerCase().includes(q)
      ),
    [fonts, q]
  );

  const tabs: Array<{
    id: LibraryTab;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "themes", label: "Themes", count: filteredThemes.length, icon: Palette },
    { id: "voices", label: "Voices", count: filteredVoices.length, icon: Mic },
    { id: "music", label: "Music", count: filteredTracks.length, icon: Music },
    { id: "sfx", label: "Sound Effects", count: filteredSfx.length, icon: Volume2 },
    { id: "fonts", label: "Fonts", count: filteredFonts.length, icon: Type },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <Library className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">
              Asset & Preset Library
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Explore seeded themes, AI voices, royalty-free music, SFX, and typography
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-secondary/20 border border-border/50 focus-within:border-primary/50 rounded-lg px-3 py-2 w-full sm:w-72 transition-colors">
          <Search className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter assets by name, mood, accent..."
            className="bg-transparent border-none outline-none text-xs w-full text-foreground placeholder:text-muted-foreground/50"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border/40 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
                active
                  ? "bg-primary/15 border-primary/35 text-white"
                  : "bg-secondary/15 border-border/30 text-muted-foreground hover:text-foreground hover:bg-secondary/30"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? "text-primary" : ""}`} />
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.5 rounded bg-background/60 text-[10px] font-mono">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 rounded-xl border border-border/30 bg-card/20 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {activeTab === "themes" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredThemes.map((theme) => (
                <Card
                  key={theme.id}
                  className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">{theme.name}</h3>
                      <p className="text-xs text-muted-foreground/70 mt-1 line-clamp-2">
                        {theme.description || "Curated studio color and typography preset"}
                      </p>
                    </div>
                    <Sparkles className="w-4 h-4 text-primary/70 shrink-0" />
                  </div>

                  <div className="flex items-center gap-2">
                    {[
                      { label: "Primary", color: theme.colors?.primary || "#6366f1" },
                      { label: "Secondary", color: theme.colors?.secondary || "#8b5cf6" },
                      { label: "Accent", color: theme.colors?.accent || "#22d3ee" },
                      { label: "Background", color: theme.colors?.background || "#09090b" },
                    ].map((swatch) => (
                      <div key={swatch.label} className="flex flex-col items-center gap-1">
                        <span
                          className="w-7 h-7 rounded-lg border border-white/15 shadow-inner"
                          style={{ backgroundColor: swatch.color }}
                          title={`${swatch.label}: ${swatch.color}`}
                        />
                        <span className="text-[9px] text-muted-foreground/60 font-mono">
                          {swatch.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-border/30 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Font: {theme.fonts?.heading || "Inter"}</span>
                    <span className="font-mono text-[10px] text-primary">Active</span>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {activeTab === "voices" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVoices.map((voice) => (
                <Card
                  key={voice.id}
                  className="bg-card/30 border border-border/40 rounded-xl p-4 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{voice.name}</h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="px-2 py-0.5 rounded bg-secondary/40 text-[10px] font-mono text-muted-foreground">
                        {voice.provider}
                      </span>
                      {voice.gender && (
                        <span className="px-2 py-0.5 rounded bg-secondary/40 text-[10px] text-muted-foreground">
                          {voice.gender}
                        </span>
                      )}
                      {voice.accent && (
                        <span className="px-2 py-0.5 rounded bg-primary/10 text-[10px] text-primary">
                          {voice.accent}
                        </span>
                      )}
                    </div>
                  </div>

                  {voice.previewUrl && (
                    <button
                      onClick={() => toggleAudio(voice.id, voice.previewUrl)}
                      className="w-9 h-9 rounded-full bg-primary/15 hover:bg-primary/25 border border-primary/30 flex items-center justify-center text-primary shrink-0 cursor-pointer transition-colors"
                      title={playingId === voice.id ? "Stop preview" : "Play voice preview"}
                    >
                      {playingId === voice.id ? (
                        <Square className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      )}
                    </button>
                  )}
                </Card>
              ))}
            </div>
          )}

          {activeTab === "music" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTracks.map((track) => (
                <Card
                  key={track.id}
                  className="bg-card/30 border border-border/40 rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{track.title}</h3>
                    <p className="text-xs text-muted-foreground/70 mt-0.5">
                      {track.artist || "Studio Audio"} • {track.genre || "General"}
                      {track.mood ? ` • ${track.mood}` : ""}
                      {track.bpm ? ` • ${track.bpm} BPM` : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleAudio(track.id, track.url)}
                    className="w-9 h-9 rounded-full bg-primary/15 hover:bg-primary/25 border border-primary/30 flex items-center justify-center text-primary shrink-0 cursor-pointer transition-colors"
                    title={playingId === track.id ? "Stop track" : "Preview track"}
                  >
                    {playingId === track.id ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>
                </Card>
              ))}
            </div>
          )}

          {activeTab === "sfx" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSfx.map((item) => (
                <Card
                  key={item.id}
                  className="bg-card/30 border border-border/40 rounded-xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{item.name}</h3>
                    <p className="text-[11px] text-muted-foreground/70 mt-1">
                      {item.category || "Effect"}
                      {item.duration ? ` • ${item.duration.toFixed(1)}s` : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleAudio(item.id, item.url)}
                    className="w-9 h-9 rounded-full bg-primary/15 hover:bg-primary/25 border border-primary/30 flex items-center justify-center text-primary shrink-0 cursor-pointer transition-colors"
                    title={playingId === item.id ? "Stop SFX" : "Preview SFX"}
                  >
                    {playingId === item.id ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>
                </Card>
              ))}
            </div>
          )}

          {activeTab === "fonts" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFonts.map((font) => (
                <Card
                  key={font.id}
                  className="bg-card/30 border border-border/40 rounded-xl p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">{font.name}</h3>
                    {font.category && (
                      <span className="px-2 py-0.5 rounded bg-secondary/40 text-[10px] font-mono text-muted-foreground">
                        {font.category}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground/70 font-mono">
                    family: {font.family}
                  </p>
                  {font.weights && font.weights.length > 0 && (
                    <p className="text-[11px] text-muted-foreground/60">
                      Weights: {font.weights.join(", ")}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
