"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Keyboard, X } from "lucide-react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: "Global Dashboard",
    items: [
      { keys: ["⌘", "K"], description: "Open Command Palette & Project Search" },
      { keys: ["?"], description: "Toggle Keyboard Shortcuts Cheat Sheet" },
      { keys: ["Esc"], description: "Close Active Modal or Palette" },
    ],
  },
  {
    title: "Timeline Editor",
    items: [
      { keys: ["Space"], description: "Play / Pause Video Preview" },
      { keys: ["⌘", "Z"], description: "Undo Last Timeline Edit" },
      { keys: ["⌘", "⇧", "Z"], description: "Redo Timeline Edit" },
      { keys: ["⌘", "S"], description: "Save Timeline Changes" },
    ],
  },
  {
    title: "Navigation",
    items: [
      { keys: ["↑", "↓"], description: "Move Selection in Command Palette" },
      { keys: ["↵"], description: "Open Selected Project or Route" },
    ],
  },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            className="relative w-full max-w-lg rounded-2xl border border-border/70 bg-card/95 backdrop-blur-xl p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
                  <Keyboard className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Keyboard Shortcuts</h2>
                  <p className="text-[11px] text-muted-foreground">
                    Speed up your editing and navigation workflow
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-secondary/50 cursor-pointer"
                aria-label="Close shortcuts modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-mono">
                    {group.title}
                  </h3>
                  <div className="space-y-1.5">
                    {group.items.map((item) => (
                      <div
                        key={item.description}
                        className="flex items-center justify-between py-2 px-3 rounded-lg bg-secondary/15 border border-border/30"
                      >
                        <span className="text-xs text-foreground">{item.description}</span>
                        <div className="flex items-center gap-1">
                          {item.keys.map((k) => (
                            <kbd
                              key={k}
                              className="px-2 py-0.5 rounded bg-background border border-border/60 font-mono text-[10px] text-white"
                            >
                              {k}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
