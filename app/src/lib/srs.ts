import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs';

export const scheduler = fsrs({ enable_fuzz: true, request_retention: 0.9 });

export type GradeValue = 1 | 2 | 3 | 4;
export const GRADES: { value: GradeValue; label: string; key: string }[] = [
  { value: 1, label: 'Otra vez', key: '1' },
  { value: 2, label: 'Difícil', key: '2' },
  { value: 3, label: 'Bien', key: '3' },
  { value: 4, label: 'Fácil', key: '4' },
];

export const newCard = (now = new Date()): Card => createEmptyCard(now);

/** Cards come back from storage with ISO strings; FSRS accepts those, but our own comparisons need Dates. */
export const dueOf = (card: Card) => new Date(card.due as unknown as string);

export function grade(card: Card, value: GradeValue, now = new Date()): Card {
  const rec = scheduler.repeat(card, now);
  return rec[value as Grade].card;
}

/** "< 1 min", "6 min", "1 día", "4 días" — the next-interval hints under the grade buttons. */
export function intervalHints(card: Card, now = new Date()): Record<GradeValue, string> {
  const rec = scheduler.repeat(card, now);
  const out = {} as Record<GradeValue, string>;
  for (const g of [1, 2, 3, 4] as GradeValue[]) {
    out[g] = formatInterval(rec[g as Grade].card.due.getTime() - now.getTime());
  }
  return out;
}

export function formatInterval(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 1) return '< 1 min';
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d < 31) return d === 1 ? '1 día' : `${d} días`;
  const mo = Math.round(d / 30);
  return mo === 1 ? '1 mes' : `${mo} meses`;
}

export function statusFromCard(card: Card | undefined): 'new' | 'learning' | 'known' {
  if (!card || card.state === State.New) return 'new';
  if (card.state === State.Review && card.stability > 21) return 'known';
  return 'learning';
}

export { Rating, State };
