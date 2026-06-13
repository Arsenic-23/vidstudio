"use client";

import { useEditorStore, EditorClip } from "@/stores/editor-store";
import {
  Settings,
  Type,
  Layout,
  Sliders,
  Palette,
  Unlock,
  Lock,
  Eye,
  EyeOff,
  Trash2,
  Clock,
  Film,
  Music,
  Subtitles,
  Sparkles,
  Layers,
  Volume2,
  VolumeX,
  Copy,
} from "lucide-react";

export function EditorProperties() {
  const {
    clips,
    selectedClipId,
    updateClip,
    removeClip,
    duplicateClip,
    aspectRatio,
    setAspectRatio,
    background,
    setBackground,
    duration,
    fps,
    width,
    height,
  } = useEditorStore();

  const selectedClip = clips.find((c) => c.id === selectedClipId);

  const handlePropertyChange = (field: keyof EditorClip, val: any, silent = false) => {
    if (!selectedClip) return;
    updateClip(selectedClip.id, { [field]: val }, silent);
  };

  const handlePropertyChangeEnd = () => {
    useEditorStore.getState().pushHistory();
  };

  const clipTypeIcons: Record<string, typeof Film> = {
    footage: Film,
    text: Type,
    caption: Subtitles,
    transition: Layers,
    animation: Sparkles,
    audio: Music,
    music: Music,
  };

  const clipTypeLabels: Record<string, string> = {
    footage: "Footage Clip",
    text: "Text Overlay",
    caption: "Caption",
    transition: "Transition",
    animation: "Animation",
    audio: "Audio",
    music: "Music Track",
  };

  return (
    <div className="w-72 bg-background border-l border-border flex flex-col font-sans select-none text-muted-foreground">
      {}
      <div className="h-14 border-b border-border flex items-center px-4 gap-2 bg-background/80">
        <Settings className="w-4 h-4 text-primary" />
        <span className="text-xs font-black text-foreground uppercase tracking-widest">
          {selectedClip ? clipTypeLabels[selectedClip.type] || "Properties" : "Properties"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin">
        {selectedClip ? (
          <div className="space-y-6">
            {}
            <div className="flex items-center justify-between p-2 bg-secondary/15 border border-border/80 rounded-xl">
              <div className="flex items-center gap-2 px-1">
                {(() => {
                  const Icon = clipTypeIcons[selectedClip.type] || Film;
                  return <Icon className="w-3.5 h-3.5 text-primary" />;
                })()}
                <span className="text-[10px] uppercase font-black tracking-widest text-muted-foreground/60">
                  {selectedClip.type}
                </span>
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => handlePropertyChange("visible", selectedClip.visible === false ? true : false)}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    selectedClip.visible !== false
                      ? "text-muted-foreground/70 border-transparent hover:text-foreground hover:bg-secondary/40"
                      : "text-destructive border-destructive/20 bg-destructive/10"
                  }`}
                  title="Toggle Visibility"
                >
                  {selectedClip.visible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => handlePropertyChange("locked", !selectedClip.locked)}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    selectedClip.locked
                      ? "text-amber-400 border-amber-500/20 bg-amber-500/10"
                      : "text-muted-foreground/70 border-transparent hover:text-foreground hover:bg-secondary/40"
                  }`}
                  title="Lock Clip"
                >
                  {selectedClip.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => duplicateClip(selectedClip.id)}
                  className="p-1.5 rounded-lg border border-transparent hover:border-border hover:bg-secondary/40 text-muted-foreground/70 hover:text-foreground transition-colors cursor-pointer"
                  title="Duplicate"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => removeClip(selectedClip.id)}
                  className="p-1.5 rounded-lg border border-transparent hover:border-destructive/30 hover:bg-destructive/10 text-muted-foreground/70 hover:text-destructive transition-colors cursor-pointer"
                  title="Delete Clip"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {}
            <PropertySection title="Timing" icon={Clock}>
              <div className="grid grid-cols-3 gap-2">
                <NumberField
                  label="Start"
                  value={selectedClip.start}
                  step={0.1}
                  onChange={(v) => handlePropertyChange("start", v)}
                />
                <NumberField
                  label="End"
                  value={selectedClip.end}
                  step={0.1}
                  onChange={(v) => handlePropertyChange("end", v)}
                />
                <NumberField
                  label="Duration"
                  value={selectedClip.duration}
                  step={0.1}
                  onChange={(v) => handlePropertyChange("duration", v)}
                />
              </div>
            </PropertySection>

            {}
            {selectedClip.type === "footage" && <FootageProperties clip={selectedClip} />}
            {selectedClip.type === "text" && <TextProperties clip={selectedClip} />}
            {(selectedClip.type === "audio" || selectedClip.type === "music") && <AudioProperties clip={selectedClip} />}
            {selectedClip.type === "caption" && <CaptionProperties clip={selectedClip} />}
            {selectedClip.type === "transition" && <TransitionProperties clip={selectedClip} />}
            {selectedClip.type === "animation" && <AnimationProperties clip={selectedClip} />}
          </div>
        ) : (
          <GlobalProperties
            aspectRatio={aspectRatio}
            setAspectRatio={setAspectRatio}
            background={background}
            setBackground={setBackground}
            fps={fps}
            width={width}
            height={height}
            duration={duration}
          />
        )}
      </div>
    </div>
  );
}



