import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { ConjugationTable, EntryEditor, EntryHero, Examples, KanjiLinks, Notes } from '@/components/EntryDetail';
import { Furigana } from '@/components/Furigana';
import { ConflictCard } from '@/components/Sync';
import { Button, Chip, Eyebrow, StatusText, TYPE_LABEL } from '@/components/ui';
import { findWord, plain } from '@/data/dictionary';
import { dueEntryIds, latestLesson, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { longDate, shortDate } from '@/lib/format';
import { searchEntries } from '@/lib/search';
import { navigate, useRoute } from '@/router';
import './workspace.css';

type Scope = { kind: 'lesson'; id: string } | { kind: 'week' } | { kind: 'unsure' } | { kind: 'due' } | { kind: 'jlpt'; level: string };

/** Web home: notebooks and collections, entry list, and one entry's full detail at the same time. */
export function Workspace() {
  const { notebooks, lessons, entries, latest, dueCsv } = useStore(
    useShallow((s) => ({ notebooks: s.notebooks, lessons: s.lessons, entries: s.entries, latest: latestLesson(s), dueCsv: dueEntryIds(s).join(',') })),
  );
  // Links into the workspace say what to show: ?lesson=, ?q= (top bar search), ?unsure=1.
  const { query } = useRoute();
  const qLesson = query.get('lesson');
  const q = query.get('q') ?? '';
  const [scope, setScope] = useState<Scope>(qLesson ? { kind: 'lesson', id: qLesson } : latest ? { kind: 'lesson', id: latest.id } : { kind: 'week' });
  const [onlyUnsure, setOnlyUnsure] = useState(query.get('unsure') === '1');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    if (qLesson) setScope({ kind: 'lesson', id: qLesson });
  }, [qLesson]);
  useEffect(() => {
    // A lesson that appears after the first sync becomes the default.
    if (!qLesson && latest && scope.kind === 'week' && !entries.length) setScope({ kind: 'lesson', id: latest.id });
  }, [latest, qLesson, scope.kind, entries.length]);
  const due = useMemo(() => new Set(dueCsv ? dueCsv.split(',') : []), [dueCsv]);
  const lessonClass = useStore((s) => (scope.kind === 'lesson' ? s.classes.filter((c) => c.lessonId === scope.id).at(-1) : undefined));

  const list = useMemo(() => {
    if (q) return searchEntries(entries, q);
    const weekAgo = Date.now() - 7 * 864e5;
    let l = entries.filter((e) => {
      switch (scope.kind) {
        case 'lesson':
          return e.lessonId === scope.id;
        case 'week':
          return +new Date(e.createdAt) >= weekAgo;
        case 'unsure':
          return e.unsure;
        case 'due':
          return due.has(e.id);
        case 'jlpt':
          return findWord(plain(e.text))?.jlpt === scope.level;
      }
    });
    if (onlyUnsure) l = l.filter((e) => e.unsure);
    return l.sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  }, [entries, scope, onlyUnsure, q, due]);

  const selected = list.find((e) => e.id === selectedId) ?? list[0];

  // J / K move through the list, Enter opens the full page.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const i = list.findIndex((x) => x.id === selected?.id);
      if (e.key === 'j' || e.key === 'ArrowDown') setSelectedId(list[Math.min(list.length - 1, i + 1)]?.id ?? null);
      else if (e.key === 'k' || e.key === 'ArrowUp') setSelectedId(list[Math.max(0, i - 1)]?.id ?? null);
      else if (e.key === 'Enter' && selected) navigate(`/entrada/${selected.id}`);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [list, selected]);

  const nb = notebooks[0];
  const sortedLessons = lessons.filter((l) => l.notebookId === nb?.id).sort((a, b) => b.number - a.number);
  const pick = (s: Scope) => {
    setScope(s);
    setSelectedId(null);
    if (q || qLesson) navigate('/');
  };
  const title =
    scope.kind === 'lesson'
      ? (() => {
          const l = lessons.find((x) => x.id === scope.id);
          return l ? `Lección ${l.number} · ${longDate(l.date)}` : 'Lección';
        })()
      : scope.kind === 'week'
        ? 'Esta semana'
        : scope.kind === 'unsure'
          ? 'Dudas'
          : scope.kind === 'due'
            ? 'Para repasar'
            : scope.level;

  return (
    <div className="workspace">
      <nav className="ws-nav" aria-label="Cuadernos y colecciones">
        <div className="ws-group">
          <Eyebrow>Cuadernos</Eyebrow>
          <span className="ws-notebook">{nb?.name}</span>
          {sortedLessons.map((l) => (
            <NavItem
              key={l.id}
              indent
              on={scope.kind === 'lesson' && scope.id === l.id && !q}
              label={`Lección ${l.number} · ${shortDate(l.date)}`}
              count={entries.filter((e) => e.lessonId === l.id).length}
              onClick={() => pick({ kind: 'lesson', id: l.id })}
            />
          ))}
        </div>
        <div className="ws-group">
          <Eyebrow>Colecciones</Eyebrow>
          <NavItem label="Esta semana" on={scope.kind === 'week' && !q} count={entries.filter((e) => +new Date(e.createdAt) >= Date.now() - 7 * 864e5).length} onClick={() => pick({ kind: 'week' })} />
          <NavItem label="Dudas" alert on={scope.kind === 'unsure' && !q} count={entries.filter((e) => e.unsure).length} onClick={() => pick({ kind: 'unsure' })} />
          <NavItem label="Para repasar" on={scope.kind === 'due' && !q} count={due.size} onClick={() => pick({ kind: 'due' })} />
          {['N3', 'N4', 'N5'].map((lv) => (
            <NavItem key={lv} label={lv} on={scope.kind === 'jlpt' && scope.level === lv && !q} onClick={() => pick({ kind: 'jlpt', level: lv })} />
          ))}
        </div>
      </nav>

      <section className="ws-list">
        <div className="ws-list-head">
          <div>
            <p className="faint" style={{ fontSize: 12 }}>
              {q ? `Búsqueda «${q}»` : nb?.name}
            </p>
            <h1 className="title">{q ? `${list.length} ${list.length === 1 ? 'resultado' : 'resultados'}` : title}</h1>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            {!q && <Chip label="Todas" selected={!onlyUnsure} onClick={() => setOnlyUnsure(false)} />}
            {!q && <Chip label="Dudosas" selected={onlyUnsure} onClick={() => setOnlyUnsure(true)} />}
            {lessonClass && !q && <Button label="Repaso de la clase" size="sm" onClick={() => navigate(`/repaso-clase/${lessonClass.id}`)} />}
            {scope.kind === 'lesson' && !q && <Button label="Hoja de estudio" icon="print" size="sm" onClick={() => navigate(`/hoja/${scope.id}`)} />}
            {scope.kind === 'lesson' && !q && <Button label="Práctica de kanji" size="sm" onClick={() => navigate('/hoja-practica')} />}
          </div>
        </div>
        <table className="ws-table">
          <thead>
            <tr>
              <th style={{ width: '16%' }}>Tipo</th>
              <th style={{ width: '30%' }}>Texto</th>
              <th style={{ width: '38%' }}>Significado</th>
              <th style={{ width: '16%' }}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <Row key={e.id} entry={e} on={selected?.id === e.id} onClick={() => setSelectedId(e.id)} />
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="faint" style={{ padding: 16, fontSize: 13 }}>Nada aquí todavía.</p>}
        <p className="faint" style={{ marginTop: 16, fontSize: 12 }}>
          <kbd>J</kbd> / <kbd>K</kbd> para moverte por la lista · <kbd>Intro</kbd> abre la entrada
        </p>
      </section>

      <aside className="ws-detail">{selected ? <DetailPane key={selected.id} entry={selected} /> : null}</aside>
    </div>
  );
}

