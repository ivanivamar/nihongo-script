import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { useShallow } from 'zustand/react/shallow';

import { Button, Chip, Eyebrow, Header, Screen, Serif, T, Toggle, useWide } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { getKanji, kanjiIn, plain, useDictionary } from '@/data/dictionary';
import { latestLesson, useStore } from '@/data/store';
import { longDate } from '@/lib/format';
import { colors } from '@/theme';

type Rows = 1 | 2 | 'page';
type Grid = 'cross' | 'diagonal' | 'none';
const PER_ROW = 10;

/** Kanji practice sheet: a grid with faint characters to trace, previewed before printing. */
export default function PracticeSheet() {
  useDictionary();
  const wide = useWide();
  const { entries, lessons, latest } = useStore(useShallow((s) => ({ entries: s.entries, lessons: s.lessons, latest: latestLesson(s) })));
  const [lessonId, setLessonId] = useState(latest?.id);
  const [withLooked, setWithLooked] = useState(false);
  const [off, setOff] = useState<string[]>([]);
  const [rows, setRows] = useState<Rows>(1);
  const [trace, setTrace] = useState(3);
  const [grid, setGrid] = useState<Grid>('cross');
  const [details, setDetails] = useState(true);
  const lesson = lessons.find((l) => l.id === lessonId);

  const candidates = useMemo(() => {
    const inLesson = entries.filter((e) => e.lessonId === lessonId && (e.type === 'kanji' || e.type === 'word') && (withLooked || !e.lookedUp));
    return Array.from(new Set(inLesson.flatMap((e) => (e.type === 'kanji' ? [plain(e.text)] : kanjiIn(e.text)))));
  }, [entries, lessonId, withLooked]);
  const chosen = candidates.filter((c) => !off.includes(c));
  const rowsFor = rows === 'page' ? Math.max(1, Math.floor(12 / Math.max(1, chosen.length))) : rows;

  const settings = (
    <View style={{ gap: 22, width: wide ? 320 : undefined }}>
      {wide && (
        <View>
          <T weight={200} accessibilityRole="header" style={{ fontSize: 24 }}>
            Hoja de práctica
          </T>
          <T style={{ fontSize: 13, color: colors.text2 }}>Para imprimir o guardar como PDF</T>
        </View>
      )}
      <Group title="LECCIÓN">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[...lessons].sort((a, b) => b.number - a.number).slice(0, 6).map((l) => (
            <Chip key={l.id} label={`L${l.number}`} selected={l.id === lessonId} onPress={() => { setLessonId(l.id); setOff([]); }} />
          ))}
        </View>
      </Group>
      <Group title="KANJI">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {candidates.map((c) => {
            const on = !off.includes(c);
            return (
              <Pressable key={c} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={c} onPress={() => setOff(on ? [...off, c] : off.filter((x) => x !== c))} style={{ width: 44, height: 44, borderRadius: 10, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.ink : colors.line, backgroundColor: on ? colors.card : colors.paper, alignItems: 'center', justifyContent: 'center', opacity: on ? 1 : 0.5 }}>
                <Serif style={{ fontSize: 24 }}>{c}</Serif>
              </Pressable>
            );
          })}
          {candidates.length === 0 && <T style={{ fontSize: 13, color: colors.text3 }}>Esta lección no tiene kanji.</T>}
        </View>
        <T style={{ fontSize: 12, color: colors.text3 }}>
          {chosen.length} de {candidates.length} ·{' '}
          <T style={{ fontSize: 12, color: colors.text2, textDecorationLine: 'underline' }} onPress={() => setWithLooked(!withLooked)}>
            {withLooked ? '− sin los consultados en clase' : '+ consultados en clase'}
          </T>
        </T>
      </Group>
      <Group title="CASILLAS POR KANJI">
        <Seg options={[[1, '1 fila'], [2, '2 filas'], ['page', 'Página entera']]} value={rows} onChange={setRows} />
      </Group>
      <Group title="PARA CALCAR">
        <Seg options={[[0, '0'], [3, '3'], [6, '6']]} value={trace} onChange={setTrace} />
      </Group>
      <Group title="CUADRÍCULA">
        <Seg options={[['cross', 'Cruz'], ['diagonal', 'Diagonales'], ['none', 'Ninguna']]} value={grid} onChange={setGrid} />
      </Group>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Toggle accessibilityLabel="Incluir lecturas y significado" value={details} onValueChange={setDetails} />
        <T style={{ fontSize: 14 }}>Incluir lecturas y significado</T>
      </View>
      {Platform.OS === 'web' ? (
        <Button label="Imprimir o guardar PDF" variant="primary" icon="print" disabled={!chosen.length} onPress={() => window.print()} />
      ) : (
        <T style={{ fontSize: 12, color: colors.text3 }}>Para imprimir, abre esta hoja en el ordenador.</T>
      )}
    </View>
  );

  const page = (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View {...({ dataSet: { sheet: 'true' } } as object)} style={{ width: '100%', maxWidth: 760, backgroundColor: colors.card, paddingVertical: 40, paddingHorizontal: wide ? 48 : 16, gap: 18, borderWidth: 1, borderColor: colors.line }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderColor: colors.ink }}>
          <T style={{ fontSize: 14 }}>{lesson ? `Lección ${lesson.number} · práctica de kanji` : 'Práctica de kanji'}</T>
          <T style={{ fontSize: 12, color: colors.text2 }}>{lesson ? longDate(lesson.date) : ''} · nombre: ____________</T>
        </View>
        {chosen.map((c) => {
          const k = getKanji(c);
          return (
            <View key={c} style={{ gap: 6 }}>
              {details && (
                <T style={{ fontSize: 12, color: colors.text2 }}>
                  {c}
                  {k ? ` · ${[k.on.slice(0, 2).join('・'), k.kun.slice(0, 2).join('・')].filter(Boolean).join(' / ')} · ${k.meaning.split(',')[0]} · ${k.strokes} trazos` : ''}
                </T>
              )}
              {Array.from({ length: rowsFor }, (_, r) => (
                <View key={r} style={{ flexDirection: 'row' }}>
                  {Array.from({ length: PER_ROW }, (_, i) => (
                    <Cell key={i} ch={c} model={r === 0 && i === 0} trace={r === 0 && i > 0 && i <= trace} grid={grid} />
                  ))}
                </View>
              ))}
            </View>
          );
        })}
        <T style={{ fontSize: 10, color: colors.text3, textAlign: 'right' }}>日本語 · Script</T>
      </View>
    </View>
  );

  const body = (
    <ScrollView contentContainerStyle={{ paddingVertical: wide ? 28 : 8, paddingHorizontal: wide ? 40 : 16, paddingBottom: 40 }}>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 32, alignItems: 'flex-start' }}>
        <View {...({ dataSet: { printHide: 'true' } } as object)}>{settings}</View>
        {page}
      </View>
    </ScrollView>
  );

  if (wide) return <WebShell>{body}</WebShell>;
  return (
    <Screen>
      <Header title="Hoja de práctica" onBack={() => (router.canGoBack() ? router.back() : router.replace('/repasar'))} />
      {body}
    </Screen>
  );
}

