import { Icon } from './Icon';
import type { Entry } from '@/data/types';
import { time } from '@/lib/format';
import { resolveConflict, useAuthUser, useSyncStatus } from '@/lib/sync';
import { useOffline } from '@/lib/viewport';

/** One-line sync state for headers: dot + text. */
export function SyncBadge() {
  const user = useAuthUser();
  const status = useSyncStatus();
  const offline = useOffline();
  if (!user) return null;
  let color = 'var(--indigo)';
  let text = 'Sincronizado';
  if (offline) {
    color = 'var(--vermilion)';
    text = status.pending ? `Sin conexión · ${status.pending} ${status.pending === 1 ? 'cambio' : 'cambios'} en cola` : 'Sin conexión';
  } else if (status.conflicts.length) {
    color = 'var(--vermilion)';
    text = `${status.conflicts.length} ${status.conflicts.length === 1 ? 'conflicto' : 'conflictos'}`;
  } else if (status.state === 'error') {
    color = 'var(--vermilion)';
    text = 'Error al sincronizar';
  } else if (status.state === 'syncing' || status.pending) {
    color = 'var(--text-3)';
    text = 'Sincronizando…';
  }
  return (
    <span className="sync-badge" title={status.state === 'error' ? status.error : undefined}>
      <span className="dot" style={{ background: color }} />
      {text}
    </span>
  );
}

/** The sync error in words, with the usual fix (Ajustes › Cuenta). */
export function SyncErrorDetail() {
  const status = useSyncStatus();
  if (status.state !== 'error' || !status.error) return null;
  const e = status.error;
  const hint = /permission|insufficient/i.test(e)
    ? 'Firestore no deja leer ni escribir: publica las reglas de «firestore.rules» en Firebase › Firestore › Reglas.'
    : /not.?found|does not exist|NOT_FOUND/i.test(e)
      ? 'No hay base de datos de Firestore en el proyecto «nihongo-script»: créala en Firebase › Firestore (modo nativo, base de datos «(default)»).'
      : /unavailable|network|offline/i.test(e)
        ? 'No se pudo conectar con Firebase. Se reintentará solo.'
        : null;
  return (
    <div className="sync-error">
      {hint && <p>{hint}</p>}
      <code>{e}</code>
    </div>
  );
}

/** Banner while offline: changes wait and go out when the connection returns. */
export function OfflineBanner({ text = 'Sin conexión · los cambios se envían al volver' }: { text?: string }) {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div role="status" className="offline-banner">
      <Icon name="offline" size={16} />
      <span>{text}</span>
    </div>
  );
}

/** "Cambió en dos sitios": pick which version of an entry stays. */
export function ConflictCard({ entry }: { entry: Entry }) {
  const status = useSyncStatus();
  const c = status.conflicts.find((x) => x.col === 'entries' && x.id === entry.id);
  if (!c) return null;
  const remote = c.remote as Entry | null;
  return (
    <div className="conflict" role="alert">
      <div className="row">
        <Icon name="sync" size={16} />
        <strong>Cambió en dos sitios</strong>
      </div>
      <p className="muted">
        Esta entrada se editó en {c.remoteDev ?? 'otro dispositivo'} ({time(new Date(c.remoteU).toISOString())}) y aquí antes de sincronizar. Elige cuál se queda.
      </p>
      <div className="conflict-versions">
        <div>
          <span className="eyebrow">Aquí</span>
          <p>{entry.meanings.join(', ') || '—'}</p>
          {entry.notes && <p className="faint">{entry.notes}</p>}
        </div>
        <div>
          <span className="eyebrow">{c.remoteDev ?? 'Otro dispositivo'}</span>
          <p>{remote?.meanings.join(', ') || '—'}</p>
          {remote?.notes && <p className="faint">{remote.notes}</p>}
        </div>
      </div>
      <div className="row">
        <button type="button" className="btn secondary sm" onClick={() => resolveConflict(c.id, 'local')}>
          Quedarme con la de aquí
        </button>
        <button type="button" className="btn primary sm" onClick={() => resolveConflict(c.id, 'remote')}>
          Usar la otra
        </button>
      </div>
    </div>
  );
}
