import { useState } from 'react';

import { Modal } from './Modal';
import { Button } from './ui';
import { SECTION_TYPES, sectionMeta } from '@/data/store';
import type { SectionKind } from '@/data/types';

/**
 * The dialog that opens a class section: "Clase de hoy" for the first one and
 * "Siguiente sección" for each new activity. A custom title makes it «Notas».
 */
export function SectionDialog({
  title,
  subtitle,
  initial,
  initialTitle,
  hint,
  confirmLabel,
  onCancel,
  onConfirm,
  onFinish,
}: {
  title: string;
  subtitle: string;
  initial: SectionKind;
  initialTitle?: string;
  hint?: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: (kind: SectionKind, title: string) => void;
  onFinish?: () => void;
}) {
  const [kind, setKind] = useState<SectionKind>(initial);
  const [name, setName] = useState(initialTitle ?? sectionMeta(initial).label);
  const presetTitles = SECTION_TYPES.map((s) => s.label);

  const pick = (k: SectionKind) => {
    setKind(k);
    if (!name || presetTitles.includes(name) || !name.startsWith(sectionMeta(k).label)) setName(sectionMeta(k).label);
  };
  const onTitle = (t: string) => {
    setName(t);
    const preset = SECTION_TYPES.find((s) => t.startsWith(s.label));
    if (!preset && t.trim()) setKind('notes');
  };
  const confirm = () => onConfirm(kind, name.trim() || sectionMeta(kind).label);

  return (
    <Modal label={title} onClose={onCancel} className="section-dialog">
      <div>
        <h2 style={{ fontSize: 20, fontWeight: 300 }}>{title}</h2>
        <p className="faint" style={{ fontSize: 12, marginTop: 2 }}>
          {subtitle}
        </p>
      </div>
      <div className="row wrap" role="radiogroup" aria-label="Tipo de sección" style={{ gap: 8 }}>
        {SECTION_TYPES.map((s) => (
          <button key={s.kind} type="button" role="radio" aria-checked={kind === s.kind} className={kind === s.kind ? 'sect-opt on' : 'sect-opt'} onClick={() => pick(s.kind)}>
            <span lang="ja">{s.jp}</span> {s.label}
            {s.kind === initial && hint ? <span className="hint">{hint}</span> : null}
          </button>
        ))}
      </div>
      <label className="col" style={{ gap: 6 }}>
        <span className="muted" style={{ fontSize: 12 }}>
          Título
        </span>
        <input className="field strong" aria-label="Título de la sección" value={name} onChange={(e) => onTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && confirm()} />
        <span className="faint" style={{ fontSize: 11 }}>
          Al elegir una opción se rellena; puedes cambiarlo. Con un título propio, el tipo es «Notas».
        </span>
      </label>
      <div className="row" style={{ gap: 10 }}>
        <Button label="Cancelar" className="grow" onClick={onCancel} />
        <Button label={confirmLabel} variant="primary" className="grow" onClick={confirm} />
      </div>
      {onFinish && <Button label="Terminar la clase" variant="ghost" size="sm" onClick={onFinish} />}
    </Modal>
  );
}
