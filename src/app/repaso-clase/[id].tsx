import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { ExplainSheet } from '@/components/ExplainSheet';
import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, Kbd, T, Toggle, useWide } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { findWord, plain, useDictionary } from '@/data/dictionary';
import { sectionMeta, useStore } from '@/data/store';
import type { ClassLine, ClassSection, ClassSession, Entry } from '@/data/types';
import { shortDate, time } from '@/lib/format';
import { toMarkup } from '@/lib/furigana';
import { tokenIn, tokenize } from '@/lib/tokenize';
import { colors, sans } from '@/theme';

const ROW = 44;
const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const isKanji = (s: string) => /[㐀-鿿]/.test(s);
const readable = (sec: ClassSection) => sec.kind === 'handout' || sec.kind === 'reading';

/**
 * Web class review (ClassWeb): the class notebook as written, and the selected line
 * on the right with hidden readings, translation, its words and grammar, and a
 * reading-card switch. Phones get the lesson page instead.
 */
export default function ClassReviewRoute() {
  const wide = useWide();
  const { id } = useLocalSearchParams<{ id: string }>();
  const cls = useStore((s) => s.classes.find((c) => c.id === id));
  if (!cls) return <Redirect href="/" />;
  if (!wide) return <Redirect href={{ pathname: '/leccion/[id]', params: { id: cls.lessonId } }} />;
  return <ClassReview cls={cls} />;
}

