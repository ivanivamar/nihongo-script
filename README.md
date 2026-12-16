# Nihongo Script

A personal Japanese class notebook for Android and web: capture what you write or type in class, turn it into study entries, review them with spaced repetition. Interface in Spanish, readings in kana only, light theme only.

Built from the design canvas (Nihongo Script) and the two project docs: *product spec* and *design handoff*.

- **Web:** https://nihongo-script.web.app (Firebase Hosting)
- **Android:** the newest APK is on this repository's **Releases** page

## Run it

```bash
cd app
npm install
npm run dev        # http://localhost:5173 (desktop layout from 768 px wide)
npm run build      # app/dist
npm run lint
npm run android    # build, sync into app/android and open Android Studio
npm run data       # rebuild the dictionary packs in app/public/data (see below)
```

Stack: Vite + React 19 + TypeScript, plain CSS with the design's tokens, Zustand persisted to IndexedDB, `ts-fsrs` for scheduling, Firebase Auth + Firestore for the account, Capacitor 8 for the Android app. Fonts (Noto Sans JP / Noto Serif JP) are bundled.

## Layout

```
app/
  src/App.tsx          route → page
  src/router.ts        hash routes (#/entrada/e1?x=1)
  src/shell/           desktop top bar, phone tab bar
  src/pages/           one folder per area: home, workspace, entry, kanji, lessons, add (Teclear),
                       review (Repasar), inbox (Bandeja), table (Tabla), reader (Lector), progress,
                       sheets (Hoja de estudio, Hoja de práctica), class (modo clase, fin, repaso de la clase),
                       practice (Practicar, Escritura, Leer frases), settings
  src/components/      Furigana, Ink (DrawPad), StrokeOrder, EntryDetail, ExplainSheet, SectionDialog, Modal, Menu, ui
  src/data/            types, store (Zustand), dictionary, seed
  src/lib/             srs, conjugate, deinflect, counters, tokenize, furigana, recognize (handwriting), strokes,
                       writingCheck, mastery, gemini, search, firebase, sync/ (local-first sync engine)
  src/styles/          tokens.css (colours, type), base, ui, components, page
  public/data/         dictionary, kanji and stroke packs (loaded on demand)
  scripts/data/        builds those packs
  android/             Capacitor Android project (committed; NihongoAuthPlugin.java does Google sign-in)
firebase.json          Hosting (app/dist) and Firestore rules
.github/workflows/     android.yml (APK → Releases), firebase.yml (web → Hosting, rules)
signing/               your Android release key (ignored by git; back it up)
```

## Dictionary and handwriting data

`app/public/data` holds the packs built by `app/scripts/data`:

| Pack | Source | Built by |
| --- | --- | --- |
| `kanji.json` | KANJIDIC2 (Spanish meanings, English fallback), 2,999 jōyō + jinmeiyō kanji, with KanjiVG parts and computed look-alikes | `npm run data:kanji` |
| `strokes-0…15.json` | KanjiVG stroke paths for those kanji plus kana, loaded per shard on demand | `npm run data:kanji` |
| `kvg-features.json` | Resampled strokes for the on-device recognizer | `npm run data:kanji` |
| `words.json` | JMdict: common words plus every entry with a Spanish gloss | `npm run data:words` (downloads `JMdict.gz` from EDRDG into `app/.cache`) |

## Account and sync

The app needs a Google account: until you sign in, every screen shows the sign-in page. Notebooks, lessons, entries, review cards, classes, review history and settings sync between the phone and the web through Firestore (`users/{uid}/…`, protected by `firestore.rules`). A copy is kept on the device for speed. Signing out clears the device's copy; the data stays in the account. The Gemini key never leaves the device.

The Firebase web config in `app/src/lib/firebaseConfig.ts` is not a secret (Firebase says to keep it in code; access is controlled by the rules). GitHub's secret scanning flags the `apiKey` anyway; that alert is a false positive.

Google sign-in: on the web it's a popup; in the Android app the account comes from Android (Credential Manager, `NihongoAuthPlugin.java`) and is handed to Firebase. Android checks the app by package `app.nihongoscript` + the SHA-1 of the signing key, so that SHA-1 must be registered in Firebase.

## Deploys (GitHub Actions)

**Web → Firebase Hosting** (`.github/workflows/firebase.yml`): on every push to `main` that touches `app/` it lints, builds and deploys `app/dist`; when `firestore.rules` changes it deploys the rules. Needs one secret:

- `FIREBASE_SERVICE_ACCOUNT`: JSON key of a service account in the `nihongo-script` project with the roles *Firebase Hosting Admin*, *Firebase Rules Admin* and *API Keys Viewer* (Google Cloud console › IAM › Service accounts › Create, then Keys › Add key › JSON).

**Android APK → Releases** (`.github/workflows/android.yml`): on every push to `main` that touches `app/` it builds the web app, copies it into `app/android`, builds a release APK signed with your key and publishes it on the Releases page (tag `android-N`, marked as the latest). Needs five secrets (already set up for the old build):

- `GOOGLE_SERVICES_JSON`: the whole contents of `google-services.json` (Firebase › Project settings › Android app `app.nihongoscript`)
- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`: from `signing/github-secrets.txt`

Every APK must be signed with the same key: Google sign-in checks it, and Android only installs an update over the app when it matches. Local builds (`npm run android`) use the same key through `signing/android-signing.properties`.

## Word splitting

`app/src/lib/tokenize.ts` splits Japanese lines into words for press-and-hold lookups, furigana and the Reader. At each kanji it takes the longest of: a dictionary word or one of your entries; a conjugated verb or い-adjective, unwound by the rules in `deinflect.ts` (働いた → 働く, 確認していません → 確認する) and checked against the word's class in JMdict; or a number with a counter from `counters.ts` (三年間 さんねんかん, 二人 ふたり). It's rule-based, so the occasional ambiguous split can still be wrong.

## Next steps

1. **Recognizer on real handwriting.** It's tuned on synthetic handwriting; try it in class and note misreads.
2. **Sync on real devices.** The sync engine is tested with simulated devices; it needs a first real run with your account on the phone and the web.

Data licences: JMdict and KANJIDIC2 © EDRDG, CC BY-SA 4.0; KanjiVG © Ulrich Apel, CC BY-SA 3.0. Attribution is shown in Ajustes.