function PropertySection({ title, icon: Icon, children }: { title: string; icon: typeof Clock; children: React.ReactNode }) {
  return (
    <div className="space-y-2.5">
      <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-muted-foreground/60" />
        <span>{title}</span>
      </h4>
      <div className="bg-secondary/10 border border-border/80 p-3.5 rounded-xl shadow-[inset_0_1px_3px_rgba(255,255,255,0.02)]">
        {children}
      </div>
    </div>
  );
}

function NumberField({ label, value, step = 1, min, max, onChange }: { label: string; value: number; step?: number; min?: number; max?: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[9.5px] text-muted-foreground/60 font-bold uppercase tracking-wide font-sans">{label}</label>
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={Number(value.toFixed(2))}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-full h-8 rounded-lg bg-muted border border-border/70 text-[11px] font-mono text-foreground px-2.5 outline-none focus:border-primary/80 focus:ring-1 focus:ring-primary/20 transition-all font-bold"
      />
    </div>
  );
}

function SliderField({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
  onChange,
  onChangeEnd,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  onChangeEnd?: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[10px] text-muted-foreground/65 font-sans font-bold">
        <span className="uppercase tracking-wider text-[9px]">{label}</span>
        <span className="font-mono text-[10px] bg-secondary border border-border/80 px-1.5 py-0.5 rounded leading-none text-foreground font-black">{value}{unit}</span>
      </div>
      <div className="relative flex items-center">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          onMouseUp={onChangeEnd}
          onTouchEnd={onChangeEnd}
          className="w-full h-1 bg-secondary rounded-full appearance-none cursor-pointer accent-primary relative z-10
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-[0_0_6px_rgba(99,102,241,0.6)]"
        />
        {}
        <div
          className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-primary/45 rounded-full z-0 pointer-events-none"
          style={{ width: `${Math.max(0, Math.min(100, ((value - min) / (max - min || 1)) * 100))}%` }}
        />
      </div>
    </div>
  );
}



