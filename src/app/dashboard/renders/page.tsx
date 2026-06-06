"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Cpu, Film, CheckCircle2, AlertCircle, Clock, Loader2, ExternalLink, Plus } from "lucide-react";
import Link from "next/link";

interface RenderItem {
  id: string;
  status: string;
  progress: number;
  outputUrl: string | null;
  createdAt: string;
  completedAt: string | null;
  project: {
    title: string;
  };
}

export default function RendersPage() {
  const [renders, setRenders] = useState<RenderItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchRenders() {
      try {
        const res = await fetch("/api/renders");
        if (res.ok) {
          const data = await res.json();
          setRenders(data.renders || []);
        }
      } catch (error) {
        console.error("Failed to fetch renders:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchRenders();
  }, []);

  const getStatusDetails = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return {
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-450" />,
          bg: "bg-emerald-950/20 border-emerald-900/40 text-emerald-450",
          label: "Completed"
        };
      case "RENDERING":
        return {
          icon: <Loader2 className="w-4 h-4 text-primary animate-spin" />,
          bg: "bg-primary/10 border-primary/20 text-primary",
          label: "Rendering"
        };
      case "QUEUED":
        return {
          icon: <Clock className="w-4 h-4 text-amber-500" />,
          bg: "bg-amber-950/20 border-amber-900/40 text-amber-500",
          label: "Queued"
        };
      case "FAILED":
        return {
          icon: <AlertCircle className="w-4 h-4 text-destructive" />,
          bg: "bg-destructive/10 border-destructive/20 text-destructive",
          label: "Failed"
        };
      default:
        return {
          icon: <Clock className="w-4 h-4 text-muted-foreground/60" />,
          bg: "bg-secondary border-border text-muted-foreground",
          label: status
        };
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
          <Cpu className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-white leading-none">Render Queue History</h1>
          <p className="text-xs text-muted-foreground mt-1.5">Track and download your compiled GPU render tasks</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse border-border bg-card/10">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-4 h-4 bg-secondary rounded-full" />
                <div className="flex-1">
                  <div className="h-4 bg-secondary rounded w-1/3 mb-2" />
                  <div className="h-3 bg-secondary rounded w-1/4" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : renders.length === 0 ? (
        <Card className="glass-panel border-dashed py-14 relative overflow-hidden">
          {/* Background image layer - clearly visible */}
          <div 
            className="absolute inset-0 opacity-65 pointer-events-none"
            style={{
              backgroundImage: "url('/background_creation.jpeg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }}
          />
          {/* Subtle gradient overlay to make text legible but keep image visible */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/55 to-[#111116]/85 pointer-events-none" />

          <CardContent className="flex flex-col items-center justify-center text-center max-w-sm mx-auto relative z-10">
            <div className="w-12 h-12 rounded-xl bg-secondary border border-border flex items-center justify-center text-muted-foreground mb-4 shadow-inner">
              <Film className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">No active renders</h3>
            <p className="text-muted-foreground text-xs mt-1 leading-normal">
              Your rendering history is empty. Build and compile projects in the editor to queue tasks.
            </p>
            <Link href="/videos/new" className="mt-5">
              <Button className="h-9 gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/95 text-white">
                <Plus className="w-3.5 h-3.5" />
                New Video Project
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {renders.map((render) => {
            const details = getStatusDetails(render.status);
            return (
              <Card
                key={render.id}
                className="glass-card group hover:border-border/80 transition-all duration-200 relative overflow-hidden"
              >
                {/* Background image layer - clearly visible and reactive */}
                <div 
                  className="absolute inset-0 opacity-60 group-hover:opacity-85 transition-opacity duration-300 pointer-events-none"
                  style={{
                    backgroundImage: "url('/background_creation.jpeg')",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                  }}
                />
                {/* Gradient overlay for legibility */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#111116]/40 via-[#111116]/70 to-[#111116]/90 pointer-events-none" />

                <CardContent className="p-4 flex items-center justify-between gap-4 relative z-10">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-secondary/50 border border-border/60">
                      {details.icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate leading-none">{render.project.title}</h3>
                      <p className="text-[10px] text-muted-foreground mt-1.5 font-mono">
                        {new Date(render.createdAt).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {render.status === "RENDERING" && (
                      <div className="w-24 space-y-1">
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden border border-border/40">
                          <div
                            className="h-full bg-primary rounded-full transition-all duration-300"
                            style={{ width: `${render.progress}%` }}
                          />
                        </div>
                        <p className="text-[9px] text-primary text-center font-bold font-mono">{render.progress}%</p>
                      </div>
                    )}
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold border ${details.bg}`}>
                      {details.label}
                    </span>
                    {render.outputUrl && (
                      <a
                        href={render.outputUrl}
                        className="p-1.5 rounded-lg border border-border bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-all cursor-pointer"
                        download
                        title="Download MP4 Video File"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
