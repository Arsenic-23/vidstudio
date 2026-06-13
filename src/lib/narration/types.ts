

export interface WordTiming {
  
  index?: number;
  word: string;
  start: number;
  end: number;
}

export interface NarrationResult {
  audioUrl: string;
  duration: number;
  wordTimings: WordTiming[];
  
  provider: "ELEVENLABS" | "ABHIBOTS" | "DEEPGRAM" | "SYNTHETIC";
}
