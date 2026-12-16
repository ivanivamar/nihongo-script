import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Button, IconButton, Screen, Scroll, Serif, T, Toggle, useWide } from '@/components/ui';
import { findWord, plain } from '@/data/dictionary';
import { activeClass, sectionMeta, useStore } from '@/data/store';
import type { ClassSection } from '@/data/types';
import { time } from '@/lib/format';
import { colors, sans } from '@/theme';

/** Grammar patterns detected in handout sentences (stand-in for the tokenizer + grammar list). */
const PATTERNS = ['ようにする', 'ようにしています', 'たばかり', 'たことがある', 'たところ', 'てしまう', 'ために', 'ながら'];
const detect = (text: string) => PATTERNS.filter((p) => text.includes(p)).map((p) => `〜${p.replace('ようにしています', 'ようにする')}`);

/** "Fin de la clase": what becomes cards, per section. Sections can be renamed, merged, reordered or deleted. */
export default function EndOfClass() {
  const { cls, lessonNumber } = useStore(
    useShallow((s) => {
      const cls = activeClass(s);
      return { cls, lessonNumber: s.lessons.find((l) => l.id === cls?.lessonId)?.number };
    }),
  );
  const actions = useStore(
    useShallow((s) => ({ finishClass: s.finishClass, updateSection: s.updateSection, deleteSection: s.deleteSection, moveSection: s.moveSection, mergeSectionInto: s.mergeSectionInto })),
  );
  const wide = useWide();
  const [readingCards, setReadingCards] = useState(true);
  const [grammar, setGrammar] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState(false);

  const detected = useMemo(() => {
    const all = new Set<string>();
    cls?.sections.filter((s) => s.kind === 'handout' || s.kind === 'reading').forEach((s) => s.lines.forEach((l) => detect(plain(l.text)).forEach((g) => all.add(g))));
    return Array.from(all);
  }, [cls]);

  if (!cls) return <Redirect href="/" />;
  const lookups = cls.sections.flatMap((s, si) => s.lines.flatMap((l, li) => (l.lookups ?? []).map((w) => ({ w, where: s.kind === 'handout' ? `${'①②③④⑤⑥⑦⑧⑨⑩'[li] ?? li + 1}` : sectionMeta(s.kind).label, si }))));
  const pending = cls.sections.flatMap((s) => s.lines).filter((l) => l.pendingInk || l.unsure || l.doubts?.length).length;

  return (
    <Screen>
      <View style={{ paddingTop: 28, paddingHorizontal: 24, paddingBottom: 16, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T style={{ fontSize: 12, letterSpacing: 0.96, color: colors.text3, flex: 1 }}>
            LECCIÓN {lessonNumber} · {time(cls.startedAt)}–{time(new Date().toISOString())} · {cls.sections.length} {cls.sections.length === 1 ? 'SECCIÓN' : 'SECCIONES'}
          </T>
          <Button label={editing ? 'Hecho' : 'Editar secciones'} variant="ghost" height={36} textStyle={{ fontSize: 13 }} onPress={() => setEditing((v) => !v)} />
        </View>
        <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
          Fin de la clase
        </T>
        <T style={{ fontSize: 13, color: colors.text2 }}>El cuaderno se guarda entero con tu tinta. Esto es lo que pasa a tu estudio:</T>
      </View>

      <Scroll contentStyle={{ paddingHorizontal: 20, gap: 12, paddingBottom: 16 }}>
        {cls.sections.map((sec, i) =>
          editing ? (
            <EditRow
              key={sec.id}
              sec={sec}
              index={i}
              count={cls.sections.length}
              onRename={(title) => actions.updateSection(sec.id, { title })}
              onMove={(d) => actions.moveSection(sec.id, d)}
              onMergeUp={i > 0 ? () => actions.mergeSectionInto(sec.id, cls.sections[i - 1].id) : undefined}
              onDelete={() => actions.deleteSection(sec.id)}
            />
          ) : (
            <SectionSummary key={sec.id} sec={sec} index={i} readingCards={readingCards} setReadingCards={setReadingCards} detected={sec.kind === 'handout' ? detected : []} grammar={grammar} setGrammar={setGrammar} />
          ),
        )}

        {!editing && lookups.length > 0 && (
          <View style={{ paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.vermilionBorder, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.vermilionDark }} />
                <T weight={400} style={{ fontSize: 13, color: colors.vermilionDark }}>
                  Consultado en clase
                </T>
              </View>
              <T style={{ fontSize: 11, color: colors.text3 }}>van a Para repasar</T>
            </View>
            {lookups.map(({ w, where }, i) => {
              const d = findWord(w);
              return (
                <View key={`${w}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingVertical: 2 }}>
                  <Furigana text={d?.text ?? w} size={18} />
                  <T style={{ fontSize: 13, color: colors.text2 }}>
                    {d?.meanings[0] ?? '—'} · en {where}
                  </T>
                </View>
              );
            })}
          </View>
        )}
        {!editing && pending > 0 && (
          <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.vermilionSoft }}>
            <T style={{ fontSize: 13, color: colors.vermilionDeep }}>
              {pending} {pending === 1 ? 'línea dudosa o sin reconocer va' : 'líneas dudosas o sin reconocer van'} a la bandeja para revisar con calma.
            </T>
          </View>
        )}
      </Scroll>

      <View style={{ paddingTop: 16, paddingHorizontal: 20, paddingBottom: 24, flexDirection: 'row', gap: 10 }}>
        <Button label="Volver" height={52} style={{ flex: 1 }} onPress={() => (router.canGoBack() ? router.back() : router.replace('/clase'))} />
        <Button
          label="Guardar y terminar"
          variant="primary"
          height={52}
          style={{ flex: 1.4 }}
          onPress={() => {
            const id = cls.id;
            actions.finishClass({ readingCards, extraGrammar: Object.keys(grammar).filter((g) => grammar[g]) });
            router.dismissAll();
            // On a computer the class opens in the web class review; on the phone, back home.
            router.replace(wide ? { pathname: '/repaso-clase/[id]', params: { id } } : '/');
          }}
        />
      </View>
    </Screen>
  );
}

function SectionSummary({
  sec,
  index,
  readingCards,
  setReadingCards,
  detected,
  grammar,
  setGrammar,
}: {
  sec: ClassSection;
  index: number;
  readingCards: boolean;
  setReadingCards: (v: boolean) => void;
  detected: string[];
  grammar: Record<string, boolean>;
  setGrammar: (f: (g: Record<string, boolean>) => Record<string, boolean>) => void;
}) {
  const lines = sec.lines.filter((l) => l.text);
  const kanji = Array.from(new Set(lines.flatMap((l) => Array.from(plain(l.text)).filter((c) => /[㐀-鿿]/.test(c)))));
  const words = lines.flatMap((l) => plain(l.text).split(/[\s、,・]+/)).filter(Boolean);
  const isVocab = sec.kind === 'kanji' || sec.kind === 'vocabulary';
  const isSentences = sec.kind === 'handout' || sec.kind === 'reading';
  const right = isVocab ? `${words.length} tarjetas nuevas` : isSentences ? `${lines.length} ${lines.length === 1 ? 'frase' : 'frases'}` : `${lines.length} ${lines.length === 1 ? 'entrada' : 'entradas'}`;
  return (
    <View style={{ paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <T weight={400} style={{ fontSize: 13, flex: 1 }} numberOfLines={1}>
          {index + 1} · {sec.title}
        </T>
        <T style={{ fontSize: 11, color: isVocab ? colors.indigo : colors.text3 }}>{right}</T>
      </View>
      {lines.length === 0 && <T style={{ fontSize: 13, color: colors.text3 }}>Sección vacía: no crea tarjetas.</T>}
      {isVocab && lines.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {kanji.slice(0, 6).map((k) => (
            <View key={k} style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Serif weight={300} style={{ fontSize: 22 }}>
                {k}
              </Serif>
            </View>
          ))}
          <T style={{ marginLeft: 8, fontSize: 15, flexShrink: 1 }}>{words.filter((w) => Array.from(w).length > 1).join(' · ')}</T>
        </View>
      )}
      {sec.kind === 'handout' && lines.length > 0 && (
        <>
          <T style={{ fontSize: 13, lineHeight: 20, color: colors.text2 }}>Se añaden como ejemplos de tus palabras de hoy, con la lectura oculta.</T>
          <Check label="Crear tarjetas de lectura: ver la frase y leerla sin ayuda" value={readingCards} onChange={setReadingCards} />
          {detected.map((g) => (
            <Check key={g} label={`Añadir ${g}, detectada en las frases`} value={!!grammar[g]} onChange={(v) => setGrammar((s) => ({ ...s, [g]: v }))} />
          ))}
        </>
      )}
      {sec.kind === 'reading' && lines.length > 0 && <T style={{ fontSize: 13, lineHeight: 20, color: colors.text2 }}>Se guarda como frase de lectura, con la lectura oculta.</T>}
      {sec.heard?.length ? <T style={{ fontSize: 13, color: colors.text2 }}>Oído en clase: {sec.heard.join('、')} · irán como dudas</T> : null}
    </View>
  );
}

function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Toggle value={value} onValueChange={onChange} accessibilityLabel={label} />
      <T style={{ fontSize: 13, flex: 1 }}>{label}</T>
    </Pressable>
  );
}

function EditRow({ sec, index, count, onRename, onMove, onMergeUp, onDelete }: { sec: ClassSection; index: number; count: number; onRename: (t: string) => void; onMove: (d: -1 | 1) => void; onMergeUp?: () => void; onDelete: () => void }) {
  return (
    <View style={{ padding: 12, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T style={{ fontSize: 13, color: colors.text3 }}>{sectionMeta(sec.kind).jp}</T>
        <TextInput
          accessibilityLabel={`Título de la sección ${index + 1}`}
          defaultValue={sec.title}
          onChangeText={onRename}
          style={[sans(300), { flex: 1, height: 40, borderRadius: 10, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, fontSize: 14, color: colors.ink }]}
        />
        <IconButton icon="back" label="Subir" size={36} disabled={index === 0} onPress={() => onMove(-1)} />
        <IconButton icon="chevron" label="Bajar" size={36} disabled={index === count - 1} onPress={() => onMove(1)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {onMergeUp && <Button label="Unir con la anterior" height={36} textStyle={{ fontSize: 12 }} onPress={onMergeUp} />}
        <Button label="Eliminar" variant="danger" height={36} textStyle={{ fontSize: 12 }} onPress={onDelete} />
      </View>
    </View>
  );
}
