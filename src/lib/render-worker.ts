/**
 * Render Worker Script
 * Runs on Hetzner dedicated servers
 * Processes render jobs from the queue using Remotion
 */

import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { join } from "path";

interface RenderJobPayload {
  projectId: string;
  timelineId: string;
  timeline: any;
  settings: {
    width: number;
    height: number;
    fps: number;
    codec: string;
    format: string;
    quality: string;
  };
}

export async function processRenderJob(
  renderId: string,
  payload: RenderJobPayload,
  onProgress: (progress: number) => void,
  webhookUrl?: string
): Promise<string> {
  const outputDir = join(process.cwd(), "public", "renders", renderId);
  const outputPath = join(outputDir, "output.mp4");

  try {
    // Bundle the Remotion project
    const bundleLocation = await bundle({
      entryPoint: join(process.cwd(), "src/remotion/index.ts"),
      webpackOverride: (config) => config,
    });

    // Select composition
    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: "VideoComposition",
      inputProps: {
        timeline: payload.timeline,
        background: { type: "color", value: "#000000" },
      },
    });

    // Render to MP4
    await renderMedia({
      composition: {
        ...composition,
        width: payload.settings.width,
        height: payload.settings.height,
        fps: payload.settings.fps,
        durationInFrames: Math.round(payload.timeline.duration * payload.settings.fps),
      },
      serveUrl: bundleLocation,
      codec: "h264",
      outputLocation: outputPath,
      inputProps: {
        timeline: payload.timeline,
        background: { type: "color", value: "#000000" },
      },
      onProgress: ({ progress }) => {
        const percent = Math.round(progress * 100);
        onProgress(percent);

        // Report progress to webhook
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

    // Report completion
    if (webhookUrl) {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          renderId,
          status: "COMPLETED",
          progress: 100,
          outputUrl: `/renders/${renderId}/output.mp4`,
        }),
      });
    }

    return outputPath;
  } catch (error: any) {
    // Report failure
    if (webhookUrl) {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          renderId,
          status: "FAILED",
          error: error.message,
        }),
      });
    }

    throw error;
  }
}
