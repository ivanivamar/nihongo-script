import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { InkThumb } from '@/components/Ink';
import { Button, EmptyState, Eyebrow, Header, Kbd, Screen, Serif, T, useWide } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { findWord, kanjiByChar, plain } from '@/data/dictionary';
import { inboxEntries, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { time } from '@/lib/format';
import { colors, sans } from '@/theme';

/** Inbox: clean up low-confidence recognitions and "unsure" items after class. Keyboard-driven on the web. */
export default function Inbox() {
  const wide = useWide();
  const entries = useStore(useShallow((s) => s.entries));
  const items = useMemo(() => inboxEntries({ entries }), [entries]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((e) => e.id === selectedId) ?? items[0];

  const body = items.length === 0 ? (
    <EmptyState glyph="済" title="Bandeja vacía" body="No queda nada por revisar de tus clases. Lo dudoso y lo que no se reconoció llegará aquí." />
  ) : (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      <ScrollView style={wide ? { flexGrow: 0, flexBasis: 320, borderRightWidth: 1, borderColor: colors.line } : { flexGrow: 0, maxHeight: 220 }} contentContainerStyle={{ padding: wide ? 24 : 16, paddingHorizontal: 16, gap: 6 }}>
        {wide && (
          <>
            <T weight={200} accessibilityRole="header" style={{ fontSize: 24, marginHorizontal: 8, marginBottom: 4 }}>
              Bandeja
            </T>
            <T style={{ fontSize: 13, color: colors.text2, marginHorizontal: 8, marginBottom: 14 }}>{items.length} por revisar</T>
          </>
        )}
        {items.map((e) => (
          <ItemRow key={e.id} entry={e} on={e.id === selected?.id} onPress={() => setSelectedId(e.id)} />
        ))}
        {wide && (
          <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderColor: colors.line, flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
            {[
              [['J', 'K'], 'mover'],
              [['Enter'], 'aceptar'],
              [['1–9'], 'elegir'],
              [['E'], 'corregir'],
              [['M'], 'fusionar'],
              [['Supr'], 'eliminar'],
            ].map(([keys, label]) => (
              <View key={label as string} style={{ width: '50%', flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                {(keys as string[]).map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
                <T style={{ fontSize: 12, color: colors.text2 }}>{label as string}</T>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      {selected && <Review key={selected.id} entry={selected} items={items} onSelect={setSelectedId} wide={wide} />}
    </View>
  );

  if (wide) return <WebShell>{body}</WebShell>;
  return (
    <Screen>
      <Header title="Bandeja" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      {body}
    </Screen>
  );
}

function ItemRow({ entry, on, onPress }: { entry: Entry; on: boolean; onPress: () => void }) {
  const low = entry.confidence !== undefined && entry.confidence < 0.6;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ padding: 12, borderRadius: 12, flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: on ? colors.card : 'transparent', borderWidth: 1, borderColor: on ? colors.ink : 'transparent' }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: on ? colors.paper : colors.card, borderWidth: 1, borderColor: colors.lineSoft, alignItems: 'center', justifyContent: 'center' }}>
        {entry.ink?.length ? <InkThumb strokes={entry.ink} width={36} height={36} /> : <T style={{ fontSize: 13 }}>{plain(entry.text).slice(0, 3)}</T>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontSize: 16 }}>{entry.candidates?.length ? entry.candidates.join(' · ') : plain(entry.text)}</T>
        <T style={{ fontSize: 12, color: colors.vermilionDark }}>
          {low ? (entry.confidence ? `Confianza baja · ${Math.round(entry.confidence * 100)}%` : 'Sin reconocer') : 'Marcada como dudosa'}
        </T>
      </View>
      <T style={{ fontSize: 11, color: colors.text3 }}>{time(entry.createdAt)}</T>
    </Pressable>
  );
}

function Review({ entry, items, onSelect, wide }: { entry: Entry; items: Entry[]; onSelect: (id: string) => void; wide: boolean }) {
  const { updateEntry, deleteEntry, mergeEntries, entries } = useStore(useShallow((s) => ({ updateEntry: s.updateEntry, deleteEntry: s.deleteEntry, mergeEntries: s.mergeEntries, entries: s.entries })));
  const candidates = entry.candidates?.length ? entry.candidates : [];
  const [pick, setPick] = useState(Math.max(0, candidates.indexOf(plain(entry.text))));
  const [fixing, setFixing] = useState(false);
  const [fix, setFix] = useState(plain(entry.text));
  const idx = items.findIndex((x) => x.id === entry.id);
  const next = items[idx + 1] ?? items[idx - 1];
  const duplicate = entries.find((e) => e.id !== entry.id && plain(e.text) === plain(fixing ? fix : candidates[pick] ?? entry.text));
  const low = entry.confidence !== undefined && entry.confidence < 0.6;

  const accept = () => {
    const text = fixing ? fix.trim() : candidates[pick] ?? entry.text;
    const w = findWord(plain(text));
    const k = kanjiByChar.get(plain(text));
    updateEntry(entry.id, {
      text: w?.text ?? text,
      meanings: w?.meanings ?? (k ? k.meaning.split(', ') : entry.meanings),
      reading: w?.reading ?? entry.reading,
      type: entry.type === 'note' && w ? 'word' : entry.type === 'note' && k ? 'kanji' : entry.type,
      confidence: undefined,
      candidates: undefined,
      unsure: false,
    });
    if (next) onSelect(next.id);
  };
  const remove = () => {
    deleteEntry(entry.id);
    if (next) onSelect(next.id);
  };
  const merge = () => {
    if (!duplicate) return;
    mergeEntries(duplicate.id, entry.id);
    if (next) onSelect(next.id);
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Enter') accept();
        if (e.key === 'Escape') setFixing(false);
        return;
      }
      if (e.key === 'Enter') accept();
      else if (e.key === 'j') items[idx + 1] && onSelect(items[idx + 1].id);
      else if (e.key === 'k') items[idx - 1] && onSelect(items[idx - 1].id);
      else if (e.key === 'e') {
        e.preventDefault();
        setFixing(true);
      } else if (e.key === 'm') merge();
      else if (e.key === 'Delete' || e.key === 'Backspace') remove();
      else if (/^[1-9]$/.test(e.key) && candidates[Number(e.key) - 1]) setPick(Number(e.key) - 1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: wide ? 40 : 16, paddingHorizontal: wide ? 48 : 20, gap: 32 }}>
      <View style={{ flexDirection: 'row', gap: 40, flexWrap: 'wrap' }}>
        {entry.ink?.length ? (
          <View style={{ flexBasis: wide ? 320 : '100%', gap: 10 }}>
            <Eyebrow>TU TRAZO ORIGINAL · {time(entry.createdAt)}</Eyebrow>
            <View style={{ height: wide ? 320 : 200, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
              <InkThumb strokes={entry.ink} width={wide ? 240 : 160} height={wide ? 240 : 160} strokeWidth={5} />
            </View>
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 280, gap: 14 }}>
          {candidates.length ? (
            <>
              <Eyebrow>CANDIDATOS</Eyebrow>
              {candidates.map((c, i) => {
                const k = kanjiByChar.get(c);
                const w = findWord(c);
                return (
                  <Pressable
                    key={c}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: pick === i }}
                    onPress={() => setPick(i)}
                    style={{ paddingVertical: 16, paddingHorizontal: 18, borderRadius: 16, borderWidth: pick === i ? 1.5 : 1, borderColor: pick === i ? colors.ink : colors.line, backgroundColor: colors.card, flexDirection: 'row', gap: 18, alignItems: 'center' }}
                  >
                    {wide && <Kbd>{i + 1}</Kbd>}
                    <Serif style={{ fontSize: 48, lineHeight: 56 }}>{c}</Serif>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T style={{ fontSize: 16 }}>{k?.meaning ?? w?.meanings.join(', ') ?? '—'}</T>
                      {k && <T style={{ fontSize: 12, color: colors.text2 }}>{[...k.on, ...k.kun].join(' · ')}</T>}
                    </View>
                  </Pressable>
                );
              })}
              {low && candidates.length > 1 && kanjiByChar.get(candidates[0])?.lookalikes?.some((l) => l.char === candidates[1]) && (
                <T style={{ fontSize: 13, lineHeight: 21, color: colors.text2 }}>Son kanji que se confunden. Mira la longitud de las horizontales y el contexto de la frase en que lo oíste.</T>
              )}
            </>
          ) : (
            <>
              <Eyebrow>{low ? 'SIN RECONOCER' : 'DUDOSA'}</Eyebrow>
              {entry.type === 'kanji' ? <Serif style={{ fontSize: 56 }}>{plain(entry.text)}</Serif> : <Furigana text={entry.text} size={32} weight={200} />}
              <T style={{ fontSize: 15 }}>{entry.meanings.join(', ')}</T>
              {entry.notes ? <T style={{ fontSize: 13, color: colors.vermilionDark }}>Nota: «{entry.notes}»</T> : null}
            </>
          )}
          {fixing && (
            <TextInput
              autoFocus
              accessibilityLabel="Corregir texto"
              value={fix}
              onChangeText={setFix}
              style={[sans(300), { height: 52, borderRadius: 12, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, paddingHorizontal: 14, fontSize: 22, color: colors.ink }]}
            />
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', paddingTop: 24, borderTopWidth: 1, borderColor: colors.line }}>
        <Button label={candidates.length ? `Aceptar ${fixing ? fix : candidates[pick]}` : low ? 'Guardar corrección' : 'Quitar duda'} variant="primary" height={44} onPress={accept} trailing={wide ? <T style={{ color: colors.onInkMuted, fontSize: 12 }}>Enter</T> : undefined} />
        <Button label="Corregir" height={44} onPress={() => setFixing(true)} trailing={wide ? <T style={{ color: colors.text3, fontSize: 12 }}>E</T> : undefined} />
        {duplicate && <Button label={`Fusionar con ${plain(duplicate.text)}`} height={44} onPress={merge} trailing={wide ? <T style={{ color: colors.text3, fontSize: 12 }}>M</T> : undefined} />}
        <Button label="Eliminar" variant="danger" height={44} style={{ marginLeft: 'auto' }} onPress={remove} />
      </View>
      {next && next.id !== entry.id && (
        <Pressable onPress={() => onSelect(next.id)} style={{ paddingVertical: 18, paddingHorizontal: 20, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: '#DAD6CF', borderStyle: 'dashed', flexDirection: 'row', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
          <Eyebrow>SIGUIENTE</Eyebrow>
          <T style={{ fontSize: 20 }}>{plain(next.text)}</T>
          {next.notes ? <T style={{ fontSize: 13, color: colors.text2 }}>Nota: «{next.notes}»</T> : null}
        </Pressable>
      )}
    </ScrollView>
  );
}
