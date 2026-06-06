"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clapperboard, Plus, Play, ChevronRight } from "lucide-react";
import Link from "next/link";

interface Video {
  id: string;
  title: string;
  duration: number | null;
  status: string;
  thumbnailUrl: string | null;
  createdAt: string;
}

export default function VideosPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchVideos() {
      try {
        const res = await fetch("/api/videos");
        if (res.ok) {
          const data = await res.json();
          setVideos(data.videos || []);
        }
      } catch (error) {
        console.error("Failed to fetch videos:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchVideos();
  }, []);

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "--:--";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm">
            <Clapperboard className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-none">My Videos</h1>
            <p className="text-xs text-muted-foreground mt-1.5">View and download your completed narrative video clips</p>
          </div>
        </div>
        {videos.length > 0 && (
          <Link href="/videos/new">
            <Button size="sm" className="h-9 gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/95 text-white">
              <Plus className="w-3.5 h-3.5" />
              New Project
            </Button>
          </Link>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse border-border/40 bg-card/10">
              <CardContent className="p-0">
                <div className="aspect-video bg-secondary/30 rounded-t-xl" />
                <div className="p-4 space-y-2">
                  <div className="h-3.5 bg-secondary/30 rounded w-3/4" />
                  <div className="h-2.5 bg-secondary/30 rounded w-1/2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : videos.length === 0 ? (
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
            <div className="w-10 h-10 rounded-xl bg-secondary border border-border/50 flex items-center justify-center text-muted-foreground mb-4 shadow-inner">
              <Clapperboard className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white">No videos yet</h3>
            <p className="text-muted-foreground text-xs mt-1 mb-5 leading-normal">
              Videos will appear here once rendered. Check your render queue or create a new project.
            </p>
            <Link href="/videos/new">
              <Button className="h-9 gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/95 text-white">
                <Plus className="w-3.5 h-3.5" />
                Create First Video
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map((video) => (
            <Card
              key={video.id}
              className="glass-card group overflow-hidden border border-border/50 hover:border-border/80 hover:bg-secondary/10 transition-all duration-200 cursor-pointer relative"
              onClick={() => window.location.href = `/videos/${video.id}`}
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
              <div className="absolute inset-0 bg-gradient-to-b from-[#111116]/40 via-[#111116]/75 to-[#111116]/90 pointer-events-none" />

              <CardContent className="p-0 relative z-10">
                <div className="aspect-video bg-[#0b0b0e]/35 backdrop-blur-[1px] relative flex items-center justify-center overflow-hidden border-b border-border/40">
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-secondary border border-border/40 flex items-center justify-center text-muted-foreground/60">
                      <Clapperboard className="w-5 h-5" />
                    </div>
                  )}
                  {/* Duration Badge */}
                  <div className="absolute bottom-2 right-2 bg-black/75 backdrop-blur-md text-white text-[10px] font-mono px-2 py-0.5 rounded border border-white/10">
                    {formatDuration(video.duration)}
                  </div>
                  {/* Play Hover Overlay */}
                  <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[1px]">
                    <div className="w-10 h-10 rounded-full bg-white/95 text-black flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-all duration-300">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-bold text-white text-xs truncate group-hover:text-primary transition-colors">
                    {video.title}
                  </h3>
                  <div className="flex items-center justify-between mt-2.5">
                    <p className="text-[10px] text-muted-foreground/50 font-mono">
                      {new Date(video.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      })}
                    </p>
                    <span className="text-[10px] text-primary group-hover:underline font-bold flex items-center gap-0.5">
                      <span>View details</span>
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
