import { useMemo, useState } from 'react';

import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, Chip, Eyebrow, IconButton, PageHeader, TYPE_LABEL } from '@/components/ui';
import { findWord, lookup, plain, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { DictWord, EntryType } from '@/data/types';
import { useIsPhone } from '@/lib/viewport';
import { goBack, href, useRoute } from '@/router';
import './add.css';

const TYPES: EntryType[] = ['word', 'kanji', 'sentence', 'grammar', 'expression', 'note'];

/** Keyboard capture: Japanese (Gboard handwriting works here) or a Spanish word with reverse lookup. */
export function Teclear() {
  const phone = useIsPhone();
  const { query } = useRoute();
  const [q, setQ] = useState(query.get('q') ?? '');
  const [type, setType] = useState<EntryType>('word');
  const [saved, setSaved] = useState<string[]>([]);
  const addEntry = useStore((s) => s.addEntry);
  const entries = useStore((s) => s.entries);
  const notebookName = useStore((s) => s.notebooks[0]?.name);
  const ready = useDictionary();
  const { mode, results } = useMemo(() => lookup(q), [q, ready]);
  const isJa = mode === 'ja' && q.trim().length > 0;

  const save = (w?: DictWord) => {
    const text = w ? w.text : q.trim();
    if (!text) return;
    const t: EntryType = w ? (type === 'note' || type === 'sentence' ? 'word' : type) : type;
    addEntry({ type: t, text, meanings: w?.meanings ?? [], meaningsLang: w?.lang === 'en' ? 'en' : undefined, reading: w?.reading, pos: w?.pos, verbClass: w?.verbClass });
    setSaved((s) => [...s, plain(text)]);
  };

  const input = (
    <form
      className="col"
      style={{ gap: 12 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (results[0]) save(results[0]);
        else save();
      }}
    >
      <label htmlFor="q" className="muted" style={{ fontSize: 12 }}>
        Japonés o una palabra en español
      </label>
      <div className="search-field big">
        <input id="q" autoFocus value={q} onChange={(e) => setQ(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} lang="ja" />
        {q && <IconButton icon="close" label="Borrar texto" size={40} color="var(--text-3)" onClick={() => setQ('')} />}
      </div>
      <p className="faint" style={{ fontSize: 12 }}>
        {!q ? 'Funciona con la escritura a mano de Gboard' : mode === 'es' ? 'Búsqueda inversa · funciona con la escritura a mano de Gboard' : 'Japonés · se guarda en la lección de hoy'}
      </p>
    </form>
  );

  const list = (
    <div className="results">
      {results.map((w, i) => {
        const done = saved.includes(plain(w.text));
        const first = i === 0;
        return (
          <div key={w.text} className={first ? 'result first' : 'result'}>
            <div className="col grow" style={{ gap: 4 }}>
              <Furigana text={w.text} size={first ? 28 : 22} />
              <span className="muted" style={{ fontSize: 13 }}>
                {w.meanings.join(', ')}
                {w.pos ? ` · ${w.pos}` : ''}
                {w.lang === 'en' && <span className="faint"> · en inglés</span>}
              </span>
            </div>
            {first ? (
              <Button label={done ? 'Añadida' : 'Añadir'} variant={done ? 'secondary' : 'primary'} size="sm" onClick={() => save(w)} disabled={done} />
            ) : (
              <IconButton icon={done ? 'check' : 'plus'} label={`Añadir ${plain(w.text)}`} bordered onClick={() => save(w)} disabled={done} />
            )}
          </div>
        );
      })}
      {isJa && !results.some((w) => plain(w.text) === q.trim() || w.reading === q.trim()) && !findWord(q.trim()) && (
        <button type="button" className="result-own" onClick={() => save()}>
          <Icon name="plus" />
          <span className="col grow" style={{ textAlign: 'left' }}>
            <span style={{ fontSize: 18 }} lang="ja">
              {q.trim()}
            </span>
            <span className="faint" style={{ fontSize: 12 }}>
              {saved.includes(q.trim()) ? 'Guardado · se completará con el diccionario' : `Guardar como ${TYPE_LABEL[type].toLowerCase()}`}
            </span>
          </span>
        </button>
      )}
      {!!q && mode === 'es' && results.length === 0 && <p className="faint" style={{ fontSize: 13 }}>Sin resultados. Prueba otra palabra o escribe en japonés.</p>}
    </div>
  );

  const types = TYPES.map((t) => <Chip key={t} label={TYPE_LABEL[t]} selected={type === t} onClick={() => setType(t)} />);

  if (phone)
    return (
      <div className="pg">
        <PageHeader title="Teclear" onBack={() => goBack('/')} />
        <div className="pg-body grow">
          {input}
          {list}
        </div>
        <div className="type-bar">
          <span className="eyebrow">Guardar como</span>
          <div className="row scroll-x" style={{ gap: 6 }}>
            {types}
          </div>
        </div>
      </div>
    );

  // Desktop: search and results on the left; where it goes, the type and what you added on the right.
  return (
    <div className="pg">
      <div className="pg-body">
        <h1 className="title">Añadir al cuaderno</h1>
        <div className="add-layout">
          <div className="col" style={{ gap: 16 }}>
            {input}
            {list}
          </div>
          <aside className="card col" style={{ gap: 20, padding: 24 }}>
            <div className="col" style={{ gap: 4 }}>
              <Eyebrow>Se guarda en</Eyebrow>
              <span style={{ fontSize: 15 }}>{notebookName ?? 'Tu cuaderno'} · lección de hoy</span>
            </div>
            <div className="col" style={{ gap: 10 }}>
              <Eyebrow>Guardar como</Eyebrow>
              <div className="row wrap" style={{ gap: 6 }}>
                {types}
              </div>
            </div>
            <div className="col" style={{ gap: 6 }}>
              <Eyebrow>Añadidas ahora · {saved.length}</Eyebrow>
              {saved.length === 0 ? (
                <p className="faint" style={{ fontSize: 13 }}>
                  Pulsa <kbd>Intro</kbd> para añadir el primer resultado.
                </p>
              ) : (
                saved
                  .slice()
                  .reverse()
                  .map((t) => {
                    const e = entries.find((x) => plain(x.text) === t);
                    return (
                      <a key={t} className="list-link" href={e ? href(`/entrada/${e.id}`) : undefined}>
                        <Furigana text={e?.text ?? t} size={18} />
                        <span className="m">{e?.meanings[0] ?? ''}</span>
                      </a>
                    );
                  })
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
