import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from './Icon';
import { T } from './ui';
import { colors } from '@/theme';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Capturar', icon: 'pen' },
  lecciones: { label: 'Lecciones', icon: 'book' },
  repasar: { label: 'Repasar', icon: 'cards' },
  buscar: { label: 'Buscar', icon: 'search' },
};

/** The design's bottom navigation: four areas, a vermilion bar under the current one. */
export function BottomNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Principal"
      style={{
        height: 72 + insets.bottom,
        paddingBottom: insets.bottom,
        borderTopWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.paper,
        flexDirection: 'row',
      }}
    >
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const focused = state.index === i;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            onPress={() => {
              const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
            }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            <Icon name={tab.icon} size={22} color={focused ? colors.ink : colors.text3} strokeWidth={focused ? 1.3 : 1.2} />
            <T weight={focused ? 400 : 300} style={{ fontSize: 11, color: focused ? colors.ink : colors.text3 }}>
              {tab.label}
            </T>
            <View style={{ width: 16, height: 2, borderRadius: 2, backgroundColor: focused ? colors.vermilion : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
}
