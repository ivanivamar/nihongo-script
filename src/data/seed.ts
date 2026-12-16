import type { ClassLine, ClassSession, Entry, Lesson, Notebook, SectionKind } from './types';

/** Sample N3 content from the design handoff, loadable from the first-launch screen. */
export function sampleData(now = new Date()) {
  const notebook: Notebook = { id: 'nb-martes', name: 'Clase de los martes' };
  const d = (daysAgo: number) => {
    const x = new Date(now);
    x.setDate(x.getDate() - daysAgo);
    // Class started a couple of hours ago, so the sample captures are in the past.
    x.setTime(x.getTime() - 2 * 3600e3);
    x.setSeconds(0, 0);
    return x.toISOString();
  };
  const lessons: Lesson[] = [
    { id: 'l12', notebookId: notebook.id, number: 12, date: d(0) },
    { id: 'l11', notebookId: notebook.id, number: 11, date: d(7) },
    { id: 'l10', notebookId: notebook.id, number: 10, date: d(14) },
  ];
  const at = (min: number) => {
    const x = new Date(lessons[0].date);
    x.setTime(x.getTime() + min * 60e3);
    return x.toISOString();
  };
  const e = (p: Partial<Entry> & Pick<Entry, 'id' | 'type' | 'text' | 'meanings'>): Entry => ({
    status: 'new',
    examples: [],
    lessonId: 'l12',
    createdAt: at(40),
    enrichment: 'complete',
    ...p,
  });
  const entries: Entry[] = [
    e({
      id: 'e-keiken', type: 'word', text: '{経験|けいけん}', reading: 'けいけん', meanings: ['experiencia'],
      pos: 'Sustantivo · también 経験する (experimentar)', kanji: ['経', '験'], createdAt: at(42),
      notes: '〜たことがある ≈ 〜た経験がある, más formal.',
      examples: [
        { jp: '{日本|にほん}で{働|はたら}いた{経験|けいけん}があります。', es: 'Tengo experiencia trabajando en Japón.', source: 'ai' },
        { jp: 'いい{経験|けいけん}になりました。', es: 'Fue una buena experiencia.', source: 'ai' },
        { jp: '{海外|かいがい}で{働|はたら}いた{経験|けいけん}があります。', source: 'class' },
      ],
    }),
    e({
      id: 'e-kakunin', type: 'word', text: '{確認|かくにん}する', reading: 'かくにんする', meanings: ['confirmar', 'comprobar'],
      pos: 'verbo する', verbClass: 'suru', kanji: ['確', '認'], createdAt: at(44),
      examples: [{ jp: '{試験|しけん}の{結果|けっか}を{確認|かくにん}しました。', es: 'Comprobé el resultado del examen.', source: 'class' }],
    }),
    e({ id: 'e-kaku', type: 'kanji', text: '確', meanings: ['seguro', 'cierto'], status: 'learning', createdAt: at(50) }),
    e({ id: 'e-ken', type: 'kanji', text: '験', meanings: ['prueba', 'efecto'], createdAt: at(51) }),
    e({
      id: 'e-youni', type: 'grammar', text: '〜ようにする', meanings: ['procurar hacer algo'], status: 'learning', createdAt: at(46),
      notes: 'Forma: verbo (diccionario o ない) + ようにする.',
      examples: [{ jp: '{毎日|まいにち}{日本語|にほんご}を{話|はな}すようにしています。', es: 'Procuro hablar japonés todos los días.', source: 'teacher' }],
    }),
    e({
      id: 'e-bakari', type: 'grammar', text: '〜たばかり', meanings: ['acabar de hacer algo'], unsure: true, createdAt: at(48),
      notes: 'Preguntar a la profesora',
      examples: [{ jp: '{日本|にほん}に{来|き}たばかりです。', es: 'Acabo de llegar a Japón.', source: 'teacher' }],
    }),
    e({
      id: 'e-s1', type: 'sentence', text: '{毎日|まいにち}{日本語|にほんご}を{話|はな}すようにしています。', reading: 'まいにちにほんごをはなすようにしています',
      meanings: ['Procuro hablar japonés todos los días.'], createdAt: at(47),
    }),
    e({
      id: 'e-s2', type: 'sentence', text: '{日本|にほん}に{来|き}たばかりです。', reading: 'にほんにきたばかりです',
      meanings: ['Acabo de llegar a Japón.'], createdAt: at(49),
    }),
    e({
      id: 'e-otsukare', type: 'expression', text: 'お{疲|つか}れ{様|さま}です', reading: 'おつかれさまです',
      meanings: ['saludo entre compañeros tras el trabajo'], createdAt: at(55),
    }),
    e({
      id: 'e-mi', type: 'kanji', text: '未', meanings: ['aún no'], confidence: 0.52, candidates: ['未', '末'], createdAt: at(58),
      ink: [
        [{ x: 90, y: 100, t: 0 }, { x: 210, y: 100, t: 120 }],
        [{ x: 70, y: 150, t: 0 }, { x: 228, y: 150, t: 140 }],
        [{ x: 150, y: 52, t: 0 }, { x: 150, y: 262, t: 200 }],
        [{ x: 144, y: 156, t: 0 }, { x: 110, y: 210, t: 80 }, { x: 62, y: 248, t: 160 }],
        [{ x: 156, y: 158, t: 0 }, { x: 200, y: 212, t: 80 }, { x: 242, y: 242, t: 160 }],
      ],
    }),
  ];
  // Words looked up in class (press and hold), as finishing the class leaves them.
  const looked = (id: string, text: string, reading: string, meaning: string, min: number, jp: string) =>
    e({ id, type: 'word', text: `{${text}|${reading}}`, reading, meanings: [meaning], lookedUp: true, createdAt: at(min), examples: [{ jp, source: 'class' }] });
  entries.push(
    looked('e-sotsugyou', '卒業', 'そつぎょう', 'graduación', 22, '卒業してから、三年間東京の会社で働いた経験があります。'),
    looked('e-happyou', '発表', 'はっぴょう', 'anuncio, publicación', 31, '試験の結果が発表されたばかりなので、まだ自分の点数を確認していません。'),
    looked('e-hikkoshi', '引っ越し', 'ひっこし', 'mudanza', 50, '引っ越しの前に、近所の人にあいさつをしておきました。'),
    looked('e-yatai', '屋台', 'やたい', 'puesto callejero de comida', 64, '屋台　浴衣　花火大会'),
  );

  // The class those entries came from, as written in class mode (web class review shows it).
  const line = (id: string, min: number, text: string, extra: Partial<ClassLine> = {}): ClassLine => ({ id, text, createdAt: at(min), ...extra });
  const sec = (id: string, kind: SectionKind, title: string, lines: ClassLine[]) => ({ id, kind, title, lines });
  const classSession: ClassSession = {
    id: 'c-l12',
    lessonId: 'l12',
    startedAt: at(0),
    endedAt: at(90),
    sections: [
      sec('s-k', 'kanji', 'Kanji y vocabulario', [line('ln-k1', 4, '経　験　確　認　経験　確認する')]),
      sec('s-f', 'handout', 'Frases de la hoja', [
        line('ln-f1', 22, '卒業してから、三年間東京の会社で働いた経験があります。', { lookups: ['卒業'] }),
        line('ln-f2', 25, '旅行に行く前に、ホテルの予約をもう一度確認しておいたほうがいいですよ。'),
        line('ln-f3', 28, '先生に言われたとおりに、毎日寝る前に新しい漢字を十個ずつ書くようにしています。'),
        line('ln-f4', 31, '試験の結果が発表されたばかりなので、まだ自分の点数を確認していません。', { lookups: ['発表'] }),
      ]),
      sec('s-l1', 'reading', 'Lectura · p. 84 引っ越し', [line('ln-l1', 50, '引っ越しの前に、近所の人にあいさつをしておきました。', { lookups: ['引っ越し'] })]),
      sec('s-l2', 'reading', 'Lectura · p. 86 お祭り', [
        line('ln-l2', 62, '夏になると、町のあちこちでお祭りが行われます。'),
        line('ln-l3', 64, '屋台　浴衣　花火大会', { lookups: ['屋台'] }),
      ]),
      sec('s-g', 'grammar', 'Gramática nueva', [line('ln-g1', 75, '〜ておく = hacer algo de antemano / dejarlo hecho')]),
    ],
  };
  return { notebook, lessons, entries, classSession };
}
