import type { Entry } from '@/data/types';
import { readingOf } from '@/lib/furigana';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Search across kana, kanji, Spanish meanings, notes and examples. */
export function searchEntries(entries: Entry[], q: string) {
  const n = norm(q.trim());
  if (!n) return entries;
  return entries.filter((e) => {
    const hay = [e.text.replace(/[{}|]/g, ''), readingOf(e.text), e.reading ?? '', ...e.meanings, e.notes ?? '', ...e.examples.map((x) => `${x.jp} ${x.es ?? ''}`)].join(' ');
    return norm(hay).includes(n);
  });
}
