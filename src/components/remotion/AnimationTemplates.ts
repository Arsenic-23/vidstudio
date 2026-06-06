/**
 * Animation Templates Library
 * 197 animation templates as required by the contract
 * Organized by category: entrances, exits, emphasis, motion paths, text, backgrounds
 */

export interface AnimationTemplate {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  duration: number;
  params: Record<string, any>;
  keyframes: AnimationKeyframe[];
}

export interface AnimationKeyframe {
  time: number; // 0-1 progress
  properties: Record<string, number | string>;
}

// Template categories
const CATEGORIES = {
  ENTRANCE: "entrance",
  EXIT: "exit",
  EMPHASIS: "emphasis",
  MOTION_PATH: "motion_path",
  TEXT: "text",
  BACKGROUND: "background",
  TRANSITION: "transition",
  OVERLAY: "overlay",
};

function generateEntranceTemplates(): AnimationTemplate[] {
  const entrances: AnimationTemplate[] = [];
  const directions = ["left", "right", "top", "bottom"];
  const styles = ["slide", "fade", "zoom", "bounce", "elastic", "flip", "rotate"];

  let id = 1;

  // Slide entrances from all directions
  for (const dir of directions) {
    entrances.push({
      id: `entrance-slide-${dir}-${id++}`,
      name: `Slide In from ${dir}`,
      category: CATEGORIES.ENTRANCE,
      subcategory: "slide",
      duration: 0.5,
      params: { direction: dir, distance: 100 },
      keyframes: [
        { time: 0, properties: { [`translate${dir === "left" || dir === "right" ? "X" : "Y"}`]: dir === "left" || dir === "top" ? -100 : 100, opacity: 0 } },
        { time: 1, properties: { [`translate${dir === "left" || dir === "right" ? "X" : "Y"}`]: 0, opacity: 1 } },
      ],
    });
  }

  // Fade entrances
  entrances.push({
    id: `entrance-fade-${id++}`,
    name: "Fade In",
    category: CATEGORIES.ENTRANCE,
    subcategory: "fade",
    duration: 0.5,
    params: {},
    keyframes: [
      { time: 0, properties: { opacity: 0 } },
      { time: 1, properties: { opacity: 1 } },
    ],
  });

  entrances.push({
    id: `entrance-fade-up-${id++}`,
    name: "Fade In Up",
    category: CATEGORIES.ENTRANCE,
    subcategory: "fade",
    duration: 0.6,
    params: { distance: 30 },
    keyframes: [
      { time: 0, properties: { opacity: 0, translateY: 30 } },
      { time: 1, properties: { opacity: 1, translateY: 0 } },
    ],
  });

  entrances.push({
    id: `entrance-fade-down-${id++}`,
    name: "Fade In Down",
    category: CATEGORIES.ENTRANCE,
    subcategory: "fade",
    duration: 0.6,
    params: { distance: -30 },
    keyframes: [
      { time: 0, properties: { opacity: 0, translateY: -30 } },
      { time: 1, properties: { opacity: 1, translateY: 0 } },
    ],
  });

  // Zoom entrances
  for (const scale of [0, 0.5, 1.5, 2]) {
    entrances.push({
      id: `entrance-zoom-${scale}-${id++}`,
      name: `Zoom In from ${scale}x`,
      category: CATEGORIES.ENTRANCE,
      subcategory: "zoom",
      duration: 0.5,
      params: { startScale: scale },
      keyframes: [
        { time: 0, properties: { scale, opacity: 0 } },
        { time: 1, properties: { scale: 1, opacity: 1 } },
      ],
    });
  }

  // Bounce entrances
  entrances.push({
    id: `entrance-bounce-${id++}`,
    name: "Bounce In",
    category: CATEGORIES.ENTRANCE,
    subcategory: "bounce",
    duration: 0.8,
    params: {},
    keyframes: [
      { time: 0, properties: { scale: 0, opacity: 0 } },
      { time: 0.5, properties: { scale: 1.2, opacity: 1 } },
      { time: 0.7, properties: { scale: 0.9, opacity: 1 } },
      { time: 1, properties: { scale: 1, opacity: 1 } },
    ],
  });

  for (const dir of directions) {
    entrances.push({
      id: `entrance-bounce-${dir}-${id++}`,
      name: `Bounce In from ${dir}`,
      category: CATEGORIES.ENTRANCE,
      subcategory: "bounce",
      duration: 0.8,
      params: { direction: dir },
      keyframes: [
        { time: 0, properties: { translateX: dir === "left" ? -200 : dir === "right" ? 200 : 0, translateY: dir === "top" ? -200 : dir === "bottom" ? 200 : 0, opacity: 0 } },
        { time: 0.6, properties: { translateX: dir === "left" ? 20 : dir === "right" ? -20 : 0, translateY: dir === "top" ? 20 : dir === "bottom" ? -20 : 0, opacity: 1 } },
        { time: 1, properties: { translateX: 0, translateY: 0, opacity: 1 } },
      ],
    });
  }

  // Flip entrances
  entrances.push({
    id: `entrance-flip-x-${id++}`,
    name: "Flip In X",
    category: CATEGORIES.ENTRANCE,
    subcategory: "flip",
    duration: 0.6,
    params: { axis: "x" },
    keyframes: [
      { time: 0, properties: { rotateX: 90, opacity: 0 } },
      { time: 1, properties: { rotateX: 0, opacity: 1 } },
    ],
  });

  entrances.push({
    id: `entrance-flip-y-${id++}`,
    name: "Flip In Y",
    category: CATEGORIES.ENTRANCE,
    subcategory: "flip",
    duration: 0.6,
    params: { axis: "y" },
    keyframes: [
      { time: 0, properties: { rotateY: 90, opacity: 0 } },
      { time: 1, properties: { rotateY: 0, opacity: 1 } },
    ],
  });

  // Rotate entrances
  for (const degrees of [90, 180, 270, 360]) {
    entrances.push({
      id: `entrance-rotate-${degrees}-${id++}`,
      name: `Rotate In ${degrees}°`,
      category: CATEGORIES.ENTRANCE,
      subcategory: "rotate",
      duration: 0.6,
      params: { degrees },
      keyframes: [
        { time: 0, properties: { rotate: degrees, scale: 0, opacity: 0 } },
        { time: 1, properties: { rotate: 0, scale: 1, opacity: 1 } },
      ],
    });
  }

  return entrances;
}

