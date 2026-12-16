import type { Candidate, Recognizer } from './recognizer';
import { normalize, resample, strokeDist, type Pt } from './strokes';
import { hasHeadword } from '@/data/dictionary';
import type { Stroke } from '@/data/types';

/**
 * Stroke-based handwriting recognizer built on KanjiVG (runs on the device, offline,
 * same code on Android and web). Each stroke is resampled to 8 points; a character is
 * compared with every template of a similar stroke count, aligning strokes in writing
 * order (order and direction are strong signals for kanji). Several characters written
 * in a row are split left to right and the combinations that form real words move up.
 */

type Template = { ch: string; strokes: Pt[][] };
let templates: Template[] | null = null;
let byCount: Map<number, Template[]> | null = null;
let loading: Promise<void> | null = null;
const N = 8;

function b64(s: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = s.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0, val = 0, o = 0;
  for (const c of clean) {
    val = (val << 6) | A.indexOf(c);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (val >> bits) & 0xff;
    }
  }
  return out;
}

/** Builds templates from the features pack ({ n, chars, counts, pts }). */
export function setTemplates(pack: { n: number; chars: string; counts: string; pts: string }) {
  const chars = Array.from(pack.chars);
  const counts = b64(pack.counts);
  const pts = b64(pack.pts);
  let o = 0;
  templates = chars.map((ch, i) => {
    const strokes: Pt[][] = [];
    for (let s = 0; s < counts[i]; s++) {
      const st: Pt[] = [];
      for (let p = 0; p < pack.n; p++) {
        st.push([pts[o], pts[o + 1]]);
        o += 2;
      }
      strokes.push(st);
    }
    return { ch, strokes: normalize(strokes).map((s) => resample(s, N)) };
  });
  byCount = new Map();
  for (const t of templates) {
    const cp = t.ch.codePointAt(0) ?? 0;
    if (cp >= 0xf900 && cp <= 0xfaff) continue; // compatibility duplicates
    const k = t.strokes.length;
    if (!byCount.has(k)) byCount.set(k, []);
    byCount.get(k)!.push(t);
  }
}

export function loadTemplates() {
  if (!loading) {
    loading = import('../../assets/data/kvg-features.json').then((m) => {
      setTemplates(((m as { default?: unknown }).default ?? m) as Parameters<typeof setTemplates>[0]);
    });
  }
  return loading;
}

const SKIP = 28;
const SMALL_KANA = new Set(Array.from('ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ'));

/** Distance between an input character and a template, aligning strokes in order. */
function charDist(input: Pt[][], tpl: Pt[][]) {
  const n = input.length, m = tpl.length;
  if (n === m) {
    let d = 0;
    for (let i = 0; i < n; i++) d += strokeDist(input[i], tpl[i]);
    return d / n;
  }
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
  dp[0][0] = 0;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const v = dp[i][j];
      if (v === Infinity) continue;
      if (i < n && j < m) dp[i + 1][j + 1] = Math.min(dp[i + 1][j + 1], v + strokeDist(input[i], tpl[j]));
      if (i < n) dp[i + 1][j] = Math.min(dp[i + 1][j], v + SKIP);
      if (j < m) dp[i][j + 1] = Math.min(dp[i][j + 1], v + SKIP);
    }
  return dp[n][m] / Math.max(n, m);
}

/** Rough in-order distance on the first strokes, allowing a one-stroke shift. */
function quickDist(input: Pt[][], tpl: Pt[][]) {
  const k = Math.min(3, input.length, tpl.length);
  let d = 0;
  for (let i = 0; i < k; i++) {
    let m = strokeDist(input[i], tpl[i]);
    if (i + 1 < tpl.length) m = Math.min(m, strokeDist(input[i], tpl[i + 1]));
    if (i > 0) m = Math.min(m, strokeDist(input[i], tpl[i - 1]));
    d += m;
  }
  return d / k;
}

