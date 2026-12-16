import { useEffect, useMemo, useState } from 'react';

import { EntryRow } from '@/components/EntryRow';
import { Icon } from '@/components/Icon';
import { Button, Chip, EmptyState, IconButton, TYPE_LABEL } from '@/components/ui';
import { useStore } from '@/data/store';
import type { EntryType } from '@/data/types';
import { searchEntries } from '@/lib/search';
import { useIsPhone } from '@/lib/viewport';
import { navigate, replace } from '@/router';

/** Search your entries (phone). On a computer the top bar search filters the workspace. */
export function Search() {
  const phone = useIsPhone();
  useEffect(() => {
    if (!phone) replace('/');
  }, [phone]);
  const entries = useStore((s) => s.entries);
  const [q, setQ] = useState('');
  const [type, setType] = useState<EntryType | null>(null);
  const [unsure, setUnsure] = useState(false);
  const results = useMemo(() => searchEntries(entries, q).filter((e) => (!type || e.type === type) && (!unsure || e.unsure)), [entries, q, type, unsure]);
  return (
    <div className="pg">
      <div className="pg-body" style={{ paddingTop: 20, gap: 12 }}>
        <label className="search-field">
          <Icon name="search" size={18} color="var(--text-3)" />
          <input aria-label="Buscar" placeholder="Japonés, kana o español" value={q} onChange={(e) => setQ(e.target.value)} autoCapitalize="none" />
          {q && <IconButton icon="close" label="Borrar búsqueda" size={40} color="var(--text-3)" onClick={() => setQ('')} />}
        </label>
        <div className="row scroll-x" style={{ gap: 6 }}>
          <Chip label="Dudosas" selected={unsure} onClick={() => setUnsure(!unsure)} />
          {(Object.keys(TYPE_LABEL) as EntryType[]).map((t) => (
            <Chip key={t} label={TYPE_LABEL[t]} selected={type === t} onClick={() => setType(type === t ? null : t)} />
          ))}
        </div>
        <p className="faint" style={{ fontSize: 12 }}>
          {results.length} {results.length === 1 ? 'resultado' : 'resultados'} · Gboard a mano también sirve para buscar
        </p>
        {results.length === 0 ? (
          <EmptyState glyph="無" title="Sin resultados" body={`Nada con «${q}» en tus entradas.`}>
            <Button label={`Buscar «${q}» en el diccionario`} icon="search" onClick={() => navigate('/teclear', { q })} />
          </EmptyState>
        ) : (
          <div>
            {results.map((e) => (
              <EntryRow key={e.id} entry={e} meta={TYPE_LABEL[e.type]} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
