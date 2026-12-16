import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { speak } from '@/components/EntryDetail';
import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, EmptyState, Eyebrow, IconButton, Kbd, Screen, Serif, T, TYPE_LABEL, useWide } from '@/components/ui';
import { plain } from '@/data/dictionary';
import { dueEntryIds, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { GRADES, intervalHints, newCard, type GradeValue } from '@/lib/srs';
import { colors } from '@/theme';

type Result = { id: string; grade: GradeValue };

/**
 * Spaced-repetition session (FSRS). Phone: grade buttons with next-interval hints.
 * Web: large centred card, Space flips, 1–4 grade, R listens, Esc leaves.
 */
export default function ReviewSession() {
  const params = useLocalSearchParams<{ ids?: string; lesson?: string; quick?: string }>();
  const wide = useWide();
  const gradeEntry = useStore((s) => s.gradeEntry);
  const startedAt = useRef(Date.now());

  // The queue is fixed when the session starts; "Otra vez" cards come back at the end.
  const [queue, setQueue] = useState<string[]>(() => {
    const s = useStore.getState();
    if (params.ids) return params.ids.split(',').filter((id) => s.entries.some((e) => e.id === id));
    let ids = s.entries.filter((e) => e.type !== 'note').map((e) => e.id);
    if (params.lesson) ids = ids.filter((id) => s.entries.find((e) => e.id === id)?.lessonId === params.lesson);
    else if (!params.quick) ids = dueEntryIds(s);
    if (params.quick) ids = ids.sort(() => Math.random() - 0.5).slice(0, 12);
    return ids;
  });
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const total = useRef(queue.length).current;

  const entryId = queue[pos];
  const entry = useStore((s) => s.entries.find((e) => e.id === entryId));
  const card = useStore((s) => (entryId ? s.cards[entryId] : undefined));
  const hints = useMemo(() => intervalHints(card ?? newCard()), [card]);
  const done = pos >= queue.length;

  const grade = (g: GradeValue) => {
    if (!entryId || !flipped) return;
    gradeEntry(entryId, g);
    setResults((r) => [...r, { id: entryId, grade: g }]);
    if (g === 1) setQueue((q) => [...q, entryId]);
    setPos((p) => p + 1);
    setFlipped(false);
  };

  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Keyboard shortcuts on web.
  const handler = useRef<(e: KeyboardEvent) => void>(() => {});
  handler.current = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'Escape') return exit();
    if (done) return;
    if (e.key === ' ') {
      e.preventDefault();
      setFlipped((f) => !f);
    } else if (['1', '2', '3', '4'].includes(e.key)) grade(Number(e.key) as GradeValue);
    else if (e.key.toLowerCase() === 'r' && entry) speak(entry);
    else if (e.key.toLowerCase() === 'w' && entry?.kanji?.length) router.push(`/escritura?chars=${encodeURIComponent(entry.kanji.join(''))}`);
  };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = (e: KeyboardEvent) => handler.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (total === 0) return <NothingDue onBack={exit} />;
  if (done) return <Summary results={results} minutes={Math.max(1, Math.round((Date.now() - startedAt.current) / 60000))} onDone={exit} />;

  const progress = Math.min(1, results.filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i).length / total);

  return (
    <Screen>
      <View style={{ height: 64, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {wide ? (
          <T weight={200} accessibilityRole="header" style={{ fontSize: 28, paddingHorizontal: 4 }}>
            Repasar
          </T>
        ) : (
          <IconButton icon="close" label="Terminar sesión" onPress={exit} />
        )}
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: Math.round(progress * total) }} style={{ flex: 1, maxWidth: wide ? 560 : undefined, alignSelf: 'center', marginHorizontal: wide ? 'auto' : 0, height: 3, borderRadius: 2, backgroundColor: colors.progressTrack }}>
          <View style={{ width: `${progress * 100}%`, height: 3, borderRadius: 2, backgroundColor: colors.ink }} />
        </View>
        <T style={{ fontSize: 13, color: colors.text2, paddingRight: 8 }}>
          {Math.min(pos + 1, queue.length)} / {queue.length}
        </T>
      </View>

      <View style={{ flex: 1, paddingHorizontal: wide ? 24 : 20, paddingTop: 8, alignItems: 'center', justifyContent: wide ? 'center' : 'flex-start', gap: wide ? 28 : 16 }}>
        {entry && <ReviewCard entry={entry} flipped={flipped} onFlip={() => setFlipped(true)} wide={wide} />}
        <View style={{ width: '100%', maxWidth: wide ? 760 : undefined, paddingBottom: wide ? 0 : 24 }}>
          {flipped ? (
            <View style={{ flexDirection: 'row', gap: wide ? 10 : 8 }}>
              {GRADES.map((g) => (
                <GradeButton key={g.value} value={g.value} label={g.label} hint={hints[g.value]} kbd={wide ? g.key : undefined} height={wide ? 72 : 64} onPress={() => grade(g.value)} />
              ))}
            </View>
          ) : (
            <Button label="Mostrar respuesta" variant="primary" height={64} onPress={() => setFlipped(true)} trailing={wide ? <Kbd>Espacio</Kbd> : undefined} />
          )}
        </View>
        {wide && (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Kbd>Espacio</Kbd>
            <T style={{ fontSize: 12, color: colors.text3 }}>girar tarjeta ·</T>
            <Kbd>R</Kbd>
            <T style={{ fontSize: 12, color: colors.text3 }}>escuchar ·</T>
            <Kbd>W</Kbd>
            <T style={{ fontSize: 12, color: colors.text3 }}>practicar escritura</T>
          </View>
        )}
      </View>
    </Screen>
  );
}

