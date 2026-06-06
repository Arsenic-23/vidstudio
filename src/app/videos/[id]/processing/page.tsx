"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Check, AlertCircle, Terminal, RefreshCw, Film } from "lucide-react";

interface PipelineStep {
  id: number;
  label: string;
  desc: string;
}

const pipelineSteps: PipelineStep[] = [
  { id: 1, label: "Scene Plan (Ollama / Claude)", desc: "Splits script into structured scene blueprints" },
  { id: 2, label: "Narration (11Labs / Abhibots)", desc: "Generates continuous narration voiceover" },
  { id: 3, label: "Footage Discovery", desc: "Fetches clips from Envato, Vecteezy, YT, & Google" },
  { id: 4, label: "Asset Compilation & VEO", desc: "Ranks footage and generates VEO fallbacks" },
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

  // Add logs dynamically
  const addLog = (msg: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  // Scroll logs automatically
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  // Execute sequential API requests
  useEffect(() => {
    let active = true;

    async function runPipeline() {
      try {
        setError("");
        
        // --- STEP 1: Scene Planning ---
        if (!active) return;
        setActiveStep(1);
        setPercentage(10);
        addLog("Connecting to Ollama / Claude AI context engine...");
        addLog("Parsing script paragraphs into visual scene triggers...");
        
        const planRes = await fetch(`/api/projects/${projectId}/plan`, { method: "POST" });
        if (!planRes.ok) {
          const planData = await planRes.json();
          throw new Error(planData.error || "Failed during Scene Planning");
        }
        addLog("Scene blueprint created. Visual scene boundaries mapped successfully.");
        setPercentage(25);

        // --- STEP 2: Narration Generation ---
        if (!active) return;
        setActiveStep(2);
        addLog("Connecting to ElevenLabs / Abhibots continuous speech node...");
        addLog("Synthesizing voiceover track in one continuous take...");
        
        const narrateRes = await fetch(`/api/projects/${projectId}/narrate`, { method: "POST" });
        if (!narrateRes.ok) {
          const narrateData = await narrateRes.json();
          throw new Error(narrateData.error || "Failed during Narration Generation");
        }
        addLog("Narration audio compiled. Word-level timing timestamps synchronized.");
        setPercentage(45);

        // --- STEPS 3 & 4: Asset Discovery & Ranking ---
        if (!active) return;
        setActiveStep(3);
        addLog("Querying search indices for YouTube, Envato, Vecteezy, and Google Images...");
        addLog("Pexels query catalog loaded (set to low-priority matching)...");
        addLog("Executing semantic match indexing against scene text labels...");
        
        const footageRes = await fetch(`/api/projects/${projectId}/footage`, { method: "POST" });
        if (!footageRes.ok) {
          const footageData = await footageRes.json();
          throw new Error(footageData.error || "Failed during Asset Selection");
        }
        
        setPercentage(60);
        setActiveStep(4);
        addLog("Ranking fetched assets by relevance, resolution, and aesthetic scores...");
        addLog("Executing Google VEO generator fallback for scenes with insufficient stock matches...");
        addLog("Asset rankings compiled. Visual overlay maps finalized.");
        setPercentage(75);

        // --- STEPS 5 & 6: Timeline & Captions ---
        if (!active) return;
        setActiveStep(5);
        addLog("Constructing Remotion multi-track timeline schema...");
        addLog("Synchronizing clip overlay layers, transition durations, and audio tracks...");
        
        const timelineRes = await fetch(`/api/projects/${projectId}/timeline`, { method: "POST" });
        if (!timelineRes.ok) {
          const timelineData = await timelineRes.json();
          throw new Error(timelineData.error || "Failed during Timeline Generation");
        }
        
        setPercentage(85);
        setActiveStep(6);
        addLog("Parsing continuous narration timestamps into subtitle overlays...");
        addLog("Aligning dynamic caption timelines against audio markers...");
        setPercentage(95);

        // --- STEP 7: Editor Preparation ---
        if (!active) return;
        setActiveStep(7);
        addLog("Pre-compiling editor properties and canvas layouts...");
        addLog("Initializing state store for interactive timeline manipulation...");
        addLog("Preparing Hetzner render engine connection endpoints...");
        setPercentage(100);
        setIsDone(true);
        addLog("All stages completed! Redirecting to project editor...");

        setTimeout(() => {
          if (active) {
            router.push(`/videos/${projectId}/editor`);
          }
        }, 1500);

      } catch (err: any) {
        if (active) {
          setError(err.message || "An unexpected error occurred during processing");
          addLog(`[ERROR] ${err.message || "Pipeline execution aborted"}`);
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
      {/* Animated BG gradients */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[-25%] left-[-25%] w-[65%] h-[65%] rounded-full bg-primary/10 blur-[130px] animate-pulse duration-[7s]" />
        <div className="absolute bottom-[-25%] right-[-25%] w-[65%] h-[65%] rounded-full bg-primary/5 blur-[130px] animate-pulse duration-[9s]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_75%,transparent_100%)] opacity-5" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-4xl relative z-10 grid grid-cols-1 md:grid-cols-5 gap-6"
      >
        {/* Left Side: Pipeline Step Cards (3 Columns) */}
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

              {/* Progress Slider */}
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

              {/* Step checklist */}
              <div className="space-y-2.5">
                {pipelineSteps.map((step) => {
                  const isCompleted = activeStep > step.id;
                  const isActive = activeStep === step.id;
                  const isUpcoming = activeStep < step.id;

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

        {/* Right Side: Log console terminal (2 Columns) */}
        <div className="md:col-span-2 flex flex-col h-full gap-4">
          <Card className="glass-card border-border bg-card/60 flex-1 flex flex-col relative overflow-hidden h-[450px]">
            <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
            
            {/* Console Header */}
            <div className="px-4 py-3 border-b border-border flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Terminal className="w-4 h-4 text-primary" />
              <span>Activity Terminal Logs</span>
            </div>

            {/* Console Content */}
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

          {/* Error & Controls Footer */}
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
