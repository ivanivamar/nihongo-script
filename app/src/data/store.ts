import type { Card } from 'ts-fsrs';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';

import { findWord, kanjiIn, plain } from './dictionary';
import { sampleData } from './seed';
import type {
  ClassLine,
  ClassSection,
  ClassSession,
  Entry,
  EntryType,
  Lesson,
  Notebook,
  ReviewLogItem,
  SectionKind,
  Settings,
  Stroke,
} from './types';
import type { Explanation } from '@/lib/gemini';
import { dueOf, grade as gradeCard, newCard, statusFromCard, type GradeValue } from '@/lib/srs';

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

type State = {
  hydrated: boolean;
  notebooks: Notebook[];
  lessons: Lesson[];
  entries: Entry[];
  cards: Record<string, Card>;
  reviewLog: ReviewLogItem[];
  classes: ClassSession[];
  activeClassId?: string;
  settings: Settings;
  /** AI explanations cached per highlight+context, and ones waiting for the network. */
  explanations: Record<string, Explanation>;
  explainQueue: { text: string; context: string }[];

  saveExplanation: (key: string, e: Explanation) => void;
  queueExplanation: (text: string, context: string) => void;
  dequeueExplanation: (text: string, context: string) => void;

  createNotebook: (name: string) => void;
  loadSample: () => void;
  resetAll: () => void;
  /** Today's lesson in the current notebook, created on demand. */
  ensureTodayLesson: () => string;

  addEntry: (p: Partial<Entry> & { type: EntryType; text: string }) => string;
  updateEntry: (id: string, patch: Partial<Entry>) => void;
  deleteEntry: (id: string) => void;
  /** Merge `fromId` into `intoId`, keeping both contexts. */
  mergeEntries: (intoId: string, fromId: string) => void;

  gradeEntry: (id: string, value: GradeValue) => void;

  /* bulk edits (table view) */
  tagEntries: (ids: string[], tag: string) => void;
  untagEntry: (id: string, tag: string) => void;
  moveEntries: (ids: string[], lessonId: string) => void;
  deleteEntries: (ids: string[]) => void;
  /** Merges all into the first id. */
  mergeMany: (ids: string[]) => void;

  startClass: (kind: SectionKind, title: string) => string;
  addSection: (kind: SectionKind, title: string) => void;
  selectSection: (sectionId: string) => void;
  addLine: (line: Partial<ClassLine>) => string;
  updateLine: (lineId: string, patch: Partial<ClassLine>) => void;
  removeLine: (lineId: string) => void;
  /** Put a deleted line back where it was (undo). */
  restoreLine: (sectionId: string, index: number, line: ClassLine) => void;
  markLookup: (lineId: string, word: string) => void;
  /** Edit a line of any class, finished or not (web class review). */
  updateClassLine: (classId: string, lineId: string, patch: Partial<ClassLine>) => void;
  addHeard: (kana: string) => void;
  updateSection: (sectionId: string, patch: Partial<ClassSection>) => void;
  deleteSection: (sectionId: string) => void;
  moveSection: (sectionId: string, dir: -1 | 1) => void;
  mergeSectionInto: (sectionId: string, intoId: string) => void;
  /** Ends the class and turns its content into study entries. */
  finishClass: (opts: { readingCards: boolean; extraGrammar?: string[] }) => void;
  leaveClass: () => void;
  /** Deletes a class (finished or not), every entry and card it created, and its lesson if that ends up empty. */
  deleteClass: (classId: string) => void;

  setSettings: (p: Partial<Settings>) => void;
  /** Fills entries saved before the dictionary was loaded (or while it lacked them). */
  reenrich: () => void;
};

export const SECTION_TYPES: { kind: SectionKind; jp: string; label: string }[] = [
  { kind: 'kanji', jp: '漢字', label: 'Kanji y vocabulario' },
  { kind: 'handout', jp: '例文', label: 'Frases de la hoja' },
  { kind: 'reading', jp: '読解', label: 'Lectura' },
  { kind: 'exercise', jp: '練習', label: 'Ejercicio' },
  { kind: 'vocabulary', jp: '語彙', label: 'Vocabulario' },
  { kind: 'grammar', jp: '文法', label: 'Gramática' },
  { kind: 'conversation', jp: '会話', label: 'Frases útiles' },
  { kind: 'listening', jp: '聞く', label: 'Escucha' },
  { kind: 'notes', jp: 'メモ', label: 'Notas' },
];
export const sectionMeta = (k: SectionKind) => SECTION_TYPES.find((s) => s.kind === k)!;

