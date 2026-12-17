import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { LookupHint, NextHint, ClassIntro, useClassHints } from '@/components/ClassHints';
import { ExplainSheet } from '@/components/ExplainSheet';
import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Menu } from '@/components/Menu';
import { DeleteClassDialog } from '@/components/DeleteClassDialog';
import { SectionDialog } from '@/components/SectionDialog';
import { Button, IconButton } from '@/components/ui';
import { findWord, getKanji, plain, wordsWithKanji } from '@/data/dictionary';
import { activeClass, NEXT_SUGGESTION, sectionMeta, useStore } from '@/data/store';
import type { ClassLine, ClassSection, Entry, SectionKind } from '@/data/types';
import { shortDate, time, weekday } from '@/lib/format';
import { toMarkup } from '@/lib/furigana';
import { kanaToKanji } from '@/lib/kanaToKanji';
import { tokenIn, tokenize } from '@/lib/tokenize';
import { useOffline } from '@/lib/viewport';
import { goBack, navigate, replace } from '@/router';
import './class.css';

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

type Undo = { kind: 'deleted'; line: ClassLine; sectionId: string; index: number } | { kind: 'converted'; lineId: string; original: string };
const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;

/**
 * Class mode: a section-by-section notepad you type into (Gboard's handwriting keyboard works too).
 * - Write: the empty line at the end of the current section; Enter adds it and keeps you there.
 * - Look up: tap a kanji word (or select any part of a line); its reading and meaning show at the
 *   bottom and it goes to review.
 * - Edit: tap the line anywhere else (its kana or the empty space after it); Enter saves, clearing it
 *   deletes it (with Deshacer).
 */
