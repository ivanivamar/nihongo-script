import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import { Icon } from './Icon';
import { Serif, T } from './ui';
import { getStrokes, samplePath, type KvgStroke } from '@/lib/strokes';
import { colors } from '@/theme';

/** Loads a character's KanjiVG strokes (null while loading or when there are none). */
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
  color = colors.ink,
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
    <Svg width={size} height={size} viewBox="0 0 109 109">
      {strokes.map(([d], i) => (
        <Path
          key={i}
          d={d}
          stroke={highlight?.includes(i) ? colors.vermilion : faint ? colors.indigoBorder : color}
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
            <SvgText key={`n${i}`} x={x - 4} y={y - 2} fontSize={6} fill={highlight?.includes(i) ? colors.vermilion : colors.text3}>
              {i + 1}
            </SvgText>
          );
        })}
    </Svg>
  );
}

/**
 * Animated stroke order: each stroke draws in vermilion, then turns ink.
 * Play/pause, a progress bar and "trazo k / n", as in the Kanji detail design.
 */
export function StrokeOrder({ ch, size = 220 }: { ch: string; size?: number }) {
  const strokes = useStrokes(ch);
  const [step, setStep] = useState(0); // strokes fully drawn
  const [p, setP] = useState(1); // progress of the stroke being drawn
  const [playing, setPlaying] = useState(false);
  const raf = useRef<number | null>(null);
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
    let last = Date.now();
    let pause = 0;
    const loop = () => {
      const now = Date.now();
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
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [playing, strokes]);

  const play = () => {
    if (!strokes) return;
    if (playing) return setPlaying(false);
    if (state.current.step >= strokes.length) state.current = { step: 0, p: 0 };
    setPlaying(true);
  };

  if (strokes === null) return <Serif style={{ fontSize: size * 0.8, lineHeight: size }}>{ch}</Serif>;
  const n = strokes?.length ?? 0;
  const shown = Math.min(n, step + (p > 0 && step < n ? 1 : 0));

  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      <View style={{ width: size, height: size }} accessible accessibilityLabel={`Orden de trazos de ${ch}, ${n} trazos`}>
        <Svg width={size} height={size} viewBox="0 0 109 109" style={{ position: 'absolute' }}>
          <Line x1="54.5" y1="2" x2="54.5" y2="107" stroke={colors.lineSoft} strokeDasharray="3 3" strokeWidth={0.6} />
          <Line x1="2" y1="54.5" x2="107" y2="54.5" stroke={colors.lineSoft} strokeDasharray="3 3" strokeWidth={0.6} />
          {strokes?.map(([d, len], i) => {
            const done = i < step;
            const current = i === step && step < n;
            return (
              <Path
                key={i}
                d={d}
                stroke={done ? colors.ink : current ? colors.vermilion : colors.line}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray={current ? [len + 2, len + 2] : undefined}
                strokeDashoffset={current ? (len + 2) * (1 - p) : undefined}
              />
            );
          })}
        </Svg>
      </View>
      <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pausar orden de trazos' : 'Reproducir orden de trazos'}
          onPress={play}
          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name={playing ? 'pause' : 'play'} size={14} color={colors.paper} strokeWidth={1.6} />
        </Pressable>
        <View style={{ flex: 1, height: 2, backgroundColor: colors.lineSoft, borderRadius: 1 }}>
          <View style={{ width: `${n ? ((step + (step < n ? p : 0)) / n) * 100 : 0}%`, height: 2, backgroundColor: colors.vermilion, borderRadius: 1 }} />
        </View>
        <T style={{ fontSize: 11, color: colors.text3 }}>
          trazo {shown} / {n}
        </T>
      </View>
    </View>
  );
}
