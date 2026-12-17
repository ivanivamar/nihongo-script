import { useSyncExternalStore } from 'react';

import type { DictWord, Entry, KanjiInfo } from './types';
import { classesOf, deinflect, inflectedReading, VERB_OR_ADJ, VS } from '@/lib/deinflect';
import { loadPack } from '@/lib/packs';
import { toMarkup } from '@/lib/furigana';

/**
 * Offline dictionary.
 *
 * Packs in assets/data are built by scripts/data (JMdict, KANJIDIC2, KanjiVG) and
 * loaded lazily after start-up. Until they are in memory, a small starter list
 * with the sample lesson's words answers lookups.
 */

/* ---------- starter list (sample lesson, curated Spanish) ---------- */

const STARTER: DictWord[] = [
  { text: '{経験|けいけん}', reading: 'けいけん', meanings: ['experiencia'], pos: 'Sustantivo · también 経験する (experimentar)', jlpt: 'N3' },
  { text: '{確認|かくにん}する', reading: 'かくにんする', meanings: ['confirmar', 'comprobar'], pos: 'verbo する', verbClass: 'suru', jlpt: 'N3' },
  { text: '{予約|よやく}', reading: 'よやく', meanings: ['reserva'], pos: 'sustantivo, verbo する', note: '予 «antes» + 約 «promesa»', jlpt: 'N4' },
  { text: '{練習|れんしゅう}', reading: 'れんしゅう', meanings: ['práctica', 'entrenamiento'], pos: 'sustantivo, verbo する', jlpt: 'N4' },
  { text: '{引|ひ}っ{越|こ}し', reading: 'ひっこし', meanings: ['mudanza'], pos: 'sustantivo', jlpt: 'N4' },
  { text: '{食|た}べる', reading: 'たべる', meanings: ['comer'], pos: 'verbo ichidan', verbClass: 'ichidan', jlpt: 'N5' },
  { text: '{食事|しょくじ}', reading: 'しょくじ', meanings: ['comida', 'comer'], pos: 'sustantivo, verbo する', jlpt: 'N4' },
  { text: '{召|め}し{上|あ}がる', reading: 'めしあがる', meanings: ['comer', 'beber'], pos: 'verbo godan · honorífico', verbClass: 'godan', jlpt: 'N3' },
  { text: '{食|く}う', reading: 'くう', meanings: ['comer'], pos: 'verbo godan · coloquial', verbClass: 'godan', jlpt: 'N3' },
  { text: 'お{疲|つか}れ{様|さま}です', reading: 'おつかれさまです', meanings: ['saludo entre compañeros tras el trabajo'], pos: 'expresión', jlpt: 'N4' },
];

/* ---------- pack types ---------- */

type WordsPack = { v: number; source: string; pos: string[]; e: [string[], string[], [number[], string[], string[]][], number, (0 | 1)?][] };
type KanjiRow = [string[], string[], string[], string[], number, string, string[], string, number, number, string[]];

let words: WordsPack | null = null;
let kanji: Record<string, KanjiRow> | null = null;
let byText: Map<string, number[]> | null = null;
let byReading: Map<string, number[]> | null = null;
let loading: Promise<void> | null = null;

const listeners = new Set<() => void>();
let version = 0;
const notify = () => {
  version++;
  listeners.forEach((l) => l());
};

const push = (m: Map<string, number[]>, k: string, i: number) => {
  const a = m.get(k);
  if (a) a.push(i);
  else m.set(k, [i]);
};

/** Loads the packs once; safe to call many times. */
export function loadDictionary() {
  if (!loading) {
    loading = (async () => {
      [kanji, words] = await Promise.all([loadPack<Record<string, KanjiRow>>('kanji'), loadPack<WordsPack>('words')]);
      byText = new Map();
      byReading = new Map();
      words.e.forEach(([ks, rs], i) => {
        for (const t of ks) push(byText!, t, i);
        for (const r of rs) {
          push(byReading!, r, i);
          if (!ks.length) push(byText!, r, i);
        }
      });
      notify();
    })().catch((err) => {
      console.warn('Diccionario no disponible', err);
      loading = null;
    });
  }
  return loading;
}

/** Re-renders when the dictionary finishes loading. Returns true once it is ready. */
export function useDictionary() {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => version,
  );
  return words !== null;
}

export const dictionarySource = () => words?.source ?? 'Lista inicial';

/* ---------- helpers ---------- */

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();

/** Plain text of a furigana-marked string: {経験|けいけん} → 経験 */
export const plain = (marked: string) => marked.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');

