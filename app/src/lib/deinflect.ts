/**
 * Deinflection: turn a conjugated form back into dictionary forms it could come from
 * (働いた → 働く, 確認していません → 確認する, 高くなかった → 高い). Rules are chained,
 * so 書かせられなかった unwinds step by step. Each candidate carries the word classes
 * the dictionary form must have; the caller checks that against the dictionary.
 */

// Word classes, as a bit mask. TE/MASU/ADJI-like intermediate forms let rules chain.
export const V1 = 1; // ichidan
export const V5 = 2; // godan
export const VK = 4; // 来る
export const VS = 8; // する verbs
export const ADJI = 16; // い-adjectives (and ない / たい forms, which conjugate like them)
const TE = 32; // て-form, so ている / ておく / てしまう can chain
const MASU = 64; // ます-form, so ました / ません can chain
const ANY_VERB = V1 | V5 | VK | VS;

type Rule = { from: string; to: string; when: number; gives: number };

const rules: Rule[] = [];
const add = (from: string, to: string, when: number, gives: number) => rules.push({ from, to, when, gives });

/* ----- endings that sit on top of a て-form or a ます-form ----- */
for (const te of ['て', 'で']) {
  for (const aux of ['いる', 'いた', 'います', 'いました', 'いません', 'いない', 'いなかった', 'る', 'た', 'おく', 'おいた', 'おきます', 'おきました', 'ある', 'あった', 'あります', 'しまう', 'しまった', 'しまいました', 'ください', 'も', 'は']) {
    add(te + aux, te, 0, TE);
  }
}
add('ちゃう', 'て', 0, TE);
add('ちゃった', 'て', 0, TE);
add('じゃう', 'で', 0, TE);
add('じゃった', 'で', 0, TE);
for (const m of ['ました', 'ません', 'ませんでした', 'ましょう', 'ませんか']) add(m, 'ます', 0, MASU);

/* ----- い-adjectives (and anything that conjugates like one: ない, たい) ----- */
add('かった', 'い', 0, ADJI);
add('くない', 'い', ADJI, ADJI);
add('くなかった', 'い', 0, ADJI);
add('くて', 'い', TE, ADJI);
add('ければ', 'い', 0, ADJI);
add('く', 'い', 0, ADJI);
add('さ', 'い', 0, ADJI);
add('そう', 'い', 0, ADJI);
add('すぎる', 'い', V1, ADJI);
add('よかった', 'いい', 0, ADJI);
add('よくない', 'いい', ADJI, ADJI);
add('よくて', 'いい', TE, ADJI);

// 行く is the one godan verb with って / った; checked before 行う so 行った reads いった.
add('行って', '行く', TE, V5);
add('行った', '行く', 0, V5);
add('いって', 'いく', TE, V5);
add('いった', 'いく', 0, V5);

/* ----- godan verbs: one row of the kana table per dictionary ending ----- */
// u-ending, a, i, e, o, て, た
const GODAN: [string, string, string, string, string, string, string][] = [
  ['う', 'わ', 'い', 'え', 'お', 'って', 'った'],
  ['く', 'か', 'き', 'け', 'こ', 'いて', 'いた'],
  ['ぐ', 'が', 'ぎ', 'げ', 'ご', 'いで', 'いだ'],
  ['す', 'さ', 'し', 'せ', 'そ', 'して', 'した'],
  ['つ', 'た', 'ち', 'て', 'と', 'って', 'った'],
  ['ぬ', 'な', 'に', 'ね', 'の', 'んで', 'んだ'],
  ['ぶ', 'ば', 'び', 'べ', 'ぼ', 'んで', 'んだ'],
  ['む', 'ま', 'み', 'め', 'も', 'んで', 'んだ'],
  ['る', 'ら', 'り', 'れ', 'ろ', 'って', 'った'],
];
for (const [u, a, i, e, o, te, ta] of GODAN) {
  add(te, u, TE, V5);
  add(ta, u, 0, V5);
  add(a + 'ない', u, ADJI, V5);
  add(a + 'ず', u, 0, V5);
  add(i + 'ます', u, MASU, V5);
  add(i + 'たい', u, ADJI, V5);
  add(i + 'ながら', u, 0, V5);
  add(e + 'る', u, V1, V5); // potential: 書ける
  add(e + 'ば', u, 0, V5);
  add(a + 'れる', u, V1, V5); // passive: 書かれる
  add(a + 'せる', u, V1, V5); // causative: 書かせる
  add(o + 'う', u, 0, V5);
}

