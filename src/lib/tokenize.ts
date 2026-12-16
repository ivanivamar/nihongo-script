import { findLemma, findWord, hasHeadword, plain } from '@/data/dictionary';
import { matchCounter } from './counters';

export type Token = {
  text: string;
  known: boolean;
  /** Dictionary form when `text` is conjugated (働いた → 働く). */
  lemma?: string;
  /** Reading of `text` itself, in hiragana (はたらいた, さんねんかん). */
  reading?: string;
  /** A number with a counter (三年間): read, but not a word to save. */
  counter?: boolean;
};

/** The ways a token can be stored or saved: as written, dictionary form, and noun of a する verb (発表された, 発表する, 発表). */
export function formsOf(t: Pick<Token, 'text' | 'lemma'>): string[] {
  const out = [t.text];
  if (t.lemma) out.push(t.lemma, t.lemma.replace(/する$/, ''));
  return out;
}

/** True when `words` holds this token in any of its forms. */
export const tokenIn = (t: Pick<Token, 'text' | 'lemma'>, words: readonly string[] | undefined) => !!words?.length && formsOf(t).some((f) => words.includes(f));

const isKanji = (c: string) => /[㐀-鿿々]/.test(c);
const isKana = (c: string) => /[ぁ-ゖァ-ヺー]/.test(c);
/** Longest stretch tried at each position: long enough for 確認していませんでした. */
const MAX = 12;

/**
 * Splits a Japanese line into words so they can be pressed and held, looked up and
 * given furigana. At each kanji it takes the longest of: a dictionary word or one of
 * your own entries; a conjugated form of a verb or い-adjective (働いた, 確認して,
 * 高くなかった); a number with a counter (三年間, 十個). Runs of unknown kanji stay
 * together so they can still be looked up as one word.
 */
export function tokenize(line: string, extraWords: string[] = []): Token[] {
  const extra = new Set(extraWords.map((w) => plain(w).replace(/^〜/, '')));
  const known = (s: string) => extra.has(s) || hasHeadword(s);
  const chars = Array.from(line);
  const out: Token[] = [];
  let i = 0;
  while (i < chars.length) {
    let best: Token | undefined;
    let bestLen = 0;
    if (isKanji(chars[i])) {
      const counter = matchCounter(chars, i);
      for (let len = Math.min(MAX, chars.length - i); len >= 1 && len > bestLen; len--) {
        const cand = chars.slice(i, i + len).join('');
        if (known(cand)) {
          best = { text: cand, known: true, reading: findWord(cand, false)?.reading };
          bestLen = len;
          break;
        }
        // Conjugated forms end in kana (働いた, 高くて); a bare stem is a dictionary word.
        if (len > 1 && isKana(chars[i + len - 1])) {
          const l = findLemma(cand);
          if (l) {
            best = { text: cand, known: true, lemma: l.lemma, reading: l.reading };
            bestLen = len;
            break;
          }
        }
      }
      // A number + counter wins when it is longer than the dictionary match (三年間 over 三年).
      if (counter && counter.length > bestLen) {
        best = { text: chars.slice(i, i + counter.length).join(''), known: true, reading: counter.reading, counter: true };
        bestLen = counter.length;
      }
    }
    if (best) {
      out.push(best);
      i += bestLen;
      continue;
    }
    let j = i + 1;
    if (isKanji(chars[i])) while (j < chars.length && isKanji(chars[j])) j++;
    const t = chars.slice(i, j).join('');
    const prev = out[out.length - 1];
    if (!isKanji(chars[i]) && prev && !prev.known && !isKanji(Array.from(prev.text)[0])) prev.text += t;
    else out.push({ text: t, known: false });
    i = j;
  }
  return out;
}