const isJapanese = (s: string) => /[぀-ヿ㐀-鿿ｦ-ﾟ〜]/.test(s);
export const kanjiIn = (s: string) => Array.from(plain(s)).filter((c) => /[㐀-鿿]/.test(c));

const POS_ES: Record<string, string> = {
  n: 'sustantivo', vs: 'verbo する', 'vs-i': 'verbo する', 'vs-s': 'verbo する', v1: 'verbo ichidan', 'v1-s': 'verbo ichidan', vk: 'verbo くる', vz: 'verbo ずる',
  'adj-i': 'adjetivo い', 'adj-ix': 'adjetivo い (いい)', 'adj-na': 'adjetivo な', 'adj-no': 'sustantivo con の', 'adj-pn': 'prenominal', 'adj-t': 'adjetivo たる', 'adj-f': 'prenominal',
  adv: 'adverbio', 'adv-to': 'adverbio con と', exp: 'expresión', int: 'interjección', conj: 'conjunción', prt: 'partícula', ctr: 'contador', pn: 'pronombre',
  pref: 'prefijo', suf: 'sufijo', 'n-pref': 'prefijo', 'n-suf': 'sufijo', num: 'número', aux: 'auxiliar', 'aux-v': 'verbo auxiliar', 'aux-adj': 'adjetivo auxiliar', cop: 'cópula',
};
const posLabel = (codes: string[]) => {
  const labels = Array.from(new Set(codes.map((c) => (c.startsWith('v5') ? 'verbo godan' : POS_ES[c])).filter(Boolean)));
  return labels.slice(0, 2).join(', ');
};
const verbClassOf = (codes: string[]): Entry['verbClass'] =>
  codes.includes('v1') || codes.includes('v1-s')
    ? 'ichidan'
    : codes.some((c) => c.startsWith('v5'))
      ? 'godan'
      : codes.includes('vk')
        ? 'kuru'
        : codes.some((c) => c === 'vs-i' || c === 'vs-s')
          ? 'suru'
          : undefined;

function toWord(i: number, asText?: string): DictWord {
  const [ks, rs, senses] = words!.e[i];
  const codes = Array.from(new Set(senses.flatMap((s) => s[0].map((p) => words!.pos[p]))));
  const es = senses.flatMap((s) => s[1]);
  const en = senses.flatMap((s) => s[2]);
  const text = asText ?? ks[0] ?? rs[0];
  // The everyday reading of a lone kanji (他 → ほか, not た) when the entry lists it.
  const reading = USUAL[text] && rs.includes(USUAL[text]) ? USUAL[text] : rs[0];
  return {
    text: toMarkup(text, reading),
    reading,
    meanings: (es.length ? es : en).slice(0, 4),
    pos: posLabel(codes),
    verbClass: verbClassOf(codes),
    lang: es.length ? 'es' : 'en',
    // every reading of this spelling, across entries (他 is listed once as た and once as ほか)
    readings: Array.from(new Set([...rs, ...(byText?.get(text) ?? []).flatMap((j) => words!.e[j][1])])).filter((r) => !/[ァ-ヺ]/.test(r)),
  };
}

/** JMdict part-of-speech codes of a headword (starter words: from their verb class / label). */
function posCodes(jp: string): string[] {
  const starter = STARTER.find((w) => plain(w.text) === jp);
  if (starter) {
    const vc = starter.verbClass;
    return [vc === 'ichidan' ? 'v1' : vc === 'godan' ? 'v5' : vc === 'kuru' ? 'vk' : vc === 'suru' ? 'vs-s' : '', /adjetivo い/.test(starter.pos ?? '') ? 'adj-i' : ''].filter(Boolean);
  }
  const hit = byText?.get(jp);
  if (!hit || !words) return [];
  return Array.from(new Set(hit.flatMap((i) => words!.e[i][2].flatMap((s) => s[0].map((p) => words!.pos[p])))));
}

/**
 * Dictionary form behind a conjugated one, checked against the word's class:
 * 働いた → 働く (godan), 確認していません → 確認する, 高くなかった → 高い.
 */
export function findLemma(surface: string): { lemma: string; reading?: string } | undefined {
  for (const d of deinflect(surface)) {
    let classes = classesOf(posCodes(d.lemma));
    // Noun + する: 確認する is a する verb when 確認 is listed as one.
    if (!classes && d.lemma.endsWith('する') && d.lemma.length > 2 && posCodes(d.lemma.slice(0, -2)).some((p) => p.startsWith('vs'))) classes = VS;
    if (classes & d.classes & VERB_OR_ADJ) {
      const w = findWord(d.lemma, false);
      return { lemma: d.lemma, reading: w ? inflectedReading(surface, d.lemma, w.reading) : undefined };
    }
  }
  return undefined;
}