/** Distances to the closest templates: exact for the same stroke count, two-pass for ±2. */
function search(strokes: Pt[][], prefer?: Set<string>, keep = 6, small?: boolean) {
  if (!byCount || !strokes.length) return [];
  const input = normalize(strokes).map((s) => resample(s, N));
  const n = input.length;
  const spread = n > 10 ? 3 : 2;
  const scored: { ch: string; d: number }[] = [];
  const consider = (t: Template, d: number) => scored.push({ ch: t.ch, d: prefer?.has(t.ch) ? d * 0.9 : d });
  for (const t of byCount.get(n) ?? []) consider(t, charDist(input, t.strokes));
  const pool: { t: Template; q: number; k: number }[] = [];
  for (let k = Math.max(1, n - spread); k <= n + spread; k++) {
    if (k === n) continue;
    for (const t of byCount.get(k) ?? []) pool.push({ t, q: quickDist(input, t.strokes), k });
  }
  pool.sort((a, b) => a.q - b.q);
  for (const { t, k } of pool.slice(0, 80)) consider(t, charDist(input, t.strokes) + Math.abs(k - n) * 1.5);
  if (small !== undefined)
    for (const x of scored) if (SMALL_KANA.has(x.ch)) x.d *= small ? 0.9 : 1.2;
  scored.sort((a, b) => a.d - b.d);
  return scored.slice(0, keep);
}

/** Ranked candidates for one character. */
export function recognizeChar(strokes: Pt[][], opts: { top?: number; prefer?: Set<string>; small?: boolean } = {}): Candidate[] {
  const top = search(strokes, opts.prefer, opts.top ?? 6, opts.small);
  if (!top.length) return [];
  // Confidence: how clearly the best beats the rest, capped by how close it is in absolute terms.
  const w = top.map((s) => Math.exp(-s.d / 4));
  const sum = w.reduce((a, b) => a + b, 0);
  const abs = Math.max(0, Math.min(1, (26 - top[0].d) / 16));
  return top.map((s, i) => ({ text: s.ch, score: Math.min(w[i] / sum, i === 0 ? abs : 1) }));
}

