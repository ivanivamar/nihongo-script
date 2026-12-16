import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, Chip, Eyebrow, Header, IconButton, Screen, Scroll, T, TYPE_LABEL, useWide } from '@/components/ui';
import { findWord, lookup, plain, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { DictWord, EntryType } from '@/data/types';
import { colors, sans } from '@/theme';

const TYPES: EntryType[] = ['word', 'kanji', 'sentence', 'grammar', 'expression', 'note'];

/** Keyboard capture: Japanese (Gboard handwriting works here) or a Spanish word with reverse lookup. */
export default function KeyboardCapture() {
  const [q, setQ] = useState('');
  const [type, setType] = useState<EntryType>('word');
  const [saved, setSaved] = useState<string[]>([]);
  const addEntry = useStore((s) => s.addEntry);
  const ready = useDictionary();
  const { mode, results } = useMemo(() => lookup(q), [q, ready]);
  const isJa = mode === 'ja' && q.trim().length > 0;
  const wide = useWide();
  const entries = useStore((s) => s.entries);
  const notebookName = useStore((s) => s.notebooks[0]?.name);

  const save = (w?: DictWord) => {
    const text = w ? w.text : q.trim();
    if (!text) return;
    const t: EntryType = w ? (type === 'note' || type === 'sentence' ? 'word' : type) : type;
    addEntry({ type: t, text, meanings: w?.meanings ?? [], meaningsLang: w?.lang === 'en' ? 'en' : undefined, reading: w?.reading, pos: w?.pos, verbClass: w?.verbClass });
    setSaved((s) => [...s, plain(text)]);
  };

  const input = (
      <View style={{ paddingHorizontal: wide ? 0 : 20, gap: 12 }}>
        <T nativeID="q-label" style={{ fontSize: 12, color: colors.text2 }}>
          Japonés o una palabra en español
        </T>
        <View style={{ height: 56, borderRadius: 14, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, gap: 8 }}>
          <TextInput
            autoFocus
            accessibilityLabel="Japonés o una palabra en español"
            value={q}
            onChangeText={setQ}
            onSubmitEditing={() => (results[0] ? save(results[0]) : save())}
            returnKeyType="done"
            autoCapitalize="none"
            autoCorrect={false}
            style={[sans(300), { flex: 1, fontSize: 20, color: colors.ink, outlineStyle: 'none' } as object]}
          />
          {q ? <IconButton icon="close" label="Borrar texto" size={40} color={colors.text3} onPress={() => setQ('')} /> : null}
        </View>
        <T style={{ fontSize: 12, color: colors.text3 }}>
          {!q
            ? 'Funciona con la escritura a mano de Gboard'
            : mode === 'es'
              ? 'Búsqueda inversa · funciona con la escritura a mano de Gboard'
              : 'Japonés · se guarda en la lección de hoy'}
        </T>
      </View>
  );

  const list = (
      <>
        {results.map((w, i) => {
          const done = saved.includes(plain(w.text));
          const first = i === 0;
          return (
            <View
              key={w.text}
              style={[
                { paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
                first ? { borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line } : { borderBottomWidth: i === results.length - 1 ? 0 : 1, borderColor: colors.lineSoft },
              ]}
            >
              <View style={{ gap: 4, flex: 1 }}>
                <Furigana text={w.text} size={first ? 28 : 22} />
                <T style={{ fontSize: 13, color: colors.text2 }}>
                  {w.meanings.join(', ')}
                  {w.pos ? ` · ${w.pos}` : ''}
                  {w.lang === 'en' ? <T style={{ fontSize: 12, color: colors.text3 }}> · en inglés</T> : null}
                </T>
              </View>
              {first ? (
                <Button label={done ? 'Añadida' : 'Añadir'} variant={done ? 'secondary' : 'primary'} height={40} onPress={() => save(w)} disabled={done} />
              ) : (
                <IconButton icon={done ? 'check' : 'plus'} label={`Añadir ${plain(w.text)}`} bordered onPress={() => save(w)} disabled={done} />
              )}
            </View>
          );
        })}
        {isJa && !results.some((w) => plain(w.text) === q.trim() || w.reading === q.trim()) && !findWord(q.trim()) && (
          <Pressable
            accessibilityRole="button"
            onPress={() => save()}
            style={{ marginTop: results.length ? 12 : 0, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <Icon name="plus" />
            <View style={{ flex: 1 }}>
              <T style={{ fontSize: 18 }}>{q.trim()}</T>
              <T style={{ fontSize: 12, color: colors.text3 }}>
                {saved.includes(q.trim()) ? 'Guardado · se completará con el diccionario' : `Guardar como ${TYPE_LABEL[type].toLowerCase()} · sin conexión se completa después`}
              </T>
            </View>
          </Pressable>
        )}
        {!!q && mode === 'es' && results.length === 0 && (
          <T style={{ fontSize: 13, color: colors.text3 }}>Sin resultados. Prueba otra palabra o escribe en japonés.</T>
        )}
      </>
  );

  const types = TYPES.map((t) => <Chip key={t} label={TYPE_LABEL[t]} selected={type === t} onPress={() => setType(t)} />);

  if (wide)
    // Desktop: search and results on the left; where it goes, the type and what you added on the right.
    return (
      <Screen>
        <Scroll contentStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 24 }}>
          <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
            Añadir al cuaderno
          </T>
          <View style={{ flexDirection: 'row', gap: 32, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 16 }}>
              {input}
              <View>{list}</View>
            </View>
            <View style={{ width: 380, gap: 20, padding: 24, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }}>
              <View style={{ gap: 4 }}>
                <Eyebrow>SE GUARDA EN</Eyebrow>
                <T style={{ fontSize: 15 }}>{notebookName ?? 'Tu cuaderno'} · lección de hoy</T>
              </View>
              <View style={{ gap: 10 }}>
                <Eyebrow>GUARDAR COMO</Eyebrow>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{types}</View>
              </View>
              <View style={{ gap: 6 }}>
                <Eyebrow>AÑADIDAS AHORA · {saved.length}</Eyebrow>
                {saved.length === 0 ? (
                  <T style={{ fontSize: 13, color: colors.text3 }}>Pulsa Intro para añadir el primer resultado.</T>
                ) : (
                  saved
                    .slice()
                    .reverse()
                    .map((t) => {
                      const e = entries.find((x) => plain(x.text) === t);
                      return (
                        <Pressable
                          key={t}
                          accessibilityRole="link"
                          disabled={!e}
                          onPress={() => e && router.push({ pathname: '/entrada/[id]', params: { id: e.id } })}
                          style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.lineSoft, flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}
                        >
                          <Furigana text={e?.text ?? t} size={18} />
                          <T style={{ flex: 1, fontSize: 12, color: colors.text2 }} numberOfLines={1}>
                            {e?.meanings[0] ?? ''}
                          </T>
                        </Pressable>
                      );
                    })
                )}
              </View>
            </View>
          </View>
        </Scroll>
      </Screen>
    );

  return (
    <Screen>
      <Header title="Teclear" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      {input}
      <Scroll contentStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}>{list}</Scroll>
      <View style={{ paddingTop: 14, paddingHorizontal: 20, paddingBottom: 22, borderTopWidth: 1, borderColor: colors.line, gap: 10 }}>
        <T style={{ fontSize: 11, letterSpacing: 0.66, color: colors.text3 }}>GUARDAR COMO</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {types}
        </ScrollView>
      </View>
    </Screen>
  );
}
