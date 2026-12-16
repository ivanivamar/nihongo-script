import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Header, Screen, T, TYPE_LABEL, useWide } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { getKanji, gradeTotals, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { EntryType } from '@/data/types';
import { shortDate } from '@/lib/format';
import { kanjiMastery } from '@/lib/mastery';
import { colors } from '@/theme';

const DAY = 864e5;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Progress: quiet stats, no pressure. Words and kanji learned, review accuracy, streak. */
export default function Progress() {
  const ready = useDictionary();
  const wide = useWide();
  const { entries, cards, log } = useStore(useShallow((s) => ({ entries: s.entries, cards: s.cards, log: s.reviewLog })));
  const [asTable, setAsTable] = useState(false);

  const stats = useMemo(() => {
    const now = new Date();
    const monthAgo = now.getTime() - 30 * DAY;
    const isWord = (t: EntryType) => t === 'word' || t === 'expression';
    const learnedWords = entries.filter((e) => isWord(e.type) && e.status !== 'new');
    const firstReview = new Map<string, number>();
    for (const r of log) if (!firstReview.has(r.entryId)) firstReview.set(r.entryId, +new Date(r.at));
    const wordsThisMonth = learnedWords.filter((e) => (firstReview.get(e.id) ?? 0) >= monthAgo).length;
    const mastery = kanjiMastery(entries, cards);
    const learnedKanji = mastery.filter((k) => k.level !== 'new');
    const kanjiThisMonth = learnedKanji.filter((k) => +new Date(k.firstSeen) >= monthAgo).length;

    const recent = log.filter((r) => +new Date(r.at) >= monthAgo);
    const accuracy = recent.length ? Math.round((recent.filter((r) => r.rating > 1).length / recent.length) * 100) : null;

    // Days with at least one review, for streaks and the daily chart.
    const byDay = new Map<string, { ok: number; n: number }>();
    for (const r of log) {
      const k = dayKey(new Date(r.at));
      const d = byDay.get(k) ?? { ok: 0, n: 0 };
      d.n++;
      if (r.rating > 1) d.ok++;
      byDay.set(k, d);
    }
    let streak = 0;
    for (let i = byDay.has(dayKey(now)) ? 0 : 1; byDay.has(dayKey(new Date(now.getTime() - i * DAY))); i++) streak++;
    const days = Array.from(byDay.keys())
      .map((k) => {
        const [y, m, d] = k.split('-').map(Number);
        return new Date(y, m, d).getTime();
      })
      .sort((a, b) => a - b);
    let best = 0, run = 0;
    days.forEach((t, i) => {
      run = i > 0 && Math.round((t - days[i - 1]) / DAY) === 1 ? run + 1 : 1;
      best = Math.max(best, run);
    });
    const chart = Array.from({ length: 30 }, (_, i) => {
      const date = new Date(now.getTime() - (29 - i) * DAY);
      const d = byDay.get(dayKey(date));
      return { date, pct: d ? Math.round((d.ok / d.n) * 100) : null, n: d?.n ?? 0 };
    });

    const totals = gradeTotals();
    const grades = [1, 2, 3, 4, 5, 6].map((g) => ({
      g,
      total: totals[g] ?? 0,
      learned: learnedKanji.filter((k) => getKanji(k.char)?.grade === g).length,
    }));
    const byType = (['word', 'kanji', 'grammar', 'sentence', 'expression'] as EntryType[]).map((t) => {
      const all = entries.filter((e) => e.type === t);
      return { t, total: all.length, learned: all.filter((e) => e.status !== 'new').length };
    });
    return { learnedWords: learnedWords.length, wordsThisMonth, learnedKanji: learnedKanji.length, kanjiThisMonth, accuracy, streak, best, chart, grades, byType };
  }, [entries, cards, log, ready]);

  const tiles: [string, string, string][] = [
    [String(stats.learnedWords), 'palabras aprendidas', `+${stats.wordsThisMonth} este mes`],
    [String(stats.learnedKanji), 'kanji aprendidos', `+${stats.kanjiThisMonth} este mes`],
    [stats.accuracy === null ? '—' : `${stats.accuracy}%`, 'acierto en repaso', 'últimos 30 días'],
    [String(stats.streak), stats.streak === 1 ? 'día seguido' : 'días seguidos', `tu mejor racha: ${stats.best}`],
  ];

  const bar = (label: string, learned: number, total: number) => (
    <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <T style={{ width: 92, fontSize: 12, color: colors.text2 }}>{label}</T>
      <View accessibilityLabel={`${label}: ${learned} de ${total}`} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.progressTrack, overflow: 'hidden' }}>
        <View style={{ width: `${total ? Math.min(100, (learned / total) * 100) : 0}%`, height: 8, backgroundColor: colors.indigo }} />
      </View>
      <T style={{ width: 72, fontSize: 12, color: colors.text2, textAlign: 'right' }}>
        {learned} / {total}
      </T>
    </View>
  );

  const active = stats.chart.filter((d) => d.pct !== null);
  const body = (
    <ScrollView contentContainerStyle={{ paddingVertical: wide ? 28 : 8, paddingHorizontal: wide ? 40 : 16, paddingBottom: 40, gap: 24 }}>
      {wide && (
        <View>
          <T weight={200} accessibilityRole="header" style={{ fontSize: 28 }}>
            Progreso
          </T>
          <T style={{ fontSize: 13, color: colors.text2 }}>Sin rachas que presionen: solo para ver por dónde vas</T>
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {tiles.map(([v, l, s]) => (
          <View key={l} style={{ flexGrow: 1, flexBasis: wide ? 200 : 150, padding: 18, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, gap: 2 }}>
            <T weight={200} style={{ fontSize: 36 }}>
              {v}
            </T>
            <T style={{ fontSize: 13 }}>{l}</T>
            <T style={{ fontSize: 12, color: colors.text3 }}>{s}</T>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 24, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 1 : undefined, alignSelf: 'stretch', padding: 20, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, gap: 12 }}>
          <T weight={400} accessibilityRole="header" style={{ fontSize: 15 }}>
            Kanji por curso escolar japonés
          </T>
          {stats.grades.map((g) => bar(`${g.g}.º primaria`, g.learned, g.total))}
          <T style={{ fontSize: 12, color: colors.text3 }}>Los 1.026 kanji de primaria (kyōiku kanji). El JLPT no publica listas oficiales, así que no se muestran niveles N.</T>
          <T weight={400} accessibilityRole="header" style={{ fontSize: 15, marginTop: 8 }}>
            Tus entradas
          </T>
          {stats.byType.filter((x) => x.total).map((x) => bar(TYPE_LABEL[x.t], x.learned, x.total))}
        </View>
        <View style={{ flex: wide ? 1 : undefined, alignSelf: 'stretch', padding: 20, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T weight={400} accessibilityRole="header" style={{ fontSize: 15 }}>
              Acierto diario
            </T>
            <T style={{ fontSize: 12, color: colors.text3 }}>
              30 días{stats.chart[29].pct !== null ? ` · hoy ${stats.chart[29].pct}%` : ''}
            </T>
          </View>
          {active.length === 0 ? (
            <T style={{ fontSize: 13, color: colors.text3, paddingVertical: 24 }}>Aún no hay repasos en los últimos 30 días.</T>
          ) : asTable ? (
            <View>
              {active.map((d) => (
                <View key={+d.date} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderColor: colors.lineSoft }}>
                  <T style={{ fontSize: 13 }}>{shortDate(d.date.toISOString())}</T>
                  <T style={{ fontSize: 13, color: colors.text2 }}>
                    {d.pct}% · {d.n} tarjetas
                  </T>
                </View>
              ))}
            </View>
          ) : (
            <>
              <View style={{ flexDirection: 'row', gap: 8, height: 160 }}>
                <View style={{ justifyContent: 'space-between', paddingBottom: 2 }}>
                  {['100%', '50%', '0%'].map((l) => (
                    <T key={l} style={{ fontSize: 10, color: colors.text3 }}>
                      {l}
                    </T>
                  ))}
                </View>
                <View
                  accessibilityRole="image"
                  accessibilityLabel={`Acierto diario de los últimos 30 días, entre ${Math.min(...active.map((d) => d.pct!))}% y ${Math.max(...active.map((d) => d.pct!))}%`}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 3, borderBottomWidth: 1, borderColor: colors.line }}
                >
                  {stats.chart.map((d, i) => (
                    <View key={i} style={{ flex: 1, height: d.pct === null ? 2 : `${Math.max(2, d.pct)}%`, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: d.pct === null ? colors.lineSoft : i === 29 ? colors.ink : colors.indigoBorder }} />
                  ))}
                </View>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 36 }}>
                {[0, 15, 29].map((i) => (
                  <T key={i} style={{ fontSize: 11, color: colors.text3 }}>
                    {shortDate(stats.chart[i].date.toISOString())}
                  </T>
                ))}
              </View>
            </>
          )}
          {active.length > 0 && (
            <Pressable accessibilityRole="button" onPress={() => setAsTable((v) => !v)}>
              <T style={{ fontSize: 13, color: colors.text2, textDecorationLine: 'underline' }}>{asTable ? 'Ver como gráfico' : 'Ver como tabla'}</T>
            </Pressable>
          )}
        </View>
      </View>
    </ScrollView>
  );

  if (wide) return <WebShell>{body}</WebShell>;
  return (
    <Screen>
      <Header title="Progreso" onBack={() => (router.canGoBack() ? router.back() : router.replace('/lecciones'))} />
      {body}
    </Screen>
  );
}
