/**
 * Hash routes, as in Pelagic: #/entrada/<id>, #/kanji/<char>, #/leer?ids=a,b …
 * Hash URLs work the same on Firebase Hosting and inside the Android app (no server rewrites).
 */
import { useSyncExternalStore } from 'react';

export type Route = { path: string; parts: string[]; query: URLSearchParams };

function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [p, q = ''] = raw.split('?');
  const parts = p
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  return { path: '/' + parts.join('/'), parts, query: new URLSearchParams(q) };
}

let cached: { hash: string; route: Route } | null = null;
function get(): Route {
  const h = window.location.hash;
  if (cached?.hash !== h) cached = { hash: h, route: parse(h) };
  return cached.route;
}
const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, get, get);
}

type Params = Record<string, string | number | undefined | null>;

/** "#/entrada/e1?x=1" from a path and optional query values. */
export function href(path: string, params?: Params): string {
  const segs = path
    .split('/')
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
    .join('/');
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const qs = q.toString();
  return `#/${segs}${qs ? '?' + qs : ''}`;
}

// Steps taken inside the app, so "back" knows whether there's a page of ours to go back to.
let depth = 0;

export function navigate(path: string, params?: Params) {
  depth++;
  window.location.hash = href(path, params);
  window.scrollTo(0, 0);
}

/** Replace the current entry (no new history step). */
export function replace(path: string, params?: Params) {
  history.replaceState(null, '', href(path, params));
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Back, or `fallback` when the page was opened directly (a link, a reload). */
export function goBack(fallback = '/') {
  if (depth > 0) {
    depth--;
    history.back();
  } else replace(fallback);
}
