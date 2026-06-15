

export interface ExtractedClip {
  
  trimIn: number;
  
  trimOut: number;
}


function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}


export function extractClip(
  sourceDuration: number | undefined,
  shotDuration: number,
  variation: number,
  usedWindows: Array<[number, number]> = []
): ExtractedClip {
  const need = Math.max(1.2, shotDuration);

  
  if (!sourceDuration || sourceDuration <= need + 0.5) {
    return { trimIn: 0, trimOut: need };
  }

  
  const margin = Math.min(2, sourceDuration * 0.08);
  const usableStart = margin;
  const usableEnd = sourceDuration - margin - need;
  const span = Math.max(0, usableEnd - usableStart);

  
  
  let best = usableStart + seeded(variation + 1) * span;
  for (let attempt = 0; attempt < 6; attempt++) {
    const cand = usableStart + seeded(variation * 7 + attempt * 13 + 1) * span;
    const overlaps = usedWindows.some(([s, e]) => cand < e + 0.5 && cand + need > s - 0.5);
    if (!overlaps) {
      best = cand;
      break;
    }
  }

  const trimIn = Math.max(0, Math.min(best, sourceDuration - need));
  return { trimIn: round(trimIn), trimOut: round(trimIn + need) };
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

interface AssetUsage {
  count: number;
  screenTime: number;
  lastUsedOrder: number;
  windows: Array<[number, number]>;
}

/** Optional context recorded alongside an asset so we can penalize repetition
 *  along multiple axes — not just the asset URL, but the entity it depicts, the
 *  visual type, and the source it came from. */
export interface UsageContext {
  source?: string;
  visualType?: string;   // the shot's VisualIntent
  entities?: string[];
}

/**
 * Tracks asset reuse to keep the edit feeling like constant progression.
 * Penalties are applied along four axes: the exact asset, its source, its visual
 * type, and the entities it depicts. A viewer should rarely see the same clip,
 * and shouldn't see five identical-looking shots in a row even from different
 * clips.
 */
export class UsageTracker {
  private map = new Map<string, AssetUsage>();
  private sourceUse = new Map<string, number>();
  private typeRecent: string[] = [];      // recent visual types, newest last
  private entityRecent = new Map<string, number>(); // entity → last order used

  private key(url: string): string {
    return url.split("?")[0].replace(/\/+$/, "").toLowerCase();
  }

  get(url: string): AssetUsage | undefined {
    return this.map.get(this.key(url));
  }

  usedWindows(url: string): Array<[number, number]> {
    return this.map.get(this.key(url))?.windows ?? [];
  }

  /**
   * Repetition penalty for choosing `url` (with optional context) at `order`.
   * Higher = more strongly discouraged.
   */
  penalty(url: string, currentOrder: number, ctx: UsageContext = {}): number {
    let p = 0;

    // Axis 1: exact asset reuse — PROHIBITIVE. No image/video should ever repeat.
    const u = this.map.get(this.key(url));
    if (u) {
      p += 80 + u.count * 50;
      const distance = currentOrder - u.lastUsedOrder;
      if (distance <= 2) p += 60;
      else if (distance <= 5) p += 35;
      else if (distance <= 10) p += 15;
    }

    // Axis 2: source over-use — avoid every shot coming from one provider.
    if (ctx.source) {
      const sUse = this.sourceUse.get(ctx.source) || 0;
      if (sUse > 0) p += Math.min(18, sUse * 2);
    }

    // Axis 3: visual-type streak — avoid many identical-type shots back to back.
    if (ctx.visualType) {
      let streak = 0;
      for (let i = this.typeRecent.length - 1; i >= 0 && this.typeRecent[i] === ctx.visualType; i--) streak++;
      if (streak >= 2) p += (streak - 1) * 12;
    }

    // Axis 4: entity repetition — same subject too recently.
    if (ctx.entities?.length) {
      for (const e of ctx.entities) {
        const last = this.entityRecent.get(e.toLowerCase());
        if (last != null) {
          const d = currentOrder - last;
          if (d <= 1) p += 16;
          else if (d <= 3) p += 8;
        }
      }
    }

    return p;
  }

  record(url: string, order: number, clip: ExtractedClip, ctx: UsageContext = {}): void {
    const k = this.key(url);
    const u = this.map.get(k);
    const win: [number, number] = [clip.trimIn, clip.trimOut];
    if (u) {
      u.count += 1;
      u.screenTime += clip.trimOut - clip.trimIn;
      u.lastUsedOrder = order;
      u.windows.push(win);
    } else {
      this.map.set(k, { count: 1, screenTime: clip.trimOut - clip.trimIn, lastUsedOrder: order, windows: [win] });
    }

    if (ctx.source) this.sourceUse.set(ctx.source, (this.sourceUse.get(ctx.source) || 0) + 1);
    if (ctx.visualType) {
      this.typeRecent.push(ctx.visualType);
      if (this.typeRecent.length > 8) this.typeRecent.shift();
    }
    if (ctx.entities?.length) {
      for (const e of ctx.entities) this.entityRecent.set(e.toLowerCase(), order);
    }
  }

  /** Number of distinct assets used so far. */
  get distinctCount(): number {
    return this.map.size;
  }

  /** Recompute usage from a final shot list — used after validation swaps. */
  reset(): void {
    this.map.clear();
    this.sourceUse.clear();
    this.typeRecent = [];
    this.entityRecent.clear();
  }
}