function ReviewCard({ entry, flipped, onFlip, wide }: { entry: Entry; flipped: boolean; onFlip: () => void; wide: boolean }) {
  const lesson = useStore((s) => s.lessons.find((l) => l.id === entry.lessonId));
  const example = entry.examples.find((e) => e.es) ?? entry.examples[0];
  const isSentence = entry.type === 'sentence' || entry.type === 'expression';
  const big = wide ? (isSentence ? 40 : 88) : isSentence ? 26 : 72;
  return (
    // The tap-to-flip area and the audio button are siblings: buttons can't be nested on the web.
    <View style={{ flex: wide ? undefined : 1, width: '100%', maxWidth: wide ? 760 : undefined, minHeight: wide ? 480 : undefined, borderRadius: wide ? 28 : 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={flipped ? 'Tarjeta, reverso' : 'Girar tarjeta'}
        onPress={onFlip}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: wide ? 28 : 24 }}
      />
      <View pointerEvents="box-none" style={{ flex: 1, paddingVertical: wide ? 32 : 24, paddingHorizontal: wide ? 40 : 24 }}>
        <View pointerEvents="none" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Eyebrow>
            {TYPE_LABEL[entry.type].toUpperCase()}
            {lesson ? ` · LECCIÓN ${lesson.number}` : ''}
          </Eyebrow>
          {wide && <Eyebrow>{flipped ? 'Reverso' : 'Anverso'}</Eyebrow>}
        </View>
        <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 16 }}>
          <View pointerEvents="none" style={{ alignItems: 'center', gap: 4 }}>
            {entry.type === 'kanji' || (!flipped && !isSentence) ? (
              <Serif style={{ fontSize: big, lineHeight: big * 1.5, textAlign: 'center' }}>{plain(entry.text)}</Serif>
            ) : (
              <Furigana text={flipped ? entry.text : plain(entry.text)} size={big} weight={200} align="center" serifFont={!isSentence} />
            )}
            {flipped && (
              <>
                <View style={{ width: 40, height: 1, backgroundColor: colors.line, marginVertical: 16 }} />
                <T style={{ fontSize: wide ? 20 : 22, textAlign: 'center' }}>{entry.meanings.join(', ')}</T>
                {entry.type === 'grammar' && entry.notes ? <T style={{ fontSize: 13, color: colors.text2, textAlign: 'center' }}>{entry.notes}</T> : null}
              </>
            )}
          </View>
          {flipped && <IconButton icon="audio" label="Escuchar" bordered onPress={() => speak(entry)} />}
        </View>
        {flipped && example && entry.type !== 'sentence' && (
          <View pointerEvents="none" style={{ paddingTop: 16, borderTopWidth: 1, borderColor: colors.lineSoft, gap: 4 }}>
            <Furigana text={example.jp} size={16} />
            {example.es ? <T style={{ fontSize: 13, color: colors.text2 }}>{example.es}</T> : null}
          </View>
        )}
      </View>
    </View>
  );
}

