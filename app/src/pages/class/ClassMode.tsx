import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { LookupHint, NextHint, ClassIntro, useClassHints } from '@/components/ClassHints';
import { ExplainSheet } from '@/components/ExplainSheet';
import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { DrawPad, InkThumb } from '@/components/Ink';
import { DeleteClassDialog } from '@/components/DeleteClassDialog';
import { SectionDialog } from '@/components/SectionDialog';
import { Button, IconButton } from '@/components/ui';
import { findByReading, findWord, plain } from '@/data/dictionary';
import { activeClass, NEXT_SUGGESTION, sectionMeta, useStore } from '@/data/store';
import type { ClassLine, ClassSection, SectionKind, Stroke } from '@/data/types';
import { shortDate, time, weekday } from '@/lib/format';
import { toMarkup } from '@/lib/furigana';
import { loadTemplates } from '@/lib/recognize';
import { LOW_CONFIDENCE, recognizer } from '@/lib/recognizer';
import { tokenIn, tokenize } from '@/lib/tokenize';
import { useOffline } from '@/lib/viewport';
import { goBack, navigate, replace } from '@/router';
import './class.css';

type Tool = 'pen' | 'marker' | 'eraser' | 'lasso';
/** After this pause the word being written converts. */
const IDLE_MS = 1200;
const LONG_MS = 350;
const isSentenceKind = (k: SectionKind) => k === 'handout' || k === 'reading';

/** "Empezar la clase de hoy": the first section. Suggests what the last class started with. */
export function StartClass() {
  const { lastFirst, nextNumber, startClass, active } = useStore(
    useShallow((s) => {
      const done = s.classes.filter((c) => c.endedAt);
      const last = done[done.length - 1];
      const latest = [...s.lessons].sort((a, b) => b.number - a.number)[0];
      const today = latest && new Date(latest.date).toDateString() === new Date().toDateString();
      return {
        lastFirst: last?.sections[0]?.kind as SectionKind | undefined,
        nextNumber: today ? latest.number : (latest?.number ?? 0) + 1,
        startClass: s.startClass,
        active: !!s.activeClassId,
      };
    }),
  );
  useEffect(() => {
    if (active) replace('/clase');
  }, [active]);
  const now = new Date().toISOString();
  return (
    <div className="class-blank">
      <SectionDialog
        title="Clase de hoy"
        subtitle={`Lección ${nextNumber} · ${weekday(now)} ${shortDate(now)} · ¿con qué empezáis?`}
        initial={lastFirst ?? 'kanji'}
        hint={lastFirst ? 'como la última vez' : undefined}
        confirmLabel="Empezar clase"
        onCancel={() => goBack('/')}
        onConfirm={(kind, title) => {
          startClass(kind, title);
          replace('/clase');
        }}
      />
    </div>
  );
}

/**
 * Class mode: a section-by-section smart notepad. You draw with a finger, pen or mouse;
 * the page shows typed text only. Readings are hidden; press and hold a word (right-click
 * on a computer) to look it up — looked-up words get a mark and go to review.
 */
