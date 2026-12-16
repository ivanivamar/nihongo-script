import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Button, IconButton, Toggle } from '@/components/ui';
import { findWord, plain } from '@/data/dictionary';
import { activeClass, sectionMeta, useStore } from '@/data/store';
import type { ClassSection } from '@/data/types';
import { time } from '@/lib/format';
import { useIsPhone } from '@/lib/viewport';
import { goBack, replace } from '@/router';
import './class.css';

/** Grammar patterns detected in handout sentences. */
const PATTERNS = ['ようにする', 'ようにしています', 'たばかり', 'たことがある', 'たところ', 'てしまう', 'ために', 'ながら'];
const detect = (text: string) => PATTERNS.filter((p) => text.includes(p)).map((p) => `〜${p.replace('ようにしています', 'ようにする')}`);
const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';

/** "Fin de la clase": what becomes cards, per section. Sections can be renamed, merged, reordered or deleted. */
export function EndOfClass() {
  const phone = useIsPhone();
  const { cls, lessonNumber } = useStore(
    useShallow((s) => {
      const c = activeClass(s);
      return { cls: c, lessonNumber: s.lessons.find((l) => l.id === c?.lessonId)?.number };
    }),
  );
  const actions = useStore(
    useShallow((s) => ({ finishClass: s.finishClass, updateSection: s.updateSection, deleteSection: s.deleteSection, moveSection: s.moveSection, mergeSectionInto: s.mergeSectionInto })),
  );
  const [readingCards, setReadingCards] = useState(true);
  const [grammar, setGrammar] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState(false);

  const detected = useMemo(() => {
    const all = new Set<string>();
    cls?.sections
      .filter((s) => s.kind === 'handout' || s.kind === 'reading')
      .forEach((s) => s.lines.forEach((l) => detect(plain(l.text)).forEach((g) => all.add(g))));
    return Array.from(all);
  }, [cls]);
  useEffect(() => {
    if (!cls) replace('/');
  }, [cls]);

  if (!cls) return null;
  const lookups = cls.sections.flatMap((s) => s.lines.flatMap((l, li) => (l.lookups ?? []).map((w) => ({ w, where: s.kind === 'handout' ? (CIRCLED[li] ?? String(li + 1)) : sectionMeta(s.kind).label }))));
  const pending = cls.sections.flatMap((s) => s.lines).filter((l) => l.pendingInk || l.unsure || l.doubts?.length).length;

  const finish = () => {
    const id = cls.id;
    actions.finishClass({ readingCards, extraGrammar: Object.keys(grammar).filter((g) => grammar[g]) });
    // On a computer the class opens in the class review; on the phone, back home.
    replace(phone ? '/' : `/repaso-clase/${id}`);
  };

  return (
    <div className="pg">
      <div className="pg-body end-class">
        <div className="col" style={{ gap: 4 }}>
          <div className="row" style={{ gap: 8 }}>
            <span className="eyebrow grow">
              LECCIÓN {lessonNumber} · {time(cls.startedAt)}–{time(new Date().toISOString())} · {cls.sections.length} {cls.sections.length === 1 ? 'SECCIÓN' : 'SECCIONES'}
            </span>
            <Button label={editing ? 'Hecho' : 'Editar secciones'} variant="ghost" size="sm" onClick={() => setEditing((v) => !v)} />
          </div>
          <h1 className="title">Fin de la clase</h1>
          <p className="muted" style={{ fontSize: 13 }}>
            El cuaderno se guarda entero con tu tinta. Esto es lo que pasa a tu estudio:
          </p>
        </div>

        <div className="end-grid">
          <div className="col" style={{ gap: 12 }}>
            {cls.sections.map((sec, i) =>
              editing ? (
                <EditRow
                  key={sec.id}
                  sec={sec}
                  index={i}
                  count={cls.sections.length}
                  onRename={(title) => actions.updateSection(sec.id, { title })}
                  onMove={(d) => actions.moveSection(sec.id, d)}
                  onMergeUp={i > 0 ? () => actions.mergeSectionInto(sec.id, cls.sections[i - 1].id) : undefined}
                  onDelete={() => actions.deleteSection(sec.id)}
                />
              ) : (
                <SectionSummary key={sec.id} sec={sec} index={i} readingCards={readingCards} setReadingCards={setReadingCards} detected={sec.kind === 'handout' ? detected : []} grammar={grammar} setGrammar={setGrammar} />
              ),
            )}
          </div>
          {!editing && (lookups.length > 0 || pending > 0) && (
            <div className="col" style={{ gap: 12 }}>
              {lookups.length > 0 && (
                <div className="end-card looked">
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <strong className="row" style={{ gap: 6 }}>
                      <span className="dot" style={{ background: 'var(--vermilion-dark)' }} /> Consultado en clase
                    </strong>
                    <span className="faint" style={{ fontSize: 11 }}>
                      van a Para repasar
                    </span>
                  </div>
                  {lookups.map(({ w, where }, i) => {
                    const d = findWord(w);
                    return (
                      <div key={`${w}-${i}`} className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
                        <Furigana text={d?.text ?? w} size={18} />
                        <span className="muted" style={{ fontSize: 13 }}>
                          {d?.meanings[0] ?? '—'} · en {where}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              {pending > 0 && (
                <p className="callout-doubt">
                  {pending} {pending === 1 ? 'línea dudosa o sin reconocer va' : 'líneas dudosas o sin reconocer van'} a la bandeja para revisar con calma.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="end-actions">
          <Button label="Volver a la clase" onClick={() => goBack('/clase')} />
          <Button label="Guardar y terminar" variant="primary" onClick={finish} />
        </div>
      </div>
    </div>
  );
}

function SectionSummary({
  sec,
  index,
  readingCards,
  setReadingCards,
  detected,
  grammar,
  setGrammar,
}: {
  sec: ClassSection;
  index: number;
  readingCards: boolean;
  setReadingCards: (v: boolean) => void;
  detected: string[];
  grammar: Record<string, boolean>;
  setGrammar: (f: (g: Record<string, boolean>) => Record<string, boolean>) => void;
}) {
  const lines = sec.lines.filter((l) => l.text);
  const kanji = Array.from(new Set(lines.flatMap((l) => Array.from(plain(l.text)).filter((c) => /[㐀-鿿]/.test(c)))));
  const words = lines.flatMap((l) => plain(l.text).split(/[\s、,・]+/)).filter(Boolean);
  const isVocab = sec.kind === 'kanji' || sec.kind === 'vocabulary';
  const isSentences = sec.kind === 'handout' || sec.kind === 'reading';
  const right = isVocab ? `${words.length} tarjetas nuevas` : isSentences ? `${lines.length} ${lines.length === 1 ? 'frase' : 'frases'}` : `${lines.length} ${lines.length === 1 ? 'entrada' : 'entradas'}`;
  return (
    <div className="end-card">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <strong className="ellipsis">
          {index + 1} · {sec.title}
        </strong>
        <span style={{ fontSize: 11, color: isVocab ? 'var(--indigo)' : 'var(--text-3)', whiteSpace: 'nowrap' }}>{right}</span>
      </div>
      {lines.length === 0 && (
        <p className="faint" style={{ fontSize: 13 }}>
          Sección vacía: no crea tarjetas.
        </p>
      )}
      {isVocab && lines.length > 0 && (
        <div className="row wrap" style={{ gap: 6 }}>
          {kanji.slice(0, 6).map((k) => (
            <span key={k} className="kanji-chip" lang="ja">
              {k}
            </span>
          ))}
          <span lang="ja" style={{ marginLeft: 8, fontSize: 15 }}>
            {words.filter((w) => Array.from(w).length > 1).join(' · ')}
          </span>
        </div>
      )}
      {sec.kind === 'handout' && lines.length > 0 && (
        <>
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>
            Se añaden como ejemplos de tus palabras de hoy, con la lectura oculta.
          </p>
          <Check label="Crear tarjetas de lectura: ver la frase y leerla sin ayuda" value={readingCards} onChange={setReadingCards} />
          {detected.map((g) => (
            <Check key={g} label={`Añadir ${g}, detectada en las frases`} value={!!grammar[g]} onChange={(v) => setGrammar((s) => ({ ...s, [g]: v }))} />
          ))}
        </>
      )}
      {sec.kind === 'reading' && lines.length > 0 && (
        <p className="muted" style={{ fontSize: 13 }}>
          Se guarda como frase de lectura, con la lectura oculta.
        </p>
      )}
      {sec.heard?.length ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Oído en clase: <span lang="ja">{sec.heard.join('、')}</span> · irán como dudas
        </p>
      ) : null}
    </div>
  );
}

function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="row" style={{ gap: 10, fontSize: 13 }}>
      <Toggle label={label} value={value} onChange={onChange} />
      <span className="grow">{label}</span>
    </label>
  );
}

function EditRow({ sec, index, count, onRename, onMove, onMergeUp, onDelete }: { sec: ClassSection; index: number; count: number; onRename: (t: string) => void; onMove: (d: -1 | 1) => void; onMergeUp?: () => void; onDelete: () => void }) {
  return (
    <div className="end-card">
      <div className="row" style={{ gap: 8 }}>
        <span className="faint" lang="ja" style={{ fontSize: 13 }}>
          {sectionMeta(sec.kind).jp}
        </span>
        <input className="field grow" aria-label={`Título de la sección ${index + 1}`} defaultValue={sec.title} onChange={(e) => onRename(e.target.value)} />
        <IconButton icon="back" label="Subir" size={36} disabled={index === 0} className="rot90" onClick={() => onMove(-1)} />
        <IconButton icon="back" label="Bajar" size={36} disabled={index === count - 1} className="rot-90" onClick={() => onMove(1)} />
      </div>
      <div className="row" style={{ gap: 8 }}>
        {onMergeUp && <Button label="Unir con la anterior" size="xs" onClick={onMergeUp} />}
        <Button label="Eliminar" variant="danger" size="xs" onClick={onDelete} />
      </div>
    </div>
  );
}
