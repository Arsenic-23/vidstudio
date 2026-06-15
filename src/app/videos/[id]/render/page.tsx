"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu, RefreshCw, AlertCircle, Clock, Check, BarChart2 } from "lucide-react";

interface RenderInfo {
  id: string;
  status: string;
  progress: number;
  outputUrl: string | null;
  completedAt: string | null;
}

export default function RenderPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [render, setRender] = useState<RenderInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [queuePosition, setQueuePosition] = useState(1);
  const [eta, setEta] = useState(120); 
  const progressHistory = useRef<{ progress: number; time: number }[]>([]);

  useEffect(() => {
    async function fetchRender() {
      try {
        const res = await fetch(`/api/projects/${projectId}/render`);
        if (res.ok) {
          const data = await res.json();
          const latest = data.renders?.[0];
          if (latest) {
            setRender(latest);
            
            
            if (latest.status === "RENDERING") {
              setQueuePosition(0);
              
              const now = Date.now();
              const currentProgress = latest.progress;
              const history = progressHistory.current;
              
              if (history.length === 0 || history[history.length - 1].progress < currentProgress) {
                history.push({ progress: currentProgress, time: now });
                if (history.length > 10) history.shift();
              }
              
              if (history.length >= 2) {
                const oldest = history[0];
                const newest = history[history.length - 1];
                const deltaProgress = newest.progress - oldest.progress;
                const deltaTimeMs = newest.time - oldest.time;
                
                if (deltaProgress > 0 && deltaTimeMs > 0) {
                  const speed = deltaProgress / deltaTimeMs;
                  const remainingProgress = 100 - currentProgress;
                  const estimatedRemainingMs = remainingProgress / speed;
                  setEta(Math.max(5, Math.round(estimatedRemainingMs / 1000)));
                } else {
                  setEta(Math.max(10, Math.round((100 - currentProgress) * 1.5)));
                }
              } else {
                setEta(Math.max(10, Math.round((100 - currentProgress) * 1.5)));
              }
            } else if (latest.status === "QUEUED") {
              setQueuePosition(2);
              setEta(180);
            }

            
            if (latest.status === "COMPLETED") {
              router.push(`/videos/${projectId}`);
            }
          }
        }
      } catch (error) {
        console.error("Failed to fetch render status:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchRender();

    
    const interval = setInterval(fetchRender, 2500);
    return () => clearInterval(interval);
  }, [projectId, router]);

  const handleRestartRender = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/render`, {
        method: "POST",
      });
      if (res.ok) {
        window.location.reload();
      }
    } catch {
      alert("Failed to queue render job");
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusDetails = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return { label: "Finished", color: "text-emerald-450", desc: "Compilation completed successfully" };
      case "RENDERING":
        return { label: "Rendering", color: "text-violet-400 animate-pulse", desc: "Compiling composition frames to MP4" };
      case "FAILED":
        return { label: "Export Failed", color: "text-red-400", desc: "Render node encountered an error" };
      case "QUEUED":
        return { label: "Queued", color: "text-amber-400", desc: "Waiting for next available GPU slot" };
      case "PENDING":
        return { label: "Pending Setup", color: "text-zinc-550", desc: "Initializing export parameters" };
      default:
        return { label: "Unknown", color: "text-zinc-500", desc: "Checking export status" };
    }
  };

  if (isLoading && !render) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 border-2 border-primary/20 rounded-full" />
          <div className="absolute inset-0 border-2 border-t-primary rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  const details = getStatusDetails(render?.status || "PENDING");
  const progressPercent = render?.progress || 0;

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-background overflow-hidden p-6 font-sans">
      {/* Background image & gradients */}
      <div 
        className="absolute inset-0 z-0 bg-contain bg-center bg-no-repeat opacity-100"
        style={{ backgroundImage: "url('/rendering_final.jpeg')" }}
      />
      <div className="absolute inset-0 z-0 bg-black/30 backdrop-blur-[2px]" />
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-primary/15 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-primary/5 blur-[120px] animate-pulse" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg relative z-10"
      >
        <Card className="glass-card border-border bg-card/40 shadow-2xl relative overflow-hidden">
          {/* Revolving Border Effect */}
          <div className="absolute inset-0 z-20 pointer-events-none rounded-xl overflow-hidden" style={{ transform: 'translateZ(0)' }}>
            <div className="revolving-border-mask">
              <div 
                className="revolving-border-gradient" 
                style={{ 
                  animation: 'border-spin 6s linear infinite',
                  background: 'conic-gradient(from 0deg, transparent 40%, var(--primary) 100%)'
                }} 
              />
            </div>
          </div>
          
          <div className="absolute top-0 left-6 right-6 h-[1.5px] bg-gradient-to-r from-transparent via-indigo-500/80 to-transparent z-10" />
          
          <CardContent className="p-6 md:p-8 space-y-8 flex flex-col items-center text-center relative z-10">
            {/* Premium Circular Progress SVG */}
            <div className="relative flex items-center justify-center w-44 h-44 mt-4">
              {/* Pulsing ambient glow behind */}
              <div className="absolute inset-4 rounded-full bg-primary/10 blur-xl animate-pulse duration-[3s]" />
              
              {/* SVG circular track & progressive arc */}
              <svg className="w-full h-full transform -rotate-90">
                {/* Background circle track */}
                <circle
                  cx="88"
                  cy="88"
                  r="72"
                  className="stroke-muted/40 fill-none"
                  strokeWidth="6"
                />
                {/* Active gradient circle progress */}
                <motion.circle
                  cx="88"
                  cy="88"
                  r="72"
                  className="fill-none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  stroke="url(#progressGradient)"
                  strokeDasharray={`${2 * Math.PI * 72}`}
                  animate={{ strokeDashoffset: `${2 * Math.PI * 72 * (1 - progressPercent / 100)}` }}
                  transition={{ duration: 0.8, ease: "easeInOut" }}
                />
                
                {/* Definitions for gradient */}
                <defs>
                  <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--primary)" />
                    <stop offset="60%" stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#c084fc" />
                  </linearGradient>
                </defs>
              </svg>

              {/* Decorative concentric dashed rotating rings */}
              <motion.div
                className="absolute inset-1.5 rounded-full border border-dashed border-primary/20 pointer-events-none"
                animate={{ rotate: 360 }}
                transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
              />
              <motion.div
                className="absolute inset-3.5 rounded-full border border-dotted border-purple-500/10 pointer-events-none"
                animate={{ rotate: -360 }}
                transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
              />

              {/* Inner Circle Content */}
              <div className="absolute w-28 h-28 rounded-full bg-black/60 border border-white/[0.06] backdrop-blur-md flex flex-col items-center justify-center shadow-2xl">
                {render?.status === "FAILED" ? (
                  <motion.div 
                    initial={{ scale: 0.8 }} 
                    animate={{ scale: [1, 1.1, 1] }} 
                    transition={{ repeat: Infinity, duration: 2 }}
                  >
                    <AlertCircle className="w-9 h-9 text-destructive" />
                  </motion.div>
                ) : (
                  <>
                    <span className="text-3xl font-black text-white font-mono tracking-tight bg-clip-text bg-gradient-to-r from-white via-slate-100 to-slate-200">
                      {progressPercent}%
                    </span>
                    <span className="text-[9px] text-primary/70 uppercase tracking-widest font-black mt-1 font-mono">
                      {render?.status === "QUEUED" ? "QUEUED" : "RENDERING"}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-3 max-w-sm flex flex-col items-center mt-2">
              <h2 className="text-2xl font-black text-white tracking-tight flex items-center justify-center gap-2">
                Exporting Production Master
              </h2>
              <p className="text-muted-foreground/80 text-sm leading-normal font-medium">{details.desc}</p>
            </div>

            {/* Queue position & ETA */}
            {render?.status !== "FAILED" && (
              <div className="w-full grid grid-cols-2 gap-4 bg-black/40 border border-white/[0.04] p-5 rounded-2xl text-left relative overflow-hidden backdrop-blur-sm">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />
                <div className="space-y-1 relative z-10">
                  <div className="flex items-center gap-1.5 text-muted-foreground/50 text-[9px] uppercase font-black tracking-widest font-mono">
                    <BarChart2 className="w-3.5 h-3.5 text-primary/80" />
                    <span>Queue Status</span>
                  </div>
                  <p className="text-base font-black text-white leading-tight">
                    {queuePosition === 0 ? "Rendering Now" : `#${queuePosition} in Queue`}
                  </p>
                  <p className="text-[10px] text-muted-foreground/50 font-mono">Position in system</p>
                </div>
                <div className="space-y-1 border-l border-white/[0.06] pl-5 relative z-10">
                  <div className="flex items-center gap-1.5 text-muted-foreground/50 text-[9px] uppercase font-black tracking-widest font-mono">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Estimated Duration</span>
                  </div>
                  <p className="text-base font-black text-white leading-tight">
                    {queuePosition === 0 ? `~${eta} seconds` : `~${Math.ceil(eta / 60)} minutes`}
                  </p>
                  <p className="text-[10px] text-muted-foreground/50 font-mono">Calculated time remaining</p>
                </div>
              </div>
            )}

            {/* Action buttons */}
            {render?.status === "FAILED" && (
              <div className="w-full flex gap-3 mt-4">
                <Button onClick={handleRestartRender} className="flex-1 gap-2 h-11 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/95 hover:to-indigo-600/95 text-white font-bold rounded-xl border border-primary/20 shadow-lg shadow-primary/10">
                  <RefreshCw className="w-4 h-4 animate-spin-slow" />
                  Restart Export
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push(`/videos/${projectId}/editor`)}
                  className="flex-1 h-11 border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] hover:text-white text-muted-foreground font-bold rounded-xl"
                >
                  Edit Timeline
                </Button>
              </div>
            )}

            {render?.status !== "FAILED" && (
              <Button
                variant="outline"
                onClick={() => router.push(`/videos/${projectId}/editor`)}
                className="w-full h-11 border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] hover:text-white text-muted-foreground/80 mt-4 text-xs font-bold rounded-xl"
              >
                Return to video editor
              </Button>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