function FootageProperties({ clip }: { clip: EditorClip }) {
  const { updateClip } = useEditorStore();

  return (
    <>
      <PropertySection title="Source" icon={Film}>
        <div className="space-y-3">
          {clip.asset?.thumbnail && (
            <div className="aspect-video rounded-lg overflow-hidden bg-black/40 border border-border/80">
              {}
              <img
                src={clip.asset.thumbnail}
                alt={clip.asset.name || "Footage"}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="flex items-center justify-between text-[10px] font-sans font-bold">
            <span className="text-muted-foreground/60 uppercase tracking-wider text-[9px]">Source</span>
            <span className="text-primary font-black px-2 py-0.5 bg-primary/10 border border-primary/20 rounded-md text-[8.5px] tracking-wider uppercase font-sans">
              {clip.asset?.source || "Unknown"}
            </span>
          </div>
          {clip.asset?.name && (
            <div className="flex items-center justify-between text-[10px] font-sans font-bold">
              <span className="text-muted-foreground/60 uppercase tracking-wider text-[9px]">Name</span>
              <span className="text-foreground text-right truncate max-w-[140px]">{clip.asset.name}</span>
            </div>
          )}
        </div>
      </PropertySection>

      <PropertySection title="Display" icon={Sliders}>
        <div className="space-y-3.5">
          <SliderField
            label="Opacity"
            value={clip.asset?.opacity ?? 100}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => updateClip(clip.id, { asset: { ...clip.asset, opacity: v } }, true)}
            onChangeEnd={() => useEditorStore.getState().pushHistory()}
          />
          <div className="flex items-center justify-between text-[10px] font-sans font-bold pt-1 border-t border-border/40">
            <span className="text-muted-foreground/60 uppercase tracking-wider text-[9px]">Mute Original</span>
            <button
              onClick={() => updateClip(clip.id, { asset: { ...clip.asset, muted: !clip.asset?.muted } })}
              className={`px-3 py-1 rounded-lg border text-[9.5px] font-black transition-all cursor-pointer ${
                clip.asset?.muted
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                  : "bg-secondary border border-border text-muted-foreground/60 hover:text-foreground"
              }`}
            >
              {clip.asset?.muted ? "MUTED" : "UNMUTED"}
            </button>
          </div>
        </div>
      </PropertySection>
    </>
  );
}



function TextProperties({ clip }: { clip: EditorClip }) {
  const { updateClip } = useEditorStore();

  const handleTextChange = (content: string) => {
    updateClip(clip.id, { text: { ...clip.text, content } });
  };

  const handleFontSizeChange = (fontSize: number) => {
    updateClip(clip.id, { text: { ...clip.text, fontSize } });
  };

  const handlePositionChange = (axis: "x" | "y", val: number) => {
    updateClip(clip.id, {
      text: { ...clip.text, position: { ...clip.text.position, [axis]: val } },
    });
  };

  const handleStyleChange = (style: string) => {
    updateClip(clip.id, { text: { ...clip.text, style } });
  };

  return (
    <>
      <PropertySection title="Typography" icon={Type}>
        <div className="space-y-4">
          <div>
            <label className="text-[9.5px] text-muted-foreground/60 font-bold uppercase tracking-wider font-sans">Content</label>
            <textarea
              value={clip.text?.content || ""}
              onChange={(e) => handleTextChange(e.target.value)}
              className="w-full min-h-[60px] p-2.5 mt-1.5 rounded-lg bg-muted border border-border/80 text-xs text-foreground outline-none focus:border-primary/80 focus:ring-1 focus:ring-primary/20 resize-none font-sans font-medium"
            />
          </div>

          <div>
            <label className="text-[9.5px] text-muted-foreground/60 font-bold uppercase tracking-wider font-sans mb-1.5 block">Style</label>
            <div className="flex bg-secondary/35 border border-border/60 p-0.5 rounded-lg gap-0.5">
              {["title", "subtitle", "stat", "quote"].map((s) => (
                <button
                  key={s}
                  onClick={() => handleStyleChange(s)}
                  className={`flex-1 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-md text-center transition-all cursor-pointer ${
                    clip.text?.style === s
                      ? "bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(99,102,241,0.3)]"
                      : "border border-transparent text-muted-foreground/60 hover:text-foreground hover:bg-secondary/50"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <SliderField
            label="Font Size"
            value={clip.text?.fontSize || 32}
            min={12}
            max={120}
            unit="px"
            onChange={(v) => updateClip(clip.id, { text: { ...clip.text, fontSize: v } }, true)}
            onChangeEnd={() => useEditorStore.getState().pushHistory()}
          />

          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border/40">
            <NumberField
              label="Pos X (%)"
              value={clip.text?.position?.x || 50}
              min={0}
              max={100}
              onChange={(v) => handlePositionChange("x", v)}
            />
            <NumberField
              label="Pos Y (%)"
              value={clip.text?.position?.y || 50}
              min={0}
              max={100}
              onChange={(v) => handlePositionChange("y", v)}
            />
          </div>
        </div>
      </PropertySection>
    </>
  );
}



function AudioProperties({ clip }: { clip: EditorClip }) {
  const { updateClip } = useEditorStore();

  return (
    <PropertySection title="Audio Settings" icon={Volume2}>
      <div className="space-y-4">
        <SliderField
          label="Volume"
          value={Math.round((clip.asset?.volume ?? 1) * 100)}
          min={0}
          max={150}
          unit="%"
          onChange={(v) => updateClip(clip.id, { asset: { ...clip.asset, volume: v / 100 } }, true)}
          onChangeEnd={() => useEditorStore.getState().pushHistory()}
        />
        <SliderField
          label="Fade In"
          value={clip.asset?.fadeIn ?? 0}
          min={0}
          max={5}
          step={0.1}
          unit="s"
          onChange={(v) => updateClip(clip.id, { asset: { ...clip.asset, fadeIn: v } }, true)}
          onChangeEnd={() => useEditorStore.getState().pushHistory()}
        />
        <SliderField
          label="Fade Out"
          value={clip.asset?.fadeOut ?? 0}
          min={0}
          max={5}
          step={0.1}
          unit="s"
          onChange={(v) => updateClip(clip.id, { asset: { ...clip.asset, fadeOut: v } }, true)}
          onChangeEnd={() => useEditorStore.getState().pushHistory()}
        />
        <div className="flex items-center justify-between text-[10px] font-sans font-bold pt-1 border-t border-border/40">
          <span className="text-muted-foreground/60 uppercase tracking-wider text-[9px]">Muted</span>
          <button
            onClick={() => updateClip(clip.id, { asset: { ...clip.asset, muted: !clip.asset?.muted } })}
            className={`px-3 py-1 rounded-lg border text-[9.5px] font-black transition-all cursor-pointer ${
              clip.asset?.muted
                ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                : "bg-secondary border border-border text-muted-foreground/60 hover:text-foreground"
            }`}
          >
            {clip.asset?.muted ? <VolumeX className="w-3.5 h-3.5 inline mr-1" /> : <Volume2 className="w-3.5 h-3.5 inline mr-1" />}
            {clip.asset?.muted ? "MUTED" : "UNMUTED"}
          </button>
        </div>
        {clip.asset?.name && (
          <div className="text-[9.5px] text-muted-foreground/50 font-black uppercase tracking-wider pt-2 border-t border-border/40 truncate">
            Track: <span className="text-foreground normal-case font-bold">{clip.asset.name}</span>
          </div>
        )}
      </div>
    </PropertySection>
  );
}



function CaptionProperties({ clip }: { clip: EditorClip }) {
  const { updateClip } = useEditorStore();

  const captionStyles = ["default", "highlight", "karaoke", "minimal"];

  return (
    <PropertySection title="Caption Style" icon={Subtitles}>
      <div className="space-y-4">
        <div>
          <label className="text-[9.5px] text-muted-foreground/60 font-bold uppercase tracking-wider font-sans mb-1.5 block">Style Template</label>
          <div className="grid grid-cols-2 bg-secondary/35 border border-border/60 p-0.5 rounded-lg gap-0.5">
            {captionStyles.map((s) => (
              <button
                key={s}
                onClick={() => updateClip(clip.id, { caption: { ...clip.caption, style: s } })}
                className={`py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-md text-center transition-all cursor-pointer ${
                  (clip.caption?.style || "default") === s
                    ? "bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(99,102,241,0.3)]"
                    : "border border-transparent text-muted-foreground/60 hover:text-foreground hover:bg-secondary/50"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {clip.caption?.words && (
          <div>
            <label className="text-[9.5px] text-muted-foreground/60 font-bold uppercase tracking-wider font-sans mb-1.5 block">
              Words ({clip.caption.words.length})
            </label>
            <div className="text-[11.5px] text-foreground bg-muted border border-border/80 rounded-xl p-3 max-h-28 overflow-y-auto leading-relaxed scrollbar-thin select-text font-medium">
              {clip.caption.words.map((w: any) => w.word).join(" ")}
            </div>
          </div>
        )}
      </div>
    </PropertySection>
  );
}



function TransitionProperties({ clip }: { clip: EditorClip }) {
  const { updateClip } = useEditorStore();

  const transitionTypes = ["fade", "dissolve", "slide", "wipe"];

  return (
    <PropertySection title="Transition Effect" icon={Layers}>
      <div className="space-y-4">
        <div>
          <label className="text-[9.5px] text-muted-foreground/60 font-bold uppercase tracking-wider font-sans mb-1.5 block">Type</label>
          <div className="grid grid-cols-2 bg-secondary/35 border border-border/60 p-0.5 rounded-lg gap-0.5">
            {transitionTypes.map((t) => (
              <button
                key={t}
                onClick={() => updateClip(clip.id, { transition: { ...clip.transition, type: t } })}
                className={`py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-md text-center transition-all cursor-pointer ${
                  clip.transition?.type === t
                    ? "bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(99,102,241,0.3)]"
                    : "border border-transparent text-muted-foreground/60 hover:text-foreground hover:bg-secondary/50"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <SliderField
          label="Duration"
          value={clip.transition?.duration ?? 0.5}
          min={0.1}
          max={3}
          step={0.1}
          unit="s"
          onChange={(v) => updateClip(clip.id, { transition: { ...clip.transition, duration: v } }, true)}
          onChangeEnd={() => useEditorStore.getState().pushHistory()}
        />
      </div>
    </PropertySection>
  );
}



function AnimationProperties({ clip }: { clip: EditorClip }) {
  const { updateClip } = useEditorStore();

  const templates = ["ken-burns-zoom", "fade-in", "slide-up"];

  return (
    <PropertySection title="Animation" icon={Sparkles}>
      <div className="space-y-4">
        <div>
          <label className="text-[9.5px] text-muted-foreground/60 font-bold uppercase tracking-wider font-sans mb-1.5 block">Template</label>
          <div className="space-y-1.5">
            {templates.map((t) => (
              <button
                key={t}
                onClick={() => updateClip(clip.id, { animation: { ...clip.animation, templateId: t } })}
                className={`w-full py-1.5 px-3 text-[10px] font-bold rounded-lg border transition-all text-left cursor-pointer ${
                  clip.animation?.templateId === t
                    ? "border-primary bg-primary/10 text-primary shadow-[0_0_8px_rgba(99,102,241,0.15)]"
                    : "border-border/80 text-muted-foreground/70 bg-secondary/10 hover:text-foreground hover:bg-secondary/40"
                }`}
              >
                {t.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
              </button>
            ))}
          </div>
        </div>
        {clip.animation?.templateId === "ken-burns-zoom" && (
          <div className="space-y-3.5 pt-1 border-t border-border/40">
            <SliderField
              label="Start Scale"
              value={clip.animation?.params?.startScale ?? 1}
              min={0.5}
              max={2}
              step={0.05}
              unit="x"
              onChange={(v) => updateClip(clip.id, { animation: { ...clip.animation, params: { ...clip.animation?.params, startScale: v } } }, true)}
              onChangeEnd={() => useEditorStore.getState().pushHistory()}
            />
            <SliderField
              label="End Scale"
              value={clip.animation?.params?.endScale ?? 1.2}
              min={0.5}
              max={2}
              step={0.05}
              unit="x"
              onChange={(v) => updateClip(clip.id, { animation: { ...clip.animation, params: { ...clip.animation?.params, endScale: v } } }, true)}
              onChangeEnd={() => useEditorStore.getState().pushHistory()}
            />
          </div>
        )}
      </div>
    </PropertySection>
  );
}



function GlobalProperties({
  aspectRatio, setAspectRatio, background, setBackground, fps, width, height, duration,
}: {
  aspectRatio: string;
  setAspectRatio: (r: string) => void;
  background: { type: string; value: string };
  setBackground: (bg: { type: string; value: string }) => void;
  fps: number;
  width: number;
  height: number;
  duration: number;
}) {
  return (
    <div className="space-y-5">
      <PropertySection title="Aspect Ratio" icon={Layout}>
        <div className="grid grid-cols-2 bg-secondary/35 border border-border/60 p-0.5 rounded-lg gap-0.5">
          {[
            { id: "16:9", label: "Desktop" },
            { id: "9:16", label: "Vertical" },
            { id: "1:1", label: "Square" },
            { id: "4:3", label: "Tablet" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setAspectRatio(item.id)}
              className={`py-2 text-[9.5px] font-black uppercase tracking-wider rounded-md text-center transition-all cursor-pointer ${
                aspectRatio === item.id
                  ? "bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(99,102,241,0.3)]"
                  : "border border-transparent text-muted-foreground/60 hover:text-foreground hover:bg-secondary/50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </PropertySection>

      <PropertySection title="Canvas Fill" icon={Palette}>
        <div className="space-y-4">
          <div className="flex bg-secondary/35 border border-border/60 p-0.5 rounded-lg gap-0.5">
            {["color", "gradient"].map((type) => (
              <button
                key={type}
                onClick={() => setBackground({ type, value: type === "color" ? "#000000" : "linear-gradient(135deg, #180c2e 0%, #000000 100%)" })}
                className={`flex-1 py-1.5 text-[9.5px] font-black uppercase tracking-wider rounded-md text-center transition-all cursor-pointer ${
                  background.type === type
                    ? "bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(99,102,241,0.3)]"
                    : "border border-transparent text-muted-foreground/60 hover:text-foreground hover:bg-secondary/50"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
          {background.type === "color" ? (
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={background.value}
                onChange={(e) => setBackground({ type: "color", value: e.target.value })}
                className="w-8 h-8 rounded border border-border/80 bg-transparent p-0.5 cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={background.value}
                onChange={(e) => setBackground({ type: "color", value: e.target.value })}
                className="flex-1 h-8 bg-muted border border-border/80 rounded-lg text-[11px] font-mono text-foreground px-2.5 outline-none focus:border-primary/80 transition-all font-bold"
              />
            </div>
          ) : (
            <input
              type="text"
              value={background.value}
              onChange={(e) => setBackground({ type: "gradient", value: e.target.value })}
              className="w-full h-8 bg-muted border border-border/80 rounded-lg text-[11px] font-mono text-foreground px-2.5 outline-none focus:border-primary/80 transition-all font-bold"
              placeholder="CSS gradient..."
            />
          )}
        </div>
      </PropertySection>

      <PropertySection title="Composition specs" icon={Sliders}>
        <div className="space-y-3 text-xs text-muted-foreground font-sans font-bold">
          <div className="flex justify-between items-center pb-2 border-b border-border/30">
            <span className="text-[10px] text-muted-foreground/65 uppercase tracking-wider font-sans">Frame Rate</span>
            <span className="text-foreground font-mono font-black">{fps} FPS</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b border-border/30">
            <span className="text-[10px] text-muted-foreground/65 uppercase tracking-wider font-sans">Dimensions</span>
            <span className="text-foreground font-mono font-black">{width} × {height}</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b border-border/30">
            <span className="text-[10px] text-muted-foreground/65 uppercase tracking-wider font-sans">Duration</span>
            <span className="text-foreground font-mono font-black">{duration.toFixed(2)}s</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[10px] text-muted-foreground/65 uppercase tracking-wider font-sans">Total Clips</span>
            <span className="text-primary font-mono font-black">{useEditorStore.getState().clips.length}</span>
          </div>
        </div>
      </PropertySection>
    </div>
  );
}
