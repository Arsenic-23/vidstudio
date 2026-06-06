"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth-store";
import { motion } from "framer-motion";
import {
  Clapperboard,
  Cpu,
  Clock,
  Coins,
  Plus,
  Play,
  FolderOpen,
  Activity,
  ArrowUpRight,
  TrendingUp,
  Settings2,
  Trash2,
  ExternalLink,
  ChevronRight
} from "lucide-react";

interface Project {
  id: string;
  title: string;
  format: string;
  status: string;
  createdAt: string;
  estimation?: {
    duration?: number;
    wordCount?: number;
    cost?: number;
  };
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchProjects() {
      try {
        const res = await fetch("/api/projects");
        if (res.ok) {
          const data = await res.json();
          setProjects(data.projects || []);
        }
      } catch (error) {
        console.error("Failed to fetch projects:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchProjects();
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this project?")) return;

    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (res.ok) {
        setProjects(projects.filter((p) => p.id !== id));
      }
    } catch (error) {
      console.error("Failed to delete project:", error);
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return {
          bg: "bg-emerald-500/5 border-emerald-500/15 text-emerald-400",
          dot: "bg-emerald-500",
          label: "Completed"
        };
      case "RENDERING":
        return {
          bg: "bg-amber-500/5 border-amber-500/15 text-amber-400",
          dot: "bg-amber-500 animate-pulse",
          label: "Rendering"
        };
      case "FAILED":
        return {
          bg: "bg-rose-500/5 border-rose-500/15 text-rose-450",
          dot: "bg-rose-500",
          label: "Failed"
        };
      case "EDITING":
        return {
          bg: "bg-violet-500/5 border-violet-500/15 text-violet-400",
          dot: "bg-violet-500",
          label: "Draft"
        };
      case "PLANNING":
        return {
          bg: "bg-blue-500/5 border-blue-500/15 text-blue-400",
          dot: "bg-blue-500 animate-pulse",
          label: "Processing"
        };
      default:
        return {
          bg: "bg-secondary/40 border-border/40 text-muted-foreground",
          dot: "bg-muted-foreground/60",
          label: status
        };
    }
  };

  // Stats summaries
  const stats = useMemo(() => {
    const total = projects.length;
    const completed = projects.filter((p) => p.status === "COMPLETED").length;
    const processing = projects.filter((p) => p.status === "PLANNING" || p.status === "RENDERING").length;
    const queue = projects.filter((p) => p.status === "RENDERING").length;
    
    const totalDuration = projects.reduce((acc, p) => acc + (p.estimation?.duration || 0), 0);
    const renderHours = (totalDuration / 60 + completed * 0.1).toFixed(1);

    return { total, completed, processing, queue, renderHours };
  }, [projects]);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-6 max-w-6xl mx-auto"
    >
      {/* Hero Banner Section */}
      <motion.div variants={itemVariants} className="relative rounded-xl overflow-hidden bg-[#0a0a0f] border border-border/50 p-6 md:p-8 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
        {/* Background image layer - clearly visible */}
        <div 
          className="absolute inset-0 opacity-55 pointer-events-none"
          style={{
            backgroundImage: "url('/cards_creation.jpeg')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        />
        {/* Horizontal gradient overlay for readability (darker on left where text is, fading to show image on right) */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-[#0a0a0f]/20 pointer-events-none" />
        
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_-20%,rgba(99,102,241,0.08),transparent_50%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,255,255,0.01),transparent)] pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 max-w-xl">
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white leading-tight">
              Create Stunning Videos with <span className="bg-gradient-to-r from-primary via-indigo-400 to-indigo-350 bg-clip-text text-transparent inline-block px-1 select-text">Studio</span>
            </h1>
            <p className="text-muted-foreground text-xs leading-relaxed max-w-lg mt-2 font-medium">
              Turn scripts into narrative videos with voice narration, visual B-rolls, timeline sequencing, and automatic rendering.
            </p>
          </div>
          <Link href="/videos/new" className="shrink-0">
            <Button size="sm" className="w-full sm:w-auto h-9 px-4 gap-1.5 shadow-[0_2px_10px_rgba(99,102,241,0.25)] bg-primary hover:bg-primary/95 text-white text-xs font-semibold rounded-lg border border-primary/20 transition-all duration-200">
              <Plus className="w-3.5 h-3.5" />
              Create Video
            </Button>
          </Link>
        </div>

        {/* Hero Mini Stats Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-border/30 mt-8 pt-5">
          <div className="bg-[#0b0b0e]/60 backdrop-blur-md border border-border/40 hover:border-border/60 p-3.5 rounded-xl space-y-1 transition-all duration-200">
            <p className="text-[10px] text-muted-foreground/80 uppercase tracking-wider font-extrabold font-mono">Generated</p>
            <p className="text-base sm:text-lg font-black text-white tracking-tight">{stats.completed} videos</p>
          </div>
          <div className="bg-[#0b0b0e]/60 backdrop-blur-md border border-border/40 hover:border-border/60 p-3.5 rounded-xl space-y-1 transition-all duration-200">
            <p className="text-[10px] text-muted-foreground/80 uppercase tracking-wider font-extrabold font-mono">Render Hours</p>
            <p className="text-base sm:text-lg font-black text-white tracking-tight">{stats.renderHours}h</p>
          </div>
          <div className="bg-[#0b0b0e]/60 backdrop-blur-md border border-border/40 hover:border-border/60 p-3.5 rounded-xl space-y-1 transition-all duration-200">
            <p className="text-[10px] text-muted-foreground/80 uppercase tracking-wider font-extrabold font-mono">Credits</p>
            <p className="text-base sm:text-lg font-black text-white tracking-tight">
              <span className="text-amber-400">{user?.credits}</span> remaining
            </p>
          </div>
        </div>
      </motion.div>

      {/* Statistics Grid */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Projects", val: stats.total, icon: FolderOpen, desc: "Created drafts & renders", color: "text-blue-450" },
          { label: "Completed Videos", val: stats.completed, icon: Clapperboard, desc: "Successfully exported MP4s", color: "text-emerald-400" },
          { label: "Processing Videos", val: stats.processing, icon: Activity, desc: "Currently generating details", color: "text-primary" },
          { label: "Render Queue", val: stats.queue, icon: Cpu, desc: "Active compilation queue", color: "text-amber-400" }
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <Card key={idx} className="glass-card group hover:border-border/60 hover:bg-secondary/15 transition-all duration-300 relative overflow-hidden hover:-translate-y-1 hover:shadow-[0_12px_24px_rgba(0,0,0,0.4)] hover:border-primary/20">
              {/* Background image layer - clearly visible and reactive */}
              <div 
                className="absolute inset-0 opacity-40 group-hover:opacity-65 transition-opacity duration-300 pointer-events-none"
                style={{
                  backgroundImage: "url('/background_creation.jpeg')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              />
              {/* Gradient overlay for legibility */}
              <div className="absolute inset-0 bg-gradient-to-b from-[#111116]/40 via-[#111116]/70 to-[#111116]/90 pointer-events-none" />

              <CardContent className="p-5 flex flex-col justify-between h-36 relative z-10">
                <div className="flex items-start justify-between w-full">
                  <span className="text-[10px] text-muted-foreground/60 font-bold uppercase tracking-widest font-mono">{card.label}</span>
                  <div className={`p-2 rounded-xl bg-secondary/35 border border-border/40 ${card.color} group-hover:scale-110 transition-transform duration-300 shrink-0`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                </div>
                <div className="space-y-1 mt-auto">
                  <p className="text-3xl font-black text-white tracking-tight leading-none">{card.val}</p>
                  <p className="text-[10.5px] text-muted-foreground/50 truncate mt-1.5 leading-none">{card.desc}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </motion.div>

      {/* Projects Section */}
      <motion.div variants={itemVariants} className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2 font-mono">
            <span>Video Projects</span>
            <span className="text-[9px] px-2 py-0.5 rounded-full bg-secondary border border-border/50 text-muted-foreground font-semibold">
              {projects.length}
            </span>
          </h2>
          {projects.length > 0 && (
            <Link href="/videos/new" className="text-xs text-primary hover:text-primary/80 flex items-center gap-1 font-semibold transition-colors">
              <span>Create new</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse border-border bg-card/10">
                <CardContent className="p-6">
                  <div className="h-4 bg-secondary rounded w-3/4 mb-3" />
                  <div className="h-3 bg-secondary rounded w-1/2 mb-2" />
                  <div className="h-3 bg-secondary rounded w-1/4" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : projects.length === 0 ? (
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
              <h3 className="text-sm font-bold text-white">No projects yet</h3>
              <p className="text-muted-foreground text-xs mt-1 mb-5 leading-normal">
                You haven't generated any videos yet. Add a script and try out our AI workflow.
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
          <div className="glass-card rounded-xl overflow-hidden shadow-2xl border border-border/50">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs text-muted-foreground">
                <thead>
                  <tr className="border-b border-border/50 bg-secondary/15 text-muted-foreground/60 text-[9px] font-bold uppercase tracking-widest font-mono">
                    <th className="py-3 px-5">Title</th>
                    <th className="py-3 px-5">Format</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5">Duration</th>
                    <th className="py-3 px-5">Created Date</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {projects.map((project) => {
                    const st = getStatusStyle(project.status);
                    
                    const pageUrl = `/videos/${project.id}`;
                    let actionUrl = pageUrl;
                    if (project.status === "PLANNING") {
                      actionUrl = `/videos/${project.id}/processing`;
                    } else if (project.status === "EDITING") {
                      actionUrl = `/videos/${project.id}/editor`;
                    } else if (project.status === "RENDERING") {
                      actionUrl = `/videos/${project.id}/render`;
                    }

                    return (
                      <tr
                        key={project.id}
                        className="group hover:bg-secondary/15 transition-colors cursor-pointer border-b border-border/30 last:border-0"
                        onClick={() => window.location.href = actionUrl}
                      >
                        <td className="py-3 px-5 font-bold text-white max-w-[200px] truncate">
                          {project.title}
                        </td>
                        <td className="py-3 px-5 text-xs text-muted-foreground/80">
                          {project.format === "TRADITIONAL" ? "Traditional" : "Avatar"}
                        </td>
                        <td className="py-3 px-5">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold border ${st.bg}`}>
                            <span className={`w-1 h-1 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-xs text-muted-foreground/80 font-mono">
                          {project.estimation?.duration
                            ? `${Math.floor(project.estimation.duration / 60)}m ${Math.floor(project.estimation.duration % 60)}s`
                            : "0s"}
                        </td>
                        <td className="py-3 px-5 text-xs text-muted-foreground/50">
                          {new Date(project.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          })}
                        </td>
                        <td className="py-3 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <Link href={actionUrl}>
                              <button
                                className="p-1.5 rounded-lg border border-border/40 bg-secondary/20 text-muted-foreground hover:text-foreground hover:bg-secondary/60 hover:border-border/80 transition-all cursor-pointer"
                                title="Open Project"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            </Link>
                            <button
                              onClick={(e) => handleDelete(project.id, e)}
                              className="p-1.5 rounded-lg border border-border/40 bg-secondary/20 text-muted-foreground hover:text-destructive hover:border-destructive/30 hover:bg-destructive/10 transition-all cursor-pointer"
                              title="Delete Project"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
