import { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Button, Serif, T, useWide } from './ui';
import { useStore } from '@/data/store';
import type { Settings } from '@/data/types';
import { colors } from '@/theme';

type HintKey = keyof NonNullable<Settings['classHints']>;
const NONE: NonNullable<Settings['classHints']> = {};

/** Which class-mode help is still to show, and a way to mark one as seen (synced with the settings). */
export function useClassHints() {
  const stored = useStore((s) => s.settings.classHints);
  const seen = stored ?? NONE;
  const done = (k: HintKey) => useStore.getState().setSettings({ classHints: { ...useStore.getState().settings.classHints, [k]: true } });
  return { seen, done };
}

const POINTS: { icon: IconName | 'plus'; title: string; body: string; dashed?: boolean }[] = [
  { icon: 'pen', title: 'Escribe lo que quieras', body: 'Kanji, frases de la hoja, ejercicios, notas en español. Nada se traduce solo.' },
  { icon: 'search', title: 'Mantén pulsado para consultar', body: 'Ves la lectura y el significado. Lo que consultes irá a tu repaso.' },
  { icon: 'lasso', title: 'Rodea para guardar', body: 'El lazo convierte algo en entrada. «?» marca una duda.' },
  { icon: 'plus', title: 'Una sección por actividad', body: 'Cuando cambiéis de actividad, toca «Siguiente». «Terminar» cierra la clase.' },
];

/** First time in class mode: what the notepad does (ClassFirstRun). */
export function ClassIntro({ onStart }: { onStart: () => void }) {
  const wide = useWide();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(26,26,24,0.36)', justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center', padding: 16 }}>
      <View
        accessibilityRole="none"
        accessibilityLabel="Bienvenida al modo clase"
        style={{ width: '100%', maxWidth: 440, backgroundColor: colors.card, borderRadius: 24, paddingTop: 24, paddingHorizontal: 22, paddingBottom: 18, gap: 18, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 25, shadowOffset: { width: 0, height: 20 }, elevation: 12 }}
      >
        <View style={{ gap: 6 }}>
          <Serif style={{ fontSize: 36, lineHeight: 40 }} accessibilityElementsHidden importantForAccessibility="no">
            帳
          </Serif>
          <T weight={200} accessibilityRole="header" style={{ marginTop: 8, fontSize: 22 }}>
            Tu cuaderno de clase
          </T>
          <T style={{ fontSize: 13, lineHeight: 20, color: colors.text2 }}>Escribe como en papel. La app solo te ayuda cuando se lo pides.</T>
        </View>
        <View style={{ gap: 14 }}>
          {POINTS.map((p) => (
            <View key={p.title} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Icon name={p.icon as IconName} size={18} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T weight={400} style={{ fontSize: 14 }}>
                  {p.title}
                </T>
                <T style={{ fontSize: 12, lineHeight: 18, color: colors.text2 }}>{p.body}</T>
              </View>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Button label="Empezar" variant="primary" height={48} style={{ paddingHorizontal: 26 }} textStyle={{ fontSize: 15 }} onPress={onStart} />
        </View>
      </View>
    </View>
  );
}

/** Dark callout card with a "N de 2" counter and "Entendido" (ClassFirstHint / ClassSecondHint). */
function Callout({ title, body, step, onDone, footer }: { title: string; body: string; step: string; onDone: () => void; footer?: ReactNode }) {
  return (
    <View accessibilityRole="none" accessibilityLabel={`Pista: ${title}`} style={{ backgroundColor: colors.ink, borderRadius: 16, padding: 16, gap: 10, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}>
      <T weight={400} style={{ fontSize: 14, color: colors.paper }}>
        {title}
      </T>
      <T style={{ fontSize: 12, lineHeight: 19, color: '#D6D3CC' }}>{body}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 2 }}>
        {footer}
        <T style={{ marginLeft: 'auto', fontSize: 11, color: colors.grey }}>{step}</T>
        <Pressable accessibilityRole="button" onPress={onDone} style={{ height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.paper, justifyContent: 'center' }}>
          <T weight={400} style={{ fontSize: 12 }}>
            Entendido
          </T>
        </Pressable>
      </View>
    </View>
  );
}

/** Hint 1: points up at "Siguiente" in the section bar. Place it right under that bar. */
export function NextHint({ top, onDone }: { top: number; onDone: () => void }) {
  return (
    <View style={{ position: 'absolute', top: top + 12, right: 12, width: 240 }}>
      <View style={{ position: 'absolute', right: 52, top: -6, width: 12, height: 12, backgroundColor: colors.ink, transform: [{ rotate: '45deg' }] }} />
      <Callout
        title="Cuando cambiéis de actividad"
        body="Toca «Siguiente» y elige qué viene: la hoja de frases, una lectura, un ejercicio…"
        step="1 de 2"
        onDone={onDone}
      />
    </View>
  );
}

/** Hint 2: under the first line of a handout or reading section. */
export function LookupHint({ onDone }: { onDone: () => void }) {
  return (
    <View style={{ marginLeft: 44, marginRight: 16, marginTop: 10, marginBottom: 6, maxWidth: 320 }}>
      <View style={{ position: 'absolute', left: 40, top: -6, width: 12, height: 12, backgroundColor: colors.ink, transform: [{ rotate: '45deg' }] }} />
      <Callout
        title="¿No sabes leer una palabra?"
        body="Mantenla pulsada para ver su lectura y significado. Aquí las lecturas quedan ocultas, y lo que consultes irá a tu repaso."
        step="2 de 2"
        onDone={onDone}
        footer={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.vermilion }} />
            <T style={{ fontSize: 11, color: colors.vermilionOnInk }}>marca de consultado</T>
          </View>
        }
      />
    </View>
  );
}
