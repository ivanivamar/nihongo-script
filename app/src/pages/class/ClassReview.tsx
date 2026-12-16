import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { DeleteClassDialog } from '@/components/DeleteClassDialog';
import { ExplainSheet } from '@/components/ExplainSheet';
import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, IconButton, Toggle } from '@/components/ui';
import { findWord, plain, useDictionary } from '@/data/dictionary';
import { sectionMeta, useStore } from '@/data/store';
import type { ClassLine, ClassSection, ClassSession, Entry } from '@/data/types';
import { shortDate, time } from '@/lib/format';
import { toMarkup } from '@/lib/furigana';
import { tokenIn, tokenize } from '@/lib/tokenize';
import { useIsPhone } from '@/lib/viewport';
import { href, navigate, replace } from '@/router';
import './class.css';
import './review-class.css';

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const isKanji = (s: string) => /[㐀-鿿]/.test(s);
const readable = (sec: ClassSection) => sec.kind === 'handout' || sec.kind === 'reading';
type Item = { line: ClassLine; sec: ClassSection; number?: number };

/**
 * Class review on a computer: the class notebook as written, and the selected line on the
 * right with hidden readings, translation, its words and grammar, and a reading-card switch.
 * Phones get the lesson page instead.
 */
export function ClassReviewPage({ id }: { id: string }) {
  const phone = useIsPhone();
  const cls = useStore((s) => s.classes.find((c) => c.id === id));
  useEffect(() => {
    if (!cls) replace('/');
    else if (phone) replace(`/leccion/${cls.lessonId}`);
  }, [cls, phone]);
  if (!cls || phone) return null;
  return <ClassReview cls={cls} />;
}

