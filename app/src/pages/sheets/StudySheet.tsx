import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, EmptyState, Toggle } from '@/components/ui';
import { kanjiByChar, plain, useDictionary } from '@/data/dictionary';
import { entriesOfLesson, useStore } from '@/data/store';
import type { Entry, EntryType } from '@/data/types';
import { isNative } from '@/lib/platform';
import { goBack } from '@/router';
import './sheets.css';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const GROUPS: { type: EntryType; title: string }[] = [
  { type: 'word', title: 'PALABRAS' },
  { type: 'kanji', title: 'KANJI' },
  { type: 'grammar', title: 'GRAMÁTICA' },
  { type: 'sentence', title: 'FRASES' },
  { type: 'expression', title: 'EXPRESIONES' },
  { type: 'note', title: 'NOTAS' },
];

/** Lesson study sheet: a clean printable page grouped by type, with a furigana toggle. Drawn without the app frame. */
export function StudySheet({ id }: { id: string }) {
  useDictionary();
  const { lesson, notebook, entries } = useStore(useShallow((s) => ({ lesson: s.lessons.find((l) => l.id === id), notebook: s.notebooks[0], entries: s.entries })));
  const list = useMemo(() => entriesOfLesson({ entries }, id), [entries, id]);
  const [furigana, setFurigana] = useState(true);
  const ruby = furigana ? 'show' : 'hide';
  if (!lesson) return <EmptyState glyph="無" title="No encuentro esta lección" body="Puede que se haya borrado en otro dispositivo." />;
  const d = new Date(lesson.date);

  return (
    <div className="sheet-backdrop">
      <div className="sheet-bar" data-print-hide>
        <button type="button" className="back-link" onClick={() => goBack(`/leccion/${lesson.id}`)}>
          <Icon name="back" size={16} />
          Lección {lesson.number}
        </button>
        <label className="pill-toggle">
          <Toggle label="Furigana" value={furigana} onChange={setFurigana} />
          Furigana
        </label>
        {!isNative && <Button label="Imprimir / PDF" variant="primary" size="sm" icon="print" onClick={() => window.print()} />}
      </div>

      <article className="study-sheet">
        <header className="sheet-head">
          <div>
            <p className="kicker">
              {notebook?.name.toUpperCase()}
              {lesson.topic ? ` · ${lesson.topic.toUpperCase()}` : ''}
            </p>
            <h1>Lección {lesson.number}</h1>
          </div>
          <p className="muted" style={{ fontSize: 14 }}>
            {d.getDate()} de {MONTHS[d.getMonth()]} de {d.getFullYear()} · {list.length} {list.length === 1 ? 'entrada' : 'entradas'}
          </p>
        </header>

        {GROUPS.map(({ type, title }) => {
          const items = list.filter((e) => e.type === type);
          if (!items.length) return null;
          return (
            <section key={type} className="sheet-group">
              <h2>{title}</h2>
              <div className="sheet-items">
                {items.map((e) => (
                  <SheetItem key={e.id} entry={e} ruby={ruby} />
                ))}
              </div>
            </section>
          );
        })}
      </article>
    </div>
  );
}

function SheetItem({ entry, ruby }: { entry: Entry; ruby: 'show' | 'hide' }) {
  if (entry.type === 'kanji') {
    const k = kanjiByChar.get(plain(entry.text));
    return (
      <div className="si half kanji">
        <span className="serif" lang="ja" style={{ fontSize: 56, lineHeight: 1.15 }}>
          {plain(entry.text)}
        </span>
        <div className="col" style={{ gap: 2 }}>
          <span style={{ fontSize: 15 }}>{k?.meaning ?? entry.meanings.join(', ')}</span>
          {k && (
            <span className="muted" lang="ja" style={{ fontSize: 13 }}>
              {[k.on.join('・'), k.kun.join('・')].filter(Boolean).join(' / ')}
            </span>
          )}
          {k && (
            <span className="muted" style={{ fontSize: 13 }}>
              {k.strokes} trazos · radical {k.radical}
            </span>
          )}
        </div>
      </div>
    );
  }
  if (entry.type === 'grammar' || entry.type === 'sentence' || entry.type === 'note') {
    const ex = entry.examples[0];
    return (
      <div className={entry.type === 'grammar' ? 'si full grammar' : 'si full'}>
        <div className="jp">
          <Furigana text={entry.text} size={entry.type === 'grammar' ? 22 : 18} ruby={ruby} />
        </div>
        <div className="col grow" style={{ gap: 4, minWidth: 240 }}>
          <span className="muted" style={{ fontSize: 14 }}>
            {entry.meanings.join(', ')}
            {entry.unsure ? <span style={{ color: 'var(--vermilion-dark)' }}> · dudosa{entry.notes ? `: ${entry.notes}` : ''}</span> : null}
          </span>
          {entry.type === 'grammar' && ex && (
            <>
              <Furigana text={ex.jp} size={18} ruby={ruby} />
              {ex.es ? (
                <span className="muted" style={{ fontSize: 13 }}>
                  {ex.es}
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="si half word">
      <Furigana text={entry.text} size={24} ruby={ruby} />
      <span className="muted" style={{ fontSize: 14, paddingBottom: 4 }}>
        {entry.meanings.join(', ')}
      </span>
    </div>
  );
}
