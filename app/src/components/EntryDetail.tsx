import { useState } from 'react';

import { Furigana } from './Furigana';
import { InkThumb } from './Ink';
import { AIMarker, Button, Eyebrow, StatusText, Toggle } from './ui';
import { kanjiByChar, plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { conjugate } from '@/lib/conjugate';
import { href } from '@/router';

const SOURCE_LABEL = { dictionary: 'Diccionario', ai: 'IA', mine: 'Tuyo', teacher: 'Profesora', class: 'De la clase' } as const;

export function EntryHero({ entry, compact }: { entry: Entry; compact?: boolean }) {
  const [showInk, setShowInk] = useState(false);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="entry-hero">
        <div className="col grow" style={{ gap: 6 }}>
          {entry.type === 'kanji' ? (
            <span className="serif" style={{ fontSize: compact ? 56 : 72, lineHeight: 1.2 }}>
              {entry.text}
            </span>
          ) : (
            <Furigana text={entry.text} size={entry.type === 'sentence' ? 24 : compact ? 40 : 44} weight={200} />
          )}
          <p style={{ fontSize: compact ? 20 : 17 }}>{entry.meanings.join(', ') || (entry.enrichment === 'queued' ? 'Pendiente de completar' : '—')}</p>
          {entry.meaningsLang === 'en' && <p className="faint" style={{ fontSize: 11 }}>Significado en inglés: JMdict aún no tiene traducción al español</p>}
          <div className="row wrap">
            {entry.pos && <span className="faint" style={{ fontSize: 12 }}>{entry.pos} ·</span>}
            <StatusText status={entry.status} unsure={entry.unsure} />
          </div>
        </div>
        <div className="col" style={{ gap: 8, alignItems: 'flex-end' }}>
          {entry.ink?.length ? (
            <button type="button" className="ink-thumb" aria-label="Ver tu trazo original" onClick={() => setShowInk((v) => !v)} style={{ width: compact ? 96 : 72, height: compact ? 56 : 44 }}>
              <InkThumb strokes={entry.ink} width={compact ? 84 : 62} height={compact ? 48 : 34} />
            </button>
          ) : null}
        </div>
      </div>
      {showInk && entry.ink && (
        <div className="ink-large">
          <InkThumb strokes={entry.ink} width={200} height={200} strokeWidth={4} />
        </div>
      )}
    </div>
  );
}

export function KanjiLinks({ entry }: { entry: Entry }) {
  const chars = (entry.kanji ?? []).filter((c) => c !== plain(entry.text) || entry.type !== 'kanji');
  if (!chars.length) return null;
  return (
    <div className="col" style={{ gap: 8 }}>
      <Eyebrow>Kanji</Eyebrow>
      <div className="row wrap" style={{ gap: 10 }}>
        {chars.map((c) => {
          const k = kanjiByChar.get(c);
          return (
            <a key={c} href={href(`/kanji/${c}`)} className="kanji-link">
              <span className="serif" style={{ fontSize: 30 }}>
                {c}
              </span>
              <span className="col muted" style={{ fontSize: 12 }}>
                <span>{k?.meaning.split(',')[0] ?? 'sin datos aún'}</span>
                {k && <span>{k.strokes} trazos</span>}
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}

export function ConjugationTable({ entry }: { entry: Entry }) {
  const rows = conjugate(plain(entry.text), entry.verbClass);
  if (!rows.length) return <p className="faint" style={{ fontSize: 13 }}>Sin conjugación para este tipo de entrada.</p>;
  return (
    <table className="conj">
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.label}</th>
            <td lang="ja">{r.form}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Examples({ entry }: { entry: Entry }) {
  const update = useStore((s) => s.updateEntry);
  const hasAI = entry.examples.some((e) => e.source === 'ai');
  return (
    <div className="col" style={{ gap: 12 }}>
      {hasAI && <AIMarker locked={entry.aiLocked} onLock={() => update(entry.id, { aiLocked: !entry.aiLocked })} />}
      {entry.examples.length === 0 && <p className="faint" style={{ fontSize: 13 }}>Aún no hay ejemplos. Los de clase se añaden al terminar la clase.</p>}
      {entry.examples.map((ex, i) => (
        <div key={i} className="col" style={{ gap: 2 }}>
          <Furigana text={ex.jp} size={17} />
          {ex.es && <p className="muted" style={{ fontSize: 13 }}>{ex.es}</p>}
          <span className="faint" style={{ fontSize: 11 }}>
            {SOURCE_LABEL[ex.source]}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Notes({ entry }: { entry: Entry }) {
  const update = useStore((s) => s.updateEntry);
  return (
    <div className="col" style={{ gap: 10 }}>
      <textarea
        className="field"
        aria-label="Tus notas"
        rows={4}
        placeholder="Añade el ejemplo de la profesora o un comentario"
        defaultValue={entry.notes}
        onChange={(e) => update(entry.id, { notes: e.target.value })}
      />
      <label className="row" style={{ justifyContent: 'space-between' }}>
        <span>Marcar como dudosa</span>
        <Toggle label="Marcar como dudosa" value={!!entry.unsure} onChange={(v) => update(entry.id, { unsure: v })} />
      </label>
    </div>
  );
}

/** Edit form: fix text, meanings; delete. */
export function EntryEditor({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const update = useStore((s) => s.updateEntry);
  const del = useStore((s) => s.deleteEntry);
  const [text, setText] = useState(entry.text);
  const [meanings, setMeanings] = useState(entry.meanings.join(', '));
  return (
    <form
      className="col"
      style={{ gap: 12 }}
      onSubmit={(e) => {
        e.preventDefault();
        update(entry.id, { text, meanings: meanings.split(',').map((m) => m.trim()).filter(Boolean) });
        onDone();
      }}
    >
      <label className="col" style={{ gap: 6 }}>
        <span className="muted" style={{ fontSize: 12 }}>
          Texto (lecturas entre llaves: {'{経験|けいけん}'})
        </span>
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} lang="ja" />
      </label>
      <label className="col" style={{ gap: 6 }}>
        <span className="muted" style={{ fontSize: 12 }}>
          Significados, separados por comas
        </span>
        <input className="field" value={meanings} onChange={(e) => setMeanings(e.target.value)} />
      </label>
      <div className="row">
        <Button
          label="Eliminar"
          variant="danger"
          onClick={() => {
            del(entry.id);
            onDone();
          }}
        />
        <span className="grow" />
        <Button label="Cancelar" onClick={onDone} />
        <button type="submit" className="btn primary">
          Guardar
        </button>
      </div>
    </form>
  );
}

export type DetailTab = 'kanji' | 'conj' | 'examples' | 'notes';

export function DetailTabs({ entry, tab, onTab }: { entry: Entry; tab: DetailTab; onTab: (t: DetailTab) => void }) {
  const tabs: { id: DetailTab; label: string }[] = [
    ...(entry.kanji?.length && entry.type !== 'kanji' ? [{ id: 'kanji' as const, label: 'Kanji' }] : []),
    ...(entry.verbClass ? [{ id: 'conj' as const, label: 'Conjugación' }] : []),
    { id: 'examples', label: 'Ejemplos' },
    { id: 'notes', label: 'Notas' },
  ];
  return (
    <div role="tablist" className="tabs">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => onTab(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function firstTab(entry: Entry): DetailTab {
  if (entry.verbClass) return 'conj';
  if (entry.kanji?.length && entry.type !== 'kanji') return 'kanji';
  return 'examples';
}
