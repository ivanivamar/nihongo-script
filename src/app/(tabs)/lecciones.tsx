import { Link, Redirect, router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Icon } from '@/components/Icon';
import { Chip, EmptyState, Screen, Scroll, T, useWide } from '@/components/ui';
import { plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { dayLabel } from '@/lib/format';
import { colors } from '@/theme';

/** Lessons by date, newest first. */
/** On desktop the workspace already lists notebooks and lessons. */
export default function LessonsRoute() {
  const wide = useWide();
  return wide ? <Redirect href="/" /> : <Lessons />;
}

function Lessons() {
  const { notebooks, lessons, entries } = useStore(useShallow((s) => ({ notebooks: s.notebooks, lessons: s.lessons, entries: s.entries })));
  const sorted = useMemo(() => [...lessons].sort((a, b) => +new Date(b.date) - +new Date(a.date)), [lessons]);
  return (
    <Screen edges={['top']}>
      <View style={{ paddingTop: 24, paddingHorizontal: 24, paddingBottom: 8 }}>
        <T style={{ fontSize: 12, letterSpacing: 0.96, color: colors.text3 }}>{notebooks[0]?.name.toUpperCase()}</T>
        <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
          Lecciones
        </T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 12 }}>
          {(
            [
              ['/kanji', 'Mapa de kanji'],
              ['/tabla', 'Tabla'],
              ['/lector', 'Lector'],
              ['/progreso', 'Progreso'],
            ] as const
          ).map(([href, label]) => (
            <Chip key={href} label={label} onPress={() => router.push(href)} />
          ))}
        </ScrollView>
      </View>
      {sorted.length === 0 ? (
        <EmptyState glyph="空" title="Aún no hay lecciones" body="Cada clase que empieces o cada captura de hoy crea la lección del día." />
      ) : (
        <Scroll contentStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 10 }}>
          {sorted.map((l) => {
            const items = entries.filter((e) => e.lessonId === l.id);
            const unsure = items.filter((e) => e.unsure).length;
            return (
              <Link key={l.id} href={`/leccion/${l.id}`} asChild>
                <Pressable accessibilityRole="link" style={{ padding: 16, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
                    <T weight={400} style={{ fontSize: 16, flex: 1 }}>
                      Lección {l.number}
                    </T>
                    <T style={{ fontSize: 12, color: colors.text3 }}>{dayLabel(l.date)}</T>
                    <Icon name="chevron" size={16} color={colors.text3} />
                  </View>
                  <T style={{ fontSize: 15 }} numberOfLines={1}>
                    {items.slice(0, 6).map((e) => plain(e.text)).join(' · ') || 'Sin entradas'}
                  </T>
                  <T style={{ fontSize: 12, color: colors.text2 }}>
                    {items.length} {items.length === 1 ? 'entrada' : 'entradas'}
                    {unsure ? <T style={{ fontSize: 12, color: colors.vermilionDark }}> · {unsure} {unsure === 1 ? 'duda' : 'dudas'}</T> : null}
                  </T>
                </Pressable>
              </Link>
            );
          })}
        </Scroll>
      )}
    </Screen>
  );
}
