"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { countWords, estimateReadingDuration, estimateCost, formatDuration } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Sparkles,
  User,
  Volume2,
  Play,
  Image as ImageIcon,
  Palette,
  Layers,
  FileText,
  MousePointerClick,
  Check,
  Video,
  Coins,
  ChevronDown,
  Wand2,
  Tv,
  Smartphone,
  Info,
  Sliders,
  Volume2 as VolumeIcon,
  Type,
  Music,
  Settings,
  Cpu,
  Zap,
  Film,
  Clock
} from "lucide-react";

interface Theme {
  id: string;
  name: string;
  slug: string;
  colors: any;
  preview?: string;
  description?: string;
}

interface Voice {
  id: string;
  name: string;
  provider: string;
  providerId?: string;
  gender?: string;
  accent?: string;
  previewUrl?: string;
  description?: string;
}

type BackgroundType = "color" | "image" | "gradient";

interface Background {
  type: BackgroundType;
  value: string;
}


const sectionVariant = {
  hidden: { opacity: 0, y: 28, filter: "blur(4px)" },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { delay: 0.1 * i, duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

const cardHover = {
  rest: { scale: 1, y: 0 },
  hover: { scale: 1.01, y: -2, transition: { type: "spring" as const, stiffness: 400, damping: 28 } },
};

const convertToDb = (percent: number) => {
  if (percent === 0) return "-∞ dB";
  if (percent === 100) return "0.0 dB";
  const db = 20 * Math.log10(percent / 100);
  return `${db > 0 ? "+" : ""}${db.toFixed(1)} dB`;
};

export default function NewVideoPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [script, setScript] = useState("");
  const [format, setFormat] = useState<"TRADITIONAL" | "AVATAR" | "VEO">("TRADITIONAL");
  const [selectedTheme, setSelectedTheme] = useState<string>("");
  const [selectedVoice, setSelectedVoice] = useState<string>("");
  const [background, setBackground] = useState<Background>({ type: "gradient", value: "linear-gradient(135deg, #180c2e 0%, #08080c 100%)" });
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16">("16:9");
  
  
  const [captionStyle, setCaptionStyle] = useState<"sleek" | "outline" | "zoom" | "tiktok">("sleek");
  const [transitionStyle, setTransitionStyle] = useState<"none" | "crossfade" | "slide" | "zoom" | "grid">("crossfade");
  const [overlayStyle, setOverlayStyle] = useState<"none" | "film-grain" | "vignette" | "light-leak">("none");
  const [dropShadow, setDropShadow] = useState<"none" | "soft" | "deep" | "glow">("soft");
  
  const [musicVolume, setMusicVolume] = useState<number>(30);
  const [voiceVolume, setVoiceVolume] = useState<number>(85);
  const [sfxVolume, setSfxVolume] = useState<number>(50);
  const [magneticSnapping, setMagneticSnapping] = useState<boolean>(true);
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);

  const [themes, setThemes] = useState<Theme[]>([]);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);

  
  const [showAiWriter, setShowAiWriter] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiTone, setAiTone] = useState("informative");
  const [aiLength, setAiLength] = useState("medium");
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [aiWriterError, setAiWriterError] = useState("");

  const handleGenerateScript = async () => {
    if (!aiPrompt.trim()) {
      setAiWriterError("Please provide a topic or prompt");
      return;
    }
    setAiWriterError("");
    setIsGeneratingScript(true);
    try {
      const res = await fetch("/api/projects/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: aiPrompt,
          tone: aiTone,
          length: aiLength,
        }),
      });
      const data = await res.json();
      if (res.ok && data.script) {
        setScript(data.script);
        setShowAiWriter(false);
        setAiPrompt("");
      } else {
        setAiWriterError(data.error || "Failed to generate script");
      }
    } catch (err) {
      setAiWriterError("An error occurred during generation");
    } finally {
      setIsGeneratingScript(false);
    }
  };

  useEffect(() => {
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, [audio]);

  
  useEffect(() => {
    async function loadData() {
      try {
        const [themesRes, voicesRes] = await Promise.all([
          fetch("/api/themes"),
          fetch("/api/voices"),
        ]);
        if (themesRes.ok) {
          const data = await themesRes.json();
          setThemes(data.themes || []);
        }
        if (voicesRes.ok) {
          const data = await voicesRes.json();
          setVoices(data.voices || []);
        }
      } catch (e) {
        console.error("Failed to fetch initial dropdowns", e);
      }
    }
    loadData();
  }, []);

  const defaultThemes: Theme[] = [
    { id: "archive", name: "Archive Style", slug: "archive", colors: {}, description: "Cinematic, vintage style with textured overlay filters.", preview: "🎥" },
    { id: "clean", name: "Clean Corporate", slug: "clean", colors: {}, description: "Corporate and minimal. Modern sleek layouts.", preview: "✨" },
    { id: "bold", name: "Bold Dynamic", slug: "bold", colors: {}, description: "Vibrant high-contrast graphics with dynamic transitions.", preview: "⚡" }
  ];

  const defaultVoices: Voice[] = [
    { id: "voice-daniel", name: "Daniel", provider: "ElevenLabs", gender: "Male", accent: "British", description: "Deep cinematic narrative voice, perfect for documentaries." },
    { id: "voice-marcus", name: "Marcus", provider: "ElevenLabs", gender: "Male", accent: "American", description: "Energetic and crisp, best suited for promo clips." },
    { id: "voice-abi", name: "Abi EN", provider: "Abhibots", gender: "Female", accent: "Neutral", description: "Warm, professional speaker, ideal for tutorial videos." }
  ];

  const currentThemes = themes.length > 0 ? themes : defaultThemes;
  const currentVoices = voices.length > 0 ? voices : defaultVoices;

  useEffect(() => {
    if (currentThemes.length > 0 && !selectedTheme) {
      setSelectedTheme(currentThemes[0].id);
    }
  }, [currentThemes, selectedTheme]);

  useEffect(() => {
    if (currentVoices.length > 0 && !selectedVoice) {
      setSelectedVoice(currentVoices[0].id);
    }
  }, [currentVoices, selectedVoice]);

  const resolvedThemeId = useMemo(() => {
    if (themes.length === 0) return selectedTheme;
    const found = themes.find(t => t.id === selectedTheme || t.slug === selectedTheme);
    return found ? found.id : selectedTheme;
  }, [themes, selectedTheme]);

  const resolvedVoiceId = useMemo(() => {
    if (voices.length === 0) return selectedVoice;
    const found = voices.find(v => v.id === selectedVoice || v.id === `voice-${selectedVoice}` || v.name.toLowerCase() === selectedVoice.toLowerCase());
    return found ? found.id : selectedVoice;
  }, [voices, selectedVoice]);

  const handlePlayVoice = (voiceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (playingVoiceId === voiceId) {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setPlayingVoiceId(null);
    } else {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      
      const voiceObj = voices.find(v => v.id === voiceId);
      let src = "";
      if (voiceObj && voiceObj.previewUrl) {
        src = voiceObj.previewUrl;
      } else {
        if (voiceId.includes("daniel")) src = "/audio/voices/daniel.mp3";
        else if (voiceId.includes("marcus")) src = "/audio/voices/marcus.mp3";
        else if (voiceId.includes("abi")) src = "/audio/voices/abi.mp3";
      }
      
      if (!src) {
        console.warn("No audio preview available for voice", voiceId);
        return;
      }
      
      const realAudio = new Audio(src);
      realAudio.onended = () => {
        setPlayingVoiceId(null);
      };
      setAudio(realAudio);
      setPlayingVoiceId(voiceId);
      realAudio.play().catch(err => {
        console.error("Audio playback failed", err);
        setPlayingVoiceId(null);
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty("--mouse-x", `${x.toFixed(1)}px`);
    e.currentTarget.style.setProperty("--mouse-y", `${y.toFixed(1)}px`);
  };


  const scriptTemplates = [
    { name: "Product Launch Promo", title: "Introducing Studio X", script: "Welcome to the future of content creation. Today, we are proud to introduce Studio X—the ultimate AI-powered video generator. Turn your text scripts into high-production videos with professional voice narration, automated timelines, and cinematic stock clips. Try it now and revolutionize your workflow." },
    { name: "Tech Explainer", title: "How AI Text-to-Video Works", script: "Have you ever wondered how text becomes video? First, the AI splits your script into semantic scenes. Then, it generates high-fidelity voice overs and selects relevant visual footage. Finally, everything is compiled in a multi-track rendering editor, delivering a completed MP4 file in seconds." },
    { name: "Motivational Quote", title: "The Power of Focus", script: "Success is not final, failure is not fatal: it is the courage to continue that counts. In a world full of distractions, the ability to focus on your core vision is your greatest competitive advantage. Keep pushing forward, keep creating, and never stop building your dreams." }
  ];

  const handleApplyTemplate = (tpl: typeof scriptTemplates[0]) => {
    setTitle(tpl.title);
    setScript(tpl.script);
    setTemplatesOpen(false);
  };

  const estimation = useMemo(() => {
    const wordCount = countWords(script);
    const duration = estimateReadingDuration(wordCount);
    let baseCredits = 25;
    if (format === "AVATAR") baseCredits += 15;
    if (format === "VEO") baseCredits += 25;
    const isAbhibots = selectedVoice.toLowerCase().includes("abi");
    if (isAbhibots) baseCredits += 10;
    const themeObj = currentThemes.find(t => t.id === selectedTheme);
    if (themeObj?.slug === "bold") baseCredits += 5;
    if (themeObj?.slug === "archive") baseCredits += 2;
    const totalCredits = Math.round(baseCredits + Math.ceil(wordCount / 10) * 1.5);
    const charCount = script.length;
    return { wordCount, duration, cost: totalCredits, charCount };
  }, [script, format, selectedVoice, selectedTheme, currentThemes]);

  const handleSubmit = async () => {
    if (!title.trim()) { setError("Please add a title for your video"); return; }
    if (!script.trim()) { setError("Please write or paste your script"); return; }
    if (!selectedTheme) { setError("Please choose a theme style"); return; }
    if (!selectedVoice) { setError("Please choose a narrator voice"); return; }
    setError("");
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          format: format === "VEO" ? "TRADITIONAL" : format,
          themeId: resolvedThemeId,
          script,
          voiceId: resolvedVoiceId,
          background,
          metadata: { captionStyle, transitionStyle, overlayStyle, dropShadow, musicVolume, voiceVolume, sfxVolume, magneticSnapping, veoEnabled: format === "VEO" },
          estimation: { wordCount: estimation.wordCount, duration: estimation.duration, cost: estimation.cost },
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to initiate video creation"); return; }
      router.push(`/videos/${data.project.id}/processing`);
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans antialiased relative overflow-hidden">
      {}
      <style>{`
        @keyframes border-spin {
          0% { transform: translate3d(-50%, -50%, 0) rotate(0deg); }
          100% { transform: translate3d(-50%, -50%, 0) rotate(360deg); }
        }

        @keyframes voiceWaveBounce {
          0%, 100% { transform: scaleY(0.15) translateZ(0); }
          45% { transform: scaleY(1.05) translateZ(0); }
          55% { transform: scaleY(0.95) translateZ(0); }
        }
        .voice-bar { animation: voiceWaveBounce 0.8s cubic-bezier(0.25, 0.8, 0.25, 1) infinite; transform-origin: bottom; }
        .voice-bar:nth-child(2n) { animation-duration: 0.55s; }
        .voice-bar:nth-child(3n) { animation-duration: 0.95s; }
        .voice-bar:nth-child(4n) { animation-duration: 0.7s; }

        @keyframes voiceWaveSelected {
          0%, 100% { transform: scaleY(0.2) translateZ(0); }
          50% { transform: scaleY(0.55) translateZ(0); }
        }
        .voice-bar-selected { animation: voiceWaveSelected 3s ease-in-out infinite; transform-origin: bottom; }
        .voice-bar-selected:nth-child(2n) { animation-duration: 2.2s; }
        .voice-bar-selected:nth-child(3n) { animation-duration: 3.6s; }
        .voice-bar-selected:nth-child(4n) { animation-duration: 2.8s; }

        .voice-bar-element {
          will-change: transform;
          transform: translate3d(0, 0, 0);
        }

        /* Icon floating removed for simpler, professional design */

        @keyframes cardGradientSweep {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .card-gradient-sweep {
          background-size: 200% 200%;
          animation: cardGradientSweep 6s ease infinite;
        }

        @keyframes subtlePulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.8; }
        }
        .subtle-pulse { animation: subtlePulse 2.5s ease-in-out infinite; }

        @keyframes voiceWaveIdle {
          0%, 100% { transform: scaleY(0.18) translateZ(0); }
          50% { transform: scaleY(0.45) translateZ(0); }
        }
        .voice-bar-idle { animation: voiceWaveIdle 1.4s ease-in-out infinite; transform-origin: bottom; }

        .voice-card-container:hover .voice-bar-element:not(.voice-bar) {
          animation: voiceWaveIdle 1.2s ease-in-out infinite;
          transform-origin: bottom;
        }
        .voice-card-container:hover .voice-bar-element:not(.voice-bar):nth-child(2n) { animation-duration: 0.9s; }
        .voice-card-container:hover .voice-bar-element:not(.voice-bar):nth-child(3n) { animation-duration: 1.4s; }
        .voice-card-container:hover .voice-bar-element:not(.voice-bar):nth-child(4n) { animation-duration: 1.1s; }

        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .shimmer-btn::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent);
          animation: shimmer 2.5s ease-in-out infinite;
        }

        @keyframes playheadSweep {
          0% { transform: translate3d(-100%, 0, 0); }
          50% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-100%, 0, 0); }
        }
        .playhead-sweep-container {
          animation: playheadSweep 4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          will-change: transform;
        }

        @keyframes trackShimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .track-shimmer {
          background-size: 200% auto;
          animation: trackShimmer 3s linear infinite;
        }

        @keyframes slowPulseGlow {
          0% { opacity: 0.5; }
          100% { opacity: 0.85; }
        }

        @keyframes orbFloat1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(40px, -50px) scale(1.12); }
          66% { transform: translate(-30px, 30px) scale(0.92); }
        }
        @keyframes orbFloat2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          40% { transform: translate(-35px, 45px) scale(1.08); }
          75% { transform: translate(25px, -25px) scale(0.88); }
        }
        .orb-1 { animation: orbFloat1 22s ease-in-out infinite; }
        .orb-2 { animation: orbFloat2 26s ease-in-out infinite; }

        /* Pulsing glows removed to avoid animation noise; static responsive glows are defined in globals.css */

        @keyframes filmScratch {
          0%, 100% { transform: translate(0, 0); filter: contrast(1) brightness(1); }
          10% { transform: translate(-0.5%, -1%) rotate(0.1deg); filter: contrast(1.05) brightness(0.98); }
          20% { transform: translate(0.5%, 0.5%); }
          30% { transform: translate(-1%, -0.5%) rotate(-0.1deg); }
          40% { transform: translate(1%, 1%); filter: contrast(0.98) brightness(1.02); }
          50% { transform: translate(-0.5%, 0.5%); }
          60% { transform: translate(0.5%, -0.5%); }
          70% { transform: translate(-1%, 1%); }
          80% { transform: translate(1%, -1%); }
          90% { transform: translate(-0.5%, -0.5%); }
        }
        .film-noise-active { animation: filmScratch 0.15s steps(2) infinite; }
        .theme-card-container:hover .film-noise-overlay {
          animation: filmScratch 0.15s steps(2) infinite;
        }

        @keyframes recPulse {
          0%, 100% { opacity: 0.3; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        .rec-dot-active { animation: recPulse 1s ease-in-out infinite; }

        @keyframes textGlowPulse {
          0%, 100% { text-shadow: 0 0 4px rgba(99,102,241,0.3); }
          50% { text-shadow: 0 0 14px rgba(99,102,241,0.8), 0 0 20px rgba(99,102,241,0.4); }
        }
        .text-glow-active { animation: textGlowPulse 2s ease-in-out infinite; }

        .range-studio {
          -webkit-appearance: none;
          background: transparent;
          border-radius: 9999px;
          height: 4px;
          outline: none;
          width: 100%;
        }
        .range-studio::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 12px;
          height: 12px;
          border-radius: 9999px;
          background: #ffffff;
          border: 3px solid #6366f1;
          box-shadow: 0 0 8px rgba(99, 102, 241, 0.6);
          cursor: pointer;
          transition: transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275), border-color 0.2s ease, box-shadow 0.2s ease;
          margin-top: -4px;
        }
        .range-studio::-webkit-slider-thumb:hover {
          transform: scale(1.35);
          border-color: #818cf8;
          box-shadow: 0 0 12px rgba(99, 102, 241, 0.9), 0 0 0 4px rgba(99, 102, 241, 0.18);
        }
        .range-studio::-webkit-slider-runnable-track {
          height: 4px;
          background: transparent;
          border: none;
        }
        .range-studio::-moz-range-thumb {
          width: 6px;
          height: 6px;
          border-radius: 9999px;
          background: #ffffff;
          border: 3px solid #6366f1;
          box-shadow: 0 0 8px rgba(99, 102, 241, 0.6);
          cursor: pointer;
          transition: transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275), border-color 0.2s ease, box-shadow 0.2s ease;
          box-sizing: content-box;
        }
        .range-studio::-moz-range-thumb:hover {
          transform: scale(1.35);
          border-color: #818cf8;
          box-shadow: 0 0 12px rgba(99, 102, 241, 0.9), 0 0 0 4px rgba(99, 102, 241, 0.18);
        }
        .range-studio::-moz-range-track {
          height: 4px;
          background: transparent;
          border: none;
        }
      `}</style>

      {}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="orb-1 absolute -top-[15%] -left-[10%] w-[55%] h-[55%] rounded-full bg-indigo-600/[0.06] blur-[120px]" />
        <div className="orb-2 absolute -bottom-[20%] -right-[15%] w-[60%] h-[60%] rounded-full bg-violet-500/[0.04] blur-[140px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[40%] h-[40%] rounded-full bg-primary/[0.02] blur-[100px]" />
      </div>

      {}
      <header className="sticky top-0 z-30 flex items-center justify-between h-14 px-6 border-b border-border/40 bg-background/60 backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="p-2 -ml-2 text-muted-foreground hover:text-foreground rounded-lg border border-transparent hover:border-border/50 hover:bg-secondary/40 transition-all duration-200">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="h-4 w-[1px] bg-border/40" />
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white relative shadow-inner">
              <span className="text-xs font-black text-white font-mono leading-none">S</span>
            </div>
            <span className="font-extrabold tracking-tight text-foreground text-sm">Studio</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">
            <Film className="w-3 h-3 text-primary/60" />
            <span>Video Machine</span>
          </div>
        </div>
      </header>

      {}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8 relative z-10 items-start">
        {}
        <div className="lg:col-span-2 space-y-10 pb-16">
          {}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2"
          >
            <h1 className="text-2xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5">
              Configure Video Creation
            </h1>
            <p className="text-[13px] text-muted-foreground/70 leading-relaxed">Define format, style, voice, and canvas parameters to build your editable timeline.</p>
          </motion.div>

          {error && (
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              className="p-3.5 text-xs text-red-400 bg-red-500/8 rounded-xl border border-red-500/20 flex items-center gap-2.5 backdrop-blur-sm"
            >
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
              {error}
            </motion.div>
          )}

          {}
          <motion.div custom={1} variants={sectionVariant} initial="hidden" animate="show" className="space-y-4">
            <h3 className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest flex items-center gap-2 font-mono">
              <Layers className="w-3.5 h-3.5 text-muted-foreground/40" />
              <span>1. Video Format</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { type: "TRADITIONAL" as const, name: "Traditional B-Roll", desc: "Script analysis, stock footage mapping & voice sync.", badge: "ACTIVE", badgeClass: "bg-indigo-950/50 border-indigo-500/30 text-indigo-400", icon: Video, iconGradient: "from-indigo-600 to-indigo-500", glowColor: "indigo" },
                { type: "AVATAR" as const, name: "Digital Avatar", desc: "AI spokesperson with layered custom b-roll.", badge: "POPULAR", badgeClass: "bg-amber-950/50 border-amber-500/30 text-amber-400", icon: User, iconGradient: "from-amber-600 to-amber-500", glowColor: "amber" },
                { type: "VEO" as const, name: "Cinematic Veo", desc: "Fully generative video per scene blueprint.", badge: "NEXT-GEN", badgeClass: "bg-pink-950/50 border-pink-500/30 text-pink-400", icon: Cpu, iconGradient: "from-pink-600 to-pink-500", glowColor: "pink" }
              ].map((fmt, idx) => {
                const Selected = format === fmt.type;
                const FmtIcon = fmt.icon;
                const colorMap = { 
                  indigo: { border: "border-indigo-500/70", bg: "bg-indigo-500/[0.06]", shadow: "shadow-indigo-500/20", check: "bg-indigo-500 shadow-indigo-500/35", bgFill: "rgba(99,102,241,0.06)", lineFill: "linear-gradient(90deg, transparent, #6366f1, transparent)", glowRef: "rgba(99,102,241,0.5)" }, 
                  amber: { border: "border-amber-500/70", bg: "bg-amber-500/[0.06]", shadow: "shadow-amber-500/20", check: "bg-amber-500 shadow-amber-500/35", bgFill: "rgba(245,158,11,0.06)", lineFill: "linear-gradient(90deg, transparent, #f59e0b, transparent)", glowRef: "rgba(245,158,11,0.5)" }, 
                  pink: { border: "border-pink-500/70", bg: "bg-pink-500/[0.06]", shadow: "shadow-pink-500/20", check: "bg-pink-500 shadow-pink-500/35", bgFill: "rgba(236,72,153,0.06)", lineFill: "linear-gradient(90deg, transparent, #ec4899, transparent)", glowRef: "rgba(236,72,153,0.5)" } 
                };
                const c = colorMap[fmt.glowColor as keyof typeof colorMap];
                return (
                  <button
                    key={fmt.type}
                    type="button"
                    onClick={() => setFormat(fmt.type)}
                    className={`format-card-container relative p-5 rounded-2xl text-left transition-all duration-300 border cursor-pointer flex flex-col gap-3.5 overflow-hidden group hover:shadow-[0_8px_24px_-8px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 ${
                      Selected ? `selected border-transparent shadow-lg ${c.shadow}` : "border-white/[0.08] hover:border-white/[0.15] bg-card/20"
                    }`}
                  >
                    {}
                    <div 
                      className={`absolute inset-0 z-0 transition-opacity duration-500 mix-blend-overlay ${Selected ? 'opacity-40' : 'opacity-20 group-hover:opacity-30'}`}
                      style={{ 
                        backgroundImage: "url('/video_cards.jpeg')", 
                        backgroundSize: "cover", 
                        backgroundPosition: "center",
                        filter: "grayscale(20%)"
                      }} 
                    />
                    
                    {}
                    <div 
                      className={`absolute inset-0 z-0 transition-opacity duration-300 ${Selected ? 'opacity-100' : 'opacity-0'}`}
                      style={{ background: c.bgFill }}
                    />
                    
                    {}
                    <div 
                      className={`absolute inset-0 z-0 rounded-2xl border transition-opacity duration-300 pointer-events-none ${Selected ? 'opacity-100' : 'opacity-0'}`}
                      style={{ borderColor: c.glowRef }}
                    />

                    {}
                    <div className={`absolute inset-0 z-20 pointer-events-none rounded-2xl overflow-hidden transition-all duration-500 ease-out ${Selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} style={{ transform: 'translateZ(0)' }}>
                      <div className="revolving-border-mask">
                        <div 
                          className="revolving-border-gradient" 
                          style={{ 
                            background: `conic-gradient(from 0deg, transparent 50%, ${fmt.glowColor === 'indigo' ? 'rgba(129,140,248,1)' : fmt.glowColor === 'amber' ? 'rgba(251,191,36,1)' : 'rgba(244,114,182,1)'} 100%)` 
                          }} 
                        />
                      </div>
                    </div>

                    {}
                    <div 
                      className={`absolute top-0 left-4 right-4 h-[1.5px] rounded-full z-10 transition-opacity duration-300 pointer-events-none ${Selected ? 'opacity-100' : 'opacity-0'}`}
                      style={{ background: c.lineFill }}
                    />

                    {}
                    <div className={`absolute -top-16 -right-16 w-36 h-36 rounded-full blur-3xl pointer-events-none transition-opacity duration-500 ${
                      Selected ? "opacity-30" : "opacity-0 group-hover:opacity-10"
                    }`} style={{ background: fmt.glowColor === "indigo" ? "#6366f1" : fmt.glowColor === "amber" ? "#f59e0b" : "#ec4899" }} />

                    <div className="flex items-start justify-between w-full relative z-10">
                      {}
                      <div className={`p-2.5 rounded-xl bg-gradient-to-br ${fmt.iconGradient} text-white shadow-lg ${c.shadow} transition-all duration-300 ${
                        Selected ? "scale-105" : "opacity-75 group-hover:opacity-100 group-hover:scale-105 group-hover:-translate-y-1"
                      }`}>
                        <FmtIcon className="w-[18px] h-[18px]" strokeWidth={2} />
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase border tracking-widest backdrop-blur-sm mt-0.5 transition-transform duration-300 group-hover:scale-105 ${fmt.badgeClass}`}>
                        {fmt.badge}
                      </span>
                    </div>

                    <div className="relative z-10 mt-1">
                      <p className={`text-sm font-bold leading-tight transition-colors duration-300 ${Selected ? 'text-white' : 'text-foreground'}`}>{fmt.name}</p>
                      <p className={`text-[12px] mt-1.5 leading-relaxed transition-colors duration-300 ${Selected ? 'text-white/80' : 'text-muted-foreground/70 group-hover:text-muted-foreground/90'}`}>{fmt.desc}</p>
                    </div>

                    {}
                    <div 
                      className={`absolute bottom-4 right-4 w-5 h-5 rounded-full flex items-center justify-center shadow-lg z-10 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${c.check} ${
                        Selected ? "scale-100 opacity-100" : "scale-0 opacity-0 pointer-events-none"
                      }`}
                    >
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  </button>
                );
              })}
            </div>
            
            <AnimatePresence>
              {format !== "TRADITIONAL" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-3.5 text-[11px] text-amber-300/90 bg-amber-500/[0.04] rounded-xl border border-amber-500/15 flex gap-2.5 backdrop-blur-sm">
                    <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      {format === "AVATAR" 
                        ? "Spokesperson layout selected. Voice lines will be mapped to a virtual talking avatar workspace." 
                        : "Cinematic VEO mode generates high-fidelity assets for each scene blueprint instead of fetching stock clips."}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {}
          <motion.div custom={2} variants={sectionVariant} initial="hidden" animate="show" className="space-y-4">
            <h3 className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest flex items-center gap-2 font-mono">
              <Palette className="w-3.5 h-3.5 text-muted-foreground/40" />
              <span>2. Style Template</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {currentThemes.map((theme, idx) => {
                const Selected = selectedTheme === theme.id;
                const slug = theme.slug || theme.id;
                const themeColor = slug === "archive" ? "#d97706" : slug === "clean" ? "#3b82f6" : "#ef4444";
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedTheme(theme.id)}
                    onMouseMove={handleMouseMove}
                    style={{
                      "--spotlight-color": slug === "archive" ? "rgba(245, 158, 11, 0.08)" : slug === "bold" ? "rgba(239, 68, 68, 0.08)" : "rgba(99, 102, 241, 0.08)",
                      "--spotlight-color-border": slug === "archive" ? "rgba(245, 158, 11, 0.32)" : slug === "bold" ? "rgba(239, 68, 68, 0.32)" : "rgba(99, 102, 241, 0.32)"
                    } as React.CSSProperties}
                    className={`spotlight-card theme-card-container rounded-2xl p-3.5 text-left relative overflow-hidden flex flex-col justify-between border group cursor-pointer will-change-[border-color,box-shadow] transition-[border-color,box-shadow,background-color] duration-300 ease-out ${
                      Selected
                        ? `selected ${
                            slug === "archive"
                              ? "border-amber-500/70 bg-amber-500/[0.06] glow-selected-amber"
                              : slug === "bold"
                              ? "border-red-500/70 bg-red-500/[0.06] glow-selected-pink"
                              : "border-primary/70 bg-primary/[0.06] glow-selected"
                          }`
                        : "border-white/[0.05] hover:border-white/[0.12]"
                    }`}
                  >
                    {}
                    <div className={`absolute inset-0 z-20 pointer-events-none rounded-2xl overflow-hidden transition-opacity duration-500 ease-out ${Selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} style={{ transform: 'translateZ(0)', willChange: 'opacity' }}>
                      <div className="revolving-border-mask">
                        <div 
                          className="revolving-border-gradient" 
                          style={{ 
                            background: `conic-gradient(from 0deg, transparent 50%, ${slug === 'archive' ? 'rgba(245,158,11,1)' : slug === 'bold' ? 'rgba(239,68,68,1)' : 'rgba(99,102,241,1)'} 100%)` 
                          }} 
                        />
                      </div>
                    </div>

                    <div className="space-y-3.5 w-full">
                      {}
                      <div
                        className={`aspect-video border border-white/[0.06] rounded-xl flex flex-col justify-between p-2.5 relative shadow-inner overflow-hidden ${
                          slug === "archive" ? "sepia-[0.25]" : ""
                        }`}
                        style={{ background: slug === "archive" ? "#1e1812" : slug === "clean" ? "#0f1624" : "#220e0a" }}
                      >
                        {}
                        {slug === "archive" && (
                          <div className={`film-noise-overlay absolute inset-0 pointer-events-none mix-blend-overlay opacity-15 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9Ii4xNSIvPgo8L3N2Zz4=')] ${
                            Selected ? "film-noise-active" : ""
                          }`} />
                        )}

                        {}
                        <div 
                          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" 
                          style={{
                            background: slug === "archive" ? "radial-gradient(circle at 50% 50%, rgba(217, 119, 6, 0.35), transparent 70%)" :
                                        slug === "clean" ? "radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.25), transparent 70%)" :
                                        "radial-gradient(circle at 50% 50%, rgba(239, 68, 68, 0.35), transparent 70%)",
                            animation: "slowPulseGlow 4s ease-in-out infinite alternate",
                            willChange: "opacity"
                          }}
                        />

                        {}
                        <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none" />

                        <div className="flex justify-between items-start relative z-10">
                          <span className={`text-[7px] font-black tracking-[0.15em] font-mono uppercase px-1.5 py-0.5 rounded-md bg-black/60 border text-zinc-400 backdrop-blur-sm ${
                            slug === "archive" ? "border-amber-500/20 text-amber-300/80" :
                            slug === "bold" ? "border-red-500/20 text-red-300/80" :
                            "border-white/[0.06]"
                          }`}>
                            {slug}
                          </span>
                        </div>
                        
                        {}
                        <div className="my-1 text-center relative z-10 overflow-hidden px-2">
                          <p style={{
                            fontFamily: slug === "archive" ? "Georgia, serif" : slug === "bold" ? "Impact, sans-serif" : "inherit",
                            color: slug === "bold" ? "#facc15" : "#ffffff",
                            fontSize: slug === "bold" ? "9px" : "8px",
                            textTransform: slug === "bold" ? "uppercase" : "none",
                            letterSpacing: slug === "bold" ? "0.06em" : "0.02em"
                          }} className={`font-bold truncate drop-shadow-lg transition-transform duration-1000 ease-out group-hover:scale-105 ${slug === "bold" ? "text-glow-active" : ""}`}>
                            Frank Matthews
                          </p>
                        </div>

                        {}
                        <div className="w-full space-y-1 relative z-10 bg-black/50 p-1.5 rounded-lg border border-white/[0.04]">
                          <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden relative shadow-inner">
                            <div className={`h-full rounded-full ${
                              slug === "archive" ? "bg-amber-500/80 w-2/3" :
                              slug === "clean" ? "bg-blue-500/80 w-1/2" :
                              "bg-red-500/80 w-4/5"
                            }`} />
                            <div className="absolute inset-y-0 left-0 w-full overflow-hidden pointer-events-none">
                              <div className={`h-full w-full relative playhead-sweep-container transition-opacity duration-300 ${
                                Selected ? "opacity-100" : "opacity-0 group-hover:opacity-80"
                              }`}>
                                <div className="absolute right-0 top-0 w-[2px] h-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.7)]" />
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-0.5 opacity-60">
                            <div className="h-0.5 bg-white/20 rounded flex-1" />
                            <div className="h-0.5 bg-white/30 rounded flex-[2]" />
                            <div className="h-0.5 bg-white/10 rounded flex-1" />
                          </div>
                        </div>
                      </div>

                      <div className="px-0.5">
                        <p className="text-[13px] font-bold text-foreground leading-none">{theme.name}</p>
                        <p className="text-[11px] text-muted-foreground/70 mt-2 leading-relaxed">{theme.description || "Style template mapping design rules to video segments."}</p>
                      </div>
                    </div>
                    <div
                      className={`absolute top-3 right-3 w-5 h-5 rounded-full flex items-center justify-center z-30 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                        Selected
                          ? `scale-100 opacity-100 shadow-lg ${
                              slug === "archive"
                                ? "bg-amber-500 shadow-amber-500/30"
                                : slug === "bold"
                                ? "bg-red-500 shadow-red-500/30"
                                : "bg-primary shadow-primary/30"
                            }`
                          : "scale-0 opacity-0 pointer-events-none"
                      }`}
                    >
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>

          {}
          <motion.div custom={3} variants={sectionVariant} initial="hidden" animate="show" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest flex items-center gap-2 font-mono">
                <FileText className="w-3.5 h-3.5 text-muted-foreground/40" />
                <span>3. Script & Context</span>
              </h3>
              
              <div className="relative z-20">
                <button
                  type="button"
                  onClick={() => setTemplatesOpen(!templatesOpen)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/20 bg-primary/[0.06] hover:bg-primary/[0.12] text-primary text-[10px] font-bold transition-all cursor-pointer backdrop-blur-sm"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Choose Template</span>
                  <ChevronDown className={`w-3 h-3 opacity-60 transition-transform duration-200 ${templatesOpen ? "rotate-180" : ""}`} />
                </button>
                
                <AnimatePresence>
                  {templatesOpen && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setTemplatesOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="absolute right-0 mt-2 w-64 rounded-2xl border border-border/60 bg-card/95 backdrop-blur-2xl p-3 shadow-2xl z-40"
                      >
                        <p className="text-[9px] font-bold text-muted-foreground/40 uppercase tracking-wider font-mono px-2 mb-2">Script Templates</p>
                        <div className="space-y-0.5">
                          {scriptTemplates.map((tpl) => (
                            <button
                              key={tpl.name}
                              type="button"
                              onClick={() => handleApplyTemplate(tpl)}
                              className="w-full text-left px-3 py-2 rounded-xl hover:bg-secondary/50 text-[12px] text-foreground/80 hover:text-white transition-all cursor-pointer font-medium"
                            >
                              {tpl.name}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.06] bg-card/30 backdrop-blur-sm p-6 space-y-5 shadow-xl relative overflow-hidden">
              {}
              <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/30 to-transparent" />

              {}
              <div className="space-y-2 group/input">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-wider font-mono group-hover/input:text-muted-foreground/60 transition-colors duration-200">Project Title</label>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Enter project title (e.g. Frank Matthews, Promo Teaser)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-black/20 hover:bg-black/30 focus:bg-black/35 border border-white/[0.04] hover:border-white/[0.08] focus:border-primary/50 focus:ring-4 focus:ring-primary/10 px-4 py-3 rounded-xl text-[13px] text-foreground outline-none transition-all duration-200 placeholder:text-muted-foreground/25 font-medium shadow-inner"
                  />
                </div>
              </div>

              {}
              <div className="space-y-2 group/textarea">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <label className="block text-[10px] font-bold text-muted-foreground/40 uppercase tracking-wider font-mono group-hover/textarea:text-muted-foreground/60 transition-colors duration-200">Narration Script</label>
                    <button
                      type="button"
                      onClick={() => setShowAiWriter(!showAiWriter)}
                      className="flex items-center gap-1.5 text-[9px] font-bold text-primary hover:text-primary-foreground hover:bg-primary/20 bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-md transition-all cursor-pointer font-mono animate-pulse hover:animate-none"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>Write with AI</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[9px] font-mono text-muted-foreground/40 bg-white/[0.02] border border-white/[0.04] px-2 py-0.5 rounded-md">
                    <span>{estimation.charCount} chars</span>
                    <span className="opacity-30">•</span>
                    <span>{estimation.wordCount} words</span>
                    {estimation.wordCount > 0 && (
                      <>
                        <span className="opacity-30">•</span>
                        <span className="text-primary/80 font-bold">~{formatDuration(estimation.duration)}</span>
                      </>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {showAiWriter && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 bg-secondary/5 border border-border/40 rounded-xl space-y-4 shadow-sm relative overflow-hidden my-1">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full blur-xl pointer-events-none" />
                        
                        <div className="space-y-1.5">
                          <label className="block text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Topic / Prompt</label>
                          <input
                            type="text"
                            value={aiPrompt}
                            onChange={(e) => setAiPrompt(e.target.value)}
                            disabled={isGeneratingScript}
                            className="w-full bg-black/20 border border-border/40 hover:border-border/60 focus:border-primary/50 px-3.5 py-2 rounded-lg text-xs outline-none transition-all placeholder:text-muted-foreground/20 shadow-inner"
                            placeholder="e.g., Explain the core concept of quantum gravity in a simple way"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Tone of Narration</label>
                            <select
                              value={aiTone}
                              onChange={(e) => setAiTone(e.target.value)}
                              disabled={isGeneratingScript}
                              className="w-full bg-black/20 border border-border/40 px-3 py-2 rounded-lg text-xs outline-none text-muted-foreground focus:text-foreground cursor-pointer transition-colors shadow-inner"
                            >
                              <option value="informative">Informative / Educational</option>
                              <option value="dramatic">Bold / Dramatic</option>
                              <option value="cinematic">Cinematic Storytelling</option>
                              <option value="energetic">Energetic / Fast-paced</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest font-mono">Target Script Length</label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {[
                                { id: "short", label: "Short (~110w)" },
                                { id: "medium", label: "Medium (~280w)" },
                                { id: "long", label: "Long (~650w)" }
                              ].map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={isGeneratingScript}
                                  onClick={() => setAiLength(opt.id)}
                                  className={`py-1.5 text-[9px] font-bold font-mono rounded-lg border transition-all cursor-pointer ${
                                    aiLength === opt.id
                                      ? "bg-primary/10 border-primary/30 text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                                      : "bg-black/10 border-transparent text-muted-foreground hover:text-foreground hover:bg-black/20"
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {aiWriterError && (
                          <p className="text-[10px] font-semibold text-red-400">{aiWriterError}</p>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/20">
                          <button
                            type="button"
                            disabled={isGeneratingScript}
                            onClick={() => { setShowAiWriter(false); setAiPrompt(""); }}
                            className="px-3 py-1.5 text-[10px] font-bold text-muted-foreground hover:text-foreground cursor-pointer transition-colors font-mono"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isGeneratingScript}
                            onClick={handleGenerateScript}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-[10px] rounded-lg shadow-md disabled:opacity-50 transition-all cursor-pointer font-mono"
                          >
                            {isGeneratingScript ? (
                              <>
                                <span className="w-2.5 h-2.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                                <span>Writing...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3 h-3" />
                                <span>Generate Script</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="relative">
                  <textarea
                    placeholder="Paste or write your full script here. The engine splits this into scenes, synthesizes audio, and binds visual assets accordingly."
                    value={script}
                    onChange={(e) => setScript(e.target.value)}
                    className="w-full min-h-[180px] bg-black/20 hover:bg-black/30 focus:bg-black/35 border border-white/[0.04] hover:border-white/[0.08] focus:border-primary/50 focus:ring-4 focus:ring-primary/10 px-4 py-3.5 rounded-xl text-[13px] text-foreground outline-none transition-all duration-200 resize-y font-sans leading-relaxed placeholder:text-muted-foreground/25 shadow-inner"
                  />
                </div>
              </div>
            </div>
          </motion.div>

          {}
          <motion.div custom={4} variants={sectionVariant} initial="hidden" animate="show" className="space-y-4">
            <h3 className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest flex items-center gap-2 font-mono">
              <Volume2 className="w-3.5 h-3.5 text-muted-foreground/40" />
              <span>4. Voice Narrator</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {currentVoices.map((voice, idx) => {
                const Selected = selectedVoice === voice.id;
                const IsPlaying = playingVoiceId === voice.id;
                const detailsText = `${voice.providerId?.startsWith("aura-") ? "Deepgram" : voice.provider} · ${voice.gender || "Male"}${voice.accent ? ` (${voice.accent})` : ""}`;
                
                return (
                  <motion.div
                    key={voice.id}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedVoice(voice.id); } }}
                    onClick={() => setSelectedVoice(voice.id)}
                    onMouseMove={handleMouseMove}
                    style={{
                      "--spotlight-color": "rgba(99, 102, 241, 0.08)",
                      "--spotlight-color-border": "rgba(99, 102, 241, 0.32)"
                    } as React.CSSProperties}
                    variants={cardHover}
                    initial="rest"
                    whileHover="hover"
                    whileTap={{ scale: 0.98 }}
                    className={`spotlight-card voice-card-container rounded-2xl p-4 text-left relative transition-all duration-300 flex flex-col justify-between border cursor-pointer overflow-hidden group ${
                      Selected
                        ? "selected border-primary/70 bg-primary/[0.06] glow-selected-voice"
                        : "border-white/[0.05] hover:border-white/[0.12]"
                    }`}
                  >
                    {}
                    <div className={`absolute inset-0 z-20 pointer-events-none rounded-2xl overflow-hidden transition-opacity duration-500 ease-out ${Selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} style={{ transform: 'translateZ(0)', willChange: 'opacity' }}>
                      <div className="revolving-border-mask">
                        <div 
                          className="revolving-border-gradient" 
                          style={{ 
                            background: `conic-gradient(from 0deg, transparent 50%, rgba(99,102,241,1) 100%)` 
                          }} 
                        />
                      </div>
                    </div>

                    <div className="space-y-3 w-full relative z-10">
                      <div className="flex items-center justify-between w-full">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 ${Selected ? "bg-gradient-to-br from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/20" : "bg-gradient-to-br from-zinc-700 to-zinc-800 text-muted-foreground/60 group-hover:from-zinc-600 group-hover:to-zinc-700 group-hover:text-muted-foreground"}`}>
                          <VolumeIcon className="w-[16px] h-[16px]" strokeWidth={1.8} />
                        </div>
                        
                        <button
                          onClick={(e) => handlePlayVoice(voice.id, e)}
                          className={`w-8 h-8 rounded-full border transition-all duration-300 flex items-center justify-center cursor-pointer relative z-20 hover:scale-105 active:scale-95 ${
                            IsPlaying
                              ? "bg-primary border-primary text-white shadow-lg shadow-primary/30"
                              : "bg-white/[0.04] border-white/[0.06] text-muted-foreground hover:text-foreground hover:bg-white/[0.08] hover:border-white/[0.15]"
                          }`}
                          title="Listen Preview"
                        >
                          {IsPlaying ? (
                            <span className="flex gap-[2px] items-end h-3">
                              <span className="w-[2px] h-1.5 bg-white rounded-full voice-bar" />
                              <span className="w-[2px] h-3 bg-white rounded-full voice-bar" />
                              <span className="w-[2px] h-2 bg-white rounded-full voice-bar" />
                            </span>
                          ) : (
                            <Play className="w-3 h-3 fill-current ml-0.5" />
                          )}
                        </button>
                      </div>
                      
                      {}
                      <div 
                        className="h-8 flex items-end gap-[1.5px] bg-black/30 p-1.5 rounded-xl border border-white/[0.04] overflow-hidden relative"
                        style={{
                          maskImage: "linear-gradient(to right, transparent, white 15%, white 85%, transparent)",
                          WebkitMaskImage: "linear-gradient(to right, transparent, white 15%, white 85%, transparent)"
                        }}
                      >
                        {Array.from({ length: 28 }).map((_, i) => {
                           const heights = [
                             30, 45, 60, 35, 15, 40, 75, 90, 65, 35, 15, 25, 50, 80,
                             95, 70, 40, 15, 30, 60, 85, 50, 25, 45, 70, 35, 20, 10
                           ];
                           const hVal = heights[(i + idx * 7) % heights.length];
                           return (
                             <div
                               key={i}
                               className={`voice-bar-element flex-1 rounded-full transition-all duration-300 ${
                                 IsPlaying 
                                   ? "bg-indigo-400 voice-bar" 
                                   : Selected 
                                   ? "bg-indigo-500/60 voice-bar-selected" 
                                   : "bg-muted-foreground/12 group-hover:bg-muted-foreground/25"
                               }`}
                               style={{
                                 height: `${hVal}%`,
                                 animationDelay: `${(i * 0.025).toFixed(3)}s`
                               }}
                             />
                           );
                        })}
                      </div>

                      <div>
                        <p className="text-[13px] font-bold text-foreground leading-none">{voice.name}</p>
                        <p className="text-[9px] text-muted-foreground/50 mt-1.5 uppercase font-mono tracking-wider font-semibold">
                          {detailsText}
                        </p>
                        <p className="text-[11px] text-muted-foreground/70 mt-2.5 leading-relaxed">
                          {voice.description || "Natural AI voice synthesized for high fidelity narration."}
                        </p>
                      </div>
                    </div>
                    {}
                    <div
                      className={`absolute top-3 right-3 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30 z-20 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                        Selected ? "scale-100 opacity-100 rotate-0" : "scale-0 opacity-0 -rotate-45 pointer-events-none"
                      }`}
                    >
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>

          {}
          <motion.div custom={5} variants={sectionVariant} initial="hidden" animate="show" className="rounded-2xl border border-border/40 overflow-hidden bg-card/20 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setAdvancedOpen(!advancedOpen)}
              className="w-full px-6 py-5 flex items-center justify-between hover:bg-card/30 transition-all duration-200 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="p-2 rounded-xl bg-primary/10 border border-primary/15">
                  <Sliders className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h4 className="text-[13px] font-bold text-foreground">Canvas &amp; Advanced Settings</h4>
                  <p className="text-[11px] text-muted-foreground/60 mt-0.5">Captions, transitions, audio levels, overlays, and snapping.</p>
                </div>
              </div>
              <motion.div
                animate={{ rotate: advancedOpen ? 180 : 0 }}
                transition={{ duration: 0.25 }}
              >
                <ChevronDown className="w-4 h-4 text-muted-foreground/50" />
              </motion.div>
            </button>
            
            <AnimatePresence>
              {advancedOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden border-t border-border/30"
                >
                  <div className="p-6 space-y-7 bg-black/15">
                    {}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider font-mono flex items-center gap-1.5">
                          <Type className="w-3.5 h-3.5" /> Subtitle Style
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {([ { id: "sleek" as const, label: "Sleek Block" }, { id: "outline" as const, label: "Classic Outline" }, { id: "zoom" as const, label: "Dynamic Zoom" }, { id: "tiktok" as const, label: "TikTok Kinetic" } ]).map((cap) => (
                            <button key={cap.id} type="button" onClick={() => setCaptionStyle(cap.id)}
                              className={`py-2.5 px-3 rounded-xl border text-[11px] font-semibold text-center transition-all duration-200 cursor-pointer ${
                                captionStyle === cap.id ? "bg-primary/10 border-primary/40 text-primary shadow-sm" : "bg-card/20 border-border/30 text-muted-foreground/60 hover:text-foreground hover:border-border/60"
                              }`}>{cap.label}</button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider font-mono flex items-center gap-1.5">
                          <Settings className="w-3.5 h-3.5" /> Clip Transition
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {([ { id: "none" as const, label: "None (Cut)" }, { id: "crossfade" as const, label: "Crossfade" }, { id: "slide" as const, label: "Slide" }, { id: "zoom" as const, label: "Zoom Wave" }, { id: "grid" as const, label: "Grid Flip" } ]).map((trans) => (
                            <button key={trans.id} type="button" onClick={() => setTransitionStyle(trans.id)}
                              className={`py-2.5 px-3 rounded-xl border text-[11px] font-semibold text-center transition-all duration-200 cursor-pointer ${
                                transitionStyle === trans.id ? "bg-primary/10 border-primary/40 text-primary shadow-sm" : "bg-card/20 border-border/30 text-muted-foreground/60 hover:text-foreground hover:border-border/60"
                              }`}>{trans.label}</button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {}
                    <div className="space-y-3 pt-5 border-t border-border/15">
                      <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider font-mono flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5" /> Background Canvas
                      </label>
                      <div className="flex gap-1.5">
                        {(["color", "gradient", "image"] as BackgroundType[]).map((type) => (
                          <button key={type} type="button"
                            onClick={() => setBackground({ type, value: type === "color" ? "#0a0a0c" : type === "gradient" ? "linear-gradient(135deg, #180c2e 0%, #08080c 100%)" : "" })}
                            className={`px-3.5 py-2 text-[11px] font-semibold rounded-xl border cursor-pointer transition-all duration-200 ${
                              background.type === type ? "bg-secondary/60 border-border/60 text-white" : "bg-transparent border-transparent text-muted-foreground/50 hover:text-foreground"
                            }`}>{type.charAt(0).toUpperCase() + type.slice(1)}</button>
                        ))}
                      </div>

                      {background.type === "color" && (
                        <div className="flex items-center gap-3">
                          <input type="color" value={background.value} onChange={(e) => setBackground({ ...background, value: e.target.value })} className="w-9 h-9 rounded-lg cursor-pointer border border-border bg-transparent p-0.5" />
                          <input type="text" placeholder="#0a0a0c" value={background.value} onChange={(e) => setBackground({ ...background, value: e.target.value })} className="w-32 bg-secondary/15 border border-border/40 hover:border-border/80 px-3 py-2 rounded-xl text-xs text-foreground focus:border-primary/60 outline-none transition-all" />
                        </div>
                      )}
                      {background.type === "gradient" && (
                        <div className="space-y-3">
                          <input type="text" placeholder="linear-gradient(135deg, #180c2e 0%, #08080c 100%)" value={background.value} onChange={(e) => setBackground({ ...background, value: e.target.value })} className="w-full bg-secondary/15 border border-border/40 hover:border-border/80 px-3 py-2.5 rounded-xl text-xs text-foreground focus:border-primary/60 outline-none transition-all" />
                          <div className="flex gap-2">
                            {["linear-gradient(135deg, #180c2e 0%, #08080c 100%)", "linear-gradient(135deg, #09153a 0%, #070709 100%)", "linear-gradient(135deg, #25091c 0%, #070709 100%)"].map((g) => (
                              <button key={g} type="button" onClick={() => setBackground({ ...background, value: g })}
                                className={`w-10 h-10 rounded-xl border shadow-inner cursor-pointer transition-all duration-200 hover:scale-105 ${background.value === g ? "border-primary ring-2 ring-primary/20" : "border-border/50 hover:border-border"}`}
                                style={{ background: g }} />
                            ))}
                          </div>
                        </div>
                      )}
                      {background.type === "image" && (
                        <input type="text" placeholder="Paste image URL" value={background.value} onChange={(e) => setBackground({ ...background, value: e.target.value })} className="w-full bg-secondary/15 border border-border/40 hover:border-border/80 px-3 py-2.5 rounded-xl text-xs text-foreground focus:border-primary/60 outline-none transition-all" />
                      )}
                    </div>

                    {}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-border/15">
                      <div className="space-y-3">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider font-mono">Drop Shadow</label>
                        <div className="grid grid-cols-4 gap-2">
                          {([ { id: "none" as const, label: "None" }, { id: "soft" as const, label: "Soft" }, { id: "deep" as const, label: "Deep" }, { id: "glow" as const, label: "Glow" } ]).map((s) => (
                            <button key={s.id} type="button" onClick={() => setDropShadow(s.id)}
                              className={`py-2 rounded-xl border text-[10px] font-semibold text-center transition-all duration-200 cursor-pointer ${
                                dropShadow === s.id ? "bg-primary/10 border-primary/40 text-primary" : "bg-card/20 border-border/30 text-muted-foreground/50 hover:text-foreground"
                              }`}>{s.label}</button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider font-mono">Canvas Filters</label>
                        <div className="grid grid-cols-4 gap-2">
                          {([ { id: "none" as const, label: "None" }, { id: "film-grain" as const, label: "Grain" }, { id: "vignette" as const, label: "Vignette" }, { id: "light-leak" as const, label: "Light" } ]).map((o) => (
                            <button key={o.id} type="button" onClick={() => setOverlayStyle(o.id)}
                              className={`py-2 rounded-xl border text-[10px] font-semibold text-center transition-all duration-200 cursor-pointer ${
                                overlayStyle === o.id ? "bg-primary/10 border-primary/40 text-primary" : "bg-card/20 border-border/30 text-muted-foreground/50 hover:text-foreground"
                              }`}>{o.label}</button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {}
                    <div className="space-y-4 pt-5 border-t border-border/15">
                      <label className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider font-mono flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5" /> Audio Levels
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        {[
                          { label: "Background Music", value: musicVolume, set: setMusicVolume, defaultValue: 30 },
                          { label: "Voiceover Track", value: voiceVolume, set: setVoiceVolume, defaultValue: 85 },
                          { label: "Sound Effects", value: sfxVolume, set: setSfxVolume, defaultValue: 50 }
                        ].map((s) => (
                          <div key={s.label} className="space-y-1.5 select-none">
                            <div className="flex justify-between text-[10px] text-muted-foreground/60">
                              <span>{s.label}</span>
                              <span className="font-mono text-foreground/70">{s.value}% <span className="opacity-45 font-sans">({convertToDb(s.value)})</span></span>
                            </div>
                            
                            <div className="relative pt-5 pb-2 group/slider">
                              {}
                              <div
                                className="absolute top-0 bg-zinc-950/90 border border-white/10 text-[9px] font-mono font-bold text-white px-2 py-0.5 rounded shadow-xl opacity-0 group-hover/slider:opacity-100 transition-opacity pointer-events-none z-30"
                                style={{
                                  left: `${s.value}%`,
                                  transform: "translate(-50%, -2px)",
                                  transition: "left 0.05s ease-out, opacity 0.2s ease"
                                }}
                              >
                                {s.value}% ({convertToDb(s.value)})
                              </div>

                              <input
                                type="range"
                                min="0"
                                max="100"
                                value={s.value}
                                onChange={(e) => s.set(Number(e.target.value))}
                                onDoubleClick={() => s.set(s.defaultValue)}
                                title="Double-click to reset to default"
                                className="w-full h-1 appearance-none cursor-pointer range-studio relative z-20"
                                style={{
                                  background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${s.value}%, rgba(255,255,255,0.08) ${s.value}%, rgba(255,255,255,0.08) 100%)`
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {}
                    <div className="flex items-center gap-3 pt-5 border-t border-border/15 select-none">
                      <input type="checkbox" id="magnetic" checked={magneticSnapping} onChange={(e) => setMagneticSnapping(e.target.checked)} className="w-4 h-4 rounded border-border text-primary focus:ring-primary accent-primary bg-secondary" />
                      <label htmlFor="magnetic" className="text-[12px] text-muted-foreground/70 cursor-pointer">
                        Enable Magnetic Snapping — clips align to audio cues automatically
                      </label>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {}
        <div className="lg:col-span-1 lg:sticky lg:top-20 space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <Card className="glass-card relative overflow-hidden border border-white/[0.06] rounded-2xl shadow-2xl bg-[#111116]/30 backdrop-blur-md">
              {}
              <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
              
              <CardContent className="p-6 space-y-7">
                <h3 className="text-[10px] font-bold text-foreground uppercase tracking-widest flex items-center gap-2 font-mono">
                  <MousePointerClick className="w-3.5 h-3.5 text-primary" />
                  <span>Video Machine Summary</span>
                </h3>

                <div className="space-y-5">
                  {}
                  <div className="space-y-4">
                    <div className="flex justify-center items-center bg-black/50 border border-white/[0.04] rounded-2xl overflow-hidden p-3 h-[260px] relative shadow-[inset_0_4px_30px_rgba(0,0,0,0.8)]">
                      {}
                      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:1.5rem_1.5rem] pointer-events-none" />
                      
                      {}
                      <div className="absolute top-4 left-4 w-3.5 h-3.5 border-t border-l border-white/20 pointer-events-none z-20" />
                      <div className="absolute top-4 right-4 w-3.5 h-3.5 border-t border-r border-white/20 pointer-events-none z-20" />
                      <div className="absolute bottom-4 left-4 w-3.5 h-3.5 border-b border-l border-white/20 pointer-events-none z-20" />
                      <div className="absolute bottom-4 right-4 w-3.5 h-3.5 border-b border-r border-white/20 pointer-events-none z-20" />
                      
                      {}
                      <div className="absolute top-4 left-4 flex items-center gap-1.5 z-20 pointer-events-none">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 rec-dot-active" />
                        <span className="text-[8px] font-black text-red-500 uppercase tracking-widest font-mono leading-none">REC</span>
                      </div>

                      {}
                      <div className="absolute top-4 right-4 text-[8px] font-bold text-zinc-400 font-mono tracking-widest z-20 pointer-events-none leading-none">
                        00:00:0{Math.floor(estimation.duration % 10).toFixed(0)}:12
                      </div>

                      <motion.div
                        layout
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className="rounded-xl border border-white/[0.08] shadow-2xl flex flex-col items-center justify-center p-4 text-center relative overflow-hidden"
                        style={{
                          aspectRatio: aspectRatio === "16:9" ? "16/9" : "9/16",
                          maxHeight: "100%",
                          maxWidth: "100%",
                          height: aspectRatio === "16:9" ? "auto" : "100%",
                          width: aspectRatio === "16:9" ? "100%" : "auto",
                          background: background.type === "gradient" ? background.value : background.type === "color" ? background.value : background.value ? `url(${background.value}) center/cover no-repeat` : "#0a0a0c",
                        }}
                      >
                        {}
                        {overlayStyle === "film-grain" && <div className="absolute inset-0 mix-blend-overlay opacity-25 pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9Ii4xNSIvPgo8L3N2Zz4=')] film-noise-active" />}
                        {overlayStyle === "vignette" && <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_20%,rgba(0,0,0,0.85))] pointer-events-none" />}
                        {overlayStyle === "light-leak" && <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/20 via-transparent to-red-500/15 pointer-events-none mix-blend-screen animate-pulse" style={{ animationDuration: "6s" }} />}
                        
                        <div className="absolute inset-0 bg-black/25 pointer-events-none" />
                        
                        {background.type === "image" && !background.value && <ImageIcon className="w-6 h-6 text-muted-foreground/40 relative z-10 animate-pulse" />}

                        {}
                        <div className="relative z-10 p-3 text-center w-full max-w-[95%] flex flex-col items-center gap-1.5">
                          <div className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/5 inline-block max-w-full">
                            <span style={{
                              fontFamily: selectedTheme === "archive" ? "Georgia, serif" : selectedTheme === "bold" ? "Impact, sans-serif" : "inherit",
                              color: selectedTheme === "bold" ? "#facc15" : "#ffffff",
                              textTransform: selectedTheme === "bold" ? "uppercase" : "none",
                              textShadow: dropShadow === "soft" ? "1px 1px 4px rgba(0,0,0,0.8)" : dropShadow === "deep" ? "3px 3px 0px rgba(0,0,0,0.9)" : dropShadow === "glow" ? "0 0 10px rgba(99,102,241,0.8)" : "none"
                            }} className={`font-black tracking-tight leading-none block break-words ${selectedTheme === "bold" ? "text-xs text-glow-active" : selectedTheme === "archive" ? "italic text-[11px]" : "text-[10px]"}`}>
                              {title || "Frank Matthews"}
                            </span>
                          </div>
                          <span className="text-[7.5px] text-zinc-300 font-semibold tracking-wide drop-shadow-md max-w-full truncate px-1">
                            {script ? `"${script.slice(0, 35)}..."` : '"the kingpin who vanished"'}
                          </span>
                        </div>

                        {}
                        <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center gap-1 z-20 bg-black/75 backdrop-blur-md px-1.5 py-0.5 rounded border border-white/[0.04] pointer-events-none opacity-80">
                          <Play className="w-1.5 h-1.5 text-white fill-white shrink-0" />
                          <div className="flex-1 h-0.5 bg-white/20 rounded-full relative overflow-hidden">
                            <div className="absolute left-0 top-0 h-full w-[40%] bg-indigo-500 rounded-full" />
                          </div>
                          <span className="text-[4px] text-zinc-400 font-mono leading-none shrink-0">
                            {formatDuration(estimation.duration)}
                          </span>
                        </div>

                        <div className="absolute bottom-6 right-2 flex items-center gap-1 z-10">
                          <span className="text-[6px] uppercase tracking-widest font-mono font-bold text-zinc-300 px-1.5 py-0.5 rounded-md bg-black/70 border border-white/[0.06] leading-none backdrop-blur-sm">
                            {format === "TRADITIONAL" ? "B-Roll" : format === "AVATAR" ? "Avatar" : "VEO"}
                          </span>
                          <span className="text-[6px] uppercase tracking-widest font-mono font-bold text-indigo-300 px-1.5 py-0.5 rounded-md bg-indigo-950/60 border border-indigo-500/20 leading-none backdrop-blur-sm">
                            {aspectRatio}
                          </span>
                        </div>
                      </motion.div>
                    </div>
                    
                    {}
                    <div className="bg-black/20 border border-white/[0.04] p-1 rounded-xl flex gap-1 justify-center w-fit mx-auto shadow-inner">
                      {[
                        { id: "16:9" as const, label: "Landscape 16:9", icon: Tv },
                        { id: "9:16" as const, label: "Vertical 9:16", icon: Smartphone }
                      ].map((ratio) => {
                        const Sel = aspectRatio === ratio.id;
                        const RIcon = ratio.icon;
                        return (
                          <button
                            key={ratio.id}
                            type="button"
                            onClick={() => setAspectRatio(ratio.id)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10.5px] font-bold transition-all duration-250 cursor-pointer ${
                              Sel 
                                ? "bg-primary text-white border border-white/10 shadow-lg shadow-primary/15" 
                                : "text-muted-foreground/60 hover:text-foreground/80 hover:bg-white/[0.02]"
                            }`}
                          >
                            <RIcon className="w-3.5 h-3.5" />
                            <span>{ratio.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {}
                  <div className="space-y-0 bg-black/15 border border-white/[0.03] rounded-2xl p-4 shadow-inner">
                    {[
                      { label: "Format", value: format === "TRADITIONAL" ? "Classic YTA" : format === "AVATAR" ? "Digital Avatar" : "Ultra VEO", icon: Layers, mono: true },
                      { label: "Style", value: currentThemes.find(t => t.id === selectedTheme)?.name || "None", icon: Palette },
                      { label: "Voice", value: currentVoices.find(v => v.id === selectedVoice)?.name || "None", icon: Volume2 },
                      { label: "Words", value: `${estimation.wordCount}`, icon: FileText, mono: true },
                      { label: "Duration", value: formatDuration(estimation.duration), icon: Clock, mono: true },
                    ].map((item) => {
                      const MetaIcon = item.icon;
                      return (
                        <div key={item.label} className="flex items-center justify-between py-3 border-b border-white/[0.04] last:border-0 text-xs">
                          <span className="text-muted-foreground/60 font-medium flex items-center gap-2">
                            <MetaIcon className="w-3.5 h-3.5 text-muted-foreground/40" />
                            {item.label}
                          </span>
                          <span className={`font-extrabold text-foreground/90 ${item.mono ? "font-mono text-[11px]" : "text-[12px]"}`}>{item.value}</span>
                        </div>
                      );
                    })}
                    
                    {}
                    <div className="flex items-center justify-between pt-3 text-xs">
                      <span className="text-muted-foreground/60 font-medium flex items-center gap-2">
                        <Coins className="w-3.5 h-3.5 text-amber-500/80" />
                        Credits Required
                      </span>
                      <motion.span
                        key={estimation.cost}
                        initial={{ scale: 1.2, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-[11px] font-bold text-amber-400 font-mono flex items-center gap-1.5 bg-amber-500/[0.08] border border-amber-500/15 px-2.5 py-1 rounded-full"
                      >
                        {estimation.cost}
                      </motion.span>
                    </div>
                  </div>
                </div>

                {}
                <div className="pt-2">
                  <motion.button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.015, y: -1 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ type: "spring", stiffness: 500, damping: 25 }}
                    className="w-full h-11 gap-2 text-[13px] font-semibold transition-all cursor-pointer rounded-xl relative overflow-hidden bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 bg-[length:200%_auto] hover:bg-[100%_center] text-white flex items-center justify-center border border-white/10 shadow-[0_4px_20px_-4px_rgba(99,102,241,0.3)] hover:shadow-[0_8px_25px_-4px_rgba(99,102,241,0.5)] disabled:opacity-50 disabled:pointer-events-none group shimmer-btn"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2 relative z-10">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Creating...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2 relative z-10">
                        <Zap className="w-4 h-4 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
                        Generate Video
                      </span>
                    )}
                  </motion.button>
                  <Link href="/dashboard" className="block text-center mt-3 text-xs text-muted-foreground/40 hover:text-foreground transition-colors font-semibold">
                    Cancel and exit
                  </Link>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
