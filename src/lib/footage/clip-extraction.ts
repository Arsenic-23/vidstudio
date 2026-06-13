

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


export class UsageTracker {
  private map = new Map<string, AssetUsage>();

  private key(url: string): string {
    return url.split("?")[0].replace(/\/+$/, "").toLowerCase();
  }

  get(url: string): AssetUsage | undefined {
    return this.map.get(this.key(url));
  }

  usedWindows(url: string): Array<[number, number]> {
    return this.map.get(this.key(url))?.windows ?? [];
  }

  
  penalty(url: string, currentOrder: number): number {
    const u = this.map.get(this.key(url));
    if (!u) return 0;
    let p = 35 + u.count * 25; 
    const distance = currentOrder - u.lastUsedOrder;
    if (distance <= 2) p += 40; 
    else if (distance <= 5) p += 20;
    else if (distance <= 10) p += 8;
    return p;
  }

  record(url: string, order: number, clip: ExtractedClip): void {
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
  }

  
  get distinctCount(): number {
    return this.map.size;
  }
}
