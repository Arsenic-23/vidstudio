export interface BrandKit {
  id: string;
  name: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  captionStyle: "bold-box" | "minimal-shadow" | "karaoke-highlight" | "editorial-serif";
  watermarkPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "none";
  introDurationSec: number;
  outroDurationSec: number;
  updatedAt: string;
}

export const DEFAULT_BRAND_KITS: BrandKit[] = [
  {
    id: "kit-studio-indigo",
    name: "Studio Indigo",
    tagline: "Crisp dark-mode tech aesthetic with high-contrast captions",
    primaryColor: "#6366f1",
    secondaryColor: "#8b5cf6",
    accentColor: "#22d3ee",
    backgroundColor: "#09090b",
    textColor: "#fafafa",
    fontFamily: "Inter",
    captionStyle: "karaoke-highlight",
    watermarkPosition: "top-right",
    introDurationSec: 1.5,
    outroDurationSec: 2.0,
    updatedAt: "2026-01-15T10:00:00.000Z",
  },
  {
    id: "kit-editorial-cream",
    name: "Editorial Cream",
    tagline: "Warm magazine look for essays, documentaries, and thought leadership",
    primaryColor: "#d97706",
    secondaryColor: "#b45309",
    accentColor: "#10b981",
    backgroundColor: "#1c1917",
    textColor: "#fafaf9",
    fontFamily: "Playfair Display",
    captionStyle: "editorial-serif",
    watermarkPosition: "bottom-right",
    introDurationSec: 2.0,
    outroDurationSec: 2.5,
    updatedAt: "2026-01-18T12:30:00.000Z",
  },
  {
    id: "kit-kinetic-neon",
    name: "Kinetic Neon",
    tagline: "High-energy palette tuned for 9:16 Reels, Shorts, and TikTok",
    primaryColor: "#ec4899",
    secondaryColor: "#f43f5e",
    accentColor: "#a3e635",
    backgroundColor: "#020617",
    textColor: "#ffffff",
    fontFamily: "Space Grotesk",
    captionStyle: "bold-box",
    watermarkPosition: "top-left",
    introDurationSec: 0.8,
    outroDurationSec: 1.2,
    updatedAt: "2026-01-20T09:15:00.000Z",
  },
];

function hexToRgb(hex: string): [number, number, number] | null {
  const normalized = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  const num = parseInt(normalized, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes the WCAG 2.1 contrast ratio between two hex colors (1.0 to 21.0).
 */
export function computeContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const fg = hexToRgb(foregroundHex);
  const bg = hexToRgb(backgroundHex);
  if (!fg || !bg) return 1;

  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function classifyContrast(ratio: number): {
  level: "AAA" | "AA" | "AA Large" | "Fail";
  label: string;
} {
  if (ratio >= 7) return { level: "AAA", label: "WCAG AAA" };
  if (ratio >= 4.5) return { level: "AA", label: "WCAG AA" };
  if (ratio >= 3) return { level: "AA Large", label: "Large Text Only" };
  return { level: "Fail", label: "Low Contrast" };
}
