import { useMemo, useState, type CSSProperties } from 'react';

import { parseFurigana } from '@/lib/furigana';

type Props = {
  text: string;
  size?: number;
  weight?: 200 | 300 | 400;
  color?: string;
  serif?: boolean;
  /** show: always; hide: never; tap: a dashed line where the reading goes, click a word to reveal. */
  ruby?: 'show' | 'hide' | 'tap';
  rubyColor?: string;
  className?: string;
  style?: CSSProperties;
};

/** Furigana text from {漢字|かな} markup, as real <ruby> so the browser lays it out. */
export function Furigana({ text, size = 18, weight = 300, color, serif, ruby = 'show', rubyColor, className, style }: Props) {
  const segs = useMemo(() => parseFurigana(text), [text]);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const css: CSSProperties = { fontSize: size, fontWeight: weight, color, fontFamily: serif ? 'var(--serif)' : undefined, ...style };
  return (
    <span className={['furigana', ruby === 'tap' && 'tap', className].filter(Boolean).join(' ')} style={css} lang="ja">
      {segs.map((s, i) => {
        if (!s.ruby || ruby === 'hide') return <span key={i}>{s.base}</span>;
        const show = ruby === 'show' || revealed[i];
        return (
          <ruby
            key={i}
            className={show ? undefined : 'hid'}
            onClick={ruby === 'tap' ? () => setRevealed((r) => ({ ...r, [i]: !r[i] })) : undefined}
            title={ruby === 'tap' && !show ? 'Mostrar lectura' : undefined}
          >
            {s.base}
            <rt style={{ color: rubyColor }}>{s.ruby}</rt>
          </ruby>
        );
      })}
    </span>
  );
}