function ClassReview({ cls }: { cls: ClassSession }) {
  useDictionary();
  const { lesson, notebook, entries, hideDefault } = useStore(
    useShallow((s) => {
      const l = s.lessons.find((x) => x.id === cls.lessonId);
      return { lesson: l, notebook: s.notebooks.find((n) => n.id === l?.notebookId), entries: s.entries, hideDefault: s.settings.hideReadingsInClass };
    }),
  );
  const lessonEntries = useMemo(() => entries.filter((e) => e.lessonId === cls.lessonId), [entries, cls.lessonId]);
  const learned = useMemo(() => lessonEntries.filter((e) => e.type === 'word' || e.type === 'kanji').map((e) => plain(e.text)), [lessonEntries]);
  const ownWords = useMemo(() => entries.filter((e) => e.type === 'word' || e.type === 'grammar').map((e) => e.text), [entries]);

  // Every line in order, with its section and handout number.
  const lines = useMemo<Item[]>(
    () =>
      cls.sections.flatMap((sec) =>
        sec.lines
          .filter((l) => l.text.trim())
          .map((l, i) => ({ line: l, sec, number: sec.kind === 'handout' ? i + 1 : undefined })),
      ),
    [cls.sections],
  );
  const firstReadable = lines.find((x) => readable(x.sec)) ?? lines[0];
  const [selId, setSelId] = useState(firstReadable?.line.id);
  const sel = lines.find((x) => x.line.id === selId) ?? firstReadable;
  const [hide, setHide] = useState(hideDefault);
  const [reveal, setReveal] = useState(false);
  const [showTr, setShowTr] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [explain, setExplain] = useState<{ text: string; context: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const select = (id: string) => {
    setSelId(id);
    // A new line starts with readings and translation hidden again.
    setReveal(false);
    setShowTr(false);
    setEditing(null);
  };
  const move = (d: number) => {
    const i = lines.findIndex((x) => x.line.id === sel?.line.id);
    const next = lines[Math.max(0, Math.min(lines.length - 1, i + d))];
    if (next) select(next.line.id);
  };

  // J / K move, R readings, T translation, E edit.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (explain) return;
      const k = e.key.toLowerCase();
      if (k === 'j' || e.key === 'ArrowDown') move(1);
      else if (k === 'k' || e.key === 'ArrowUp') move(-1);
      else if (k === 'r') setReveal((v) => !v);
      else if (k === 't') setShowTr((v) => !v);
      else if (k === 'e' && sel) setEditing(plain(sel.line.text));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const sentenceIds = lessonEntries.filter((e) => e.type === 'sentence').map((e) => e.id);
  const lookups = cls.sections.reduce((n, s) => n + s.lines.reduce((m, l) => m + (l.lookups?.length ?? 0), 0), 0);
  const doubts = lessonEntries.filter((e) => e.unsure).length;
  const end = cls.endedAt ? `–${time(cls.endedAt)}` : ' · en curso';
  const isToday = new Date(cls.startedAt).toDateString() === new Date().toDateString();

  return (
    <div className="class-review">
      <div className="cr-head">
        <div className="col" style={{ gap: 2 }}>
          <a className="pg-crumb row" style={{ gap: 4 }} href={href('/', { lesson: cls.lessonId })}>
            {notebook?.name} <Icon name="chevron" size={14} /> Lección {lesson?.number}
          </a>
          <h1 className="title">
            {isToday ? 'Clase de hoy' : 'Clase'}{' '}
            <span className="muted" style={{ fontSize: 15 }}>
              · {shortDate(cls.startedAt)} · {time(cls.startedAt)}
              {end} · {cls.sections.length} {cls.sections.length === 1 ? 'sección' : 'secciones'}
            </span>
          </h1>
        </div>
        <div className="row wrap" style={{ marginLeft: 'auto', gap: 8 }}>
          <label className="pill-toggle" style={{ marginLeft: 0 }}>
            Lecturas ocultas
            <Toggle label="Lecturas ocultas" value={hide} onChange={setHide} />
          </label>
          <Button label="Hoja de estudio" size="sm" onClick={() => navigate(`/hoja/${cls.lessonId}`)} />
          <Button label="Leer las frases sin ayuda" variant="primary" size="sm" disabled={!sentenceIds.length} onClick={() => navigate('/leer', { ids: sentenceIds.join(',') })} />
          <IconButton icon="trash" label="Eliminar la clase" color="var(--text-2)" size={36} bordered onClick={() => setDeleting(true)} />
        </div>
      </div>

      <div className="cr-tabs" role="tablist">
        {cls.sections.map((sec) => {
          const on = sec.id === sel?.sec.id;
          const n = sec.lines.filter((l) => l.text.trim()).length;
          return (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={on}
              className={on ? 'on' : undefined}
              onClick={() => {
                const first = sec.lines.find((l) => l.text.trim());
                if (first) select(first.id);
                sectionRefs.current[sec.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              <span lang="ja">{sectionMeta(sec.kind).jp}</span> {sec.title} <span className="faint">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="cr-body">
        <div className="cr-notebook">
          <div className="notebook" aria-label="Cuaderno de la clase">
            {cls.sections.map((sec, si) => (
              <section
                key={sec.id}
                ref={(el) => {
                  sectionRefs.current[sec.id] = el;
                }}
              >
                <div className="nb-sec">
                  {si + 1} · {sec.title.toUpperCase()}
                </div>
                {sec.lines
                  .filter((l) => l.text.trim())
                  .map((l, i) => (
                    <NotebookLine
                      key={l.id}
                      line={l}
                      number={sec.kind === 'handout' ? i + 1 : undefined}
                      big={sec.kind === 'kanji' || sec.kind === 'vocabulary'}
                      learned={readable(sec) ? learned : []}
                      ownWords={ownWords}
                      selected={l.id === sel?.line.id}
                      onClick={() => select(l.id)}
                    />
                  ))}
              </section>
            ))}
          </div>
        </div>

        {sel && (
          <aside className="cr-panel" aria-label="Frase seleccionada">
            <LinePanel
              cls={cls}
              item={sel}
              learned={learned}
              ownWords={ownWords}
              lessonEntries={lessonEntries}
              entries={entries}
              hide={hide}
              reveal={reveal}
              onReveal={() => setReveal((v) => !v)}
              showTr={showTr}
              onShowTr={() => setShowTr((v) => !v)}
              editing={editing}
              setEditing={setEditing}
              onExplain={setExplain}
            />
            <div className="cr-stats">
              <Stat n={lessonEntries.filter((e) => e.status === 'new').length} label="tarjetas nuevas" />
              <Stat n={lookups} label={lookups === 1 ? 'consultada' : 'consultadas'} accent />
              <Stat n={sentenceIds.length} label="frases para leer" />
              <Stat n={doubts} label={doubts === 1 ? 'duda' : 'dudas'} accent />
            </div>
          </aside>
        )}
      </div>
      {explain && <ExplainSheet text={explain.text} context={explain.context} onClose={() => setExplain(null)} />}
      {deleting && <DeleteClassDialog classId={cls.id} onCancel={() => setDeleting(false)} onDeleted={() => replace('/')} />}
    </div>
  );
}

function Stat({ n, label, accent }: { n: number; label: string; accent?: boolean }) {
  return (
    <span className="muted" style={{ fontSize: 12 }}>
      <strong style={{ fontSize: 15, fontWeight: 400, color: accent && n ? 'var(--vermilion-dark)' : 'var(--ink)' }}>{n}</strong> {label}
    </span>
  );
}

/** One ruled line of the notebook: learned words dotted in indigo, looked-up words shaded. */
function NotebookLine({ line, number, big, learned, ownWords, selected, onClick }: { line: ClassLine; number?: number; big: boolean; learned: string[]; ownWords: string[]; selected: boolean; onClick: () => void }) {
  const text = plain(line.text);
  const tokens = useMemo(() => tokenize(text, ownWords), [text, ownWords]);
  return (
    <button type="button" aria-pressed={selected} className={['nb-line', selected && 'sel', big && 'big'].filter(Boolean).join(' ')} lang="ja" onClick={onClick}>
      {line.lookups?.length ? <span className="nb-dot" aria-label="Consultado en clase" /> : null}
      {line.unsure ? (
        <span className="nb-doubt">
          <Icon name="doubt" size={14} color="var(--vermilion)" />
        </span>
      ) : null}
      {number ? `${CIRCLED[number - 1] ?? `${number}.`} ` : null}
      {tokens.map((tk, i) => {
        if (!isKanji(tk.text)) return <span key={i}>{tk.text}</span>;
        const isLearned = tokenIn(tk, learned) || learned.some((w) => Array.from(w).length === 1 && tk.text.includes(w));
        const isLooked = tokenIn(tk, line.lookups);
        return (
          <span key={i} className={[isLearned && 'learned', isLooked && 'looked'].filter(Boolean).join(' ') || undefined}>
            {tk.text}
          </span>
        );
      })}
    </button>
  );
}

/** Right column: the line big, readings hidden until asked, translation, words, grammar, reading card. */
function LinePanel({
  cls,
  item,
  learned,
  ownWords,
  lessonEntries,
  entries,
  hide,
  reveal,
  onReveal,
  showTr,
  onShowTr,
  editing,
  setEditing,
  onExplain,
}: {
  cls: ClassSession;
  item: Item;
  learned: string[];
  ownWords: string[];
  lessonEntries: Entry[];
  entries: Entry[];
  hide: boolean;
  reveal: boolean;
  onReveal: () => void;
  showTr: boolean;
  onShowTr: () => void;
  editing: string | null;
  setEditing: (v: string | null) => void;
  onExplain: (x: { text: string; context: string }) => void;
}) {
  const { line, sec, number } = item;
  const text = plain(line.text);
  const tokens = useMemo(() => tokenize(text, ownWords), [text, ownWords]);
  const { updateClassLine, addEntry, deleteEntry } = useStore.getState();
  const lookups = line.lookups ?? [];
  const showAll = reveal || !hide;
  const sentenceEntry = lessonEntries.find((e) => e.type === 'sentence' && plain(e.text) === text);
  const translation = sentenceEntry?.meanings[0];

  const words = useMemo(() => {
    const seen = new Set<string>();
    return tokens.filter((t) => {
      if (!isKanji(t.text) || !t.known || t.counter || seen.has(t.text)) return false;
      seen.add(t.text);
      return true;
    });
  }, [tokens]);
  const grammar = lessonEntries.filter((e) => e.type === 'grammar' && text.includes(plain(e.text).replace(/^〜/, '').slice(0, 4)));

  const lookUp = (w: string) => {
    updateClassLine(cls.id, line.id, { lookups: Array.from(new Set([...lookups, w])) });
    const base = findWord(w);
    if (!entries.some((e) => plain(e.text) === plain(base?.text ?? w))) addEntry({ type: 'word', text: base?.text ?? w, lookedUp: true, lessonId: cls.lessonId, sectionId: sec.id, examples: [{ jp: text, source: 'class' }] });
  };
  const label = number ? `FRASE ${CIRCLED[number - 1] ?? number}` : 'LÍNEA';

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
        <span className="eyebrow ellipsis">
          {label} · {sec.title.toUpperCase()}
        </span>
        <span className="faint" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
          <kbd>K</kbd> anterior · <kbd>J</kbd> siguiente
        </span>
      </div>

      {editing !== null ? (
        <div className="col" style={{ gap: 10 }}>
          <textarea autoFocus className="field" lang="ja" aria-label="Texto de la línea" value={editing} onChange={(e) => setEditing(e.target.value)} style={{ fontSize: 20, minHeight: 96 }} />
          <div className="row" style={{ gap: 8 }}>
            <Button
              label="Guardar"
              variant="primary"
              size="sm"
              onClick={() => {
                const t = editing.trim();
                if (t) updateClassLine(cls.id, line.id, { text: t, doubts: undefined, lookups: lookups.filter((w) => t.includes(w)) });
                setEditing(null);
              }}
            />
            <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setEditing(null)} />
          </div>
        </div>
      ) : (
        <p className="cr-line" lang="ja">
          {tokens.map((tk, i) => {
            if (!isKanji(tk.text)) return <span key={i}>{tk.text}</span>;
            const reading = tk.reading ?? entries.find((e) => plain(e.text) === tk.text)?.reading;
            const looked = tokenIn(tk, lookups);
            const markup = reading ? toMarkup(tk.text, reading) : tk.text;
            return (
              <span key={i} className={looked ? 'looked' : undefined}>
                <Furigana text={markup} size={28} ruby={showAll || looked ? 'show' : 'tap'} rubyColor={looked ? 'var(--vermilion-dark)' : 'var(--text-3)'} />
              </span>
            );
          })}
        </p>
      )}

      <div className="row wrap" style={{ gap: 8 }}>
        <Button label={reveal ? 'Ocultar lecturas' : 'Revelar lecturas'} size="sm" trailing={<kbd>R</kbd>} onClick={onReveal} disabled={!hide} />
        <Button label={showTr ? 'Ocultar traducción' : 'Mostrar traducción'} size="sm" trailing={<kbd>T</kbd>} onClick={onShowTr} />
        <Button label="Corregir texto" variant="ghost" size="sm" trailing={<kbd>E</kbd>} onClick={() => setEditing(text)} />
      </div>

      {showTr ? (
        <div className="cr-tr">
          {translation ? (
            <p style={{ fontSize: 15, lineHeight: 1.5 }}>{translation}</p>
          ) : (
            <>
              <p className="muted" style={{ fontSize: 13 }}>
                No hay traducción guardada para esta línea.
              </p>
              <Button label="Explicar con IA" icon="sparkle" size="xs" style={{ alignSelf: 'flex-start' }} onClick={() => onExplain({ text, context: text })} />
            </>
          )}
        </div>
      ) : (
        <div className="cr-tr hidden">Traducción oculta — intenta leerla primero</div>
      )}

      {words.length > 0 && (
        <div>
          <p className="eyebrow" style={{ marginBottom: 6 }}>
            PALABRAS EN ESTA LÍNEA
          </p>
          {words.map((w) => {
            const base = w.lemma ?? w.text; // 確認していません is listed as 確認する
            const own = entries.find((e) => tokenIn(w, [plain(e.text)]));
            return (
              <WordRow
                key={w.text}
                word={base}
                reading={findWord(base)?.reading}
                looked={tokenIn(w, lookups)}
                learned={learned}
                inLesson={lessonEntries.some((e) => tokenIn(w, [plain(e.text)]))}
                anywhere={!!own}
                meaning={own?.meanings[0] ?? findWord(base)?.meanings[0]}
                onLookUp={() => lookUp(w.text)}
              />
            );
          })}
        </div>
      )}

      {grammar.length > 0 && (
        <div className="col" style={{ gap: 8 }}>
          <p className="eyebrow">GRAMÁTICA</p>
          <div className="row wrap" style={{ gap: 8 }}>
            {grammar.map((g) => (
              <button key={g.id} type="button" className={g.unsure ? 'gram-chip doubt' : 'gram-chip'} aria-label={`${plain(g.text)}: explicar`} onClick={() => onExplain({ text: plain(g.text), context: text })}>
                <span lang="ja">{plain(g.text)}</span>
                <span className="s">{g.unsure ? '· tu duda ·' : '·'}</span>
                <Icon name="sparkle" size={12} />
                <span className="s">explicar</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {readable(sec) && (
        <button
          type="button"
          role="checkbox"
          aria-checked={!!sentenceEntry}
          className="reading-card-opt"
          onClick={() => (sentenceEntry ? deleteEntry(sentenceEntry.id) : addEntry({ type: 'sentence', text, lessonId: cls.lessonId, sectionId: sec.id, unsure: line.unsure || undefined }))}
        >
          <span className={sentenceEntry ? 'box on' : 'box'} style={{ borderColor: 'var(--ink)' }}>
            {sentenceEntry && <Icon name="check" size={12} strokeWidth={2} />}
          </span>
          <span className="col" style={{ gap: 2 }}>
            <strong style={{ fontSize: 13, fontWeight: 400 }}>Tarjeta de lectura</strong>
            <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>
              Verás la frase sin furigana y la lees en voz alta antes de girarla.
            </span>
          </span>
        </button>
      )}
    </>
  );
}

function WordRow({ word, looked, learned, inLesson, anywhere, meaning, reading, onLookUp }: { word: string; looked: boolean; learned: string[]; inLesson: boolean; anywhere: boolean; meaning?: string; reading?: string; onLookUp: () => void }) {
  const learnedKanji = Array.from(word).find((c) => learned.includes(c));
  let status: { text: string; color: string; dot?: boolean };
  if (looked) status = { text: `consultado en clase${meaning ? ` · ${meaning}` : ''}`, color: 'var(--vermilion-dark)', dot: true };
  else if (inLesson && learned.includes(word)) status = { text: 'aprendido hoy', color: 'var(--indigo)' };
  else if (learnedKanji) status = { text: `contiene ${learnedKanji} · aprendido hoy`, color: 'var(--indigo)' };
  else if (anywhere) status = { text: 'ya está en tu cuaderno', color: 'var(--text-3)' };
  else status = { text: 'nueva para ti', color: 'var(--text-3)' };

  return (
    <div className="word-row">
      <span className="w">
        <Furigana text={looked && reading ? toMarkup(word, reading) : word} size={18} ruby={looked ? 'show' : 'hide'} rubyColor="var(--vermilion-dark)" />
      </span>
      <span className="row grow" style={{ gap: 6, fontSize: 12, color: status.color, minWidth: 0 }}>
        {status.dot && <span className="dot" style={{ background: status.color }} />}
        <span className="clamp2">{status.text}</span>
      </span>
      {anywhere ? (
        <span style={{ fontSize: 12, color: looked ? 'var(--indigo)' : 'var(--text-3)', whiteSpace: 'nowrap' }}>{looked ? 'en repaso' : 'ya es tarjeta'}</span>
      ) : (
        <Button label={looked ? 'Añadir al repaso' : 'Consultar'} size="xs" title={looked ? undefined : 'Muestra lectura y significado y la añade a tu repaso'} onClick={onLookUp} />
      )}
    </div>
  );
}