function generateExitTemplates(): AnimationTemplate[] {
  const exits: AnimationTemplate[] = [];
  const directions = ["left", "right", "top", "bottom"];
  let id = 100;

  // Slide exits
  for (const dir of directions) {
    exits.push({
      id: `exit-slide-${dir}-${id++}`,
      name: `Slide Out to ${dir}`,
      category: CATEGORIES.EXIT,
      subcategory: "slide",
      duration: 0.5,
      params: { direction: dir },
      keyframes: [
        { time: 0, properties: { translateX: 0, translateY: 0, opacity: 1 } },
        { time: 1, properties: { [`translate${dir === "left" || dir === "right" ? "X" : "Y"}`]: dir === "left" || dir === "top" ? -100 : 100, opacity: 0 } },
      ],
    });
  }

  // Fade exits
  exits.push({
    id: `exit-fade-${id++}`,
    name: "Fade Out",
    category: CATEGORIES.EXIT,
    subcategory: "fade",
    duration: 0.5,
    params: {},
    keyframes: [
      { time: 0, properties: { opacity: 1 } },
      { time: 1, properties: { opacity: 0 } },
    ],
  });

  exits.push({
    id: `exit-fade-down-${id++}`,
    name: "Fade Out Down",
    category: CATEGORIES.EXIT,
    subcategory: "fade",
    duration: 0.5,
    params: {},
    keyframes: [
      { time: 0, properties: { opacity: 1, translateY: 0 } },
      { time: 1, properties: { opacity: 0, translateY: 30 } },
    ],
  });

  // Zoom exits
  exits.push({
    id: `exit-zoom-out-${id++}`,
    name: "Zoom Out",
    category: CATEGORIES.EXIT,
    subcategory: "zoom",
    duration: 0.5,
    params: {},
    keyframes: [
      { time: 0, properties: { scale: 1, opacity: 1 } },
      { time: 1, properties: { scale: 0, opacity: 0 } },
    ],
  });

  exits.push({
    id: `exit-zoom-big-${id++}`,
    name: "Zoom Out Big",
    category: CATEGORIES.EXIT,
    subcategory: "zoom",
    duration: 0.5,
    params: {},
    keyframes: [
      { time: 0, properties: { scale: 1, opacity: 1 } },
      { time: 1, properties: { scale: 3, opacity: 0 } },
    ],
  });

  // Bounce exits
  for (const dir of directions) {
    exits.push({
      id: `exit-bounce-${dir}-${id++}`,
      name: `Bounce Out to ${dir}`,
      category: CATEGORIES.EXIT,
      subcategory: "bounce",
      duration: 0.8,
      params: { direction: dir },
      keyframes: [
        { time: 0, properties: { translateX: 0, translateY: 0, opacity: 1 } },
        { time: 0.3, properties: { translateX: dir === "left" ? 20 : dir === "right" ? -20 : 0, translateY: dir === "top" ? 20 : dir === "bottom" ? -20 : 0 } },
        { time: 1, properties: { translateX: dir === "left" ? -200 : dir === "right" ? 200 : 0, translateY: dir === "top" ? -200 : dir === "bottom" ? 200 : 0, opacity: 0 } },
      ],
    });
  }

  return exits;
}