/** What usually comes next, used to pre-select the "Siguiente sección" dialog. */
export const NEXT_SUGGESTION: Partial<Record<SectionKind, SectionKind>> = {
  kanji: 'handout',
  handout: 'reading',
  reading: 'exercise',
  vocabulary: 'handout',
  grammar: 'exercise',
  exercise: 'conversation',
};

const defaultSettings: Settings = {
  furigana: 'unknown',
  hideReadingsInClass: true,
  dailyLimit: 50,
  font: 'gothic',
  level: 'N3',
  geminiModel: 'gemini-2.5-flash',
};

/** Fills reading, meanings, kanji and verb class from the bundled dictionary. */
function enrich(e: Entry): Entry {
  const w = findWord(plain(e.text));
  const kanji = e.type === 'kanji' ? [plain(e.text)] : kanjiIn(e.text);
  if (!w) return { ...e, kanji: e.kanji ?? kanji, enrichment: e.meanings.length ? 'complete' : 'queued' };
  return {
    ...e,
    text: /\{/.test(e.text) ? e.text : w.text,
    reading: e.reading ?? w.reading,
    meanings: e.meanings.length ? e.meanings : w.meanings,
    meaningsLang: e.meanings.length ? e.meaningsLang : w.lang === 'en' ? 'en' : undefined,
    pos: e.pos ?? w.pos,
    verbClass: e.verbClass ?? w.verbClass,
    kanji: e.kanji ?? kanji,
    enrichment: 'complete',
  };
}

const updateActive = (s: State, fn: (c: ClassSession) => ClassSession): Partial<State> => ({
  classes: s.classes.map((c) => (c.id === s.activeClassId ? fn(c) : c)),
});

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      hydrated: false,
      notebooks: [],
      lessons: [],
      entries: [],
      cards: {},
      reviewLog: [],
      classes: [],
      settings: defaultSettings,
      explanations: {},
      explainQueue: [],

      saveExplanation: (key, e) => set((s) => ({ explanations: { ...s.explanations, [key]: e } })),
      queueExplanation: (text, context) =>
        set((s) => (s.explainQueue.some((q) => q.text === text && q.context === context) ? s : { explainQueue: [...s.explainQueue, { text, context }] })),
      dequeueExplanation: (text, context) =>
        set((s) => ({ explainQueue: s.explainQueue.filter((q) => !(q.text === text && q.context === context)) })),

      createNotebook: (name) => set((s) => ({ notebooks: [...s.notebooks, { id: uid('nb'), name: name.trim() || 'Mi curso' }] })),

      loadSample: () => {
        const { notebook, lessons, entries, classSession } = sampleData();
        const cards: Record<string, Card> = {};
        const now = new Date();
        for (const e of entries) {
          let c = newCard(now);
          if (e.status === 'learning') c = gradeCard(gradeCard(c, 3, now), 3, now);
          cards[e.id] = { ...c, due: now };
        }
        set((s) => ({ notebooks: [notebook], lessons, entries, cards, classes: [...s.classes.filter((c) => c.id !== classSession.id), classSession] }));
      },

      resetAll: () =>
        set({ notebooks: [], lessons: [], entries: [], cards: {}, reviewLog: [], classes: [], activeClassId: undefined }),

      ensureTodayLesson: () => {
        const s = get();
        const now = new Date();
        let nb = s.notebooks[0];
        if (!nb) {
          nb = { id: uid('nb'), name: 'Mi curso' };
          set({ notebooks: [nb] });
        }
        const mine = s.lessons.filter((l) => l.notebookId === nb.id).sort((a, b) => b.number - a.number);
        const today = mine.find((l) => sameDay(new Date(l.date), now));
        if (today) return today.id;
        const lesson: Lesson = { id: uid('l'), notebookId: nb.id, number: (mine[0]?.number ?? 0) + 1, date: now.toISOString() };
        set((st) => ({ lessons: [...st.lessons, lesson] }));
        return lesson.id;
      },

      addEntry: (p) => {
        const lessonId = p.lessonId ?? get().ensureTodayLesson();
        const text = p.text.trim();
        // Duplicate merge: saving the same word twice keeps one entry with both contexts.
        const dup = get().entries.find((e) => e.type === p.type && plain(e.text) === plain(text));
        if (dup) {
          get().updateEntry(dup.id, {
            examples: [...dup.examples, ...(p.examples ?? [])],
            lookedUp: dup.lookedUp || p.lookedUp,
            unsure: dup.unsure || p.unsure,
          });
          return dup.id;
        }
        const entry = enrich({
          id: uid('e'),
          meanings: [],
          examples: [],
          status: 'new',
          createdAt: new Date().toISOString(),
          ...p,
          text,
          lessonId,
        });
        set((s) => ({ entries: [...s.entries, entry], cards: { ...s.cards, [entry.id]: newCard() } }));
        return entry.id;
      },

      updateEntry: (id, patch) =>
        set((s) => ({
          entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch, editedAt: new Date().toISOString() } : e)),
        })),

      deleteEntry: (id) =>
        set((s) => {
          const cards = { ...s.cards };
          delete cards[id];
          return { entries: s.entries.filter((e) => e.id !== id), cards };
        }),

      mergeEntries: (intoId, fromId) => {
        const s = get();
        const into = s.entries.find((e) => e.id === intoId);
        const from = s.entries.find((e) => e.id === fromId);
        if (!into || !from) return;
        get().updateEntry(intoId, {
          examples: [...into.examples, ...from.examples],
          notes: [into.notes, from.notes].filter(Boolean).join('\n') || undefined,
          meanings: Array.from(new Set([...into.meanings, ...from.meanings])),
          tags: Array.from(new Set([...(into.tags ?? []), ...(from.tags ?? [])])),
        });
        get().deleteEntry(fromId);
      },

      gradeEntry: (id, value) =>
        set((s) => {
          const card = gradeCard(s.cards[id] ?? newCard(), value);
          return {
            cards: { ...s.cards, [id]: card },
            entries: s.entries.map((e) => (e.id === id ? { ...e, status: statusFromCard(card) } : e)),
            reviewLog: [...s.reviewLog, { entryId: id, rating: value, at: new Date().toISOString() }],
          };
        }),

      tagEntries: (ids, tag) => {
        const t = tag.trim().toLowerCase();
        if (!t) return;
        set((s) => ({ entries: s.entries.map((e) => (ids.includes(e.id) ? { ...e, tags: Array.from(new Set([...(e.tags ?? []), t])) } : e)) }));
      },
      untagEntry: (id, tag) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, tags: (e.tags ?? []).filter((x) => x !== tag) } : e)) })),
      moveEntries: (ids, lessonId) => set((s) => ({ entries: s.entries.map((e) => (ids.includes(e.id) ? { ...e, lessonId } : e)) })),
      deleteEntries: (ids) =>
        set((s) => {
          const cards = { ...s.cards };
          ids.forEach((id) => delete cards[id]);
          return { entries: s.entries.filter((e) => !ids.includes(e.id)), cards };
        }),
      mergeMany: (ids) => {
        const [into, ...rest] = ids;
        rest.forEach((id) => get().mergeEntries(into, id));
      },

      startClass: (kind, title) => {
        const lessonId = get().ensureTodayLesson();
        const section: ClassSection = { id: uid('s'), kind, title, lines: [] };
        const session: ClassSession = {
          id: uid('c'),
          lessonId,
          startedAt: new Date().toISOString(),
          sections: [section],
          currentSectionId: section.id,
        };
        set((s) => ({ classes: [...s.classes, session], activeClassId: session.id }));
        return session.id;
      },

      addSection: (kind, title) =>
        set((s) =>
          updateActive(s, (c) => {
            const section: ClassSection = { id: uid('s'), kind, title, lines: [] };
            return { ...c, sections: [...c.sections, section], currentSectionId: section.id };
          }),
        ),

      selectSection: (sectionId) => set((s) => updateActive(s, (c) => ({ ...c, currentSectionId: sectionId }))),

      addLine: (line) => {
        const id = uid('ln');
        set((s) =>
          updateActive(s, (c) => ({
            ...c,
            sections: c.sections.map((sec) =>
              sec.id === c.currentSectionId
                ? { ...sec, lines: [...sec.lines, { id, text: '', createdAt: new Date().toISOString(), ...line }] }
                : sec,
            ),
          })),
        );
        return id;
      },

      updateLine: (lineId, patch) =>
        set((s) =>
          updateActive(s, (c) => ({
            ...c,
            sections: c.sections.map((sec) => ({
              ...sec,
              lines: sec.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
            })),
          })),
        ),

      removeLine: (lineId) =>
        set((s) =>
          updateActive(s, (c) => ({
            ...c,
            sections: c.sections.map((sec) => ({ ...sec, lines: sec.lines.filter((l) => l.id !== lineId) })),
          })),
        ),

      restoreLine: (sectionId, index, line) =>
        set((s) =>
          updateActive(s, (c) => ({
            ...c,
            sections: c.sections.map((sec) =>
              sec.id === sectionId ? { ...sec, lines: [...sec.lines.slice(0, index), line, ...sec.lines.slice(index)] } : sec,
            ),
          })),
        ),

      updateClassLine: (classId, lineId, patch) =>
        set((s) => ({
          classes: s.classes.map((c) =>
            c.id !== classId
              ? c
              : { ...c, sections: c.sections.map((sec) => ({ ...sec, lines: sec.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)) })) },
          ),
        })),

      markLookup: (lineId, word) =>
        set((s) =>
          updateActive(s, (c) => ({
            ...c,
            sections: c.sections.map((sec) => ({
              ...sec,
              lines: sec.lines.map((l) =>
                l.id === lineId ? { ...l, lookups: Array.from(new Set([...(l.lookups ?? []), word])) } : l,
              ),
            })),
          })),
        ),

      addHeard: (kana) =>
        set((s) =>
          updateActive(s, (c) => ({
            ...c,
            sections: c.sections.map((sec) =>
              sec.id === c.currentSectionId ? { ...sec, heard: [...(sec.heard ?? []), kana] } : sec,
            ),
          })),
        ),

      updateSection: (sectionId, patch) =>
        set((s) =>
          updateActive(s, (c) => ({
            ...c,
            sections: c.sections.map((sec) => (sec.id === sectionId ? { ...sec, ...patch } : sec)),
          })),
        ),

      deleteSection: (sectionId) =>
        set((s) =>
          updateActive(s, (c) => {
            const sections = c.sections.filter((sec) => sec.id !== sectionId);
            return {
              ...c,
              sections,
              currentSectionId: c.currentSectionId === sectionId ? sections[sections.length - 1]?.id : c.currentSectionId,
            };
          }),
        ),

      moveSection: (sectionId, dir) =>
        set((s) =>
          updateActive(s, (c) => {
            const i = c.sections.findIndex((x) => x.id === sectionId);
            const j = i + dir;
            if (i < 0 || j < 0 || j >= c.sections.length) return c;
            const sections = [...c.sections];
            [sections[i], sections[j]] = [sections[j], sections[i]];
            return { ...c, sections };
          }),
        ),

      mergeSectionInto: (sectionId, intoId) =>
        set((s) =>
          updateActive(s, (c) => {
            const from = c.sections.find((x) => x.id === sectionId);
            if (!from) return c;
            return {
              ...c,
              sections: c.sections
                .filter((x) => x.id !== sectionId)
                .map((x) =>
                  x.id === intoId
                    ? { ...x, lines: [...x.lines, ...from.lines], heard: [...(x.heard ?? []), ...(from.heard ?? [])] }
                    : x,
                ),
              currentSectionId: c.currentSectionId === sectionId ? intoId : c.currentSectionId,
            };
          }),
        ),

      finishClass: ({ readingCards, extraGrammar }) => {
        const s = get();
        const session = s.classes.find((c) => c.id === s.activeClassId);
        if (!session) return;
        const add = get().addEntry;
        for (const sec of session.sections) {
          for (const line of sec.lines) {
            if (line.pendingInk && !line.text) {
              // Unrecognized ink goes to the inbox with its strokes kept.
              add({ type: 'note', text: '（手書き）', unsure: true, lessonId: session.lessonId, sectionId: sec.id, ink: line.ink, confidence: 0, meanings: [] });
              continue;
            }
            const text = line.text.trim();
            if (!text) continue;
            const doubtful = (line.doubts?.length ?? 0) > 0;
            const unsure = line.unsure || undefined;
            if (sec.kind === 'kanji' || sec.kind === 'vocabulary') {
              for (const token of text.split(/[\s、,・]+/).filter(Boolean)) {
                const single = Array.from(token).length === 1 && /[㐀-鿿]/.test(token);
                const doubt = doubtful && single ? line.doubts?.find((d) => d.candidates.includes(token)) : undefined;
                add({ type: single ? 'kanji' : 'word', text: token, lessonId: session.lessonId, sectionId: sec.id, ink: line.ink, confidence: doubtful ? 0.5 : undefined, candidates: doubt?.candidates, unsure });
              }
            } else if (sec.kind === 'grammar') {
              add({ type: 'grammar', text, lessonId: session.lessonId, sectionId: sec.id, unsure });
            } else if (sec.kind === 'notes') {
              add({ type: 'note', text, lessonId: session.lessonId, sectionId: sec.id, meanings: [], unsure });
            } else if (sec.kind === 'conversation') {
              add({ type: 'expression', text, lessonId: session.lessonId, sectionId: sec.id, unsure });
            } else if (readingCards || sec.kind !== 'handout') {
              add({ type: 'sentence', text, lessonId: session.lessonId, sectionId: sec.id, ink: line.ink, unsure });
            }
            // Sentences also become examples of the words they contain.
            for (const e of get().entries) {
              if ((e.type === 'word' || e.type === 'grammar') && e.lessonId === session.lessonId && text.includes(plain(e.text).replace(/^〜/, ''))) {
                if (!e.examples.some((x) => plain(x.jp) === plain(text))) {
                  get().updateEntry(e.id, { examples: [...e.examples, { jp: text, source: 'class' }] });
                }
              }
            }
            for (const w of line.lookups ?? []) {
              // Saved in dictionary form: a word looked up as 発表された becomes 発表する.
              add({ type: 'word', text: findWord(w)?.text ?? w, lessonId: session.lessonId, sectionId: sec.id, lookedUp: true, examples: [{ jp: text, source: 'class' }] });
            }
          }
          for (const kana of sec.heard ?? []) {
            add({ type: 'word', text: kana, lessonId: session.lessonId, sectionId: sec.id, unsure: true, notes: 'Oído en clase' });
          }
        }
        for (const g of extraGrammar ?? []) add({ type: 'grammar', text: g, lessonId: session.lessonId });
        set((st) => ({
          classes: st.classes.map((c) => (c.id === session.id ? { ...c, endedAt: new Date().toISOString() } : c)),
          activeClassId: undefined,
        }));
      },

      leaveClass: () => set({}),

      deleteClass: (classId) =>
        set((s) => {
          const cls = s.classes.find((c) => c.id === classId);
          if (!cls) return {};
          const sectionIds = new Set(cls.sections.map((x) => x.id));
          const gone = new Set(s.entries.filter((e) => e.sectionId && sectionIds.has(e.sectionId)).map((e) => e.id));
          const cards = { ...s.cards };
          gone.forEach((id) => delete cards[id]);
          const entries = s.entries.filter((e) => !gone.has(e.id));
          const classes = s.classes.filter((c) => c.id !== classId);
          // The lesson the class created goes too when nothing else is left in it.
          const lessonEmpty = !entries.some((e) => e.lessonId === cls.lessonId) && !classes.some((c) => c.lessonId === cls.lessonId);
          return {
            entries,
            cards,
            classes,
            lessons: lessonEmpty ? s.lessons.filter((l) => l.id !== cls.lessonId) : s.lessons,
            activeClassId: s.activeClassId === classId ? undefined : s.activeClassId,
          };
        }),

      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      reenrich: () =>
        set((s) => {
          let changed = false;
          const entries = s.entries.map((e) => {
            if (e.type === 'note' || (e.meanings.length && e.enrichment !== 'queued')) return e;
            const next = enrich({ ...e, meanings: e.meanings });
            if (next.meanings.length && next.enrichment === 'complete') {
              changed = true;
              return next;
            }
            return e;
          });
          return changed ? { entries } : s;
        }),
    }),
    {
      name: 'nihongo-script',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: ({ hydrated, ...rest }) => rest,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, settings: { ...defaultSettings, ...(p.settings ?? {}) } };
      },
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);

/* ---------- selectors ---------- */

export const activeClass = (s: State) => s.classes.find((c) => c.id === s.activeClassId);

export function dueEntryIds(s: Pick<State, 'cards' | 'entries' | 'settings'>, now = new Date()) {
  return s.entries
    .filter((e) => e.type !== 'note' && s.cards[e.id] && dueOf(s.cards[e.id]) <= now)
    .sort((a, b) => dueOf(s.cards[a.id]).getTime() - dueOf(s.cards[b.id]).getTime())
    .slice(0, s.settings.dailyLimit)
    .map((e) => e.id);
}

/** Inbox: low-confidence recognitions and items marked unsure. */
export const inboxEntries = (s: Pick<State, 'entries'>) =>
  s.entries.filter((e) => (e.confidence !== undefined && e.confidence < 0.6) || e.unsure);

export const latestLesson = (s: Pick<State, 'lessons'>) => [...s.lessons].sort((a, b) => +new Date(b.date) - +new Date(a.date))[0];

export const entriesOfLesson = (s: Pick<State, 'entries'>, lessonId: string) =>
  s.entries.filter((e) => e.lessonId === lessonId).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));

export const newStroke = (): Stroke => [];
