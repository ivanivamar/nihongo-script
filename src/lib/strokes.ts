import type { Stroke } from '@/data/types';

/** KanjiVG strokes in its 109×109 box: [svg path, length]. */
export type KvgStroke = [string, number];
type Shard = Record<string, KvgStroke[]>;
export type Pt = [number, number];

// Static imports per shard so Metro can split them; each loads on first use.
const SHARDS: (() => Promise<unknown>)[] = [
  () => import('../../assets/data/strokes-0.json'),
  () => import('../../assets/data/strokes-1.json'),
  () => import('../../assets/data/strokes-2.json'),
  () => import('../../assets/data/strokes-3.json'),
  () => import('../../assets/data/strokes-4.json'),
  () => import('../../assets/data/strokes-5.json'),
  () => import('../../assets/data/strokes-6.json'),
  () => import('../../assets/data/strokes-7.json'),
  () => import('../../assets/data/strokes-8.json'),
  () => import('../../assets/data/strokes-9.json'),
  () => import('../../assets/data/strokes-10.json'),
  () => import('../../assets/data/strokes-11.json'),
  () => import('../../assets/data/strokes-12.json'),
  () => import('../../assets/data/strokes-13.json'),
  () => import('../../assets/data/strokes-14.json'),
  () => import('../../assets/data/strokes-15.json'),
];
const cache = new Map<number, Promise<Shard>>();

/** Stroke paths for a character (KanjiVG), or null when it has none. */
export async function getStrokes(ch: string): Promise<KvgStroke[] | null> {
  const n = (ch.codePointAt(0) ?? 0) % 16;
  if (!cache.has(n)) cache.set(n, SHARDS[n]().then((m) => ((m as { default?: Shard }).default ?? m) as Shard));
  const shard = await cache.get(n)!;
  return shard[ch] ?? null;
}

/* ---------- geometry ---------- */

/** Samples an SVG path (KanjiVG uses M, C, c, S, s) into points. */
export function samplePath(d: string, steps = 12): Pt[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const pts: Pt[] = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0, lastCmd = '';
  const num = () => parseFloat(tokens[i++]);
  const cubic = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => {
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, u = 1 - t;
      pts.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey]);
    }
    lcx = x2; lcy = y2; x = ex; y = ey;
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M': x = ox + num(); y = oy + num(); sx = x; sy = y; pts.push([x, y]); cmd = rel ? 'l' : 'L'; break;
      case 'L': x = ox + num(); y = oy + num(); pts.push([x, y]); break;
      case 'H': x = ox + num(); pts.push([x, y]); break;
      case 'V': y = oy + num(); pts.push([x, y]); break;
      case 'C': { const a = ox + num(), b = oy + num(), c = ox + num(), e = oy + num(), f = ox + num(), g = oy + num(); cubic(a, b, c, e, f, g); break; }
      case 'S': {
        const refl = /[CcSs]/.test(lastCmd);
        const a = refl ? 2 * x - lcx : x, b = refl ? 2 * y - lcy : y;
        const c = ox + num(), e = oy + num(), f = ox + num(), g = oy + num();
        cubic(a, b, c, e, f, g);
        break;
      }
      case 'Z': x = sx; y = sy; pts.push([x, y]); break;
      default: i++;
    }
    lastCmd = cmd;
  }
  return pts;
}

export function resample(pts: Pt[], n: number): Pt[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => pts[0]);
  let L = 0;
  for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  if (L === 0) return Array.from({ length: n }, () => pts[0]);
  const out: Pt[] = [pts[0]];
  const step = L / (n - 1);
  let acc = 0, k = 1;
  let prev = pts[0];
  while (out.length < n - 1 && k < pts.length) {
    const cur = pts[k];
    const seg = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    if (acc + seg >= step && seg > 0) {
      const t = (step - acc) / seg;
      const np: Pt = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
      out.push(np);
      prev = np;
      acc = 0;
    } else {
      acc += seg;
      prev = cur;
      k++;
    }
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}

/** Scales a set of strokes so its bounding box fits a 109 box, centred, keeping proportions. */
export function normalize(strokes: Pt[][], size = 109): Pt[][] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of strokes) for (const [x, y] of s) {
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
  const scale = (size * 0.8) / Math.max(w, h, size * 0.15);
  const ox = (size - w * scale) / 2, oy = (size - h * scale) / 2;
  return strokes.map((s) => s.map(([x, y]) => [ox + (x - minX) * scale, oy + (y - minY) * scale] as Pt));
}

export const inkToPts = (s: Stroke): Pt[] => s.map((p) => [p.x, p.y]);

/** Mean distance between two resampled strokes of equal length. */
export function strokeDist(a: Pt[], b: Pt[]) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]);
  return d / a.length;
}

/** Spanish direction of a stroke: "de arriba abajo", "de izquierda a derecha"… */
export function directionEs(s: Pt[]) {
  const [x0, y0] = s[0];
  const [x1, y1] = s[s.length - 1];
  const dx = x1 - x0, dy = y1 - y0;
  if (Math.abs(dy) > Math.abs(dx) * 1.5) return dy > 0 ? 'de arriba abajo' : 'de abajo arriba';
  if (Math.abs(dx) > Math.abs(dy) * 1.5) return dx > 0 ? 'de izquierda a derecha' : 'de derecha a izquierda';
  return `${dy > 0 ? 'hacia abajo' : 'hacia arriba'} y ${dx > 0 ? 'a la derecha' : 'a la izquierda'}`;
}
