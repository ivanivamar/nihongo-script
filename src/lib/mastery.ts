import type { Card } from 'ts-fsrs';

import { kanjiIn, plain } from '@/data/dictionary';
import type { Entry } from '@/data/types';
import { State } from './srs';

export type Mastery = 'new' | 'learning' | 'good' | 'mastered';
export type KanjiMastery = { char: string; level: Mastery; pct: number; words: number; entryId?: string; firstSeen: string };

export const MASTERY_LABEL: Record<Mastery, string> = { new: 'nuevo', learning: 'aprendiendo', good: 'bien', mastered: 'dominado' };
/** Tile colours from the Kanji wall design. */
export const MASTERY_STYLE: Record<Mastery, { bg: string; border: string; fg: string }> = {
  new: { bg: '#FFFFFF', border: '#E7E4DE', fg: '#1A1A18' },
  learning: { bg: '#E8ECF3', border: '#E8ECF3', fg: '#1A1A18' },
  good: { bg: '#9AA8C1', border: '#9AA8C1', fg: '#FFFFFF' },
  mastered: { bg: '#2E4670', border: '#2E4670', fg: '#FFFFFF' },
};

/** 0–1 from FSRS stability: about a month of stability counts as mastered. */
export function cardStrength(card?: Card) {
  if (!card || card.state === State.New) return 0;
  return Math.max(0.05, Math.min(1, card.stability / 30));
}

const levelOf = (pct: number, reviewed: boolean): Mastery => (!reviewed ? 'new' : pct >= 0.8 ? 'mastered' : pct >= 0.4 ? 'good' : 'learning');

/**
 * Every kanji met in the learner's entries, with a mastery level: the kanji's own card
 * when there is one, otherwise the average strength of the words that use it.
 */
export function kanjiMastery(entries: Entry[], cards: Record<string, Card>): KanjiMastery[] {
  const map = new Map<string, { own?: Entry; words: Entry[]; first: string }>();
  for (const e of entries) {
    if (e.type === 'note') continue;
    const chars = e.type === 'kanji' ? [plain(e.text)] : kanjiIn(e.text);
    for (const ch of chars) {
      const m = map.get(ch) ?? { words: [], first: e.createdAt };
      if (e.type === 'kanji') m.own = e;
      else m.words.push(e);
      if (e.createdAt < m.first) m.first = e.createdAt;
      map.set(ch, m);
    }
  }
  return Array.from(map.entries()).map(([char, m]) => {
    let pct: number, reviewed: boolean;
    if (m.own && cards[m.own.id] && cards[m.own.id].state !== State.New) {
      pct = cardStrength(cards[m.own.id]);
      reviewed = true;
    } else {
      const s = m.words.map((w) => cardStrength(cards[w.id]));
      reviewed = s.some((x) => x > 0);
      pct = s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0;
    }
    return { char, level: levelOf(pct, reviewed), pct, words: m.words.length, entryId: m.own?.id, firstSeen: m.first };
  });
}

/** Spanish names for common radicals (Kangxi forms as KANJIDIC2 gives them). */
export const RADICAL_ES: Record<string, string> = {
  一: 'uno', 丨: 'palo', 丶: 'punto', 丿: 'barra', 乙: 'segundo', 亅: 'gancho', 二: 'dos', 亠: 'tapa', 人: 'persona', 儿: 'piernas',
  入: 'entrar', 八: 'ocho', 冂: 'marco', 冖: 'cubierta', 冫: 'hielo', 几: 'mesa', 凵: 'recipiente', 刀: 'espada', 力: 'fuerza', 勹: 'envolver',
  匕: 'cuchara', 匚: 'caja', 十: 'diez', 卜: 'adivinar', 卩: 'sello', 厂: 'acantilado', 厶: 'privado', 又: 'otra vez', 口: 'boca', 囗: 'recinto',
  土: 'tierra', 士: 'samurái', 夂: 'ir', 夕: 'tarde', 大: 'grande', 女: 'mujer', 子: 'niño', 宀: 'techo', 寸: 'pulgada', 小: 'pequeño',
  尸: 'cadáver', 山: 'montaña', 川: 'río', 工: 'obra', 己: 'uno mismo', 巾: 'tela', 干: 'seco', 广: 'refugio', 廴: 'avanzar', 弓: 'arco',
  彡: 'pelo', 彳: 'paso', 心: 'corazón', 戈: 'alabarda', 戸: 'puerta', 手: 'mano', 支: 'rama', 攴: 'golpear', 文: 'escritura', 斤: 'hacha',
  方: 'dirección', 日: 'sol', 曰: 'decir', 月: 'luna', 木: 'árbol', 欠: 'bostezo', 止: 'parar', 歹: 'muerte', 殳: 'arma', 母: 'madre',
  比: 'comparar', 毛: 'pelo', 氏: 'clan', 气: 'vapor', 水: 'agua', 火: 'fuego', 爪: 'garra', 父: 'padre', 片: 'trozo', 牛: 'vaca',
  犬: 'perro', 玉: 'joya', 瓦: 'teja', 甘: 'dulce', 生: 'vida', 用: 'usar', 田: 'arrozal', 疒: 'enfermedad', 白: 'blanco', 皿: 'plato',
  目: 'ojo', 矢: 'flecha', 石: 'piedra', 示: 'altar', 禾: 'grano', 穴: 'agujero', 立: 'de pie', 竹: 'bambú', 米: 'arroz', 糸: 'hilo',
  缶: 'lata', 网: 'red', 羊: 'oveja', 羽: 'pluma', 老: 'viejo', 而: 'y', 耳: 'oreja', 肉: 'carne', 臣: 'súbdito', 自: 'uno mismo',
  至: 'llegar', 舌: 'lengua', 舟: 'barco', 色: 'color', 艸: 'hierba', 虍: 'tigre', 虫: 'insecto', 血: 'sangre', 行: 'ir', 衣: 'ropa',
  西: 'oeste', 見: 'ver', 角: 'cuerno', 言: 'palabra', 谷: 'valle', 豆: 'judía', 貝: 'concha', 赤: 'rojo', 走: 'correr', 足: 'pie',
  身: 'cuerpo', 車: 'carro', 辛: 'picante', 辰: 'dragón', 辵: 'camino', 邑: 'aldea', 酉: 'vasija', 里: 'aldea', 金: 'metal', 長: 'largo',
  門: 'puerta', 阜: 'colina', 隹: 'pájaro', 雨: 'lluvia', 青: 'azul', 非: 'no', 面: 'cara', 革: 'cuero', 音: 'sonido', 頁: 'cabeza',
  風: 'viento', 飛: 'volar', 食: 'comer', 首: 'cuello', 香: 'aroma', 馬: 'caballo', 骨: 'hueso', 高: 'alto', 髟: 'cabello', 鬼: 'demonio',
  魚: 'pez', 鳥: 'pájaro', 鹿: 'ciervo', 麦: 'trigo', 黄: 'amarillo', 黒: 'negro', 鼻: 'nariz', 歯: 'diente', 亻: 'persona', 氵: 'agua',
};
