/**
 * Numbers with a counter (三年間, 十個, 2人, 八本) as one word with its reading,
 * including the sound changes (いっこ, さんぼん, ふたり) that make them hard to read.
 */

const DIGIT: Record<string, number> = {
  〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
  '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
  '０': 0, '１': 1, '２': 2, '３': 3, '４': 4, '５': 5, '６': 6, '７': 7, '８': 8, '９': 9,
};
const UNIT: Record<string, number> = { 十: 10, 百: 100, 千: 1000, 万: 10000 };
const NUM_CHAR = /[〇零一二三四五六七八九十百千万0-9０-９]/;

/** Value of a number written in kanji (三百二十) or digits (320). */
function valueOf(s: string): number | undefined {
  if (/^[0-9０-９]+$/.test(s)) return Number(Array.from(s).map((c) => DIGIT[c]).join(''));
  let total = 0;
  let section = 0;
  let digit: number | null = null;
  for (const c of Array.from(s)) {
    if (c in DIGIT) digit = (digit ?? 0) * 10 + DIGIT[c];
    else if (c === '万') {
      total += (section + (digit ?? 0)) * 10000;
      section = 0;
      digit = null;
    } else if (c in UNIT) {
      section += (digit ?? 1) * UNIT[c];
      digit = null;
    } else return undefined;
  }
  return total + section + (digit ?? 0);
}

const ONES = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];

/** Plain reading of a number below 100 000 000 (no counter sound changes). */
function readNumber(n: number): string {
  if (n === 0) return 'ゼロ';
  let out = '';
  const man = Math.floor(n / 10000);
  if (man) out += readNumber(man) + 'まん';
  n %= 10000;
  const sen = Math.floor(n / 1000);
  if (sen) out += sen === 1 ? 'せん' : sen === 3 ? 'さんぜん' : sen === 8 ? 'はっせん' : ONES[sen] + 'せん';
  n %= 1000;
  const hyaku = Math.floor(n / 100);
  if (hyaku) out += hyaku === 1 ? 'ひゃく' : hyaku === 3 ? 'さんびゃく' : hyaku === 6 ? 'ろっぴゃく' : hyaku === 8 ? 'はっぴゃく' : ONES[hyaku] + 'ひゃく';
  n %= 100;
  const ju = Math.floor(n / 10);
  if (ju) out += (ju === 1 ? '' : ONES[ju]) + 'じゅう';
  n %= 10;
  if (n) out += ONES[n];
  return out;
}

type Counter = {
  /** Reading after an ordinary number. */
  base: string;
  /** Readings that replace the last digit's reading + counter: key is the last digit (10 = ends in 十). */
  changes?: Partial<Record<number, string>>;
  /** Whole-number exceptions (二人 → ふたり). */
  whole?: Partial<Record<number, string>>;
};

// Common sound changes: 1, 6, 8, 10 become small っ before k/s/t/p sounds.
const K = (base: string, h = false): Counter['changes'] => ({
  1: 'いっ' + base,
  6: 'ろっ' + base,
  8: 'はっ' + base,
  10: 'じゅっ' + base,
  ...(h ? { 3: 'さん' + base } : {}),
});
// h-row counters: 1, 6, 8, 10 → p; 3 → b.
const H = (p: string, b: string): Counter['changes'] => ({ 1: 'いっ' + p, 3: 'さん' + b, 6: 'ろっ' + p, 8: 'はっ' + p, 10: 'じゅっ' + p });

