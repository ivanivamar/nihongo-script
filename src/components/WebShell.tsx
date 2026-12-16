import { Link, router, usePathname } from 'expo-router';
import { ReactNode, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Icon } from './Icon';
import { SyncBadge } from './Sync';
import { T } from './ui';
import { dueEntryIds, inboxEntries, useStore } from '@/data/store';
import { colors, sans } from '@/theme';

/** Desktop header from the web designs: wordmark, search, sections, sync state. */
export function WebShell({ children, search, onSearch }: { children: ReactNode; search?: string; onSearch?: (q: string) => void }) {
  const path = usePathname();
  // Outside the workspace the box isn't live: Enter opens the workspace filtered by the query.
  const [draft, setDraft] = useState('');
  const live = !!onSearch;
  const { inbox, due } = useStore(useShallow((s) => ({ inbox: inboxEntries(s).length, due: dueEntryIds(s).length })));
  const items = [
    { href: '/', label: 'Cuadernos', match: (p: string) => p === '/' },
    { href: '/bandeja', label: 'Bandeja', count: inbox, alert: true, match: (p: string) => p.startsWith('/bandeja') },
    { href: '/repaso', label: 'Repasar', count: due, match: (p: string) => p.startsWith('/repaso') },
    { href: '/tabla', label: 'Tabla', match: (p: string) => p.startsWith('/tabla') },
    { href: '/kanji', label: 'Kanji', match: (p: string) => p.startsWith('/kanji') },
    { href: '/lector', label: 'Lector', match: (p: string) => p.startsWith('/lector') },
    { href: '/progreso', label: 'Progreso', match: (p: string) => p.startsWith('/progreso') },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <View
        {...({ dataSet: { printHide: 'true' } } as object)}
        style={{ minHeight: 60, paddingHorizontal: 24, borderBottomWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', alignContent: 'center', gap: 24, flexWrap: 'wrap', paddingVertical: 10 }}
      >
        <T style={{ fontSize: 18, letterSpacing: 0.36 }}>
          日本語<T style={{ color: colors.vermilion, fontSize: 18 }}>·</T>Script
        </T>
        <View
          style={{ flex: 1, maxWidth: 480, height: 38, borderRadius: 19, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}
        >
          <Icon name="search" size={16} color={colors.text3} />
          <TextInput
            accessibilityLabel="Buscar"
            placeholder="Buscar en japonés o español"
            placeholderTextColor={colors.text3}
            value={live ? search : draft}
            onChangeText={live ? onSearch : setDraft}
            onSubmitEditing={live ? undefined : () => draft.trim() && router.push({ pathname: '/', params: { q: draft.trim() } })}
            returnKeyType="search"
            style={[sans(300), { flex: 1, fontSize: 13, color: colors.ink, outlineStyle: 'none' } as object]}
          />
        </View>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4 }}>
          {items.map((it) => {
            const current = it.match(path);
            return (
              <Link key={it.href} href={it.href} asChild>
                <Pressable accessibilityRole="link" accessibilityState={{ selected: current }} style={{ paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', gap: 4, alignItems: 'baseline' }}>
                  <T weight={current ? 400 : 300} style={{ fontSize: 14, color: current ? colors.ink : colors.text2 }}>
                    {it.label}
                  </T>
                  {it.count ? <T style={{ fontSize: 11, color: it.alert ? colors.vermilionDark : colors.text3 }}>{it.count}</T> : null}
                </Pressable>
              </Link>
            );
          })}
        </View>
        <View style={{ marginLeft: 'auto' }}>
          <SyncBadge />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Link href="/teclear" asChild>
            <Pressable accessibilityRole="link" style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="plus" size={14} />
              <T style={{ fontSize: 13 }}>Añadir</T>
            </Pressable>
          </Link>
          <Link href="/ajustes" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Ajustes" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="settings" size={18} />
            </Pressable>
          </Link>
        </View>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
