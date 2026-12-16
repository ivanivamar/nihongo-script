import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { EntryRow } from '@/components/EntryRow';
import { Button, Chip, EmptyState, Header, Screen, Scroll, T, TYPE_LABEL, useWide } from '@/components/ui';
import { entriesOfLesson, useStore } from '@/data/store';
import { dayLabel } from '@/lib/format';
import { colors } from '@/theme';

/** A lesson page with all its entries in order, and an "unsure" filter. */
/** On desktop a lesson opens in the workspace (list + detail side by side). */
export default function LessonRoute() {
  const wide = useWide();
  const { id, filtro } = useLocalSearchParams<{ id: string; filtro?: string }>();
  return wide ? <Redirect href={{ pathname: '/', params: { lesson: id, ...(filtro === 'dudas' ? { unsure: '1' } : {}) } }} /> : <LessonPage />;
}

function LessonPage() {
  const { id, filtro } = useLocalSearchParams<{ id: string; filtro?: string }>();
  const { lesson, entries } = useStore(useShallow((s) => ({ lesson: s.lessons.find((l) => l.id === id), entries: s.entries })));
  const [onlyUnsure, setOnlyUnsure] = useState(filtro === 'dudas');
  const list = useMemo(() => entriesOfLesson({ entries }, id).filter((e) => !onlyUnsure || e.unsure), [entries, id, onlyUnsure]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!lesson) {
    return (
      <Screen>
        <Header onBack={back} />
        <EmptyState glyph="無" title="Lección no encontrada" />
      </Screen>
    );
  }
  return (
    <Screen>
      <Header onBack={back} right={<Button label="Hoja de estudio" variant="ghost" height={44} onPress={() => router.push(`/hoja/${lesson.id}`)} />} />
      <View style={{ paddingHorizontal: 24, paddingBottom: 12, gap: 2 }}>
        <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
          Lección {lesson.number}
        </T>
        <T style={{ fontSize: 13, color: colors.text3 }}>{dayLabel(lesson.date)}</T>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
          <Chip label="Todas" selected={!onlyUnsure} onPress={() => setOnlyUnsure(false)} />
          <Chip label="Dudosas" selected={onlyUnsure} onPress={() => setOnlyUnsure(true)} />
        </View>
      </View>
      {list.length === 0 ? (
        <EmptyState glyph="空" title={onlyUnsure ? 'Sin dudas en esta lección' : 'Lección vacía'} body={onlyUnsure ? undefined : 'Empieza la clase o teclea una palabra para llenarla.'}>
          {!onlyUnsure && <Button label="Teclear una palabra" icon="keyboard" onPress={() => router.push('/teclear')} />}
        </EmptyState>
      ) : (
        <Scroll contentStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}>
          {list.map((e, i) => (
            <View key={e.id}>
              <EntryRow entry={e} last={i === list.length - 1} meta={TYPE_LABEL[e.type]} />
              {e.unsure && e.notes ? <T style={{ fontSize: 12, color: colors.vermilionDark, paddingLeft: 20, paddingBottom: 8 }}>{e.notes}</T> : null}
            </View>
          ))}
        </Scroll>
      )}
    </Screen>
  );
}
