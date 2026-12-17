import type { Card } from 'ts-fsrs';

export type EntryType = 'word' | 'kanji' | 'sentence' | 'grammar' | 'expression' | 'note';
export type EntryStatus = 'new' | 'learning' | 'known';

/** A point recorded while drawing: x, y in canvas px and t in ms since the stroke started. */
export type InkPoint = { x: number; y: number; t: number };
export type Stroke = InkPoint[];

export type ExampleSource = 'dictionary' | 'ai' | 'mine' | 'teacher' | 'class';
export type Example = { jp: string; es?: string; source: ExampleSource };

export type Entry = {
  id: string;
  type: EntryType;
  /** Japanese text with furigana markup: {経験|けいけん}があります */
  text: string;
  /** Whole reading in kana (never romaji). */
  reading?: string;
  meanings: string[];
  /** Set when the meanings come from English glosses (no Spanish in JMdict). */
  meaningsLang?: 'en';
  /** Part of speech or short grammatical note in Spanish. */
  pos?: string;
  verbClass?: 'ichidan' | 'godan' | 'suru' | 'kuru';
  status: EntryStatus;
  unsure?: boolean;
  notes?: string;
  /** The learner's own tags (trabajo, viaje…). */
  tags?: string[];
  examples: Example[];
  /** Kanji characters contained, for links. */
  kanji?: string[];
  lessonId: string;
  sectionId?: string;
  createdAt: string;
  editedAt?: string;
  /** Looked up during class (press and hold). */
  lookedUp?: boolean;
  /** Original ink, always kept when the entry came from drawing. */
  ink?: Stroke[];
  /** 0–1 recognition confidence; below 0.6 goes to the inbox. */
  confidence?: number;
  /** Alternatives offered when recognition was uncertain. */
  candidates?: string[];
  aiLocked?: boolean;
  enrichment?: 'complete' | 'loading' | 'failed' | 'queued';
};

export type Notebook = { id: string; name: string };
export type Lesson = { id: string; notebookId: string; number: number; date: string; topic?: string };

export type SectionKind =
  | 'kanji'
  | 'handout'
  | 'reading'
  | 'exercise'
  | 'vocabulary'
  | 'grammar'
  | 'conversation'
  | 'listening'
  | 'notes';

export type ClassLine = {
  id: string;
  /** Typed (recognized) text with optional furigana markup; empty while still ink. */
  text: string;
  /** Ink kept for the line; shown only while the word is being written. */
  ink?: Stroke[];
  /** Waiting for recognition / sent to the inbox with "Después". */
  pendingInk?: boolean;
  /** Words looked up in this line (press and hold). */
  lookups?: string[];
  /** Marked with the doubt tool: goes to the inbox as "unsure". */
  unsure?: boolean;
  /** Words highlighted with the marker. */
  highlights?: string[];
  /** Characters of `text` that were recognized with low confidence, with alternatives. */
  doubts?: { index: number; candidates: string[] }[];
  createdAt: string;
};

export type ClassSection = {
  id: string;
  kind: SectionKind;
  title: string;
  lines: ClassLine[];
  /** Words heard but not known in kanji (conversation classes). */
  heard?: string[];
};

export type ClassSession = {
  id: string;
  lessonId: string;
  startedAt: string;
  endedAt?: string;
  sections: ClassSection[];
  currentSectionId?: string;
};

export type ReviewState = { entryId: string; card: Card };

export type ReviewLogItem = { entryId: string; rating: 1 | 2 | 3 | 4; at: string };

export type Settings = {
  furigana: 'always' | 'unknown' | 'never';
  hideReadingsInClass: boolean;
  dailyLimit: number;
  font: 'gothic' | 'mincho';
  geminiKey?: string;
  geminiModel: string;
  /** Last text pasted in the Reader. */
  readerText?: string;
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  /** Class mode turns words typed in hiragana into kanji (on unless turned off). */
  kanaToKanji?: boolean;
  /** Class-mode first-run help already seen: welcome card, "Siguiente" hint, press-and-hold hint. */
  classHints?: { intro?: boolean; next?: boolean; lookup?: boolean };
};

export type KanjiInfo = {
  char: string;
  meaning: string;
  on: string[];
  kun: string[];
  strokes: number;
  radical: string;
  radicalMeaning?: string;
  components?: string[];
  jlpt?: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  /** Jōyō school grade (1–6, 8 = secondary) or 9–10 for jinmeiyō. */
  grade?: number;
  lookalikes?: { char: string; meaning: string }[];
};

export type DictWord = {
  text: string;
  reading: string;
  meanings: string[];
  pos?: string;
  verbClass?: Entry['verbClass'];
  jlpt?: KanjiInfo['jlpt'];
  note?: string;
  /** 'en' when JMdict has no Spanish gloss and the English one is shown. */
  lang?: 'es' | 'en';
  /** Every reading the dictionary lists for this spelling (他: ほか, た). */
  readings?: string[];
};
