import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig, Img, OffthreadVideo, Audio } from "remotion";
import { getTemplateById } from "./AnimationTemplates";


export interface TimelineClip {
  id: string;
  type: "footage" | "text" | "caption" | "transition" | "animation" | "audio" | "music";
  layer: number;
  start: number;
  end: number;
  duration: number;
  asset?: {
    url: string;
    type: string;
    source: string;
    muted?: boolean;
    volume?: number;
    opacity?: number; 
    fadeIn?: number; 
    fadeOut?: number; 
    fadeInSec?: number;
    fadeOutSec?: number;
    trimIn?: number;
    trimOut?: number;
  };
  text?: { content: string; style: string; position: { x: number; y: number }; fontSize: number };
  transition?: { type: string; duration: number; direction?: "left" | "right" | "up" | "down" };
  animation?: { templateId: string; params: any };
  caption?: { words: Array<{ word: string; start: number; end: number }>; style: string };
}

export interface CompositionProps {
  timeline: {
    fps: number;
    width: number;
    height: number;
    duration: number;
    clips: TimelineClip[];
    layers: {
      footage: TimelineClip[];
      text: TimelineClip[];
      captions: TimelineClip[];
      transitions: TimelineClip[];
      animations: TimelineClip[];
      audio: TimelineClip[];
    };
  };
  background?: { type: string; value: string };
}



function interpolateAnimation(template: any, progress: number): React.CSSProperties {
  const keyframes = template.keyframes;
  if (!keyframes || keyframes.length === 0) return {};

  
  let k1 = keyframes[0];
  let k2 = keyframes[keyframes.length - 1];

  for (let i = 0; i < keyframes.length - 1; i++) {
    if (progress >= keyframes[i].time && progress <= keyframes[i + 1].time) {
      k1 = keyframes[i];
      k2 = keyframes[i + 1];
      break;
    }
  }

  const range = k2.time - k1.time;
  const t = range === 0 ? 0 : (progress - k1.time) / range;

  const style: React.CSSProperties = {};
  const transforms: string[] = [];

  
  const interpNum = (prop: string, def: number): number => {
    const v1 = k1.properties[prop] !== undefined ? Number(k1.properties[prop]) : def;
    const v2 = k2.properties[prop] !== undefined ? Number(k2.properties[prop]) : def;
    return v1 + (v2 - v1) * t;
  };

  
  if (k1.properties.opacity !== undefined || k2.properties.opacity !== undefined) {
    style.opacity = interpNum("opacity", 1);
  }

  if (k1.properties.boxShadow !== undefined || k2.properties.boxShadow !== undefined) {
    style.boxShadow = progress < 0.5 ? (k1.properties.boxShadow as string) : (k2.properties.boxShadow as string);
  }

  const hasTransform = [
    "translateX", "translateY", "scale", "scaleX", "scaleY",
    "rotate", "rotateX", "rotateY", "skewX", "skewY"
  ].some(prop => k1.properties[prop] !== undefined || k2.properties[prop] !== undefined);

  if (hasTransform) {
    const tx = interpNum("translateX", 0);
    const ty = interpNum("translateY", 0);
    if (tx !== 0 || ty !== 0) {
      transforms.push(`translate(${tx}px, ${ty}px)`);
    }

    const scale = interpNum("scale", 1);
    const scaleX = interpNum("scaleX", 1);
    const scaleY = interpNum("scaleY", 1);
    if (scale !== 1) {
      transforms.push(`scale(${scale})`);
    } else if (scaleX !== 1 || scaleY !== 1) {
      transforms.push(`scale(${scaleX}, ${scaleY})`);
    }

    const r = interpNum("rotate", 0);
    if (r !== 0) transforms.push(`rotate(${r}deg)`);

    const rx = interpNum("rotateX", 0);
    if (rx !== 0) transforms.push(`rotateX(${rx}deg)`);

    const ry = interpNum("rotateY", 0);
    if (ry !== 0) transforms.push(`rotateY(${ry}deg)`);

    const sx = interpNum("skewX", 0);
    const sy = interpNum("skewY", 0);
    if (sx !== 0 || sy !== 0) {
      transforms.push(`skew(${sx}deg, ${sy}deg)`);
    }

    if (transforms.length > 0) {
      style.transform = transforms.join(" ");
    }
  }

  return style;
}

