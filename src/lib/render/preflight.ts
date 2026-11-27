import { analyzeTimeline, type SubtitleClipInput } from "@/lib/timeline/subtitles";

export type PreflightSeverity = "pass" | "warn" | "fail";

export interface PreflightCheck {
  id: string;
  category: "Script" | "Scenes" | "Audio" | "Timeline" | "Resolution";
  title: string;
  severity: PreflightSeverity;
  detail: string;
}

export interface ProjectPreflightInput {
  id: string;
  title: string;
  format: string;
  script?: string | null;
  status: string;
  sceneCount: number;
  assetCount: number;
  timeline?: {
    duration: number;
    fps: number;
    width: number;
    height: number;
    clips: SubtitleClipInput[];
  } | null;
}

export interface PreflightReport {
  projectId: string;
  projectTitle: string;
  score: number;
  readyToRender: boolean;
  summary: {
    passed: number;
    warnings: number;
    failures: number;
  };
  checks: PreflightCheck[];
}

const EXPECTED_DIMENSIONS: Record<string, { width: number; height: number }> = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "4:3": { width: 1440, height: 1080 },
};

/**
 * Evaluates a project's script, scenes, assets, and timeline before dispatching a render.
 */
export function runProjectPreflight(project: ProjectPreflightInput): PreflightReport {
  const checks: PreflightCheck[] = [];

  // 1. Script check
  const scriptWords = (project.script || "").trim().split(/\s+/).filter(Boolean).length;
  if (scriptWords === 0) {
    checks.push({
      id: "script-empty",
      category: "Script",
      title: "Script Content",
      severity: "fail",
      detail: "Project has no script text. Add a script before generating scenes or narration.",
    });
  } else if (scriptWords < 15) {
    checks.push({
      id: "script-short",
      category: "Script",
      title: "Script Length",
      severity: "warn",
      detail: `Script is very short (${scriptWords} words). Consider expanding for better pacing.`,
    });
  } else {
    checks.push({
      id: "script-ok",
      category: "Script",
      title: "Script Content",
      severity: "pass",
      detail: `Script verified with ${scriptWords} words.`,
    });
  }

  // 2. Scenes & Assets check
  if (project.sceneCount === 0) {
    checks.push({
      id: "scenes-missing",
      category: "Scenes",
      title: "Scene Plan",
      severity: "fail",
      detail: "No scenes planned yet. Run the Scene Planner step first.",
    });
  } else {
    checks.push({
      id: "scenes-ok",
      category: "Scenes",
      title: "Scene Plan",
      severity: "pass",
      detail: `${project.sceneCount} scene(s) configured.`,
    });
  }

  if (project.assetCount === 0) {
    checks.push({
      id: "assets-missing",
      category: "Scenes",
      title: "Visual Assets",
      severity: "warn",
      detail: "No stock or custom visual assets attached yet; fallback visuals will be used.",
    });
  } else {
    checks.push({
      id: "assets-ok",
      category: "Scenes",
      title: "Visual Assets",
      severity: "pass",
      detail: `${project.assetCount} visual asset(s) matched to scenes.`,
    });
  }

  // 3. Timeline & Audio checks
  if (!project.timeline || project.timeline.clips.length === 0) {
    checks.push({
      id: "timeline-missing",
      category: "Timeline",
      title: "Compiled Timeline",
      severity: "fail",
      detail: "No compiled timeline clips found. Build the timeline before rendering.",
    });
  } else {
    const analysis = analyzeTimeline(project.timeline.clips, project.timeline.duration);

    checks.push({
      id: "timeline-clips",
      category: "Timeline",
      title: "Timeline Clips",
      severity: "pass",
      detail: `${analysis.totalClips} clip(s) spanning ${analysis.durationSec}s (${analysis.wordsPerMinute} WPM).`,
    });

    if (!analysis.hasAudioTrack) {
      checks.push({
        id: "audio-missing",
        category: "Audio",
        title: "Narration Track",
        severity: "warn",
        detail: "No narration audio clip detected on the timeline.",
      });
    } else {
      checks.push({
        id: "audio-ok",
        category: "Audio",
        title: "Narration Track",
        severity: "pass",
        detail: "Narration audio track is present and timed.",
      });
    }

    if (!analysis.hasCaptions) {
      checks.push({
        id: "captions-missing",
        category: "Timeline",
        title: "Word-Synced Captions",
        severity: "warn",
        detail: "No caption clips found. Adding captions improves viewer retention.",
      });
    } else {
      checks.push({
        id: "captions-ok",
        category: "Timeline",
        title: "Word-Synced Captions",
        severity: "pass",
        detail: "Caption track is populated and synchronized.",
      });
    }

    if (analysis.overlaps.length > 0) {
      checks.push({
        id: "timeline-overlaps",
        category: "Timeline",
        title: "Layer Overlap Check",
        severity: "warn",
        detail: `Detected ${analysis.overlaps.length} same-layer clip overlap(s) (>50ms).`,
      });
    } else {
      checks.push({
        id: "timeline-clean",
        category: "Timeline",
        title: "Layer Overlap Check",
        severity: "pass",
        detail: "No unintended same-layer clip overlaps detected.",
      });
    }

    // 4. Resolution & FPS check
    const expected = EXPECTED_DIMENSIONS[project.format];
    if (
      expected &&
      (project.timeline.width !== expected.width || project.timeline.height !== expected.height)
    ) {
      checks.push({
        id: "resolution-mismatch",
        category: "Resolution",
        title: "Canvas Dimensions",
        severity: "warn",
        detail: `Timeline is ${project.timeline.width}x${project.timeline.height}, expected ${expected.width}x${expected.height} for ${project.format}.`,
      });
    } else {
      checks.push({
        id: "resolution-ok",
        category: "Resolution",
        title: "Canvas Dimensions",
        severity: "pass",
        detail: `${project.timeline.width}x${project.timeline.height} @ ${project.timeline.fps}fps.`,
      });
    }
  }

  const passed = checks.filter((c) => c.severity === "pass").length;
  const warnings = checks.filter((c) => c.severity === "warn").length;
  const failures = checks.filter((c) => c.severity === "fail").length;

  const rawScore = checks.length > 0 ? ((passed + warnings * 0.5) / checks.length) * 100 : 0;
  const score = Math.round(rawScore);

  return {
    projectId: project.id,
    projectTitle: project.title,
    score,
    readyToRender: failures === 0,
    summary: { passed, warnings, failures },
    checks,
  };
}
