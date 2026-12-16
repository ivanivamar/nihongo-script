import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { EntryRow } from '@/components/EntryRow';
import { Icon } from '@/components/Icon';
import { OfflineBanner, SyncBadge } from '@/components/Sync';
import { Button, EmptyState, Eyebrow, IconButton } from '@/components/ui';
import { activeClass, dueEntryIds, latestLesson, sectionMeta, useStore } from '@/data/store';
import { dayLabel, minutesSince, time } from '@/lib/format';
import { useSyncStatus } from '@/lib/sync';
import { useIsPhone } from '@/lib/viewport';
import { href, navigate } from '@/router';
import { Workspace } from '../workspace/Workspace';
import './home.css';

/** Home: the workspace on a computer, the capture home on the phone. */
export function Home() {
  const phone = useIsPhone();
  const hasNotebook = useStore((s) => s.notebooks.length > 0);
  const sync = useSyncStatus();
  const firstSyncDone = sync.lastSync !== undefined || sync.state === 'error' || (import.meta.env.DEV && !!(globalThis as { __skipAuth?: boolean }).__skipAuth);
  // Wait for the account's notebooks before offering to create the first one.
  if (!hasNotebook && !firstSyncDone) return <p className="loading">Cargando tus cuadernos…</p>;
  if (!hasNotebook) return <FirstLaunch />;
  return phone ? <CaptureHome /> : <Workspace />;
}

function CaptureHome() {
  const { notebook, lesson, due, entries, cls } = useStore(
    useShallow((s) => ({ notebook: s.notebooks[0], lesson: latestLesson(s), due: dueEntryIds(s).length, entries: s.entries, cls: activeClass(s) })),
  );
  const recent = useMemo(() => [...entries].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 5), [entries]);
  const current = cls?.sections.find((x) => x.id === cls.currentSectionId);
  const lineCount = cls?.sections.reduce((n, x) => n + x.lines.length, 0) ?? 0;

  return (
    <div className="capture-home">
      <header className="ch-head">
        <div className="col grow" style={{ gap: 2 }}>
          <span className="eyebrow" style={{ fontSize: 12 }}>
            {notebook.name}
          </span>
          <h1 style={{ fontSize: 30, fontWeight: 200 }}>{lesson ? `Lección ${lesson.number}` : 'Sin lecciones aún'}</h1>
          {lesson && <span className="faint" style={{ fontSize: 13 }}>{dayLabel(lesson.date)}</span>}
          <span style={{ marginTop: 4 }}>
            <SyncBadge />
          </span>
        </div>
        <IconButton icon="settings" label="Ajustes" onClick={() => navigate('/ajustes')} />
      </header>

      <OfflineBanner />

      <a className="ch-due" href={href(due ? '/repaso' : '/repasar')}>
        <span className="row" style={{ alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 28, fontWeight: 200 }}>{due}</span>
          <span className="muted">{due === 1 ? 'tarjeta para repasar hoy' : 'tarjetas para repasar hoy'}</span>
        </span>
        <span className="ch-due-go">
          Repasar <Icon name="arrow" size={14} strokeWidth={1.5} />
        </span>
      </a>

      <div className="ch-actions">
        <BigAction dark glyph="書" title="Clase" sub={cls ? 'Volver a la clase' : 'Empezar a escribir'} to={cls ? '/clase' : '/clase/empezar'} />
        <BigAction glyph="あ" title="Teclear" sub="Gboard a mano o español" to="/teclear" />
      </div>

      {cls && current && (
        <div className="ch-class">
          <div className="row" style={{ gap: 10 }}>
            <span className="dot" style={{ width: 8, height: 8, background: 'var(--vermilion-on-ink)' }} />
            <strong>Clase en curso</strong>
            <span className="ch-class-time">
              desde {time(cls.startedAt)} · {minutesSince(cls.startedAt)} min
            </span>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <div className="grow">
              <p className="ch-class-section">
                {sectionMeta(current.kind).jp} {current.title}
              </p>
              <p className="ch-class-sub">
                sección {cls.sections.indexOf(current) + 1} · {lineCount} {lineCount === 1 ? 'entrada' : 'entradas'}
              </p>
            </div>
            <a className="btn ghost sm on-ink" href={href('/clase/fin')}>
              Terminar
            </a>
            <a className="btn sm ch-class-back" href={href('/clase')}>
              Volver <Icon name="arrow" size={14} />
            </a>
          </div>
        </div>
      )}

      <section className="ch-recent">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
          <h2 className="ch-recent-title">Últimas capturas</h2>
          {lesson && (
            <a className="muted" href={href(`/leccion/${lesson.id}`)} style={{ fontSize: 13 }}>
              Ver lección
            </a>
          )}
        </div>
        {recent.length === 0 ? <p className="faint" style={{ padding: '16px 0', fontSize: 13 }}>Lo que captures en clase o con el teclado aparecerá aquí.</p> : recent.map((e) => <EntryRow key={e.id} entry={e} />)}
      </section>
    </div>
  );
}

function BigAction({ glyph, title, sub, dark, to }: { glyph: string; title: string; sub: string; dark?: boolean; to: string }) {
  return (
    <a className={dark ? 'big-action dark' : 'big-action'} href={href(to)} aria-label={`${title}. ${sub}`}>
      <span className="serif" style={{ fontSize: 64, lineHeight: 1.1 }} aria-hidden="true">
        {glyph}
      </span>
      <span className="col" style={{ gap: 2 }}>
        <strong>{title}</strong>
        <small>{sub}</small>
      </span>
    </a>
  );
}

function FirstLaunch() {
  const [name, setName] = useState('Clase de los martes');
  const createNotebook = useStore((s) => s.createNotebook);
  const loadSample = useStore((s) => s.loadSample);
  return (
    <div className="first-launch">
      <Eyebrow>Bienvenida</Eyebrow>
      <EmptyState glyph="始" title="Empieza tu primer cuaderno" body="Un cuaderno por curso. Dentro, cada clase es una lección con sus secciones.">
        <label className="col" style={{ gap: 6, textAlign: 'left' }}>
          <span className="muted" style={{ fontSize: 12 }}>
            Nombre del curso
          </span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <Button label="Crear cuaderno" variant="primary" icon="plus" onClick={() => createNotebook(name)} />
        <p className="faint" style={{ fontSize: 12 }}>
          Podrás cambiarlo en cualquier momento.
        </p>
        <Button label="Probar con una lección de ejemplo" variant="ghost" size="sm" onClick={loadSample} />
      </EmptyState>
    </div>
  );
}
