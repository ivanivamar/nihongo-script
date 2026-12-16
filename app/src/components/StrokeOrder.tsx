import { useEffect, useRef, useState } from 'react';

import { Icon } from './Icon';
import { getStrokes, samplePath, type KvgStroke } from '@/lib/strokes';

/** Loads a character's KanjiVG strokes (null when there are none, undefined while loading). */
export function useStrokes(ch: string) {
  const [strokes, setStrokes] = useState<KvgStroke[] | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    setStrokes(undefined);
    getStrokes(ch).then((s) => alive && setStrokes(s));
    return () => {
      alive = false;
    };
  }, [ch]);
  return strokes;
}

/** Static KanjiVG drawing: faint model, optional highlighted strokes and stroke numbers. */
export function KanjiStrokes({
  strokes,
  size,
  color = 'var(--ink)',
  faint,
  highlight,
  numbers,
}: {
  strokes: KvgStroke[];
  size: number;
  color?: string;
  faint?: boolean;
  highlight?: number[];
  numbers?: boolean | number[];
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 109 109" aria-hidden="true">
      {strokes.map(([d], i) => (
        <path
          key={i}
          d={d}
          stroke={highlight?.includes(i) ? 'var(--vermilion)' : faint ? 'var(--indigo-border)' : color}
          strokeWidth={highlight?.includes(i) ? 4 : 3}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
      {numbers &&
        strokes.map(([d], i) => {
          if (Array.isArray(numbers) && !numbers.includes(i)) return null;
          const [x, y] = samplePath(d, 2)[0];
          return (
            <text key={`n${i}`} x={x - 4} y={y - 2} fontSize={6} fill={highlight?.includes(i) ? 'var(--vermilion)' : 'var(--text-3)'}>
              {i + 1}
            </text>
          );
        })}
    </svg>
  );
}

/**
 * Animated stroke order: each stroke draws in vermilion, then turns ink.
 * Play/pause, a progress bar and "trazo k / n", as in the Kanji detail design.
 */
export function StrokeOrder({ ch, size = 220 }: { ch: string; size?: number }) {
  const strokes = useStrokes(ch);
  const [step, setStep] = useState(0);
  const [p, setP] = useState(1);
  const [playing, setPlaying] = useState(false);
  const state = useRef({ step: 0, p: 1 });

  useEffect(() => {
    if (strokes) {
      // Start by showing the whole character.
      state.current = { step: strokes.length, p: 1 };
      setStep(strokes.length);
      setP(1);
    }
  }, [strokes]);

  useEffect(() => {
    if (!playing || !strokes) return;
    let raf = 0;
    let last = performance.now();
    let pause = 0;
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      const s = state.current;
      if (pause > 0) pause -= dt;
      else if (s.step < strokes.length) {
        const len = Math.max(20, strokes[s.step][1]);
        s.p += dt / (len * 9); // ~110 units per second
        if (s.p >= 1) {
          s.step += 1;
          s.p = 0;
          pause = 180;
        }
      } else {
        setPlaying(false);
        return;
      }
      setStep(s.step);
      setP(Math.min(1, s.p));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, strokes]);

  const play = () => {
    if (!strokes) return;
    if (playing) return setPlaying(false);
    if (state.current.step >= strokes.length) state.current = { step: 0, p: 0 };
    setPlaying(true);
  };

  if (strokes === null)
    return (
      <span className="serif" style={{ fontSize: size * 0.8, lineHeight: `${size}px` }}>
        {ch}
      </span>
    );
  const n = strokes?.length ?? 0;
  const shown = Math.min(n, step + (p > 0 && step < n ? 1 : 0));

  return (
    <div className="stroke-order">
      <svg width={size} height={size} viewBox="0 0 109 109" role="img" aria-label={`Orden de trazos de ${ch}, ${n} trazos`}>
        <line x1="54.5" y1="2" x2="54.5" y2="107" stroke="var(--line-soft)" strokeDasharray="3 3" strokeWidth={0.6} />
        <line x1="2" y1="54.5" x2="107" y2="54.5" stroke="var(--line-soft)" strokeDasharray="3 3" strokeWidth={0.6} />
        {strokes?.map(([d, len], i) => {
          const done = i < step;
          const current = i === step && step < n;
          return (
            <path
              key={i}
              d={d}
              stroke={done ? 'var(--ink)' : current ? 'var(--vermilion)' : 'var(--line)'}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={current ? `${len + 2} ${len + 2}` : undefined}
              strokeDashoffset={current ? (len + 2) * (1 - p) : undefined}
            />
          );
        })}
      </svg>
      <div className="stroke-order-bar">
        <button type="button" className="play" aria-label={playing ? 'Pausar orden de trazos' : 'Reproducir orden de trazos'} onClick={play}>
          <Icon name={playing ? 'pause' : 'play'} size={14} strokeWidth={1.6} />
        </button>
        <span className="track">
          <span style={{ width: `${n ? ((step + (step < n ? p : 0)) / n) * 100 : 0}%` }} />
        </span>
        <span className="faint" style={{ fontSize: 11 }}>
          trazo {shown} / {n}
        </span>
      </div>
    </div>
  );
}
