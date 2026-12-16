#!/usr/bin/env node
// Builds the kanji packs in public/data from KANJIDIC2 (kanjidic2-json, with Spanish meanings)
// and KanjiVG (stroke paths).
//
//   node scripts/data/build-kanji.mjs [--kanjivg <dir with kanji/*.svg>]
//
// Without --kanjivg it shallow-clones https://github.com/KanjiVG/kanjivg into .cache/kanjivg.
//
// Outputs:
//   public/data/kanji.json        meta per kanji (meanings es/en, readings, strokes, radical, parts, JLPT, look-alikes)
//   public/data/strokes-<n>.json  stroke paths per character, 16 shards, loaded on demand
//   public/data/kvg-features.json resampled strokes for the handwriting recognizer
//
// Licences: KANJIDIC2 © EDRDG, CC BY-SA 4.0. KanjiVG © Ulrich Apel, CC BY-SA 3.0.

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resample, samplePath, polyLength } from './svgpath.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'public/data');
fs.mkdirSync(out, { recursive: true });

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

let kvgDir = arg('--kanjivg');
if (!kvgDir) {
  kvgDir = path.join(root, '.cache/kanjivg');
  if (!fs.existsSync(path.join(kvgDir, 'kanji'))) {
    console.log('Cloning KanjiVG…');
    execSync(`git clone --depth 1 https://github.com/KanjiVG/kanjivg "${kvgDir}"`, { stdio: 'inherit' });
  }
}

const KANJIS = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/kanjidic2-json/KANJIS.json'), 'utf8'));
const radicalChar = (n) => String.fromCodePoint(0x2f00 + n - 1).normalize('NFKC');

// Which characters: jōyō + jinmeiyō (KANJIDIC2 grade), anything with a JLPT level, plus kana.
const wanted = new Map();
for (const k of KANJIS) if (k.grade || k.jlpt) wanted.set(k.literal, k);
const kana = [];
for (let c = 0x3041; c <= 0x3096; c++) kana.push(String.fromCodePoint(c));
for (let c = 0x30a1; c <= 0x30fa; c++) kana.push(String.fromCodePoint(c));
kana.push('ー', '〜');

function readKvg(ch) {
  const hex = ch.codePointAt(0).toString(16).padStart(5, '0');
  const file = path.join(kvgDir, 'kanji', `${hex}.svg`);
  if (!fs.existsSync(file)) return null;
  const svg = fs.readFileSync(file, 'utf8');
  const strokes = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
  // Top-level component groups (direct children of the character group).
  const parts = [];
  const top = svg.match(new RegExp(`<g id="kvg:${hex}" kvg:element="[^"]+"[^>]*>([\\s\\S]*)</g>\\s*</g>`));
  if (top) {
    let depth = 0;
    for (const m of top[1].matchAll(/<(\/?)g\b([^>]*)>/g)) {
      if (m[1]) depth--;
      else {
        if (depth === 0) {
          const el = m[2].match(/kvg:element="([^"]+)"/);
          if (el && !parts.includes(el[1])) parts.push(el[1]);
        }
        if (!m[2].endsWith('/')) depth++;
      }
    }
  }
  return { strokes, parts };
}

const N = 8; // points per stroke in the recognizer features
const meta = {};
const shards = Array.from({ length: 16 }, () => ({}));
const featChars = [];
const featCounts = [];
const featPts = [];
const featuresFor = new Map();

for (const ch of [...wanted.keys(), ...kana]) {
  const kvg = readKvg(ch);
  if (kvg && kvg.strokes.length) {
    const sampled = kvg.strokes.map((d) => samplePath(d));
    shards[ch.codePointAt(0) % 16][ch] = kvg.strokes.map((d, i) => [d, Math.round(polyLength(sampled[i]))]);
    const f = sampled.map((p) => resample(p, N).map(([x, y]) => [Math.max(0, Math.min(108, Math.round(x))), Math.max(0, Math.min(108, Math.round(y)))]));
    featChars.push(ch);
    featCounts.push(f.length);
    for (const s of f) for (const [x, y] of s) featPts.push(x, y);
    featuresFor.set(ch, f);
  }
  const k = wanted.get(ch);
  if (k) {
    const m = k.meanings ?? {};
    meta[ch] = [
      m.es ?? [],
      m.en ?? [],
      k.readings?.ja_on ?? [],
      (k.readings?.ja_kun ?? []).map((r) => r.replace(/\.(.+)$/, '（$1）')),
      k.strokeCounts?.[0] ?? kvg?.strokes.length ?? 0,
      k.radicals?.classical ? radicalChar(k.radicals.classical) : '',
      kvg?.parts ?? [],
      '', // KANJIDIC2 only has the pre-2010 JLPT levels, which don't map to N1–N5
      k.grade ?? 0,
      k.freq ?? 0,
      [], // look-alikes, filled below
    ];
  }
}

// Look-alikes: nearest shapes among common kanji with a similar stroke count.
function dist(a, b) {
  if (a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < N; j++) d += Math.hypot(a[i][j][0] - b[i][j][0], a[i][j][1] - b[i][j][1]);
  return d / (a.length * N);
}
const common = Object.keys(meta).filter((c) => meta[c][8] && meta[c][8] <= 8 && featuresFor.has(c));
for (const c of common) {
  const fc = featuresFor.get(c);
  const near = common
    .filter((o) => o !== c)
    .map((o) => [o, dist(fc, featuresFor.get(o))])
    .filter(([, d]) => d < 9)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([o]) => o);
  meta[c][10] = near;
}

fs.writeFileSync(path.join(out, 'kanji.json'), JSON.stringify(meta));
shards.forEach((s, i) => fs.writeFileSync(path.join(out, `strokes-${i}.json`), JSON.stringify(s)));
fs.writeFileSync(
  path.join(out, 'kvg-features.json'),
  JSON.stringify({ n: N, chars: featChars.join(''), counts: Buffer.from(featCounts).toString('base64'), pts: Buffer.from(featPts).toString('base64') }),
);
console.log(`kanji.json: ${Object.keys(meta).length} kanji · strokes for ${featChars.length} characters`);
