import { Furigana } from './Furigana';
import { StatusDot, TYPE_SHORT } from './ui';
import { plain } from '@/data/dictionary';
import type { Entry } from '@/data/types';
import { time } from '@/lib/format';
import { href } from '@/router';

/** Entry card (list item): status dot, main text with furigana, short Spanish meaning, type and time. */
export function EntryRow({ entry, meta }: { entry: Entry; meta?: string }) {
  return (
    <a className="entry-row" href={href(`/entrada/${entry.id}`)}>
      <StatusDot status={entry.status} unsure={entry.unsure} />
      {entry.type === 'sentence' ? (
        <span className="entry-row-sentence jp">{plain(entry.text)}</span>
      ) : (
        <>
          <span className="entry-row-jp">
            {entry.type === 'kanji' ? <span className="serif" style={{ fontSize: 24 }}>{entry.text}</span> : <Furigana text={entry.text} size={entry.type === 'grammar' ? 20 : 22} />}
          </span>
          <span className="entry-row-meaning">{entry.meanings[0] ?? (entry.enrichment === 'queued' ? 'Completando…' : '')}</span>
        </>
      )}
      <span className="entry-row-meta">{meta ?? `${TYPE_SHORT[entry.type]} · ${time(entry.createdAt)}`}</span>
    </a>
  );
}
