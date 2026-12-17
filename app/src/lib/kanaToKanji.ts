import { entriesByReading } from '@/data/dictionary';
import { classesOf, deinflect, VERB_OR_ADJ, VS } from './deinflect';

/**
 * Hiragana → kanji for class mode: わたしはにほんごをはなします → 私は日本語を話します.
 *
 * Only safe conversions: a word is converted when the dictionary writes it with kanji, it's a
 * common word (or one of your own), and no common word with the same reading is normally
 * written in kana or is a particle (so こと, いる, ある, から, です stay as they are). Conjugated
 * verbs and adjectives are unwound (たべました → 食べました, べんきょうして → 勉強して).
 * Words must sit between particles or at the ends of the kana run, so しま + す never
 * becomes 島す. Homophones take your own words first, then the most frequent.
 */

const KANJI = /[\u3400-\u9fff々]/;
const HIRAGANA_RUN = /[\u3041-\u3096ー]+/g;
// Kana a word can be followed or preceded by: particles, copula, polite suffixes.
const BOUNDARY = new Set(Array.from('はがをにでともへのやかねよなだじさくちけ、。！？'));
const GRAMMAR = /^(prt|conj|aux|aux-v|aux-adj|cop|int)$/;
// Grammar endings that are always kana, so they're never cut into words (でした is not で + 舌).
const KEEP_KANA = ['です', 'でした', 'でしょう', 'だった', 'ます', 'ました', 'ません', 'ましょう', 'ください', 'ている', 'ています', 'ていました', 'てください', 'した', 'して', 'します', 'しない', 'する', 'しました', 'ません', 'から', 'まで', 'けど', 'ので', 'のに', 'ながら', 'ばかり', 'くらい', 'ぐらい', 'たち', 'という', 'みたい', 'よう', 'そう'];
// Homophones where the newspaper-frequency order picks the wrong word for everyday class Japanese.
const PREFER: Record<string, string> = {
  きのう: '昨日', ひと: '人', いま: '今', あし: '足', くち: '口', うえ: '上', なか: '中', まえ: '前', あと: '後', いえ: '家', みず: '水', はな: '花', かみ: '紙', あめ: '雨',
  かんじ: '漢字', すき: '好き', きらい: '嫌い', おおい: '多い', あつい: '暑い', はやい: '早い', たかい: '高い', こうこう: '高校', きかん: '期間', いし: '石', はし: '橋', くも: '雲',
  かく: '書く', すむ: '住む', きく: '聞く', あう: '会う', かえる: '帰る', とる: '取る', つくる: '作る', あける: '開ける', しめる: '閉める', のる: '乗る', きる: '着る', かう: '買う', おもう: '思う', わかる: '分かる', つかう: '使う', まつ: '待つ', もつ: '持つ', はいる: '入る', でる: '出る', おきる: '起きる', ねる: '寝る', うる: '売る', よむ: '読む', のむ: '飲む', あそぶ: '遊ぶ', しる: '知る',
};
const MAX = 12;

type Hit = { kanji: string; vsNoun: boolean };

/** Kanji spelling for one kana word in dictionary form, or undefined when it shouldn't change. */
function dictionaryForm(kana: string, classes: number, own: Set<string>): Hit | undefined {
  // only the entries that can be this kind of word (a verb for たべました, anything for がくせい)
  const all = entriesByReading(kana).filter((e) => !classes || classesOf(e.pos) & classes);
  if (!all.length) return undefined;
  const fits = all.filter((e) => e.ks.length && KANJI.test(e.ks[0]) && !e.uk);
  const mine = fits.find((e) => e.ks.some((k) => own.has(k)));
  const preferred = PREFER[kana] ? fits.find((e) => e.ks.includes(PREFER[kana])) : undefined;
  const best = mine ?? preferred ?? fits.filter((e) => e.freq < 99).sort((a, b) => a.freq - b.freq)[0];
  if (!best) return undefined;
  // A common word with this reading that is written in kana (こと, いる) or is grammar (から), and is
  // about as frequent as the best kanji spelling: the kana is probably that word, so leave it.
  if (!mine && !preferred && all.some((e) => e.freq < 99 && e.freq <= best.freq + 10 && (e.uk || !e.ks.length || !KANJI.test(e.ks[0]) || e.pos.some((p) => GRAMMAR.test(p))))) return undefined;
  const kanji = mine ? best.ks.find((k) => own.has(k))! : preferred ? PREFER[kana] : best.ks[0];
  return { kanji, vsNoun: best.pos.some((p) => p === 'vs') };
}

// 来る changes its reading as it conjugates (く / き / こ), so its forms are listed.
const KURU: Record<string, string> = {};
for (const [kana, rest] of [['き', ['た', 'て', 'ます', 'ました', 'ません', 'ませんでした', 'たい', 'ている', 'ています', 'てください']], ['こ', ['ない', 'なかった', 'られる', 'よう']], ['く', ['る', 'れば']]] as const)
  for (const r of rest) KURU[kana + r] = '来' + r;

