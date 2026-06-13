

export interface WordToken {
  
  index: number;
  
  text: string;
  
  normalized: string;
  
  charStart: number;
  charEnd: number;
}

const WORD_REGEX = /\S+/g;

function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}']/gu, "")
    .trim();
}


export function tokenizeScript(script: string): WordToken[] {
  const tokens: WordToken[] = [];
  let match: RegExpExecArray | null;
  let index = 0;
  WORD_REGEX.lastIndex = 0;
  while ((match = WORD_REGEX.exec(script)) !== null) {
    const text = match[0];
    tokens.push({
      index,
      text,
      normalized: normalizeWord(text),
      charStart: match.index,
      charEnd: match.index + text.length,
    });
    index++;
  }
  return tokens;
}


export function countWords(script: string): number {
  return tokenizeScript(script).length;
}


export function sliceByWordRange(
  tokens: WordToken[],
  startWord: number,
  endWord: number
): string {
  const start = Math.max(0, startWord - 1);
  const end = Math.min(tokens.length - 1, endWord - 1);
  if (start > end) return "";
  return tokens
    .slice(start, end + 1)
    .map((t) => t.text)
    .join(" ");
}
