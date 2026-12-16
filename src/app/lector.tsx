import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Button, Eyebrow, Header, Screen, StatusText, T, Toggle, useWide } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { findWord, plain, useDictionary } from '@/data/dictionary';
import { toMarkup } from '@/lib/furigana';
import { latestLesson, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { tokenize } from '@/lib/tokenize';
import { colors, sans } from '@/theme';

const SAMPLE = '先週、私は新しいアパートに引っ越しました。引っ越しの前に、近所の人にあいさつをしておきました。駅から近くて便利ですが、まだ周りの店をよく知りません。週末に町を歩いてみるようにしています。';
const isKanji = (s: string) => /[㐀-鿿]/.test(s);

/** Reader: paste a Japanese text; saved words are underlined, new ones marked, click to add. */
export default function Reader() {
  useDictionary();
  const wide = useWide();
  const { entries, lesson, lessons, readerText, setSettings, addEntry } = useStore(
    useShallow((s) => ({ entries: s.entries, lesson: latestLesson(s), lessons: s.lessons, readerText: s.settings.readerText, setSettings: s.setSettings, addEntry: s.addEntry })),
  );
  const [text, setText] = useState(readerText ?? '');
  const [pasting, setPasting] = useState(!readerText);
  const [furigana, setFurigana] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [ignored, setIgnored] = useState<string[]>([]);

  // Saved entries by plain text, plus verb stems so 引っ越しました finds 引っ越し / 働いた finds 働く.
  const saved = useMemo(() => {
    const m = new Map<string, Entry>();
    for (const e of entries) {
      const p = plain(e.text).replace(/^〜/, '');
      m.set(p, e);
      const stem = p.match(/^(.*[㐀-鿿])[ぁ-ん]+$/)?.[1];
      if (stem && e.type === 'word' && !m.has(stem)) m.set(stem, e);
    }
    return m;
  }, [entries]);

  const tokens = useMemo(() => tokenize(text, entries.map((e) => e.text)), [text, entries]);
  const words = useMemo(() => {
    const newOnes: string[] = [];
    const known: { w: string; e: Entry }[] = [];
    for (const t of tokens) {
      if (!isKanji(t.text) || t.counter) continue;
      const w = t.lemma ?? t.text; // 働いた counts as 働く
      const e = saved.get(w);
      if (e) {
        if (!known.some((k) => k.e.id === e.id)) known.push({ w, e });
      } else if (t.known && !newOnes.includes(w) && !ignored.includes(w)) newOnes.push(w);
    }
    return { newOnes, known };
  }, [tokens, saved, ignored]);

  const lessonNo = (id: string) => lessons.find((l) => l.id === id)?.number;
  const add = (w: string) => {
    const d = findWord(w);
    addEntry({ type: 'word', text: d?.text ?? w, lessonId: lesson?.id, examples: [{ jp: sentenceWith(text, w), source: 'mine' }] });
  };

  const article = pasting ? (
    <View style={{ gap: 10 }}>
      <TextInput
        accessibilityLabel="Texto en japonés"
        multiline
        autoFocus
        placeholder="Pega aquí un texto en japonés: los deberes, una noticia fácil, la lectura de clase…"
        placeholderTextColor={colors.text3}
        value={text}
        onChangeText={setText}
        style={[sans(300), { minHeight: 240, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, padding: 24, fontSize: 20, lineHeight: 36, color: colors.ink, textAlignVertical: 'top', outlineStyle: 'none' } as object]}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Leer" variant="primary" disabled={!text.trim()} onPress={() => { setSettings({ readerText: text }); setPasting(false); }} />
        {!text && <Button label="Probar con un texto de ejemplo" variant="ghost" onPress={() => setText(SAMPLE)} />}
      </View>
    </View>
  ) : (
    <View style={{ maxWidth: 760, paddingVertical: wide ? 36 : 20, paddingHorizontal: wide ? 40 : 20, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}>
      {tokens.flatMap((t, i) => {
        if (!isKanji(t.text))
          return Array.from(t.text).map((ch, c) => (
            <T key={`${i}-${c}`} style={{ fontSize: wide ? 26 : 21, lineHeight: wide ? 46 : 38, paddingTop: furigana ? 12 : 0 }}>
              {ch}
            </T>
          ));
        const w = t.lemma ?? t.text;
        const isSaved = saved.has(w);
        const isNew = !isSaved && t.known && !t.counter && !ignored.includes(w);
        const on = selected === w;
        // Furigana for the word as written (はたらいた over 働いた), not its dictionary form.
        const reading = furigana ? t.reading ?? findWord(w)?.reading : undefined;
        const marked = reading ? toMarkup(t.text, reading) : undefined;
        return [
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`${t.text}${isSaved ? ', ya guardada' : isNew ? ', nueva para ti' : ''}`}
            onPress={() => setSelected(on ? null : w)}
            style={[
              { borderBottomWidth: isSaved || isNew ? 1.5 : 0, borderStyle: 'dashed', borderColor: isSaved ? colors.indigoDash : colors.vermilion, marginBottom: 6 },
              on && { backgroundColor: colors.vermilionHighlight, borderRadius: 3 },
            ]}
          >
            {marked && marked !== t.text ? (
              <Furigana text={marked} size={wide ? 26 : 21} />
            ) : (
              <T style={{ fontSize: wide ? 26 : 21, lineHeight: wide ? 40 : 32, paddingTop: furigana ? 12 : 0 }}>{t.text}</T>
            )}
          </Pressable>,
        ];
      })}
    </View>
  );

  const side = !pasting && (
    <View style={{ gap: 24, width: wide ? 360 : undefined }}>
      <View style={{ gap: 4 }}>
        <Eyebrow>NUEVAS · {words.newOnes.length}</Eyebrow>
        {words.newOnes.length === 0 && <T style={{ fontSize: 13, color: colors.text3, paddingVertical: 6 }}>Ninguna palabra nueva en este texto.</T>}
        {words.newOnes.map((w) => {
          const d = findWord(w);
          const on = selected === w;
          return (
            <Pressable key={w} onPress={() => setSelected(on ? null : w)} style={{ paddingVertical: 10, paddingHorizontal: on ? 12 : 0, borderRadius: 12, backgroundColor: on ? colors.card : 'transparent', borderWidth: on ? 1 : 0, borderColor: colors.ink, gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
                <View style={{ width: 90 }}>{d ? <Furigana text={d.text} size={18} /> : <T style={{ fontSize: 18 }}>{w}</T>}</View>
                <T style={{ flex: 1, fontSize: 13, color: colors.text2 }} numberOfLines={2}>
                  {d?.meanings.slice(0, 2).join(', ')}
                </T>
                {!on && <Button label="Añadir" height={32} textStyle={{ fontSize: 12 }} style={{ paddingHorizontal: 12 }} onPress={() => add(w)} />}
              </View>
              {on && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label={`Añadir a L${lesson?.number ?? ''}`} variant="primary" height={34} textStyle={{ fontSize: 12 }} onPress={() => add(w)} />
                  <Button label="Ignorar" variant="ghost" height={34} textStyle={{ fontSize: 12, color: colors.text2 }} onPress={() => setIgnored((x) => [...x, w])} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <View style={{ gap: 4 }}>
        <Eyebrow>YA GUARDADAS · {words.known.length}</Eyebrow>
        {words.known.map(({ w, e }) => (
          <Pressable key={e.id} accessibilityRole="link" onPress={() => router.push(`/entrada/${e.id}`)} style={{ paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T style={{ width: 90, fontSize: 18 }}>{plain(e.text) || w}</T>
            <T style={{ flex: 1, fontSize: 13, color: colors.text2 }} numberOfLines={1}>
              {e.meanings[0] ?? ''} · L{lessonNo(e.lessonId)}
            </T>
            <StatusText status={e.status} unsure={e.unsure} />
          </Pressable>
        ))}
      </View>
      {words.newOnes.length > 1 && lesson && (
        <Button label={`Añadir las ${words.newOnes.length} nuevas a Lección ${lesson.number}`} variant="primary" onPress={() => words.newOnes.forEach(add)} />
      )}
    </View>
  );

  const body = (
    <ScrollView contentContainerStyle={{ paddingVertical: wide ? 28 : 8, paddingHorizontal: wide ? 40 : 16, paddingBottom: 40, gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        {wide && (
          <View>
            <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
              Lector
            </T>
            <T style={{ fontSize: 13, color: colors.text2 }}>Pega un texto en japonés</T>
          </View>
        )}
        {!pasting && (
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Button label="Pegar otro texto" height={36} textStyle={{ fontSize: 13 }} onPress={() => { setText(''); setPasting(true); setSelected(null); }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Toggle accessibilityLabel="Furigana" value={furigana} onValueChange={setFurigana} />
              <T style={{ fontSize: 13 }}>Furigana</T>
            </View>
          </View>
        )}
      </View>
      {!pasting && (
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 18, borderBottomWidth: 2, borderStyle: 'dashed', borderColor: colors.indigoDash }} />
            <T style={{ fontSize: 12, color: colors.text2 }}>ya guardada</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 18, borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: colors.vermilion }} />
            <T style={{ fontSize: 12, color: colors.text2 }}>nueva para ti</T>
          </View>
        </View>
      )}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 32, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 1 : undefined, alignSelf: 'stretch' }}>{article}</View>
        {side}
      </View>
    </ScrollView>
  );

  if (wide) return <WebShell>{body}</WebShell>;
  return (
    <Screen>
      <Header title="Lector" onBack={() => (router.canGoBack() ? router.back() : router.replace('/lecciones'))} />
      {body}
    </Screen>
  );
}

/** The sentence of the text that contains a word, kept as the entry's example. */
function sentenceWith(text: string, w: string) {
  const parts = text.split(/(?<=[。！？!?\n])/);
  return (parts.find((p) => p.includes(w)) ?? w).trim();
}
