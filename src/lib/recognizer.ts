import type { Stroke } from '@/data/types';

export type CharGuess = { text: string; score: number; alternatives: string[] };
/** A reading of the ink; the first candidate also carries its per-character guesses. */
export type Candidate = { text: string; score: number; chars?: CharGuess[] };

/**
 * Handwriting recognition plug-in point.
 *
 * The default engine (src/lib/recognize.ts) matches strokes against KanjiVG on the
 * device, on Android and web. Google ML Kit Digital Ink can be dropped in here later
 * through setRecognizer. When nothing is recognized the ink stays "sin reconocer" and
 * goes to the inbox; the ink is always kept with the entry.
 */
export interface Recognizer {
  available: boolean;
  recognize(strokes: Stroke[], context?: { previous?: string; lessonWords?: string[] }): Promise<Candidate[] | null>;
}

const none: Recognizer = { available: false, recognize: async () => null };

let current: Recognizer = none;
export const setRecognizer = (r: Recognizer) => (current = r);
export const recognizer = () => current;

/** Confidence under this goes to the inbox with alternatives. */
export const LOW_CONFIDENCE = 0.6;
