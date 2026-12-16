import type { Stroke } from '@/data/types';
import { directionEs, inkToPts, normalize, resample, samplePath, strokeDist, type KvgStroke, type Pt } from './strokes';

export type WritingIssue = { stroke: number; kind: 'missing' | 'extra' | 'order' | 'direction' | 'shape' };
export type WritingResult = { ok: boolean; issues: WritingIssue[]; message: string; highlight: number[] };

const N = 12;

/**
 * Compares what the learner wrote with the KanjiVG model: number of strokes,
 * order, direction and rough shape of each stroke. Stroke numbers are 1-based in messages.
 */
export function checkWriting(user: Stroke[], model: KvgStroke[]): WritingResult {
  const tpl = normalize(model.map(([d]) => samplePath(d))).map((s) => resample(s, N));
  const inp = normalize(user.map(inkToPts)).map((s) => resample(s, N));
  const issues: WritingIssue[] = [];
  const msgs: string[] = [];
  const highlight: number[] = [];

  const explained = new Set<number>();
  for (let i = 0; i < inp.length; i++) {
    if (explained.has(i)) continue;
    // Which model stroke does this one look like, forwards or backwards?
    let best = -1, bestD = Infinity, reversed = false;
    for (let j = 0; j < tpl.length; j++) {
      const f = strokeDist(inp[i], tpl[j]);
      const r = strokeDist([...inp[i]].reverse() as Pt[], tpl[j]);
      const d = Math.min(f, r);
      if (d < bestD) {
        bestD = d;
        best = j;
        reversed = r < f * 0.7;
      }
    }
    if (best < 0) continue;
    const same = i < tpl.length ? strokeDist(inp[i], tpl[i]) : Infinity;
    const sameRev = i < tpl.length ? strokeDist([...inp[i]].reverse() as Pt[], tpl[i]) : Infinity;
    if (i < tpl.length && Math.min(same, sameRev) < 13) {
      if (sameRev < same * 0.7 && !issues.some((x) => x.stroke === i)) {
        issues.push({ stroke: i, kind: 'direction' });
        highlight.push(i);
        msgs.push(`El trazo ${i + 1} va ${directionEs(tpl[i])}.`);
      }
      continue;
    }
    if (best !== i && bestD < 13) {
      issues.push({ stroke: best, kind: 'order' });
      highlight.push(best);
      explained.add(best);
      explained.add(i);
      const when = best > i ? `después del ${best}` : `antes del ${best + 2}`;
      msgs.push(`El trazo ${best + 1}${reversed ? ` va ${directionEs(tpl[best])} y` : ''} se escribe ${when}.`);
      continue;
    }
    if (i < tpl.length) {
      issues.push({ stroke: i, kind: 'shape' });
      highlight.push(i);
      msgs.push(`El trazo ${i + 1} no se parece al modelo: ${directionEs(tpl[i])}.`);
    }
  }
  if (inp.length < tpl.length) {
    issues.push({ stroke: inp.length, kind: 'missing' });
    const k = tpl.length - inp.length;
    msgs.push(`${k === 1 ? 'Falta 1 trazo' : `Faltan ${k} trazos`}: tiene ${tpl.length}.`);
  } else if (inp.length > tpl.length) {
    issues.push({ stroke: tpl.length, kind: 'extra' });
    msgs.push(`Sobran ${inp.length - tpl.length}: tiene ${tpl.length} trazos.`);
  }
  const ok = issues.length === 0;
  const message = ok
    ? `${tpl.length} trazos, en orden y con la dirección correcta.`
    : msgs.slice(0, 2).join(' ') + (issues.length === 1 && issues[0].kind !== 'missing' && issues[0].kind !== 'extra' ? ' Lo demás va bien.' : '');
  return { ok, issues, message, highlight: Array.from(new Set(highlight)) };
}
