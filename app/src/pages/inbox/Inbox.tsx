import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { InkThumb } from '@/components/Ink';
import { Button, EmptyState, Eyebrow, PageHeader } from '@/components/ui';
import { findWord, kanjiByChar, plain } from '@/data/dictionary';
import { inboxEntries, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { time } from '@/lib/format';
import { useIsPhone } from '@/lib/viewport';
import { goBack } from '@/router';
import './inbox.css';

const KEYS: [string[], string][] = [
  [['J', 'K'], 'mover'],
  [['Enter'], 'aceptar'],
  [['1–9'], 'elegir'],
  [['E'], 'corregir'],
  [['M'], 'fusionar'],
  [['Supr'], 'eliminar'],
];

/** Inbox: clean up low-confidence recognitions and "unsure" items after class. Keyboard-driven on desktop. */
export function Inbox() {
  const phone = useIsPhone();
  const entries = useStore(useShallow((s) => s.entries));
  const items = useMemo(() => inboxEntries({ entries }), [entries]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((e) => e.id === selectedId) ?? items[0];

  return (
    <div className="pg">
      {phone && <PageHeader title="Bandeja" onBack={() => goBack('/')} />}
      {items.length === 0 ? (
        <EmptyState glyph="済" title="Bandeja vacía" body="No queda nada por revisar de tus clases. Lo dudoso y lo que no se reconoció llegará aquí." />
      ) : (
        <div className="inbox">
          <aside className="inbox-list">
            {!phone && (
              <div className="inbox-head">
                <h1 className="title">Bandeja</h1>
                <p className="muted">{items.length} por revisar</p>
              </div>
            )}
            {items.map((e) => (
              <ItemRow key={e.id} entry={e} on={e.id === selected?.id} onClick={() => setSelectedId(e.id)} />
            ))}
            {!phone && (
              <div className="inbox-keys">
                {KEYS.map(([keys, label]) => (
                  <span key={label}>
                    {keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}{' '}
                    {label}
                  </span>
                ))}
              </div>
            )}
          </aside>
          {selected && <ItemReview key={selected.id} entry={selected} items={items} onSelect={setSelectedId} />}
        </div>
      )}
    </div>
  );
}

const isLow = (e: Entry) => e.confidence !== undefined && e.confidence < 0.6;

function ItemRow({ entry, on, onClick }: { entry: Entry; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className={on ? 'inbox-row on' : 'inbox-row'} aria-pressed={on} onClick={onClick}>
      <span className="thumb">{entry.ink?.length ? <InkThumb strokes={entry.ink} width={36} height={36} /> : <span lang="ja">{plain(entry.text).slice(0, 3)}</span>}</span>
      <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
        <span className="ellipsis" lang="ja" style={{ fontSize: 16 }}>
          {entry.candidates?.length ? entry.candidates.join(' · ') : plain(entry.text)}
        </span>
        <span style={{ fontSize: 12, color: 'var(--vermilion-dark)' }}>
          {isLow(entry) ? (entry.confidence ? `Confianza baja · ${Math.round(entry.confidence * 100)}%` : 'Sin reconocer') : 'Marcada como dudosa'}
        </span>
      </span>
      <span className="faint" style={{ fontSize: 11 }}>
        {time(entry.createdAt)}
      </span>
    </button>
  );
}

function ItemReview({ entry, items, onSelect }: { entry: Entry; items: Entry[]; onSelect: (id: string) => void }) {
  const phone = useIsPhone();
  const { updateEntry, deleteEntry, mergeEntries, entries } = useStore(
    useShallow((s) => ({ updateEntry: s.updateEntry, deleteEntry: s.deleteEntry, mergeEntries: s.mergeEntries, entries: s.entries })),
  );
  const candidates = entry.candidates?.length ? entry.candidates : [];
  const [pick, setPick] = useState(Math.max(0, candidates.indexOf(plain(entry.text))));
  const [fixing, setFixing] = useState(false);
  const [fix, setFix] = useState(plain(entry.text));
  const idx = items.findIndex((x) => x.id === entry.id);
  const next = items[idx + 1] ?? items[idx - 1];
  const chosen = fixing ? fix.trim() : (candidates[pick] ?? entry.text);
  const duplicate = entries.find((e) => e.id !== entry.id && plain(e.text) === plain(chosen));
  const low = isLow(entry);

  const accept = () => {
    if (!chosen) return;
    const w = findWord(plain(chosen));
    const k = kanjiByChar.get(plain(chosen));
    updateEntry(entry.id, {
      text: w?.text ?? chosen,
      meanings: w?.meanings ?? (k ? k.meaning.split(', ') : entry.meanings),
      reading: w?.reading ?? entry.reading,
      type: entry.type === 'note' && w ? 'word' : entry.type === 'note' && k ? 'kanji' : entry.type,
      confidence: undefined,
      candidates: undefined,
      unsure: false,
    });
    if (next) onSelect(next.id);
  };
  const remove = () => {
    deleteEntry(entry.id);
    if (next) onSelect(next.id);
  };
  const merge = () => {
    if (!duplicate) return;
    mergeEntries(duplicate.id, entry.id);
    if (next) onSelect(next.id);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Enter') accept();
        if (e.key === 'Escape') setFixing(false);
        return;
      }
      if (e.key === 'Enter') accept();
      else if (e.key === 'j') {
        if (items[idx + 1]) onSelect(items[idx + 1].id);
      } else if (e.key === 'k') {
        if (items[idx - 1]) onSelect(items[idx - 1].id);
      }
      else if (e.key === 'e') {
        e.preventDefault();
        setFixing(true);
      } else if (e.key === 'm') merge();
      else if (e.key === 'Delete' || e.key === 'Backspace') remove();
      else if (/^[1-9]$/.test(e.key) && candidates[Number(e.key) - 1]) setPick(Number(e.key) - 1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const lookalike = low && candidates.length > 1 && kanjiByChar.get(candidates[0])?.lookalikes?.some((l) => l.char === candidates[1]);

  return (
    <section className="inbox-detail">
      <div className="inbox-top">
        {entry.ink?.length ? (
          <div className="col inbox-ink-col" style={{ gap: 10 }}>
            <Eyebrow>TU TRAZO ORIGINAL · {time(entry.createdAt)}</Eyebrow>
            <div className="inbox-ink">
              <InkThumb strokes={entry.ink} width={phone ? 160 : 240} height={phone ? 160 : 240} strokeWidth={5} />
            </div>
          </div>
        ) : null}
        <div className="col grow" style={{ gap: 14, minWidth: 280 }}>
          {candidates.length ? (
            <>
              <Eyebrow>CANDIDATOS</Eyebrow>
              <div className="col" role="radiogroup" aria-label="Candidatos" style={{ gap: 10 }}>
                {candidates.map((c, i) => {
                  const k = kanjiByChar.get(c);
                  const w = findWord(c);
                  return (
                    <button key={c} type="button" role="radio" aria-checked={pick === i} className={pick === i ? 'cand on' : 'cand'} onClick={() => setPick(i)}>
                      {!phone && <kbd>{i + 1}</kbd>}
                      <span className="serif" lang="ja" style={{ fontSize: 48, lineHeight: 1.15 }}>
                        {c}
                      </span>
                      <span className="col grow" style={{ gap: 2, textAlign: 'left' }}>
                        <span style={{ fontSize: 16 }}>{k?.meaning ?? w?.meanings.join(', ') ?? '—'}</span>
                        {k && (
                          <span className="muted" lang="ja" style={{ fontSize: 12 }}>
                            {[...k.on, ...k.kun].join(' · ')}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              {lookalike && <p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>Son kanji que se confunden. Mira la longitud de las horizontales y el contexto de la frase en que lo oíste.</p>}
            </>
          ) : (
            <>
              <Eyebrow>{low ? 'SIN RECONOCER' : 'DUDOSA'}</Eyebrow>
              {entry.type === 'kanji' ? (
                <span className="serif" lang="ja" style={{ fontSize: 56 }}>
                  {plain(entry.text)}
                </span>
              ) : (
                <Furigana text={entry.text} size={32} weight={200} />
              )}
              <p style={{ fontSize: 15 }}>{entry.meanings.join(', ')}</p>
              {entry.notes ? <p style={{ fontSize: 13, color: 'var(--vermilion-dark)' }}>Nota: «{entry.notes}»</p> : null}
            </>
          )}
          {fixing && <input autoFocus aria-label="Corregir texto" className="field inbox-fix" lang="ja" value={fix} onChange={(e) => setFix(e.target.value)} />}
        </div>
      </div>
      <div className="inbox-actions">
        <Button
          label={candidates.length || fixing ? `Aceptar ${chosen}` : low ? 'Guardar corrección' : 'Quitar duda'}
          variant="primary"
          size="sm"
          onClick={accept}
          trailing={phone ? undefined : <kbd className="on-ink">Enter</kbd>}
        />
        <Button label="Corregir" size="sm" onClick={() => setFixing(true)} trailing={phone ? undefined : <kbd>E</kbd>} />
        {duplicate && <Button label={`Fusionar con ${plain(duplicate.text)}`} size="sm" onClick={merge} trailing={phone ? undefined : <kbd>M</kbd>} />}
        <Button label="Eliminar" variant="danger" size="sm" style={{ marginLeft: 'auto' }} onClick={remove} />
      </div>
      {next && next.id !== entry.id && (
        <button type="button" className="inbox-next" onClick={() => onSelect(next.id)}>
          <Eyebrow>SIGUIENTE</Eyebrow>
          <span lang="ja" style={{ fontSize: 20 }}>
            {plain(next.text)}
          </span>
          {next.notes ? <span className="muted" style={{ fontSize: 13 }}>Nota: «{next.notes}»</span> : null}
        </button>
      )}
    </section>
  );
}
