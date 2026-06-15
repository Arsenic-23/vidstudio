"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { Check, AlertCircle, Terminal, RefreshCw, Film } from "lucide-react";

interface PipelineStep {
  id: number;
  label: string;
  desc: string;
}

const pipelineSteps: PipelineStep[] = [
  { id: 1, label: "Scene Plan (Ollama / Claude)", desc: "Splits script into structured scene blueprints" },
  { id: 2, label: "Narration (11Labs / Abhibots)", desc: "Generates continuous narration voiceover" },
  { id: 3, label: "Footage Discovery", desc: "Searches Envato, Pexels, Pixabay, Vecteezy, YT & Google" },
  { id: 4, label: "Asset Ranking Engine", desc: "Scores assets by text match, resolution, source tier & duration" },
  { id: 5, label: "Editor Timeline (Remotion)", desc: "Builds multi-track timeline layer configurations" },
  { id: 6, label: "Subtitles & Captions", desc: "Aligns caption timings to word-level audio keys" },
  { id: 7, label: "Editor Preparation (Hetzner)", desc: "Prepares compilation profiles & queue nodes" },
];

export default function ProcessingPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [activeStep, setActiveStep] = useState<number>(1);
  const [percentage, setPercentage] = useState<number>(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string>("");
  const [isDone, setIsDone] = useState(false);

  const logContainerRef = useRef<HTMLDivElement>(null);

  
  const addLog = (msg: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  
  useEffect(() => {
    let active = true;

    
    async function callStage<T>(label: string, path: string): Promise<T> {
      addLog(`→ ${label}…`);
      const res = await fetch(path, { method: "POST" });
      let data: (T & { error?: string }) | null = null;
      try {
        data = await res.json();
      } catch {
        
      }
      if (!res.ok) {
        const msg = data?.error || `${label} failed (HTTP ${res.status})`;
        throw new Error(msg);
      }
      return (data ?? {}) as T;
    }

    async function runPipeline() {
      try {
        setError("");

        
        if (!active) return;
        setActiveStep(1);
        setPercentage(8);
        const plan = await callStage<{ count: number; scenes?: { visualType: string }[] }>(
          "Scene planning",
          `/api/projects/${projectId}/plan`
        );
        addLog(`✓ Planned ${plan.count} scenes from script.`);
        if (Array.isArray(plan.scenes)) {
          addLog(`  scene visual types: ${plan.scenes.map((s) => s.visualType).join(", ")}`);
        }
        setPercentage(25);

        
        if (!active) return;
        setActiveStep(2);
        const narr = await callStage<{ provider: string; duration: number; wordTimings?: unknown[] }>(
          "Narration",
          `/api/projects/${projectId}/narrate`
        );
        addLog(`✓ Narration ready — provider=${narr.provider}, ${Number(narr.duration).toFixed(1)}s, ${narr.wordTimings?.length ?? 0} word timings.`);
        if (narr.provider === "SYNTHETIC") {
          addLog(`  ⚠ TTS provider unavailable — using synthetic (silent) narration for now.`);
        }
        setPercentage(45);

        
        if (!active) return;
        setActiveStep(3);
        const footage = await callStage<{
          totalScenes: number;
          totalShots: number;
          distinctAssets: number;
          totalDurationMs: number;
          quality?: { score: number; visualChangeRate: number; assetDiversity: number; avgShotLength: number; videoShare: number; issues: string[] };
          sourceDiagnostics?: { source: string; status: string; resultCount: number }[];
        }>("Footage discovery", `/api/projects/${projectId}/footage`);
        setActiveStep(4);
        addLog(`✓ Built ${footage.totalShots} shots across ${footage.totalScenes} scenes (${footage.distinctAssets} distinct assets) in ${footage.totalDurationMs}ms.`);
        if (footage.quality) {
          const q = footage.quality;
          addLog(`  quality score ${q.score}/100 · ${q.visualChangeRate.toFixed(1)} cuts/min · ${(q.assetDiversity * 100).toFixed(0)}% diverse · avg ${q.avgShotLength.toFixed(1)}s/shot · ${(q.videoShare * 100).toFixed(0)}% video`);
          if (q.issues.length) addLog(`  ⚠ ${q.issues.join("; ")}`);
        }
        if (Array.isArray(footage.sourceDiagnostics)) {
          const diag = footage.sourceDiagnostics.map((d) => `${d.source}:${d.status}(${d.resultCount})`).join("  ");
          addLog(`  sources → ${diag}`);
        }
        setPercentage(72);

        
        if (!active) return;
        setActiveStep(5);
        const tl = await callStage<{ timeline?: { duration: number; clips?: { type: string }[] } }>(
          "Timeline generation",
          `/api/projects/${projectId}/timeline`
        );
        const t = tl.timeline;
        const clips = t?.clips ?? [];
        const captionCount = clips.filter((c) => c.type === "caption").length;
        const footageCount = clips.filter((c) => c.type === "footage").length;
        addLog(`✓ Timeline built — ${Number(t?.duration ?? 0).toFixed(1)}s, ${clips.length} clips (${footageCount} footage, ${captionCount} captions).`);
        setActiveStep(6);
        addLog(`✓ Captions aligned to word-level audio timings.`);
        setPercentage(92);

        
        if (!active) return;
        setActiveStep(7);
        addLog(`✓ Editor timeline prepared. Opening editor…`);
        setPercentage(100);
        setIsDone(true);

        setTimeout(() => {
          if (active) router.push(`/videos/${projectId}/editor`);
        }, 1200);
      } catch (err) {
        if (active) {
          const msg = err instanceof Error ? err.message : "Pipeline execution aborted";
          setError(msg);
          addLog(`[ERROR] ${msg}`);
        }
      }
    }

    runPipeline();

    return () => {
      active = false;
    };
  }, [projectId, router]);

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-background overflow-hidden p-4">
      {/* Background image & gradients */}
      <div 
        className="absolute inset-0 z-0 bg-contain bg-center bg-no-repeat opacity-100"
        style={{ backgroundImage: "url('/terminal_log.jpeg')" }}
      />
      <div className="absolute inset-0 z-0 bg-black/40 backdrop-blur-[2px]" />
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[-25%] left-[-25%] w-[65%] h-[65%] rounded-full bg-primary/15 blur-[130px] animate-pulse duration-[7s]" />
        <div className="absolute bottom-[-25%] right-[-25%] w-[65%] h-[65%] rounded-full bg-primary/5 blur-[130px] animate-pulse duration-[9s]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_75%,transparent_100%)] opacity-5" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-4xl relative z-10 grid grid-cols-1 md:grid-cols-5 gap-6"
      >
        {}
        <div className="md:col-span-3 space-y-4">
          <Card className="glass-card border-border bg-card/40 relative overflow-hidden">
            <CardContent className="p-6 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Film className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white leading-none">Studio Video Engine</h2>
                  <p className="text-[11px] text-muted-foreground/60 mt-1 uppercase tracking-wider font-mono">
                    Project ID: {projectId.slice(0, 13)}...
                  </p>
                </div>
              </div>

              {}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">Overall Progress</span>
                  <span className="text-primary font-mono">{percentage}%</span>
                </div>
                <div className="h-2.5 w-full bg-muted border border-border rounded-full overflow-hidden p-0.5 shadow-inner">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-primary via-indigo-500 to-primary/80 shadow-[0_0_10px_rgba(99,102,241,0.3)]"
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                  />
                </div>
              </div>

              {}
              <div className="space-y-2.5">
                {pipelineSteps.map((step) => {
                  const isCompleted = activeStep > step.id;
                  const isActive = activeStep === step.id;

                  return (
                    <div
                      key={step.id}
                      className={`flex items-center gap-4 p-3 rounded-xl border transition-all duration-300 ${
                        isActive
                          ? "bg-primary/5 border-primary/20 shadow-[0_0_12px_rgba(99,102,241,0.03)]"
                          : isCompleted
                          ? "bg-card/20 border-border text-muted-foreground/60"
                          : "bg-card/5 border-transparent text-muted-foreground/40"
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                          isCompleted
                            ? "bg-emerald-950/20 border-emerald-900/40 text-emerald-400"
                            : isActive
                            ? "bg-primary border-primary/80 text-primary-foreground animate-pulse"
                            : "bg-secondary border border-border text-muted-foreground/40"
                        }`}
                      >
                        {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.id}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-bold leading-none ${isActive ? "text-white" : isCompleted ? "text-muted-foreground" : "text-muted-foreground/40"}`}>
                          {step.label}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 truncate mt-1 leading-none">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {}
        <div className="md:col-span-2 flex flex-col h-full gap-4">
          <Card className="glass-card border-border bg-card/60 flex-1 flex flex-col relative overflow-hidden h-[450px]">
            <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
            
            {}
            <div className="px-4 py-3 border-b border-border flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Terminal className="w-4 h-4 text-primary" />
              <span>Activity Terminal Logs</span>
            </div>

            {}
            <div
              ref={logContainerRef}
              className="flex-1 p-4 font-mono text-[10px] text-muted-foreground overflow-y-auto space-y-2 select-text scrollbar-thin bg-black/40"
            >
              {logs.map((log, index) => {
                const isError = log.includes("[ERROR]");
                return (
                  <div key={index} className={isError ? "text-destructive" : "text-muted-foreground/85"}>
                    {log}
                  </div>
                );
              })}
              {!error && !isDone && (
                <div className="flex items-center gap-1.5 text-primary">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                  <span>Streaming updates...</span>
                </div>
              )}
            </div>
          </Card>

          {}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-xs text-destructive space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4.5 h-4.5 text-destructive shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-red-200">Pipeline Execution Interrupted</p>
                    <p className="text-[11px] text-destructive mt-1 leading-normal">{error}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1 bg-destructive text-white hover:bg-destructive/85 border-destructive/50 h-9 gap-1.5"
                    onClick={() => window.location.reload()}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry Stage
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-9 border-border hover:bg-secondary text-muted-foreground hover:text-foreground"
                    onClick={() => router.push("/dashboard")}
                  >
                    Dashboard
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