/** Kanji spelling of a (possibly conjugated) kana word: たべました → 食べました. */
function convertWord(surface: string, own: Set<string>): { text: string; vsNoun: boolean } | undefined {
  if (KURU[surface]) return { text: KURU[surface], vsNoun: false };
  const direct = dictionaryForm(surface, 0, own);
  if (direct) return { text: direct.kanji, vsNoun: direct.vsNoun };
  for (const d of deinflect(surface)) {
    if (!(d.classes & VERB_OR_ADJ)) continue;
    let lemmaKanji: string | undefined;
    const lemmaKana = d.lemma;
    if (d.classes & VS && d.lemma.endsWith('する') && d.lemma.length > 2) {
      // べんきょうする: the noun 勉強 + する
      const noun = dictionaryForm(d.lemma.slice(0, -2), 0, own);
      if (noun?.vsNoun) lemmaKanji = noun.kanji + 'する';
    } else {
      lemmaKanji = dictionaryForm(d.lemma, d.classes & VERB_OR_ADJ, own)?.kanji;
    }
    if (!lemmaKanji) continue;
    // Keep the conjugated ending: 食べる / たべる → stem 食 / た, then たべました → 食 + べました.
    const okurigana = /[\u3041-\u3096]*$/.exec(lemmaKanji)![0];
    if (!lemmaKana.endsWith(okurigana)) continue;
    const stemKana = lemmaKana.slice(0, lemmaKana.length - okurigana.length);
    if (!surface.startsWith(stemKana)) continue;
    return { text: lemmaKanji.slice(0, lemmaKanji.length - okurigana.length) + surface.slice(stemKana.length), vsNoun: false };
  }
  return undefined;
}

/** Best split of one run of hiragana into converted words and kana left as is. */
function convertRun(run: string, afterKanji: boolean, own: Set<string>): string {
  const chars = Array.from(run);
  const n = chars.length;
  // characters inside always-kana grammar (です, ください…) can't be part of a converted word
  const kept: boolean[] = Array.from({ length: n }, () => false);
  for (const g of KEEP_KANA) {
    for (let at = run.indexOf(g); at >= 0; at = run.indexOf(g, at + 1)) {
      const start = Array.from(run.slice(0, at)).length;
      for (let k = start; k < start + Array.from(g).length; k++) kept[k] = true;
    }
  }
  // score[i][m]: best score for chars[0..i); m = 0 after kana left as is, 1 after a word, 2 after a する noun
  const score: number[][] = Array.from({ length: n + 1 }, () => [-1, -1, -1]);
  const back: ({ from: number; m: number; text?: string } | undefined)[][] = Array.from({ length: n + 1 }, () => [undefined, undefined, undefined]);
  score[0][0] = 0;
  const cache = new Map<string, ReturnType<typeof convertWord> | null>();
  const word = (s: string) => {
    if (!cache.has(s)) cache.set(s, convertWord(s, own) ?? null);
    return cache.get(s) ?? undefined;
  };
  for (let i = 0; i < n; i++) {
    for (const m of [0, 1, 2]) {
      const here = score[i][m];
      if (here < 0) continue;
      // Leave this character as kana. Right after a word that's only a particle or kana grammar
      // (学生|が), or する after a する noun (勉強|して); otherwise the word ended mid-word.
      const c = chars[i];
      if (m === 0 || BOUNDARY.has(c) || kept[i] || (m === 2 && /[しすさせ]/.test(c))) {
        if (here > score[i + 1][0]) {
          score[i + 1][0] = here;
          back[i + 1][0] = { from: i, m };
        }
      }
      // A word may start at the start of the run (not right after kanji: that's okurigana),
      // right after another word (来週|試験), or after a particle or kana grammar (から, ので);
      // never inside kana grammar (くだ|さい, でし|た).
      const canStart = !kept[i] && ((i === 0 && !afterKanji) || m > 0 || (i > 0 && (BOUNDARY.has(chars[i - 1]) || kept[i - 1])));
      if (!canStart) continue;
      for (let len = Math.min(MAX, n - i); len >= 2; len--) {
        const w = word(chars.slice(i, i + len).join(''));
        if (!w) continue;
        // ties: a word right after another word shouldn't start with a particle (友達|と|映画, not 友達|都営)
        const sc = here + len * len - (m > 0 && BOUNDARY.has(c) ? 0.5 : 0);
        const to = w.vsNoun ? 2 : 1;
        if (sc > score[i + len][to]) {
          score[i + len][to] = sc;
          back[i + len][to] = { from: i, m, text: w.text };
        }
      }
    }
  }
  // walk back from the better ending
  let m = [0, 1, 2].reduce((a, b) => (score[n][b] > score[n][a] ? b : a), 0);
  let i = n;
  const pieces: string[] = [];
  while (i > 0) {
    const b = back[i][m]!;
    pieces.unshift(b.text ?? chars.slice(b.from, i).join(''));
    i = b.from;
    m = b.m;
  }
  return pieces.join('');
}

/** The line with its hiragana words written in kanji; unchanged when nothing safe to convert. */
export function kanaToKanji(line: string, ownWords: string[] = []): string {
  const own = new Set(ownWords);
  return line.replace(HIRAGANA_RUN, (run, offset: number) => {
    const before = line.slice(0, offset);
    const prev = Array.from(before).at(-1) ?? '';
    return convertRun(run, KANJI.test(prev), own);
  });
}
