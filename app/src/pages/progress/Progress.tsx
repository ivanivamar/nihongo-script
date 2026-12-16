import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { PageHeader, TYPE_LABEL } from '@/components/ui';
import { getKanji, gradeTotals, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { EntryType } from '@/data/types';
import { shortDate } from '@/lib/format';
import { kanjiMastery } from '@/lib/mastery';
import { useIsPhone } from '@/lib/viewport';
import { goBack } from '@/router';
import './progress.css';

const DAY = 864e5;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Progress: quiet stats, no pressure. Words and kanji learned, review accuracy, streak. */
export function Progress() {
  const ready = useDictionary();
  const phone = useIsPhone();
  const { entries, cards, log } = useStore(useShallow((s) => ({ entries: s.entries, cards: s.cards, log: s.reviewLog })));
  const [asTable, setAsTable] = useState(false);

  const stats = useMemo(() => {
    void ready; // recompute once the kanji data (grades) has loaded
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
    let best = 0;
    let run = 0;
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
    const grades = [1, 2, 3, 4, 5, 6].map((g) => ({ g, total: totals[g] ?? 0, learned: learnedKanji.filter((k) => getKanji(k.char)?.grade === g).length }));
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
    <div key={label} className="pbar">
      <span className="l">{label}</span>
      <div className="track" role="img" aria-label={`${label}: ${learned} de ${total}`}>
        <div style={{ width: `${total ? Math.min(100, (learned / total) * 100) : 0}%` }} />
      </div>
      <span className="n">
        {learned} / {total}
      </span>
    </div>
  );

  const active = stats.chart.filter((d): d is { date: Date; pct: number; n: number } => d.pct !== null);

  return (
    <div className="pg">
      {phone && <PageHeader title="Progreso" onBack={() => goBack('/lecciones')} />}
      <div className="pg-body" style={{ gap: 24 }}>
        {!phone && (
          <div>
            <h1 className="title">Progreso</h1>
            <p className="muted" style={{ fontSize: 13 }}>
              Sin rachas que presionen: solo para ver por dónde vas
            </p>
          </div>
        )}
        <div className="stat-tiles">
          {tiles.map(([v, l, s]) => (
            <div key={l} className="stat-tile">
              <span className="v">{v}</span>
              <span style={{ fontSize: 13 }}>{l}</span>
              <span className="faint" style={{ fontSize: 12 }}>
                {s}
              </span>
            </div>
          ))}
        </div>
        <div className="progress-cols">
          <section className="ppanel">
            <h2>Kanji por curso escolar japonés</h2>
            {stats.grades.map((g) => bar(`${g.g}.º primaria`, g.learned, g.total))}
            <p className="faint" style={{ fontSize: 12 }}>
              Los 1.026 kanji de primaria (kyōiku kanji). El JLPT no publica listas oficiales, así que no se muestran niveles N.
            </p>
            <h2 style={{ marginTop: 8 }}>Tus entradas</h2>
            {stats.byType.filter((x) => x.total).map((x) => bar(TYPE_LABEL[x.t], x.learned, x.total))}
          </section>
          <section className="ppanel">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2>Acierto diario</h2>
              <span className="faint" style={{ fontSize: 12 }}>
                30 días{stats.chart[29].pct !== null ? ` · hoy ${stats.chart[29].pct}%` : ''}
              </span>
            </div>
            {active.length === 0 ? (
              <p className="faint" style={{ fontSize: 13, padding: '24px 0' }}>
                Aún no hay repasos en los últimos 30 días.
              </p>
            ) : asTable ? (
              <table className="day-table">
                <tbody>
                  {active.map((d) => (
                    <tr key={+d.date}>
                      <td>{shortDate(d.date.toISOString())}</td>
                      <td className="muted">
                        {d.pct}% · {d.n} tarjetas
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <>
                <div className="chart">
                  <div className="axis">
                    {['100%', '50%', '0%'].map((l) => (
                      <span key={l}>{l}</span>
                    ))}
                  </div>
                  <div
                    className="bars"
                    role="img"
                    aria-label={`Acierto diario de los últimos 30 días, entre ${Math.min(...active.map((d) => d.pct))}% y ${Math.max(...active.map((d) => d.pct))}%`}
                  >
                    {stats.chart.map((d, i) => (
                      <div
                        key={i}
                        title={d.pct === null ? `${shortDate(d.date.toISOString())}: sin repaso` : `${shortDate(d.date.toISOString())}: ${d.pct}% · ${d.n} tarjetas`}
                        className={d.pct === null ? 'none' : i === 29 ? 'today' : undefined}
                        style={{ height: d.pct === null ? 2 : `${Math.max(2, d.pct)}%` }}
                      />
                    ))}
                  </div>
                </div>
                <div className="chart-dates">
                  {[0, 15, 29].map((i) => (
                    <span key={i}>{shortDate(stats.chart[i].date.toISOString())}</span>
                  ))}
                </div>
              </>
            )}
            {active.length > 0 && (
              <button type="button" className="link-btn" onClick={() => setAsTable((v) => !v)}>
                {asTable ? 'Ver como gráfico' : 'Ver como tabla'}
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