function ClassReview({ cls }: { cls: ClassSession }) {
  useDictionary();
  const { lesson, notebook, entries, hideDefault } = useStore(
    useShallow((s) => {
      const lesson = s.lessons.find((l) => l.id === cls.lessonId);
      return { lesson, notebook: s.notebooks.find((n) => n.id === lesson?.notebookId), entries: s.entries, hideDefault: s.settings.hideReadingsInClass };
    }),
  );
  const lessonEntries = useMemo(() => entries.filter((e) => e.lessonId === cls.lessonId), [entries, cls.lessonId]);
  const learned = useMemo(() => lessonEntries.filter((e) => e.type === 'word' || e.type === 'kanji').map((e) => plain(e.text)), [lessonEntries]);
  const ownWords = useMemo(() => entries.filter((e) => e.type === 'word' || e.type === 'grammar').map((e) => e.text), [entries]);

  // Every line in order, with its section and handout number.
  const lines = useMemo(
    () =>
      cls.sections.flatMap((sec) =>
        sec.lines.filter((l) => l.text.trim()).map((l, i) => ({ line: l, sec, number: sec.kind === 'handout' ? i + 1 : undefined })),
      ),
    [cls.sections],
  );
  const firstReadable = lines.find((x) => readable(x.sec)) ?? lines[0];
  const [selId, setSelId] = useState(firstReadable?.line.id);
  const sel = lines.find((x) => x.line.id === selId) ?? firstReadable;
  const [hide, setHide] = useState(hideDefault);
  const [reveal, setReveal] = useState(false);
  const [showTr, setShowTr] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [explain, setExplain] = useState<{ text: string; context: string } | null>(null);

  // A new line starts with readings and translation hidden again.
  useEffect(() => {
    setReveal(false);
    setShowTr(false);
    setEditing(null);
  }, [selId]);

  const move = (d: number) => {
    const i = lines.findIndex((x) => x.line.id === sel?.line.id);
    const next = lines[Math.max(0, Math.min(lines.length - 1, i + d))];
    if (next) setSelId(next.line.id);
  };

  // J / K move, R readings, T translation, E edit.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (k === 'j' || e.key === 'ArrowDown') move(1);
      else if (k === 'k' || e.key === 'ArrowUp') move(-1);
      else if (k === 'r') setReveal((v) => !v);
      else if (k === 't') setShowTr((v) => !v);
      else if (k === 'e' && sel) setEditing(plain(sel.line.text));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  // Scroll the notebook to a section from the tabs.
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});

  const sentenceIds = lessonEntries.filter((e) => e.type === 'sentence').map((e) => e.id);
  const lookups = cls.sections.reduce((n, s) => n + s.lines.reduce((m, l) => m + (l.lookups?.length ?? 0), 0), 0);
  const doubts = lessonEntries.filter((e) => e.unsure).length;
  const end = cls.endedAt ? `–${time(cls.endedAt)}` : ' · en curso';
  const isToday = new Date(cls.startedAt).toDateString() === new Date().toDateString();

  return (
    <WebShell>
      {/* Title and actions */}
      <View style={{ paddingTop: 20, paddingHorizontal: 32, flexDirection: 'row', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <View style={{ gap: 2 }}>
          <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/', params: { lesson: cls.lessonId } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T style={{ fontSize: 12, color: colors.text3 }}>{notebook?.name}</T>
            <Icon name="chevron" size={14} color={colors.text3} />
            <T style={{ fontSize: 12, color: colors.text3 }}>Lección {lesson?.number}</T>
          </Pressable>
          <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
            {isToday ? 'Clase de hoy' : 'Clase'}{' '}
            <T style={{ fontSize: 15, color: colors.text2 }}>
              · {shortDate(cls.startedAt)} · {time(cls.startedAt)}
              {end} · {cls.sections.length} {cls.sections.length === 1 ? 'sección' : 'secciones'}
            </T>
          </T>
        </View>
        <View style={{ marginLeft: 'auto', flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <View style={{ height: 36, paddingLeft: 14, paddingRight: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T style={{ fontSize: 13 }}>Lecturas ocultas</T>
            <Toggle value={hide} onValueChange={setHide} accessibilityLabel="Lecturas ocultas" />
          </View>
          <Button label="Hoja de estudio" height={36} textStyle={{ fontSize: 13 }} onPress={() => router.push({ pathname: '/hoja/[id]', params: { id: cls.lessonId } })} />
          <Button
            label="Leer las frases sin ayuda"
            variant="primary"
            height={36}
            textStyle={{ fontSize: 13 }}
            disabled={!sentenceIds.length}
            onPress={() => router.push({ pathname: '/leer', params: { ids: sentenceIds.join(',') } })}
          />
        </View>
      </View>

      {/* Section tabs */}
      <View accessibilityRole="tablist" style={{ paddingTop: 16, paddingHorizontal: 32, flexDirection: 'row', gap: 6, flexWrap: 'wrap', borderBottomWidth: 1, borderColor: colors.line }}>
        {cls.sections.map((sec) => {
          const on = sec.id === sel?.sec.id;
          const n = sec.lines.filter((l) => l.text.trim()).length;
          return (
            <Pressable
              key={sec.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                const first = sec.lines.find((l) => l.text.trim());
                if (first) setSelId(first.id);
                scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[sec.id] ?? 0) - 12), animated: true });
              }}
              style={{ paddingVertical: 8, paddingHorizontal: 14, borderBottomWidth: 1.5, borderColor: on ? colors.ink : 'transparent', marginBottom: -1 }}
            >
              <T weight={on ? 400 : 300} style={{ fontSize: 13, color: on ? colors.ink : colors.text2 }}>
                {sectionMeta(sec.kind).jp} {sec.title} <T style={{ fontSize: 13, color: colors.text3 }}>{n}</T>
              </T>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1, flexDirection: 'row' }}>
        {/* The notebook page */}
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 28, paddingHorizontal: 32, paddingBottom: 40, alignItems: 'center' }}>
          <View accessibilityLabel="Cuaderno de la clase" style={{ width: '100%', maxWidth: 760, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 6, paddingLeft: 72, paddingRight: 32, paddingBottom: 24 }}>
            <View pointerEvents="none" style={{ position: 'absolute', left: 52, top: 0, bottom: 0, width: 1, backgroundColor: colors.margin }} />
            {cls.sections.map((sec, si) => (
              <View key={sec.id} onLayout={(e) => (offsets.current[sec.id] = e.nativeEvent.layout.y)}>
                <View style={{ height: ROW, justifyContent: 'center', marginTop: si ? 8 : 0, borderBottomWidth: 1, borderColor: colors.rule }}>
                  <T style={{ fontSize: 11, letterSpacing: 0.66, color: colors.text3 }}>
                    {si + 1} · {sec.title.toUpperCase()}
                  </T>
                </View>
                {sec.lines
                  .filter((l) => l.text.trim())
                  .map((l, i) => (
                    <NotebookLine
                      key={l.id}
                      line={l}
                      number={sec.kind === 'handout' ? i + 1 : undefined}
                      big={sec.kind === 'kanji' || sec.kind === 'vocabulary'}
                      learned={readable(sec) ? learned : []}
                      ownWords={ownWords}
                      selected={l.id === sel?.line.id}
                      onPress={() => setSelId(l.id)}
                    />
                  ))}
              </View>
            ))}
          </View>
        </ScrollView>

        {/* The selected line */}
        {sel && (
          <ScrollView
            accessibilityLabel="Frase seleccionada"
            style={{ flexGrow: 0, flexShrink: 1, flexBasis: 460, maxWidth: 520, minWidth: 360, borderLeftWidth: 1, borderColor: colors.line, backgroundColor: colors.card }}
            contentContainerStyle={{ flexGrow: 1, paddingTop: 28, paddingHorizontal: 32, paddingBottom: 40, gap: 22 }}
          >
            <LinePanel
              cls={cls}
              item={sel}
              learned={learned}
              ownWords={ownWords}
              lessonEntries={lessonEntries}
              entries={entries}
              hide={hide}
              reveal={reveal}
              onReveal={() => setReveal((v) => !v)}
              showTr={showTr}
              onShowTr={() => setShowTr((v) => !v)}
              editing={editing}
              setEditing={setEditing}
              onExplain={setExplain}
            />
            <View style={{ marginTop: 'auto', paddingTop: 16, borderTopWidth: 1, borderColor: colors.lineSoft, flexDirection: 'row', gap: 20, flexWrap: 'wrap' }}>
              <Stat n={lessonEntries.filter((e) => e.status === 'new').length} label="tarjetas nuevas" />
              <Stat n={lookups} label={lookups === 1 ? 'consultada' : 'consultadas'} accent />
              <Stat n={sentenceIds.length} label="frases para leer" />
              <Stat n={doubts} label={doubts === 1 ? 'duda' : 'dudas'} accent />
            </View>
          </ScrollView>
        )}
      </View>
      {explain && <ExplainSheet text={explain.text} context={explain.context} onClose={() => setExplain(null)} />}
    </WebShell>
  );
}

