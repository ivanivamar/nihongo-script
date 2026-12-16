/**
 * Data packs (dictionary, kanji, stroke shards, recognizer templates) live in public/data/
 * and are fetched on first use, so they never weigh down the app's JavaScript. The browser
 * caches them; in the Android app they're files inside the APK.
 */
const cache = new Map<string, Promise<unknown>>();

export function loadPack<T>(name: string): Promise<T> {
  if (!cache.has(name)) {
    const p = fetch(`${import.meta.env.BASE_URL}data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`No se pudo cargar ${name}.json (${r.status})`);
      return r.json();
    });
    // A failed load can be retried later (no connection at that moment).
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return cache.get(name) as Promise<T>;
}