export function ClassMode() {
  const { cls, entries, hideReadings, toKanji, lessons } = useStore(
    useShallow((s) => ({ cls: activeClass(s), entries: s.entries, hideReadings: s.settings.hideReadingsInClass, toKanji: s.settings.kanaToKanji !== false, lessons: s.lessons })),
  );
  const actions = useStore(
    useShallow((s) => ({
      addLine: s.addLine,
      updateLine: s.updateLine,
      removeLine: s.removeLine,
      restoreLine: s.restoreLine,
      markLookup: s.markLookup,
      selectSection: s.selectSection,
      addEntry: s.addEntry,
      addSection: s.addSection,
      setSettings: s.setSettings,
    })),
  );
  const offline = useOffline();
  const hints = useClassHints();
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [popover, setPopover] = useState<{ word: string; lineId: string; context: string } | null>(null);
  const [explain, setExplain] = useState<{ text: string; context: string } | null>(null);
  const [nextOpen, setNextOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  const learnedToday = useMemo(() => entries.filter((e) => cls && e.lessonId === cls.lessonId && (e.type === 'word' || e.type === 'kanji')).map((e) => plain(e.text)), [entries, cls]);
  const ownWords = useMemo(() => entries.filter((e) => e.type === 'word' || e.type === 'grammar').map((e) => e.text), [entries]);
  const ownPlain = useMemo(() => entries.filter((e) => e.type === 'word' || e.type === 'kanji').map((e) => plain(e.text)), [entries]);

  useEffect(() => {
    if (!cls) replace('/');
  }, [cls]);

  // Highlighting a word looks it up (long-press on the phone, drag or double-click with a mouse).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onSelect = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) return;
        // the selected text without any furigana (他ほか → 他)
        const frag = sel.getRangeAt(0).cloneContents();
        frag.querySelectorAll('rt, rp').forEach((n) => n.remove());
        const text = (frag.textContent ?? '').replace(/\s+/g, '').trim();
        const el = (sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement)?.closest<HTMLElement>('[data-line]');
        if (!el || !text || text.length > 40 || !JAPANESE.test(text)) return;
        const lineId = el.dataset.line!;
        useStore.getState().markLookup(lineId, text);
        setPopover({ word: text, lineId, context: el.dataset.text ?? text });
      }, 350);
    };
    document.addEventListener('selectionchange', onSelect);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('selectionchange', onSelect);
    };
  }, []);

  // "Línea borrada · Deshacer" disappears after a few seconds.
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);

  if (!cls) return null;
  const current = cls.sections.find((s) => s.id === cls.currentSectionId) ?? cls.sections[cls.sections.length - 1];
  const lessonNo = lessons.find((l) => l.id === cls.lessonId)?.number;
  const focusComposer = () => setTimeout(() => composer.current?.focus(), 30);
  const toEnd = () => setTimeout(() => composer.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30);

  const addLine = () => {
    const t = draft.trim();
    if (!t) return;
    // Words typed in hiragana go in kanji (わたしはがくせいです → 私は学生です), with Deshacer.
    const converted = toKanji ? kanaToKanji(t, ownPlain) : t;
    const id = actions.addLine({ text: converted });
    if (converted !== t) setUndo({ kind: 'converted', lineId: id, original: t });
    setDraft('');
    toEnd();
  };

  const remove = (sec: ClassSection, line: ClassLine) => {
    setUndo({ kind: 'deleted', line, sectionId: sec.id, index: sec.lines.findIndex((l) => l.id === line.id) });
    actions.removeLine(line.id);
    setEditing(null);
  };

  const saveEdit = (sec: ClassSection, line: ClassLine) => {
    if (!editing || editing.id !== line.id) return;
    const t = editing.text.trim();
    if (!t) remove(sec, line);
    else if (t !== line.text) actions.updateLine(line.id, { text: t, pendingInk: false, doubts: undefined, lookups: line.lookups?.filter((w) => t.includes(w)) });
    setEditing(null);
  };

  const pickSection = (id: string) => {
    actions.selectSection(id);
    setEditing(null);
    focusComposer();
  };

  return (
    <div className="class-mode">
      <header className="class-head">
        <IconButton icon="close" label="Salir (la clase sigue abierta)" onClick={() => replace('/')} />
        <div className="col grow" style={{ minWidth: 0 }}>
          <strong className="ellipsis">
            <span className="live-dot" aria-hidden="true" /> Lección {lessonNo}
          </strong>
          <span className="faint ellipsis" style={{ fontSize: 11 }}>
            desde {time(cls.startedAt)}
            {offline ? ' · sin conexión' : ''}
          </span>
        </div>
        <Menu
          align="right"
          options={[
            { label: 'Nueva sección', on: () => setNextOpen(true) },
            { label: hideReadings ? 'Mostrar las lecturas' : 'Ocultar las lecturas', on: () => actions.setSettings({ hideReadingsInClass: !hideReadings }) },
            { label: toKanji ? 'Dejar el hiragana como lo escribo' : 'Pasar a kanji lo escrito en hiragana', on: () => actions.setSettings({ kanaToKanji: !toKanji }) },
            { label: 'Eliminar la clase', on: () => setDeleting(true), danger: true },
          ]}
          trigger={(open, toggle) => <IconButton icon="more" label="Más opciones" active={open} onClick={toggle} />}
        />
        <Button label="Terminar" variant="primary" size="sm" onClick={() => navigate('/clase/fin')} />
      </header>

      <nav className="class-sections" aria-label="Secciones">
        <div className="scroll-x row grow" role="tablist" style={{ gap: 6 }}>
          {cls.sections.map((s) => {
            const on = s.id === current?.id;
            return (
              <button key={s.id} type="button" role="tab" aria-selected={on} className={on ? 'sec-tab on' : 'sec-tab'} onClick={() => pickSection(s.id)}>
                <span lang="ja">{sectionMeta(s.kind).jp}</span>
                <span className="t">{s.title.split(' · ')[0]}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="sec-next" aria-label="Nueva sección" onClick={() => setNextOpen(true)}>
          <Icon name="plus" size={16} />
          <span className="t">Sección</span>
        </button>
        {hints.seen.intro && !hints.seen.next && <NextHint onDone={() => hints.done('next')} />}
      </nav>

      <div className="class-page" ref={page}>
        {cls.sections.map((sec, si) => {
          const isCurrent = sec.id === current?.id;
          return (
            <section key={sec.id}>
              <button type="button" className={isCurrent ? 'sec-head on' : 'sec-head'} onClick={() => pickSection(sec.id)}>
                <span>
                  {si + 1} · {sec.title.toUpperCase()}
                </span>
                <span className={isSentenceKind(sec.kind) ? 'faint' : 'indigo'}>{isSentenceKind(sec.kind) ? 'toca un kanji para consultarlo' : summary(sec)}</span>
              </button>
              {sec.lines.map((line, li) => (
                <Fragment key={line.id}>
                  {editing?.id === line.id ? (
                    <LineEditor
                      value={editing.text}
                      unsure={!!line.unsure}
                      onChange={(text) => setEditing({ id: line.id, text })}
                      onSave={() => saveEdit(sec, line)}
                      onCancel={() => setEditing(null)}
                      onDoubt={() => actions.updateLine(line.id, { unsure: !line.unsure })}
                      onDelete={() => remove(sec, line)}
                    />
                  ) : (
                    <PageLine
                      line={line}
                      number={sec.kind === 'handout' ? li + 1 : undefined}
                      learned={isSentenceKind(sec.kind) ? learnedToday : []}
                      ownWords={ownWords}
                      hideReadings={hideReadings}
                      onEdit={() => {
                        if (window.getSelection()?.isCollapsed === false) return; // selecting to look up, not editing
                        setPopover(null);
                        setEditing({ id: line.id, text: plain(line.text) });
                      }}
                      onLookup={(word) => {
                        actions.markLookup(line.id, word);
                        setPopover({ word, lineId: line.id, context: plain(line.text) });
                      }}
                    />
                  )}
                  {/* First-run hint 2: looking up, under the first line of a handout or reading. */}
                  {li === 0 && isCurrent && isSentenceKind(sec.kind) && line.text && hints.seen.next && !hints.seen.lookup && <LookupHint onDone={() => hints.done('lookup')} />}
                </Fragment>
              ))}
              {sec.heard?.length ? (
                <div className="heard-line">
                  <span className="faint" style={{ fontSize: 11 }}>
                    Oído:
                  </span>
                  <span lang="ja">{sec.heard.join('、')}</span>
                </div>
              ) : null}
              {isCurrent ? (
                <div className="composer">
                  <textarea
                    ref={composer}
                    rows={1}
                    lang="ja"
                    enterKeyHint="enter"
                    aria-label={`Nueva línea en ${sec.title}`}
                    placeholder={sec.lines.length ? 'Siguiente línea…' : 'Escribe aquí…'}
                    value={draft}
                    autoFocus={hints.seen.intro}
                    onChange={(e) => setDraft(e.target.value)}
                    onFocus={() => setEditing(null)}
                    onKeyDown={(e) => {
                      // Enter adds the line (Gboard's Enter too); while composing kana it confirms the IME instead.
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        addLine();
                      }
                    }}
                  />
                  {draft.trim() && <IconButton icon="check" label="Añadir la línea" active size={40} onClick={addLine} />}
                </div>
              ) : null}
            </section>
          );
        })}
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
          onClose={() => {
            setPopover(null);
            window.getSelection()?.removeAllRanges();
          }}
          onSave={() => {
            actions.addEntry({ type: 'word', text: findWord(popover.word)?.text ?? popover.word, lookedUp: true, lessonId: cls.lessonId, sectionId: current?.id, examples: [{ jp: popover.context, source: 'class' }] });
            setPopover(null);
            window.getSelection()?.removeAllRanges();
          }}
          onExplain={() => {
            setExplain({ text: popover.word, context: popover.context });
            setPopover(null);
          }}
        />
      )}
      {undo && (
        <div className="undo-bar" role="status">
          <span className="grow">{undo.kind === 'deleted' ? 'Línea borrada' : 'Pasado a kanji'}</span>
          <button
            type="button"
            onClick={() => {
              if (undo.kind === 'deleted') actions.restoreLine(undo.sectionId, undo.index, undo.line);
              else actions.updateLine(undo.lineId, { text: undo.original });
              setUndo(null);
            }}
          >
            Deshacer
          </button>
        </div>
      )}

      {nextOpen && current && (
        <SectionDialog
          title="Nueva sección"
          subtitle={`Después de «${current.title}» (${current.lines.length} ${current.lines.length === 1 ? 'línea' : 'líneas'})`}
          initial={NEXT_SUGGESTION[current.kind] ?? 'notes'}
          hint="sugerida"
          confirmLabel="Empezar"
          onCancel={() => setNextOpen(false)}
          onConfirm={(kind, title) => {
            actions.addSection(kind, title);
            setNextOpen(false);
            focusComposer();
            toEnd();
          }}
        />
      )}
      {deleting && <DeleteClassDialog classId={cls.id} onCancel={() => setDeleting(false)} onDeleted={() => replace('/')} />}
      {explain && <ExplainSheet text={explain.text} context={explain.context} onClose={() => setExplain(null)} />}
      {!hints.seen.intro && (
        <ClassIntro
          onStart={() => {
            hints.done('intro');
            focusComposer();
          }}
        />
      )}
    </div>
  );
}

