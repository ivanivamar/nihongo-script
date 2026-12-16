import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, Serif, T, Toggle } from '@/components/ui';
import { kanjiByChar, plain } from '@/data/dictionary';
import { entriesOfLesson, useStore } from '@/data/store';
import type { Entry, EntryType } from '@/data/types';
import { colors } from '@/theme';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const GROUPS: { type: EntryType; title: string }[] = [
  { type: 'word', title: 'PALABRAS' },
  { type: 'kanji', title: 'KANJI' },
  { type: 'grammar', title: 'GRAMÁTICA' },
  { type: 'sentence', title: 'FRASES' },
  { type: 'expression', title: 'EXPRESIONES' },
  { type: 'note', title: 'NOTAS' },
];

/** Lesson study sheet: a clean printable page grouped by type, with a furigana toggle. */
export default function StudySheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lesson, notebook, entries } = useStore(useShallow((s) => ({ lesson: s.lessons.find((l) => l.id === id), notebook: s.notebooks[0], entries: s.entries })));
  const list = useMemo(() => entriesOfLesson({ entries }, id), [entries, id]);
  const [furigana, setFurigana] = useState(true);
  const ruby = furigana ? 'show' : 'hide';
  if (!lesson) return null;
  const d = new Date(lesson.date);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.sand }} contentContainerStyle={{ alignItems: 'center', paddingBottom: 40 }}>
      <View {...({ dataSet: { printHide: 'true' } } as object)} style={{ width: '100%', maxWidth: 860, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Pressable accessibilityRole="link" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 }}>
          <Icon name="back" size={16} color={colors.text2} />
          <T style={{ fontSize: 13, color: colors.text2 }}>Lección {lesson.number}</T>
        </Pressable>
        <View style={{ marginLeft: 'auto', height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: '#DAD6CF', backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Toggle accessibilityLabel="Furigana" value={furigana} onValueChange={setFurigana} style={{ transform: [{ scale: 0.8 }] }} />
          <T style={{ fontSize: 13 }}>Furigana</T>
        </View>
        {Platform.OS === 'web' && <Button label="Imprimir / PDF" variant="primary" height={36} textStyle={{ fontSize: 13 }} onPress={() => window.print()} />}
      </View>

      <View style={{ width: '100%', maxWidth: 820, backgroundColor: colors.card, paddingVertical: 64, paddingHorizontal: Platform.OS === 'web' ? 72 : 24, gap: 36 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap', paddingBottom: 20, borderBottomWidth: 1, borderColor: colors.ink }}>
          <View>
            <T style={{ fontSize: 12, letterSpacing: 0.96, color: colors.text2 }}>{notebook?.name.toUpperCase()}{lesson.topic ? ` · ${lesson.topic.toUpperCase()}` : ''}</T>
            <T weight={200} accessibilityRole="header" style={{ fontSize: 36, marginTop: 4 }}>
              Lección {lesson.number}
            </T>
          </View>
          <T style={{ fontSize: 14, color: colors.text2 }}>
            {d.getDate()} de {MONTHS[d.getMonth()]} de {d.getFullYear()} · {list.length} {list.length === 1 ? 'entrada' : 'entradas'}
          </T>
        </View>

        {GROUPS.map(({ type, title }) => {
          const items = list.filter((e) => e.type === type);
          if (!items.length) return null;
          return (
            <View key={type} style={{ gap: 12 }}>
              <T weight={400} style={{ fontSize: 12, letterSpacing: 0.96, color: colors.vermilionDark }}>
                {title}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>{items.map((e) => <SheetItem key={e.id} entry={e} ruby={ruby} />)}</View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function SheetItem({ entry, ruby }: { entry: Entry; ruby: 'show' | 'hide' }) {
  if (entry.type === 'kanji') {
    const k = kanjiByChar.get(plain(entry.text));
    return (
      <View style={{ width: '50%', flexDirection: 'row', gap: 18, alignItems: 'center', paddingRight: 32 }}>
        <Serif style={{ fontSize: 56, lineHeight: 64 }}>{entry.text}</Serif>
        <View style={{ gap: 2, flex: 1 }}>
          <T style={{ fontSize: 15 }}>{k?.meaning ?? entry.meanings.join(', ')}</T>
          {k && <T style={{ fontSize: 13, color: colors.text2 }}>{[k.on.join('・'), k.kun.join('・')].filter(Boolean).join(' / ')}</T>}
          {k && <T style={{ fontSize: 13, color: colors.text2 }}>{k.strokes} trazos · radical {k.radical}</T>}
        </View>
      </View>
    );
  }
  if (entry.type === 'grammar' || entry.type === 'sentence' || entry.type === 'note') {
    const ex = entry.examples[0];
    return (
      <View style={{ width: '100%', flexDirection: 'row', gap: 24, flexWrap: 'wrap' }}>
        <View style={{ width: entry.type === 'grammar' ? 180 : '100%' }}>
          <Furigana text={entry.text} size={entry.type === 'grammar' ? 22 : 18} ruby={ruby} />
        </View>
        <View style={{ flex: 1, minWidth: 240, gap: 4 }}>
          <T style={{ fontSize: 14, color: colors.text2 }}>
            {entry.meanings.join(', ')}
            {entry.unsure ? <T style={{ fontSize: 14, color: colors.vermilionDark }}> · dudosa{entry.notes ? `: ${entry.notes}` : ''}</T> : null}
          </T>
          {entry.type === 'grammar' && ex && (
            <>
              <Furigana text={ex.jp} size={18} ruby={ruby} />
              {ex.es ? <T style={{ fontSize: 13, color: colors.text2 }}>{ex.es}</T> : null}
            </>
          )}
        </View>
      </View>
    );
  }
  return (
    <View style={{ width: '50%', flexDirection: 'row', gap: 16, alignItems: 'flex-end', paddingRight: 32 }}>
      <Furigana text={entry.text} size={24} ruby={ruby} />
      <T style={{ fontSize: 14, color: colors.text2, flexShrink: 1, paddingBottom: 4 }}>{entry.meanings.join(', ')}</T>
    </View>
  );
}
