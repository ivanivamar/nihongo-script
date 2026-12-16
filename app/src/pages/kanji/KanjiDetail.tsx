import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { StrokeOrder } from '@/components/StrokeOrder';
import { Button, Eyebrow, PageHeader, STATUS_LABEL } from '@/components/ui';
import { kanjiByChar, plain, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { useIsPhone } from '@/lib/viewport';
import { goBack, href, navigate } from '@/router';

/** One kanji in depth: stroke order, readings, radical and parts, your words with it, look-alikes. */
export function KanjiDetail({ char }: { char: string }) {
  useDictionary();
  const phone = useIsPhone();
  const info = kanjiByChar.get(char);
  const { entries, own } = useStore(useShallow((s) => ({ entries: s.entries, own: s.entries.find((e) => e.type === 'kanji' && plain(e.text) === char) })));
  const words = useMemo(() => entries.filter((e) => (e.type === 'word' || e.type === 'expression') && plain(e.text).includes(char)), [entries, char]);
  const practise = <Button label="Practicar" variant="ghost" size={phone ? 'md' : 'sm'} onClick={() => navigate('/escritura', { chars: char })} />;

  const strokes = (
    <div className="panel" style={{ padding: '12px 0 14px', display: 'flex', justifyContent: 'center' }}>
      <StrokeOrder ch={char} size={phone ? 200 : 260} />
    </div>
  );
  const facts = (
    <div className="col" style={{ gap: 14 }}>
      <p style={{ fontSize: 22 }}>{info?.meaning ?? own?.meanings.join(', ') ?? 'Sin datos en el diccionario incluido'}</p>
      {info && (
        <>
          <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
            <div className="col grow" style={{ gap: 2 }}>
              <Eyebrow>On</Eyebrow>
              <span style={{ fontSize: 18 }} lang="ja">
                {info.on.join('・') || '—'}
              </span>
            </div>
            <div className="col grow" style={{ gap: 2 }}>
              <Eyebrow>Kun</Eyebrow>
              <span style={{ fontSize: 18, whiteSpace: 'pre-line' }} lang="ja">
                {info.kun.join('\n') || '—'}
              </span>
            </div>
          </div>
          <div className="row wrap">
            <span className="tile">
              <span style={{ fontSize: 18 }}>{info.radical}</span>
              <span className="muted" style={{ fontSize: 13 }}>
                radical
              </span>
            </span>
            {info.components
              ?.filter((c) => c !== info.radical)
              .map((c) => (
                <span key={c} className="row">
                  <Icon name="plus" size={14} color="var(--text-3)" />
                  <span className="tile" style={{ fontSize: 18 }}>
                    {c}
                  </span>
                </span>
              ))}
            <span className="muted" style={{ marginLeft: 'auto', fontSize: 12 }}>
              {info.strokes} trazos
              {info.grade ? ` · ${info.grade <= 6 ? `${info.grade}.º de primaria` : info.grade === 8 ? 'jōyō secundaria' : 'jinmeiyō'}` : ''}
            </span>
          </div>
        </>
      )}
    </div>
  );
  const yourWords = (
    <section className="col" style={{ gap: 4 }}>
      <Eyebrow>Tus palabras</Eyebrow>
      {words.length === 0 && <p className="faint" style={{ fontSize: 13, padding: '8px 0' }}>Aún no tienes palabras con este kanji.</p>}
      {words.map((w) => (
        <a key={w.id} className="list-link" href={href(`/entrada/${w.id}`)}>
          <Furigana text={w.text} size={18} />
          <span className="m">{w.meanings[0]}</span>
        </a>
      ))}
    </section>
  );
  const lookalikes = info?.lookalikes?.length ? (
    <div className="row wrap" style={{ gap: 12 }}>
      <Eyebrow>Se parece a</Eyebrow>
      {info.lookalikes.map((l) => (
        <a key={l.char} href={href(`/kanji/${l.char}`)} className="row" style={{ height: 40, padding: '0 12px', borderRadius: 10, background: 'var(--vermilion-soft)', gap: 8 }}>
          <span className="serif" style={{ fontSize: 22 }}>
            {l.char}
          </span>
          <span style={{ fontSize: 13, color: 'var(--vermilion-dark)' }}>{l.meaning}</span>
        </a>
      ))}
    </div>
  ) : null;
  const ownLink = own && (
    <a className="muted" style={{ fontSize: 13 }} href={href(`/entrada/${own.id}`)}>
      Ver la entrada de {char}
    </a>
  );
  const title = `Kanji${own ? ` · ${STATUS_LABEL[own.status]}` : ''}`;

  if (phone)
    return (
      <div className="pg">
        <PageHeader onBack={() => goBack('/kanji')} title={title} right={practise} />
        <div className="pg-body">
          {strokes}
          {facts}
          {yourWords}
          {lookalikes}
          {ownLink}
        </div>
      </div>
    );
  return (
    <div className="pg">
      <div className="pg-body">
        <div className="pg-title-row">
          <span className="pg-crumb">
            <a href={href('/kanji')}>Kanji</a> · {char}
            {own ? ` · ${STATUS_LABEL[own.status]}` : ''}
          </span>
          {practise}
        </div>
        <div className="two-col">
          <div className="col sticky" style={{ gap: 18 }}>
            {strokes}
          </div>
          <div className="col" style={{ gap: 28 }}>
            {facts}
            {yourWords}
            {lookalikes}
            {ownLink}
          </div>
        </div>
      </div>
    </div>
  );
}
