import { Redirect, router } from 'expo-router';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { ClassIntro, LookupHint, NextHint, useClassHints } from '@/components/ClassHints';
import { ExplainSheet } from '@/components/ExplainSheet';
import { useOffline } from '@/components/Sync';
import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { DrawPad, InkThumb } from '@/components/Ink';
import { Button, IconButton, Screen, T } from '@/components/ui';
import { findByReading, findWord, plain } from '@/data/dictionary';
import { activeClass, sectionMeta, useStore } from '@/data/store';
import type { ClassLine, ClassSection, Stroke } from '@/data/types';
import { time } from '@/lib/format';
import { loadTemplates } from '@/lib/recognize';
import { LOW_CONFIDENCE, recognizer } from '@/lib/recognizer';
import { toMarkup } from '@/lib/furigana';
import { tokenIn, tokenize } from '@/lib/tokenize';
import { colors, sans } from '@/theme';

type Tool = 'pen' | 'marker' | 'eraser' | 'lasso';
const LINE = 40;
/** After this pause the word being written converts. */
const IDLE_MS = 1200;

/**
 * Class mode: a section-by-section smart notepad. You draw with a finger; the
 * page shows typed text only. Readings are hidden; press and hold a word to look
 * it up (looked-up words get a mark and go to review).
 */
