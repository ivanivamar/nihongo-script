import { useMemo, useState } from 'react';

import { DrawPad } from '@/components/Ink';
import { KanjiStrokes, useStrokes } from '@/components/StrokeOrder';
import { Button, EmptyState, Eyebrow, IconButton } from '@/components/ui';
import { kanjiByChar, plain, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Stroke } from '@/data/types';
import { checkWriting, type WritingResult } from '@/lib/writingCheck';
import { useIsPhone } from '@/lib/viewport';
import { goBack } from '@/router';
import './practice.css';

/** Writing practice: write the kanji from its meaning, then compare. */
export function Writing({ chars }: { chars?: string }) {
  useDictionary();
  const phone = useIsPhone();
  const entries = useStore((s) => s.entries);
  const gradeEntry = useStore((s) => s.gradeEntry);
  const list = useMemo(() => {
    const fromParam = chars ? Array.from(chars) : [];
    const fromEntries = entries.filter((e) => e.type === 'kanji').map((e) => plain(e.text));
    return Array.from(new Set(fromParam.length ? fromParam : fromEntries)).filter((c) => /[㐀-鿿]/.test(c));
    // The list is fixed when the practice starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chars]);
  const [i, setI] = useState(0);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [checked, setChecked] = useState<WritingResult | null>(null);
  const [reveal, setReveal] = useState(false);
  const exit = () => goBack('/repasar');
  const model = useStrokes(list[i] ?? '');

  const top = (title: string, count?: string) => (
    <div className="drill-top">
      {phone ? <IconButton icon="close" label="Salir" onClick={exit} /> : null}
      <h1 className={phone ? undefined : 'title'}>{title}</h1>
      {count && <span className="muted">{count}</span>}
    </div>
  );

  if (!list.length)
    return (
      <div className="pg">
        {top('Escritura')}
        <EmptyState glyph="書" title="Aún no hay kanji para practicar" body="Los kanji que apuntes en clase aparecerán aquí." />
      </div>
    );
  if (i >= list.length)
    return (
      <div className="pg">
        <EmptyState glyph="済" title="Práctica terminada" body={`Has escrito ${list.length} kanji de memoria.`}>
          <Button label="Hecho" variant="primary" onClick={exit} />
        </EmptyState>
      </div>
    );

  const char = list[i];
  const info = kanjiByChar.get(char);
  const own = entries.find((e) => e.type === 'kanji' && plain(e.text) === char);
  const word = entries.find((e) => e.type === 'word' && plain(e.text).includes(char));
  const meaning = info?.meaning ?? own?.meanings.join(', ') ?? '—';
  const expected = model?.length ?? info?.strokes;

  const reset = () => {
    setStrokes([]);
    setChecked(null);
    setReveal(false);
  };
  const next = (gotIt: boolean) => {
    if (own) gradeEntry(own.id, gotIt ? 3 : 1);
    reset();
    setI(i + 1);
  };
  const check = () => {
    setChecked(
      model
        ? checkWriting(strokes, model)
        : { ok: strokes.length === expected, issues: [], highlight: [], message: expected ? `Has hecho ${strokes.length} trazos; ${char} tiene ${expected}.` : 'Compara tu trazo con la respuesta.' },
    );
    setReveal(true);
  };

  return (
    <div className="pg drill">
      {top('Escritura', `${i + 1} / ${list.length}`)}
      <div className="drill-body">
        <div className="col drill-prompt" style={{ gap: 6 }}>
          <Eyebrow>ESCRIBE EL KANJI</Eyebrow>
          <p style={{ fontSize: 26, fontWeight: 200 }}>{meaning}</p>
          <p className="muted" style={{ fontSize: 14 }}>
            {word ? <span lang="ja">como en {plain(word.text).replace(char, '□')}</span> : ''}
            {word?.reading ? (
              <span className="faint" lang="ja">
                （{word.reading}）
              </span>
            ) : null}
            {expected ? `${word ? ' · ' : ''}${expected} trazos` : ''}
          </p>
        </div>

        {/* A kanji is written in a square. */}
        <div className="write-square">
          <DrawPad
            strokes={strokes}
            onChange={(s) => {
              setStrokes(s);
              setChecked(null);
            }}
            width={10}
            color="var(--ink)"
            className="fill"
            guide={
              <div className="square-guide">
                <svg width="100%" height="100%" aria-hidden="true">
                  <line x1="50%" y1="0" x2="50%" y2="100%" />
                  <line x1="0" y1="50%" x2="100%" y2="50%" />
                </svg>
                {reveal &&
                  (model ? (
                    <KanjiStrokes strokes={model} size={300} faint highlight={checked?.highlight} numbers={checked ? checked.highlight : true} />
                  ) : (
                    <span className="serif" style={{ fontSize: 260, color: 'var(--indigo-border)' }}>
                      {char}
                    </span>
                  ))}
              </div>
            }
          />
        </div>

        {checked && (
          <div role="alert" className={checked.ok ? 'check-msg ok' : 'check-msg'}>
            {!checked.ok && checked.highlight.length > 0 && <span className="n">{checked.highlight[0] + 1}</span>}
            <span>{checked.message}</span>
          </div>
        )}

        <div className="drill-actions">
          {reveal ? (
            <>
              <IconButton icon="redraw" label="Repetir" bordered size={52} onClick={reset} />
              <Button label="No me salía" className="grow" onClick={() => next(false)} />
              <Button label={checked?.ok ? 'Bien · siguiente' : 'Lo tenía'} variant="primary" className="grow" onClick={() => next(true)} />
            </>
          ) : (
            <>
              <IconButton icon="undo" label="Deshacer trazo" bordered size={52} onClick={() => setStrokes(strokes.slice(0, -1))} />
              <Button label="Mostrar respuesta" className="grow" onClick={() => setReveal(true)} />
              <Button label="Comprobar" variant="primary" className="grow" disabled={!strokes.length} onClick={check} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
