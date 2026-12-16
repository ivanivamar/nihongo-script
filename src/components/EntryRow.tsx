import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Furigana } from './Furigana';
import { Serif, StatusDot, T, TYPE_SHORT } from './ui';
import { plain } from '@/data/dictionary';
import type { Entry } from '@/data/types';
import { time } from '@/lib/format';
import { colors } from '@/theme';

/** Entry card (list item): status dot, main text with furigana, short Spanish meaning, type and time. */
export function EntryRow({ entry, last, meta }: { entry: Entry; last?: boolean; meta?: string }) {
  const isKanji = entry.type === 'kanji';
  return (
    <Link href={`/entrada/${entry.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          paddingVertical: 10,
          borderBottomWidth: last ? 0 : 1,
          borderColor: colors.lineSoft,
        }}
      >
        <StatusDot status={entry.status} unsure={entry.unsure} />
        {entry.type === 'sentence' ? (
          <T style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
            {plain(entry.text)}
          </T>
        ) : (
          <>
            <View style={{ minWidth: 96, maxWidth: 170 }}>
              {isKanji ? <Serif style={{ fontSize: 24 }}>{entry.text}</Serif> : <Furigana text={entry.text} size={entry.type === 'grammar' ? 20 : 22} />}
            </View>
            <T style={{ flex: 1, fontSize: 13, color: colors.text2 }} numberOfLines={1}>
              {entry.meanings[0] ?? (entry.enrichment === 'queued' ? 'Completando…' : '')}
            </T>
          </>
        )}
        <T style={{ fontSize: 11, color: colors.text3 }}>{meta ?? `${TYPE_SHORT[entry.type]} · ${time(entry.createdAt)}`}</T>
      </Pressable>
    </Link>
  );
}
