"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Download,
  Cpu,
  Edit,
  ArrowLeft,
  Calendar,
  Clock,
  Maximize2,
  HardDrive,
  Film,
  AlertCircle,
  Loader2,
  Info
} from "lucide-react";

interface ProjectDetails {
  id: string;
  title: string;
  format: string;
  status: string;
  createdAt: string;
  script?: string;
  estimation?: {
    duration?: number;
    wordCount?: number;
    cost?: number;
  };
  timeline?: {
    duration: number | null;
    fps: number | null;
    width: number | null;
    height: number | null;
  } | null;
  renders: Array<{
    id: string;
    status: string;
    progress: number;
    outputUrl: string | null;
    completedAt: string | null;
    fileSize?: number | null;
    duration?: number | null;
    width?: number | null;
    height?: number | null;
    fps?: number | null;
  }>;
}


function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}


function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}


function resolutionLabel(width: number, height: number): string {
  const labels: Record<number, string> = { 2160: "4K UHD", 1440: "1440p (QHD)", 1080: "1080p (FHD)", 720: "720p (HD)", 480: "480p (SD)" };
  return `${labels[height] ? labels[height] + " · " : ""}${width}×${height}`;
}

export default function VideoDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [project, setProject] = useState<ProjectDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isReRendering, setIsReRendering] = useState(false);

  useEffect(() => {
    async function fetchDetails() {
      try {
        const res = await fetch(`/api/projects/${projectId}`);
        if (res.ok) {
          const data = await res.json();
          setProject(data.project);
        }
      } catch (error) {
        console.error("Failed to fetch project details:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchDetails();
  }, [projectId]);

  const handleReRender = async () => {
    setIsReRendering(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/render`, {
        method: "POST",
      });
      if (res.ok) {
        router.push(`/videos/${projectId}/render`);
      } else {
        alert("Failed to queue render job");
        setIsReRendering(false);
      }
    } catch {
      alert("Failed to queue render job");
      setIsReRendering(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 border-2 border-primary/20 rounded-full" />
          <div className="absolute inset-0 border-2 border-t-primary rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="glass-card border-border max-w-sm text-center">
          <CardContent className="p-6 space-y-4">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
            <h3 className="text-base font-bold text-white">Project Not Found</h3>
            <p className="text-xs text-muted-foreground">
              The project you are looking for does not exist or has been deleted.
            </p>
            <Link href="/dashboard" className="block">
              <Button className="w-full">Back to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const latestRender = project.renders?.[0];
  const completedRender = project.renders?.find((r) => r.status === "COMPLETED");
  const isCompleted = latestRender?.status === "COMPLETED";
  const outputUrl = latestRender?.outputUrl;

  
  const realDuration =
    completedRender?.duration ?? project.timeline?.duration ?? project.estimation?.duration ?? null;
  const durationStr = realDuration != null ? formatDuration(realDuration) : "—";

  const width = completedRender?.width ?? project.timeline?.width ?? null;
  const height = completedRender?.height ?? project.timeline?.height ?? null;
  const resolutionStr = width && height ? resolutionLabel(width, height) : "—";

  const fps = completedRender?.fps ?? project.timeline?.fps ?? null;

  const fileSizeStr = completedRender?.fileSize != null ? formatBytes(completedRender.fileSize) : isCompleted ? "—" : "Not compiled";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans antialiased">
      {}
      <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-6 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="p-2 -ml-2 text-muted-foreground hover:text-foreground rounded-lg border border-transparent hover:border-border hover:bg-secondary/40 transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="h-4 w-[1px] bg-border" />
          <h1 className="text-sm font-extrabold text-white truncate max-w-xs">{project.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/videos/${project.id}/editor`}>
            <Button variant="outline" size="sm" className="h-9 gap-1.5 border-border hover:bg-secondary text-muted-foreground hover:text-foreground">
              <Edit className="w-3.5 h-3.5" />
              Open Editor
            </Button>
          </Link>
        </div>
      </header>

      {}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start pb-20">
        {}
        <div className="lg:col-span-2 space-y-6">
          <div className="aspect-video bg-black/45 rounded-2xl overflow-hidden border border-border shadow-2xl relative flex items-center justify-center">
            {isCompleted && outputUrl ? (
              <video
                src={outputUrl}
                className="w-full h-full object-contain"
                controls
                autoPlay
              />
            ) : latestRender?.status === "RENDERING" ? (
              <div className="text-center space-y-4">
                <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto" />
                <p className="text-xs font-bold text-white">Video is currently exporting...</p>
                <Link href={`/videos/${project.id}/render`}>
                  <Button size="sm">View Progress Page</Button>
                </Link>
              </div>
            ) : (
              <div className="text-center space-y-4 max-w-sm px-4">
                <Film className="w-10 h-10 text-muted-foreground/60 mx-auto" />
                <p className="text-xs font-bold text-white">No compiled video render found</p>
                <p className="text-[11px] text-muted-foreground/85">
                  You need to compile and export your video inside the editor before it can be downloaded.
                </p>
                <div className="flex gap-2 justify-center pt-2">
                  <Link href={`/videos/${project.id}/editor`}>
                    <Button size="sm" className="gap-1.5">
                      <Edit className="w-3.5 h-3.5" />
                      Open Editor
                    </Button>
                  </Link>
                  <Button size="sm" variant="outline" onClick={handleReRender} className="border-border hover:bg-secondary text-muted-foreground">
                    Compile Video
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <h2 className="text-lg font-black text-white tracking-tight">Script Narrative</h2>
            <div className="bg-card/40 border border-border/60 p-5 rounded-2xl text-xs text-muted-foreground leading-relaxed max-h-60 overflow-y-auto font-sans shadow-inner select-text">
              {project.script || "No script transcript provided."}
            </div>
          </div>
        </div>

        {}
        <div className="lg:col-span-1 space-y-6">
          <Card className="glass-card border-border bg-card/40 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
            
            <CardContent className="p-6 space-y-6">
              <div className="flex items-center gap-2">
                <Info className="w-4.5 h-4.5 text-primary" />
                <span className="text-xs font-bold text-white uppercase tracking-widest">Metadata Profile</span>
              </div>

              {}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border pb-3">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground/60" />
                    <span>Duration</span>
                  </div>
                  <span className="font-bold text-white font-mono">{durationStr}</span>
                </div>
                
                <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border pb-3">
                  <div className="flex items-center gap-1.5">
                    <Maximize2 className="w-3.5 h-3.5 text-muted-foreground/60" />
                    <span>Resolution</span>
                  </div>
                  <span className="font-bold text-white font-mono">{resolutionStr}</span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border pb-3">
                  <div className="flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-muted-foreground/60" />
                    <span>Frame Rate</span>
                  </div>
                  <span className="font-bold text-white font-mono">{fps != null ? `${fps} fps` : "—"}</span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border pb-3">
                  <div className="flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
                    <span>Format</span>
                  </div>
                  <span className="font-bold text-white font-mono uppercase">{project.format}</span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border pb-3">
                  <div className="flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-muted-foreground/60" />
                    <span>File Size</span>
                  </div>
                  <span className="font-bold text-white font-mono">{fileSizeStr}</span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground pb-1">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-muted-foreground/60" />
                    <span>Created Date</span>
                  </div>
                  <span className="font-bold text-white">
                    {new Date(project.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric"
                    })}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-border space-y-3">
                {isCompleted && outputUrl && (
                  <a href={outputUrl} download className="block w-full">
                    <Button className="w-full h-12 gap-2 text-sm">
                      <Download className="w-4 h-4" />
                      Download MP4
                    </Button>
                  </a>
                )}

                <Button
                  onClick={handleReRender}
                  disabled={isReRendering || project.status === "PLANNING" || project.status === "RENDERING"}
                  variant="outline"
                  className="w-full h-12 gap-2 text-sm border-border hover:bg-secondary text-muted-foreground hover:text-foreground"
                >
                  {isReRendering ? (
                    <>
                      <span className="w-4 h-4 border-2 border-muted-foreground border-t-transparent rounded-full animate-spin" />
                      Queuing Render...
                    </>
                  ) : (
                    <>
                      <Cpu className="w-4 h-4" />
                      Re-render Video
                    </>
                  )}
                </Button>

                <Link href={`/videos/${project.id}/editor`} className="block">
                  <Button variant="ghost" className="w-full h-11 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/30">
                    Open in editor workspace
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