export default function ClassMode() {
  const { cls, entries, hideReadings } = useStore(useShallow((s) => ({ cls: activeClass(s), entries: s.entries, hideReadings: s.settings.hideReadingsInClass })));
  const actions = useStore(
    useShallow((s) => ({
      addLine: s.addLine,
      updateLine: s.updateLine,
      removeLine: s.removeLine,
      markLookup: s.markLookup,
      selectSection: s.selectSection,
      addEntry: s.addEntry,
      addHeard: s.addHeard,
    })),
  );
  const offline = useOffline();
  const hints = useClassHints();
  const [tool, setTool] = useState<Tool>('pen');
  const [recognizing, setRecognizing] = useState(false);
  const [ink, setInk] = useState<Stroke[]>([]);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [heardMode, setHeardMode] = useState(false);
  const [popover, setPopover] = useState<{ lineId: string; word: string; context: string } | null>(null);
  const [inkLine, setInkLine] = useState<ClassLine | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [explain, setExplain] = useState<{ text: string; context: string } | null>(null);
  const [undoStack, setUndoStack] = useState<{ kind: 'line'; line: ClassLine; sectionId: string }[]>([]);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const learnedToday = useMemo(
    () => entries.filter((e) => cls && e.lessonId === cls.lessonId && (e.type === 'word' || e.type === 'kanji')).map((e) => plain(e.text)),
    [entries, cls],
  );
  const ownWords = useMemo(() => entries.filter((e) => e.type === 'word' || e.type === 'grammar').map((e) => e.text), [entries]);

  useEffect(() => () => void (idle.current && clearTimeout(idle.current)), []);
  useEffect(() => {
    loadTemplates(); // warm up the recognizer while the class starts
  }, []);

  if (!cls) return <Redirect href="/" />;
  const current = cls.sections.find((s) => s.id === cls.currentSectionId) ?? cls.sections[cls.sections.length - 1];
  const isConversation = current?.kind === 'conversation';

  /* ----- writing ----- */
  const commitInk = async (strokes: Stroke[]) => {
    if (!strokes.length) return;
    setInk([]);
    setRecognizing(true);
    const cands = await recognizer().recognize(strokes, { lessonWords: learnedToday }).catch(() => null);
    setRecognizing(false);
    if (cands && cands.length) {
      const best = cands[0];
      // Uncertain characters get a dashed red underline; tapping shows the alternatives.
      const doubts = (best.chars ?? [])
        .map((c, index) => (c.score < LOW_CONFIDENCE && c.alternatives.length ? { index, candidates: [c.text, ...c.alternatives] } : null))
        .filter((d): d is { index: number; candidates: string[] } => !!d);
      actions.addLine({ text: best.text, ink: strokes, doubts: doubts.length ? doubts : undefined });
    } else {
      actions.addLine({ text: '', ink: strokes, pendingInk: true });
    }
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  const onStrokeEnd = (strokes: Stroke[]) => {
    if (idle.current) clearTimeout(idle.current);
    if (tool !== 'pen') return;
    idle.current = setTimeout(() => commitInk(strokes), IDLE_MS);
  };

  const submitTyped = () => {
    const t = typed.trim();
    if (!t) return;
    if (heardMode) actions.addHeard(t);
    else if (inkLine) {
      actions.updateLine(inkLine.id, { text: t, pendingInk: false });
      setInkLine(null);
    } else actions.addLine({ text: t });
    setTyped('');
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  const undo = () => {
    if (ink.length) {
      setInk(ink.slice(0, -1));
      return;
    }
    const last = undoStack[undoStack.length - 1];
    if (last) {
      // Restore a deleted line.
      useStore.getState().selectSection(last.sectionId);
      actions.addLine(last.line);
      setUndoStack(undoStack.slice(0, -1));
      return;
    }
    const lines = current?.lines ?? [];
    const l = lines[lines.length - 1];
    if (l) actions.removeLine(l.id);
  };

  const deleteLine = (l: ClassLine) => {
    setUndoStack((u) => [...u, { kind: 'line', line: l, sectionId: current!.id }]);
    actions.removeLine(l.id);
  };

  const markDoubt = () => {
    const l = current?.lines[current.lines.length - 1];
    if (l) actions.updateLine(l.id, { unsure: !l.unsure });
  };

  const onWord = (line: ClassLine, word: string, long: boolean) => {
    if (tool === 'eraser') return deleteLine(line);
    if (tool === 'lasso') return setSelected((s) => (s.includes(line.id) ? s.filter((x) => x !== line.id) : [...s, line.id]));
    if (tool === 'marker') {
      actions.updateLine(line.id, { highlights: Array.from(new Set([...(line.highlights ?? []), word])) });
      setPopover({ lineId: line.id, word, context: line.text });
      return;
    }
    if (long) {
      actions.markLookup(line.id, word);
      setPopover({ lineId: line.id, word, context: line.text });
    }
  };

  return (
    <Screen>
      {/* Header */}
      <View style={{ height: 60, paddingLeft: 18, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.vermilion }} />
        <View style={{ flex: 1 }}>
          <T weight={400} style={{ fontSize: 14 }}>
            Lección {useStore.getState().lessons.find((l) => l.id === cls.lessonId)?.number} · clase de hoy
          </T>
          <T style={{ fontSize: 11, color: colors.text3 }}>
            desde {time(cls.startedAt)} · {offline ? 'sin conexión · todo se guarda en el móvil' : hideReadings ? 'lecturas ocultas' : 'lecturas visibles'}
          </T>
        </View>
        <Button label="Terminar" variant="primary" height={34} textStyle={{ fontSize: 12 }} style={{ paddingHorizontal: 12 }} onPress={() => router.push('/clase/fin')} />
        <IconButton icon="close" label="Salir sin terminar" onPress={() => router.replace('/')} />
      </View>

      {/* Sections */}
      <View style={{ height: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: colors.lineSoft }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ flex: 1 }}>
          {cls.sections.map((s) => {
            const on = s.id === current?.id;
            const meta = sectionMeta(s.kind);
            return (
              <Pressable
                key={s.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={s.title}
                onPress={() => actions.selectSection(s.id)}
                style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: on ? 0 : 1, borderColor: colors.line, backgroundColor: on ? colors.ink : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <T style={{ fontSize: 12, color: on ? colors.paper : colors.text2 }}>
                  {meta.jp} {on ? s.title.split(' · ')[0].replace('Kanji y vocabulario', 'Kanji').replace('Frases de la hoja', 'Frases') : ''}
                </T>
                {!on && s.lines.length > 0 && <Icon name="check" size={12} color={colors.indigo} strokeWidth={1.6} />}
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/clase/seccion')}
          style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1.5, borderColor: colors.ink, flexDirection: 'row', alignItems: 'center', gap: 4 }}
        >
          <T weight={400} style={{ fontSize: 12 }}>
            Siguiente
          </T>
          <Icon name="chevron" size={14} />
        </Pressable>
      </View>

      {/* Page */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, backgroundColor: colors.card }}>
          <View pointerEvents="none" style={{ position: 'absolute', left: 40, top: 0, bottom: 0, width: 1, backgroundColor: colors.margin }} />
          <ScrollView ref={scroll} contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
            {cls.sections.map((sec, si) => (
              <View key={sec.id}>
                <Pressable onPress={() => actions.selectSection(sec.id)} style={{ height: LINE, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 52, paddingRight: 16, backgroundColor: colors.paper }}>
                  <T style={{ fontSize: 11, letterSpacing: 0.66, color: sec.id === current?.id ? colors.ink : colors.text3 }}>
                    {si + 1} · {sec.title.toUpperCase()}
                  </T>
                  <T style={{ marginLeft: 'auto', fontSize: 11, color: sec.kind === 'handout' || sec.kind === 'reading' ? colors.text3 : colors.indigo }}>
                    {sec.kind === 'handout' || sec.kind === 'reading' ? 'mantén pulsado para consultar' : summary(sec)}
                  </T>
                </Pressable>
                {sec.lines.map((line, li) => (
                  <Fragment key={line.id}>
                  <PageLine
                    line={line}
                    number={sec.kind === 'handout' ? li + 1 : undefined}
                    learned={sec.kind === 'handout' || sec.kind === 'reading' ? learnedToday : []}
                    ownWords={ownWords}
                    hideReadings={hideReadings}
                    selected={selected.includes(line.id)}
                    onWord={(w, long) => onWord(line, w, long)}
                    onInk={() => {
                      setInkLine(line);
                      setTyping(true);
                    }}
                    onDoubt={(index, cand) => {
                      const chars = Array.from(plain(line.text));
                      chars[index] = cand;
                      const rest = line.doubts?.filter((d) => d.index !== index);
                      actions.updateLine(line.id, { text: chars.join(''), doubts: rest?.length ? rest : undefined });
                    }}
                    onRedraw={() => actions.removeLine(line.id)}
                    onLater={() => actions.updateLine(line.id, { unsure: true })}
                  />
                  {/* First-run hint 2: press and hold, under the first line of a handout or reading. */}
                  {li === 0 && sec.id === current?.id && (sec.kind === 'handout' || sec.kind === 'reading') && line.text && hints.seen.next && !hints.seen.lookup && (
                    <LookupHint onDone={() => hints.done('lookup')} />
                  )}
                  </Fragment>
                ))}
                {sec.heard?.length ? (
                  <View style={{ minHeight: LINE, paddingLeft: 52, paddingRight: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, borderBottomWidth: 1, borderColor: colors.rule }}>
                    <T style={{ fontSize: 11, color: colors.text3 }}>Oído:</T>
                    {sec.heard.map((h, i) => (
                      <HeardChip key={i} kana={h} />
                    ))}
                  </View>
                ) : null}
                {sec.id === current?.id && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/clase/seccion')}
                    style={{ height: LINE, marginLeft: 52, marginRight: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    <View style={{ flex: 1, height: 1, backgroundColor: '#DAD6CF' }} />
                    <T style={{ fontSize: 12, color: colors.text2 }}>Terminar «{sec.title.split(' · ')[0]}» · siguiente sección</T>
                    <View style={{ flex: 1, height: 1, backgroundColor: '#DAD6CF' }} />
                  </Pressable>
                )}
              </View>
            ))}
          </ScrollView>

          {popover && (
            <LookupPopover
              word={popover.word}
              onClose={() => setPopover(null)}
              onSave={() => {
                actions.addEntry({ type: 'word', text: findWord(popover.word)?.text ?? popover.word, lookedUp: true, examples: [{ jp: popover.context, source: 'class' }] });
                setPopover(null);
              }}
              onExplain={() => {
                setExplain({ text: popover.word, context: popover.context });
                setPopover(null);
              }}
            />
          )}

          <View pointerEvents="none" style={{ position: 'absolute', left: 12, right: 12, bottom: 6, flexDirection: 'row', gap: 14, justifyContent: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 16, borderBottomWidth: 2, borderColor: colors.indigoDash, borderStyle: 'dashed' }} />
              <T style={{ fontSize: 11, color: colors.text2 }}>aprendido hoy</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.vermilion }} />
              <T style={{ fontSize: 11, color: colors.text2 }}>consultado</T>
            </View>
          </View>
        </View>

        {/* Writing zone: only the word being written shows as ink */}
        {!typing && (tool === 'pen' || tool === 'eraser') && (
          <View style={{ height: 150, borderTopWidth: 1, borderColor: colors.lineSoft, backgroundColor: colors.card }}>
            <DrawPad
              strokes={ink}
              onChange={setInk}
              onStrokeEnd={onStrokeEnd}
              erase={tool === 'eraser'}
              style={[{ flex: 1 }, Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair' } as object) : null]}
              guide={
                <View pointerEvents="none" style={{ position: 'absolute', left: 52, right: 16, top: 0, bottom: 0, justifyContent: 'center' }}>
                  {recognizing && <T style={{ fontSize: 13, color: colors.text3 }}>Reconociendo…</T>}
                  {ink.length === 0 && !recognizing && (
                    <T style={{ fontSize: 13, color: colors.text3 }}>
                      {isConversation ? 'Escribe aquí · usa «Oído» para lo que oyes en kana' : 'Escribe aquí con el dedo · se convierte al parar'}
                    </T>
                  )}
                  <View style={{ position: 'absolute', left: 0, right: 0, bottom: 34, height: 1, backgroundColor: colors.rule }} />
                </View>
              }
            />
            {ink.length > 0 && (
              <View style={{ position: 'absolute', right: 10, top: 8, flexDirection: 'row', gap: 6 }}>
                <Button label="Listo" variant="primary" height={34} textStyle={{ fontSize: 12 }} style={{ paddingHorizontal: 14 }} onPress={() => commitInk(ink)} />
              </View>
            )}
          </View>
        )}

        {typing && (
          <View style={{ padding: 12, borderTopWidth: 1, borderColor: colors.lineSoft, backgroundColor: colors.paper, gap: 8 }}>
            {inkLine?.ink && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 72, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
                  <InkThumb strokes={inkLine.ink} width={62} height={34} />
                </View>
                <T style={{ fontSize: 12, color: colors.text2, flex: 1 }}>Teclea lo que escribiste (Gboard a mano funciona aquí)</T>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {isConversation && <Chip2 label="Oído" on={heardMode} onPress={() => setHeardMode((v) => !v)} />}
              <TextInput
                autoFocus
                accessibilityLabel={heardMode ? 'Palabra oída, en kana' : 'Teclear una línea'}
                placeholder={heardMode ? 'Lo que oíste, en kana' : 'Teclea una línea'}
                placeholderTextColor={colors.text3}
                value={typed}
                onChangeText={setTyped}
                onSubmitEditing={submitTyped}
                blurOnSubmit={false}
                returnKeyType="done"
                style={[sans(300), { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, paddingHorizontal: 12, fontSize: 17, color: colors.ink }]}
              />
              <IconButton icon="check" label="Añadir línea" active onPress={submitTyped} />
            </View>
          </View>
        )}

        {selected.length > 0 && (
          <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderColor: colors.lineSoft, backgroundColor: colors.paper, alignItems: 'center' }}>
            <T style={{ fontSize: 12, color: colors.text2, flex: 1 }}>
              {selected.length} {selected.length === 1 ? 'línea seleccionada' : 'líneas seleccionadas'}
            </T>
            <Button
              label="Explicar"
              icon="sparkle"
              height={36}
              onPress={() => {
                const lines = cls.sections.flatMap((s) => s.lines).filter((l) => selected.includes(l.id));
                const text = lines.map((l) => l.text).join(' ');
                setExplain({ text, context: text });
                setSelected([]);
              }}
            />
            <Button
              label="Borrar"
              variant="danger"
              height={36}
              onPress={() => {
                cls.sections.flatMap((s) => s.lines).filter((l) => selected.includes(l.id)).forEach(deleteLine);
                setSelected([]);
              }}
            />
          </View>
        )}

        {/* Tools */}
        <View accessibilityLabel="Herramientas" style={{ height: 76, paddingHorizontal: 16, borderTopWidth: 1, borderColor: colors.lineSoft, backgroundColor: colors.paper, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton icon="pen" label="Pluma" active={tool === 'pen' && !typing} onPress={() => { setTool('pen'); setTyping(false); setInkLine(null); }} />
          <IconButton icon="marker" label="Rotulador: resaltar para explicar" active={tool === 'marker'} onPress={() => { setTool('marker'); setTyping(false); }} />
          <IconButton icon="eraser" label="Borrador" active={tool === 'eraser'} onPress={() => { setTool('eraser'); setTyping(false); }} />
          <IconButton icon="lasso" label="Lazo: seleccionar" active={tool === 'lasso'} onPress={() => { setTool('lasso'); setTyping(false); }} />
          <IconButton icon="doubt" label="Marcar duda en la última línea" color={colors.vermilion} onPress={markDoubt} />
          <IconButton icon="keyboard" label="Teclear" active={typing} onPress={() => { setTyping((v) => !v); setInkLine(null); setHeardMode(false); }} />
          <IconButton icon="undo" label="Deshacer" onPress={undo} />
        </View>
      </KeyboardAvoidingView>

      {explain && <ExplainSheet text={explain.text} context={explain.context} onClose={() => setExplain(null)} />}
      {/* First-run hint 1: points at "Siguiente" (after the welcome card). */}
      {hints.seen.intro && !hints.seen.next && <NextHint top={108} onDone={() => hints.done('next')} />}
      {!hints.seen.intro && <ClassIntro onStart={() => hints.done('intro')} />}
    </Screen>
  );
}

function summary(sec: ClassSection) {
  const text = sec.lines.map((l) => l.text).join('');
  const kanji = new Set(Array.from(text).filter((c) => /[㐀-鿿]/.test(c))).size;
  return sec.lines.length ? `${kanji} kanji · ${sec.lines.length} ${sec.lines.length === 1 ? 'línea' : 'líneas'}` : '';
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';

function PageLine({
  line,
  number,
  learned,
  ownWords,
  hideReadings,
  selected,
  onWord,
  onInk,
  onDoubt,
  onRedraw,
  onLater,
}: {
  line: ClassLine;
  number?: number;
  learned: string[];
  ownWords: string[];
  hideReadings: boolean;
  selected: boolean;
  onWord: (word: string, long: boolean) => void;
  onInk: () => void;
  onDoubt: (index: number, cand: string) => void;
  onRedraw: () => void;
  onLater: () => void;
}) {
  const [doubtOpen, setDoubtOpen] = useState<number | null>(null);
  const doubtAt = (i: number) => line.doubts?.find((d) => d.index === i);
  const tokens = useMemo(() => tokenize(plain(line.text), ownWords), [line.text, ownWords]);
  const looked = (line.lookups?.length ?? 0) > 0;
  const prefix = number ? `${CIRCLED[number - 1] ?? `${number}.`} ` : '';

  return (
    <View style={{ minHeight: LINE, flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 6, borderBottomWidth: 1, borderColor: colors.rule, backgroundColor: selected ? colors.indigoSoft : 'transparent' }}>
      <View style={{ width: 40, alignItems: 'center', paddingBottom: 8 }}>
        {looked && <View accessibilityLabel="Consultado" style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.vermilion }} />}
      </View>
      <View style={{ flex: 1, paddingLeft: 12, paddingRight: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        {line.pendingInk ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Escritura sin reconocer. Toca para teclearla" onPress={onInk} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ borderBottomWidth: 2, borderColor: colors.vermilion, borderStyle: 'dashed', paddingBottom: 1 }}>
              <InkThumb strokes={line.ink ?? []} width={84} height={30} />
            </View>
            <T style={{ fontSize: 11, color: colors.vermilionDark }}>sin reconocer · toca para teclear o irá a la bandeja</T>
          </Pressable>
        ) : (
          <>
            {prefix ? <T style={{ fontSize: 18, color: colors.inkSoft }}>{prefix}</T> : null}
            {line.doubts?.length ? (
              Array.from(plain(line.text)).map((ch, i) => {
                const d = doubtAt(i);
                return d ? (
                  <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${ch}: kanji dudoso, ver alternativas`} onPress={() => setDoubtOpen(doubtOpen === i ? null : i)}>
                    <T style={{ fontSize: 18, color: colors.inkSoft, borderBottomWidth: 2, borderColor: colors.vermilion, borderStyle: 'dashed' }}>{ch}</T>
                  </Pressable>
                ) : (
                  <T key={i} style={{ fontSize: 18, color: colors.inkSoft }}>
                    {ch}
                  </T>
                );
              })
            ) : hideReadings || !/\{/.test(line.text) ? (
              tokens.flatMap((tk, i) => {
                if (!/[\u3400-\u9fff]/.test(tk.text))
                  // Kana and punctuation: one piece per character so long sentences wrap.
                  return Array.from(tk.text).map((ch, c) => (
                    <Pressable key={`${i}-${c}`} onPress={() => onWord(tk.text, false)}>
                      <T style={{ fontSize: 18, color: colors.inkSoft }}>{ch}</T>
                    </Pressable>
                  ));
                const isLearned = tokenIn(tk, learned) || learned.some((w) => Array.from(w).length === 1 && tk.text.includes(w));
                const isLooked = tokenIn(tk, line.lookups) || tokenIn(tk, line.highlights);
                return (
                  <Pressable
                    key={i}
                    onPress={() => onWord(tk.text, false)}
                    onLongPress={() => onWord(tk.text, true)}
                    delayLongPress={350}
                    accessibilityHint={/[㐀-鿿]/.test(tk.text) ? 'Mantén pulsado para consultar' : undefined}
                  >
                    <T
                      style={[
                        { fontSize: 18, color: colors.inkSoft },
                        isLearned && { borderBottomWidth: 1.5, borderColor: colors.indigoDash, borderStyle: 'dashed' },
                        isLooked && { backgroundColor: colors.vermilionHighlight, borderRadius: 3 },
                      ]}
                    >
                      {tk.text}
                    </T>
                  </Pressable>
                );
              })
            ) : (
              <Furigana text={line.text} size={18} color={colors.inkSoft} />
            )}
            {line.unsure && <T style={{ fontSize: 12, color: colors.vermilion, marginLeft: 6 }}>？</T>}
          </>
        )}
      </View>
      {line.doubts?.length && !line.unsure ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Ver alternativas" onPress={() => setDoubtOpen(doubtOpen === null ? line.doubts![0].index : null)} style={{ paddingHorizontal: 10, paddingBottom: 4 }}>
          <Icon name="doubt" size={18} color={colors.vermilion} />
        </Pressable>
      ) : null}
      {doubtOpen !== null && doubtAt(doubtOpen) && (
        <View style={{ position: 'absolute', left: 44, top: LINE, zIndex: 10, width: 300, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14, gap: 12, elevation: 8, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 16 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            {line.ink && (
              <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
                <InkThumb strokes={line.ink} width={36} height={36} />
              </View>
            )}
            {doubtAt(doubtOpen)!.candidates.map((c, i) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Elegir ${c}`}
                onPress={() => {
                  onDoubt(doubtOpen, c);
                  setDoubtOpen(null);
                }}
                style={{ width: 48, height: 48, borderRadius: 12, borderWidth: i === 0 ? 1.5 : 1, borderColor: i === 0 ? colors.ink : colors.line, alignItems: 'center', justifyContent: 'center' }}>
                <T style={{ fontSize: 26 }}>{c}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              label="Redibujar"
              icon="redraw"
              height={40}
              style={{ flex: 1 }}
              onPress={() => {
                setDoubtOpen(null);
                onRedraw();
              }}
            />
            <Button
              label="Después"
              icon="later"
              height={40}
              style={{ flex: 1 }}
              onPress={() => {
                setDoubtOpen(null);
                onLater();
              }}
            />
          </View>
        </View>
      )}
    </View>
  );
}

function HeardChip({ kana }: { kana: string }) {
  const [open, setOpen] = useState(false);
  const guess = useMemo(() => {
    const w = findByReading(kana);
    return w ? plain(w.text) : null;
  }, [kana]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${kana}. Ver kanji probable`} onPress={() => setOpen((v) => !v)} style={{ height: 30, paddingHorizontal: 10, borderRadius: 15, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' }}>
      <T style={{ fontSize: 14 }}>{open ? (guess ? `${kana} → ${guess}` : `${kana} · sin propuesta`) : kana}</T>
    </Pressable>
  );
}


function Chip2({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ height: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: on ? colors.ink : colors.line, backgroundColor: on ? colors.ink : colors.card, justifyContent: 'center' }}>
      <T style={{ fontSize: 13, color: on ? colors.paper : colors.ink }}>{label}</T>
    </Pressable>
  );
}

function LookupPopover({ word, onClose, onSave, onExplain }: { word: string; onClose: () => void; onSave: () => void; onExplain: () => void }) {
  const w = findWord(word);
  // 働いた shows the entry for 働く; 三年間 has no entry but still gets its reading.
  const conjugated = w && plain(w.text) !== word ? plain(w.text) : undefined;
  const counter = !w ? tokenize(word).find((t) => t.counter && t.text === word) : undefined;
  return (
    <View
      accessibilityLabel={`Consulta de ${word}`}
      style={{ position: 'absolute', left: 16, right: 16, bottom: 28, alignSelf: 'center', maxWidth: 360, backgroundColor: colors.ink, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, gap: 8, elevation: 10, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 14 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <Furigana text={w?.text ?? (counter?.reading ? toMarkup(word, counter.reading) : word)} size={26} color={colors.paper} rubyColor={colors.onInkMuted} />
        <T style={{ fontSize: 15, color: colors.paper, flexShrink: 1 }}>{w ? w.meanings.join(', ') : counter ? 'número con contador' : 'No está en el diccionario incluido'}</T>
      </View>
      {conjugated ? <T style={{ fontSize: 12, color: colors.onInkMuted }}>{word}: forma de {conjugated}</T> : null}
      {w?.note || w?.pos ? <T style={{ fontSize: 12, color: colors.onInkMuted }}>{w.note ?? w.pos}</T> : null}
      <View style={{ flexDirection: 'row', gap: 6, paddingTop: 2, alignItems: 'center' }}>
        <Pressable accessibilityRole="button" onPress={onSave} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: colors.paper, justifyContent: 'center' }}>
          <T weight={400} style={{ fontSize: 12 }}>
            Guardar palabra
          </T>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onExplain} style={{ height: 34, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="sparkle" size={14} color={colors.paper} />
          <T style={{ fontSize: 12, color: colors.paper }}>Explicar</T>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={{ marginLeft: 'auto', height: 34, paddingHorizontal: 10, justifyContent: 'center' }}>
          <T style={{ fontSize: 12, color: colors.onInkMuted }}>Ocultar</T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.vermilionOnInk }} />
        <T style={{ fontSize: 11, color: colors.vermilionOnInk }}>Consultado · irá a tu repaso</T>
      </View>
    </View>
  );
}
