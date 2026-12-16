import * as Speech from 'expo-speech';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Furigana } from './Furigana';
import { InkThumb } from './Ink';
import { AIMarker, Button, Eyebrow, IconButton, Serif, StatusText, T, Toggle } from './ui';
import { kanjiByChar, plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { conjugate } from '@/lib/conjugate';
import { readingOf } from '@/lib/furigana';
import { colors, sans } from '@/theme';

export function speak(entry: Pick<Entry, 'text' | 'reading'>) {
  Speech.stop();
  Speech.speak(entry.reading ?? readingOf(entry.text), { language: 'ja-JP', rate: 0.9 });
}

const SOURCE_LABEL = { dictionary: 'Diccionario', ai: 'IA', mine: 'Tuyo', teacher: 'Profesora', class: 'De la clase' } as const;

export function EntryHero({ entry, compact }: { entry: Entry; compact?: boolean }) {
  const [showInk, setShowInk] = useState(false);
  const isKanji = entry.type === 'kanji';
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View style={{ gap: 6, flex: 1 }}>
          {isKanji ? (
            <Serif style={{ fontSize: compact ? 56 : 72, lineHeight: compact ? 70 : 88 }}>{entry.text}</Serif>
          ) : (
            <Furigana text={entry.text} size={entry.type === 'sentence' ? 24 : compact ? 40 : 44} weight={200} />
          )}
          <T style={{ fontSize: compact ? 20 : 17 }}>{entry.meanings.join(', ') || (entry.enrichment === 'queued' ? 'Pendiente de completar' : '—')}</T>
          {entry.meaningsLang === 'en' ? <T style={{ fontSize: 11, color: colors.text3 }}>Significado en inglés: JMdict aún no tiene traducción al español</T> : null}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {entry.pos ? <T style={{ fontSize: 12, color: colors.text3 }}>{entry.pos} ·</T> : null}
            <StatusText status={entry.status} unsure={entry.unsure} />
          </View>
        </View>
        <View style={{ gap: 8, alignItems: 'flex-end' }}>
          <IconButton icon="audio" label="Escuchar pronunciación" bordered onPress={() => speak(entry)} />
          {entry.ink?.length ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ver tu trazo original"
              onPress={() => setShowInk((v) => !v)}
              style={{ width: compact ? 96 : 72, height: compact ? 56 : 44, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}
            >
              <InkThumb strokes={entry.ink} width={compact ? 84 : 62} height={compact ? 48 : 34} />
            </Pressable>
          ) : null}
        </View>
      </View>
      {showInk && entry.ink && (
        <View style={{ height: 220, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
          <InkThumb strokes={entry.ink} width={200} height={200} strokeWidth={4} />
        </View>
      )}
    </View>
  );
}

export function KanjiLinks({ entry }: { entry: Entry }) {
  const chars = (entry.kanji ?? []).filter((c) => c !== plain(entry.text) || entry.type !== 'kanji');
  if (!chars.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Eyebrow>KANJI</Eyebrow>
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        {chars.map((c) => {
          const k = kanjiByChar.get(c);
          return (
            <Link key={c} href={`/kanji/${encodeURIComponent(c)}`} asChild>
              <Pressable
                accessibilityRole="link"
                style={{ flexGrow: 1, flexBasis: 140, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', gap: 10, alignItems: 'center' }}
              >
                <Serif style={{ fontSize: 30 }}>{c}</Serif>
                <View>
                  <T style={{ fontSize: 12, color: colors.text2 }}>{k?.meaning.split(',')[0] ?? 'sin datos aún'}</T>
                  {k && <T style={{ fontSize: 12, color: colors.text2 }}>{k.strokes} trazos</T>}
                </View>
              </Pressable>
            </Link>
          );
        })}
      </View>
    </View>
  );
}

export function ConjugationTable({ entry }: { entry: Entry }) {
  const rows = conjugate(plain(entry.text), entry.verbClass);
  if (!rows.length) return <T style={{ fontSize: 13, color: colors.text3 }}>Sin conjugación para este tipo de entrada.</T>;
  return (
    <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14 }}>
      {rows.map((r, i) => (
        <View key={r.label} style={{ flexDirection: 'row', borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderColor: colors.lineSoft }}>
          <T style={{ width: '42%', paddingVertical: 12, paddingHorizontal: 16, fontSize: 13, color: colors.text2 }}>{r.label}</T>
          <T style={{ paddingVertical: 12, paddingHorizontal: 16, fontSize: 17 }}>{r.form}</T>
        </View>
      ))}
    </View>
  );
}

export function Examples({ entry }: { entry: Entry }) {
  const update = useStore((s) => s.updateEntry);
  const hasAI = entry.examples.some((e) => e.source === 'ai');
  return (
    <View style={{ gap: 12 }}>
      {hasAI && <AIMarker locked={entry.aiLocked} onLock={() => update(entry.id, { aiLocked: !entry.aiLocked })} />}
      {entry.examples.length === 0 && <T style={{ fontSize: 13, color: colors.text3 }}>Aún no hay ejemplos. Los de clase se añaden al terminar la clase.</T>}
      {entry.examples.map((ex, i) => (
        <View key={i} style={{ gap: 2 }}>
          <Furigana text={ex.jp} size={17} />
          {ex.es ? <T style={{ fontSize: 13, color: colors.text2 }}>{ex.es}</T> : null}
          <T style={{ fontSize: 11, color: colors.text3 }}>{SOURCE_LABEL[ex.source]}</T>
        </View>
      ))}
    </View>
  );
}

export function Notes({ entry }: { entry: Entry }) {
  const update = useStore((s) => s.updateEntry);
  return (
    <View style={{ gap: 10 }}>
      <TextInput
        accessibilityLabel="Tus notas"
        multiline
        placeholder="Añade el ejemplo de la profesora o un comentario"
        placeholderTextColor={colors.text3}
        defaultValue={entry.notes}
        onChangeText={(t) => update(entry.id, { notes: t })}
        style={[sans(300), { minHeight: 96, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, padding: 14, fontSize: 14, color: colors.ink, textAlignVertical: 'top' }]}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={{ fontSize: 14 }}>Marcar como dudosa</T>
        <Toggle
          accessibilityLabel="Marcar como dudosa"
          value={!!entry.unsure}
          onValueChange={(v) => update(entry.id, { unsure: v })}
        />
      </View>
    </View>
  );
}

/** Edit sheet: fix text, meanings, type; delete. */
export function EntryEditor({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const update = useStore((s) => s.updateEntry);
  const del = useStore((s) => s.deleteEntry);
  const [text, setText] = useState(entry.text);
  const [meanings, setMeanings] = useState(entry.meanings.join(', '));
  const field = [sans(300), { height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, paddingHorizontal: 14, fontSize: 16, color: colors.ink }];
  return (
    <View style={{ gap: 12 }}>
      <T style={{ fontSize: 12, color: colors.text2 }}>Texto (lecturas entre llaves: {'{経験|けいけん}'})</T>
      <TextInput accessibilityLabel="Texto" value={text} onChangeText={setText} style={field} />
      <T style={{ fontSize: 12, color: colors.text2 }}>Significados, separados por comas</T>
      <TextInput accessibilityLabel="Significados" value={meanings} onChangeText={setMeanings} style={field} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          label="Eliminar"
          variant="danger"
          onPress={() => {
            del(entry.id);
            onDone();
          }}
        />
        <View style={{ flex: 1 }} />
        <Button label="Cancelar" onPress={onDone} />
        <Button
          label="Guardar"
          variant="primary"
          onPress={() => {
            update(entry.id, { text, meanings: meanings.split(',').map((m) => m.trim()).filter(Boolean) });
            onDone();
          }}
        />
      </View>
    </View>
  );
}

export type DetailTab = 'kanji' | 'conj' | 'examples' | 'notes';

export function DetailTabs({ entry, tab, onTab }: { entry: Entry; tab: DetailTab; onTab: (t: DetailTab) => void }) {
  const tabs: { id: DetailTab; label: string }[] = [
    ...(entry.kanji?.length && entry.type !== 'kanji' ? [{ id: 'kanji' as const, label: 'Kanji' }] : []),
    ...(entry.verbClass ? [{ id: 'conj' as const, label: 'Conjugación' }] : []),
    { id: 'examples', label: 'Ejemplos' },
    { id: 'notes', label: 'Notas' },
  ];
  return (
    <View accessibilityRole="tablist" style={{ paddingHorizontal: 24, flexDirection: 'row', gap: 20, borderBottomWidth: 1, borderColor: colors.line }}>
      {tabs.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === t.id }}
          onPress={() => onTab(t.id)}
          style={{ paddingVertical: 10, borderBottomWidth: 1.5, borderColor: tab === t.id ? colors.ink : 'transparent', marginBottom: -1 }}
        >
          <T weight={tab === t.id ? 400 : 300} style={{ fontSize: 14, color: tab === t.id ? colors.ink : colors.text3 }}>
            {t.label}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

export function firstTab(entry: Entry): DetailTab {
  if (entry.verbClass) return 'conj';
  if (entry.kanji?.length && entry.type !== 'kanji') return 'kanji';
  return 'examples';
}