function GradeButton({ value, label, hint, kbd, height, onPress }: { value: GradeValue; label: string; hint: string; kbd?: string; height: number; onPress: () => void }) {
  const style = {
    1: { border: colors.vermilionBorder, bg: colors.card, fg: colors.vermilionDark, sub: colors.text3 },
    2: { border: colors.line, bg: colors.card, fg: colors.ink, sub: colors.text3 },
    3: { border: colors.ink, bg: colors.ink, fg: colors.paper, sub: colors.onInkMuted },
    4: { border: colors.indigoBorder, bg: colors.card, fg: colors.indigo, sub: colors.text3 },
  }[value];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, vuelve en ${hint}`}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, height, borderRadius: 14, borderWidth: 1, borderColor: style.border, backgroundColor: style.bg, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.8 : 1 })}
    >
      <T weight={400} style={{ fontSize: 14, color: style.fg }}>
        {label}
      </T>
      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
        {kbd ? <Kbd>{kbd}</Kbd> : null}
        <T style={{ fontSize: 11, color: style.sub }}>{hint}</T>
      </View>
    </Pressable>
  );
}

function Summary({ results, minutes, onDone }: { results: Result[]; minutes: number; onDone: () => void }) {
  const entries = useStore((s) => s.entries);
  const counts = [1, 2, 3, 4].map((g) => results.filter((r) => r.grade === g).length);
  const unique = new Set(results.map((r) => r.id)).size;
  const firstTry = results.filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i);
  const accuracy = firstTry.length ? Math.round((firstTry.filter((r) => r.grade > 1).length / firstTry.length) * 100) : 0;
  const failed = Array.from(new Set(results.filter((r) => r.grade === 1).map((r) => r.id))).map((id) => entries.find((e) => e.id === id)).filter(Boolean) as Entry[];
  const failedKanji = Array.from(new Set(failed.flatMap((e) => e.kanji ?? [])));
  const total = results.length || 1;
  const colorsBar = [colors.vermilion, colors.grey, colors.ink, 'rgba(46,70,112,0.55)'];
  const labels = ['Otra vez', 'Difícil', 'Bien', 'Fácil'];
  const labelColors = [colors.vermilionDark, colors.ink, colors.ink, colors.indigo];
  const wide = useWide();
  return (
    // Desktop: a page under the top bar, the summary centred at card width.
    <Screen>
      <View style={[{ flex: 1, paddingHorizontal: 24 }, wide && { width: '100%', maxWidth: 560, alignSelf: 'center', justifyContent: 'center', paddingVertical: 40 }]}>
        <View style={{ paddingTop: wide ? 0 : 72, alignItems: 'center', gap: 6 }}>
          <Serif style={{ fontSize: 64, lineHeight: 72 }}>済</Serif>
          <T weight={200} accessibilityRole="header" style={{ fontSize: 26, marginTop: 12 }}>
            Sesión terminada
          </T>
          <T style={{ fontSize: 14, color: colors.text2 }}>お疲れ様です — buen trabajo.</T>
        </View>
        <View style={{ marginTop: 40, flexDirection: 'row' }}>
          {[
            [unique, 'tarjetas'],
            [`${accuracy}%`, 'acierto'],
            [minutes, 'minutos'],
          ].map(([v, l], i) => (
            <View key={String(l)} style={{ flex: 1, alignItems: 'center', gap: 2, borderLeftWidth: i === 1 ? 1 : 0, borderRightWidth: i === 1 ? 1 : 0, borderColor: colors.line }}>
              <T weight={200} style={{ fontSize: 36 }}>
                {v}
              </T>
              <T style={{ fontSize: 12, color: colors.text3 }}>{l}</T>
            </View>
          ))}
        </View>
        <View style={{ marginTop: 36, gap: 12 }}>
          <View accessibilityLabel={labels.map((l, i) => `${l} ${counts[i]}`).join(', ')} style={{ height: 10, borderRadius: 5, overflow: 'hidden', flexDirection: 'row' }}>
            {counts.map((c, i) => (c ? <View key={i} style={{ width: `${(c / total) * 100}%`, backgroundColor: colorsBar[i] }} /> : null))}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {counts.map((c, i) => (
              <View key={i} style={{ flex: 1 }}>
                <T weight={400} style={{ fontSize: 16, color: labelColors[i] }}>
                  {c}
                </T>
                <T style={{ fontSize: 12, color: colors.text2 }}>{labels[i]}</T>
              </View>
            ))}
          </View>
        </View>
        {failed.length > 0 && (
          <View style={{ marginTop: 32 }}>
            <Eyebrow style={{ marginBottom: 6 }}>VOLVERÁN PRONTO</Eyebrow>
            {failed.slice(0, 4).map((e, i) => (
              <View key={e.id} style={{ paddingVertical: 10, borderBottomWidth: i === Math.min(failed.length, 4) - 1 ? 0 : 1, borderColor: colors.lineSoft, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T style={{ fontSize: 20 }}>{plain(e.text)}</T>
                <T style={{ fontSize: 13, color: colors.text2 }}>{e.meanings[0]}</T>
              </View>
            ))}
          </View>
        )}
        <View style={wide ? { marginTop: 40, flexDirection: 'row-reverse', gap: 10 } : { marginTop: 'auto', paddingBottom: 28, gap: 10 }}>
          {failedKanji.length > 0 && (
            <Button
              label={`Practicar ${failedKanji.length === 1 ? 'el fallo' : `los ${failedKanji.length} fallos`} a mano`}
              height={52}
              style={wide ? { flex: 1 } : undefined}
              onPress={() => router.replace(`/escritura?chars=${encodeURIComponent(failedKanji.join(''))}`)}
            />
          )}
          <Button label="Hecho" variant="primary" height={52} style={wide ? { flex: 1 } : undefined} onPress={onDone} />
        </View>
      </View>
    </Screen>
  );
}

function NothingDue({ onBack }: { onBack: () => void }) {
  const wide = useWide();
  return (
    <Screen>
      {!wide && (
        <View style={{ height: 64, paddingHorizontal: 12, justifyContent: 'center' }}>
          <IconButton icon="close" label="Cerrar" onPress={onBack} />
        </View>
      )}
      <EmptyState glyph="休" title="Nada para repasar hoy" body="Si te apetece, practica sin que cuente para el calendario.">
        <Button label="Escribir kanji de memoria" icon="pen" onPress={() => router.replace('/escritura')} />
        <Button label="Repaso rápido de 5 minutos" icon="cards" onPress={() => router.replace('/repaso?quick=1')} />
      </EmptyState>
    </Screen>
  );
}