function summary(sec: ClassSection) {
  const text = sec.lines.map((l) => l.text).join('');
  const kanji = new Set(Array.from(text).filter((c) => /[㐀-鿿]/.test(c))).size;
  return sec.lines.length ? `${kanji} kanji · ${sec.lines.length} ${sec.lines.length === 1 ? 'línea' : 'líneas'}` : '';
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';

/** A written line: tap a kanji word to look it up, tap anywhere else to edit the line; selecting also looks up. */
function PageLine({
  line,
  number,
  learned,
  ownWords,
  hideReadings,
  onEdit,
  onLookup,
}: {
  line: ClassLine;
  number?: number;
  learned: string[];
  ownWords: string[];
  hideReadings: boolean;
  onEdit: () => void;
  onLookup: (word: string) => void;
}) {
  const text = plain(line.text);
  const tokens = useMemo(() => tokenize(text, ownWords), [text, ownWords]);
  const looked = (line.lookups?.length ?? 0) > 0;
  return (
    <div className="pline">
      <span className="margin">{looked && <span className="dot" aria-label="Consultado" style={{ background: 'var(--vermilion)' }} />}</span>
      <div className="ptext" lang="ja" data-line={line.id} data-text={text} onClick={onEdit}>
        {number ? `${CIRCLED[number - 1] ?? `${number}.`} ` : null}
        {!text ? (
          <span className="faint" lang="es" style={{ fontSize: 13 }}>
            línea sin texto · toca para escribirla
          </span>
        ) : (
          tokens.map((tk, i) => {
            if (!/[\u3400-\u9fff]/.test(tk.text)) return <span key={i}>{tk.text}</span>;
            const isLearned = tokenIn(tk, learned) || learned.some((w) => Array.from(w).length === 1 && tk.text.includes(w));
            const isLooked = tokenIn(tk, line.lookups) || tokenIn(tk, line.highlights);
            return (
              <span
                key={i}
                role="button"
                tabIndex={0}
                aria-label={`Consultar ${tk.text}`}
                className={['kw', isLearned && 'learned', isLooked && 'looked'].filter(Boolean).join(' ')}
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.getSelection()?.isCollapsed === false) return; // the highlight lookup handles it
                  onLookup(tk.text);
                }}
                onKeyDown={(e) => e.key === 'Enter' && (e.stopPropagation(), onLookup(tk.text))}
              >
                {/* readings shown only when "Mostrar las lecturas" is on */}
                {!hideReadings && tk.reading ? <Furigana text={toMarkup(tk.text, tk.reading)} size={18} color="var(--ink-soft)" /> : tk.text}
              </span>
            );
          })
        )}
        {line.unsure && <span className="unsure-mark">？</span>}
      </div>
    </div>
  );
}