const COUNTERS: Record<string, Counter> = {
  年間: { base: 'ねんかん', changes: { 4: 'よねんかん' } },
  年: { base: 'ねん', changes: { 4: 'よねん' } },
  ヶ月: { base: 'かげつ', changes: K('かげつ') },
  か月: { base: 'かげつ', changes: K('かげつ') },
  カ月: { base: 'かげつ', changes: K('かげつ') },
  月: { base: 'がつ', whole: { 4: 'しがつ', 7: 'しちがつ', 9: 'くがつ' } },
  週間: { base: 'しゅうかん', changes: K('しゅうかん') },
  日間: { base: 'にちかん', whole: { 2: 'ふつかかん', 3: 'みっかかん', 4: 'よっかかん', 5: 'いつかかん', 6: 'むいかかん', 7: 'なのかかん', 8: 'ようかかん', 9: 'ここのかかん', 10: 'とおかかん' } },
  日: {
    base: 'にち',
    whole: { 1: 'ついたち', 2: 'ふつか', 3: 'みっか', 4: 'よっか', 5: 'いつか', 6: 'むいか', 7: 'なのか', 8: 'ようか', 9: 'ここのか', 10: 'とおか', 14: 'じゅうよっか', 20: 'はつか', 24: 'にじゅうよっか' },
  },
  時間: { base: 'じかん', changes: { 4: 'よじかん', 7: 'しちじかん', 9: 'くじかん' } },
  時: { base: 'じ', changes: { 4: 'よじ', 7: 'しちじ', 9: 'くじ' } },
  分間: { base: 'ふんかん', changes: { ...H('ぷんかん', 'ぷんかん'), 4: 'よんぷんかん' } },
  分: { base: 'ふん', changes: { ...H('ぷん', 'ぷん'), 4: 'よんぷん' } },
  人: { base: 'にん', changes: { 4: 'よにん' }, whole: { 1: 'ひとり', 2: 'ふたり' } },
  個: { base: 'こ', changes: K('こ') },
  回: { base: 'かい', changes: K('かい') },
  階: { base: 'かい', changes: { ...K('かい'), 3: 'さんがい' } },
  冊: { base: 'さつ', changes: { 1: 'いっさつ', 8: 'はっさつ', 10: 'じゅっさつ' } },
  歳: { base: 'さい', changes: { 1: 'いっさい', 8: 'はっさい', 10: 'じゅっさい' }, whole: { 20: 'はたち' } },
  才: { base: 'さい', changes: { 1: 'いっさい', 8: 'はっさい', 10: 'じゅっさい' }, whole: { 20: 'はたち' } },
  本: { base: 'ほん', changes: H('ぽん', 'ぼん') },
  杯: { base: 'はい', changes: H('ぱい', 'ばい') },
  匹: { base: 'ひき', changes: H('ぴき', 'びき') },
  枚: { base: 'まい' },
  台: { base: 'だい' },
  度: { base: 'ど' },
  番: { base: 'ばん' },
  円: { base: 'えん', changes: { 4: 'よえん' } },
  課: { base: 'か', changes: K('か') },
  頁: { base: 'ページ' },
  ページ: { base: 'ページ' },
  つ: { base: 'つ', whole: { 1: 'ひとつ', 2: 'ふたつ', 3: 'みっつ', 4: 'よっつ', 5: 'いつつ', 6: 'むっつ', 7: 'ななつ', 8: 'やっつ', 9: 'ここのつ' } },
};
const COUNTER_KEYS = Object.keys(COUNTERS).sort((a, b) => b.length - a.length);

/** Reading of number + counter, applying the counter's sound changes to the last digit. */
function readWithCounter(n: number, c: Counter): string {
  const whole = c.whole?.[n];
  if (whole) return whole;
  if (c.base === 'つ') return readNumber(n) + 'こ'; // 10 and up: counted with 個 in speech
  const last = n % 10 === 0 && n % 100 === 10 ? 10 : n % 10;
  const change = c.changes?.[last];
  if (change && last !== 0) {
    const rest = last === 10 ? n - 10 : n - last;
    const lastReading = last === 10 ? 'じゅう' : ONES[last];
    const full = readNumber(n);
    // Swap the reading of the last digit (or ending 十) for the changed one.
    if (full.endsWith(lastReading)) return full.slice(0, full.length - lastReading.length) + change;
    return (rest ? readNumber(rest) : '') + change;
  }
  return readNumber(n) + c.base;
}

/**
 * A number + counter starting at `i` in `chars`: its length and reading. Bare numbers
 * (no counter) get a reading too, so 三 alone is still a word.
 */
export function matchCounter(chars: string[], i: number): { length: number; reading: string } | undefined {
  let j = i;
  while (j < chars.length && NUM_CHAR.test(chars[j])) j++;
  if (j === i) return undefined;
  const num = chars.slice(i, j).join('');
  const n = valueOf(num);
  if (n === undefined) return undefined;
  const rest = chars.slice(j).join('');
  const key = COUNTER_KEYS.find((k) => rest.startsWith(k));
  if (!key) return undefined; // a bare number: let the dictionary handle it (一緒, 一度…)
  return { length: j - i + Array.from(key).length, reading: readWithCounter(n, COUNTERS[key]) };
}
