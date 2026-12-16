import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Chip, Eyebrow, Header, Screen, Scroll, T, Toggle, useWide } from '@/components/ui';
import { dictionarySource, hasSpanish, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { SyncBadge, SyncErrorDetail } from '@/components/Sync';
import { signOut, useAuthUser } from '@/lib/sync';
import type { Settings } from '@/data/types';
import { colors, sans } from '@/theme';

export default function SettingsScreen() {
  useDictionary();
  const wide = useWide();
  const user = useAuthUser();
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const notebook = useStore((s) => s.notebooks[0]);
  const [key, setKey] = useState(settings.geminiKey ?? '');
  const [model, setModel] = useState(settings.geminiModel);
  const field = [sans(300), { height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, fontSize: 15, color: colors.ink }];

  const account = (
    <Group title="CUENTA Y SINCRONIZACIÓN">
      {user && (
        <>
          <T style={{ fontSize: 15 }}>{user.email ?? user.displayName}</T>
          <SyncBadge />
          <SyncErrorDetail />
          <T style={{ fontSize: 12, lineHeight: 18, color: colors.text3 }}>Tus cuadernos, entradas y repasos se sincronizan entre el móvil y el ordenador. La clave de Gemini se queda solo en este dispositivo.</T>
          <Button label="Cerrar sesión" onPress={() => signOut()} />
          <T style={{ fontSize: 12, color: colors.text3 }}>Al cerrar sesión se borra la copia de este dispositivo; tus datos siguen en la cuenta.</T>
        </>
      )}
    </Group>
  );
  const level = (
    <Group title="NIVEL">
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {(['N5', 'N4', 'N3', 'N2', 'N1'] as Settings['level'][]).map((l) => (
          <Chip key={l} label={l} selected={settings.level === l} onPress={() => setSettings({ level: l })} />
        ))}
      </View>
      <T style={{ fontSize: 12, color: colors.text3 }}>Las explicaciones y ejemplos se ajustan a este nivel.</T>
    </Group>
  );
  const furigana = (
    <Group title="FURIGANA">
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Chip label="Siempre" selected={settings.furigana === 'always'} onPress={() => setSettings({ furigana: 'always' })} />
        <Chip label="Solo kanji que no sabes" selected={settings.furigana === 'unknown'} onPress={() => setSettings({ furigana: 'unknown' })} />
        <Chip label="Nunca" selected={settings.furigana === 'never'} onPress={() => setSettings({ furigana: 'never' })} />
      </View>
      <Row label="Ocultar lecturas en clase" value={settings.hideReadingsInClass} onChange={(v) => setSettings({ hideReadingsInClass: v })} />
    </Group>
  );
  const review = (
    <Group title="REPASO">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={{ fontSize: 15 }}>Límite diario de tarjetas</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[20, 50, 100].map((n) => (
            <Chip key={n} label={String(n)} selected={settings.dailyLimit === n} onPress={() => setSettings({ dailyLimit: n })} />
          ))}
        </View>
      </View>
    </Group>
  );
  const ai = (
    <Group title="EXPLICACIONES CON IA (GEMINI)">
      <T style={{ fontSize: 13, lineHeight: 20, color: colors.text2 }}>
        Usa tu propia clave del nivel gratuito de Gemini. Se guarda solo en este dispositivo y se envía únicamente a Google al pedir una explicación.
      </T>
      <TextInput accessibilityLabel="Clave de la API de Gemini" value={key} onChangeText={setKey} placeholder="Clave de la API" placeholderTextColor={colors.text3} secureTextEntry autoCapitalize="none" autoCorrect={false} style={field} />
      <TextInput accessibilityLabel="Modelo de Gemini" value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} style={field} />
      <Button label="Guardar" variant="primary" onPress={() => setSettings({ geminiKey: key.trim() || undefined, geminiModel: model.trim() || 'gemini-2.5-flash' })} />
    </Group>
  );
  const dictionary = (
    <Group title="DICCIONARIO">
      <T style={{ fontSize: 14 }}>{dictionarySource()}</T>
      {!hasSpanish() && (
        <T style={{ fontSize: 13, lineHeight: 20, color: colors.text2 }}>
          Este paquete solo trae significados en inglés. Para los significados en español de JMdict, ejecuta «npm run data:words» en el proyecto (descarga JMdict de EDRDG) y vuelve a compilar la app.
        </T>
      )}
      <T style={{ fontSize: 12, color: colors.text3 }}>Kanji: KANJIDIC2 con significados en español · trazos: KanjiVG · reconocimiento de escritura en el dispositivo.</T>
    </Group>
  );
  const notebookGroup = (
    <Group title="CUADERNO">
      {notebook && <T style={{ fontSize: 15 }}>{notebook.name}</T>}
    </Group>
  );
  const credits = (
    <T style={{ fontSize: 11, lineHeight: 17, color: colors.text3 }}>
      Datos: JMdict y KANJIDIC2 © EDRDG (CC BY-SA 4.0), KanjiVG © Ulrich Apel (CC BY-SA 3.0).
    </T>
  );

  if (wide)
    // Desktop: groups as cards in two columns under a page title.
    return (
      <Screen>
        <Scroll contentStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 24 }}>
          <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
            Ajustes
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 340, gap: 20 }}>
              {account}
              {notebookGroup}
            </View>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 340, gap: 20 }}>
              {level}
              {furigana}
              {review}
            </View>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 340, gap: 20 }}>
              {ai}
              {dictionary}
            </View>
          </View>
          {credits}
        </Scroll>
      </Screen>
    );

  return (
    <Screen>
      <Header title="Ajustes" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Scroll contentStyle={{ paddingHorizontal: 24, paddingBottom: 32, gap: 24 }}>
        {account}
        {level}
        {furigana}
        {review}
        {ai}
        {dictionary}
        {notebookGroup}
        {credits}
      </Scroll>
    </Screen>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const wide = useWide();
  return (
    <View style={[{ gap: 10 }, wide && { padding: 24, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }]}>
      <Eyebrow>{title}</Eyebrow>
      {children}
    </View>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      <T style={{ fontSize: 15 }}>{label}</T>
      <Toggle accessibilityLabel={label} value={value} onValueChange={onChange} />
    </View>
  );
}
