// Minimal SVG path sampler for KanjiVG strokes (M/L/H/V/C/S/Q/T/Z, absolute and relative).
// Also mirrored at runtime in src/lib/strokes.ts for animation lengths.

const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

export function samplePath(d, stepsPerCurve = 12) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const pts = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0, lastCmd = '';
  const num = () => parseFloat(tokens[i++]);
  const push = (px, py) => pts.push([px, py]);
  const cubic = (x1, y1, x2, y2, ex, ey) => {
    for (let s = 1; s <= stepsPerCurve; s++) {
      const t = s / stepsPerCurve, u = 1 - t;
      push(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey);
    }
    lcx = x2; lcy = y2; x = ex; y = ey;
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M': x = ox + num(); y = oy + num(); sx = x; sy = y; push(x, y); cmd = rel ? 'l' : 'L'; break;
      case 'L': x = ox + num(); y = oy + num(); push(x, y); break;
      case 'H': x = ox + num(); push(x, y); break;
      case 'V': y = oy + num(); push(x, y); break;
      case 'C': { const a = ox + num(), b = oy + num(), c = ox + num(), e = oy + num(), f = ox + num(), g = oy + num(); cubic(a, b, c, e, f, g); break; }
      case 'S': {
        const refl = /[CcSs]/.test(lastCmd);
        const a = refl ? 2 * x - lcx : x, b = refl ? 2 * y - lcy : y;
        const c = ox + num(), e = oy + num(), f = ox + num(), g = oy + num();
        cubic(a, b, c, e, f, g);
        break;
      }
      case 'Q': { const a = ox + num(), b = oy + num(), f = ox + num(), g = oy + num(); cubic(x + (2 / 3) * (a - x), y + (2 / 3) * (b - y), f + (2 / 3) * (a - f), g + (2 / 3) * (b - g), f, g); break; }
      case 'Z': x = sx; y = sy; push(x, y); break;
      default: i++; // unknown token: skip
    }
    lastCmd = cmd;
  }
  return pts;
}

export function polyLength(pts) {
  let L = 0;
  for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  return L;
}

/** Resample a polyline to n points evenly spaced along its length. */
export function resample(pts, n) {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => pts[0]);
  const L = polyLength(pts);
  if (L === 0) return Array.from({ length: n }, () => pts[0]);
  const out = [pts[0]];
  const step = L / (n - 1);
  let acc = 0, k = 1, prev = pts[0];
  while (out.length < n - 1 && k < pts.length) {
    const cur = pts[k];
    const seg = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    if (acc + seg >= step && seg > 0) {
      const t = (step - acc) / seg;
      const np = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
      out.push(np);
      prev = np;
      acc = 0;
    } else {
      acc += seg;
      prev = cur;
      k++;
    }
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}

export { NUM };
