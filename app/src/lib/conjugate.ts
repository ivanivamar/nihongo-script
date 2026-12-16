import type { Entry } from '@/data/types';

export type ConjRow = { label: string; form: string };

const GODAN: Record<string, { i: string; a: string; e: string; te: string; ta: string }> = {
  う: { i: 'い', a: 'わ', e: 'え', te: 'って', ta: 'った' },
  つ: { i: 'ち', a: 'た', e: 'て', te: 'って', ta: 'った' },
  る: { i: 'り', a: 'ら', e: 'れ', te: 'って', ta: 'った' },
  む: { i: 'み', a: 'ま', e: 'め', te: 'んで', ta: 'んだ' },
  ぶ: { i: 'び', a: 'ば', e: 'べ', te: 'んで', ta: 'んだ' },
  ぬ: { i: 'に', a: 'な', e: 'ね', te: 'んで', ta: 'んだ' },
  く: { i: 'き', a: 'か', e: 'け', te: 'いて', ta: 'いた' },
  ぐ: { i: 'ぎ', a: 'が', e: 'げ', te: 'いで', ta: 'いだ' },
  す: { i: 'し', a: 'さ', e: 'せ', te: 'して', ta: 'した' },
};

/**
 * Rule-based conjugation table (Spanish labels, kana/kanji forms).
 * `dict` is the plain dictionary form, e.g. 確認する, 食べる, 話す.
 */
export function conjugate(dict: string, verbClass: Entry['verbClass']): ConjRow[] {
  if (!verbClass) return [];
  let stem = '';
  let masu = '', te = '', ta = '', nai = '', pot = '', pas = '', caus = '', vol = '';
  if (verbClass === 'suru') {
    stem = dict.replace(/する$/, '');
    masu = stem + 'します'; te = stem + 'して'; ta = stem + 'した'; nai = stem + 'しない';
    pot = stem + 'できる'; pas = stem + 'される'; caus = stem + 'させる'; vol = stem + 'しよう';
  } else if (verbClass === 'kuru') {
    stem = dict.replace(/(来る|くる)$/, '');
    const k = dict.endsWith('来る') ? '来' : '';
    masu = stem + (k || 'き') + 'ます'; te = stem + (k || 'き') + 'て'; ta = stem + (k || 'き') + 'た';
    nai = stem + (k || 'こ') + 'ない'; pot = stem + (k || 'こ') + 'られる'; pas = pot;
    caus = stem + (k || 'こ') + 'させる'; vol = stem + (k || 'こ') + 'よう';
  } else if (verbClass === 'ichidan') {
    stem = dict.slice(0, -1);
    masu = stem + 'ます'; te = stem + 'て'; ta = stem + 'た'; nai = stem + 'ない';
    pot = stem + 'られる'; pas = stem + 'られる'; caus = stem + 'させる'; vol = stem + 'よう';
  } else {
    const last = dict.slice(-1);
    const g = GODAN[last];
    if (!g) return [];
    stem = dict.slice(0, -1);
    const isIku = /(行く|いく)$/.test(dict);
    masu = stem + g.i + 'ます';
    te = stem + (isIku ? 'って' : g.te);
    ta = stem + (isIku ? 'った' : g.ta);
    nai = stem + g.a + 'ない';
    pot = stem + g.e + 'る';
    pas = stem + g.a + 'れる';
    caus = stem + g.a + 'せる';
    vol = stem + ({ う: 'お', つ: 'と', る: 'ろ', む: 'も', ぶ: 'ぼ', ぬ: 'の', く: 'こ', ぐ: 'ご', す: 'そ' } as Record<string, string>)[last] + 'う';
  }
  return [
    { label: 'Diccionario', form: dict },
    { label: 'Forma -masu', form: masu },
    { label: 'Forma -te', form: te },
    { label: 'Pasado', form: ta },
    { label: 'Negativo', form: nai },
    { label: 'Potencial', form: pot },
    { label: 'Pasivo', form: pas },
    { label: 'Causativo', form: caus },
    { label: 'Volitivo', form: vol },
  ];
}
