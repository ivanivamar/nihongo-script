/** A run of text, optionally with a kana reading above it. */
export type Segment = { base: string; ruby?: string };

/**
 * Parses furigana markup: お{疲|つか}れ{様|さま}です
 * Plain runs are split into single characters so long sentences can wrap anywhere.
 */
export function parseFurigana(marked: string): Segment[] {
  const out: Segment[] = [];
  const re = /\{([^|}]+)\|([^}]+)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const pushPlain = (s: string) => {
    for (const ch of Array.from(s)) out.push({ base: ch });
  };
  while ((m = re.exec(marked))) {
    if (m.index > last) pushPlain(marked.slice(last, m.index));
    out.push({ base: m[1], ruby: m[2] });
    last = m.index + m[0].length;
  }
  if (last < marked.length) pushPlain(marked.slice(last));
  return out;
}

export const hasRuby = (marked: string) => /\{[^|}]+\|[^}]+\}/.test(marked);

/** Reading of the whole string, in kana. */
export const readingOf = (marked: string) => marked.replace(/\{[^|}]+\|([^}]+)\}/g, '$1');

const isKanji = (c: string) => /[㐀-鿿々ヶ]/.test(c);
const kataToHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/**
 * Builds markup from a word and its kana reading by matching the okurigana:
 * 召し上がる + めしあがる → {召|め}し{上|あ}がる. Falls back to one reading over the whole word.
 */
export function toMarkup(word: string, reading: string): string {
  if (!word || !reading || !Array.from(word).some(isKanji)) return word;
  const parts: { kanji: boolean; text: string }[] = [];
  for (const ch of Array.from(word)) {
    const k = isKanji(ch);
    const last = parts[parts.length - 1];
    if (last && last.kanji === k) last.text += ch;
    else parts.push({ kanji: k, text: ch });
  }
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('^' + parts.map((p) => (p.kanji ? '(.+?)' : `(${esc(kataToHira(p.text))})`)).join('') + '$');
  const m = re.exec(kataToHira(reading));
  if (!m) return `{${word}|${reading}}`;
  return parts.map((p, i) => (p.kanji ? `{${p.text}|${m[i + 1]}}` : p.text)).join('');
}
