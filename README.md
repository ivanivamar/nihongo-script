# Nihongo Script

A personal Japanese class notebook for Android and web: capture what you write or type in class, turn it into study entries, review them with spaced repetition. Interface in Spanish, readings in kana only, light theme only.

Built from the design canvas (Nihongo Script, 53 artboards) and the two project docs: *product spec* and *design handoff*.

## Run it

```bash
npm install
npm run web        # browser (desktop layout above 1024 px wide)
npm run android    # needs a development build or an emulator
npm run typecheck
npm run build:web  # static export to dist/
npm run data       # rebuild the dictionary packs in assets/data (see below)
```

## Dictionary and handwriting data

`assets/data` holds offline packs built by `scripts/data`:

| Pack | Source | Built by |
| --- | --- | --- |
| `kanji.json` | KANJIDIC2 (Spanish meanings, English fallback), 2,999 jōyō + jinmeiyō kanji, with KanjiVG parts and computed look-alikes | `npm run data:kanji` |
| `strokes-0…15.json` | KanjiVG stroke paths for those kanji plus kana, loaded per shard on demand | `npm run data:kanji` |
| `kvg-features.json` | Resampled strokes for the on-device recognizer | `npm run data:kanji` |
| `words.json` | JMdict: common words plus every entry with a Spanish gloss | `npm run data:words` |

