import { useMemo, useState } from 'react';

import { Furigana } from '@/components/Furigana';
import { Button, EmptyState, Eyebrow, IconButton } from '@/components/ui';
import { findWord, plain, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { tokenize } from '@/lib/tokenize';
import { useIsPhone } from '@/lib/viewport';
import { goBack } from '@/router';
import './practice.css';

/**
 * Reading practice: handout sentences without furigana. Pressing and holding a word
 * (or right-clicking it) looks it up, which counts as help; then grade No pude / Con ayuda / Sin ayuda.
 */
export function ReadingPractice({ ids }: { ids?: string }) {
  useDictionary();
  const phone = useIsPhone();
  const { lessons, gradeEntry, addEntry } = useStore.getState();
  const entries = useStore((s) => s.entries);
  const list = useMemo<Entry[]>(() => {
    const wanted = ids ? ids.split(',') : [];
    const all = useStore.getState().entries.filter((e) => e.type === 'sentence');
    return wanted.length ? wanted.map((id) => all.find((e) => e.id === id)).filter((e): e is Entry => !!e) : all;
  }, [ids]);
  const [i, setI] = useState(0);
  const [looked, setLooked] = useState<string[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [results, setResults] = useState<number[]>([]);
  const exit = () => goBack('/repasar');

  const entry = list[i];
  const lesson = lessons.find((l) => l.id === entry?.lessonId);
  const tokens = useMemo(
    () =>
      entry
        ? tokenize(
            plain(entry.text),
            entries.map((e) => e.text),
          )
        : [],
    [entry, entries],
  );

  const top = (sub?: string) => (
    <div className="drill-top">
      {phone && <IconButton icon="back" label="Volver" onClick={exit} />}
      <div className="col">
        <h1 className={phone ? undefined : 'title'}>Leer frases</h1>
        {sub && (
          <span className="faint" style={{ fontSize: 11 }}>
            {sub}
          </span>
        )}
      </div>
      <span className="faint" style={{ marginLeft: 'auto', fontSize: 12 }}>
        sin furigana
      </span>
    </div>
  );

  if (!list.length)
    return (
      <div className="pg">
        {top()}
        <EmptyState glyph="読" title="Aún no hay frases" body="Las frases de la hoja que apuntes en clase aparecerán aquí para leerlas sin furigana." />
      </div>
    );
  if (!entry) {
    const counts = [1, 2, 3].map((g) => results.filter((r) => r === g).length);
    return (
      <div className="pg">
        <EmptyState glyph="済" title="Lectura terminada" body={`Sin ayuda ${counts[2]} · con ayuda ${counts[1]} · no pude ${counts[0]}`}>
          <Button label="Hecho" variant="primary" onClick={exit} />
        </EmptyState>
      </div>
    );
  }

  const helped = looked.length > 0 || reveal;
  const grade = (g: 1 | 2 | 3) => {
    const value = helped && g === 3 ? 2 : g;
    gradeEntry(entry.id, value);
    setResults((r) => [...r, value]);
    setLooked([]);
    setShown(null);
    setReveal(false);
    setI(i + 1);
  };
  const lookUp = (word: string) => {
    setLooked((l) => (l.includes(word) ? l : [...l, word]));
    setShown(word);
    const w = findWord(word);
    addEntry({ type: 'word', text: w?.text ?? word, lookedUp: true, examples: [{ jp: entry.text, source: 'class' }] });
  };
  const shownWord = shown ? findWord(shown) : undefined;

  return (
    <div className="pg drill">
      {top(`${lesson ? `Lección ${lesson.number} · ` : ''}${i + 1} de ${list.length}`)}
      <div className="drill-progress">
        <div style={{ width: `${(i / list.length) * 100}%` }} />
      </div>
      <div className="drill-body">
        <div className="read-card">
          <Eyebrow>FRASE DE LA HOJA · LEE EN VOZ ALTA</Eyebrow>
          {reveal ? (
            <div className="col" style={{ gap: 10 }}>
              <Furigana text={entry.text} size={phone ? 24 : 32} />
              {entry.meanings[0] ? (
                <p className="muted" style={{ fontSize: 15 }}>
                  {entry.meanings[0]}
                </p>
              ) : (
                <p className="faint" style={{ fontSize: 13 }}>
                  Sin traducción guardada.
                </p>
              )}
            </div>
          ) : (
            <p className="read-text" lang="ja">
              {tokens.map((tk, k) =>
                // Only kanji words can be looked up.
                /[㐀-鿿]/.test(tk.text) ? (
                  <HoldWord key={k} text={tk.text} on={looked.includes(tk.text)} onHold={() => lookUp(tk.text)} />
                ) : (
                  <span key={k}>{tk.text}</span>
                ),
              )}
            </p>
          )}
          {shown && !reveal && (
            <div className="read-pop" aria-label={`Consulta de ${shown}`}>
              <div className="row" style={{ alignItems: 'flex-end', gap: 10 }}>
                <Furigana text={shownWord?.text ?? shown} size={20} color="var(--paper)" rubyColor="var(--on-ink-muted)" />
                <span style={{ fontSize: 13 }}>{shownWord?.meanings.slice(0, 2).join(', ') ?? 'no está en el diccionario'}</span>
              </div>
              <span style={{ fontSize: 11, color: 'var(--vermilion-on-ink)' }}>consultada · cuenta como ayuda</span>
            </div>
          )}
          <div className="col" style={{ marginTop: 'auto', gap: 10 }}>
            {!reveal && (
              <p className="faint" style={{ fontSize: 12 }}>
                {phone ? 'Mantén pulsada una palabra si no la sabes leer.' : 'Clic derecho (o mantén pulsada) una palabra si no la sabes leer.'}
              </p>
            )}
            {!reveal && <Button label="Mostrar lectura y traducción" onClick={() => setReveal(true)} />}
          </div>
        </div>

        <div className="col" style={{ gap: 8, width: '100%', maxWidth: 760 }}>
          <p className="muted" style={{ fontSize: 12, textAlign: 'center' }}>
            ¿Cómo la has leído?
          </p>
          <div className="grades">
            <button type="button" className="grade g1" onClick={() => grade(1)}>
              <span className="l">No pude</span>
            </button>
            <button type="button" className="grade" onClick={() => grade(2)}>
              <span className="l">Con ayuda</span>
            </button>
            <button type="button" className="grade g3" disabled={helped} onClick={() => grade(3)}>
              <span className="l">Sin ayuda</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function HoldWord({ text, on, onHold }: { text: string; on: boolean; onHold: () => void }) {
  const [timer, setTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => {
    if (timer) clearTimeout(timer);
    setTimer(null);
  };
  return (
    <span
      role="button"
      tabIndex={0}
      className={on ? 'hw on' : 'hw'}
      title="Mantén pulsado para consultar"
      onPointerDown={(e) => e.button === 0 && setTimer(setTimeout(onHold, 350))}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onContextMenu={(e) => {
        e.preventDefault();
        clear();
        onHold();
      }}
      onKeyDown={(e) => e.key === 'Enter' && onHold()}
    >
      {text}
    </span>
  );
}
