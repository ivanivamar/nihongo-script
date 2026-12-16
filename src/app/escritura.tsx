import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { DrawPad } from '@/components/Ink';
import { KanjiStrokes, useStrokes } from '@/components/StrokeOrder';
import { Button, EmptyState, Eyebrow, IconButton, Screen, Serif, T, useWide } from '@/components/ui';
import { kanjiByChar, plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Stroke } from '@/data/types';
import { checkWriting, type WritingResult } from '@/lib/writingCheck';
import { colors } from '@/theme';

/** Writing practice: write the kanji from its meaning, then compare. */
export default function WritingPractice() {
  const wide = useWide();
  const { chars } = useLocalSearchParams<{ chars?: string }>();
  const entries = useStore((s) => s.entries);
  const gradeEntry = useStore((s) => s.gradeEntry);
  const list = useMemo(() => {
    const fromParam = chars ? Array.from(decodeURIComponent(chars)) : [];
    const fromEntries = entries.filter((e) => e.type === 'kanji').map((e) => plain(e.text));
    return Array.from(new Set(fromParam.length ? fromParam : fromEntries)).filter((c) => /[㐀-鿿]/.test(c));
  }, [chars, entries]);
  const [i, setI] = useState(0);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [checked, setChecked] = useState<WritingResult | null>(null);
  const [reveal, setReveal] = useState(false);
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const model = useStrokes(list[i] ?? '');

  if (!list.length) {
    return (
      <Screen>
        <View style={{ height: 64, paddingHorizontal: 12, justifyContent: 'center' }}>
          <IconButton icon="close" label="Salir" onPress={exit} />
        </View>
        <EmptyState glyph="書" title="Aún no hay kanji para practicar" body="Los kanji que apuntes en clase aparecerán aquí." />
      </Screen>
    );
  }
  if (i >= list.length) {
    return (
      <Screen>
        <EmptyState glyph="済" title="Práctica terminada" body={`Has escrito ${list.length} ${list.length === 1 ? 'kanji' : 'kanji'} de memoria.`}>
          <Button label="Hecho" variant="primary" onPress={exit} />
        </EmptyState>
      </Screen>
    );
  }

  const char = list[i] ?? '';
  const info = kanjiByChar.get(char);
  const own = entries.find((e) => e.type === 'kanji' && plain(e.text) === char);
  const word = entries.find((e) => e.type === 'word' && plain(e.text).includes(char));
  const meaning = info?.meaning ?? own?.meanings.join(', ') ?? '—';
  const expected = model?.length ?? info?.strokes;

  const next = (gotIt: boolean) => {
    if (own) gradeEntry(own.id, gotIt ? 3 : 1);
    setStrokes([]);
    setChecked(null);
    setReveal(false);
    setI(i + 1);
  };

  return (
    <Screen>
      <View style={{ height: 64, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton icon="close" label="Salir" onPress={exit} />
        <T weight={400} style={{ fontSize: 14 }}>
          Escritura
        </T>
        <T style={{ marginLeft: 'auto', paddingRight: 8, fontSize: 13, color: colors.text2 }}>
          {i + 1} / {list.length}
        </T>
      </View>
      <View style={{ paddingTop: 8, paddingHorizontal: 24, paddingBottom: 20, gap: 6 }}>
        <Eyebrow>ESCRIBE EL KANJI</Eyebrow>
        <T weight={200} style={{ fontSize: 26 }}>
          {meaning}
        </T>
        <T style={{ fontSize: 14, color: colors.text2 }}>
          {word ? `como en ${plain(word.text).replace(char, '□')}` : ''}
          {word?.reading ? <T style={{ color: colors.text3 }}>（{word.reading}）</T> : null}
          {expected ? `${word ? ' · ' : ''}${expected} trazos` : ''}
        </T>
      </View>

      {/* A kanji is written in a square: on desktop the box stays square in the middle of the page. */}
      <View style={{ marginHorizontal: 20, height: wide ? 440 : 350, width: wide ? 440 : undefined, alignSelf: wide ? 'center' : undefined, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
        <DrawPad
          strokes={strokes}
          onChange={(s) => {
            setStrokes(s);
            setChecked(null);
          }}
          width={10}
          color={colors.ink}
          style={[{ flex: 1 }, Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair' } as object) : null]}
          guide={
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <Svg style={{ position: 'absolute', left: 0, top: 0 }} width="100%" height="100%">
                <Line x1="50%" y1="0" x2="50%" y2="100%" stroke={colors.lineSoft} strokeDasharray="6 6" />
                <Line x1="0" y1="50%" x2="100%" y2="50%" stroke={colors.lineSoft} strokeDasharray="6 6" />
              </Svg>
              {reveal &&
                (model ? (
                  <KanjiStrokes strokes={model} size={300} faint highlight={checked?.highlight} numbers={checked ? checked.highlight : true} />
                ) : (
                  <Serif style={{ fontSize: 260, lineHeight: 300, color: colors.indigoBorder }}>{char}</Serif>
                ))}
            </View>
          }
        />
      </View>

      {checked && (
        <View accessibilityRole="alert" style={{ marginTop: 14, marginHorizontal: 20, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: checked.ok ? colors.indigoSoft : colors.vermilionSoft, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          {!checked.ok && checked.highlight.length > 0 && (
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.vermilion, alignItems: 'center', justifyContent: 'center' }}>
              <T style={{ fontSize: 12, color: colors.card }}>{checked.highlight[0] + 1}</T>
            </View>
          )}
          <T style={{ flex: 1, fontSize: 13, lineHeight: 20, color: checked.ok ? colors.indigo : colors.vermilionDeep }}>{checked.message}</T>
        </View>
      )}

      <View style={{ marginTop: 'auto', paddingTop: 16, paddingHorizontal: 20, paddingBottom: 24, flexDirection: 'row', gap: 10 }}>
        {reveal ? (
          <>
            <IconButton icon="redraw" label="Repetir" bordered size={52} onPress={() => { setStrokes([]); setChecked(null); setReveal(false); }} />
            <Button label="No me salía" height={52} style={{ flex: 1, paddingHorizontal: 10 }} onPress={() => next(false)} />
            <Button label={checked?.ok ? 'Bien · siguiente' : 'Lo tenía'} variant="primary" height={52} style={{ flex: 1, paddingHorizontal: 10 }} onPress={() => next(true)} />
          </>
        ) : (
          <>
            <IconButton icon="undo" label="Deshacer trazo" bordered size={52} onPress={() => setStrokes(strokes.slice(0, -1))} />
            <Button label="Mostrar respuesta" height={52} style={{ flex: 1, paddingHorizontal: 10 }} onPress={() => setReveal(true)} />
            <Button
              label="Comprobar"
              variant="primary"
              height={52}
              style={{ flex: 1, paddingHorizontal: 10 }}
              disabled={!strokes.length}
              onPress={() => {
                setChecked(
                  model
                    ? checkWriting(strokes, model)
                    : { ok: strokes.length === expected, issues: [], highlight: [], message: expected ? `Has hecho ${strokes.length} trazos; ${char} tiene ${expected}.` : 'Compara tu trazo con la respuesta.' },
                );
                setReveal(true);
              }}
            />
          </>
        )}
      </View>
    </Screen>
  );
}