function getClipAnimationStyle(
  clipStart: number,
  relativeFrame: number,
  fps: number,
  animations: TimelineClip[]
): React.CSSProperties {
  const time = clipStart + relativeFrame / fps;
  const activeAnimation = animations.find(
    (anim) => time >= anim.start && time <= anim.end
  );

  if (!activeAnimation || !activeAnimation.animation) return {};

  const animProgress = Math.max(0, Math.min(1, (time - activeAnimation.start) / activeAnimation.duration));
  const { templateId, params } = activeAnimation.animation;

  // ---- Camera-move family: ken-burns / push-in / slow-zoom / drift / legacy ----
  // All share the same scale+pan math so every shot (image OR video) is in
  // constant, subtle motion — the core of the modern documentary look.
  const CAMERA_MOVES = ["ken-burns", "ken-burns-zoom", "push-in", "slow-zoom", "drift"];
  if (CAMERA_MOVES.includes(templateId)) {
    const startScale = Number(params?.startScale ?? 1);
    const endScale = Number(params?.endScale ?? 1.10); // Reduced from 1.12 to 1.10 for subtlety
    // Use strictly linear motion for documentary pans/zooms to avoid "jerky" acceleration
    const eased = animProgress;
    let scale = startScale + (endScale - startScale) * eased;

    // Directional pan (% of frame) layered on the zoom for parallax-like feel.
    const panAmt = Number(params?.pan ?? 0);
    const dir = String(params?.direction ?? "center");
    let tx = 0;
    let ty = 0;
    if (panAmt > 0 && dir !== "center") {
      const p = eased * panAmt; // Starts at 0 and drifts to panAmt (removes starting frame jump)
      if (dir === "left") tx = -p;
      else if (dir === "right") tx = p;
      else if (dir === "up") ty = -p;
      else if (dir === "down") ty = p;
      // Guarantee the scaled frame still covers after the pan, so no black edges
      // are ever revealed (translate is % of the element, so panAmt% needs
      // roughly (1 + panAmt/100) coverage).
      scale = Math.max(scale, 1 + panAmt / 100 + 0.02);
    }
    return {
      transform: `scale(${scale}) translate(${tx}%, ${ty}%)`,
      transformOrigin: "center",
    };
  }

  if (templateId === "fade-in") {
    return { opacity: Math.min(animProgress * 2, 1) };
  }

  if (templateId === "slide-up") {
    const y = (1 - Math.min(animProgress * 2, 1)) * 100;
    return { transform: `translateY(${y}%)` };
  }

  
  const template = getTemplateById(templateId);
  if (!template) return {};

  return interpolateAnimation(template, animProgress);
}







function getTransitionStyle(
  transition: TimelineClip["transition"],
  relativeFrame: number,
  fps: number
): React.CSSProperties {
  if (!transition || transition.type === "none") return {};
  const durFrames = Math.max(1, transition.duration * fps);
  if (relativeFrame >= durFrames) return {};
  const progress = Math.max(0, Math.min(1, relativeFrame / durFrames));

  switch (transition.type) {
    case "fade":
    case "dissolve":
      return { opacity: progress };
    case "slide": {
      const dir = transition.direction || "left";
      const offset = (1 - progress) * 100;
      const map: Record<string, string> = {
        left: `translateX(${offset}%)`,
        right: `translateX(${-offset}%)`,
        up: `translateY(${offset}%)`,
        down: `translateY(${-offset}%)`,
      };
      return { transform: map[dir] };
    }
    case "wipe": {
      const reveal = progress * 100;
      return { clipPath: `inset(0 ${100 - reveal}% 0 0)` };
    }
    default:
      return { opacity: progress };
  }
}



export const VideoComposition: React.FC<CompositionProps> = ({ timeline, background }) => {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {}
      <BackgroundLayer background={background} />

      {}
      {timeline.layers.footage.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <FootageClip clip={clip} animations={timeline.layers.animations} />
        </Sequence>
      ))}

      {}
      {timeline.layers.text.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <TextClip clip={clip} animations={timeline.layers.animations} />
        </Sequence>
      ))}

      {}
      {timeline.layers.captions.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <CaptionClip clip={clip} />
        </Sequence>
      ))}

      {}
      {timeline.layers.transitions.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <TransitionClip clip={clip} />
        </Sequence>
      ))}

      {}
      {timeline.layers.animations.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <AnimationClip clip={clip} />
        </Sequence>
      ))}

      {}
      {timeline.layers.audio.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <AudioClip clip={clip} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};


