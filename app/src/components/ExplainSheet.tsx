import { useCallback, useEffect, useState } from 'react';

import { Furigana } from './Furigana';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Button, Eyebrow, IconButton } from './ui';
import { findWord, lookup, plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { explain, ExplainError, type Explanation } from '@/lib/gemini';
import { navigate } from '@/router';

const keyOf = (text: string, context: string) => `${text}::${context}`;
type State = { kind: 'loading' } | { kind: 'done'; e: Explanation } | { kind: 'error'; err: ExplainError };

/**
 * Highlight → «Explicar»: short answer, comparison, examples, follow-up.
 * Offline it is queued; failures offer retry, retry later and a dictionary fallback.
 * A bottom sheet on the phone, a side panel on a computer.
 */
export function ExplainSheet({ text, context, onClose }: { text: string; context: string; onClose: () => void }) {
  const cached = useStore((s) => s.explanations[keyOf(text, context)]);
  const level = useStore((s) => s.settings.level);
  const { saveExplanation, queueExplanation, addEntry } = useStore.getState();
  const [state, setState] = useState<State>(cached ? { kind: 'done', e: cached } : { kind: 'loading' });
  const [question, setQuestion] = useState('');
  const [queued, setQueued] = useState(false);

  const run = useCallback(
    async (q?: string) => {
      setState({ kind: 'loading' });
      try {
        const e = await explain(q ? `${text} — pregunta: ${q}` : text, context);
        if (!q) saveExplanation(keyOf(text, context), e);
        setState({ kind: 'done', e });
      } catch (err) {
        const ex = err instanceof ExplainError ? err : new ExplainError('failed', String(err));
        if (ex.kind === 'offline') {
          queueExplanation(text, context);
          setQueued(true);
        }
        setState({ kind: 'error', err: ex });
      }
    },
    [text, context, saveExplanation, queueExplanation],
  );

  useEffect(() => {
    if (!cached) void run();
    // Ask once when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exact = findWord(plain(text));
  const fallback = exact ? [exact] : lookup(plain(text)).results.slice(0, 3);
  const isError = state.kind === 'error';
  const ask = () => question.trim() && run(question.trim());

  return (
    <Modal label={isError ? 'Explicación no disponible' : 'Explicación de lo resaltado'} onClose={onClose} sheet scrim="rgba(26,26,24,0.12)" className="explain">
      <div className="grabber" />
      <div className="row" style={{ gap: 8 }}>
        <span className={isError ? 'ai-chip err' : 'ai-chip'}>
          <Icon name="sparkle" size={12} /> Explicación · IA
        </span>
        <span className="faint" style={{ fontSize: 11 }}>
          nivel {level}
        </span>
        <span className="grow" />
        {state.kind === 'done' && <IconButton icon="regenerate" label="Regenerar" size={40} color="var(--text-2)" onClick={() => run()} />}
        <IconButton icon="close" label="Cerrar" size={40} onClick={onClose} />
      </div>

      <div className="explain-body">
        <p className="row wrap" style={{ gap: 6, alignItems: 'baseline' }}>
          <span className="faint" style={{ fontSize: 13 }}>
            Resaltado:
          </span>
          <span lang="ja" style={{ fontSize: 17, fontWeight: 400 }}>
            {plain(text)}
          </span>
        </p>

        {state.kind === 'loading' && (
          <div className="col" style={{ alignItems: 'center', gap: 10, padding: '24px 0' }}>
            <span className="spinner" aria-hidden="true" />
            <span className="muted" style={{ fontSize: 13 }}>
              Preguntando a Gemini…
            </span>
          </div>
        )}

        {state.kind === 'done' && (
          <>
            <p style={{ fontSize: 15, lineHeight: 1.65 }}>{state.e.short}</p>
            {state.e.comparison ? <p className="explain-compare">{state.e.comparison}</p> : null}
            {state.e.examples.map((ex, i) => (
              <div key={i} className="col" style={{ gap: 2 }}>
                <Furigana text={ex.jp} size={15} />
                <span className="muted" style={{ fontSize: 12 }}>
                  {ex.es}
                </span>
              </div>
            ))}
            {state.e.followUp ? <p style={{ fontSize: 13, color: 'var(--indigo)' }}>{state.e.followUp}</p> : null}
          </>
        )}

        {state.kind === 'error' && (
          <>
            <div className="explain-error">
              <strong>{state.err.kind === 'offline' ? 'Sin conexión' : state.err.kind === 'no-key' ? 'Falta la clave de Gemini' : 'No se pudo generar la explicación'}</strong>
              <p>
                {state.err.message}
                {queued ? ' Se pedirá sola cuando vuelva la conexión.' : ''}
              </p>
            </div>
            <div className="col" style={{ gap: 8 }}>
              {state.err.kind !== 'no-key' && <Button label="Reintentar" icon="regenerate" variant="primary" onClick={() => run()} />}
              {state.err.kind !== 'no-key' && !queued && (
                <Button
                  label="Intentar más tarde, sola"
                  icon="later"
                  onClick={() => {
                    queueExplanation(text, context);
                    setQueued(true);
                  }}
                />
              )}
              <Button
                label="Revisar la clave de Gemini en Ajustes"
                icon="settings"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClose();
                  navigate('/ajustes');
                }}
              />
            </div>
            {fallback.length > 0 && (
              <div className="explain-compare col" style={{ gap: 6 }}>
                <Eyebrow>MIENTRAS TANTO, DEL DICCIONARIO</Eyebrow>
                {fallback.map((w) => (
                  <span key={w.text} style={{ fontSize: 14 }}>
                    <span lang="ja">{plain(w.text)}</span> · {w.meanings.join(', ')}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {state.kind === 'done' && (
        <div className="col" style={{ gap: 10 }}>
          <Button
            label={`Guardar ${plain(text).slice(0, 12)}`}
            variant="primary"
            size="sm"
            onClick={() => {
              const w = findWord(plain(text));
              addEntry({
                type: text.startsWith('〜') ? 'grammar' : 'word',
                text: w?.text ?? plain(text),
                notes: state.e.short,
                examples: state.e.examples.map((x) => ({ jp: x.jp, es: x.es, source: 'ai' as const })),
              });
              onClose();
            }}
          />
          <form
            className="ask"
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <input aria-label="Pregunta de seguimiento" placeholder="Pregunta algo más…" value={question} onChange={(e) => setQuestion(e.target.value)} />
            <IconButton icon="arrow" label="Enviar" active size={36} onClick={ask} />
          </form>
        </div>
      )}
    </Modal>
  );
}
