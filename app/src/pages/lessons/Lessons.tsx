import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { DeleteClassDialog } from '@/components/DeleteClassDialog';
import { EntryRow } from '@/components/EntryRow';
import { Icon } from '@/components/Icon';
import { Button, Chip, EmptyState, PageHeader, TYPE_LABEL } from '@/components/ui';
import { plain } from '@/data/dictionary';
import { entriesOfLesson, useStore } from '@/data/store';
import { dayLabel } from '@/lib/format';
import { useIsPhone } from '@/lib/viewport';
import { goBack, href, navigate, replace } from '@/router';

/** Lessons by date, newest first (phone). On a computer the workspace lists them. */
export function Lessons() {
  const phone = useIsPhone();
  useEffect(() => {
    if (!phone) replace('/');
  }, [phone]);
  const { notebooks, lessons, entries } = useStore(useShallow((s) => ({ notebooks: s.notebooks, lessons: s.lessons, entries: s.entries })));
  const sorted = useMemo(() => [...lessons].sort((a, b) => +new Date(b.date) - +new Date(a.date)), [lessons]);
  return (
    <div className="pg">
      <div className="pg-body" style={{ paddingTop: 24 }}>
        <div className="col" style={{ gap: 2 }}>
          <span className="eyebrow" style={{ fontSize: 12 }}>
            {notebooks[0]?.name}
          </span>
          <h1 className="title">Lecciones</h1>
        </div>
        <div className="row scroll-x">
          {(
            [
              ['/kanji', 'Mapa de kanji'],
              ['/tabla', 'Tabla'],
              ['/lector', 'Lector'],
              ['/progreso', 'Progreso'],
            ] as const
          ).map(([to, label]) => (
            <Chip key={to} label={label} onClick={() => navigate(to)} />
          ))}
        </div>
        {sorted.length === 0 ? (
          <EmptyState glyph="空" title="Aún no hay lecciones" body="Cada clase que empieces o cada captura de hoy crea la lección del día." />
        ) : (
          sorted.map((l) => {
            const items = entries.filter((e) => e.lessonId === l.id);
            const unsure = items.filter((e) => e.unsure).length;
            return (
              <a key={l.id} href={href(`/leccion/${l.id}`)} className="card col" style={{ gap: 6 }}>
                <span className="row" style={{ alignItems: 'baseline', gap: 10 }}>
                  <strong className="grow" style={{ fontWeight: 400, fontSize: 16 }}>
                    Lección {l.number}
                  </strong>
                  <span className="faint" style={{ fontSize: 12 }}>
                    {dayLabel(l.date)}
                  </span>
                  <Icon name="chevron" size={16} color="var(--text-3)" />
                </span>
                <span className="jp ellipsis" style={{ fontSize: 15 }}>
                  {items.slice(0, 6).map((e) => plain(e.text)).join(' · ') || 'Sin entradas'}
                </span>
                <span className="muted" style={{ fontSize: 12 }}>
                  {items.length} {items.length === 1 ? 'entrada' : 'entradas'}
                  {unsure ? <span style={{ color: 'var(--vermilion-dark)' }}> · {unsure} {unsure === 1 ? 'duda' : 'dudas'}</span> : null}
                </span>
              </a>
            );
          })
        )}
      </div>
    </div>
  );
}

/** A lesson with all its entries in order and an "unsure" filter (phone). On a computer: the workspace. */
export function LessonPage({ id, unsureOnly }: { id: string; unsureOnly: boolean }) {
  const phone = useIsPhone();
  useEffect(() => {
    if (!phone) replace('/', { lesson: id, unsure: unsureOnly ? 1 : undefined });
  }, [phone, id, unsureOnly]);
  const { lesson, entries } = useStore(useShallow((s) => ({ lesson: s.lessons.find((l) => l.id === id), entries: s.entries })));
  const [onlyUnsure, setOnlyUnsure] = useState(unsureOnly);
  const lessonClass = useStore((s) => s.classes.filter((c) => c.lessonId === id && c.endedAt).at(-1));
  const [deleting, setDeleting] = useState(false);
  const list = useMemo(() => entriesOfLesson({ entries }, id).filter((e) => !onlyUnsure || e.unsure), [entries, id, onlyUnsure]);
  const back = () => goBack('/lecciones');

  if (!lesson)
    return (
      <div className="pg">
        <PageHeader onBack={back} />
        <EmptyState glyph="無" title="Lección no encontrada" />
      </div>
    );
  return (
    <div className="pg">
      <PageHeader onBack={back} right={<Button label="Hoja de estudio" variant="ghost" onClick={() => navigate(`/hoja/${lesson.id}`)} />} />
      <div className="pg-body">
        <div className="col" style={{ gap: 2 }}>
          <h1 className="title">Lección {lesson.number}</h1>
          <span className="faint" style={{ fontSize: 13 }}>
            {dayLabel(lesson.date)}
          </span>
          <div className="row" style={{ gap: 6, marginTop: 12 }}>
            <Chip label="Todas" selected={!onlyUnsure} onClick={() => setOnlyUnsure(false)} />
            <Chip label="Dudosas" selected={onlyUnsure} onClick={() => setOnlyUnsure(true)} />
          </div>
        </div>
        {list.length === 0 ? (
          <EmptyState glyph="空" title={onlyUnsure ? 'Sin dudas en esta lección' : 'Lección vacía'} body={onlyUnsure ? undefined : 'Empieza la clase o teclea una palabra para llenarla.'}>
            {!onlyUnsure && <Button label="Teclear una palabra" icon="keyboard" onClick={() => navigate('/teclear')} />}
          </EmptyState>
        ) : (
          <div>
            {list.map((e) => (
              <div key={e.id}>
                <EntryRow entry={e} meta={TYPE_LABEL[e.type]} />
                {e.unsure && e.notes && <p style={{ fontSize: 12, color: 'var(--vermilion-dark)', padding: '0 0 8px 20px' }}>{e.notes}</p>}
              </div>
            ))}
          </div>
        )}
        {lessonClass && <Button label="Eliminar la clase de este día" icon="trash" variant="danger" size="sm" style={{ alignSelf: 'flex-start' }} onClick={() => setDeleting(true)} />}
      </div>
      {deleting && lessonClass && <DeleteClassDialog classId={lessonClass.id} onCancel={() => setDeleting(false)} onDeleted={() => goBack('/lecciones')} />}
    </div>
  );
}
