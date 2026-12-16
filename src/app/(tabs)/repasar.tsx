import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Button, Chip, Screen, Scroll, Serif, T } from '@/components/ui';
import { plain } from '@/data/dictionary';
import { dueEntryIds, latestLesson, useStore } from '@/data/store';
import { colors } from '@/theme';

type Filter = 'all' | 'lesson' | 'week' | 'unsure';

/** Practice hub: choose how to practise. */
export default function PracticeHub() {
  const { entries, lesson, dueIds } = useStore(useShallow((s) => ({ entries: s.entries, lesson: latestLesson(s), dueIds: dueEntryIds(s).join(',') })));
  const [filter, setFilter] = useState<Filter>('all');

  const scoped = useMemo(() => {
    const weekAgo = Date.now() - 7 * 864e5;
    return entries.filter((e) => {
      if (filter === 'lesson') return e.lessonId === lesson?.id;
      if (filter === 'week') return +new Date(e.createdAt) >= weekAgo;
      if (filter === 'unsure') return e.unsure;
      return true;
    });
  }, [entries, filter, lesson]);
  const ids = new Set(scoped.map((e) => e.id));
  const due = dueIds ? dueIds.split(',').filter((id) => ids.has(id)) : [];
  const sentences = scoped.filter((e) => e.type === 'sentence');
  const kanji = scoped.filter((e) => e.type === 'kanji');
  const looked = scoped.filter((e) => e.lookedUp);
  const unsure = scoped.filter((e) => e.unsure);

  const open = (list: string[]) => list.length && router.push(`/repaso?ids=${list.join(',')}`);

  return (
    <Screen edges={['top']}>
      <View style={{ paddingTop: 24, paddingHorizontal: 24, paddingBottom: 8, gap: 12 }}>
        <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
          Practicar
        </T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Chip label="Todo" selected={filter === 'all'} onPress={() => setFilter('all')} />
          {lesson && <Chip label={`Lección ${lesson.number}`} selected={filter === 'lesson'} onPress={() => setFilter('lesson')} />}
          <Chip label="Esta semana" selected={filter === 'week'} onPress={() => setFilter('week')} />
          <Chip label="Dudas" selected={filter === 'unsure'} onPress={() => setFilter('unsure')} />
        </ScrollView>
      </View>
      <Scroll contentStyle={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 16, gap: 10 }}>
        <Mode dark glyph="復" title="Repaso del día" sub={due.length ? `Tarjetas que tocan hoy · unos ${Math.max(1, Math.round(due.length * 0.4))} min` : 'Nada pendiente hoy'} count={due.length} onPress={() => (due.length ? open(due) : router.push('/repaso'))} />
        <Mode glyph="読" title="Leer frases" sub={`Las frases de la hoja, sin furigana${lesson && filter === 'lesson' ? ` · L${lesson.number}` : ''}`} count={sentences.length} onPress={() => router.push(`/leer${sentences.length ? `?ids=${sentences.map((e) => e.id).join(',')}` : ''}`)} />
        <Mode glyph="書" title="Escribir kanji" sub={`De memoria, a partir del significado${kanji.length ? ` · ${kanji.slice(0, 4).map((k) => plain(k.text)).join(' ')}` : ''}`} count={kanji.length} onPress={() => router.push(`/escritura?chars=${encodeURIComponent(kanji.map((k) => plain(k.text)).join(''))}`)} />
        <Mode glyph="探" title="Lo que consultaste" sub={`Palabras que miraste en clase${looked.length ? ` · ${looked.slice(0, 3).map((k) => plain(k.text)).join(' ')}` : ''}`} count={looked.length} onPress={() => open(looked.map((e) => e.id))} />
        <Mode glyph="？" title="Tus dudas" sub="Repásalas antes de la próxima clase" count={unsure.length} onPress={() => (lesson ? router.push(`/leccion/${lesson.id}?filtro=dudas`) : undefined)} />
        <View style={{ marginTop: 6, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.sand, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T style={{ flex: 1, fontSize: 13, lineHeight: 20, color: colors.text2 }}>Sesión rápida: 5 minutos mezclando todo{lesson ? ` lo de la lección ${lesson.number}` : ''}</T>
          <Button label="5 min" height={36} textStyle={{ fontSize: 13 }} style={{ paddingHorizontal: 14 }} onPress={() => router.push(`/repaso?quick=1${lesson ? `&lesson=${lesson.id}` : ''}`)} />
        </View>
        <Button label="Hoja de práctica de kanji para imprimir" icon="print" variant="ghost" height={44} textStyle={{ fontSize: 13, color: colors.text2 }} onPress={() => router.push('/hoja-practica')} />
      </Scroll>
    </Screen>
  );
}

function Mode({ glyph, title, sub, count, dark, onPress }: { glyph: string; title: string; sub: string; count: number; dark?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${count}. ${sub}`}
      onPress={onPress}
      style={({ pressed }) => [
        { paddingVertical: 16, paddingHorizontal: 18, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 16 },
        dark ? { backgroundColor: colors.ink } : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Serif style={{ fontSize: 34, lineHeight: 40, width: 44, textAlign: 'center', color: dark ? colors.paper : colors.ink }}>{glyph}</Serif>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={400} style={{ fontSize: 16, color: dark ? colors.paper : colors.ink }}>
          {title}
        </T>
        <T style={{ fontSize: 12, lineHeight: 17, color: dark ? colors.onInkMuted : colors.text2 }} numberOfLines={2}>
          {sub}
        </T>
      </View>
      <T weight={200} style={{ fontSize: 24, color: dark ? colors.paper : colors.ink }}>
        {count}
      </T>
    </Pressable>
  );
}