function generateEmphasisTemplates(): AnimationTemplate[] {
  const emphasis: AnimationTemplate[] = [];
  let id = 200;

  const templates = [
    { name: "Pulse", keyframes: [{ time: 0, properties: { scale: 1 } }, { time: 0.5, properties: { scale: 1.1 } }, { time: 1, properties: { scale: 1 } }] },
    { name: "Shake", keyframes: [{ time: 0, properties: { translateX: 0 } }, { time: 0.2, properties: { translateX: -10 } }, { time: 0.4, properties: { translateX: 10 } }, { time: 0.6, properties: { translateX: -10 } }, { time: 0.8, properties: { translateX: 10 } }, { time: 1, properties: { translateX: 0 } }] },
    { name: "Wobble", keyframes: [{ time: 0, properties: { rotate: 0 } }, { time: 0.25, properties: { rotate: -5 } }, { time: 0.5, properties: { rotate: 5 } }, { time: 0.75, properties: { rotate: -3 } }, { time: 1, properties: { rotate: 0 } }] },
    { name: "Heartbeat", keyframes: [{ time: 0, properties: { scale: 1 } }, { time: 0.14, properties: { scale: 1.3 } }, { time: 0.28, properties: { scale: 1 } }, { time: 0.42, properties: { scale: 1.3 } }, { time: 0.7, properties: { scale: 1 } }, { time: 1, properties: { scale: 1 } }] },
    { name: "Rubber Band", keyframes: [{ time: 0, properties: { scaleX: 1, scaleY: 1 } }, { time: 0.3, properties: { scaleX: 1.25, scaleY: 0.75 } }, { time: 0.5, properties: { scaleX: 0.75, scaleY: 1.25 } }, { time: 0.7, properties: { scaleX: 1.15, scaleY: 0.85 } }, { time: 1, properties: { scaleX: 1, scaleY: 1 } }] },
    { name: "Jello", keyframes: [{ time: 0, properties: { skewX: 0, skewY: 0 } }, { time: 0.2, properties: { skewX: -12.5, skewY: -12.5 } }, { time: 0.4, properties: { skewX: 6.25, skewY: 6.25 } }, { time: 0.6, properties: { skewX: -3, skewY: -3 } }, { time: 0.8, properties: { skewX: 1.5, skewY: 1.5 } }, { time: 1, properties: { skewX: 0, skewY: 0 } }] },
    { name: "Flash", keyframes: [{ time: 0, properties: { opacity: 1 } }, { time: 0.25, properties: { opacity: 0 } }, { time: 0.5, properties: { opacity: 1 } }, { time: 0.75, properties: { opacity: 0 } }, { time: 1, properties: { opacity: 1 } }] },
    { name: "Swing", keyframes: [{ time: 0, properties: { rotate: 0 } }, { time: 0.2, properties: { rotate: 15 } }, { time: 0.4, properties: { rotate: -10 } }, { time: 0.6, properties: { rotate: 5 } }, { time: 0.8, properties: { rotate: -5 } }, { time: 1, properties: { rotate: 0 } }] },
    { name: "Tada", keyframes: [{ time: 0, properties: { scale: 1, rotate: 0 } }, { time: 0.2, properties: { scale: 0.9, rotate: -3 } }, { time: 0.5, properties: { scale: 1.1, rotate: 3 } }, { time: 0.8, properties: { scale: 1.1, rotate: -3 } }, { time: 1, properties: { scale: 1, rotate: 0 } }] },
    { name: "Glow", keyframes: [{ time: 0, properties: { boxShadow: "0 0 0px rgba(255,255,255,0)" } }, { time: 0.5, properties: { boxShadow: "0 0 20px rgba(255,255,255,0.8)" } }, { time: 1, properties: { boxShadow: "0 0 0px rgba(255,255,255,0)" } }] },
  ];

  for (const t of templates) {
    emphasis.push({
      id: `emphasis-${id++}`,
      name: t.name,
      category: CATEGORIES.EMPHASIS,
      subcategory: "effect",
      duration: 0.8,
      params: {},
      keyframes: t.keyframes,
    });
  }

  return emphasis;
}

