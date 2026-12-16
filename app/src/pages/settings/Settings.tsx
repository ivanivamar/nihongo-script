import { useState, type ReactNode } from 'react';

import { SyncBadge, SyncErrorDetail } from '@/components/Sync';
import { Button, Chip, Eyebrow, PageHeader, Toggle } from '@/components/ui';
import { dictionarySource, hasSpanish, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Settings as SettingsT } from '@/data/types';
import { signOut, useAuthUser } from '@/lib/sync';
import { useIsPhone } from '@/lib/viewport';
import { goBack } from '@/router';

/** Settings: account and sync, level, furigana, review limit, Gemini key, dictionary, notebook. */
export function Settings() {
  useDictionary();
  const phone = useIsPhone();
  const user = useAuthUser();
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const notebook = useStore((s) => s.notebooks[0]);
  const [key, setKey] = useState(settings.geminiKey ?? '');
  const [model, setModel] = useState(settings.geminiModel);

  const account = (
    <Group title="Cuenta y sincronización">
      {user && (
        <>
          <p style={{ fontSize: 15 }}>{user.email ?? user.displayName}</p>
          <SyncBadge />
          <SyncErrorDetail />
          <p className="faint" style={{ fontSize: 12, lineHeight: 1.5 }}>
            Tus cuadernos, entradas y repasos se sincronizan entre el móvil y el ordenador. La clave de Gemini se queda solo en este dispositivo.
          </p>
          <Button label="Cerrar sesión" onClick={() => signOut()} />
          <p className="faint" style={{ fontSize: 12 }}>
            Al cerrar sesión se borra la copia de este dispositivo; tus datos siguen en la cuenta.
          </p>
        </>
      )}
    </Group>
  );
  const level = (
    <Group title="Nivel">
      <div className="row wrap" style={{ gap: 6 }}>
        {(['N5', 'N4', 'N3', 'N2', 'N1'] as SettingsT['level'][]).map((l) => (
          <Chip key={l} label={l} selected={settings.level === l} onClick={() => setSettings({ level: l })} />
        ))}
      </div>
      <p className="faint" style={{ fontSize: 12 }}>
        Las explicaciones y ejemplos se ajustan a este nivel.
      </p>
    </Group>
  );
  const furigana = (
    <Group title="Furigana">
      <div className="row wrap" style={{ gap: 6 }}>
        <Chip label="Siempre" selected={settings.furigana === 'always'} onClick={() => setSettings({ furigana: 'always' })} />
        <Chip label="Solo kanji que no sabes" selected={settings.furigana === 'unknown'} onClick={() => setSettings({ furigana: 'unknown' })} />
        <Chip label="Nunca" selected={settings.furigana === 'never'} onClick={() => setSettings({ furigana: 'never' })} />
      </div>
      <label className="row" style={{ justifyContent: 'space-between', minHeight: 44 }}>
        <span style={{ fontSize: 15 }}>Ocultar lecturas en clase</span>
        <Toggle label="Ocultar lecturas en clase" value={settings.hideReadingsInClass} onChange={(v) => setSettings({ hideReadingsInClass: v })} />
      </label>
    </Group>
  );
  const review = (
    <Group title="Repaso">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span style={{ fontSize: 15 }}>Límite diario de tarjetas</span>
        <div className="row" style={{ gap: 6 }}>
          {[20, 50, 100].map((n) => (
            <Chip key={n} label={String(n)} selected={settings.dailyLimit === n} onClick={() => setSettings({ dailyLimit: n })} />
          ))}
        </div>
      </div>
    </Group>
  );
  const ai = (
    <Group title="Explicaciones con IA (Gemini)">
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>
        Usa tu propia clave del nivel gratuito de Gemini. Se guarda solo en este dispositivo y se envía únicamente a Google al pedir una explicación.
      </p>
      <form
        className="col"
        style={{ gap: 10 }}
        onSubmit={(e) => {
          e.preventDefault();
          setSettings({ geminiKey: key.trim() || undefined, geminiModel: model.trim() || 'gemini-2.5-flash' });
        }}
      >
        <input className="field" type="password" aria-label="Clave de la API de Gemini" placeholder="Clave de la API" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
        <input className="field" aria-label="Modelo de Gemini" value={model} onChange={(e) => setModel(e.target.value)} autoCapitalize="none" spellCheck={false} />
        <button type="submit" className="btn primary">
          Guardar
        </button>
      </form>
    </Group>
  );
  const dictionary = (
    <Group title="Diccionario">
      <p style={{ fontSize: 14 }}>{dictionarySource()}</p>
      {!hasSpanish() && (
        <p className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>
          Este paquete solo trae significados en inglés. Para los significados en español de JMdict, ejecuta «npm run data:words» en la carpeta app.
        </p>
      )}
      <p className="faint" style={{ fontSize: 12 }}>
        Kanji: KANJIDIC2 con significados en español · trazos: KanjiVG · reconocimiento de escritura en el dispositivo.
      </p>
    </Group>
  );
  const notebookGroup = <Group title="Cuaderno">{notebook && <p style={{ fontSize: 15 }}>{notebook.name}</p>}</Group>;
  const credits = (
    <p className="faint" style={{ fontSize: 11, lineHeight: 1.5 }}>
      Datos: JMdict y KANJIDIC2 © EDRDG (CC BY-SA 4.0), KanjiVG © Ulrich Apel (CC BY-SA 3.0).
    </p>
  );

  if (phone)
    return (
      <div className="pg">
        <PageHeader title="Ajustes" onBack={() => goBack('/')} />
        <div className="pg-body" style={{ gap: 24 }}>
          {account}
          {level}
          {furigana}
          {review}
          {ai}
          {dictionary}
          {notebookGroup}
          {credits}
        </div>
      </div>
    );

  // Desktop: groups as cards in three columns across the page.
  return (
    <div className="pg">
      <div className="pg-body" style={{ gap: 24 }}>
        <h1 className="title">Ajustes</h1>
        <div className="settings-grid">
          <div className="col" style={{ gap: 20 }}>
            {account}
            {notebookGroup}
          </div>
          <div className="col" style={{ gap: 20 }}>
            {level}
            {furigana}
            {review}
          </div>
          <div className="col" style={{ gap: 20 }}>
            {ai}
            {dictionary}
          </div>
        </div>
        {credits}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      <Eyebrow>{title}</Eyebrow>
      {children}
    </section>
  );
}