/* ----- ichidan verbs (and 来る written in kanji, which conjugates the same way on paper) ----- */
for (const [from, when] of [
  ['て', TE],
  ['た', 0],
  ['ない', ADJI],
  ['ず', 0],
  ['ます', MASU],
  ['たい', ADJI],
  ['ながら', 0],
  ['られる', V1],
  ['させる', V1],
  ['よう', 0],
  ['れば', 0],
  ['ろ', 0],
] as const) {
  add(from, 'る', when, V1 | VK);
}

/* ----- する ----- */
for (const [from, when] of [
  ['して', TE],
  ['した', 0],
  ['しない', ADJI],
  ['します', MASU],
  ['したい', ADJI],
  ['しながら', 0],
  ['される', V1],
  ['させる', V1],
  ['しよう', 0],
  ['すれば', 0],
  ['しろ', 0],
  ['せず', 0],
  ['できる', V1],
] as const) {
  add(from, 'する', when, VS);
}

export type Deinflection = { lemma: string; classes: number; steps: number };

/** Every dictionary form `surface` could come from, shortest chains first. */
export function deinflect(surface: string): Deinflection[] {
  const out: Deinflection[] = [];
  const seen = new Set<string>();
  const queue: Deinflection[] = [{ lemma: surface, classes: 0, steps: 0 }];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur.steps > 0) out.push(cur);
    if (cur.steps >= 5) continue;
    for (const r of rules) {
      if (!cur.lemma.endsWith(r.from)) continue;
      // After the first step, the form we're at must be one this ending attaches to
      // (書かなかった → 書かない is い-adjective-like, so かない → く may follow).
      if (cur.steps > 0 && !(cur.classes & r.when)) continue;
      const stem = cur.lemma.slice(0, -r.from.length);
      // Nothing left of the word itself, unless the rule spells out the whole verb (行った → 行く).
      if (!stem && !/[\u3400-\u9fff]/.test(r.from)) continue;
      const lemma = stem + r.to;
      const key = lemma + ':' + r.gives;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ lemma, classes: r.gives, steps: cur.steps + 1 });
    }
  }
  return out;
}

/** Word-class mask for JMdict part-of-speech codes. */
export function classesOf(pos: string[]): number {
  let m = 0;
  for (const p of pos) {
    if (p === 'v1' || p === 'v1-s') m |= V1;
    else if (p.startsWith('v5')) m |= V5;
    else if (p === 'vk') m |= VK;
    else if (p === 'vs-i' || p === 'vs-s' || p === 'vs') m |= VS;
    else if (p === 'adj-i' || p === 'adj-ix') m |= ADJI;
  }
  return m;
}

export const VERB_OR_ADJ = ANY_VERB | ADJI;

/**
 * Reading of a conjugated form from its dictionary form's reading:
 * 働いた from 働く / はたらく → はたらいた; 来なかった from 来る → こなかった.
 */
export function inflectedReading(surface: string, lemma: string, lemmaReading: string): string | undefined {
  let p = 0;
  const s = Array.from(surface);
  const l = Array.from(lemma);
  while (p < s.length && p < l.length && s[p] === l[p]) p++;
  const lemmaTail = l.slice(p).join('');
  const surfaceTail = s.slice(p).join('');
  if (lemma === '来る' || lemma.endsWith('来る')) {
    // 来 is read こ, き or く depending on what follows.
    const next = surfaceTail[0] ?? '';
    const k = 'なよらさい'.includes(next) ? 'こ' : 'まただてち'.includes(next) ? 'き' : 'く';
    return lemmaReading.slice(0, -2) + k + surfaceTail;
  }
  if (!lemmaReading.endsWith(lemmaTail)) return undefined;
  return lemmaReading.slice(0, lemmaReading.length - lemmaTail.length) + surfaceTail;
}
