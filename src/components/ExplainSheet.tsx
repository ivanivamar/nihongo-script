import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';

import { Furigana } from './Furigana';
import { Icon } from './Icon';
import { Button, Eyebrow, IconButton, T } from './ui';
import { findWord, lookup, plain } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { explain, ExplainError, type Explanation } from '@/lib/gemini';
import { colors, sans } from '@/theme';

const keyOf = (text: string, context: string) => `${text}::${context}`;

/**
 * Highlight → «Explicar»: short answer, comparison, examples, follow-up.
 * Offline it is queued; failures offer retry, retry later and a dictionary fallback.
 */
export function ExplainSheet({ text, context, onClose }: { text: string; context: string; onClose: () => void }) {
  const cached = useStore((s) => s.explanations[keyOf(text, context)]);
  const level = useStore((s) => s.settings.level);
  const { saveExplanation, queueExplanation, addEntry } = useStore.getState();
  const [state, setState] = useState<{ kind: 'loading' } | { kind: 'done'; e: Explanation } | { kind: 'error'; err: ExplainError }>(cached ? { kind: 'done', e: cached } : { kind: 'loading' });
  const [question, setQuestion] = useState('');
  const [queued, setQueued] = useState(false);

  const run = useCallback(
    async (q?: string) => {
      setState({ kind: 'loading' });
      try {
        const e = await explain(q ? `${text} — pregunta: ${q}` : text, context);
        if (!q) saveExplanation(keyOf(text, context), e);
        setState({ kind: 'done', e });
      } catch (err) {
        const ex = err instanceof ExplainError ? err : new ExplainError('failed', String(err));
        if (ex.kind === 'offline') {
          queueExplanation(text, context);
          setQueued(true);
        }
        setState({ kind: 'error', err: ex });
      }
    },
    [text, context, saveExplanation, queueExplanation],
  );

  useEffect(() => {
    if (!cached) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fallback = findWord(plain(text)) ? [findWord(plain(text))!] : lookup(plain(text)).results.slice(0, 3);
  const isError = state.kind === 'error';

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Pressable accessibilityLabel="Cerrar" onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(26,26,24,0.12)' }} />
      <View
        accessibilityLabel={isError ? 'Explicación no disponible' : 'Explicación de lo resaltado'}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '75%', backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 20, paddingBottom: 20, gap: 14, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 15, elevation: 16 }}
      >
        <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: '#DAD6CF', alignSelf: 'center' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ height: 24, paddingHorizontal: 8, borderRadius: 6, backgroundColor: isError ? colors.vermilionSoft : colors.indigoSoft, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="sparkle" size={12} color={isError ? colors.vermilionDark : colors.indigo} />
            <T weight={400} style={{ fontSize: 11, color: isError ? colors.vermilionDark : colors.indigo }}>
              Explicación · IA
            </T>
          </View>
          <T style={{ fontSize: 11, color: colors.text3 }}>nivel {level}</T>
          <View style={{ marginLeft: 'auto', flexDirection: 'row' }}>
            {state.kind === 'done' && <IconButton icon="regenerate" label="Regenerar" size={40} color={colors.text2} onPress={() => run()} />}
            <IconButton icon="close" label="Cerrar" size={40} onPress={onClose} />
          </View>
        </View>

        <ScrollView contentContainerStyle={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 6 }}>
            <T style={{ fontSize: 13, color: colors.text3 }}>Resaltado:</T>
            <T weight={400} style={{ fontSize: 17 }}>
              {plain(text)}
            </T>
          </View>

          {state.kind === 'loading' && (
            <View style={{ paddingVertical: 24, alignItems: 'center', gap: 10 }}>
              <ActivityIndicator color={colors.ink} />
              <T style={{ fontSize: 13, color: colors.text2 }}>Preguntando a Gemini…</T>
            </View>
          )}

          {state.kind === 'done' && (
            <>
              <T style={{ fontSize: 15, lineHeight: 25 }}>{state.e.short}</T>
              {state.e.comparison ? (
                <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.paper }}>
                  <T style={{ fontSize: 13, lineHeight: 21, color: colors.text2 }}>{state.e.comparison}</T>
                </View>
              ) : null}
              {state.e.examples.map((ex, i) => (
                <View key={i} style={{ gap: 2 }}>
                  <Furigana text={ex.jp} size={15} />
                  <T style={{ fontSize: 12, color: colors.text2 }}>{ex.es}</T>
                </View>
              ))}
              {state.e.followUp ? <T style={{ fontSize: 13, color: colors.indigo }}>{state.e.followUp}</T> : null}
            </>
          )}

          {isError && (
            <>
              <View style={{ padding: 18, borderRadius: 16, backgroundColor: colors.vermilionSoft, gap: 8 }}>
                <T weight={400} style={{ fontSize: 17, color: colors.vermilionDeep }}>
                  {state.err.kind === 'offline' ? 'Sin conexión' : state.err.kind === 'no-key' ? 'Falta la clave de Gemini' : 'No se pudo generar la explicación'}
                </T>
                <T style={{ fontSize: 13, lineHeight: 21, color: colors.vermilionDeep }}>
                  {state.err.message}
                  {queued ? ' Se pedirá sola cuando vuelva la conexión.' : ''}
                </T>
              </View>
              <View style={{ gap: 8 }}>
                {state.err.kind !== 'no-key' && <Button label="Reintentar" icon="regenerate" variant="primary" onPress={() => run()} />}
                {state.err.kind !== 'no-key' && !queued && (
                  <Button
                    label="Intentar más tarde, sola"
                    icon="later"
                    onPress={() => {
                      queueExplanation(text, context);
                      setQueued(true);
                    }}
                  />
                )}
                <Button
                  label="Revisar la clave de Gemini en Ajustes"
                  icon="settings"
                  variant="ghost"
                  height={44}
                  textStyle={{ fontSize: 13, color: colors.text2 }}
                  onPress={() => {
                    onClose();
                    router.push('/ajustes');
                  }}
                />
              </View>
              {fallback.length > 0 && (
                <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.paper, gap: 6 }}>
                  <Eyebrow>MIENTRAS TANTO, DEL DICCIONARIO</Eyebrow>
                  {fallback.map((w) => (
                    <T key={w.text} style={{ fontSize: 14 }}>
                      {plain(w.text)} · {w.meanings.join(', ')}
                    </T>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>

        {state.kind === 'done' && (
          <View style={{ gap: 10 }}>
            <Button
              label={`Guardar en ${plain(text).slice(0, 12)}`}
              variant="primary"
              height={44}
              onPress={() => {
                const w = findWord(plain(text));
                addEntry({
                  type: /^〜/.test(text) ? 'grammar' : 'word',
                  text: w?.text ?? plain(text),
                  notes: state.e.short,
                  examples: state.e.examples.map((x) => ({ jp: x.jp, es: x.es, source: 'ai' as const })),
                });
                onClose();
              }}
            />
            <View style={{ height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, gap: 8 }}>
              <TextInput
                accessibilityLabel="Pregunta de seguimiento"
                placeholder="Pregunta algo más…"
                placeholderTextColor={colors.text3}
                value={question}
                onChangeText={setQuestion}
                onSubmitEditing={() => question.trim() && run(question.trim())}
                style={[sans(300), { flex: 1, fontSize: 14, color: colors.ink, outlineStyle: 'none' } as object]}
              />
              <IconButton icon="arrow" label="Enviar" active size={36} onPress={() => question.trim() && run(question.trim())} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
