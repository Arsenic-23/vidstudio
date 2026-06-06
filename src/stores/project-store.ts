"use client";

import { create } from "zustand";

export interface ProjectState {
  currentProject: any | null;
  projects: any[];
  setCurrentProject: (project: any) => void;
  setProjects: (projects: any[]) => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  currentProject: null,
  projects: [],
  setCurrentProject: (project) => set({ currentProject: project }),
  setProjects: (projects) => set({ projects }),
}));