export function ClassMode() {
  const { cls, entries, hideReadings, lessons } = useStore(useShallow((s) => ({ cls: activeClass(s), entries: s.entries, hideReadings: s.settings.hideReadingsInClass, lessons: s.lessons })));
  const actions = useStore(
    useShallow((s) => ({
      addLine: s.addLine,
      updateLine: s.updateLine,
      removeLine: s.removeLine,
      markLookup: s.markLookup,
      selectSection: s.selectSection,
      addEntry: s.addEntry,
      addHeard: s.addHeard,
      addSection: s.addSection,
    })),
  );
  const offline = useOffline();
  const hints = useClassHints();
  const [tool, setTool] = useState<Tool>('pen');
  const [recognizing, setRecognizing] = useState(false);
  const [ink, setInk] = useState<Stroke[]>([]);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [heardMode, setHeardMode] = useState(false);
  const [popover, setPopover] = useState<{ word: string; context: string } | null>(null);
  const [inkLine, setInkLine] = useState<ClassLine | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [explain, setExplain] = useState<{ text: string; context: string } | null>(null);
  const [nextOpen, setNextOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [undoStack, setUndoStack] = useState<{ line: ClassLine; sectionId: string }[]>([]);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const page = useRef<HTMLDivElement>(null);

  const learnedToday = useMemo(() => entries.filter((e) => cls && e.lessonId === cls.lessonId && (e.type === 'word' || e.type === 'kanji')).map((e) => plain(e.text)), [entries, cls]);
  const ownWords = useMemo(() => entries.filter((e) => e.type === 'word' || e.type === 'grammar').map((e) => e.text), [entries]);

  useEffect(() => () => void (idle.current && clearTimeout(idle.current)), []);
  useEffect(() => {
    void loadTemplates(); // warm up the recognizer while the class starts
  }, []);
  useEffect(() => {
    if (!cls) replace('/');
  }, [cls]);

  if (!cls) return null;
  const current = cls.sections.find((s) => s.id === cls.currentSectionId) ?? cls.sections[cls.sections.length - 1];
  const isConversation = current?.kind === 'conversation';
  const lessonNo = lessons.find((l) => l.id === cls.lessonId)?.number;
  const toEnd = () => setTimeout(() => page.current?.scrollTo({ top: page.current.scrollHeight, behavior: 'smooth' }), 50);

  /* ----- writing ----- */
  const commitInk = async (strokes: Stroke[]) => {
    if (idle.current) clearTimeout(idle.current);
    if (!strokes.length) return;
    setInk([]);
    setRecognizing(true);
    const cands = await recognizer()
      .recognize(strokes, { lessonWords: learnedToday })
      .catch(() => null);
    setRecognizing(false);
    if (cands && cands.length) {
      const best = cands[0];
      // Uncertain characters get a dashed red underline; clicking shows the alternatives.
      const doubts = (best.chars ?? [])
        .map((c, index) => (c.score < LOW_CONFIDENCE && c.alternatives.length ? { index, candidates: [c.text, ...c.alternatives] } : null))
        .filter((d): d is { index: number; candidates: string[] } => !!d);
      actions.addLine({ text: best.text, ink: strokes, doubts: doubts.length ? doubts : undefined });
    } else actions.addLine({ text: '', ink: strokes, pendingInk: true });
    toEnd();
  };

  const onStrokeEnd = (strokes: Stroke[]) => {
    if (idle.current) clearTimeout(idle.current);
    if (tool !== 'pen') return;
    idle.current = setTimeout(() => commitInk(strokes), IDLE_MS);
  };

  const submitTyped = () => {
    const t = typed.trim();
    if (!t) return;
    if (heardMode) actions.addHeard(t);
    else if (inkLine) {
      actions.updateLine(inkLine.id, { text: t, pendingInk: false });
      setInkLine(null);
    } else actions.addLine({ text: t });
    setTyped('');
    toEnd();
  };

  const undo = () => {
    if (ink.length) return setInk(ink.slice(0, -1));
    const last = undoStack[undoStack.length - 1];
    if (last) {
      // Restore a deleted line.
      actions.selectSection(last.sectionId);
      actions.addLine(last.line);
      setUndoStack(undoStack.slice(0, -1));
      return;
    }
    const l = current?.lines[current.lines.length - 1];
    if (l) actions.removeLine(l.id);
  };

  const deleteLine = (l: ClassLine, sectionId = current!.id) => {
    setUndoStack((u) => [...u, { line: l, sectionId }]);
    actions.removeLine(l.id);
  };

  const markDoubt = () => {
    const l = current?.lines[current.lines.length - 1];
    if (l) actions.updateLine(l.id, { unsure: !l.unsure });
  };

  const onWord = (sec: ClassSection, line: ClassLine, word: string, long: boolean) => {
    if (tool === 'eraser') return deleteLine(line, sec.id);
    if (tool === 'lasso') return setSelected((s) => (s.includes(line.id) ? s.filter((x) => x !== line.id) : [...s, line.id]));
    if (tool === 'marker') {
      actions.updateLine(line.id, { highlights: Array.from(new Set([...(line.highlights ?? []), word])) });
      setPopover({ word, context: line.text });
      return;
    }
    if (long) {
      actions.markLookup(line.id, word);
      setPopover({ word, context: line.text });
    }
  };

  const pickTool = (t: Tool) => {
    setTool(t);
    setTyping(false);
    setInkLine(null);
  };

  return (
    <div className="class-mode">
      <header className="class-head">
        <span className="live-dot" aria-hidden="true" />
        <div className="col grow" style={{ minWidth: 0 }}>
          <strong>Lección {lessonNo} · clase de hoy</strong>
          <span className="faint" style={{ fontSize: 11 }}>
            desde {time(cls.startedAt)} · {offline ? 'sin conexión · se guarda en este dispositivo' : hideReadings ? 'lecturas ocultas' : 'lecturas visibles'}
          </span>
        </div>
        <Button label="Terminar" variant="primary" size="xs" onClick={() => navigate('/clase/fin')} />
        <IconButton icon="trash" label="Eliminar la clase" color="var(--text-2)" onClick={() => setDeleting(true)} />
        <IconButton icon="close" label="Salir sin terminar" onClick={() => replace('/')} />
      </header>

      <nav className="class-sections" aria-label="Secciones">
        <div className="scroll-x row grow" role="tablist" style={{ gap: 6 }}>
          {cls.sections.map((s) => {
            const on = s.id === current?.id;
            return (
              <button key={s.id} type="button" role="tab" aria-selected={on} aria-label={s.title} className={on ? 'sec-tab on' : 'sec-tab'} onClick={() => actions.selectSection(s.id)}>
                <span lang="ja">{sectionMeta(s.kind).jp}</span>
                {on ? ` ${s.title.split(' · ')[0].replace('Kanji y vocabulario', 'Kanji').replace('Frases de la hoja', 'Frases')}` : ''}
                {!on && s.lines.length > 0 && <Icon name="check" size={12} color="var(--indigo)" strokeWidth={1.6} />}
              </button>
            );
          })}
        </div>
        <button type="button" className="sec-next" onClick={() => setNextOpen(true)}>
          Siguiente <Icon name="chevron" size={14} />
        </button>
        {hints.seen.intro && !hints.seen.next && <NextHint onDone={() => hints.done('next')} />}
      </nav>

      <div className="class-page" ref={page}>
        {cls.sections.map((sec, si) => (
          <section key={sec.id}>
            <button type="button" className={sec.id === current?.id ? 'sec-head on' : 'sec-head'} onClick={() => actions.selectSection(sec.id)}>
              <span>
                {si + 1} · {sec.title.toUpperCase()}
              </span>
              <span className={isSentenceKind(sec.kind) ? 'faint' : 'indigo'}>{isSentenceKind(sec.kind) ? 'mantén pulsado para consultar' : summary(sec)}</span>
            </button>
            {sec.lines.map((line, li) => (
              <Fragment key={line.id}>
                <PageLine
                  line={line}
                  number={sec.kind === 'handout' ? li + 1 : undefined}
                  learned={isSentenceKind(sec.kind) ? learnedToday : []}
                  ownWords={ownWords}
                  hideReadings={hideReadings}
                  selected={selected.includes(line.id)}
                  onWord={(w, long) => onWord(sec, line, w, long)}
                  onInk={() => {
                    setInkLine(line);
                    setTyping(true);
                  }}
                  onDoubt={(index, cand) => {
                    const chars = Array.from(plain(line.text));
                    chars[index] = cand;
                    const rest = line.doubts?.filter((d) => d.index !== index);
                    actions.updateLine(line.id, { text: chars.join(''), doubts: rest?.length ? rest : undefined });
                  }}
                  onRedraw={() => actions.removeLine(line.id)}
                  onLater={() => actions.updateLine(line.id, { unsure: true })}
                />
                {/* First-run hint 2: press and hold, under the first line of a handout or reading. */}
                {li === 0 && sec.id === current?.id && isSentenceKind(sec.kind) && line.text && hints.seen.next && !hints.seen.lookup && <LookupHint onDone={() => hints.done('lookup')} />}
              </Fragment>
            ))}
            {sec.heard?.length ? (
              <div className="heard-line">
                <span className="faint" style={{ fontSize: 11 }}>
                  Oído:
                </span>
                {sec.heard.map((h, i) => (
                  <HeardChip key={i} kana={h} />
                ))}
              </div>
            ) : null}
            {sec.id === current?.id && (
              <button type="button" className="sec-end" onClick={() => setNextOpen(true)}>
                <span>Terminar «{sec.title.split(' · ')[0]}» · siguiente sección</span>
              </button>
            )}
          </section>
        ))}
        <div className="class-legend" aria-hidden="true">
          <span>
            <i className="learned" /> aprendido hoy
          </span>
          <span>
            <i className="looked" /> consultado
          </span>
        </div>
      </div>

      {popover && (
        <LookupPopover
          word={popover.word}
          onClose={() => setPopover(null)}
          onSave={() => {
            actions.addEntry({ type: 'word', text: findWord(popover.word)?.text ?? popover.word, lookedUp: true, lessonId: cls.lessonId, sectionId: current?.id, examples: [{ jp: popover.context, source: 'class' }] });
            setPopover(null);
          }}
          onExplain={() => {
            setExplain({ text: popover.word, context: popover.context });
            setPopover(null);
          }}
        />
      )}

      {/* Writing zone: only the word being written shows as ink */}
      {!typing && (tool === 'pen' || tool === 'eraser') && (
        <div className="write-zone">
          <DrawPad
            strokes={ink}
            onChange={setInk}
            onStrokeEnd={onStrokeEnd}
            erase={tool === 'eraser'}
            className="grow"
            guide={
              <div className="write-guide">
                {recognizing && <span>Reconociendo…</span>}
                {ink.length === 0 && !recognizing && <span>{isConversation ? 'Escribe aquí · usa «Oído» para lo que oyes en kana' : 'Escribe aquí · se convierte al parar'}</span>}
                <i />
              </div>
            }
          />
          {ink.length > 0 && (
            <div className="write-done">
              <Button label="Listo" variant="primary" size="xs" onClick={() => commitInk(ink)} />
            </div>
          )}
        </div>
      )}

      {typing && (
        <div className="type-zone">
          {inkLine?.ink && (
            <div className="row" style={{ gap: 10 }}>
              <span className="ink-chip">
                <InkThumb strokes={inkLine.ink} width={62} height={34} />
              </span>
              <span className="muted" style={{ fontSize: 12 }}>
                Teclea lo que escribiste (Gboard a mano funciona aquí)
              </span>
            </div>
          )}
          <form
            className="row"
            style={{ gap: 8 }}
            onSubmit={(e) => {
              e.preventDefault();
              submitTyped();
            }}
          >
            {isConversation && (
              <button type="button" className={heardMode ? 'chip on' : 'chip'} aria-pressed={heardMode} style={{ height: 44 }} onClick={() => setHeardMode((v) => !v)}>
                Oído
              </button>
            )}
            <input
              autoFocus
              lang="ja"
              className="field strong grow"
              aria-label={heardMode ? 'Palabra oída, en kana' : 'Teclear una línea'}
              placeholder={heardMode ? 'Lo que oíste, en kana' : 'Teclea una línea'}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              style={{ fontSize: 17 }}
            />
            <IconButton icon="check" label="Añadir línea" active onClick={submitTyped} />
          </form>
        </div>
      )}

      {selected.length > 0 && (
        <div className="select-bar">
          <span className="muted grow" style={{ fontSize: 12 }}>
            {selected.length} {selected.length === 1 ? 'línea seleccionada' : 'líneas seleccionadas'}
          </span>
          <Button
            label="Explicar"
            icon="sparkle"
            size="sm"
            onClick={() => {
              const text = cls.sections
                .flatMap((s) => s.lines)
                .filter((l) => selected.includes(l.id))
                .map((l) => l.text)
                .join(' ');
              setExplain({ text, context: text });
              setSelected([]);
            }}
          />
          <Button
            label="Borrar"
            variant="danger"
            size="sm"
            onClick={() => {
              for (const s of cls.sections) for (const l of s.lines) if (selected.includes(l.id)) deleteLine(l, s.id);
              setSelected([]);
            }}
          />
        </div>
      )}

      <div className="tools" role="toolbar" aria-label="Herramientas">
        <IconButton icon="pen" label="Pluma" active={tool === 'pen' && !typing} onClick={() => pickTool('pen')} />
        <IconButton icon="marker" label="Rotulador: resaltar para explicar" active={tool === 'marker'} onClick={() => pickTool('marker')} />
        <IconButton icon="eraser" label="Borrador" active={tool === 'eraser'} onClick={() => pickTool('eraser')} />
        <IconButton icon="lasso" label="Lazo: seleccionar" active={tool === 'lasso'} onClick={() => pickTool('lasso')} />
        <IconButton icon="doubt" label="Marcar duda en la última línea" color="var(--vermilion)" onClick={markDoubt} />
        <IconButton
          icon="keyboard"
          label="Teclear"
          active={typing}
          onClick={() => {
            setTyping((v) => !v);
            setInkLine(null);
            setHeardMode(false);
          }}
        />
        <IconButton icon="undo" label="Deshacer" onClick={undo} />
      </div>

      {nextOpen && current && (
        <SectionDialog
          title="Siguiente sección"
          subtitle={`Termina «${current.title}» (${current.lines.length} ${current.lines.length === 1 ? 'línea' : 'líneas'}) y empieza otra`}
          initial={NEXT_SUGGESTION[current.kind] ?? 'notes'}
          hint="sugerida"
          confirmLabel="Empezar sección"
          onCancel={() => setNextOpen(false)}
          onConfirm={(kind, title) => {
            actions.addSection(kind, title);
            setNextOpen(false);
            toEnd();
          }}
          onFinish={() => {
            setNextOpen(false);
            navigate('/clase/fin');
          }}
        />
      )}
      {deleting && <DeleteClassDialog classId={cls.id} onCancel={() => setDeleting(false)} onDeleted={() => replace('/')} />}
      {explain && <ExplainSheet text={explain.text} context={explain.context} onClose={() => setExplain(null)} />}
      {!hints.seen.intro && <ClassIntro onStart={() => hints.done('intro')} />}
    </div>
  );
}

function summary(sec: ClassSection) {
  const text = sec.lines.map((l) => l.text).join('');
  const kanji = new Set(Array.from(text).filter((c) => /[㐀-鿿]/.test(c))).size;
  return sec.lines.length ? `${kanji} kanji · ${sec.lines.length} ${sec.lines.length === 1 ? 'línea' : 'líneas'}` : '';
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';

/** Click, plus press-and-hold (touch / pen) or right-click (mouse) for the "long" action. */
function usePress(onPress: (long: boolean) => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    onPointerDown: (e: RPointerEvent) => {
      if (e.button !== 0) return;
      fired.current = false;
      clear();
      timer.current = setTimeout(() => {
        fired.current = true;
        onPress(true);
      }, LONG_MS);
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onClick: () => {
      if (!fired.current) onPress(false);
      fired.current = false;
    },
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      clear();
      fired.current = false;
      onPress(true);
    },
  };
}

function Word({ text, className, onWord }: { text: string; className?: string; onWord: (word: string, long: boolean) => void }) {
  const press = usePress((long) => onWord(text, long));
  return (
    <span role="button" tabIndex={0} className={['w', className].filter(Boolean).join(' ')} onKeyDown={(e) => e.key === 'Enter' && onWord(text, true)} {...press}>
      {text}
    </span>
  );
}

function PageLine({
  line,
  number,
  learned,
  ownWords,
  hideReadings,
  selected,
  onWord,
  onInk,
  onDoubt,
  onRedraw,
  onLater,
}: {
  line: ClassLine;
  number?: number;
  learned: string[];
  ownWords: string[];
  hideReadings: boolean;
  selected: boolean;
  onWord: (word: string, long: boolean) => void;
  onInk: () => void;
  onDoubt: (index: number, cand: string) => void;
  onRedraw: () => void;
  onLater: () => void;
}) {
  const [doubtOpen, setDoubtOpen] = useState<number | null>(null);
  const doubtAt = (i: number) => line.doubts?.find((d) => d.index === i);
  const tokens = useMemo(() => tokenize(plain(line.text), ownWords), [line.text, ownWords]);
  const looked = (line.lookups?.length ?? 0) > 0;
  const prefix = number ? `${CIRCLED[number - 1] ?? `${number}.`} ` : '';
  const open = doubtOpen !== null ? doubtAt(doubtOpen) : undefined;

  return (
    <div className={selected ? 'pline sel' : 'pline'}>
      <span className="margin">{looked && <span className="dot" aria-label="Consultado" style={{ background: 'var(--vermilion)' }} />}</span>
      <div className="ptext" lang="ja">
        {line.pendingInk ? (
          <button type="button" className="pending" aria-label="Escritura sin reconocer. Toca para teclearla" onClick={onInk}>
            <span className="pending-ink">
              <InkThumb strokes={line.ink ?? []} width={84} height={30} />
            </span>
            <span lang="es">sin reconocer · toca para teclear o irá a la bandeja</span>
          </button>
        ) : (
          <>
            {prefix}
            {line.doubts?.length ? (
              Array.from(plain(line.text)).map((ch, i) =>
                doubtAt(i) ? (
                  <button key={i} type="button" className="doubt-ch" aria-label={`${ch}: kanji dudoso, ver alternativas`} onClick={() => setDoubtOpen(doubtOpen === i ? null : i)}>
                    {ch}
                  </button>
                ) : (
                  <span key={i}>{ch}</span>
                ),
              )
            ) : hideReadings || !/\{/.test(line.text) ? (
              tokens.map((tk, i) => {
                if (!/[㐀-鿿]/.test(tk.text)) return <Word key={i} text={tk.text} onWord={onWord} />;
                const isLearned = tokenIn(tk, learned) || learned.some((w) => Array.from(w).length === 1 && tk.text.includes(w));
                const isLooked = tokenIn(tk, line.lookups) || tokenIn(tk, line.highlights);
                return <Word key={i} text={tk.text} className={[isLearned && 'learned', isLooked && 'looked'].filter(Boolean).join(' ')} onWord={onWord} />;
              })
            ) : (
              <Furigana text={line.text} size={18} color="var(--ink-soft)" />
            )}
            {line.unsure && <span className="unsure-mark">？</span>}
          </>
        )}
      </div>
      {line.doubts?.length && !line.unsure ? <IconButton icon="doubt" label="Ver alternativas" color="var(--vermilion)" size={36} onClick={() => setDoubtOpen(doubtOpen === null ? line.doubts![0].index : null)} /> : null}
      {open && doubtOpen !== null && (
        <div className="doubt-pop" role="dialog" aria-label="Alternativas">
          <div className="row" style={{ gap: 10 }}>
            {line.ink && (
              <span className="cand-ink">
                <InkThumb strokes={line.ink} width={36} height={36} />
              </span>
            )}
            {open.candidates.map((c, i) => (
              <button
                key={c}
                type="button"
                className={i === 0 ? 'cand-ch first' : 'cand-ch'}
                lang="ja"
                aria-label={`Elegir ${c}`}
                onClick={() => {
                  onDoubt(doubtOpen, c);
                  setDoubtOpen(null);
                }}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Button
              label="Redibujar"
              icon="redraw"
              size="sm"
              className="grow"
              onClick={() => {
                setDoubtOpen(null);
                onRedraw();
              }}
            />
            <Button
              label="Después"
              icon="later"
              size="sm"
              className="grow"
              onClick={() => {
                setDoubtOpen(null);
                onLater();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function HeardChip({ kana }: { kana: string }) {
  const [open, setOpen] = useState(false);
  const guess = useMemo(() => {
    const w = findByReading(kana);
    return w ? plain(w.text) : null;
  }, [kana]);
  return (
    <button type="button" className="heard-chip" lang="ja" aria-label={`${kana}. Ver kanji probable`} onClick={() => setOpen((v) => !v)}>
      {open ? (guess ? `${kana} → ${guess}` : `${kana} · sin propuesta`) : kana}
    </button>
  );
}

function LookupPopover({ word, onClose, onSave, onExplain }: { word: string; onClose: () => void; onSave: () => void; onExplain: () => void }) {
  const w = findWord(word);
  // 働いた shows the entry for 働く; 三年間 has no entry but still gets its reading.
  const conjugated = w && plain(w.text) !== word ? plain(w.text) : undefined;
  const counter = !w ? tokenize(word).find((t) => t.counter && t.text === word) : undefined;
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="lookup-pop" role="dialog" aria-label={`Consulta de ${word}`}>
      <div className="row" style={{ alignItems: 'flex-end', gap: 12 }}>
        <Furigana text={w?.text ?? (counter?.reading ? toMarkup(word, counter.reading) : word)} size={26} color="var(--paper)" rubyColor="var(--on-ink-muted)" />
        <span style={{ fontSize: 15 }}>{w ? w.meanings.join(', ') : counter ? 'número con contador' : 'No está en el diccionario incluido'}</span>
      </div>
      {conjugated ? (
        <span className="sub" lang="ja">
          {word}: forma de {conjugated}
        </span>
      ) : null}
      {w?.note || w?.pos ? <span className="sub">{w.note ?? w.pos}</span> : null}
      <div className="row" style={{ gap: 6, paddingTop: 2 }}>
        <button type="button" className="save" onClick={onSave}>
          Guardar palabra
        </button>
        <button type="button" className="row" style={{ gap: 6 }} onClick={onExplain}>
          <Icon name="sparkle" size={14} /> Explicar
        </button>
        <button type="button" className="sub" style={{ marginLeft: 'auto' }} onClick={onClose}>
          Ocultar
        </button>
      </div>
      <span className="row" style={{ gap: 6, fontSize: 11, color: 'var(--vermilion-on-ink)' }}>
        <span className="dot" style={{ background: 'var(--vermilion-on-ink)' }} /> Consultado · irá a tu repaso
      </span>
    </div>
  );
}
