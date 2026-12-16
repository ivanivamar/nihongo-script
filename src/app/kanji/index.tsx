import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Icon } from '@/components/Icon';
import { Chip, EmptyState, Header, Screen, Serif, T, useWide } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { getKanji, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { kanjiMastery, MASTERY_LABEL, MASTERY_STYLE, RADICAL_ES, type KanjiMastery, type Mastery } from '@/lib/mastery';
import { colors } from '@/theme';

type Group = 'radical' | 'grade' | 'none';
const GRADE_LABEL = (g?: number) => (!g ? 'Fuera del jōyō' : g <= 6 ? `${g}.º de primaria` : g === 8 ? 'Secundaria (jōyō)' : 'Jinmeiyō (nombres)');

/** Kanji map (phone) and Kanji wall (web): every kanji met, coloured by mastery. */
export default function KanjiOverview() {
  const ready = useDictionary();
  const wide = useWide();
  const { entries, cards } = useStore(useShallow((s) => ({ entries: s.entries, cards: s.cards })));
  const all = useMemo(() => kanjiMastery(entries, cards).sort((a, b) => a.firstSeen.localeCompare(b.firstSeen)), [entries, cards]);
  const [group, setGroup] = useState<Group>(wide ? 'none' : 'radical');
  const [level, setLevel] = useState<Mastery | null>(null);
  const [hover, setHover] = useState<KanjiMastery | null>(null);

  const list = level ? all.filter((k) => k.level === level) : all;
  const counts = (['new', 'learning', 'good', 'mastered'] as Mastery[]).map((m) => [m, all.filter((k) => k.level === m).length] as const);

  const groups = useMemo(() => {
    if (group === 'none') return [{ key: '', label: '', items: list }];
    const map = new Map<string, KanjiMastery[]>();
    for (const k of list) {
      const info = getKanji(k.char);
      const key = group === 'radical' ? info?.radical || '？' : GRADE_LABEL(info?.grade);
      map.set(key, [...(map.get(key) ?? []), k]);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .map(([key, items]) => ({ key, label: group === 'radical' ? `${key}${RADICAL_ES[key] ? ` · ${RADICAL_ES[key].toUpperCase()}` : ''}` : key.toUpperCase(), items }));
  }, [list, group, ready]);

  const tileSize = wide ? 64 : 52;
  const legend = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
      {counts.map(([m, n]) => (
        <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: level === m }} onPress={() => setLevel(level === m ? null : m)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: level && level !== m ? 0.45 : 1 }}>
          <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: MASTERY_STYLE[m].bg, borderWidth: 1, borderColor: MASTERY_STYLE[m].border }} />
          <T style={{ fontSize: 12, color: colors.text2 }}>
            {MASTERY_LABEL[m]} {wide ? <T style={{ fontSize: 12, color: colors.text3 }}>{n}</T> : null}
          </T>
        </Pressable>
      ))}
    </View>
  );

  const grid = (
    <View style={{ gap: 22 }}>
      {groups.map((g) => (
        <View key={g.key} style={{ gap: 10 }}>
          {g.label ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T style={{ fontSize: 11, letterSpacing: 0.66, color: colors.text3 }}>{g.label}</T>
              <T style={{ fontSize: 11, color: colors.text3 }}>{g.items.length}</T>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: wide ? 10 : 8 }}>
            {g.items.map((k) => {
              const st = MASTERY_STYLE[k.level];
              const on = hover?.char === k.char;
              return (
                <Pressable
                  key={k.char}
                  accessibilityRole="link"
                  accessibilityLabel={`${k.char}, ${MASTERY_LABEL[k.level]}`}
                  onPress={() => router.push(`/kanji/${encodeURIComponent(k.char)}`)}
                  onHoverIn={() => setHover(k)}
                  onHoverOut={() => setHover((h) => (h?.char === k.char ? null : h))}
                  onFocus={() => setHover(k)}
                  style={{ width: tileSize, height: tileSize, borderRadius: 10, backgroundColor: st.bg, borderWidth: 1, borderColor: on ? colors.vermilion : st.border, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Serif style={{ fontSize: wide ? 30 : 24, color: st.fg }}>{k.char}</Serif>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );

  const empty = <EmptyState glyph="漢" title="Aún no hay kanji" body="Los kanji de las palabras que guardes aparecerán aquí, coloreados según lo bien que los sabes." />;

  if (wide) {
    const info = hover ? getKanji(hover.char) : undefined;
    return (
      <WebShell>
        <ScrollView contentContainerStyle={{ paddingVertical: 28, paddingHorizontal: 40, gap: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <View>
              <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
                Kanji
              </T>
              <T style={{ fontSize: 13, color: colors.text2 }}>{all.length} kanji en tus lecciones</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Chip label="Sin agrupar" selected={group === 'none'} onPress={() => setGroup('none')} />
              <Chip label="Por radical" selected={group === 'radical'} onPress={() => setGroup('radical')} />
              <Chip label="Por curso escolar" selected={group === 'grade'} onPress={() => setGroup('grade')} />
            </View>
          </View>
          {legend}
          <View style={{ flexDirection: 'row', gap: 32, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>{all.length ? grid : empty}</View>
            <View style={{ width: 260 }}>
              {hover && (
                <View accessibilityRole="summary" style={{ backgroundColor: colors.ink, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Serif style={{ fontSize: 40, color: colors.paper }}>{hover.char}</Serif>
                    <T style={{ fontSize: 15, color: colors.paper, flex: 1 }}>{info?.meaning ?? '—'}</T>
                  </View>
                  {info && (
                    <T style={{ fontSize: 12, color: colors.onInkMuted }}>
                      {[info.on.join('・'), info.kun.join('・')].filter(Boolean).join(' / ')} · {info.strokes} trazos · {info.radical}
                    </T>
                  )}
                  <T style={{ fontSize: 12, color: colors.onInkMuted }}>
                    {MASTERY_LABEL[hover.level][0].toUpperCase() + MASTERY_LABEL[hover.level].slice(1)} · {Math.round(hover.pct * 100)}% · {hover.words} {hover.words === 1 ? 'palabra tuya' : 'palabras tuyas'}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <T style={{ fontSize: 12, color: colors.vermilionOnInk }}>Clic para ver y practicar</T>
                    <Icon name="arrow" size={12} color={colors.vermilionOnInk} />
                  </View>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </WebShell>
    );
  }

  return (
    <Screen>
      <Header title="Mapa de kanji" onBack={() => (router.canGoBack() ? router.back() : router.replace('/lecciones'))} />
      <T style={{ fontSize: 12, color: colors.text3, paddingHorizontal: 24, marginTop: -12, marginBottom: 8 }}>{all.length} kanji en tus lecciones</T>
      <View style={{ paddingHorizontal: 20, gap: 12, paddingBottom: 12 }}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6 }}>
          <Chip label="Por radical" selected={group === 'radical'} onPress={() => setGroup('radical')} />
          <Chip label="Por curso escolar" selected={group === 'grade'} onPress={() => setGroup('grade')} />
        </View>
        {legend}
      </View>
      {all.length ? <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>{grid}</ScrollView> : empty}
    </Screen>
  );
}