/** One practice square: model character, faint tracing character or empty, with guide lines. */
function Cell({ ch, model, trace, grid }: { ch: string; model: boolean; trace: boolean; grid: Grid }) {
  return (
    <View style={{ flex: 1, aspectRatio: 1, borderWidth: 0.5, borderColor: '#BDB8AF', alignItems: 'center', justifyContent: 'center' }}>
      {grid !== 'none' && (
        <Svg style={{ position: 'absolute', left: 0, top: 0 }} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          {grid === 'cross' ? (
            <>
              <Line x1="50" y1="0" x2="50" y2="100" stroke="#DAD6CF" strokeDasharray="4 4" strokeWidth={1} />
              <Line x1="0" y1="50" x2="100" y2="50" stroke="#DAD6CF" strokeDasharray="4 4" strokeWidth={1} />
            </>
          ) : (
            <>
              <Line x1="0" y1="0" x2="100" y2="100" stroke="#DAD6CF" strokeDasharray="4 4" strokeWidth={1} />
              <Line x1="100" y1="0" x2="0" y2="100" stroke="#DAD6CF" strokeDasharray="4 4" strokeWidth={1} />
            </>
          )}
        </Svg>
      )}
      {(model || trace) && <Serif style={{ fontSize: 40, lineHeight: 48, color: model ? colors.ink : '#D9D5CD' }}>{ch}</Serif>}
    </View>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Eyebrow>{title}</Eyebrow>
      {children}
    </View>
  );
}

function Seg<V extends string | number>({ options, value, onChange }: { options: [V, string][]; value: V; onChange: (v: V) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {options.map(([v, l]) => (
        <Chip key={String(v)} label={l} selected={value === v} onPress={() => onChange(v)} />
      ))}
    </View>
  );
}
