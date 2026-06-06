"use client";

import { useEffect, useState } from "react";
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
  const [eta, setEta] = useState(120); // 2 minutes default mock

  useEffect(() => {
    async function fetchRender() {
      try {
        const res = await fetch(`/api/projects/${projectId}/render`);
        if (res.ok) {
          const data = await res.json();
          const latest = data.renders?.[0];
          if (latest) {
            setRender(latest);
            
            // Adjust mock stats
            if (latest.status === "RENDERING") {
              setEta(Math.max(10, Math.round((100 - latest.progress) * 1.5)));
              setQueuePosition(0);
            } else if (latest.status === "QUEUED") {
              setQueuePosition(2);
              setEta(180);
            }

            // Redirect automatically to details page on completed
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

    // Poll status updates every 2.5 seconds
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
      {/* Animated BG blobs */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-primary/10 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-primary/5 blur-[120px] animate-pulse" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg relative z-10"
      >
        <Card className="glass-card border-border bg-card/40 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary/35 to-transparent" />
          
          <CardContent className="p-6 md:p-8 space-y-8 flex flex-col items-center text-center">
            {/* Spinning Render Node Graphic */}
            <div className="relative flex items-center justify-center w-36 h-36 mt-4">
              {/* Spinning outer rings */}
              <div className="absolute inset-0 rounded-full border border-border" />
              <motion.div
                className="absolute inset-1 rounded-full border border-dashed border-primary/20"
                animate={{ rotate: 360 }}
                transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
              />
              <motion.div
                className="absolute inset-3 rounded-full border border-primary/40 border-t-transparent"
                animate={{ rotate: -360 }}
                transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
              />
              
              {/* Inner core display */}
              <div className="w-24 h-24 rounded-full bg-background border border-border flex flex-col items-center justify-center relative shadow-inner">
                {render?.status === "FAILED" ? (
                  <AlertCircle className="w-8 h-8 text-destructive" />
                ) : (
                  <>
                    <span className="text-2xl font-black text-white font-mono tracking-tighter">
                      {progressPercent}%
                    </span>
                    <span className="text-[9px] text-muted-foreground/50 uppercase tracking-widest font-bold mt-1 font-mono">
                      Progress
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-2 max-w-sm">
              <h2 className="text-xl font-black text-white tracking-tight flex items-center justify-center gap-2">
                <Cpu className="w-5 h-5 text-primary" />
                <span>{details.label}</span>
              </h2>
              <p className="text-muted-foreground/80 text-xs leading-normal">{details.desc}</p>
            </div>

            {/* Render queue analytics */}
            {render?.status !== "FAILED" && (
              <div className="w-full grid grid-cols-2 gap-4 bg-secondary/25 border border-border p-4 rounded-xl text-left">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-muted-foreground/50 text-[10px] uppercase font-bold tracking-widest font-mono">
                    <BarChart2 className="w-3.5 h-3.5" />
                    <span>Queue Position</span>
                  </div>
                  <p className="text-base font-extrabold text-white">
                    {queuePosition === 0 ? "Compiling..." : `#${queuePosition} in queue`}
                  </p>
                </div>
                <div className="space-y-1 border-l border-border pl-4">
                  <div className="flex items-center gap-1.5 text-muted-foreground/50 text-[10px] uppercase font-bold tracking-widest font-mono">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Estimated ETA</span>
                  </div>
                  <p className="text-base font-extrabold text-white">
                    {queuePosition === 0 ? `~${eta} seconds` : `~${Math.ceil(eta / 60)} minutes`}
                  </p>
                </div>
              </div>
            )}

            {/* Error panel */}
            {render?.status === "FAILED" && (
              <div className="w-full flex gap-3 mt-4">
                <Button onClick={handleRestartRender} className="flex-1 gap-2 h-11">
                  <RefreshCw className="w-4 h-4" />
                  Restart Export
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push(`/videos/${projectId}/editor`)}
                  className="flex-1 h-11 border-border hover:bg-secondary hover:text-foreground"
                >
                  Edit Timeline
                </Button>
              </div>
            )}

            {render?.status !== "FAILED" && (
              <Button
                variant="outline"
                onClick={() => router.push(`/videos/${projectId}/editor`)}
                className="w-full h-11 border-border hover:bg-secondary hover:text-foreground text-muted-foreground/85 mt-4 text-xs font-semibold"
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