function Stat({ n, label, accent }: { n: number; label: string; accent?: boolean }) {
  return (
    <T style={{ fontSize: 12, color: colors.text2 }}>
      <T weight={400} style={{ fontSize: 15, color: accent && n ? colors.vermilionDark : colors.ink }}>
        {n}
      </T>{' '}
      {label}
    </T>
  );
}

/** One ruled line of the notebook: learned words dotted in indigo, looked-up words shaded. */
function NotebookLine({
  line,
  number,
  big,
  learned,
  ownWords,
  selected,
  onPress,
}: {
  line: ClassLine;
  number?: number;
  big: boolean;
  learned: string[];
  ownWords: string[];
  selected: boolean;
  onPress: () => void;
}) {
  const text = plain(line.text);
  const tokens = useMemo(() => tokenize(text, ownWords), [text, ownWords]);
  const size = big ? 24 : 20;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
        minHeight: ROW,
        marginHorizontal: -12,
        paddingHorizontal: 12,
        paddingTop: 8,
        paddingBottom: 6,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        borderBottomWidth: selected ? 0 : 1,
        borderColor: colors.rule,
        borderRadius: selected ? 8 : 0,
        backgroundColor: selected ? 'rgba(46,70,112,0.07)' : hovered ? colors.paper : 'transparent',
        outlineWidth: selected ? 1.5 : 0,
        outlineColor: colors.indigo,
        outlineStyle: 'solid',
        outlineOffset: -1,
      })}
    >
      {line.lookups?.length ? <View accessibilityLabel="Consultado en clase" style={{ position: 'absolute', left: -34, top: ROW / 2 - 3, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.vermilion }} /> : null}
      {line.unsure ? <View style={{ position: 'absolute', left: -52, top: ROW / 2 - 7 }}><Icon name="doubt" size={14} color={colors.vermilion} /></View> : null}
      {number ? <T style={{ fontSize: size, color: colors.inkSoft }}>{CIRCLED[number - 1] ?? `${number}.`} </T> : null}
      {tokens.flatMap((tk, i) => {
        if (!isKanji(tk.text))
          return Array.from(tk.text).map((ch, c) => (
            <T key={`${i}-${c}`} style={{ fontSize: size, color: colors.inkSoft }}>
              {ch}
            </T>
          ));
        const isLearned = tokenIn(tk, learned) || learned.some((w) => Array.from(w).length === 1 && tk.text.includes(w));
        const isLooked = tokenIn(tk, line.lookups);
        return (
          <T
            key={i}
            style={{
              fontSize: size,
              color: colors.inkSoft,
              backgroundColor: isLooked ? colors.vermilionHighlight : undefined,
              borderRadius: 3,
              borderBottomWidth: isLearned ? 1.5 : 0,
              borderStyle: 'dashed',
              borderColor: colors.indigoDash,
            }}
          >
            {tk.text}
          </T>
        );
      })}
    </Pressable>
  );
}

