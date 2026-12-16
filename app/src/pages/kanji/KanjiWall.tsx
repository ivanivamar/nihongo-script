import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Icon } from '@/components/Icon';
import { Chip, EmptyState, PageHeader } from '@/components/ui';
import { getKanji, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { kanjiMastery, MASTERY_LABEL, MASTERY_STYLE, RADICAL_ES, type KanjiMastery, type Mastery } from '@/lib/mastery';
import { useIsPhone } from '@/lib/viewport';
import { goBack, href } from '@/router';
import './kanji.css';

type Group = 'radical' | 'grade' | 'none';
const GRADE_LABEL = (g?: number) => (!g ? 'Fuera del jōyō' : g <= 6 ? `${g}.º de primaria` : g === 8 ? 'Secundaria (jōyō)' : 'Jinmeiyō (nombres)');
const LEVELS: Mastery[] = ['new', 'learning', 'good', 'mastered'];

/** Kanji map (phone) and kanji wall (desktop): every kanji met, coloured by mastery. */
export function KanjiWall() {
  const ready = useDictionary();
  const phone = useIsPhone();
  const { entries, cards } = useStore(useShallow((s) => ({ entries: s.entries, cards: s.cards })));
  const all = useMemo(() => kanjiMastery(entries, cards).sort((a, b) => a.firstSeen.localeCompare(b.firstSeen)), [entries, cards]);
  const [group, setGroup] = useState<Group>(phone ? 'radical' : 'none');
  const [level, setLevel] = useState<Mastery | null>(null);
  const [hover, setHover] = useState<KanjiMastery | null>(null);

  const list = level ? all.filter((k) => k.level === level) : all;
  const groups = useMemo(() => {
    if (group === 'none') return [{ key: '', label: '', items: list }];
    const map = new Map<string, KanjiMastery[]>();
    for (const k of list) {
      const info = getKanji(k.char);
      const key = group === 'radical' ? info?.radical || '？' : GRADE_LABEL(info?.grade);
      map.set(key, [...(map.get(key) ?? []), k]);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .map(([key, items]) => ({ key, label: group === 'radical' ? `${key}${RADICAL_ES[key] ? ` · ${RADICAL_ES[key].toUpperCase()}` : ''}` : key.toUpperCase(), items }));
    // `ready` re-groups once the kanji data has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, group, ready]);

  const legend = (
    <div className="row wrap" style={{ gap: 14 }}>
      {LEVELS.map((m) => (
        <button key={m} type="button" className="legend" aria-pressed={level === m} onClick={() => setLevel(level === m ? null : m)} style={{ opacity: level && level !== m ? 0.45 : 1 }}>
          <span className="sw" style={{ background: MASTERY_STYLE[m].bg, borderColor: MASTERY_STYLE[m].border }} />
          {MASTERY_LABEL[m]} <span className="faint">{all.filter((k) => k.level === m).length}</span>
        </button>
      ))}
    </div>
  );

  const grid = (
    <div className="col" style={{ gap: 22 }}>
      {groups.map((g) => (
        <section key={g.key} className="col" style={{ gap: 10 }}>
          {g.label ? (
            <div className="row eyebrow" style={{ justifyContent: 'space-between' }}>
              <span>{g.label}</span>
              <span>{g.items.length}</span>
            </div>
          ) : null}
          <div className="kanji-grid">
            {g.items.map((k) => {
              const st = MASTERY_STYLE[k.level];
              return (
                <a
                  key={k.char}
                  href={href(`/kanji/${k.char}`)}
                  className="kanji-tile"
                  lang="ja"
                  aria-label={`${k.char}, ${MASTERY_LABEL[k.level]}`}
                  onMouseEnter={() => setHover(k)}
                  onFocus={() => setHover(k)}
                  style={{ background: st.bg, borderColor: hover?.char === k.char ? 'var(--vermilion)' : st.border, color: st.fg }}
                >
                  {k.char}
                </a>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  const empty = <EmptyState glyph="漢" title="Aún no hay kanji" body="Los kanji de las palabras que guardes aparecerán aquí, coloreados según lo bien que los sabes." />;
  const info = hover ? getKanji(hover.char) : undefined;

  return (
    <div className="pg">
      {phone && <PageHeader title="Mapa de kanji" onBack={() => goBack('/lecciones')} />}
      <div className="pg-body">
        <div className="pg-title-row">
          <div>
            {!phone && <h1 className="title">Kanji</h1>}
            <p className="muted" style={{ fontSize: 13 }}>
              {all.length} kanji en tus lecciones
            </p>
          </div>
          <div className="row wrap" role="radiogroup" aria-label="Agrupar" style={{ gap: 6 }}>
            {!phone && <Chip label="Sin agrupar" selected={group === 'none'} onClick={() => setGroup('none')} />}
            <Chip label="Por radical" selected={group === 'radical'} onClick={() => setGroup('radical')} />
            <Chip label="Por curso escolar" selected={group === 'grade'} onClick={() => setGroup('grade')} />
          </div>
        </div>
        {legend}
        {!all.length ? (
          empty
        ) : phone ? (
          grid
        ) : (
          <div className="kanji-wall">
            <div className="grow">{grid}</div>
            <aside className="kanji-peek">
              {hover ? (
                <div className="peek-card">
                  <div className="row" style={{ gap: 12 }}>
                    <span className="serif" lang="ja" style={{ fontSize: 40, lineHeight: 1.2 }}>
                      {hover.char}
                    </span>
                    <span style={{ fontSize: 15 }}>{info?.meaning ?? '—'}</span>
                  </div>
                  {info && (
                    <p className="sub" lang="ja">
                      {[info.on.join('・'), info.kun.join('・')].filter(Boolean).join(' / ')} · {info.strokes} trazos · {info.radical}
                    </p>
                  )}
                  <p className="sub">
                    {MASTERY_LABEL[hover.level][0].toUpperCase() + MASTERY_LABEL[hover.level].slice(1)} · {Math.round(hover.pct * 100)}% · {hover.words} {hover.words === 1 ? 'palabra tuya' : 'palabras tuyas'}
                  </p>
                  <p className="go">
                    Clic para ver y practicar <Icon name="arrow" size={12} />
                  </p>
                </div>
              ) : (
                <p className="faint" style={{ fontSize: 13 }}>
                  Pasa el ratón por un kanji para ver sus lecturas y lo bien que lo sabes.
                </p>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
