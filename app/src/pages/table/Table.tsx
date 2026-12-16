import { useMemo, useState, type MouseEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Icon } from '@/components/Icon';
import { Menu, type MenuOption } from '@/components/Menu';
import { Chip, PageHeader, STATUS_LABEL, StatusText, TYPE_LABEL } from '@/components/ui';
import { plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Entry, EntryStatus, EntryType } from '@/data/types';
import { toMarkup } from '@/lib/furigana';
import { useIsPhone } from '@/lib/viewport';
import { goBack, href } from '@/router';
import './table.css';

type Field = 'reading' | 'meaning' | 'text';
type Editing = { id: string; field: Field; value: string } | null;
const FIELD_LABEL: Record<Field, string> = { reading: 'Lectura', meaning: 'Significado', text: 'Texto' };

/** Table view: spreadsheet-like list for bulk edits (tag, move, merge, delete, inline readings). */
export function TableView() {
  const phone = useIsPhone();
  const { entries, lessons, notebook } = useStore(useShallow((s) => ({ entries: s.entries, lessons: s.lessons, notebook: s.notebooks[0] })));
  const act = useStore(
    useShallow((s) => ({ updateEntry: s.updateEntry, tagEntries: s.tagEntries, untagEntry: s.untagEntry, moveEntries: s.moveEntries, deleteEntries: s.deleteEntries, mergeMany: s.mergeMany })),
  );
  const [type, setType] = useState<EntryType | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [status, setStatus] = useState<EntryStatus | 'unsure' | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [tagging, setTagging] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const lessonNo = (id: string) => lessons.find((l) => l.id === id)?.number;
  const sortedLessons = useMemo(() => [...lessons].sort((a, b) => b.number - a.number), [lessons]);
  const allTags = useMemo(() => Array.from(new Set(entries.flatMap((e) => e.tags ?? []))).sort(), [entries]);
  const rows = useMemo(() => {
    const no = (id: string) => lessons.find((l) => l.id === id)?.number ?? 0;
    return entries
      .filter(
        (e) =>
          (!type || e.type === type) &&
          (!lessonId || e.lessonId === lessonId) &&
          (!tag || e.tags?.includes(tag)) &&
          (!status || (status === 'unsure' ? e.unsure : e.status === status && !e.unsure)),
      )
      .sort((a, b) => no(b.lessonId) - no(a.lessonId) || a.createdAt.localeCompare(b.createdAt));
  }, [entries, type, lessonId, tag, status, lessons]);

  const toggle = (e: Entry, index: number, ev: MouseEvent) => {
    if (ev.shiftKey && anchor !== null) {
      const [a, b] = [Math.min(anchor, index), Math.max(anchor, index)];
      setSelected((s) => Array.from(new Set([...s, ...rows.slice(a, b + 1).map((r) => r.id)])));
    } else {
      setSelected((s) => (s.includes(e.id) ? s.filter((x) => x !== e.id) : [...s, e.id]));
      setAnchor(index);
    }
  };

  const save = () => {
    if (!editing) return;
    const e = entries.find((x) => x.id === editing.id);
    if (e) {
      if (editing.field === 'reading') {
        const reading = editing.value.trim();
        act.updateEntry(e.id, { reading, text: e.type === 'word' || e.type === 'expression' ? toMarkup(plain(e.text), reading) : e.text });
      } else if (editing.field === 'meaning')
        act.updateEntry(e.id, {
          meanings: editing.value
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean),
          meaningsLang: undefined,
        });
      else if (editing.value.trim()) act.updateEntry(e.id, { text: editing.value.trim() });
    }
    setEditing(null);
  };
  const applyTag = (t: string) => {
    if (t.trim()) act.tagEntries(selected, t.trim());
    setNewTag('');
    setTagging(false);
  };

  const cell = (e: Entry, field: Field, value: string, big?: boolean) =>
    editing?.id === e.id && editing.field === field ? (
      <td className="edit">
        <input
          autoFocus
          className={big ? 'big' : undefined}
          aria-label={`${FIELD_LABEL[field]} de ${plain(e.text)}`}
          value={editing.value}
          onChange={(ev) => setEditing({ ...editing, value: ev.target.value })}
          onBlur={save}
          onKeyDown={(k) => {
            if (k.key === 'Enter') save();
            if (k.key === 'Escape') setEditing(null);
          }}
        />
      </td>
    ) : (
      <td className={field === 'text' ? 'cell big' : 'cell'}>
        <button type="button" title="Editar celda" lang={field === 'meaning' ? undefined : 'ja'} onClick={() => setEditing({ id: e.id, field, value })}>
          <span className="clamp2">{value || '—'}</span>
        </button>
      </td>
    );

  const allOn = selected.length === rows.length && rows.length > 0;
  const statusLabel = status ? (status === 'unsure' ? 'dudosa' : STATUS_LABEL[status]) : 'Estado';

  return (
    <div className="pg">
      {phone && <PageHeader title="Tabla" onBack={() => goBack('/lecciones')} />}
      <div className="pg-body table-page">
        <div className="pg-title-row">
          {!phone && (
            <div>
              <h1 className="title">Tabla</h1>
              <p className="muted" style={{ fontSize: 13 }}>
                {notebook?.name} · {entries.length} entradas
              </p>
            </div>
          )}
          <div className="row wrap" style={{ gap: 6 }}>
            <Chip
              label="Todas"
              selected={!type && !lessonId && !tag && !status}
              onClick={() => {
                setType(null);
                setLessonId(null);
                setTag(null);
                setStatus(null);
              }}
            />
            <FilterChip label={type ? TYPE_LABEL[type] : 'Tipo'} active={!!type} onClear={() => setType(null)} options={(Object.keys(TYPE_LABEL) as EntryType[]).map((t) => ({ label: TYPE_LABEL[t], on: () => setType(t) }))} />
            <FilterChip
              label={lessonId ? `Lección ${lessonNo(lessonId)}` : 'Lección'}
              active={!!lessonId}
              onClear={() => setLessonId(null)}
              options={sortedLessons.map((l) => ({ label: `Lección ${l.number}`, on: () => setLessonId(l.id) }))}
            />
            <FilterChip
              label={tag ?? 'Etiqueta'}
              active={!!tag}
              onClear={() => setTag(null)}
              options={allTags.length ? allTags.map((t) => ({ label: t, on: () => setTag(t) })) : [{ label: 'Aún no hay etiquetas', on: () => {} }]}
            />
            <FilterChip
              label={statusLabel}
              active={!!status}
              onClear={() => setStatus(null)}
              options={(['new', 'learning', 'known', 'unsure'] as const).map((k) => ({ label: k === 'unsure' ? 'dudosa' : STATUS_LABEL[k], on: () => setStatus(k) }))}
            />
          </div>
        </div>

        {selected.length > 0 && (
          <div className="bulk" role="toolbar" aria-label="Acciones en bloque">
            <span className="grow">
              {selected.length} {selected.length === 1 ? 'seleccionada' : 'seleccionadas'}
            </span>
            {tagging ? (
              <div className="row wrap" style={{ gap: 6 }}>
                <input
                  autoFocus
                  aria-label="Nueva etiqueta"
                  placeholder="etiqueta"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyTag(newTag);
                    if (e.key === 'Escape') setTagging(false);
                  }}
                />
                {allTags.slice(0, 4).map((t) => (
                  <button key={t} type="button" className="tb" onClick={() => applyTag(t)}>
                    {t}
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" className="tb" onClick={() => setTagging(true)}>
                Etiquetar
              </button>
            )}
            <Menu
              align="right"
              options={sortedLessons.map((l) => ({ label: `Lección ${l.number}`, on: () => act.moveEntries(selected, l.id) }))}
              trigger={(_, toggleMenu) => (
                <button type="button" className="tb" onClick={toggleMenu}>
                  Mover a lección
                </button>
              )}
            />
            <button
              type="button"
              className="tb"
              disabled={selected.length < 2}
              onClick={() => {
                act.mergeMany(selected);
                setSelected(selected.slice(0, 1));
              }}
            >
              Fusionar
            </button>
            {confirmDelete ? (
              <>
                <button
                  type="button"
                  className="tb danger"
                  onClick={() => {
                    act.deleteEntries(selected);
                    setSelected([]);
                    setConfirmDelete(false);
                  }}
                >
                  Eliminar {selected.length}: no se puede deshacer
                </button>
                <button type="button" className="tb" onClick={() => setConfirmDelete(false)}>
                  Cancelar
                </button>
              </>
            ) : (
              <button type="button" className="tb danger" onClick={() => setConfirmDelete(true)}>
                Eliminar
              </button>
            )}
          </div>
        )}

        <div className="table-scroll">
          <table className="sheet">
            <thead>
              <tr>
                <th className="sel">
                  <button type="button" role="checkbox" aria-checked={allOn} aria-label="Seleccionar todas" onClick={() => setSelected(allOn ? [] : rows.map((r) => r.id))}>
                    <Box on={allOn} />
                  </button>
                </th>
                <th style={{ width: 100 }}>TIPO</th>
                <th style={{ width: 170 }}>TEXTO</th>
                <th style={{ width: 170 }}>LECTURA</th>
                <th>SIGNIFICADO</th>
                <th style={{ width: 80 }}>LECCIÓN</th>
                <th style={{ width: 170 }}>ETIQUETAS</th>
                <th style={{ width: 120 }}>ESTADO</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e, i) => {
                const on = selected.includes(e.id);
                return (
                  <tr key={e.id} className={on ? 'on' : undefined}>
                    <td className="sel">
                      <button type="button" role="checkbox" aria-checked={on} aria-label={`Seleccionar ${plain(e.text)}`} onClick={(ev) => toggle(e, i, ev)}>
                        <Box on={on} />
                      </button>
                    </td>
                    <td className="muted" style={{ fontSize: 12 }}>
                      {TYPE_LABEL[e.type]}
                    </td>
                    {cell(e, 'text', plain(e.text), true)}
                    {e.type === 'grammar' || e.type === 'note' ? <td className="faint">—</td> : cell(e, 'reading', e.reading ?? '')}
                    {cell(e, 'meaning', e.meanings.join(', '))}
                    <td>
                      <a className="muted" href={href(`/leccion/${e.lessonId}`)} style={{ fontSize: 13 }}>
                        L{lessonNo(e.lessonId) ?? '?'}
                      </a>
                    </td>
                    <td>
                      <div className="row wrap" style={{ gap: 4 }}>
                        {(e.tags ?? []).map((t) => (
                          <button key={t} type="button" className="tag" title={`Quitar etiqueta ${t}`} aria-label={`Quitar etiqueta ${t}`} onClick={() => act.untagEntry(e.id, t)}>
                            {t}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      <StatusText status={e.status} unsure={e.unsure} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="faint" style={{ padding: 16 }}>Ninguna entrada con estos filtros.</p>}
        </div>
        {!phone && (
          <p className="faint" style={{ fontSize: 12 }}>
            Clic en una celda para editarla · <kbd>Mayús</kbd> + clic para seleccionar un rango · <kbd>Intro</kbd> guarda · clic en una etiqueta la quita
          </p>
        )}
      </div>
    </div>
  );
}

function Box({ on }: { on: boolean }) {
  return <span className={on ? 'box on' : 'box'}>{on && <Icon name="check" size={12} strokeWidth={2} />}</span>;
}

function FilterChip({ label, active, onClear, options }: { label: string; active: boolean; onClear: () => void; options: MenuOption[] }) {
  return (
    <Menu
      options={options}
      trigger={(open, toggle) => (
        <Chip label={label} selected={active} onClick={active ? onClear : toggle}>
          <span>{label}</span>
          <Icon name={active ? 'close' : 'chevron'} size={12} className={!active && open ? 'flip' : undefined} />
        </Chip>
      )}
    />
  );
}
