"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Clapperboard,
  LayoutGrid,
  Cpu,
  Sliders,
  Plus,
  Library,
  ArrowRight,
  Film,
  X,
  Command,
  LayoutTemplate,
  Palette,
  Layers,
  BarChart3,
  Wrench,
  Activity,
  FileText,
  Captions,
  Webhook,
  History,
} from "lucide-react";

interface ProjectSummary {
  id: string;
  title: string;
  format: string;
  status: string;
  createdAt: string;
}

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  group: "Actions" | "Navigation" | "Projects";
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

const STATIC_ITEMS: PaletteItem[] = [
  {
    id: "action-new-video",
    label: "Create New Video Project",
    subtitle: "Launch the AI script-to-video wizard",
    href: "/videos/new",
    group: "Actions",
    icon: Plus,
  },
  {
    id: "action-avatar",
    label: "Create Avatar Video",
    subtitle: "Generate an AI presenter video",
    href: "/project/avatar",
    group: "Actions",
    icon: Film,
  },
  {
    id: "nav-overview",
    label: "Overview",
    subtitle: "Dashboard summary and recent projects",
    href: "/dashboard",
    group: "Navigation",
    icon: LayoutGrid,
  },
  {
    id: "nav-videos",
    label: "My Videos",
    subtitle: "Browse and manage all video projects",
    href: "/dashboard/videos",
    group: "Navigation",
    icon: Clapperboard,
  },
  {
    id: "nav-renders",
    label: "Render Queue",
    subtitle: "Inspect active and completed renders",
    href: "/dashboard/renders",
    group: "Navigation",
    icon: Cpu,
  },
  {
    id: "nav-library",
    label: "Asset Library",
    subtitle: "Browse themes, voices, music, SFX, and fonts",
    href: "/dashboard/library",
    group: "Navigation",
    icon: Library,
  },
  {
    id: "nav-templates",
    label: "Templates & Blueprints",
    subtitle: "Start a project from curated video blueprints",
    href: "/dashboard/templates",
    group: "Navigation",
    icon: LayoutTemplate,
  },
  {
    id: "nav-batch",
    label: "Batch Studio",
    subtitle: "Create up to 10 video projects in one batch",
    href: "/dashboard/batch",
    group: "Navigation",
    icon: Layers,
  },
  {
    id: "nav-brand-kits",
    label: "Brand Kits",
    subtitle: "Manage color palettes, fonts, and caption styles",
    href: "/dashboard/brand-kits",
    group: "Navigation",
    icon: Palette,
  },
  {
    id: "nav-analytics",
    label: "Studio Analytics",
    subtitle: "View render success rate and credit usage",
    href: "/dashboard/analytics",
    group: "Navigation",
    icon: BarChart3,
  },
  {
    id: "nav-activity",
    label: "Workspace Activity Feed",
    subtitle: "Unified log of projects, renders, credits, and alerts",
    href: "/dashboard/activity",
    group: "Navigation",
    icon: History,
  },
  {
    id: "nav-diagnostics",
    label: "Render Diagnostics",
    subtitle: "Run preflight checks before dispatching renders",
    href: "/dashboard/renders/diagnostics",
    group: "Navigation",
    icon: Activity,
  },
  {
    id: "nav-script-lab",
    label: "Script & Storyboard Lab",
    subtitle: "Draft scripts, insert hooks, and preview scene splits",
    href: "/dashboard/script-lab",
    group: "Navigation",
    icon: FileText,
  },
  {
    id: "nav-captions",
    label: "SRT / VTT Caption Converter",
    subtitle: "Shift subtitle timings and convert between .srt and .vtt",
    href: "/dashboard/captions",
    group: "Navigation",
    icon: Captions,
  },
  {
    id: "nav-webhooks",
    label: "API Explorer & Webhooks",
    subtitle: "Test live Vidstudio REST endpoints from your session",
    href: "/dashboard/webhooks",
    group: "Navigation",
    icon: Webhook,
  },
  {
    id: "nav-tools",
    label: "Studio Tools & Calculators",
    subtitle: "Script pacing, file size, and platform spec tools",
    href: "/dashboard/tools",
    group: "Navigation",
    icon: Wrench,
  },
  {
    id: "nav-settings",
    label: "Settings & Billing",
    subtitle: "Profile, API keys, and credit ledger",
    href: "/dashboard/settings",
    group: "Navigation",
    icon: Sliders,
  },
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedIndex(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 30);

    let cancelled = false;
    setLoadingProjects(true);
    fetch("/api/projects")
      .then((res) => (res.ok ? res.json() : { projects: [] }))
      .then((data) => {
        if (!cancelled) {
          setProjects(Array.isArray(data.projects) ? data.projects : []);
        }
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open]);

  const items = useMemo(() => {
    const projectItems: PaletteItem[] = projects.map((p) => ({
      id: `project-${p.id}`,
      label: p.title || "Untitled Project",
      subtitle: `${p.format} • ${p.status}`,
      href:
        p.status === "COMPLETED"
          ? `/videos/${p.id}`
          : `/project/${p.id}/editor`,
      group: "Projects",
      badge: p.status,
      icon: Clapperboard,
    }));

    const all = [...STATIC_ITEMS, ...projectItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 14);

    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [projects, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          items.length > 0 ? (prev - 1 + items.length) % items.length : 0
        );
      } else if (e.key === "Enter" && items[selectedIndex]) {
        e.preventDefault();
        const target = items[selectedIndex];
        onClose();
        router.push(target.href);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, items, selectedIndex, onClose, router]);

  const grouped = useMemo(() => {
    const groups: Record<string, PaletteItem[]> = {};
    for (const item of items) {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item);
    }
    return groups;
  }, [items]);

  let runningIndex = -1;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.15 }}
            className="relative w-full max-w-xl rounded-2xl border border-border/70 bg-card/95 backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border/50">
              <Search className="w-4 h-4 text-primary shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects, pages, or quick actions..."
                className="flex-1 bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground/50"
              />
              {loadingProjects && (
                <span className="text-[10px] font-mono text-muted-foreground/60">
                  Syncing...
                </span>
              )}
              <button
                onClick={onClose}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors cursor-pointer"
                aria-label="Close command palette"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2 space-y-3">
              {items.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground/60">
                  No matching projects or commands for &ldquo;{query}&rdquo;
                </div>
              ) : (
                Object.entries(grouped).map(([groupName, groupItems]) => (
                  <div key={groupName}>
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50 font-mono">
                      {groupName}
                    </div>
                    <div className="space-y-0.5">
                      {groupItems.map((item) => {
                        runningIndex += 1;
                        const idx = runningIndex;
                        const isSelected = idx === selectedIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            onMouseEnter={() => setSelectedIndex(idx)}
                            onClick={() => {
                              onClose();
                              router.push(item.href);
                            }}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-primary/15 border border-primary/30 text-foreground"
                                : "border border-transparent text-muted-foreground hover:bg-secondary/30 hover:text-foreground"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                                  isSelected
                                    ? "bg-primary/20 border-primary/40 text-primary"
                                    : "bg-secondary/40 border-border/50 text-muted-foreground"
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground truncate">
                                  {item.label}
                                </p>
                                <p className="text-[11px] text-muted-foreground/70 truncate">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <ArrowRight
                              className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                                isSelected ? "opacity-100 text-primary" : "opacity-0"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between px-4 py-2.5 border-t border-border/40 bg-secondary/20 text-[10px] text-muted-foreground/60 font-mono">
              <div className="flex items-center gap-3">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>ESC Close</span>
              </div>
              <div className="flex items-center gap-1">
                <Command className="w-3 h-3" />
                <span>K</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
