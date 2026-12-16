import { useMemo, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Button, Chip, Eyebrow, PageHeader, Toggle } from '@/components/ui';
import { getKanji, kanjiIn, plain, useDictionary } from '@/data/dictionary';
import { latestLesson, useStore } from '@/data/store';
import { longDate } from '@/lib/format';
import { isNative } from '@/lib/platform';
import { useIsPhone } from '@/lib/viewport';
import { goBack } from '@/router';
import './sheets.css';

type Rows = 1 | 2 | 'page';
type Grid = 'cross' | 'diagonal' | 'none';
const PER_ROW = 10;

/** Kanji practice sheet: a grid with faint characters to trace, previewed before printing. */
export function PracticeSheet() {
  useDictionary();
  const phone = useIsPhone();
  const { entries, lessons, latest } = useStore(useShallow((s) => ({ entries: s.entries, lessons: s.lessons, latest: latestLesson(s) })));
  const [lessonId, setLessonId] = useState(latest?.id);
  const [withLooked, setWithLooked] = useState(false);
  const [off, setOff] = useState<string[]>([]);
  const [rows, setRows] = useState<Rows>(1);
  const [trace, setTrace] = useState(3);
  const [grid, setGrid] = useState<Grid>('cross');
  const [details, setDetails] = useState(true);
  const lesson = lessons.find((l) => l.id === lessonId);

  const candidates = useMemo(() => {
    const inLesson = entries.filter((e) => e.lessonId === lessonId && (e.type === 'kanji' || e.type === 'word') && (withLooked || !e.lookedUp));
    return Array.from(new Set(inLesson.flatMap((e) => (e.type === 'kanji' ? [plain(e.text)] : kanjiIn(e.text)))));
  }, [entries, lessonId, withLooked]);
  const chosen = candidates.filter((c) => !off.includes(c));
  const rowsFor = rows === 'page' ? Math.max(1, Math.floor(12 / Math.max(1, chosen.length))) : rows;

  const settings = (
    <aside className="practice-settings" data-print-hide>
      {!phone && (
        <div>
          <h1 className="title" style={{ fontSize: 24 }}>
            Hoja de práctica
          </h1>
          <p className="muted" style={{ fontSize: 13 }}>
            Para imprimir o guardar como PDF
          </p>
        </div>
      )}
      <Group title="LECCIÓN">
        <div className="row wrap" style={{ gap: 6 }}>
          {[...lessons]
            .sort((a, b) => b.number - a.number)
            .slice(0, 6)
            .map((l) => (
              <Chip
                key={l.id}
                label={`L${l.number}`}
                selected={l.id === lessonId}
                onClick={() => {
                  setLessonId(l.id);
                  setOff([]);
                }}
              />
            ))}
        </div>
      </Group>
      <Group title="KANJI">
        <div className="row wrap" style={{ gap: 6 }}>
          {candidates.map((c) => {
            const on = !off.includes(c);
            return (
              <button key={c} type="button" role="checkbox" aria-checked={on} aria-label={c} className={on ? 'pick on' : 'pick'} lang="ja" onClick={() => setOff(on ? [...off, c] : off.filter((x) => x !== c))}>
                {c}
              </button>
            );
          })}
          {candidates.length === 0 && (
            <span className="faint" style={{ fontSize: 13 }}>
              Esta lección no tiene kanji.
            </span>
          )}
        </div>
        <p className="faint" style={{ fontSize: 12 }}>
          {chosen.length} de {candidates.length} ·{' '}
          <button type="button" className="link-btn" style={{ fontSize: 12 }} onClick={() => setWithLooked(!withLooked)}>
            {withLooked ? '− sin los consultados en clase' : '+ consultados en clase'}
          </button>
        </p>
      </Group>
      <Group title="CASILLAS POR KANJI">
        <Seg
          options={[
            [1, '1 fila'],
            [2, '2 filas'],
            ['page', 'Página entera'],
          ]}
          value={rows}
          onChange={setRows}
        />
      </Group>
      <Group title="PARA CALCAR">
        <Seg
          options={[
            [0, '0'],
            [3, '3'],
            [6, '6'],
          ]}
          value={trace}
          onChange={setTrace}
        />
      </Group>
      <Group title="CUADRÍCULA">
        <Seg
          options={[
            ['cross', 'Cruz'],
            ['diagonal', 'Diagonales'],
            ['none', 'Ninguna'],
          ]}
          value={grid}
          onChange={setGrid}
        />
      </Group>
      <label className="row" style={{ gap: 10, fontSize: 14 }}>
        <Toggle label="Incluir lecturas y significado" value={details} onChange={setDetails} />
        Incluir lecturas y significado
      </label>
      {isNative ? (
        <p className="faint" style={{ fontSize: 12 }}>
          Para imprimir, abre esta hoja en el ordenador.
        </p>
      ) : (
        <Button label="Imprimir o guardar PDF" variant="primary" icon="print" disabled={!chosen.length} onClick={() => window.print()} />
      )}
    </aside>
  );

  return (
    <div className="pg">
      {phone && (
        <div data-print-hide>
          <PageHeader title="Hoja de práctica" onBack={() => goBack('/repasar')} />
        </div>
      )}
      <div className="pg-body practice-layout">
        {settings}
        <div className="practice-preview">
          <article className="practice-page">
            <header className="row wrap" style={{ justifyContent: 'space-between', gap: 8, paddingBottom: 10, borderBottom: '1px solid var(--ink)' }}>
              <span style={{ fontSize: 14 }}>{lesson ? `Lección ${lesson.number} · práctica de kanji` : 'Práctica de kanji'}</span>
              <span className="muted" style={{ fontSize: 12 }}>
                {lesson ? longDate(lesson.date) : ''} · nombre: ____________
              </span>
            </header>
            {chosen.map((c) => {
              const k = getKanji(c);
              return (
                <section key={c} className="col practice-kanji" style={{ gap: 6 }}>
                  {details && (
                    <p className="muted" lang="ja" style={{ fontSize: 12 }}>
                      {c}
                      {k ? ` · ${[k.on.slice(0, 2).join('・'), k.kun.slice(0, 2).join('・')].filter(Boolean).join(' / ')} · ${k.meaning.split(',')[0]} · ${k.strokes} trazos` : ''}
                    </p>
                  )}
                  {Array.from({ length: rowsFor }, (_, r) => (
                    <div key={r} className="pcells">
                      {Array.from({ length: PER_ROW }, (_, i) => (
                        <Cell key={i} ch={c} model={r === 0 && i === 0} trace={r === 0 && i > 0 && i <= trace} grid={grid} />
                      ))}
                    </div>
                  ))}
                </section>
              );
            })}
            <p className="faint" style={{ fontSize: 10, textAlign: 'right' }}>
              日本語 · Script
            </p>
          </article>
        </div>
      </div>
    </div>
  );
}

/** One practice square: model character, faint tracing character or empty, with guide lines. */
function Cell({ ch, model, trace, grid }: { ch: string; model: boolean; trace: boolean; grid: Grid }) {
  return (
    <div className="pcell">
      {grid !== 'none' && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {grid === 'cross' ? (
            <>
              <line x1="50" y1="0" x2="50" y2="100" />
              <line x1="0" y1="50" x2="100" y2="50" />
            </>
          ) : (
            <>
              <line x1="0" y1="0" x2="100" y2="100" />
              <line x1="100" y1="0" x2="0" y2="100" />
            </>
          )}
        </svg>
      )}
      {(model || trace) && (
        <span className={model ? 'ch' : 'ch trace'} lang="ja">
          {ch}
        </span>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="col" style={{ gap: 8 }}>
      <Eyebrow>{title}</Eyebrow>
      {children}
    </div>
  );
}

function Seg<V extends string | number>({ options, value, onChange }: { options: [V, string][]; value: V; onChange: (v: V) => void }) {
  return (
    <div className="row wrap" role="radiogroup" style={{ gap: 6 }}>
      {options.map(([v, l]) => (
        <Chip key={String(v)} label={l} selected={value === v} onClick={() => onChange(v)} />
      ))}
    </div>
  );
}
