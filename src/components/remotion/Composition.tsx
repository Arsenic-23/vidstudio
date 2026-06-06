import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig, Img, Video, Audio } from "remotion";

// Types
export interface TimelineClip {
  id: string;
  type: "footage" | "text" | "caption" | "transition" | "animation" | "audio" | "music";
  layer: number;
  start: number;
  end: number;
  duration: number;
  asset?: { url: string; type: string; source: string; muted?: boolean };
  text?: { content: string; style: string; position: { x: number; y: number }; fontSize: number };
  transition?: { type: string; duration: number };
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

// Main Video Composition
export const VideoComposition: React.FC<CompositionProps> = ({ timeline, background }) => {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* Background Layer */}
      <BackgroundLayer background={background} />

      {/* Layer 0: Footage */}
      {timeline.layers.footage.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <FootageClip clip={clip} />
        </Sequence>
      ))}

      {/* Layer 1: Text */}
      {timeline.layers.text.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <TextClip clip={clip} />
        </Sequence>
      ))}

      {/* Layer 2: Captions */}
      {timeline.layers.captions.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <CaptionClip clip={clip} />
        </Sequence>
      ))}

      {/* Layer 3: Transitions */}
      {timeline.layers.transitions.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <TransitionClip clip={clip} />
        </Sequence>
      ))}

      {/* Layer 4: Animations */}
      {timeline.layers.animations.map((clip) => (
        <Sequence
          key={clip.id}
          from={Math.round(clip.start * fps)}
          durationInFrames={Math.round(clip.duration * fps)}
        >
          <AnimationClip clip={clip} />
        </Sequence>
      ))}

      {/* Layer 5: Audio */}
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

// Background Layer Component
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

// Layer 0: Footage Clip
const FootageClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.asset) {
    return (
      <AbsoluteFill style={{ backgroundColor: "#1a1a2e", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "#666", fontSize: 24 }}>No Asset</div>
      </AbsoluteFill>
    );
  }

  if (clip.asset.type === "VIDEO") {
    return (
      <AbsoluteFill>
        <Video
          src={clip.asset.url}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          muted={clip.asset.muted}
        />
      </AbsoluteFill>
    );
  }

  if (clip.asset.type === "IMAGE") {
    // Ken Burns effect
    const progress = frame / (clip.duration * fps);
    const scale = 1 + progress * 0.1;

    return (
      <AbsoluteFill style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Img
          src={clip.asset.url}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${scale})`,
          }}
        />
      </AbsoluteFill>
    );
  }

  return <AbsoluteFill style={{ backgroundColor: "#1a1a2e" }} />;
};

// Layer 1: Text Clip
const TextClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.text) return null;

  const fadeIn = Math.min(frame / (fps * 0.5), 1);
  const fadeOut = Math.min((clip.duration * fps - frame) / (fps * 0.5), 1);
  const opacity = Math.min(fadeIn, fadeOut);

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

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity,
      }}
    >
      <div style={styles[clip.text.style] || styles.title}>
        {clip.text.content}
      </div>
    </AbsoluteFill>
  );
};

// Layer 2: Caption Clip (synchronized word-by-word)
const CaptionClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.caption) return null;

  const currentTime = clip.start + frame / fps;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        padding: "60px 40px",
      }}
    >
      <div
        style={{
          background: "rgba(0,0,0,0.7)",
          borderRadius: "8px",
          padding: "12px 20px",
          maxWidth: "80%",
          display: "flex",
          flexWrap: "wrap",
          gap: "6px",
          justifyContent: "center",
        }}
      >
        {clip.caption.words.map((wordData, i) => {
          const isActive = currentTime >= wordData.start && currentTime <= wordData.end;
          const isPast = currentTime > wordData.end;

          return (
            <span
              key={i}
              style={{
                fontSize: 28,
                fontWeight: isActive ? 700 : 500,
                color: isActive ? "#ffd700" : isPast ? "#ccc" : "#fff",
                transition: "all 0.1s",
                transform: isActive ? "scale(1.1)" : "scale(1)",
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

// Layer 3: Transition Clip
const TransitionClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.transition) return null;

  const progress = frame / (clip.duration * fps);

  if (clip.transition.type === "fade") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: 1 - Math.abs(progress - 0.5) * 2 }} />
    );
  }

  if (clip.transition.type === "dissolve") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: progress < 0.5 ? progress : 1 - progress }} />
    );
  }

  if (clip.transition.type === "slide") {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#000",
          transform: `translateX(${(1 - progress) * 100}%)`,
        }}
      />
    );
  }

  return null;
};

// Layer 4: Animation Clip
const AnimationClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!clip.animation) return null;

  const progress = frame / (clip.duration * fps);
  const { templateId, params } = clip.animation;

  // Ken Burns Zoom
  if (templateId === "ken-burns-zoom") {
    const startScale = params.startScale || 1;
    const endScale = params.endScale || 1.2;
    const scale = startScale + (endScale - startScale) * progress;

    return (
      <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: "center" }} />
    );
  }

  // Fade in/out
  if (templateId === "fade-in") {
    return <AbsoluteFill style={{ opacity: Math.min(progress * 2, 1) }} />;
  }

  // Slide animations
  if (templateId === "slide-up") {
    const y = (1 - Math.min(progress * 2, 1)) * 100;
    return <AbsoluteFill style={{ transform: `translateY(${y}%)` }} />;
  }

  return null;
};

// Layer 5: Audio Clip
const AudioClip: React.FC<{ clip: TimelineClip }> = ({ clip }) => {
  if (!clip.asset?.url || clip.asset.url === "narration.mp3") return null;

  return <Audio src={clip.asset.url} />;
};
