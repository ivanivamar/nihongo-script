import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';

import { Button, T } from './ui';
import { SECTION_TYPES, sectionMeta } from '@/data/store';
import type { SectionKind } from '@/data/types';
import { colors, sans } from '@/theme';

/**
 * The dialog that opens a class section: "Clase de hoy" for the first one and
 * "Siguiente sección" for each new activity. A custom title makes it «Notas».
 */
export function SectionDialog({
  title,
  subtitle,
  initial,
  initialTitle,
  hint,
  confirmLabel,
  onCancel,
  onConfirm,
  onFinish,
}: {
  title: string;
  subtitle: string;
  initial: SectionKind;
  initialTitle?: string;
  hint?: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: (kind: SectionKind, title: string) => void;
  onFinish?: () => void;
}) {
  const [kind, setKind] = useState<SectionKind>(initial);
  const [name, setName] = useState(initialTitle ?? sectionMeta(initial).label);
  const presetTitles = SECTION_TYPES.map((s) => s.label);

  const pick = (k: SectionKind) => {
    setKind(k);
    if (!name || presetTitles.includes(name)) setName(sectionMeta(k).label);
    else if (!name.startsWith(sectionMeta(k).label)) setName(sectionMeta(k).label);
  };
  const onTitle = (t: string) => {
    setName(t);
    const preset = SECTION_TYPES.find((s) => t.startsWith(s.label));
    if (!preset && t.trim()) setKind('notes');
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
      <Pressable accessibilityLabel="Cerrar" onPress={onCancel} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.scrim }} />
      <View style={{ flex: 1, justifyContent: 'center', padding: 20 }} pointerEvents="box-none">
        <View
          accessibilityRole="none"
          accessibilityLabel={title}
          style={{
            alignSelf: 'center',
            width: '100%',
            maxWidth: 420,
            backgroundColor: colors.card,
            borderRadius: 22,
            paddingTop: 22,
            paddingHorizontal: 20,
            paddingBottom: 18,
            gap: 18,
            shadowColor: '#000',
            shadowOpacity: 0.18,
            shadowRadius: 25,
            shadowOffset: { width: 0, height: 20 },
            elevation: 12,
          }}
        >
          <View style={{ gap: 2 }}>
            <T accessibilityRole="header" style={{ fontSize: 20 }}>
              {title}
            </T>
            <T style={{ fontSize: 12, color: colors.text3 }}>{subtitle}</T>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de sección" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SECTION_TYPES.map((s) => {
              const on = kind === s.kind;
              return (
                <Pressable
                  key={s.kind}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => pick(s.kind)}
                  style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.ink : colors.line, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <T style={{ fontSize: 13 }}>
                    {s.jp} {s.label}
                  </T>
                  {s.kind === initial && hint ? (
                    <T weight={400} style={{ fontSize: 10, color: colors.indigo }}>
                      {hint}
                    </T>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          <View style={{ gap: 6 }}>
            <T style={{ fontSize: 12, color: colors.text2 }}>Título</T>
            <TextInput
              accessibilityLabel="Título de la sección"
              value={name}
              onChangeText={onTitle}
              style={[sans(300), { height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, paddingHorizontal: 14, fontSize: 15, color: colors.ink }]}
            />
            <T style={{ fontSize: 11, color: colors.text3 }}>Al elegir una opción se rellena; puedes cambiarlo. Con un título propio, el tipo es «Notas».</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Cancelar" style={{ flex: 1 }} onPress={onCancel} />
            <Button label={confirmLabel} variant="primary" style={{ flex: 1 }} onPress={() => onConfirm(kind, name.trim() || sectionMeta(kind).label)} />
          </View>
          {onFinish && <Button label="Terminar la clase" variant="ghost" height={40} textStyle={{ color: colors.text2, fontSize: 13 }} onPress={onFinish} />}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
