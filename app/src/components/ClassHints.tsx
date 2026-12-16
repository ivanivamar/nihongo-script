import type { ReactNode } from 'react';

import { Icon, type IconName } from './Icon';
import { Modal } from './Modal';
import { Button } from './ui';
import { useStore } from '@/data/store';
import type { Settings } from '@/data/types';

type HintKey = keyof NonNullable<Settings['classHints']>;
const NONE: NonNullable<Settings['classHints']> = {};

/** Which class-mode help is still to show, and a way to mark one as seen (synced with the settings). */
export function useClassHints() {
  const seen = useStore((s) => s.settings.classHints) ?? NONE;
  const done = (k: HintKey) => useStore.getState().setSettings({ classHints: { ...useStore.getState().settings.classHints, [k]: true } });
  return { seen, done };
}

const POINTS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'pen', title: 'Escribe lo que quieras', body: 'Kanji, frases de la hoja, ejercicios, notas en español. Nada se traduce solo.' },
  { icon: 'search', title: 'Mantén pulsado para consultar', body: 'Ves la lectura y el significado. Lo que consultes irá a tu repaso.' },
  { icon: 'lasso', title: 'Rodea para guardar', body: 'El lazo convierte algo en entrada. «?» marca una duda.' },
  { icon: 'plus', title: 'Una sección por actividad', body: 'Cuando cambiéis de actividad, toca «Siguiente». «Terminar» cierra la clase.' },
];

/** First time in class mode: what the notepad does. */
export function ClassIntro({ onStart }: { onStart: () => void }) {
  return (
    <Modal label="Bienvenida al modo clase" onClose={onStart} scrim="rgba(26,26,24,0.36)" className="class-intro">
      <div className="col" style={{ gap: 6 }}>
        <span className="serif" aria-hidden="true" style={{ fontSize: 36, lineHeight: 1.1 }}>
          帳
        </span>
        <h2 style={{ marginTop: 8, fontSize: 22, fontWeight: 200 }}>Tu cuaderno de clase</h2>
        <p className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>
          Escribe como en papel. La app solo te ayuda cuando se lo pides.
        </p>
      </div>
      <ul className="col" style={{ gap: 14, listStyle: 'none', padding: 0, margin: 0 }}>
        {POINTS.map((p) => (
          <li key={p.title} className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
            <span className="intro-icon" aria-hidden="true">
              <Icon name={p.icon} size={18} />
            </span>
            <span className="col" style={{ gap: 2 }}>
              <strong style={{ fontSize: 14, fontWeight: 400 }}>{p.title}</strong>
              <span className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>
                {p.body}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <Button label="Empezar" variant="primary" onClick={onStart} />
      </div>
    </Modal>
  );
}

/** Dark callout card with a "N de 2" counter and "Entendido". */
function Callout({ title, body, step, onDone, footer }: { title: string; body: string; step: string; onDone: () => void; footer?: ReactNode }) {
  return (
    <div className="callout" role="note" aria-label={`Pista: ${title}`}>
      <strong>{title}</strong>
      <p>{body}</p>
      <div className="row" style={{ gap: 10, paddingTop: 2 }}>
        {footer}
        <span className="step">{step}</span>
        <button type="button" onClick={onDone}>
          Entendido
        </button>
      </div>
    </div>
  );
}

/** Hint 1: points up at "Siguiente" in the section bar. */
export function NextHint({ onDone }: { onDone: () => void }) {
  return (
    <div className="hint-next">
      <Callout title="Cuando cambiéis de actividad" body="Toca «Siguiente» y elige qué viene: la hoja de frases, una lectura, un ejercicio…" step="1 de 2" onDone={onDone} />
    </div>
  );
}

/** Hint 2: under the first line of a handout or reading section. */
export function LookupHint({ onDone }: { onDone: () => void }) {
  return (
    <div className="hint-lookup">
      <Callout
        title="¿No sabes leer una palabra?"
        body="Mantenla pulsada (o haz clic derecho) para ver su lectura y significado. Aquí las lecturas quedan ocultas, y lo que consultes irá a tu repaso."
        step="2 de 2"
        onDone={onDone}
        footer={
          <span className="row" style={{ gap: 6, fontSize: 11, color: 'var(--vermilion-on-ink)' }}>
            <span className="dot" style={{ background: 'var(--vermilion)' }} /> marca de consultado
          </span>
        }
      />
    </div>
  );
}