/** Editing a line in place: Enter saves, Esc cancels; Duda and Borrar under it. */
function LineEditor({
  value,
  unsure,
  onChange,
  onSave,
  onCancel,
  onDoubt,
  onDelete,
}: {
  value: string;
  unsure: boolean;
  onChange: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
  onDoubt: () => void;
  onDelete: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div
      className="pline editing"
      ref={box}
      onBlur={(e) => {
        // Leaving the line (not to one of its own buttons) saves it.
        if (!box.current?.contains(e.relatedTarget as Node)) onSave();
      }}
    >
      <span className="margin" />
      <div className="col grow" style={{ gap: 8, minWidth: 0, padding: '6px 16px 4px 12px' }}>
        <textarea
          autoFocus
          rows={1}
          lang="ja"
          className="line-input"
          aria-label="Cambiar la línea"
          value={value}
          onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onSave();
            }
            if (e.key === 'Escape') onCancel();
          }}
        />
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className={unsure ? 'chip on' : 'chip'} aria-pressed={unsure} onClick={onDoubt}>
            ？ Duda
          </button>
          <button type="button" className="chip danger" onClick={onDelete}>
            Borrar
          </button>
          <span className="grow" />
          <Button label="Listo" variant="primary" size="xs" onClick={onSave} />
        </div>
      </div>
    </div>
  );
}

