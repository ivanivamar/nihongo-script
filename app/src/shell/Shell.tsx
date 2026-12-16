import { useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { Icon, type IconName } from '@/components/Icon';
import { SyncBadge } from '@/components/Sync';
import { dueEntryIds, inboxEntries, useStore } from '@/data/store';
import { href, navigate, useRoute } from '@/router';
import { useIsPhone } from '@/lib/viewport';

const NAV: { path: string; label: string; count?: 'inbox' | 'due' }[] = [
  { path: '/', label: 'Cuadernos' },
  { path: '/bandeja', label: 'Bandeja', count: 'inbox' },
  { path: '/repaso', label: 'Repasar', count: 'due' },
  { path: '/tabla', label: 'Tabla' },
  { path: '/kanji', label: 'Kanji' },
  { path: '/lector', label: 'Lector' },
  { path: '/progreso', label: 'Progreso' },
];

const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Capturar', icon: 'pen' },
  { path: '/lecciones', label: 'Lecciones', icon: 'book' },
  { path: '/repasar', label: 'Repasar', icon: 'cards' },
  { path: '/buscar', label: 'Buscar', icon: 'search' },
];
const isTab = (p: string) => TABS.some((t) => t.path === p);

/**
 * Page frame. Desktop: the web top bar (wordmark, search, sections, sync, Añadir, Ajustes)
 * over a full-width page. Phone: the page, plus the bottom tabs on the four main areas.
 * `bare` pages (sign-in, class mode, print sheets) get no frame.
 */
export function Shell({ children, bare }: { children: ReactNode; bare?: boolean }) {
  const phone = useIsPhone();
  const { path } = useRoute();
  if (bare) return <>{children}</>;
  if (phone)
    return (
      <div className={isTab(path) ? 'phone with-tabs' : 'phone'}>
        <main className="page">{children}</main>
        {isTab(path) && <TabBar path={path} />}
      </div>
    );
  return (
    <div className="desktop">
      <TopBar path={path} />
      <main className="page">{children}</main>
    </div>
  );
}

function TopBar({ path }: { path: string }) {
  const { inbox, due } = useStore(useShallow((s) => ({ inbox: inboxEntries(s).length, due: dueEntryIds(s).length })));
  const { query } = useRoute();
  const [draft, setDraft] = useState(query.get('q') ?? '');
  const onWorkspace = path === '/';
  return (
    <header className="topbar" data-print-hide>
      <a href={href('/')} className="wordmark">
        日本語<span>·</span>Script
      </a>
      <form
        className="topbar-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          navigate('/', { q: draft.trim() || undefined });
        }}
      >
        <Icon name="search" size={16} />
        <input
          aria-label="Buscar"
          placeholder="Buscar en japonés o español"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            // On the workspace the list filters as you type.
            if (onWorkspace) window.history.replaceState(null, '', href('/', { ...Object.fromEntries(query), q: e.target.value || undefined }));
            if (onWorkspace) window.dispatchEvent(new HashChangeEvent('hashchange'));
          }}
        />
      </form>
      <nav aria-label="Secciones" className="topbar-nav">
        {NAV.map((n) => {
          const current = n.path === '/' ? path === '/' : path.startsWith(n.path);
          const count = n.count === 'inbox' ? inbox : n.count === 'due' ? due : 0;
          return (
            <a key={n.path} href={href(n.path)} aria-current={current ? 'page' : undefined}>
              {n.label}
              {count ? <small className={n.count === 'inbox' ? 'alert' : undefined}>{count}</small> : null}
            </a>
          );
        })}
      </nav>
      <span className="topbar-sync">
        <SyncBadge />
      </span>
      <a href={href('/teclear')} className="chip">
        <Icon name="plus" size={14} />
        Añadir
      </a>
      <a href={href('/ajustes')} className="icon-btn" aria-label="Ajustes" title="Ajustes" aria-current={path === '/ajustes' ? 'page' : undefined}>
        <Icon name="settings" size={18} />
      </a>
    </header>
  );
}

/** The design's bottom navigation: four areas, a vermilion bar under the current one. */
function TabBar({ path }: { path: string }) {
  return (
    <nav className="tabbar" aria-label="Principal">
      {TABS.map((t) => {
        const on = t.path === path;
        return (
          <a key={t.path} href={href(t.path)} aria-current={on ? 'page' : undefined}>
            <Icon name={t.icon} size={22} strokeWidth={on ? 1.3 : 1.2} />
            <span>{t.label}</span>
            <i />
          </a>
        );
      })}
    </nav>
  );
}
