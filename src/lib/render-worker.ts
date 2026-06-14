

import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { join } from "path";
import { readFile, mkdir } from "fs/promises";
import { storage } from "./storage";
import { createLogger } from "./logger";
import { sanitizeTimelineForRender, type TimelineData } from "./timeline/types";
import { validateTimelineAssets } from "./render/validate-assets";

const logger = createLogger("render-worker");

interface RenderJobPayload {
  projectId: string;
  timelineId: string;
  timeline: TimelineData;
  settings: {
    width: number;
    height: number;
    fps: number;
    codec: string;
    format: string;
    quality: string;
  };
}


function absolutizeTimeline(timeline: TimelineData): void {
  for (const clip of timeline?.clips || []) {
    if (clip.asset?.url) clip.asset.url = storage.absolutize(clip.asset.url);
  }
  if (timeline?.audioUrl) timeline.audioUrl = storage.absolutize(timeline.audioUrl);
}

export interface RenderResult {
  outputUrl: string;
  fileSize: number;
  duration: number | null;
  width: number;
  height: number;
  fps: number;
}

export async function processRenderJob(
  renderId: string,
  payload: RenderJobPayload,
  onProgress: (progress: number) => void,
  webhookUrl?: string
): Promise<RenderResult> {
  const outputDir = join(process.cwd(), "public", "renders", renderId);
  const outputPath = join(outputDir, "output.mp4");
  await mkdir(outputDir, { recursive: true });

  // Belt-and-suspenders: strip non-renderable clips again at the worker, in
  // case this payload arrived from an external dispatcher that didn't sanitize.
  const { stripped } = sanitizeTimelineForRender(payload.timeline);
  if (stripped > 0) logger.warn("worker stripped non-renderable clips", { renderId, stripped });

  absolutizeTimeline(payload.timeline);

  // Pre-flight reachability probe so a dead/slow URL can never stall the
  // compositor (delayRender timeout = whole render fails). Unreachable footage
  // degrades to a neutral fill. Runs on the absolutized URLs.
  const assetCheck = await validateTimelineAssets(payload.timeline);
  if (assetCheck.stripped > 0) logger.warn("worker stripped unreachable assets", { renderId, ...assetCheck });


  const durationInFrames = Math.max(
    1,
    Math.round((payload.timeline?.duration || 1) * payload.settings.fps)
  );

  try {
    
    const bundleLocation = await bundle({
      entryPoint: join(process.cwd(), "src/remotion/index.ts"),
      webpackOverride: (config) => config,
    });

    
    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: "VideoComposition",
      inputProps: {
        timeline: payload.timeline,
        background: { type: "color", value: "#000000" },
      },
    });

    logger.info("rendering", { renderId, durationInFrames, ...payload.settings });

    
    await renderMedia({
      composition: {
        ...composition,
        width: payload.settings.width,
        height: payload.settings.height,
        fps: payload.settings.fps,
        durationInFrames,
      },
      serveUrl: bundleLocation,
      codec: "h264",
      outputLocation: outputPath,
      
      
      concurrency: Number(process.env.RENDER_CONCURRENCY) || 2,
      timeoutInMilliseconds: 120_000,
      offthreadVideoCacheSizeInBytes: 512 * 1024 * 1024,
      chromiumOptions: { gl: "angle" },
      inputProps: {
        timeline: payload.timeline,
        background: { type: "color", value: "#000000" },
      },
      onProgress: ({ progress }) => {
        const percent = Math.round(progress * 100);
        onProgress(percent);

        
        if (webhookUrl) {
          fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              renderId,
              status: "RENDERING",
              progress: percent,
            }),
          }).catch(() => {});
        }
      },
    });

    
    const fileBuffer = await readFile(outputPath);
    const fileSize = fileBuffer.byteLength;
    const cloudUrl = await storage.upload(
      "renders",
      `${renderId}.mp4`,
      fileBuffer,
      "video/mp4"
    );

    const meta = {
      fileSize,
      duration: payload.timeline?.duration ?? null,
      width: payload.settings.width,
      height: payload.settings.height,
      fps: payload.settings.fps,
    };

    
    if (webhookUrl) {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          renderId,
          status: "COMPLETED",
          progress: 100,
          outputUrl: cloudUrl,
          ...meta,
        }),
      });
    }

    return { outputUrl: cloudUrl, ...meta };
  } catch (error) {
    
    if (webhookUrl) {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          renderId,
          status: "FAILED",
          error: (error as Error).message,
        }),
      });
    }

    throw error;
  }
}
