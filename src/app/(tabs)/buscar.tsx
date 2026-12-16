import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { EntryRow } from '@/components/EntryRow';
import { Icon } from '@/components/Icon';
import { Button, Chip, EmptyState, IconButton, Screen, Scroll, T, TYPE_LABEL, useWide } from '@/components/ui';
import { useStore } from '@/data/store';
import type { EntryType } from '@/data/types';
import { searchEntries } from '@/lib/search';
import { colors, sans } from '@/theme';

/** On desktop search lives in the top bar and filters the workspace. */
export default function SearchRoute() {
  const wide = useWide();
  return wide ? <Redirect href="/" /> : <Search />;
}

function Search() {
  const entries = useStore(useShallow((s) => s.entries));
  const [q, setQ] = useState('');
  const [type, setType] = useState<EntryType | null>(null);
  const [unsure, setUnsure] = useState(false);
  const results = useMemo(
    () => searchEntries(entries, q).filter((e) => (!type || e.type === type) && (!unsure || e.unsure)),
    [entries, q, type, unsure],
  );
  return (
    <Screen edges={['top']}>
      <View style={{ paddingTop: 20, paddingHorizontal: 20, gap: 12 }}>
        <View style={{ height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6, gap: 8 }}>
          <Icon name="search" size={18} color={colors.text3} />
          <TextInput
            accessibilityLabel="Buscar"
            placeholder="Japonés, kana o español"
            placeholderTextColor={colors.text3}
            value={q}
            onChangeText={setQ}
            autoCapitalize="none"
            style={[sans(300), { flex: 1, fontSize: 17, color: colors.ink, outlineStyle: 'none' } as object]}
          />
          {q ? <IconButton icon="close" label="Borrar búsqueda" size={40} color={colors.text3} onPress={() => setQ('')} /> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Chip label="Dudosas" selected={unsure} onPress={() => setUnsure(!unsure)} />
          {(Object.keys(TYPE_LABEL) as EntryType[]).map((t) => (
            <Chip key={t} label={TYPE_LABEL[t]} selected={type === t} onPress={() => setType(type === t ? null : t)} />
          ))}
        </ScrollView>
        <T style={{ fontSize: 12, color: colors.text3 }}>
          {results.length} {results.length === 1 ? 'resultado' : 'resultados'} · Gboard a mano también sirve para buscar
        </T>
      </View>
      {results.length === 0 ? (
        <EmptyState glyph="無" title="Sin resultados" body={`Nada con «${q}» en tus entradas.`}>
          <Button label={`Buscar «${q}» en el diccionario`} icon="search" onPress={() => router.push('/teclear')} />
        </EmptyState>
      ) : (
        <Scroll contentStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
          {results.map((e, i) => (
            <EntryRow key={e.id} entry={e} last={i === results.length - 1} meta={TYPE_LABEL[e.type]} />
          ))}
        </Scroll>
      )}
    </Screen>
  );
}