/* ---------- public API ---------- */

/**
 * Word for a Japanese string (plain text). Handles noun + する verbs (確認する) and,
 * unless `conjugated` is false, conjugated forms (働いた → the entry for 働く).
 */
export function findWord(jp: string, conjugated = true): DictWord | undefined {
  const direct = findExact(jp);
  if (direct || !conjugated) return direct;
  const l = findLemma(jp);
  return l ? findExact(l.lemma) : undefined;
}

// Everyday readings of single kanji the frequency data gets wrong (下 is した, not もと).
const USUAL: Record<string, string> = { 下: 'した', 上: 'うえ', 前: 'まえ', 後: 'あと', 人: 'ひと', 中: 'なか', 外: 'そと', 今: 'いま', 時: 'とき', 何: 'なに', 私: 'わたし', 方: 'ほう', 日: 'ひ', 間: 'あいだ', 年: 'とし', 月: 'つき', 名: 'な', 家: 'いえ', 気: 'き', 物: 'もの', 所: 'ところ', 事: 'こと', 話: 'はなし', 他: 'ほか', 先: 'さき', 次: 'つぎ', 色: 'いろ', 力: 'ちから', 心: 'こころ', 国: 'くに', 道: 'みち' };

/**
 * Of several entries written the same way, the one meant in running text: the usual reading
 * for common single kanji, else an entry whose main spelling this is, that is a word on its
 * own (not only a prefix or suffix), most frequent first.
 */
function bestEntry(jp: string, hits: number[]): number {
  if (hits.length === 1 || !words) return hits[0];
  const usual = USUAL[jp];
  if (usual) {
    const u = hits.find((i) => words!.e[i][1].includes(usual));
    if (u !== undefined) return u;
  }
  const score = (i: number) => {
    const [ks, , senses, freq] = words!.e[i];
    const pos = senses.flatMap((s) => s[0].map((p) => words!.pos[p]));
    const affixOnly = pos.length > 0 && pos.every((p) => /^(suf|pref|n-suf|n-pref|ctr)$/.test(p));
    return (ks[0] === jp ? 0 : 1000) + (affixOnly ? 500 : 0) + (typeof freq === 'number' ? freq : 99);
  };
  return hits.slice().sort((a, b) => score(a) - score(b))[0];
}

function findExact(jp: string): DictWord | undefined {
  const starter = STARTER.find((w) => plain(w.text) === jp);
  if (starter || !byText) return starter;
  const hit = byText.get(jp);
  if (hit) return toWord(bestEntry(jp, hit), jp);
  if (jp.endsWith('する')) {
    const s = byText.get(jp.slice(0, -2));
    if (s) {
      const w = toWord(s[0], jp.slice(0, -2));
      if (/する/.test(w.pos ?? '')) return { ...w, text: w.text + 'する', reading: w.reading + 'する', verbClass: 'suru', pos: 'verbo する' };
    }
  }
  return undefined;
}

/** Raw dictionary entries read as `kana`: spellings, POS codes, frequency rank (1 best, 99 rare), usually-kana flag. */
export function entriesByReading(kana: string): { ks: string[]; pos: string[]; freq: number; uk: boolean }[] {
  const hit = byReading?.get(kana);
  if (!hit || !words) return [];
  return hit.map((i) => {
    const [ks, , senses, freq, uk] = words!.e[i];
    return { ks, pos: Array.from(new Set(senses.flatMap((x) => x[0].map((p) => words!.pos[p])))), freq, uk: uk === 1 };
  });
}

export function findByReading(kana: string): DictWord | undefined {
  const s = STARTER.find((w) => w.reading === kana);
  if (s || !byReading) return s;
  const hit = byReading.get(kana);
  return hit ? toWord(hit[0]) : undefined;
}

