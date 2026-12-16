import { useRef, useState, type CSSProperties, type ReactNode } from 'react';

import type { Stroke } from '@/data/types';

export const strokePath = (s: Stroke) =>
  s.length === 0 ? '' : s.length === 1 ? `M${s[0].x} ${s[0].y}l0.1 0` : 'M' + s.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L');

function bounds(strokes: Stroke[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of strokes)
    for (const p of s) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  if (!isFinite(minX)) return { x: 0, y: 0, w: 1, h: 1 };
  return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
}

/** Ink thumbnail: the user's original strokes at small size, fitted to the box. */
export function InkThumb({ strokes, width, height, color = 'var(--ink)', strokeWidth = 3 }: { strokes: Stroke[]; width: number; height: number; color?: string; strokeWidth?: number }) {
  const b = bounds(strokes);
  const pad = Math.max(b.w, b.h) * 0.12;
  return (
    <svg role="img" aria-label="Tu trazo original" width={width} height={height} viewBox={`${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}`}>
      {strokes.map((s, i) => (
        <path key={i} d={strokePath(s)} stroke={color} strokeWidth={strokeWidth * (Math.max(b.w, b.h) / Math.min(width, height))} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </svg>
  );
}

/**
 * Drawing surface for finger, pen or mouse (pointer events). Records strokes as points with
 * timing: stroke order and direction matter for kanji recognition.
 */
export function DrawPad({
  strokes,
  onChange,
  onStrokeEnd,
  className,
  style,
  color = 'var(--ink-soft)',
  width = 6,
  erase,
  guide,
}: {
  strokes: Stroke[];
  onChange: (s: Stroke[]) => void;
  onStrokeEnd?: (s: Stroke[]) => void;
  className?: string;
  style?: CSSProperties;
  color?: string;
  width?: number;
  erase?: boolean;
  guide?: ReactNode;
}) {
  const [live, setLive] = useState<Stroke | null>(null);
  const liveRef = useRef<Stroke | null>(null);
  const t0 = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  const pt = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: Date.now() - t0.current };
  };

  function finish() {
    const s = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (!s) return;
    // The eraser removes any stroke the gesture passes near.
    const next = erase ? strokes.filter((st) => !st.some((p) => s.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 14))) : [...strokes, s];
    onChange(next);
    onStrokeEnd?.(next);
  }

  return (
    <div
      ref={box}
      className={['drawpad', className].filter(Boolean).join(' ')}
      style={style}
      aria-label="Zona para escribir a mano"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        t0.current = Date.now();
        liveRef.current = [pt(e)];
        setLive(liveRef.current);
      }}
      onPointerMove={(e) => {
        if (!liveRef.current) return;
        // Coalesced events give the full pen path on fast strokes.
        const evs = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
        const r = box.current!.getBoundingClientRect();
        liveRef.current = [...liveRef.current, ...evs.map((ev) => ({ x: ev.clientX - r.left, y: ev.clientY - r.top, t: Date.now() - t0.current }))];
        setLive(liveRef.current);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {guide}
      <svg className="drawpad-ink" width="100%" height="100%">
        {strokes.map((s, i) => (
          <path key={i} d={strokePath(s)} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
        {live && <path d={strokePath(live)} stroke={erase ? 'var(--vermilion)' : color} strokeOpacity={erase ? 0.4 : 1} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      </svg>
    </div>
  );
}
