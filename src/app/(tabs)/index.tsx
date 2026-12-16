import { Link, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { EntryRow } from '@/components/EntryRow';
import { OfflineBanner, SyncBadge } from '@/components/Sync';
import { useSyncStatus } from '@/lib/sync';
import { Icon } from '@/components/Icon';
import { Button, EmptyState, Eyebrow, IconButton, Screen, Scroll, Serif, T, useWide } from '@/components/ui';
import { Workspace } from '@/components/Workspace';
import { activeClass, dueEntryIds, latestLesson, sectionMeta, useStore } from '@/data/store';
import { dayLabel, minutesSince, time } from '@/lib/format';
import { colors, sans } from '@/theme';

export default function Home() {
  const wide = useWide();
  const hasNotebook = useStore((s) => s.notebooks.length > 0);
  const sync = useSyncStatus();
  const firstSyncDone = sync.lastSync !== undefined || sync.state === 'error';
  // Wait for the account's notebooks before offering to create the first one.
  if (!hasNotebook && !firstSyncDone) return <Loading />;
  if (!hasNotebook) return <FirstLaunch />;
  return wide ? <Workspace /> : <CaptureHome />;
}

function CaptureHome() {
  const { notebook, lesson, due, entries, cls } = useStore(
    useShallow((s) => ({
      notebook: s.notebooks[0],
      lesson: latestLesson(s),
      due: dueEntryIds(s).length,
      entries: s.entries,
      cls: activeClass(s),
    })),
  );
  const recent = useMemo(() => [...entries].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 5), [entries]);
  const current = cls?.sections.find((x) => x.id === cls.currentSectionId);
  const lineCount = cls?.sections.reduce((n, x) => n + x.lines.length, 0) ?? 0;

  return (
    <Screen edges={['top']}>
      <Scroll contentStyle={{ paddingBottom: 24 }}>
        <View style={{ paddingTop: 28, paddingHorizontal: 24, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ gap: 2, flex: 1 }}>
            <T style={{ fontSize: 12, letterSpacing: 0.96, color: colors.text3 }}>{notebook.name.toUpperCase()}</T>
            <T weight={200} accessibilityRole="header" style={{ fontSize: 30 }}>
              {lesson ? `Lección ${lesson.number}` : 'Sin lecciones aún'}
            </T>
            {lesson && <T style={{ fontSize: 13, color: colors.text3 }}>{dayLabel(lesson.date)}</T>}
            <View style={{ marginTop: 4 }}>
              <SyncBadge compact />
            </View>
          </View>
          <IconButton icon="settings" label="Ajustes" onPress={() => router.push('/ajustes')} />
        </View>

        <OfflineBanner />

        <Link href={due ? '/repaso' : '/repasar'} asChild>
          <Pressable
            accessibilityRole="link"
            style={{ marginTop: 8, marginHorizontal: 24, padding: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
              <T weight={200} style={{ fontSize: 28 }}>
                {due}
              </T>
              <T style={{ fontSize: 14, color: colors.text2 }}>{due === 1 ? 'tarjeta para repasar hoy' : 'tarjetas para repasar hoy'}</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <T weight={400} style={{ fontSize: 14, color: colors.vermilion }}>
                Repasar
              </T>
              <Icon name="arrow" size={14} color={colors.vermilion} strokeWidth={1.5} />
            </View>
          </Pressable>
        </Link>

        <View style={{ marginTop: 16, marginHorizontal: 24, flexDirection: 'row', gap: 12 }}>
          <BigAction
            dark
            glyph="書"
            title="Clase"
            sub={cls ? 'Volver a la clase' : 'Empezar a escribir'}
            onPress={() => router.push(cls ? '/clase' : '/clase/empezar')}
          />
          <BigAction glyph="あ" title="Teclear" sub="Gboard a mano o español" onPress={() => router.push('/teclear')} />
        </View>

        {cls && current && (
          <View style={{ marginTop: 12, marginHorizontal: 24, padding: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.ink, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.vermilionOnInk }} />
              <T weight={400} style={{ fontSize: 13, color: colors.paper }}>
                Clase en curso
              </T>
              <T style={{ marginLeft: 'auto', fontSize: 12, color: colors.onInkMuted }}>
                desde {time(cls.startedAt)} · {minutesSince(cls.startedAt)} min
              </T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 16, color: colors.paper }} numberOfLines={1}>
                  {sectionMeta(current.kind).jp} {current.title}
                </T>
                <T style={{ fontSize: 12, color: colors.onInkMuted }}>
                  sección {cls.sections.indexOf(current) + 1} · {lineCount} {lineCount === 1 ? 'entrada' : 'entradas'}
                </T>
              </View>
              <Button label="Terminar" variant="ghost" height={40} textStyle={{ color: colors.onInkMuted, fontSize: 13 }} onPress={() => router.push('/clase/fin')} />
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/clase')}
                style={{ height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.paper, flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <T weight={400} style={{ fontSize: 13 }}>
                  Volver
                </T>
                <Icon name="arrow" size={14} />
              </Pressable>
            </View>
          </View>
        )}

        <View style={{ marginTop: 24, marginHorizontal: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
            <T weight={400} accessibilityRole="header" style={{ fontSize: 13, letterSpacing: 0.78, color: colors.text2 }}>
              ÚLTIMAS CAPTURAS
            </T>
            {lesson && (
              <Link href={`/leccion/${lesson.id}`}>
                <T style={{ fontSize: 13, color: colors.text2 }}>Ver lección</T>
              </Link>
            )}
          </View>
          {recent.length === 0 ? (
            <T style={{ fontSize: 13, color: colors.text3, paddingVertical: 16 }}>Lo que captures en clase o con el teclado aparecerá aquí.</T>
          ) : (
            recent.map((e, i) => <EntryRow key={e.id} entry={e} last={i === recent.length - 1} />)
          )}
        </View>
      </Scroll>
    </Screen>
  );
}

function BigAction({ glyph, title, sub, dark, onPress }: { glyph: string; title: string; sub: string; dark?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      onPress={onPress}
      style={({ pressed }) => [
        { flex: 1, height: 168, borderRadius: 18, padding: 18, justifyContent: 'space-between' },
        dark ? { backgroundColor: colors.ink } : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Serif style={{ fontSize: 64, lineHeight: 70, color: dark ? colors.paper : colors.ink }}>{glyph}</Serif>
      <View style={{ gap: 2 }}>
        <T weight={400} style={{ fontSize: 17, color: dark ? colors.paper : colors.ink }}>
          {title}
        </T>
        <T style={{ fontSize: 12, color: dark ? colors.onInkMuted : colors.text3 }}>{sub}</T>
      </View>
    </Pressable>
  );
}

function Loading() {
  return (
    <Screen edges={['top']}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <T style={{ fontSize: 13, color: colors.text3 }}>Cargando tus cuadernos…</T>
      </View>
    </Screen>
  );
}

function FirstLaunch() {
  const [name, setName] = useState('Clase de los martes');
  const createNotebook = useStore((s) => s.createNotebook);
  const loadSample = useStore((s) => s.loadSample);
  return (
    <Screen edges={['top']}>
      <View style={{ paddingTop: 28, paddingHorizontal: 24 }}>
        <Eyebrow>BIENVENIDA</Eyebrow>
      </View>
      <EmptyState glyph="始" title="Empieza tu primer cuaderno" body="Un cuaderno por curso. Dentro, cada clase es una lección con sus secciones.">
        <T style={{ fontSize: 12, color: colors.text2 }} nativeID="nb-label">
          Nombre del curso
        </T>
        <TextInput
          accessibilityLabelledBy="nb-label"
          accessibilityLabel="Nombre del curso"
          value={name}
          onChangeText={setName}
          style={[sans(300), { height: 50, borderRadius: 14, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, paddingHorizontal: 16, fontSize: 15, color: colors.ink }]}
        />
        <Button label="Crear cuaderno" variant="primary" icon="plus" height={50} onPress={() => createNotebook(name)} />
        <T style={{ fontSize: 12, color: colors.text3, textAlign: 'center' }}>Podrás cambiarlo en cualquier momento.</T>
        <Button label="Probar con una lección de ejemplo" variant="ghost" height={44} textStyle={{ color: colors.text2, fontSize: 13 }} onPress={loadSample} />
      </EmptyState>
    </Screen>
  );
}