**The `words.json` shipped now is interim**: 22,448 common entries from a 2020 English-only JMdict copy (the sandbox this was built in couldn't reach EDRDG). Run `npm run data:words` on your machine: it downloads the official multilingual `JMdict.gz` from EDRDG and rebuilds the pack with Spanish glosses (English where Spanish is missing). Ajustes shows which pack is loaded. The packs load lazily after start-up; a small curated starter list answers until then.

## Sync (Firebase)

The app needs a Google account: until you sign in, every screen shows the sign-in page. Notebooks, lessons, entries, review cards, classes, review history and settings sync between the phone and the web through Firestore (`users/{uid}/…`). A copy is kept on the device for speed, and short connection drops are queued and pushed when it returns. Signing out clears the device's copy; the data stays in the account. If the same entry was edited on two devices before they could sync, the entry shows "cambió en dos sitios" and you choose which version stays. The Gemini key never leaves the device.

One-time setup in the Firebase console (project `nihongo-script`):

1. **Security rules.** Firestore › Rules: paste `firestore.rules` and publish (or `npx firebase-tools deploy --only firestore:rules`). Until then Firestore uses whatever rules the project was created with.
2. **Web.** Nothing else: Google sign-in uses a popup, and `localhost` is an authorised domain by default. If you host the web app somewhere, add that domain under Authentication › Settings › Authorised domains.
3. **Android:** see *Android APK* below; the build takes the Web client ID from `google-services.json` by itself.

On first sign-in the home screen waits for the account's notebooks before offering to create one.

Stack: Expo SDK 58 + Expo Router (one codebase for Android and web), Zustand persisted to AsyncStorage (works offline), `ts-fsrs` for scheduling, `react-native-svg` for ink and icons, `expo-speech` for audio. Fonts: Noto Sans JP / Noto Serif JP, bundled on Android and loaded from Google Fonts on web.

## What's in this first build

| Area | Screens | Notes |
| --- | --- | --- |
| Capture (phone) | First launch, Capturar home (due count, Clase / Teclear, class-in-progress card, last captures) | "Probar con una lección de ejemplo" loads the handoff's sample N3 content |
| Keyboard capture | Teclear | Spanish → Japanese reverse lookup ("comer" → 食べる), type picker, saves to today's lesson, duplicate merge |
| Class mode | Empezar la clase, Siguiente sección, notepad, Fin de la clase | **Handwriting recognition** on the device (KanjiVG stroke matching, Android and web): a written word converts after a pause, uncertain characters get the dashed red underline with alternatives, Redibujar and Después (inbox). Sections with suggestions, ruled page, readings hidden, press-and-hold lookup (marks the line, goes to review), learned-today dashed underline, marker → Explicar, lasso select, eraser, doubt mark, undo, typed lines, "Oído" kana bar in conversation sections, ink kept per line; end-of-class summary with reading cards, detected grammar, rename / reorder / merge / delete sections |
| AI explanations | Explain sheet | Gemini API with your own key (Ajustes); offline → queued and retried at startup; failure → retry, retry later, dictionary fallback |
| Entries | Entry detail, Kanji detail | **Animated stroke order** (KanjiVG), KANJIDIC2 readings and meanings, radical, components, your words, look-alikes; furigana, audio, ink thumbnail, tabs (Kanji, Conjugación, Ejemplos, Notas), rule-based conjugation table, AI marker with lock, edit / delete, unsure toggle |
| Review | Session (phone + web), summary, nothing due | FSRS with real next-interval hints; web: Space flips, 1–4 grade, R listens, W writes, Esc leaves; "Otra vez" cards come back at the end |
| Practice | Practicar hub, Escritura, Leer frases | Filters (Todo, lección, semana, dudas); writing practice that checks **stroke count, order and direction** against KanjiVG and highlights the stroke; reading practice without furigana where press-and-hold counts as help (No pude / Con ayuda / Sin ayuda) |
| Organize | Lecciones, Lección, Buscar | Lesson list and page with unsure filter; search over kana, kanji, Spanish, notes and examples |
| Web | Workspace (three panes), Bandeja, Hoja de estudio | Notebooks / collections, entry table, full detail side by side, J/K navigation; inbox with original ink, candidates, keyboard shortcuts (Enter, 1–9, E, M, Supr); printable study sheet with furigana toggle |
| Kanji | Mapa de kanji (phone), Muro de kanji (web) | Every kanji met, coloured nuevo / aprendiendo / bien / dominado from FSRS stability; group by radical (Spanish names) or school grade; hover card on web |
| Bulk editing | Tabla | Filters (tipo, lección, etiqueta, estado), multi-select with Shift-click ranges, tag, move to lesson, merge, delete with confirmation, click-to-edit text / reading / meaning |
| Reading | Lector | Paste a text; saved words underlined, new ones marked; add one or all to the latest lesson with the sentence as example; furigana toggle |
| Stats | Progreso | Words and kanji learned, 30-day accuracy (chart or table), streaks, kyōiku kanji per school grade |
| Printing | Hoja de práctica | Kanji of a lesson in a grid with 0/3/6 tracing characters, cross or diagonal guides, readings; print or save as PDF from the browser |
| Settings | Ajustes | Level, furigana, hidden readings in class, daily limit, Gemini key and model, wipe data |

## Android APK (GitHub Actions)

`.github/workflows/android.yml` builds an installable APK on every push to `main` (and by hand from Actions › Android APK › Run workflow). It generates the Android project with `expo prebuild`, builds a release APK for arm64 phones, signs it with your key, and publishes it on the repository's **Releases** page (tag `build-N`, marked as the latest), so you can download the newest APK straight from the phone.

One-time setup:

1. **Your signing key** is in `signing/` (ignored by git; back it up). Every APK must be signed with the same key: Google sign-in checks it, and Android only installs an update over the app when it matches.
2. **Firebase › Project settings › Add app › Android**: package `app.nihongoscript`, and the SHA-1 from `signing/github-secrets.txt`. Download `google-services.json`.
3. **GitHub › Settings › Secrets and variables › Actions › New repository secret**, five of them:
   - `GOOGLE_SERVICES_JSON`: the whole contents of `google-services.json`
   - `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`: copy them from `signing/github-secrets.txt`
4. Push. The build takes about 15–25 minutes the first time (Gradle caches after that). On the phone, open the latest release, download the APK, and allow installing from that source.

`plugins/withReleaseSigning.js` is what makes the release build use your key: it reads the four `ANDROID_*` values from the environment, so the key never lives in the repository.

## Word splitting

`src/lib/tokenize.ts` splits Japanese lines into words for press-and-hold lookups, furigana and the Reader. At each kanji it takes the longest of: a dictionary word or one of your entries; a conjugated verb or い-adjective, unwound by the rules in `src/lib/deinflect.ts` (働いた → 働く, 確認していません → 確認する, 書かせられなかった → 書く) and checked against the word's class in JMdict; or a number with a counter from `src/lib/counters.ts` (三年間 さんねんかん, 十個 じゅっこ, 二人 ふたり). Conjugated words get their own reading (はたらいた) and are saved in dictionary form. It's rule-based, not a statistical analyser like kuromoji, so the occasional ambiguous split can still be wrong.

## Not done yet (next steps, in order)

1. **Recognizer on real handwriting.** It's tuned on synthetic handwriting (99% top-1 on kyōiku kanji, 100% top-3; kana top-3 100%, top-1 lower because か/カ-style pairs look identical and context decides). Try it in class and note misreads; Google ML Kit Digital Ink can replace it later through `setRecognizer` (needs a native module and a development build).
2. **Sync on real devices.** The sync engine is tested with two simulated devices (`SyncEngine` with an in-memory remote); the Firestore connection itself still needs a first real run with your account (see Sync above).

## Layout

```
src/app/            routes (Expo Router)
  (tabs)/           Capturar, Lecciones, Repasar, Buscar (bottom nav on phone; hidden on wide web)
  clase/            class mode: empezar, seccion (dialogs), index (notepad), fin
  entrada/[id]  kanji/[char]  leccion/[id]  hoja/[id]
  teclear  repaso  escritura  leer  bandeja  ajustes
  kanji/index  tabla  lector  progreso  hoja-practica
  repaso-clase/[id]  web class review (ClassWeb): the class notebook with the selected line beside it
scripts/data/       builds the dictionary, kanji and stroke packs into assets/data
src/components/     Furigana, Ink (DrawPad, InkThumb), EntryRow, EntryDetail, Workspace, WebShell, ExplainSheet, SectionDialog, SignIn (gate), Sync, ui
src/data/           types, store (Zustand + persistence), dictionary, seed
src/lib/            srs (FSRS), conjugate, furigana, tokenize, recognizer + recognize (KanjiVG matcher), strokes, writingCheck, mastery, gemini, search, format
src/lib/sync/       engine (local-first sync, conflict rules), Firestore adapter, auth + status hooks
src/theme/          colours and type from the design: washi #FAF9F6, sumi #1A1A18, bermellón #B3412A
```

Data licences: JMdict and KANJIDIC2 © EDRDG, CC BY-SA 4.0; KanjiVG © Ulrich Apel, CC BY-SA 3.0. Attribution is shown in Ajustes.
