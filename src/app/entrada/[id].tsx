import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ConjugationTable, DetailTabs, EntryEditor, EntryHero, Examples, firstTab, KanjiLinks, Notes, type DetailTab } from '@/components/EntryDetail';
import { ConflictCard } from '@/components/Sync';
import { Button, EmptyState, Header, Screen, Scroll, T, TYPE_LABEL } from '@/components/ui';
import { useStore } from '@/data/store';
import { colors } from '@/theme';

export default function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useStore((s) => s.entries.find((e) => e.id === id));
  const lesson = useStore((s) => s.lessons.find((l) => l.id === entry?.lessonId));
  const [tab, setTab] = useState<DetailTab | null>(null);
  const [editing, setEditing] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!entry) {
    return (
      <Screen>
        <Header onBack={back} />
        <EmptyState glyph="無" title="Esta entrada ya no existe" />
      </Screen>
    );
  }
  const current = tab ?? firstTab(entry);

  return (
    <Screen>
      <Header
        onBack={back}
        center
        title={`${lesson ? `Lección ${lesson.number} · ` : ''}${TYPE_LABEL[entry.type]}`}
        right={<Button label={editing ? 'Cerrar' : 'Editar'} variant="ghost" height={44} onPress={() => setEditing((v) => !v)} />}
      />
      <Scroll contentStyle={{ paddingBottom: 32 }}>
        <View style={{ paddingHorizontal: 24, paddingTop: 4, paddingBottom: 18 }}>
          {editing ? <EntryEditor entry={entry} onDone={() => (useStore.getState().entries.some((e) => e.id === entry.id) ? setEditing(false) : back())} /> : <EntryHero entry={entry} />}
        </View>
        <View style={{ paddingHorizontal: 24, paddingBottom: 12 }}>
          <ConflictCard entry={entry} />
        </View>
        {entry.unsure && entry.notes ? (
          <View style={{ marginHorizontal: 24, marginBottom: 12, padding: 12, borderRadius: 12, backgroundColor: colors.vermilionSoft }}>
            <T style={{ fontSize: 13, color: colors.vermilionDeep }}>Dudosa · {entry.notes}</T>
          </View>
        ) : null}
        <DetailTabs entry={entry} tab={current} onTab={setTab} />
        <View style={{ paddingHorizontal: 24, paddingTop: 16, gap: 16 }}>
          {current === 'kanji' && <KanjiLinks entry={entry} />}
          {current === 'conj' && (
            <>
              <ConjugationTable entry={entry} />
              <KanjiLinks entry={entry} />
            </>
          )}
          {current === 'examples' && <Examples entry={entry} />}
          {current === 'notes' && <Notes entry={entry} />}
        </View>
      </Scroll>
    </Screen>
  );
}
