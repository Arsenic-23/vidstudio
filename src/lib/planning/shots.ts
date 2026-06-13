

import type { WordTiming } from "@/lib/narration/types";

export type ShotIntent = "broll" | "map" | "stat" | "document" | "photo";

export interface Shot {
  id: string;
  sceneId: string;
  sceneNumber: number;
  order: number; 
  start: number; 
  end: number;
  duration: number;
  text: string; 
  visualIntent: string;
  entities: string[];
  locations: string[];
  searchQueries: string[];
  assetType: "VIDEO" | "IMAGE";
  intent: ShotIntent;
  priority: number;
}

export interface SceneForShots {
  id: string;
  sceneNumber: number;
  text: string;
  startWord: number;
  endWord: number;
  visualType: string;
  entities: string[];
  locations: string[];
  mood: string | null;
  searchQueries: string[];
}

const MIN_SHOT = 1.5;
const MAX_SHOT = 5;
const FALLBACK_SHOT = 3;

const STOP = new Set([
  "the","a","an","and","or","but","of","to","in","on","at","for","with","from","by","as","is","are","was","were",
  "be","been","being","this","that","these","those","it","its","he","she","they","them","his","her","their","we",
  "you","your","our","i","me","my","not","no","so","if","then","than","too","very","just","about","into","over",
  "after","before","more","most","some","all","any","can","will","would","could","should","may","might","one","two",
  "had","has","have","do","does","did","up","out","who","what","when","where","why","how","which","there","here",
  "also","because","while","during","through","between","against","upon","such","each","other","many","much","still",
]);

function keywords(text: string, limit = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)) {
    if (raw.length < 4 || STOP.has(raw) || seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw);
    if (out.length >= limit) break;
  }
  return out;
}


function targetShotLength(scene: SceneForShots): number {
  const words = scene.text.split(/\s+/).filter(Boolean).length || 1;
  const numbers = (scene.text.match(/\d[\d,.%$]*/g) || []).length;
  const density = (scene.entities.length + scene.locations.length + numbers * 2) / words;
  
  if (density > 0.22) return 2.2;
  if (density > 0.12) return 2.8;
  return 3.4;
}


function buildShotQueries(
  shotText: string,
  scene: SceneForShots,
  intent: ShotIntent
): { intentPhrase: string; queries: string[] } {
  const kws = keywords(shotText, 4);
  const entity = scene.entities[0] || "";
  const location = scene.locations[0] || "";
  const topicKw = keywords(scene.text, 2).join(" ");
  const core = kws.join(" ") || topicKw || scene.searchQueries[0] || "abstract background";

  const queries: string[] = [];
  const push = (q: string) => {
    const v = q.trim().replace(/\s+/g, " ");
    if (v.length > 2) queries.push(v);
  };

  if (intent === "map") {
    push(`${location || core} map animation aerial`);
    push(`${location || core} satellite view`);
    push(`world map ${topicKw}`);
  } else if (intent === "stat") {
    push(`${core} statistics chart graph`);
    push(`stock market graph data visualization`);
    push(`infographic numbers ${entity}`);
  } else if (intent === "document") {
    push(`${core} document paper close up`);
    push(`newspaper headline ${entity}`);
    push(`old document archive`);
  } else if (intent === "photo") {
    push(`${entity || core} portrait`);
    push(`${core} ${location}`);
    push(`${core} photography`);
  } else {
    
    push(core);
    if (entity) push(`${entity} ${kws.slice(0, 2).join(" ")}`);
    push(`${core} cinematic b-roll`);
    if (location) push(`${location} ${kws[0] || ""}`);
    push(`${topicKw} ${kws[0] || ""}`);
  }
  
  push(core);

  const intentPhrase = core;
  return { intentPhrase, queries: [...new Set(queries)].slice(0, 6) };
}


