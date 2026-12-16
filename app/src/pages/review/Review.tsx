import { useEffect, useMemo, useRef, useState } from 'react';

import { Furigana } from '@/components/Furigana';
import { Button, EmptyState, Eyebrow, IconButton, TYPE_LABEL } from '@/components/ui';
import { plain } from '@/data/dictionary';
import { dueEntryIds, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { GRADES, intervalHints, newCard, type GradeValue } from '@/lib/srs';
import { useIsPhone } from '@/lib/viewport';
import { goBack, navigate, replace } from '@/router';
import './review.css';

type Result = { id: string; grade: GradeValue };

/** Which cards a session starts with: explicit ids, a lesson, a quick random mix, or what's due. */
function initialQueue(query: URLSearchParams): string[] {
  const s = useStore.getState();
  const ids = query.get('ids');
  if (ids) return ids.split(',').filter((id) => s.entries.some((e) => e.id === id));
  const lesson = query.get('lesson');
  const quick = query.get('quick');
  let list = s.entries.filter((e) => e.type !== 'note').map((e) => e.id);
  if (lesson) list = list.filter((id) => s.entries.find((e) => e.id === id)?.lessonId === lesson);
  else if (!quick) list = dueEntryIds(s);
  if (quick) list = [...list].sort(() => Math.random() - 0.5).slice(0, 12);
  return list;
}

/**
 * Spaced-repetition session (FSRS), an ordinary page under the top bar.
 * Desktop: Space flips, 1–4 grade, W writes the kanji, Esc leaves.
 */
export function Review({ query }: { query: URLSearchParams }) {
  const phone = useIsPhone();
  const gradeEntry = useStore((s) => s.gradeEntry);
  const startedAt = useRef(Date.now());

  // The queue is fixed when the session starts; "Otra vez" cards come back at the end.
  const [queue, setQueue] = useState<string[]>(() => initialQueue(query));
  const [total] = useState(queue.length);
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Result[]>([]);

  const entryId = queue[pos];
  const entry = useStore((s) => s.entries.find((e) => e.id === entryId));
  const card = useStore((s) => (entryId ? s.cards[entryId] : undefined));
  const hints = useMemo(() => intervalHints(card ?? newCard()), [card]);
  const done = pos >= queue.length;

  const grade = (g: GradeValue) => {
    if (!entryId || !flipped) return;
    gradeEntry(entryId, g);
    setResults((r) => [...r, { id: entryId, grade: g }]);
    if (g === 1) setQueue((q) => [...q, entryId]);
    setPos((p) => p + 1);
    setFlipped(false);
  };
  const exit = () => goBack('/repasar');

  const handler = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    handler.current = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') return exit();
      if (done) return;
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (['1', '2', '3', '4'].includes(e.key)) grade(Number(e.key) as GradeValue);
      else if (e.key.toLowerCase() === 'w' && entry?.kanji?.length) navigate('/escritura', { chars: entry.kanji.join('') });
    };
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => handler.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (total === 0) return <NothingDue onBack={exit} />;
  if (done) return <Summary results={results} minutes={Math.max(1, Math.round((Date.now() - startedAt.current) / 60000))} onDone={exit} />;

  const seen = new Set(results.map((r) => r.id)).size;
  const progress = Math.min(1, seen / total);

  return (
    <div className="pg review">
      <div className="review-top">
        {phone ? <IconButton icon="close" label="Terminar sesión" onClick={exit} /> : <h1 className="title">Repasar</h1>}
        <div className="review-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={seen}>
          <div style={{ width: `${progress * 100}%` }} />
        </div>
        <span className="muted" style={{ fontSize: 13 }}>
          {Math.min(pos + 1, queue.length)} / {queue.length}
        </span>
      </div>

      <div className="review-body">
        {entry && <ReviewCard entry={entry} flipped={flipped} onFlip={() => setFlipped(true)} />}
        <div className="review-actions">
          {flipped ? (
            <div className="grades">
              {GRADES.map((g) => (
                <button key={g.value} type="button" className={`grade g${g.value}`} aria-label={`${g.label}, vuelve en ${hints[g.value]}`} onClick={() => grade(g.value)}>
                  <span className="l">{g.label}</span>
                  <span className="h">
                    {!phone && <kbd>{g.key}</kbd>}
                    {hints[g.value]}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Button label="Mostrar respuesta" variant="primary" block className="tall" onClick={() => setFlipped(true)} trailing={phone ? undefined : <kbd className="on-ink">Espacio</kbd>} />
          )}
        </div>
        {!phone && (
          <p className="review-keys faint">
            <kbd>Espacio</kbd> girar tarjeta · <kbd>1</kbd>–<kbd>4</kbd> calificar · <kbd>W</kbd> practicar escritura · <kbd>Esc</kbd> salir
          </p>
        )}
      </div>
    </div>
  );
}

function ReviewCard({ entry, flipped, onFlip }: { entry: Entry; flipped: boolean; onFlip: () => void }) {
  const lesson = useStore((s) => s.lessons.find((l) => l.id === entry.lessonId));
  const phone = useIsPhone();
  const example = entry.examples.find((e) => e.es) ?? entry.examples[0];
  const isSentence = entry.type === 'sentence' || entry.type === 'expression';
  const big = phone ? (isSentence ? 26 : 72) : isSentence ? 40 : 88;
  return (
    <div className={flipped ? 'review-card' : 'review-card front'} role={flipped ? undefined : 'button'} tabIndex={flipped ? undefined : 0} aria-label={flipped ? undefined : 'Girar tarjeta'} onClick={flipped ? undefined : onFlip}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <Eyebrow>
          {TYPE_LABEL[entry.type].toUpperCase()}
          {lesson ? ` · LECCIÓN ${lesson.number}` : ''}
        </Eyebrow>
        {!phone && <Eyebrow>{flipped ? 'Reverso' : 'Anverso'}</Eyebrow>}
      </div>
      <div className="review-face">
        {entry.type === 'kanji' || (!flipped && !isSentence) ? (
          <span className="serif" lang="ja" style={{ fontSize: big, lineHeight: 1.5, fontWeight: 300 }}>
            {plain(entry.text)}
          </span>
        ) : (
          <Furigana text={flipped ? entry.text : plain(entry.text)} size={big} weight={200} serif={!isSentence} style={{ textAlign: 'center' }} />
        )}
        {flipped && (
          <>
            <hr className="review-rule" />
            <p style={{ fontSize: phone ? 22 : 20, textAlign: 'center' }}>{entry.meanings.join(', ') || '—'}</p>
            {entry.type === 'grammar' && entry.notes ? <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>{entry.notes}</p> : null}
          </>
        )}
      </div>
      {flipped && example && entry.type !== 'sentence' && (
        <div className="review-example">
          <Furigana text={example.jp} size={16} />
          {example.es ? <p className="muted" style={{ fontSize: 13 }}>{example.es}</p> : null}
        </div>
      )}
    </div>
  );
}

const BAR = ['var(--vermilion)', 'var(--grey)', 'var(--ink)', 'rgba(46,70,112,0.55)'];
const LABELS = ['Otra vez', 'Difícil', 'Bien', 'Fácil'];
const LABEL_COLORS = ['var(--vermilion-dark)', 'var(--ink)', 'var(--ink)', 'var(--indigo)'];

function Summary({ results, minutes, onDone }: { results: Result[]; minutes: number; onDone: () => void }) {
  const entries = useStore((s) => s.entries);
  const counts = [1, 2, 3, 4].map((g) => results.filter((r) => r.grade === g).length);
  const unique = new Set(results.map((r) => r.id)).size;
  const firstTry = results.filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i);
  const accuracy = firstTry.length ? Math.round((firstTry.filter((r) => r.grade > 1).length / firstTry.length) * 100) : 0;
  const failed = Array.from(new Set(results.filter((r) => r.grade === 1).map((r) => r.id)))
    .map((id) => entries.find((e) => e.id === id))
    .filter((e): e is Entry => !!e);
  const failedKanji = Array.from(new Set(failed.flatMap((e) => e.kanji ?? [])));
  const sum = results.length || 1;
  return (
    <div className="pg">
      <div className="review-summary">
        <div className="col" style={{ alignItems: 'center', gap: 6 }}>
          <span className="serif" style={{ fontSize: 64, lineHeight: 1.1 }}>
            済
          </span>
          <h1 className="title" style={{ fontSize: 26, marginTop: 12 }}>
            Sesión terminada
          </h1>
          <p className="muted" style={{ fontSize: 14 }}>
            お疲れ様です — buen trabajo.
          </p>
        </div>
        <div className="summary-stats">
          {(
            [
              [unique, 'tarjetas'],
              [`${accuracy}%`, 'acierto'],
              [minutes, 'minutos'],
            ] as const
          ).map(([v, l]) => (
            <div key={l}>
              <span className="v">{v}</span>
              <span className="faint">{l}</span>
            </div>
          ))}
        </div>
        <div className="col" style={{ gap: 12 }}>
          <div className="summary-bar" aria-label={LABELS.map((l, i) => `${l} ${counts[i]}`).join(', ')}>
            {counts.map((c, i) => (c ? <div key={i} style={{ width: `${(c / sum) * 100}%`, background: BAR[i] }} /> : null))}
          </div>
          <div className="row" style={{ gap: 0 }}>
            {counts.map((c, i) => (
              <div key={i} className="grow col" style={{ gap: 0, flexBasis: 0 }}>
                <span style={{ fontSize: 16, fontWeight: 400, color: LABEL_COLORS[i] }}>{c}</span>
                <span className="muted" style={{ fontSize: 12 }}>
                  {LABELS[i]}
                </span>
              </div>
            ))}
          </div>
        </div>
        {failed.length > 0 && (
          <div className="col" style={{ gap: 0 }}>
            <Eyebrow>VOLVERÁN PRONTO</Eyebrow>
            {failed.slice(0, 4).map((e) => (
              <div key={e.id} className="list-link" style={{ alignItems: 'center' }}>
                <span lang="ja" style={{ fontSize: 20 }}>
                  {plain(e.text)}
                </span>
                <span className="m">{e.meanings[0]}</span>
              </div>
            ))}
          </div>
        )}
        <div className="summary-actions">
          <Button label="Hecho" variant="primary" onClick={onDone} />
          {failedKanji.length > 0 && (
            <Button label={`Practicar ${failedKanji.length === 1 ? 'el fallo' : `los ${failedKanji.length} fallos`} a mano`} onClick={() => replace('/escritura', { chars: failedKanji.join('') })} />
          )}
        </div>
      </div>
    </div>
  );
}

function NothingDue({ onBack }: { onBack: () => void }) {
  const phone = useIsPhone();
  return (
    <div className="pg">
      {phone && (
        <div className="review-top">
          <IconButton icon="close" label="Cerrar" onClick={onBack} />
        </div>
      )}
      <EmptyState glyph="休" title="Nada para repasar hoy" body="Si te apetece, practica sin que cuente para el calendario.">
        <Button label="Escribir kanji de memoria" icon="pen" onClick={() => replace('/escritura')} />
        <Button label="Repaso rápido de 5 minutos" icon="cards" onClick={() => replace('/repaso', { quick: 1 })} />
      </EmptyState>
    </div>
  );
}
