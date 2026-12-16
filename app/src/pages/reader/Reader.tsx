import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Button, Eyebrow, PageHeader, StatusText, Toggle } from '@/components/ui';
import { findWord, plain, useDictionary } from '@/data/dictionary';
import { latestLesson, useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { toMarkup } from '@/lib/furigana';
import { tokenize } from '@/lib/tokenize';
import { useIsPhone } from '@/lib/viewport';
import { goBack, href } from '@/router';
import './reader.css';

const SAMPLE = '先週、私は新しいアパートに引っ越しました。引っ越しの前に、近所の人にあいさつをしておきました。駅から近くて便利ですが、まだ周りの店をよく知りません。週末に町を歩いてみるようにしています。';
const isKanji = (s: string) => /[㐀-鿿]/.test(s);

/** Reader: paste a Japanese text; saved words are underlined, new ones marked, click to add. */
export function Reader() {
  useDictionary();
  const phone = useIsPhone();
  const { entries, lesson, lessons, readerText, setSettings, addEntry } = useStore(
    useShallow((s) => ({ entries: s.entries, lesson: latestLesson(s), lessons: s.lessons, readerText: s.settings.readerText, setSettings: s.setSettings, addEntry: s.addEntry })),
  );
  const [text, setText] = useState(readerText ?? '');
  const [pasting, setPasting] = useState(!readerText);
  const [furigana, setFurigana] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [ignored, setIgnored] = useState<string[]>([]);

  // Saved entries by plain text, plus verb stems so 引っ越しました finds 引っ越し / 働いた finds 働く.
  const saved = useMemo(() => {
    const m = new Map<string, Entry>();
    for (const e of entries) {
      const p = plain(e.text).replace(/^〜/, '');
      m.set(p, e);
      const stem = p.match(/^(.*[㐀-鿿])[ぁ-ん]+$/)?.[1];
      if (stem && e.type === 'word' && !m.has(stem)) m.set(stem, e);
    }
    return m;
  }, [entries]);

  const tokens = useMemo(
    () =>
      tokenize(
        text,
        entries.map((e) => e.text),
      ),
    [text, entries],
  );
  const words = useMemo(() => {
    const newOnes: string[] = [];
    const known: { w: string; e: Entry }[] = [];
    for (const t of tokens) {
      if (!isKanji(t.text) || t.counter) continue;
      const w = t.lemma ?? t.text; // 働いた counts as 働く
      const e = saved.get(w);
      if (e) {
        if (!known.some((k) => k.e.id === e.id)) known.push({ w, e });
      } else if (t.known && !newOnes.includes(w) && !ignored.includes(w)) newOnes.push(w);
    }
    return { newOnes, known };
  }, [tokens, saved, ignored]);

  const lessonNo = (id: string) => lessons.find((l) => l.id === id)?.number;
  const add = (w: string) => {
    const d = findWord(w);
    addEntry({ type: 'word', text: d?.text ?? w, lessonId: lesson?.id, examples: [{ jp: sentenceWith(text, w), source: 'mine' }] });
  };

  const article = pasting ? (
    <div className="col" style={{ gap: 10 }}>
      <textarea
        aria-label="Texto en japonés"
        autoFocus
        lang="ja"
        className="reader-input"
        placeholder="Pega aquí un texto en japonés: los deberes, una noticia fácil, la lectura de clase…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row" style={{ gap: 8 }}>
        <Button
          label="Leer"
          variant="primary"
          disabled={!text.trim()}
          onClick={() => {
            setSettings({ readerText: text });
            setPasting(false);
          }}
        />
        {!text && <Button label="Probar con un texto de ejemplo" variant="ghost" onClick={() => setText(SAMPLE)} />}
      </div>
    </div>
  ) : (
    <div className={furigana ? 'reader-text with-ruby' : 'reader-text'} lang="ja">
      {tokens.map((t, i) => {
        if (!isKanji(t.text)) return <span key={i}>{t.text}</span>;
        const w = t.lemma ?? t.text;
        const isSaved = saved.has(w);
        const isNew = !isSaved && t.known && !t.counter && !ignored.includes(w);
        // Furigana for the word as written (はたらいた over 働いた), not its dictionary form.
        const reading = furigana ? (t.reading ?? findWord(w)?.reading) : undefined;
        const marked = reading ? toMarkup(t.text, reading) : undefined;
        return (
          <button
            key={i}
            type="button"
            className={['tok', isSaved && 'saved', isNew && 'new', selected === w && 'on'].filter(Boolean).join(' ')}
            aria-label={`${t.text}${isSaved ? ', ya guardada' : isNew ? ', nueva para ti' : ''}`}
            onClick={() => setSelected(selected === w ? null : w)}
          >
            {marked && marked !== t.text ? <Furigana text={marked} size={phone ? 21 : 26} /> : t.text}
          </button>
        );
      })}
    </div>
  );

  const side = !pasting && (
    <aside className="reader-side">
      <div className="col" style={{ gap: 4 }}>
        <Eyebrow>NUEVAS · {words.newOnes.length}</Eyebrow>
        {words.newOnes.length === 0 && (
          <p className="faint" style={{ fontSize: 13, padding: '6px 0' }}>
            Ninguna palabra nueva en este texto.
          </p>
        )}
        {words.newOnes.map((w) => {
          const d = findWord(w);
          const on = selected === w;
          return (
            <div key={w} className={on ? 'new-word on' : 'new-word'} onClick={() => !on && setSelected(w)}>
              <div className="row" style={{ alignItems: 'flex-end', gap: 10 }}>
                <span className="w">{d ? <Furigana text={d.text} size={18} /> : <span lang="ja">{w}</span>}</span>
                <span className="grow muted clamp2" style={{ fontSize: 13 }}>
                  {d?.meanings.slice(0, 2).join(', ')}
                </span>
                {!on && (
                  <Button
                    label="Añadir"
                    size="xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      add(w);
                    }}
                  />
                )}
              </div>
              {on && (
                <div className="row" style={{ gap: 8 }}>
                  <Button label={`Añadir a L${lesson?.number ?? ''}`} variant="primary" size="xs" onClick={() => add(w)} />
                  <Button label="Ignorar" variant="ghost" size="xs" onClick={() => setIgnored((x) => [...x, w])} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="col" style={{ gap: 0 }}>
        <Eyebrow>YA GUARDADAS · {words.known.length}</Eyebrow>
        {words.known.map(({ w, e }) => (
          <a key={e.id} href={href(`/entrada/${e.id}`)} className="known-word">
            <span className="w" lang="ja">
              {plain(e.text) || w}
            </span>
            <span className="grow muted ellipsis" style={{ fontSize: 13 }}>
              {e.meanings[0] ?? ''} · L{lessonNo(e.lessonId)}
            </span>
            <StatusText status={e.status} unsure={e.unsure} />
          </a>
        ))}
      </div>
      {words.newOnes.length > 1 && lesson && <Button label={`Añadir las ${words.newOnes.length} nuevas a Lección ${lesson.number}`} variant="primary" onClick={() => words.newOnes.forEach(add)} />}
    </aside>
  );

  return (
    <div className="pg">
      {phone && <PageHeader title="Lector" onBack={() => goBack('/lecciones')} />}
      <div className="pg-body">
        <div className="pg-title-row">
          {!phone && (
            <div>
              <h1 className="title">Lector</h1>
              <p className="muted" style={{ fontSize: 13 }}>
                Pega un texto en japonés
              </p>
            </div>
          )}
          {!pasting && (
            <div className="row" style={{ gap: 14 }}>
              <Button
                label="Pegar otro texto"
                size="sm"
                onClick={() => {
                  setText('');
                  setPasting(true);
                  setSelected(null);
                }}
              />
              <label className="row" style={{ gap: 8, fontSize: 13 }}>
                <Toggle label="Furigana" value={furigana} onChange={setFurigana} />
                Furigana
              </label>
            </div>
          )}
        </div>
        {!pasting && (
          <div className="row" style={{ gap: 16 }}>
            <span className="key-saved">ya guardada</span>
            <span className="key-new">nueva para ti</span>
          </div>
        )}
        <div className="reader">
          <div className="grow" style={{ minWidth: 0 }}>
            {article}
          </div>
          {side}
        </div>
      </div>
    </div>
  );
}

/** The sentence of the text that contains a word, kept as the entry's example. */
function sentenceWith(text: string, w: string) {
  const parts = text.split(/(?<=[。！？!?\n])/);
  return (parts.find((p) => p.includes(w)) ?? w).trim();
}