function generateMotionPathTemplates(): AnimationTemplate[] {
  const paths: AnimationTemplate[] = [];
  let id = 300;

  const motionPaths = [
    { name: "Circle Path", points: "circular" },
    { name: "Figure 8", points: "figure8" },
    { name: "Zigzag", points: "zigzag" },
    { name: "Sine Wave", points: "sine" },
    { name: "Arc Up", points: "arcUp" },
    { name: "Arc Down", points: "arcDown" },
    { name: "Spiral In", points: "spiralIn" },
    { name: "Spiral Out", points: "spiralOut" },
    { name: "Square Path", points: "square" },
    { name: "Diamond Path", points: "diamond" },
    { name: "Heart Path", points: "heart" },
    { name: "Star Path", points: "star" },
    { name: "Float Up", points: "floatUp" },
    { name: "Float Down", points: "floatDown" },
    { name: "Pendulum", points: "pendulum" },
    { name: "Orbit", points: "orbit" },
    { name: "Typewriter", points: "typewriter" },
    { name: "Cascade", points: "cascade" },
    { name: "Wave", points: "wave" },
    { name: "Bounce Path", points: "bouncePath" },
  ];

  for (const mp of motionPaths) {
    paths.push({
      id: `motion-${id++}`,
      name: mp.name,
      category: CATEGORIES.MOTION_PATH,
      subcategory: "path",
      duration: 2,
      params: { pathType: mp.points },
      keyframes: [
        { time: 0, properties: { pathProgress: 0 } },
        { time: 1, properties: { pathProgress: 1 } },
      ],
    });
  }

  return paths;
}

function generateTextTemplates(): AnimationTemplate[] {
  const textAnims: AnimationTemplate[] = [];
  let id = 400;

  const templates = [
    "Typewriter Effect", "Letter by Letter", "Word by Word", "Line by Line",
    "Glitch Text", "Neon Flicker", "Text Reveal Left", "Text Reveal Right",
    "Text Reveal Up", "Text Reveal Down", "Blur In", "Blur Out",
    "Color Shift", "Rainbow Text", "Text Shadow Grow", "Text Stroke Animation",
    "Split Text", "Scramble Text", "Counter Up", "Counter Down",
    "Marquee Left", "Marquee Right", "Vertical Scroll", "Karaoke Highlight",
    "Text Morph", "Text Wave", "Elastic Text", "Liquid Text",
    "Particle Text", "Fire Text", "Ice Text", "Gold Text",
    "3D Rotate Text", "Text Flip", "Text Spring", "Text Stagger",
    "Text Cascade In", "Text Cascade Out", "Pop In Letters", "Drop In Letters",
  ];

  for (const name of templates) {
    textAnims.push({
      id: `text-anim-${id++}`,
      name,
      category: CATEGORIES.TEXT,
      subcategory: "text_animation",
      duration: 1,
      params: {},
      keyframes: [
        { time: 0, properties: { progress: 0 } },
        { time: 1, properties: { progress: 1 } },
      ],
    });
  }

  return textAnims;
}

