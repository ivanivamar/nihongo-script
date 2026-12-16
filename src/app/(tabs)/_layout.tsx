import { Tabs } from 'expo-router/js-tabs';

import { BottomNav } from '@/components/BottomNav';
import { useWide } from '@/components/ui';
import { colors } from '@/theme';

export default function TabsLayout() {
  const wide = useWide();
  return (
    <Tabs
      tabBar={(props) => (wide ? null : <BottomNav {...props} />)}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.paper } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Capturar' }} />
      <Tabs.Screen name="lecciones" options={{ title: 'Lecciones' }} />
      <Tabs.Screen name="repasar" options={{ title: 'Repasar' }} />
      <Tabs.Screen name="buscar" options={{ title: 'Buscar' }} />
    </Tabs>
  );
}
