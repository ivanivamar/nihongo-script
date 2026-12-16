# Nihongo Script: notes for coding agents

The app is in `app/`: Vite + React 19 + TypeScript, plain CSS, Capacitor for Android. No Expo, no React Native.

```bash
cd app
npm run dev        # web, http://localhost:5173
npm run build      # tsc -b && vite build → app/dist
npm run lint       # oxlint
npm run android    # build, copy into app/android and open Android Studio
npm run data       # rebuild the dictionary packs in app/public/data
```

Run `npx tsc -b` and `npm run lint` before declaring a task done.

- Routes are hash routes (`#/entrada/e1`), parsed in `src/router.ts`; `src/App.tsx` maps them to pages in `src/pages/`.
- Desktop (≥768 px) pages sit under the top bar and use the full width; phone pages have their own header. `useIsPhone()` in `src/lib/viewport.ts`.
- Colours and sizes are CSS variables in `src/styles/tokens.css`. Light theme only, Spanish UI, readings in kana only (no romaji).
- `app/android` is committed and edited by hand (signing, the NihongoAuth plugin, icons). `npx cap sync android` only copies the web build and plugin list into it.
- Data lives in Firestore (`users/{uid}/…`) through `src/lib/sync`; the device copy is in IndexedDB (`src/lib/idbStorage.ts`).