const BackgroundLayer: React.FC<{ background?: { type: string; value: string } }> = ({ background }) => {
  if (!background) return <AbsoluteFill style={{ backgroundColor: "#000" }} />;

  if (background.type === "color") {
    return <AbsoluteFill style={{ backgroundColor: background.value }} />;
  }
  if (background.type === "gradient") {
    return <AbsoluteFill style={{ background: background.value }} />;
  }
  if (background.type === "image") {
    return (
      <AbsoluteFill>
        <Img src={background.value} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
    );
  }
  return <AbsoluteFill style={{ backgroundColor: "#000" }} />;
};


// A tasteful animated gradient used whenever a clip has no usable asset (or the
// asset fails to load) — far better than a black hole or a crash, and keeps the
// edit feeling intentional.
const NeutralFill: React.FC<{ seed?: string }> = ({ seed = "x" }) => {
  const frame = useCurrentFrame();
  // slow hue drift so even a fallback shot is alive
  const code = seed.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const hue = (code * 7 + frame * 0.3) % 360;
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(135deg, hsl(${hue}, 35%, 12%) 0%, hsl(${(hue + 40) % 360}, 40%, 18%) 100%)`,
      }}
    />
  );
};

const FootageClip: React.FC<{ clip: TimelineClip; animations: TimelineClip[] }> = ({ clip, animations }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.asset || !clip.asset.url) {
    return <NeutralFill seed={clip.id} />;
  }

  // --- Transition (opacity / clipPath) applied at the outer container ---
  const transitionStyle = getTransitionStyle(clip.transition, frame, fps);
  const baseOpacity = clip.asset.opacity != null ? clip.asset.opacity / 100 : 1;
  const transOpacity = transitionStyle.opacity != null ? Number(transitionStyle.opacity) : 1;
  const finalOpacity = baseOpacity * transOpacity;

  // Transition style WITHOUT transform — transitions use opacity/clipPath only,
  // so they never conflict with the image animation's scale transform.
  const safeTransitionStyle: React.CSSProperties = { ...transitionStyle, opacity: finalOpacity };
  delete safeTransitionStyle.transform; // transitions should not inject transforms

  let content: React.ReactNode;

  if (clip.asset.type === "VIDEO") {
    // VIDEOS: Play natively with ZERO animation/transform. The clip's own
    // motion is the visual — scaling/panning decoded video causes shimmer.
    const trimProps =
      clip.asset.trimIn != null
        ? { startFrom: Math.round(clip.asset.trimIn * fps), ...(clip.asset.trimOut != null ? { endAt: Math.round(clip.asset.trimOut * fps) } : {}) }
        : {};
    content = (
      <AbsoluteFill style={{ ...safeTransitionStyle }}>
        <OffthreadVideo
          src={clip.asset.url}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          muted={clip.asset.muted}
          volume={clip.asset.muted ? 0 : clip.asset.volume ?? 1}
          onError={() => {}}
          {...trimProps}
        />
        <AbsoluteFill
          style={{
            background: "linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.3) 100%)",
            pointerEvents: "none",
          }}
        />
      </AbsoluteFill>
    );
  } else if (clip.asset.type === "IMAGE") {
    // IMAGES: Apply a single, smooth slow-zoom animation. We check for a
    // matching animation clip first; if none exists, use a simple linear zoom.
    const animStyle = getClipAnimationStyle(clip.start, frame, fps, animations);
    const hasAnimClip = animStyle.transform !== undefined;

    // Single source of truth for the scale transform — either from the
    // animation clip or the inline fallback, never both.
    let imageTransform: string;
    if (hasAnimClip) {
      imageTransform = animStyle.transform as string;
    } else {
      // Simple linear 5% zoom over the clip's duration — smooth, no jitter.
      const progress = Math.min(1, frame / Math.max(1, clip.duration * fps));
      const scale = 1 + progress * 0.05;
      imageTransform = `scale(${scale})`;
    }

    content = (
      <AbsoluteFill style={{ ...safeTransitionStyle }}>
        <div
          style={{
            width: "100%",
            height: "100%",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Img
            src={clip.asset.url}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: imageTransform,
              transformOrigin: "center",
              willChange: "transform",
            }}
            onError={() => {}}
          />
        </div>
        <AbsoluteFill
          style={{
            background: "linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.3) 100%)",
            pointerEvents: "none",
          }}
        />
      </AbsoluteFill>
    );
  } else {
    content = <NeutralFill seed={clip.id} />;
  }

  return content;
};


const TextClip: React.FC<{ clip: TimelineClip; animations: TimelineClip[] }> = ({ clip, animations }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.text) return null;

  const fadeIn = Math.min(frame / (fps * 0.5), 1);
  const fadeOut = Math.min((clip.duration * fps - frame) / (fps * 0.5), 1);
  const baseOpacity = Math.min(fadeIn, fadeOut);

  
  const animStyle = getClipAnimationStyle(clip.start, frame, fps, animations);

  const styles: Record<string, React.CSSProperties> = {
    title: {
      fontSize: clip.text.fontSize || 48,
      fontWeight: 700,
      color: "#fff",
      textShadow: "0 4px 8px rgba(0,0,0,0.5)",
      textAlign: "center",
      padding: "20px",
    },
    subtitle: {
      fontSize: clip.text.fontSize || 32,
      fontWeight: 500,
      color: "#eee",
      textAlign: "center",
      padding: "16px",
    },
    stat: {
      fontSize: clip.text.fontSize || 64,
      fontWeight: 800,
      color: "#fff",
      textAlign: "center",
      padding: "20px",
      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
      WebkitBackgroundClip: "text",
      WebkitTextFillColor: "transparent",
    },
  };

  
  const combinedOpacity = animStyle.opacity !== undefined 
    ? Number(animStyle.opacity) * baseOpacity 
    : baseOpacity;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...animStyle,
        opacity: combinedOpacity,
      }}
    >
      <div style={styles[clip.text.style] || styles.title}>
        {clip.text.content}
      </div>
    </AbsoluteFill>
  );
};


const CaptionClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.caption) return null;

  const currentTime = clip.start + frame / fps;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "center", // Vertically center within the fixed-height container
        justifyContent: "center",
        position: "absolute",
        bottom: "18%", // Position in the lower-middle third
        left: 0,
        right: 0,
        height: "100px", // Fixed height to prevent vertical page-jumps
        padding: "0 40px",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          maxWidth: "80%",
          display: "flex",
          flexWrap: "wrap",
          gap: "8px 12px",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {clip.caption.words.map((wordData, i) => {
          const isActive = currentTime >= wordData.start && currentTime <= wordData.end;

          // Compute smooth frame-rate based scale animation to avoid jerky CSS transitions
          const wordFrame = (currentTime - wordData.start) * fps;
          const scale = isActive
            ? 1 + Math.sin(Math.min(1, Math.max(0, wordFrame) / 4) * Math.PI / 2) * 0.12
            : 1;

          return (
            <span
              key={i}
              style={{
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: 26,
                fontWeight: 800,
                textTransform: "uppercase",
                lineHeight: 1.3,
                letterSpacing: "0.02em",
                color: isActive ? "#ffd700" : "rgba(255, 255, 255, 0.45)",
                textShadow: "0px 3px 6px rgba(0,0,0,0.95), 0px 1px 2px rgba(0,0,0,0.6)",
                transform: `scale(${scale})`,
                display: "inline-block",
                willChange: "transform, color",
              }}
            >
              {wordData.word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};





const TransitionClip: React.FC<{ clip: TimelineClip }> = () => {
  return null;
};



const AnimationClip: React.FC<{ clip: TimelineClip }> = () => {
  return null;
};


const AudioClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const url = clip.asset?.url;
  
  if (!url || url === "narration.mp3") return null;

  const base = clip.asset?.muted ? 0 : clip.asset?.volume ?? 1;
  const fadeIn = clip.asset?.fadeIn ?? clip.asset?.fadeInSec ?? 0;
  const fadeOut = clip.asset?.fadeOut ?? clip.asset?.fadeOutSec ?? 0;
  const durFrames = Math.max(1, clip.duration * fps);

  let gain = base;
  if (fadeIn > 0) gain *= Math.max(0, Math.min(1, frame / (fadeIn * fps)));
  if (fadeOut > 0) gain *= Math.max(0, Math.min(1, (durFrames - frame) / (fadeOut * fps)));

  return <Audio src={url} volume={Math.max(0, Math.min(1, gain))} />;
};
