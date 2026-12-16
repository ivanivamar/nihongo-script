import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Button, Chip } from '@/components/ui';
import { plain } from '@/data/dictionary';
import { dueEntryIds, latestLesson, useStore } from '@/data/store';
import { navigate } from '@/router';
import './practice.css';

type Filter = 'all' | 'lesson' | 'week' | 'unsure';

/** Practice hub: choose how to practise. */
export function PracticeHub() {
  const { entries, lesson, dueIds } = useStore(useShallow((s) => ({ entries: s.entries, lesson: latestLesson(s), dueIds: dueEntryIds(s).join(',') })));
  const [filter, setFilter] = useState<Filter>('all');

  const scoped = useMemo(() => {
    const weekAgo = Date.now() - 7 * 864e5;
    return entries.filter((e) => {
      if (filter === 'lesson') return e.lessonId === lesson?.id;
      if (filter === 'week') return +new Date(e.createdAt) >= weekAgo;
      if (filter === 'unsure') return e.unsure;
      return true;
    });
  }, [entries, filter, lesson]);
  const ids = new Set(scoped.map((e) => e.id));
  const due = dueIds ? dueIds.split(',').filter((id) => ids.has(id)) : [];
  const sentences = scoped.filter((e) => e.type === 'sentence');
  const kanji = scoped.filter((e) => e.type === 'kanji');
  const looked = scoped.filter((e) => e.lookedUp);
  const unsure = scoped.filter((e) => e.unsure);
  const open = (list: string[]) => list.length && navigate('/repaso', { ids: list.join(',') });

  return (
    <div className="pg">
      <div className="pg-body" style={{ paddingTop: 24 }}>
        <h1 className="title">Practicar</h1>
        <div className="row scroll-x" style={{ gap: 6 }}>
          <Chip label="Todo" selected={filter === 'all'} onClick={() => setFilter('all')} />
          {lesson && <Chip label={`Lección ${lesson.number}`} selected={filter === 'lesson'} onClick={() => setFilter('lesson')} />}
          <Chip label="Esta semana" selected={filter === 'week'} onClick={() => setFilter('week')} />
          <Chip label="Dudas" selected={filter === 'unsure'} onClick={() => setFilter('unsure')} />
        </div>
        <div className="modes">
          <Mode dark glyph="復" title="Repaso del día" sub={due.length ? `Tarjetas que tocan hoy · unos ${Math.max(1, Math.round(due.length * 0.4))} min` : 'Nada pendiente hoy'} count={due.length} onClick={() => (due.length ? open(due) : navigate('/repaso'))} />
          <Mode glyph="読" title="Leer frases" sub={`Las frases de la hoja, sin furigana${lesson && filter === 'lesson' ? ` · L${lesson.number}` : ''}`} count={sentences.length} onClick={() => navigate('/leer', { ids: sentences.map((e) => e.id).join(',') })} />
          <Mode glyph="書" title="Escribir kanji" sub={`De memoria, a partir del significado${kanji.length ? ` · ${kanji.slice(0, 4).map((k) => plain(k.text)).join(' ')}` : ''}`} count={kanji.length} onClick={() => navigate('/escritura', { chars: kanji.map((k) => plain(k.text)).join('') })} />
          <Mode glyph="探" title="Lo que consultaste" sub={`Palabras que miraste en clase${looked.length ? ` · ${looked.slice(0, 3).map((k) => plain(k.text)).join(' ')}` : ''}`} count={looked.length} onClick={() => open(looked.map((e) => e.id))} />
          <Mode glyph="？" title="Tus dudas" sub="Repásalas antes de la próxima clase" count={unsure.length} onClick={() => lesson && navigate(`/leccion/${lesson.id}`, { filtro: 'dudas' })} />
        </div>
        <div className="quick">
          <span className="grow">Sesión rápida: 5 minutos mezclando todo{lesson ? ` lo de la lección ${lesson.number}` : ''}</span>
          <Button label="5 min" size="sm" onClick={() => navigate('/repaso', { quick: 1, lesson: lesson?.id })} />
        </div>
        <Button label="Hoja de práctica de kanji para imprimir" icon="print" variant="ghost" size="sm" onClick={() => navigate('/hoja-practica')} style={{ alignSelf: 'flex-start' }} />
      </div>
    </div>
  );
}

function Mode({ glyph, title, sub, count, dark, onClick }: { glyph: string; title: string; sub: string; count: number; dark?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={dark ? 'mode dark' : 'mode'} onClick={onClick} aria-label={`${title}. ${count}. ${sub}`}>
      <span className="serif mode-glyph" aria-hidden="true">
        {glyph}
      </span>
      <span className="col grow" style={{ gap: 2, textAlign: 'left' }}>
        <strong>{title}</strong>
        <small>{sub}</small>
      </span>
      <span className="mode-count">{count}</span>
    </button>
  );
}
