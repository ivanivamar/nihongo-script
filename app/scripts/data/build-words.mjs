#!/usr/bin/env node
// Builds public/data/words.json from the official multilingual JMdict (EDRDG), keeping
// Spanish glosses with English as fallback.
//
//   node scripts/data/build-words.mjs                 downloads JMdict.gz from EDRDG
//   node scripts/data/build-words.mjs --jmdict <file> uses a local JMdict or JMdict.gz
//
// Kept: entries marked common (news1, ichi1, spec1/2, gai1) and every entry with a Spanish gloss.
// Pack format: { v, source, pos: string[], e: [kanji[], kana[], [posIdx[], es[], en[]][], nfRank, usuallyKana?][] }
// usuallyKana is 1 when the main sense is marked "usually written in kana" (ある, ください…): kana → kanji leaves it alone.
// Licence: JMdict © EDRDG, CC BY-SA 4.0 — keep the attribution in the app.

import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n) => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const URL_JMDICT = 'http://ftp.edrdg.org/pub/Nihongo/JMdict.gz';

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const get = url.startsWith('https') ? https.get : http.get;
    get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) return resolve(download(new URL(res.headers.location, url).toString(), dest));
      if (res.statusCode !== 200) return reject(new Error(`${url}: HTTP ${res.statusCode}`));
      const f = fs.createWriteStream(dest);
      res.pipe(f);
      f.on('finish', () => f.close(() => resolve(dest)));
    }).on('error', reject);
  });
}

const decode = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const all = (re, s) => [...s.matchAll(re)].map((m) => m[1]);
const COMMON = new Set(['news1', 'ichi1', 'spec1', 'spec2', 'gai1']);

export function parseJMdict(xml) {
  const posList = [];
  const posIdx = (p) => {
    let i = posList.indexOf(p);
    if (i < 0) i = posList.push(p) - 1;
    return i;
  };
  const out = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const keb = all(/<keb>([^<]+)<\/keb>/g, e);
    const reb = all(/<reb>([^<]+)<\/reb>/g, e);
    const pri = [...all(/<ke_pri>([^<]+)<\/ke_pri>/g, e), ...all(/<re_pri>([^<]+)<\/re_pri>/g, e)];
    const common = pri.some((p) => COMMON.has(p));
    const nf = Math.min(99, ...pri.map((p) => (/^nf(\d+)$/.exec(p) ? Number(RegExp.$1) : 99)));
    const senses = [];
    let lastPos = [];
    let hasEs = false;
    let uk = 0;
    let first = true;
    for (const s of all(/<sense>([\s\S]*?)<\/sense>/g, e)) {
      if (first && /<misc>&uk;<\/misc>/.test(s)) uk = 1;
      first = false;
      let pos = all(/<pos>&([^;]+);<\/pos>/g, s);
      if (!pos.length) pos = lastPos;
      lastPos = pos;
      const es = [], en = [];
      for (const g of s.matchAll(/<gloss(?:\s+xml:lang="(\w+)")?[^>]*>([^<]*)<\/gloss>/g)) {
        const lang = g[1] ?? 'eng';
        if (lang === 'spa') es.push(decode(g[2]));
        else if (lang === 'eng') en.push(decode(g[2]));
      }
      if (!es.length && !en.length) continue;
      if (es.length) hasEs = true;
      senses.push([pos.map(posIdx), es.slice(0, 5), en.slice(0, 4)]);
    }
    if (!(common || hasEs) || !senses.length) continue;
    const row = [keb.slice(0, 3), reb.slice(0, 3), senses.slice(0, 6), common ? Math.min(nf, 48) : 99];
    if (uk) row.push(1);
    out.push(row);
  }
  out.sort((a, b) => a[3] - b[3]);
  return { pos: posList, e: out };
}

async function main() {
  let file = arg('--jmdict');
  if (!file) {
    fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
    file = path.join(root, '.cache/JMdict.gz');
    if (!fs.existsSync(file)) {
      console.log(`Downloading ${URL_JMDICT}…`);
      await download(URL_JMDICT, file);
    }
  }
  let buf = fs.readFileSync(file);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const xml = buf.toString('utf8');
  const date = /<!-- JMdict created: (\d{4}-\d{2}-\d{2}) -->/.exec(xml)?.[1] ?? '';
  const { pos, e } = parseJMdict(xml);
  const pack = { v: 1, source: `JMdict (EDRDG)${date ? ` ${date}` : ''}, español con inglés de respaldo`, pos, e };
  fs.mkdirSync(path.join(root, 'public/data'), { recursive: true });
  fs.writeFileSync(path.join(root, 'public/data/words.json'), JSON.stringify(pack));
  const withEs = e.filter((x) => x[2].some((s) => s[1].length)).length;
  console.log(`words.json: ${e.length} entries (${withEs} with Spanish)`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) main().catch((err) => {
  console.error(err.message);
  console.error('If the download is blocked, get JMdict.gz from https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project and pass --jmdict <file>.');
  process.exit(1);
});