function LookupPopover({ word, onClose, onSave, onExplain }: { word: string; onClose: () => void; onSave: () => void; onExplain: () => void }) {
  const entries = useStore((st) => st.entries);
  const w = findWord(word);
  // 働いた shows the entry for 働く; 三年間 has no entry but still gets its reading.
  const conjugated = w && plain(w.text) !== word ? plain(w.text) : undefined;
  const counter = !w ? tokenize(word).find((t) => t.counter && t.text === word) : undefined;
  const others = (w?.readings ?? []).filter((r) => r !== w?.reading);
  const kanji = Array.from(new Set(Array.from(word).filter((c) => /[\u3400-\u9fff]/.test(c)))).slice(0, 3);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="lookup-pop" role="dialog" aria-label={`Consulta de ${word}`}>
      <div className="lookup-scroll">
        <div className="row" style={{ alignItems: 'flex-end', gap: 12 }}>
          <Furigana text={w?.text ?? (counter?.reading ? toMarkup(word, counter.reading) : word)} size={26} color="var(--paper)" rubyColor="var(--on-ink-muted)" />
          <span style={{ fontSize: 15, minWidth: 0 }}>{w ? w.meanings.slice(0, 3).join(', ') : counter ? 'número con contador' : 'No está en el diccionario incluido'}</span>
        </div>
        {conjugated ? (
          <span className="sub" lang="ja">
            {word}: forma de {conjugated}
          </span>
        ) : null}
        {others.length > 0 && (
          <span className="sub">
            También se lee{' '}
            <span lang="ja" style={{ color: 'var(--paper)' }}>
              {others.join('・')}
            </span>
          </span>
        )}
        {kanji.map((ch) => (
          <KanjiInfoRow key={ch} ch={ch} word={plain(w?.text ?? word)} own={entries} />
        ))}
      </div>
      <div className="row" style={{ gap: 6, paddingTop: 2 }}>
        <button type="button" className="save" onClick={onSave}>
          Guardar palabra
        </button>
        <button type="button" className="row" style={{ gap: 6 }} onClick={onExplain}>
          <Icon name="sparkle" size={14} /> Explicar
        </button>
        <button type="button" className="sub" style={{ marginLeft: 'auto' }} onClick={onClose}>
          Cerrar
        </button>
      </div>
      <span className="row" style={{ gap: 6, fontSize: 11, color: 'var(--vermilion-on-ink)' }}>
        <span className="dot" style={{ background: 'var(--vermilion-on-ink)' }} /> Consultado · irá a tu repaso
      </span>
    </div>
  );
}

/** One kanji of the looked-up word: its meaning, every on and kun reading, and words that use it (yours first). */
function KanjiInfoRow({ ch, word, own }: { ch: string; word: string; own: Entry[] }) {
  const k = getKanji(ch);
  const mine = own.filter((e) => (e.type === 'word' || e.type === 'expression') && plain(e.text).includes(ch) && plain(e.text) !== word).slice(0, 2);
  const seen = new Set([word, ...mine.map((e) => plain(e.text))]);
  const dict = wordsWithKanji(ch, 5)
    .filter((d) => !seen.has(plain(d.text)))
    .slice(0, 4 - mine.length);
  const examples = [...mine.map((e) => ({ text: e.text, reading: e.reading, meaning: e.meanings[0], mine: true })), ...dict.map((d) => ({ text: d.text, reading: d.reading, meaning: d.meanings[0], mine: false }))];
  return (
    <div className="kinfo">
      <span className="kch serif" lang="ja">
        {ch}
      </span>
      <div className="col grow" style={{ gap: 4, minWidth: 0 }}>
        <span style={{ fontSize: 14 }}>{k?.meaning ?? '—'}</span>
        {k && (k.on.length > 0 || k.kun.length > 0) && (
          <span className="sub" lang="ja">
            {k.on.length > 0 && (
              <>
                <span className="lbl" lang="es">
                  on
                </span>{' '}
                {k.on.join('・')}
              </>
            )}
            {k.on.length > 0 && k.kun.length > 0 ? '　' : null}
            {k.kun.length > 0 && (
              <>
                <span className="lbl" lang="es">
                  kun
                </span>{' '}
                {k.kun.join('・')}
              </>
            )}
          </span>
        )}
        {examples.map((x) => (
          <span key={plain(x.text)} className="kex">
            <span lang="ja">{plain(x.text)}</span>
            {x.reading ? (
              <span className="sub" lang="ja">
                {' '}
                {x.reading}
              </span>
            ) : null}
            <span className="sub"> · {x.meaning ?? ''}</span>
            {x.mine ? <span className="mine"> tuya</span> : null}
          </span>
        ))}
      </div>
    </div>
  );
}