/** Spanish → Japanese reverse lookup, or Japanese → entries. */
export function lookup(query: string): { mode: 'es' | 'ja'; results: DictWord[] } {
  const q = query.trim();
  if (!q) return { mode: 'ja', results: [] };
  const seen = new Set<string>();
  const results: DictWord[] = [];
  const add = (w?: DictWord) => {
    if (w && !seen.has(plain(w.text))) {
      seen.add(plain(w.text));
      results.push(w);
    }
  };
  if (isJapanese(q)) {
    add(findWord(q));
    STARTER.filter((w) => plain(w.text).includes(q) || w.reading.includes(q)).forEach(add);
    if (words && byReading) {
      byReading.get(q)?.forEach((i) => add(toWord(i)));
      for (let i = 0; i < words.e.length && results.length < 12; i++) {
        const [ks, rs] = words.e[i];
        if (ks.some((k) => k.startsWith(q)) || rs.some((r) => r.startsWith(q))) add(toWord(i));
      }
    }
    return { mode: 'ja', results: results.slice(0, 12) };
  }
  const n = strip(q);
  const score = (glosses: string[]) => {
    const g = glosses.map((x) => strip(x.replace(/\(.*?\)/g, '')));
    if (g.some((m) => m === n)) return 3;
    if (g.some((m) => m.split(/[\s,;]+/).includes(n))) return 2;
    return g.some((m) => m.startsWith(n)) ? 1 : 0;
  };
  const hits: { w: DictWord; score: number; rank: number }[] = [];
  STARTER.forEach((w) => {
    const s = score(w.meanings);
    if (s) hits.push({ w, score: s + 0.5, rank: 0 });
  });
  words?.e.forEach(([, , senses, rank], i) => {
    const s = score(senses.flatMap((x) => x[1]));
    if (s) hits.push({ w: toWord(i), score: s, rank });
  });
  // No Spanish match (or a pack without Spanish): try the English glosses.
  if (words && hits.length <= STARTER.length && !hits.some((h) => h.rank > 0)) {
    words.e.forEach(([, , senses, rank], i) => {
      const s = score(senses.flatMap((x) => x[2]));
      if (s) hits.push({ w: toWord(i), score: s - 0.25, rank });
    });
  }
  hits.sort((a, b) => b.score - a.score || a.rank - b.rank).forEach((h) => add(h.w));
  return { mode: 'es', results: results.slice(0, 12) };
}

/** True when the loaded pack has Spanish glosses (the official JMdict build); the interim pack is English only. */
export const hasSpanish = () => !!words && /español/.test(words.source);

/** Headwords the tokenizer can match. */
export function hasHeadword(s: string) {
  return STARTER.some((w) => plain(w.text) === s) || !!byText?.has(s);
}

const STARTER_KANJI: Record<string, KanjiInfo> = {
  確: { char: '確', meaning: 'seguro, cierto', on: ['カク'], kun: ['たし（か）', 'たし（かめる）'], strokes: 15, radical: '石', components: ['石', '隺'] },
  験: { char: '験', meaning: 'prueba, efecto', on: ['ケン', 'ゲン'], kun: [], strokes: 18, radical: '馬', components: ['馬', '僉'] },
};

/** Kanji details from KANJIDIC2 (Spanish meanings, English when missing). */
export function getKanji(ch: string): KanjiInfo | undefined {
  const row = kanji?.[ch];
  if (!row) return STARTER_KANJI[ch];
  const [es, en, on, kun, strokes, radical, parts, , grade, , near] = row;
  const meaningOf = (c: string) => {
    const r = kanji![c];
    return r ? (r[0].length ? r[0] : r[1]).slice(0, 2).join(', ') : '';
  };
  return {
    char: ch,
    meaning: (es.length ? es : en).slice(0, 3).join(', '),
    on,
    kun,
    strokes,
    radical,
    components: parts,
    grade: grade || undefined,
    lookalikes: near.map((c) => ({ char: c, meaning: meaningOf(c) })),
  };
}

/** Number of kanji per jōyō school grade (1–6 = primaria), from KANJIDIC2. */
export function gradeTotals(): Record<number, number> {
  const out: Record<number, number> = {};
  if (kanji) for (const row of Object.values(kanji)) if (row[8]) out[row[8]] = (out[row[8]] ?? 0) + 1;
  return out;
}

/** Kept for call sites written against a Map. */
export const kanjiByChar = { get: getKanji };

const exampleCache = new Map<string, DictWord[]>();
/** Common dictionary words written with this kanji, most frequent first (他 → 他人, その他…). */
export function wordsWithKanji(ch: string, n = 4): DictWord[] {
  if (!words) return [];
  const key = `${ch}:${n}`;
  const hit = exampleCache.get(key);
  if (hit) return hit;
  const out: DictWord[] = [];
  for (let i = 0; i < words.e.length && out.length < n; i++) {
    const [ks, , senses, freq] = words.e[i];
    const k = ks[0];
    if (!k || k === ch || !k.includes(ch) || freq >= 99 || k.length > 4) continue;
    // with the Spanish pack, only words that have a Spanish meaning
    if (hasSpanish() && !senses.some((x) => x[1].length)) continue;
    out.push(toWord(i));
  }
  exampleCache.set(key, out);
  return out;
}
