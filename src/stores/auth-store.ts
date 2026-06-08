"use client";

import { create } from "zustand";
import { AuthUser } from "@/lib/auth";
import { auth } from "@/lib/firebase/config";
import { signOut } from "firebase/auth";

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  setUser: (user: AuthUser | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  setUser: (user) => set({ user }),
  setLoading: (isLoading) => set({ isLoading }),
  logout: async () => {
    try {
      await signOut(auth);
      await fetch("/api/auth/logout", { method: "POST" });
      set({ user: null });
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout failed", error);
    }
  },
}));