type Box = { minX: number; maxX: number; minY: number; maxY: number };
const boxOf = (s: Stroke): Box => {
  const xs = s.map((p) => p.x), ys = s.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

/**
 * Splits strokes written left to right into characters. Cuts are only allowed where the
 * next stroke starts to the right of everything before it; among those, the split with the
 * lowest recognition cost wins, with a penalty for characters much narrower than the line
 * (so 経 is not read as 糸 + 圣).
 */
export function segment(strokes: Stroke[]): Stroke[][] {
  if (strokes.length <= 1) return [strokes];
  const boxes = strokes.map(boxOf);
  const H = Math.max(1, Math.max(...boxes.map((b) => b.maxY)) - Math.min(...boxes.map((b) => b.minY)));
  const n = strokes.length;
  const canCut = [false];
  let maxX = boxes[0].maxX;
  for (let k = 1; k < n; k++) {
    canCut.push(boxes[k].minX > maxX - H * 0.12);
    maxX = Math.max(maxX, boxes[k].maxX);
  }
  canCut.push(true);
  if (!byCount) {
    // No templates yet: cut at every allowed place that leaves roughly square characters.
    const out: Stroke[][] = [];
    let start = 0;
    for (let k = 1; k < n; k++) {
      const w = Math.max(...boxes.slice(start, k).map((b) => b.maxX)) - Math.min(...boxes.slice(start, k).map((b) => b.minX));
      if (canCut[k] && w > H * 0.6) {
        out.push(strokes.slice(start, k));
        start = k;
      }
    }
    out.push(strokes.slice(start));
    return out;
  }
  const cost = (i: number, j: number) => {
    const bs = boxes.slice(i, j);
    const w = Math.max(...bs.map((b) => b.maxX)) - Math.min(...bs.map((b) => b.minX));
    const a = w / H;
    const pen = a < 0.55 ? (0.55 - a) * 40 : a > 1.1 ? (a - 1.1) * 40 : 0;
    const best = recognizeRaw(strokes.slice(i, j).map((s) => s.map((p) => [p.x, p.y] as Pt)));
    return (best ?? 40) + pen + 4; // +4 per character discourages over-splitting
  };
  const dp = new Array(n + 1).fill(Infinity);
  const from = new Array(n + 1).fill(0);
  dp[0] = 0;
  for (let j = 1; j <= n; j++) {
    if (!canCut[j]) continue;
    for (let i = j - 1; i >= 0; i--) {
      if (!canCut[i] && i !== 0) continue;
      if (dp[i] === Infinity) continue;
      if (j - i > 24) break;
      const bs = boxes.slice(i, j);
      const w = Math.max(...bs.map((b) => b.maxX)) - Math.min(...bs.map((b) => b.minX));
      if (w > H * 1.5) break; // going further back only widens the group
      const c = dp[i] + cost(i, j);
      if (c < dp[j]) {
        dp[j] = c;
        from[j] = i;
      }
    }
  }
  const out: Stroke[][] = [];
  for (let j = n; j > 0; j = from[j]) out.unshift(strokes.slice(from[j], j));
  return out;
}

/** Best template distance for one character. */
function recognizeRaw(strokes: Pt[][]) {
  return search(strokes, undefined, 1)[0]?.d ?? null;
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** Recognizes a whole written word: per-character candidates combined, real words first. */
export async function recognizeWord(strokes: Stroke[], context?: { lessonWords?: string[] }): Promise<Candidate[] | null> {
  await loadTemplates();
  const prefer = new Set((context?.lessonWords ?? []).flatMap((w) => Array.from(w)));
  await tick();
  const groups = segment(strokes);
  const ys = strokes.flatMap((s) => s.map((p) => p.y));
  const H = Math.max(1, Math.max(...ys) - Math.min(...ys));
  const chars: Candidate[][] = [];
  for (const g of groups) {
    await tick(); // keep the page responsive between characters
    const gy = g.flatMap((s) => s.map((p) => p.y));
    const small = groups.length > 1 ? Math.max(...gy) - Math.min(...gy) < H * 0.55 : undefined;
    chars.push(recognizeChar(g.map((s) => s.map((p) => [p.x, p.y] as Pt)), { top: 4, prefer, small }));
  }
  if (!chars.length || chars.some((c) => !c.length)) return null;
  // Beam over the per-character candidates.
  let beam: Candidate[] = [{ text: '', score: 1 }];
  for (const cands of chars) {
    const next: Candidate[] = [];
    for (const b of beam) for (const c of cands) next.push({ text: b.text + c.text, score: b.score * Math.max(c.score, 0.02) });
    beam = next.sort((a, b) => b.score - a.score).slice(0, 24);
  }
  const lesson = new Set(context?.lessonWords ?? []);
  const ranked = beam
    .map((c) => ({ ...c, score: c.score * (chars.length > 1 && (hasHeadword(c.text) || lesson.has(c.text)) ? 4 : 1) }))
    .sort((a, b) => b.score - a.score);
  const total = ranked.reduce((a, b) => a + b.score, 0) || 1;
  const conf0 = chars.reduce((a, c) => a * c[0].score, 1) ** (1 / chars.length);
  const out: Candidate[] = ranked.slice(0, 5).map((c, i) => ({ text: c.text, score: i === 0 ? Math.max(Math.min(1, c.score / total), conf0) : c.score / total }));
  // Per-character guesses for the best reading, so single uncertain kanji can be flagged.
  const best = Array.from(out[0].text);
  out[0].chars = chars.map((c, i) => {
    const picked = c.find((x) => x.text === best[i]) ?? c[0];
    return { text: best[i], score: picked.score, alternatives: c.map((x) => x.text).filter((x) => x !== best[i]).slice(0, 3) };
  });
  return out;
}

export const kvgRecognizer: Recognizer = {
  available: true,
  recognize: (strokes, context) => recognizeWord(strokes, context),
};