function NavItem({ label, count, on, indent, alert, onClick }: { label: string; count?: number; on?: boolean; indent?: boolean; alert?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={['ws-item', on && 'on', indent && 'indent'].filter(Boolean).join(' ')} aria-current={on ? 'true' : undefined} onClick={onClick}>
      <span>{label}</span>
      {count !== undefined && <span className={alert && count ? 'alert' : 'faint'}>{count}</span>}
    </button>
  );
}

function Row({ entry, on, onClick }: { entry: Entry; on: boolean; onClick: () => void }) {
  return (
    <tr className={on ? 'on' : undefined} onClick={onClick} onDoubleClick={() => navigate(`/entrada/${entry.id}`)} aria-selected={on}>
      <td className="muted" style={{ fontSize: 12 }}>
        {TYPE_LABEL[entry.type]}
      </td>
      <td>
        {entry.type === 'kanji' ? (
          <span className="serif" style={{ fontSize: 22 }}>
            {entry.text}
          </span>
        ) : (
          <Furigana text={entry.text} size={entry.type === 'sentence' ? 15 : 20} />
        )}
      </td>
      <td className="muted">
        <span className="clamp2">{entry.meanings.join(', ')}</span>
      </td>
      <td>
        <StatusText status={entry.status} unsure={entry.unsure} />
      </td>
    </tr>
  );
}

function DetailPane({ entry }: { entry: Entry }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="col" style={{ gap: 24 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <Eyebrow>{TYPE_LABEL[entry.type]}</Eyebrow>
        <div className="row" style={{ gap: 4 }}>
          <Button label={editing ? 'Cerrar' : 'Editar'} variant="ghost" size="sm" onClick={() => setEditing((v) => !v)} />
          <Button label="Abrir" variant="ghost" size="sm" onClick={() => navigate(`/entrada/${entry.id}`)} />
        </div>
      </div>
      <ConflictCard entry={entry} />
      {editing ? <EntryEditor entry={entry} onDone={() => setEditing(false)} /> : <EntryHero entry={entry} compact />}
      <KanjiLinks entry={entry} />
      {entry.verbClass && (
        <div className="col" style={{ gap: 8 }}>
          <Eyebrow>Conjugación</Eyebrow>
          <ConjugationTable entry={entry} />
        </div>
      )}
      <div className="col" style={{ gap: 10 }}>
        <Eyebrow>Ejemplos</Eyebrow>
        <Examples entry={entry} />
      </div>
      <div className="col" style={{ gap: 6 }}>
        <Eyebrow>Notas</Eyebrow>
        <Notes entry={entry} />
      </div>
    </div>
  );
}
