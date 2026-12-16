import { useRef, useState } from 'react';
import { GestureResponderEvent, PanResponder, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Stroke } from '@/data/types';
import { colors } from '@/theme';

export const strokePath = (s: Stroke) =>
  s.length === 0 ? '' : s.length === 1 ? `M${s[0].x} ${s[0].y}l0.1 0` : 'M' + s.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L');

function bounds(strokes: Stroke[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of strokes) for (const p of s) {
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
  }
  if (!isFinite(minX)) return { x: 0, y: 0, w: 1, h: 1 };
  return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
}

/** Ink thumbnail: the user's original strokes at small size, fitted to the box. */
export function InkThumb({ strokes, width, height, color = colors.ink, strokeWidth = 3 }: { strokes: Stroke[]; width: number; height: number; color?: string; strokeWidth?: number }) {
  const b = bounds(strokes);
  const pad = Math.max(b.w, b.h) * 0.12;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Tu trazo original" style={{ width, height }}>
    <Svg width={width} height={height} viewBox={`${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}`}>
      {strokes.map((s, i) => (
        <Path key={i} d={strokePath(s)} stroke={color} strokeWidth={strokeWidth * (Math.max(b.w, b.h) / Math.min(width, height))} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
    </View>
  );
}

/**
 * Drawing surface for finger, mouse or pen. Records strokes as points with timing
 * (stroke order and direction matter for kanji recognition).
 */
export function DrawPad({
  strokes,
  onChange,
  onStrokeEnd,
  style,
  color = colors.inkSoft,
  width = 6,
  erase,
  guide,
}: {
  strokes: Stroke[];
  onChange: (s: Stroke[]) => void;
  onStrokeEnd?: (s: Stroke[]) => void;
  style?: StyleProp<ViewStyle>;
  color?: string;
  width?: number;
  erase?: boolean;
  guide?: React.ReactNode;
}) {
  const [live, setLive] = useState<Stroke | null>(null);
  const liveRef = useRef<Stroke | null>(null);
  const t0 = useRef(0);
  const latest = useRef(strokes);
  latest.current = strokes;

  const pt = (e: GestureResponderEvent) => ({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, t: Date.now() - t0.current });

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        t0.current = Date.now();
        liveRef.current = [pt(e)];
        setLive(liveRef.current);
      },
      onPanResponderMove: (e) => {
        if (!liveRef.current) return;
        liveRef.current = [...liveRef.current, pt(e)];
        setLive(liveRef.current);
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    }),
  ).current;

  const eraseRef = useRef(erase);
  eraseRef.current = erase;

  function finish() {
    const s = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (!s) return;
    let next: Stroke[];
    if (eraseRef.current) {
      // Eraser removes any stroke the gesture passes near.
      next = latest.current.filter((st) => !st.some((p) => s.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 14)));
    } else {
      next = [...latest.current, s];
    }
    onChange(next);
    onStrokeEnd?.(next);
  }

  return (
    <View style={style} {...responder.panHandlers} accessibilityLabel="Zona para escribir a mano">
      {guide}
      <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" pointerEvents="none">
        {strokes.map((s, i) => (
          <Path key={i} d={strokePath(s)} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
        {live && <Path d={strokePath(live)} stroke={erase ? colors.vermilion : color} strokeOpacity={erase ? 0.4 : 1} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      </Svg>
    </View>
  );
}