function assignIntents(shotTexts: string[], scene: SceneForShots): ShotIntent[] {
  const n = shotTexts.length;
  const intents: ShotIntent[] = new Array(n).fill("broll");
  if (n <= 1) return intents;

  
  const supportCount = Math.max(1, Math.round(n * 0.22));
  
  const step = n / supportCount;
  for (let k = 0; k < supportCount; k++) {
    const idx = Math.min(n - 1, Math.round(k * step + step / 2));
    const text = shotTexts[idx];
    if (/\d[\d,.%$]*|percent|million|billion|thousand/i.test(text)) intents[idx] = "stat";
    else if (scene.locations.length > 0 && /located|country|city|region|world|map|north|south|east|west/i.test(text + " " + scene.text)) intents[idx] = "map";
    else if (/said|quote|according|statement|report|letter|document|wrote/i.test(text)) intents[idx] = "document";
    else intents[idx] = "photo";
  }
  return intents;
}


export function planSceneShots(
  scene: SceneForShots,
  wordTimings: WordTiming[],
  startOrder: number
): Shot[] {
  const startIdx = scene.startWord - 1;
  const endIdx = Math.min(scene.endWord - 1, wordTimings.length - 1);
  const sceneWords = wordTimings.slice(Math.max(0, startIdx), endIdx + 1);

  const target = targetShotLength(scene);

  
  type Bucket = { words: WordTiming[]; start: number; end: number };
  const buckets: Bucket[] = [];

  if (sceneWords.length > 0) {
    let cur: WordTiming[] = [];
    let curStart = sceneWords[0].start;
    for (const w of sceneWords) {
      if (cur.length === 0) curStart = w.start;
      cur.push(w);
      const dur = w.end - curStart;
      if (dur >= target) {
        buckets.push({ words: cur, start: curStart, end: w.end });
        cur = [];
      }
    }
    if (cur.length > 0) {
      buckets.push({ words: cur, start: curStart, end: cur[cur.length - 1].end });
    }
    
    if (buckets.length >= 2) {
      const last = buckets[buckets.length - 1];
      if (last.end - last.start < MIN_SHOT) {
        const prev = buckets[buckets.length - 2];
        prev.words.push(...last.words);
        prev.end = last.end;
        buckets.pop();
      }
    }
  } else {
    
    
    return [];
  }

  const shotTexts = buckets.map((b) => b.words.map((w) => w.word).join(" "));
  const intents = assignIntents(shotTexts, scene);

  return buckets.map((b, i) => {
    const intent = intents[i];
    const text = shotTexts[i];
    const { intentPhrase, queries } = buildShotQueries(text, scene, intent);
    const duration = Math.max(MIN_SHOT, Math.min(MAX_SHOT, b.end - b.start));
    return {
      id: `shot-${scene.sceneNumber}-${i}`,
      sceneId: scene.id,
      sceneNumber: scene.sceneNumber,
      order: startOrder + i,
      start: b.start,
      end: b.end,
      duration,
      text,
      visualIntent: intentPhrase,
      entities: scene.entities,
      locations: scene.locations,
      searchQueries: queries,
      assetType: intent === "broll" ? "VIDEO" : "IMAGE",
      intent,
      priority: scene.entities.length > 0 ? 2 : 1,
    };
  });
}


export function planAllShots(scenes: SceneForShots[], wordTimings: WordTiming[]): Shot[] {
  const shots: Shot[] = [];
  let order = 0;
  for (const scene of scenes) {
    const sceneShots = planSceneShots(scene, wordTimings, order);
    
    if (sceneShots.length === 0) {
      shots.push({
        id: `shot-${scene.sceneNumber}-0`,
        sceneId: scene.id,
        sceneNumber: scene.sceneNumber,
        order,
        start: 0,
        end: FALLBACK_SHOT,
        duration: FALLBACK_SHOT,
        text: scene.text,
        visualIntent: keywords(scene.text, 4).join(" "),
        entities: scene.entities,
        locations: scene.locations,
        searchQueries: scene.searchQueries.length ? scene.searchQueries : [keywords(scene.text, 4).join(" ")],
        assetType: "VIDEO",
        intent: "broll",
        priority: 1,
      });
      order += 1;
      continue;
    }
    shots.push(...sceneShots);
    order += sceneShots.length;
  }
  return shots;
}
