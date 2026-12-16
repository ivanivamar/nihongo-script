import { useState } from 'react';

import { signIn } from '@/lib/sync';
import './signin.css';

/** Sign-in gate (SignIn / SignInWeb artboards): Google only; shown until someone is signed in. */
export function SignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      // Web: the popup closed early. Android: the native plugin already explains what went wrong.
      setError(/auth\/popup-closed-by-user|auth\/cancelled-popup-request/.test(msg) ? 'Has cerrado la ventana de Google antes de terminar.' : msg.replace(/^Firebase: /, ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="signin">
      <section className="signin-art grid-paper">
        <div className="signin-brand">
          <Seal />
          <span className="signin-wordmark">
            日本語<span>·</span>Script
          </span>
        </div>
        <div className="signin-vertical" aria-label="毎日、少しずつ。 cada día, poco a poco">
          <span className="latin" aria-hidden="true">
            cada día, poco a poco
          </span>
          <span className="ja" lang="ja" aria-hidden="true">
            毎日、少しずつ。
          </span>
        </div>
        <p className="signin-tagline">Tu cuaderno de clase de japonés</p>
        <div className="signin-card">
          <p>Tu cuaderno de clase de japonés.</p>
          <ul>
            <li>
              <span aria-hidden="true">書</span>Escribe a mano en clase, en el móvil.
            </li>
            <li>
              <span aria-hidden="true">整</span>Ordena y repasa la lección en el ordenador.
            </li>
            <li>
              <span aria-hidden="true">復</span>Repite lo que te cuesta, cuando toca.
            </li>
          </ul>
        </div>
      </section>
      <main className="signin-main">
        <div className="signin-form">
          <div className="signin-head">
            <h1>Entrar</h1>
            <p>Usa la misma cuenta que en el móvil.</p>
          </div>
          <button type="button" className="btn secondary block google" onClick={go} disabled={busy}>
            {busy ? <span className="spinner" aria-label="Entrando" /> : <GoogleMark />}
            Continuar con Google
          </button>
          {error && (
            <div role="alert" className="signin-error">
              {error}
            </div>
          )}
          <p className="signin-note">Sin contraseñas: entras con tu cuenta de Google.</p>
        </div>
        <p className="signin-foot">Uso personal · sin compartir</p>
      </main>
    </div>
  );
}

/** The 書 seal: vermilion tile, slightly turned, with a paper gap and a thin outer ring. */
export function Seal({ size = 56 }: { size?: number }) {
  return (
    <span className="seal" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.6 }}>
      書
    </span>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.7 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