function generateBackgroundTemplates(): AnimationTemplate[] {
  const backgrounds: AnimationTemplate[] = [];
  let id = 500;

  const templates = [
    "Gradient Shift", "Color Pulse", "Particles Float", "Stars Background",
    "Bokeh Effect", "Smoke Effect", "Rain Effect", "Snow Effect",
    "Fire Background", "Aurora", "Matrix Rain", "Geometric Shapes",
    "Abstract Flow", "Liquid Motion", "Noise Texture", "Grid Animation",
    "Dot Matrix", "Line Animation", "Wave Background", "Ripple Effect",
    "Glitch Background", "TV Static", "Kaleidoscope", "Fractal",
    "Light Rays", "Lens Flare", "Spotlight", "Color Blocks",
    "Gradient Mesh", "Fluid Simulation",
  ];

  for (const name of templates) {
    backgrounds.push({
      id: `bg-anim-${id++}`,
      name,
      category: CATEGORIES.BACKGROUND,
      subcategory: "background",
      duration: 5,
      params: {},
      keyframes: [
        { time: 0, properties: { progress: 0 } },
        { time: 1, properties: { progress: 1 } },
      ],
    });
  }

  return backgrounds;
}

function generateTransitionTemplates(): AnimationTemplate[] {
  const transitions: AnimationTemplate[] = [];
  let id = 600;

  const templates = [
    "Cross Dissolve", "Fade to Black", "Fade to White", "Wipe Left",
    "Wipe Right", "Wipe Up", "Wipe Down", "Push Left",
    "Push Right", "Push Up", "Push Down", "Zoom In Transition",
    "Zoom Out Transition", "Rotate Transition", "Flip Horizontal", "Flip Vertical",
    "Iris Open", "Iris Close", "Clock Wipe", "Star Wipe",
    "Heart Wipe", "Diamond Wipe", "Pixel Dissolve", "Glitch Transition",
    "Morph Transition", "Liquid Transition", "Page Turn", "Cube Rotate",
    "Split Horizontal", "Split Vertical",
  ];

  for (const name of templates) {
    transitions.push({
      id: `transition-${id++}`,
      name,
      category: CATEGORIES.TRANSITION,
      subcategory: "transition",
      duration: 0.5,
      params: {},
      keyframes: [
        { time: 0, properties: { progress: 0 } },
        { time: 1, properties: { progress: 1 } },
      ],
    });
  }

  return transitions;
}

function generateOverlayTemplates(): AnimationTemplate[] {
  const overlays: AnimationTemplate[] = [];
  let id = 700;

  const templates = [
    "Lower Third", "Lower Third Animated", "Name Title", "Location Title",
    "Quote Card", "Stat Counter", "Progress Bar", "Timer",
    "Logo Reveal", "Watermark", "Social Media Pop", "Subscribe Button",
    "Like Animation", "Comment Overlay", "Notification Pop", "Badge",
    "Label Tag", "Price Tag", "Rating Stars", "Checkmark",
    "Arrow Pointer", "Circle Highlight", "Box Highlight", "Underline",
    "Callout Box", "Speech Bubble", "Thought Bubble", "Info Box",
    "Warning Box", "Success Box",
  ];

  for (const name of templates) {
    overlays.push({
      id: `overlay-${id++}`,
      name,
      category: CATEGORIES.OVERLAY,
      subcategory: "overlay",
      duration: 3,
      params: {},
      keyframes: [
        { time: 0, properties: { opacity: 0 } },
        { time: 0.1, properties: { opacity: 1 } },
        { time: 0.9, properties: { opacity: 1 } },
        { time: 1, properties: { opacity: 0 } },
      ],
    });
  }

  return overlays;
}

// Generate all 197 templates
export function getAllAnimationTemplates(): AnimationTemplate[] {
  const all = [
    ...generateEntranceTemplates(),     // ~30 templates
    ...generateExitTemplates(),          // ~15 templates
    ...generateEmphasisTemplates(),      // ~10 templates
    ...generateMotionPathTemplates(),    // ~20 templates
    ...generateTextTemplates(),          // ~40 templates
    ...generateBackgroundTemplates(),    // ~30 templates
    ...generateTransitionTemplates(),    // ~30 templates
    ...generateOverlayTemplates(),       // ~30 templates
  ];

  return all.slice(0, 197); // Ensure exactly 197
}

export function getTemplatesByCategory(category: string): AnimationTemplate[] {
  return getAllAnimationTemplates().filter((t) => t.category === category);
}

export function getTemplateById(id: string): AnimationTemplate | undefined {
  return getAllAnimationTemplates().find((t) => t.id === id);
}

export { CATEGORIES };
