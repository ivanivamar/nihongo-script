import { useNetworkState } from 'expo-network';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from './Icon';
import { Button, T } from './ui';
import type { Entry } from '@/data/types';
import { time } from '@/lib/format';
import { resolveConflict, useAuthUser, useSyncStatus } from '@/lib/sync';
import { colors } from '@/theme';

/** True when the device says there is no internet (unknown counts as online). */
export function useOffline() {
  const net = useNetworkState();
  return net.isConnected === false || net.isInternetReachable === false;
}

/** One-line sync state for headers: dot + text. */
export function SyncBadge({ compact }: { compact?: boolean }) {
  const user = useAuthUser();
  const status = useSyncStatus();
  const offline = useOffline();
  let color: string = colors.indigo;
  let text = 'Sincronizado';
  if (!user) return null;
  if (offline) {
    color = colors.vermilion;
    text = status.pending ? `Sin conexión · ${status.pending} ${status.pending === 1 ? 'cambio' : 'cambios'} en cola` : 'Sin conexión';
  } else if (status.conflicts.length) {
    color = colors.vermilion;
    text = `${status.conflicts.length} ${status.conflicts.length === 1 ? 'conflicto' : 'conflictos'}`;
  } else if (status.state === 'error') {
    color = colors.vermilion;
    text = 'Error al sincronizar';
  } else if (status.state === 'syncing' || status.pending) {
    color = colors.text3;
    text = 'Sincronizando…';
  }
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityRole="text">
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <T style={{ fontSize: 12, color: colors.text3 }} numberOfLines={1}>
        {text}
      </T>
    </View>
  );
  return status.state === 'error' && status.error ? <View accessibilityHint={status.error}>{body}</View> : body;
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
    <View style={{ padding: 12, borderRadius: 10, backgroundColor: colors.vermilionSoft, gap: 4 }}>
      {hint && <T style={{ fontSize: 13, lineHeight: 19, color: colors.vermilionDeep }}>{hint}</T>}
      <T style={{ fontSize: 11, lineHeight: 16, color: colors.vermilionDark }} selectable>
        {e}
      </T>
    </View>
  );
}

/** Banner shown on phone screens while offline: nothing is lost, it waits. */
export function OfflineBanner({ text = 'Sin conexión · todo se guarda en el móvil y se sincroniza al volver' }: { text?: string }) {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" style={{ marginHorizontal: 24, marginTop: 8, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.sand, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name="offline" size={16} color={colors.text2} />
      <T style={{ flex: 1, fontSize: 12, color: colors.text2 }}>{text}</T>
    </View>
  );
}

/**
 * "Cambió en dos sitios": the entry was edited on two devices before they could sync.
 * Shows what differs and lets the learner keep one; nothing is lost until they choose.
 */
export function ConflictCard({ entry }: { entry: Entry }) {
  const status = useSyncStatus();
  const c = status.conflicts.find((x) => x.id === entry.id);
  const [pick, setPick] = useState<'local' | 'remote'>('local');
  if (!c) return null;
  const local = c.local as Entry | undefined;
  const remote = c.remote as Entry | undefined;
  const describe = (e?: Entry) => (!e ? 'Borrada' : [e.meanings.join(', '), e.notes && `Nota: ${e.notes}`, e.unsure && 'dudosa'].filter(Boolean).join(' · ') || e.text);
  const field = !local || !remote ? 'La entrada' : local.meanings.join() !== remote.meanings.join() ? 'El significado' : local.notes !== remote.notes ? 'La nota' : local.text !== remote.text ? 'El texto' : 'La entrada';
  const here = 'Este dispositivo';
  const there = `${c.remoteDev === 'web' ? 'Web' : c.remoteDev === 'móvil' ? 'Móvil' : 'Otro dispositivo'} · ${time(new Date(c.remoteU).toISOString())}`;
  return (
    <View accessibilityRole="alert" style={{ paddingVertical: 16, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: colors.vermilion, backgroundColor: colors.card, gap: 12 }}>
      <T weight={400} style={{ fontSize: 14, color: colors.vermilionDark }}>
        {field} cambió en dos sitios
      </T>
      <T style={{ fontSize: 12, color: colors.text2 }}>Se editó en otro dispositivo y aquí a la vez, antes de sincronizar. Elige cuál se queda.</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(
          [
            ['local', here, describe(local)],
            ['remote', there, describe(remote)],
          ] as const
        ).map(([k, label, text]) => (
          <Pressable
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ checked: pick === k }}
            onPress={() => setPick(k)}
            style={{ flex: 1, padding: 12, borderRadius: 12, borderWidth: pick === k ? 1.5 : 1, borderColor: pick === k ? colors.ink : colors.line, gap: 4 }}
          >
            <T style={{ fontSize: 11, color: colors.text3 }}>{label}</T>
            <T style={{ fontSize: 15 }}>{text}</T>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Button label={pick === 'local' ? 'Quedarme con el de este dispositivo' : 'Quedarme con el otro'} variant="primary" height={36} textStyle={{ fontSize: 13 }} onPress={() => resolveConflict(entry.id, pick)} />
      </View>
    </View>
  );
}
