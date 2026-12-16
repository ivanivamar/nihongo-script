import { useState } from 'react';

import { ConjugationTable, DetailTabs, EntryEditor, EntryHero, Examples, firstTab, KanjiLinks, Notes, type DetailTab } from '@/components/EntryDetail';
import { ConflictCard } from '@/components/Sync';
import { Button, EmptyState, Eyebrow, PageHeader, TYPE_LABEL } from '@/components/ui';
import { useStore } from '@/data/store';
import { longDate } from '@/lib/format';
import { useIsPhone } from '@/lib/viewport';
import { goBack } from '@/router';

/** Entry detail: hero, then kanji / conjugation / examples / notes (tabs on the phone, all at once on desktop). */
export function EntryPage({ id }: { id: string }) {
  const phone = useIsPhone();
  const entry = useStore((s) => s.entries.find((e) => e.id === id));
  const lesson = useStore((s) => s.lessons.find((l) => l.id === entry?.lessonId));
  const [tab, setTab] = useState<DetailTab | null>(null);
  const [editing, setEditing] = useState(false);
  const back = () => goBack('/');

  if (!entry)
    return (
      <div className="pg">
        {phone && <PageHeader onBack={back} />}
        <EmptyState glyph="無" title="Esta entrada ya no existe" />
      </div>
    );

  const crumb = `${lesson ? `Lección ${lesson.number} · ` : ''}${TYPE_LABEL[entry.type]}`;
  const editBtn = <Button label={editing ? 'Cerrar' : 'Editar'} variant="ghost" size={phone ? 'md' : 'sm'} onClick={() => setEditing((v) => !v)} />;
  const done = () => (useStore.getState().entries.some((e) => e.id === entry.id) ? setEditing(false) : back());
  const hero = editing ? <EntryEditor entry={entry} onDone={done} /> : <EntryHero entry={entry} />;
  const doubt = entry.unsure && entry.notes ? <div className="callout-doubt">Dudosa · {entry.notes}</div> : null;

  if (phone) {
    const current = tab ?? firstTab(entry);
    return (
      <div className="pg">
        <PageHeader onBack={back} title={crumb} right={editBtn} />
        <div className="pg-body">
          {hero}
          <ConflictCard entry={entry} />
          {doubt}
          <DetailTabs entry={entry} tab={current} onTab={setTab} />
          {current === 'kanji' && <KanjiLinks entry={entry} />}
          {current === 'conj' && (
            <>
              <ConjugationTable entry={entry} />
              <KanjiLinks entry={entry} />
            </>
          )}
          {current === 'examples' && <Examples entry={entry} />}
          {current === 'notes' && <Notes entry={entry} />}
        </div>
      </div>
    );
  }

  return (
    <div className="pg">
      <div className="pg-body">
        <div className="pg-title-row">
          <span className="pg-crumb">
            {crumb}
            {lesson ? ` · ${longDate(lesson.date)}` : ''}
          </span>
          {editBtn}
        </div>
        <div className="two-col">
          <div className="col sticky" style={{ gap: 18 }}>
            {hero}
            <ConflictCard entry={entry} />
            {doubt}
            <KanjiLinks entry={entry} />
          </div>
          <div className="col" style={{ gap: 28 }}>
            {entry.verbClass && (
              <section className="col" style={{ gap: 8 }}>
                <Eyebrow>Conjugación</Eyebrow>
                <ConjugationTable entry={entry} />
              </section>
            )}
            <section className="col" style={{ gap: 10 }}>
              <Eyebrow>Ejemplos</Eyebrow>
              <Examples entry={entry} />
            </section>
            <section className="col" style={{ gap: 6 }}>
              <Eyebrow>Notas</Eyebrow>
              <Notes entry={entry} />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