/** Right column: the line big, readings hidden until asked, translation, words, grammar, reading card. */
function LinePanel({
  cls,
  item,
  learned,
  ownWords,
  lessonEntries,
  entries,
  hide,
  reveal,
  onReveal,
  showTr,
  onShowTr,
  editing,
  setEditing,
  onExplain,
}: {
  cls: ClassSession;
  item: { line: ClassLine; sec: ClassSection; number?: number };
  learned: string[];
  ownWords: string[];
  lessonEntries: Entry[];
  entries: Entry[];
  hide: boolean;
  reveal: boolean;
  onReveal: () => void;
  showTr: boolean;
  onShowTr: () => void;
  editing: string | null;
  setEditing: (v: string | null) => void;
  onExplain: (x: { text: string; context: string }) => void;
}) {
  const { line, sec, number } = item;
  const text = plain(line.text);
  const tokens = useMemo(() => tokenize(text, ownWords), [text, ownWords]);
  const { updateClassLine, addEntry, deleteEntry } = useStore.getState();
  const lookups = line.lookups ?? [];
  const showAll = reveal || !hide;
  const sentenceEntry = lessonEntries.find((e) => e.type === 'sentence' && plain(e.text) === text);
  const translation = sentenceEntry?.meanings[0];

  const words = useMemo(() => {
    const seen = new Set<string>();
    return tokens.filter((t) => isKanji(t.text) && t.known && !t.counter && !seen.has(t.text) && seen.add(t.text));
  }, [tokens]);
  const grammar = lessonEntries.filter((e) => e.type === 'grammar' && text.includes(plain(e.text).replace(/^〜/, '').slice(0, 4)));

  const lookUp = (w: string) => {
    updateClassLine(cls.id, line.id, { lookups: Array.from(new Set([...lookups, w])) });
    const base = findWord(w);
    if (!entries.some((e) => plain(e.text) === plain(base?.text ?? w))) addEntry({ type: 'word', text: base?.text ?? w, lookedUp: true, lessonId: cls.lessonId, sectionId: sec.id, examples: [{ jp: text, source: 'class' }] });
  };

  const label = number ? `FRASE ${CIRCLED[number - 1] ?? number}` : 'LÍNEA';

  return (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <T style={{ fontSize: 11, letterSpacing: 0.66, color: colors.text3, flexShrink: 1 }}>
          {label} · {sec.title.toUpperCase()}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Kbd>K</Kbd>
          <T style={{ fontSize: 12, color: colors.text3 }}>anterior ·</T>
          <Kbd>J</Kbd>
          <T style={{ fontSize: 12, color: colors.text3 }}>siguiente</T>
        </View>
      </View>

      {editing !== null ? (
        <View style={{ gap: 10 }}>
          <TextInput
            autoFocus
            multiline
            value={editing}
            onChangeText={setEditing}
            accessibilityLabel="Texto de la línea"
            style={[sans(300), { fontSize: 20, lineHeight: 32, minHeight: 96, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line, color: colors.ink, outlineStyle: 'none' } as object]}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              label="Guardar"
              variant="primary"
              height={36}
              textStyle={{ fontSize: 13 }}
              onPress={() => {
                const t = editing.trim();
                if (t) updateClassLine(cls.id, line.id, { text: t, doubts: undefined, lookups: lookups.filter((w) => t.includes(w)) });
                setEditing(null);
              }}
            />
            <Button label="Cancelar" variant="ghost" height={36} textStyle={{ fontSize: 13 }} onPress={() => setEditing(null)} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', rowGap: 6 }}>
          {tokens.flatMap((tk, i) => {
            if (!isKanji(tk.text))
              return Array.from(tk.text).map((ch, c) => (
                <Furigana key={`${i}-${c}`} text={ch} size={24} ruby="tap" />
              ));
            const reading = tk.reading ?? entries.find((e) => plain(e.text) === tk.text)?.reading;
            const looked = tokenIn(tk, lookups);
            const markup = reading ? toMarkup(tk.text, reading) : tk.text;
            return (
              // A reading wider than its kanji (三年 さんねん) spaces the word out instead of running into the next one.
              <View key={i} style={{ backgroundColor: looked ? colors.vermilionHighlight : undefined, borderRadius: 3, minWidth: reading && (showAll || looked) ? Array.from(reading).length * 11 + 4 : undefined, alignItems: 'center' }}>
                <Furigana text={markup} size={24} ruby={showAll || looked ? 'show' : 'tap'} rubyColor={looked ? colors.vermilionDark : colors.text3} />
              </View>
            );
          })}
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button label={reveal ? 'Ocultar lecturas' : 'Revelar lecturas'} height={36} textStyle={{ fontSize: 13 }} trailing={<Kbd>R</Kbd>} onPress={onReveal} disabled={!hide} />
        <Button label={showTr ? 'Ocultar traducción' : 'Mostrar traducción'} height={36} textStyle={{ fontSize: 13 }} trailing={<Kbd>T</Kbd>} onPress={onShowTr} />
        <Button label="Corregir texto" variant="ghost" height={36} textStyle={{ fontSize: 13, color: colors.text2 }} trailing={<Kbd>E</Kbd>} onPress={() => setEditing(text)} />
      </View>

      {showTr ? (
        <View style={{ minHeight: 44, borderRadius: 10, backgroundColor: colors.paper, padding: 12, gap: 8 }}>
          {translation ? (
            <T style={{ fontSize: 15, lineHeight: 22 }}>{translation}</T>
          ) : (
            <>
              <T style={{ fontSize: 13, color: colors.text2 }}>No hay traducción guardada para esta línea.</T>
              <Button label="Explicar con IA" icon="sparkle" height={34} textStyle={{ fontSize: 12 }} style={{ alignSelf: 'flex-start' }} onPress={() => onExplain({ text, context: text })} />
            </>
          )}
        </View>
      ) : (
        <View style={{ height: 44, borderRadius: 10, backgroundColor: colors.paper, borderWidth: 1, borderStyle: 'dashed', borderColor: '#DAD6CF', alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 12, color: colors.text3 }}>Traducción oculta — intenta leerla primero</T>
        </View>
      )}

      {words.length > 0 && (
        <View>
          <T weight={400} style={{ marginBottom: 6, fontSize: 11, letterSpacing: 0.66, color: colors.text3 }}>
            PALABRAS EN ESTA LÍNEA
          </T>
          {words.map((w, i) => {
            const base = w.lemma ?? w.text; // 確認していません is listed as 確認する
            return (
              <WordRow
                key={w.text}
                word={base}
                reading={findWord(base)?.reading}
                last={i === words.length - 1}
                looked={tokenIn(w, lookups)}
                learned={learned}
                inLesson={lessonEntries.some((e) => tokenIn(w, [plain(e.text)]))}
                anywhere={entries.some((e) => tokenIn(w, [plain(e.text)]))}
                meaning={entries.find((e) => tokenIn(w, [plain(e.text)]))?.meanings[0] ?? findWord(base)?.meanings[0]}
                onLookUp={() => lookUp(w.text)}
              />
            );
          })}
        </View>
      )}

      {grammar.length > 0 && (
        <View style={{ gap: 8 }}>
          <T weight={400} style={{ fontSize: 11, letterSpacing: 0.66, color: colors.text3 }}>
            GRAMÁTICA
          </T>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {grammar.map((g) => (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                accessibilityLabel={`${plain(g.text)}: explicar`}
                onPress={() => onExplain({ text: plain(g.text), context: text })}
                style={{ height: 34, paddingHorizontal: 12, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: g.unsure ? colors.vermilionSoft : colors.paper, borderWidth: g.unsure ? 0 : 1, borderColor: colors.line }}
              >
                <T style={{ fontSize: 13, color: g.unsure ? colors.vermilionDark : colors.ink }}>{plain(g.text)}</T>
                <T style={{ fontSize: 11, color: g.unsure ? colors.vermilionDark : colors.text3 }}>{g.unsure ? '· tu duda ·' : '·'}</T>
                <Icon name="sparkle" size={12} color={g.unsure ? colors.vermilionDark : colors.text3} />
                <T style={{ fontSize: 11, color: g.unsure ? colors.vermilionDark : colors.text3 }}>explicar</T>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {readable(sec) && (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!sentenceEntry }}
          onPress={() =>
            sentenceEntry
              ? deleteEntry(sentenceEntry.id)
              : addEntry({ type: 'sentence', text, lessonId: cls.lessonId, sectionId: sec.id, unsure: line.unsure || undefined })
          }
          style={{ padding: 14, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.paper, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}
        >
          <View style={{ width: 18, height: 18, marginTop: 1, borderRadius: 4, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: sentenceEntry ? colors.ink : colors.card, alignItems: 'center', justifyContent: 'center' }}>
            {sentenceEntry && <Icon name="check" size={12} color={colors.paper} strokeWidth={2} />}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T weight={400} style={{ fontSize: 13 }}>
              Tarjeta de lectura
            </T>
            <T style={{ fontSize: 13, lineHeight: 19, color: colors.text2 }}>Verás la frase sin furigana y la lees en voz alta antes de girarla.</T>
          </View>
        </Pressable>
      )}
    </>
  );
}

function WordRow({
  word,
  last,
  looked,
  learned,
  inLesson,
  anywhere,
  meaning,
  reading,
  onLookUp,
}: {
  word: string;
  last: boolean;
  looked: boolean;
  learned: string[];
  inLesson: boolean;
  anywhere: boolean;
  meaning?: string;
  reading?: string;
  onLookUp: () => void;
}) {
  const learnedKanji = Array.from(word).find((c) => learned.includes(c));
  let status: { text: string; color: string; dot?: boolean };
  if (looked) status = { text: `consultado en clase${meaning ? ` · ${meaning}` : ''}`, color: colors.vermilionDark, dot: true };
  else if (inLesson && learned.includes(word)) status = { text: 'aprendido hoy', color: colors.indigo };
  else if (learnedKanji) status = { text: `contiene ${learnedKanji} · aprendido hoy`, color: colors.indigo };
  else if (anywhere) status = { text: 'ya está en tu cuaderno', color: colors.text3 };
  else status = { text: 'nueva para ti', color: colors.text3 };
  const isCard = anywhere;

  return (
    <View style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderColor: colors.lineSoft, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 92 }}>
        <Furigana text={looked && reading ? toMarkup(word, reading) : word} size={18} ruby={looked ? 'show' : 'hide'} rubyColor={colors.vermilionDark} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {status.dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: status.color }} />}
        <T style={{ flex: 1, fontSize: 12, color: status.color }} numberOfLines={2}>
          {status.text}
        </T>
      </View>
      {isCard ? (
        <T style={{ fontSize: 12, color: looked ? colors.indigo : colors.text3 }}>{looked ? 'en repaso' : 'ya es tarjeta'}</T>
      ) : looked ? (
        <Button label="Añadir al repaso" height={30} textStyle={{ fontSize: 12 }} style={{ paddingHorizontal: 12 }} onPress={onLookUp} />
      ) : (
        <Button label="Consultar" height={30} textStyle={{ fontSize: 12 }} style={{ paddingHorizontal: 12 }} onPress={onLookUp} accessibilityHint="Muestra lectura y significado y la añade a tu repaso" />
      )}
    </View>
  );
}
