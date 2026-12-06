"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/stores/auth-store";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutGrid,
  Clapperboard,
  Cpu,
  Sliders,
  Bell,
  Search,
  LogOut,
  Coins,
  Menu,
  X,
  Sparkles,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Library,
  LayoutTemplate,
  Palette,
  Layers,
  BarChart3,
  Wrench,
  Activity,
  Keyboard,
  FileText,
  Captions,
  Webhook,
  History
} from "lucide-react";
import { CommandPalette } from "@/components/dashboard/CommandPalette";
import { ShortcutsModal } from "@/components/dashboard/ShortcutsModal";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, setUser, setLoading, logout } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  useEffect(() => {
    if (notificationsOpen) {
      fetch("/api/notifications", { method: "POST" })
        .then(res => {
          if (res.ok) {
            setUnreadCount(0);
            setNotifications(prev => prev.map(n => ({ ...n, read: true })));
          }
        })
        .catch(err => console.error("Failed to mark notifications read:", err));
    }
  }, [notificationsOpen]);

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHr / 24);

    if (diffSec < 60) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${diffDays}d ago`;
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("sidebar-collapsed") === "true";
      setIsCollapsed(saved);
    }
  }, []);

  const toggleSidebar = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    if (typeof window !== "undefined") {
      localStorage.setItem("sidebar-collapsed", String(newState));
    }
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (
        e.key === "?" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };

    if (notificationsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/session");
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
        } else {
          router.push("/login");
        }
      } catch {
        router.push("/login");
      } finally {
        setLoading(false);
      }
    }
    checkAuth();
  }, [router, setUser, setLoading]);

  const mainNavigation = [
    { name: "Overview", href: "/dashboard", icon: LayoutGrid },
    { name: "My Videos", href: "/dashboard/videos", icon: Clapperboard },
    { name: "Templates", href: "/dashboard/templates", icon: LayoutTemplate },
    { name: "Batch Studio", href: "/dashboard/batch", icon: Layers },
    { name: "Asset Library", href: "/dashboard/library", icon: Library },
    { name: "Brand Kits", href: "/dashboard/brand-kits", icon: Palette },
    { name: "Render Queue", href: "/dashboard/renders", icon: Cpu },
    { name: "Diagnostics", href: "/dashboard/renders/diagnostics", icon: Activity },
    { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
    { name: "Activity Feed", href: "/dashboard/activity", icon: History },
    { name: "Script Lab", href: "/dashboard/script-lab", icon: FileText },
    { name: "Captions", href: "/dashboard/captions", icon: Captions },
    { name: "API Explorer", href: "/dashboard/webhooks", icon: Webhook },
    { name: "Studio Tools", href: "/dashboard/tools", icon: Wrench },
  ];

  const secondaryNavigation = [
    { name: "Settings", href: "/dashboard/settings", icon: Sliders },
  ];

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 border-2 border-primary/20 rounded-full" />
          <div className="absolute inset-0 border-2 border-t-primary rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex font-sans antialiased">
      {}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            {}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            {}
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 20, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-72 bg-card/95 border-r border-border/80 flex flex-col p-6 backdrop-blur-xl"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white relative shadow-inner">
                    <span className="text-xs font-black text-white font-mono leading-none">S</span>
                  </div>
                  <span className="text-sm font-bold text-white tracking-tight">
                    Studio
                  </span>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg border border-border hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mb-6">
                <Link href="/videos/new" onClick={() => setSidebarOpen(false)} className="w-full">
                  <Button className="w-full h-9 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold text-xs rounded-lg shadow-sm flex items-center justify-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    New Project
                  </Button>
                </Link>
              </div>

              <div className="space-y-6 flex-grow overflow-y-auto">
                <div>
                  <h3 className="px-3 text-xs font-bold text-muted-foreground/50 uppercase tracking-widest mb-2.5 font-mono">
                    Workspace
                  </h3>
                  <SidebarNavigation
                    navigation={mainNavigation}
                    pathname={pathname}
                    layoutId="mobileWorkspaceNav"
                    onLinkClick={() => setSidebarOpen(false)}
                  />
                </div>
                <div>
                  <h3 className="px-3 text-xs font-bold text-muted-foreground/50 uppercase tracking-widest mb-2.5 font-mono">
                    Preferences
                  </h3>
                  <SidebarNavigation
                    navigation={secondaryNavigation}
                    pathname={pathname}
                    layoutId="mobilePreferencesNav"
                    onLinkClick={() => setSidebarOpen(false)}
                  />
                </div>
              </div>

              <div className="mt-auto pt-6 border-t border-border">
                <SidebarUserSection user={user} logout={logout} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {}
      <motion.aside
        animate={{ width: isCollapsed ? 80 : 272 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-[#08080a] border-y-0 border-l-0 border-r border-border/50 p-4 rounded-none z-20 overflow-hidden"
      >
        {}
        <div className="flex items-center gap-2.5 mb-6 px-1 h-8 justify-center lg:justify-start">
          <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white shrink-0 relative group shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
            <div className="absolute inset-0 rounded-lg bg-primary/10 blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <span className="text-sm font-black text-white relative z-10 font-mono leading-none">S</span>
          </div>
          <AnimatePresence initial={false}>
            {!isCollapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.15 }}
                className="text-base font-extrabold text-white tracking-tight truncate whitespace-nowrap"
              >
                Studio
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {}
        <div className="mb-6 flex justify-center w-full">
          <Link href="/videos/new" className="w-full flex justify-center" title={isCollapsed ? "New Project" : undefined}>
            <motion.button
              animate={{
                width: isCollapsed ? 44 : 240,
                borderRadius: isCollapsed ? "22px" : "8px",
              }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="h-10 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold text-xs shadow-[0_1px_3px_rgba(99,102,241,0.2)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 overflow-hidden"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <AnimatePresence initial={false}>
                {!isCollapsed && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.18 }}
                    className="truncate whitespace-nowrap"
                  >
                    New Project
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </Link>
        </div>

        <div className="space-y-6">
          <div>
            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <motion.h3
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="px-3 text-xs font-bold text-muted-foreground/50 uppercase tracking-widest mb-2.5 font-mono truncate"
                >
                  Workspace
                </motion.h3>
              )}
            </AnimatePresence>
            <SidebarNavigation navigation={mainNavigation} pathname={pathname} layoutId="desktopWorkspaceNav" isCollapsed={isCollapsed} />
          </div>
          <div>
            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <motion.h3
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="px-3 text-xs font-bold text-muted-foreground/50 uppercase tracking-widest mb-2.5 font-mono truncate"
                >
                  Preferences
                </motion.h3>
              )}
            </AnimatePresence>
            <SidebarNavigation navigation={secondaryNavigation} pathname={pathname} layoutId="desktopPreferencesNav" isCollapsed={isCollapsed} />
          </div>
        </div>

        <div className="mt-auto pt-4 border-t border-border/50 flex flex-col gap-3">
          <SidebarUserSection user={user} logout={logout} isCollapsed={isCollapsed} />
          
          {}
          <button
            onClick={toggleSidebar}
            className="w-full h-8 rounded-lg border border-border/50 bg-secondary/20 hover:bg-secondary/40 text-muted-foreground hover:text-foreground transition-all cursor-pointer flex items-center justify-center gap-2 text-[11px] font-medium shrink-0"
            title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </motion.aside>

      {}
      <motion.div
        animate={{ paddingLeft: isCollapsed ? 80 : 272 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className="flex-1 flex flex-col min-h-screen lg:pl-0"
      >
        {}
        <header className="sticky top-0 z-30 flex items-center justify-between h-14 px-6 lg:px-8 border-b border-border/50 bg-background/70 backdrop-blur-md">
          {}
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 -ml-2 text-muted-foreground hover:text-foreground hover:bg-secondary/60 rounded-lg transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          {}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden sm:flex items-center gap-2 max-w-[240px] w-full bg-secondary/20 border border-border/40 hover:border-border/80 px-2.5 py-1.5 rounded-lg text-muted-foreground hover:bg-secondary/35 transition-all duration-200 cursor-pointer text-left"
          >
            <Search className="w-3.5 h-3.5 text-muted-foreground/50" />
            <span className="text-[11px] flex-1 text-muted-foreground/55 truncate">
              Search projects...
            </span>
            <kbd className="hidden md:inline-flex h-4 select-none items-center gap-0.5 rounded border border-border/50 bg-secondary/60 px-1.5 font-mono text-[9px] font-medium text-muted-foreground/50">
              <span className="text-[10px]">⌘</span>K
            </kbd>
          </button>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hidden md:flex p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary/40 rounded-lg transition-all border border-transparent hover:border-border/50 cursor-pointer"
              title="Keyboard Shortcuts (?)"
            >
              <Keyboard className="w-4 h-4" />
            </button>
            {}
            <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/5 hover:bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[11px] font-medium rounded-full shadow-[0_1px_2px_rgba(245,158,11,0.02)] transition-all">
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              <span>{user.credits} credits</span>
            </div>

            {}
            <div className="relative" ref={notificationsRef}>
              <button
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary/40 rounded-lg transition-all border border-transparent hover:border-border/50 cursor-pointer relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-2.5 w-80 rounded-xl border border-border/60 bg-card/95 backdrop-blur-xl p-4 shadow-[0_8px_32px_rgba(0,0,0,0.5)] z-50"
                  >
                    <div className="flex items-center justify-between mb-3 px-1">
                      <h4 className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest font-mono">
                        Recent Notifications
                      </h4>
                      {notifications.length > 0 && (
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            await fetch("/api/notifications?all=true", { method: "DELETE" });
                            setNotifications([]);
                            setUnreadCount(0);
                          }}
                          className="text-[9px] font-semibold text-muted-foreground/70 hover:text-destructive transition-colors flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Clear All
                        </button>
                      )}
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1 select-none">
                      {notifications.length === 0 ? (
                        <div className="text-center py-6 text-[10px] text-muted-foreground/50 italic font-medium">
                          No notifications yet
                        </div>
                      ) : (
                        notifications.map((notif) => (
                          <div
                            key={notif.id}
                            className={`relative group p-2.5 border rounded-lg text-xs transition-colors ${
                              notif.read
                                ? "bg-secondary/5 border-border/20"
                                : "bg-secondary/15 border-primary/20 hover:border-primary/40"
                            }`}
                          >
                            <div className="flex justify-between items-start gap-2 pr-6">
                              <p className="font-semibold text-foreground leading-normal">{notif.title}</p>
                              {!notif.read && (
                                <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0 mt-1" />
                              )}
                            </div>
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                await fetch(`/api/notifications?id=${notif.id}`, { method: "DELETE" });
                                setNotifications(prev => prev.filter(n => n.id !== notif.id));
                              }}
                              className="absolute top-2 right-2 p-1 text-muted-foreground/40 hover:text-destructive opacity-0 group-hover:opacity-100 transition-all rounded-md hover:bg-destructive/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <p className="text-muted-foreground text-[10px] mt-0.5 leading-relaxed">{notif.message}</p>
                            <span className="text-[9px] text-muted-foreground/45 mt-1.5 block font-semibold">
                              {formatRelativeTime(notif.createdAt)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {}
            <div className="flex items-center gap-2 border-l border-border/50 pl-4">
              {user.image ? (
                <img src={user.image} alt={user.name || "User"} referrerPolicy="no-referrer" className="w-7 h-7 rounded-full object-cover border border-border/60 shadow-inner" />
              ) : (
                <div className="w-7 h-7 rounded-full bg-secondary border border-border/60 flex items-center justify-center text-foreground text-xs font-semibold shadow-inner">
                  {user.name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden md:block text-left leading-none">
                <p className="text-xs font-semibold text-foreground leading-none">{user.name}</p>
                <p className="text-[9px] text-muted-foreground mt-1 leading-none">{user.email}</p>
              </div>
            </div>
          </div>
        </header>

        {}
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15, ease: "easeInOut" }}
              className="w-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </motion.div>
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}

function SidebarNavigation({
  navigation,
  pathname,
  layoutId,
  isCollapsed = false,
  onLinkClick
}: {
  navigation: any[];
  pathname: string;
  layoutId: string;
  isCollapsed?: boolean;
  onLinkClick?: () => void;
}) {
  return (
    <nav className="space-y-1 relative">
      {navigation.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.name}
            href={item.href}
            onClick={onLinkClick}
            className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 border relative ${
              isCollapsed ? "justify-center" : ""
            } ${
              isActive
                ? "text-foreground border-border/50 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/25 border-transparent"
            }`}
            title={isCollapsed ? item.name : undefined}
          >
            {isActive && (
              <motion.div
                layoutId={layoutId}
                className="absolute inset-0 bg-secondary/50 rounded-lg -z-10"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}
            <Icon className={`w-4 h-4 transition-colors duration-150 relative z-10 ${isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`} />
            {!isCollapsed && <span className="relative z-10">{item.name}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarUserSection({
  user,
  logout,
  isCollapsed = false
}: {
  user: any;
  logout: () => Promise<void>;
  isCollapsed?: boolean;
}) {
  if (isCollapsed) {
    return (
      <div className="flex flex-col items-center p-1">
        {user.image ? (
          <img 
            src={user.image} 
            alt={user.name || "User"} 
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-border/60 shadow-inner"
            title={`${user.name} (${user.email})`}
          />
        ) : (
          <div 
            className="w-8 h-8 rounded-full bg-secondary border border-border/60 flex items-center justify-center text-foreground text-xs font-semibold shadow-inner"
            title={`${user.name} (${user.email})`}
          >
            {user.name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 p-1">
      {user.image ? (
        <img 
          src={user.image} 
          alt={user.name || "User"} 
          referrerPolicy="no-referrer"
          className="w-8 h-8 rounded-full object-cover border border-border/60 shadow-inner"
        />
      ) : (
        <div className="w-8 h-8 rounded-full bg-secondary border border-border/60 flex items-center justify-center text-foreground text-xs font-semibold shadow-inner">
          {user.name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="flex-grow min-w-0">
        <p className="text-sm font-semibold text-foreground truncate leading-none">{user.name}</p>
        <p className="text-xs text-muted-foreground truncate mt-1 leading-none">{user.email}</p>
      </div>
      <button
        onClick={logout}
        className="p-1.5 rounded-lg border border-border/50 text-muted-foreground hover:text-destructive hover:bg-destructive/10 hover:border-destructive/20 transition-all cursor-pointer"
        title="Logout"
      >
        <LogOut className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
