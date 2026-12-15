# Nihongo Script — product spec

Dec 15, 2026 · @Ivan

## Vision and principles

Nihongo Script is a pocket notebook for Japanese class: anything you write with your finger or type becomes a clean, enriched study entry. The phone is for fast capture; the desktop/web app is for reviewing, editing and studying on a big screen.

**Who it is for:** an adult learner in a regular class at JLPT N3 / CEFR B1, using an Android phone and a computer, who meets new words, kanji and grammar in class and wants to keep them with their context.

**Principles**

- **Capture in seconds.** Open, write, save. Enrichment happens afterwards, in the background.
- **Nothing is lost.** The original handwriting is kept beside the recognized text.
- **Your notes first.** Dictionary and AI data enrich what you saved; they never replace your context (lesson, date, the teacher's example).
- **Same features everywhere, different layouts.** Phone layouts are tuned for capture and short reviews; desktop layouts for reviewing, bulk editing and class prep.
- **Offline first.** Classrooms often have weak Wi-Fi; everything works offline and syncs later.

## Core concepts

Everything you jot down is an **entry**. Entries live in **lessons** inside **notebooks**, and the app links related entries automatically.

| Entry type | Example | What the app adds |
| --- | --- | --- |
| Word | 食べる | Reading, meanings, part of speech, verb group, conjugations, pitch accent, audio, JLPT level |
| Kanji | 食 | On/kun readings, meanings, stroke count, animated stroke order, radical and components, your words that use it |
| Phrase or sentence | 日本に行ったことがあります | Furigana, word-by-word breakdown, translation, grammar points detected |
| Grammar point | 〜たことがある | Meaning, how to form it, politeness level, nuance vs similar patterns, examples |
| Set expression | よろしくお願いします | When and with whom to use it, formality |
| Free note | "Teacher says this is Kansai dialect" | Attached to an entry or a lesson |

**Other building blocks**

- **Notebook:** a course or textbook ("Wednesday class", "Genki I").
- **Lesson:** one class session with date, chapter and topic. Captures go to today's lesson by default.
- **Tags:** your own, plus automatic ones (JLPT level, part of speech, verb group, keigo).
- **Source capture:** the original ink strokes, always kept.
- **Links:** a word links to its kanji; a sentence to its words and grammar; a kanji to every saved word that uses it.
- **Review state:** spaced-repetition data per card (due date, difficulty, history).

**Fields on every entry:** original input, recognized text, reading (kana), meanings, your notes, examples (dictionary, AI, yours, the teacher's), lesson, tags, status (new / learning / known), recognition confidence, created and edited dates.

## Capture on the phone

The home screen is a capture bar: one tap opens the drawing canvas or the keyboard, and the entry saves straight into today's lesson.

**Input modes**

1. **Handwriting canvas.** Full-width area for finger or stylus. Write one kanji, a word or a whole line. Undo stroke, eraser, clear, optional square grid guide. A candidate bar above the canvas updates as you write, like a phone keyboard's.
2. **Keyboard.** The system Japanese keyboard (romaji or flick kana), plus reverse lookup: type "comer" and pick 食べる.
3. **Share sheet and paste.** Send text from any app (browser, chat, a PDF) into the app.

**Quick-capture extras**

- **Class mode:** a full-screen canvas that stays open during class, saves each item with a timestamp and enriches in the background, so you never leave the page.
- **Batch capture:** write several items in a row now, confirm the recognition later.
- **"Unsure" flag:** for things you may have misheard, collected in a list to ask the teacher.
- **Quick note:** attach the teacher's example or a comment to any capture.
- **Shortcuts:** home-screen and lock-screen widget, app icon long-press, and a share target, all opening straight into capture.

## Handwriting recognition

Strokes are recognized on the device while you write and shown as ranked candidates; one tap confirms, and the ink is always kept.

**How it works**

1. **Record strokes, not pixels.** Each stroke is saved as a sequence of points with timing. Stroke order and direction are strong signals for kanji, so this beats recognizing a picture.
2. **On-device model.** An online handwriting recognizer with a Japanese model returns ranked candidates for single characters or a whole line, offline.
3. **Candidate bar.** Shows the top candidates; tap to accept, long-press to preview the meaning before choosing.
4. **Context re-ranking.** Candidates that form real dictionary words, or match this lesson's vocabulary, move up.
5. **Fallbacks.** If it can't find the character: search by components (pick 氵 + 青 → 清), search by reading, or save the ink as "unrecognized" and fix it later on desktop.

**Learner-friendly details**

- **Look-alike guard:** a kana/kanji toggle and smart hints for shapes that collide (カ/力, ロ/口, ニ/二, エ/工, ソ/ン, シ/ツ).
- **Confidence shown:** low-confidence results are flagged and collected for review.
- **Stroke-order feedback (optional):** compares your strokes with the correct order and direction. Off during class capture, on in writing practice.
- **Tolerant of messy writing:** you can write fast and rough in class; the candidate list and fallbacks absorb the mess.

## Automatic enrichment

Each saved entry is filled from open dictionary data first and an AI model second: dictionaries supply the facts, the AI supplies explanations and examples at your level.

| What | Source | How it's shown |
| --- | --- | --- |
| Readings and furigana | JMdict + a tokenizer (kuromoji or Sudachi) | Furigana in kana over every kanji; hidden on kanji you know |
| Meanings | JMdict Spanish meanings, English where Spanish is missing | Numbered senses, most common first |
| Part of speech, verb group, conjugations | JMdict + conjugation rules | Conjugation table: polite, past, te-form, potential, passive, causative… |
| Kanji details | KANJIDIC2, KanjiVG | Readings, meaning, stroke count, animated stroke order, radical, components, grade/JLPT |
| Example sentences | Tatoeba + AI | 3–5 examples at your level, with translation and audio |
| Grammar explanation | AI, at your declared level | Formation, meaning, nuance, common mistakes, comparison with similar patterns |
| Pitch accent | Open pitch-accent datasets | Pitch line over the word |
| Audio | On-device Japanese text-to-speech | Play word or sentence, slow mode |
| Frequency and JLPT level | Frequency and JLPT lists | Badges on the entry |

**Smart extras**

- **Sentence breakdown:** tap any word in a saved sentence to look it up or save it as its own entry.
- **Explanations in your language and level:** Spanish, pitched at N3, avoiding kanji you haven't learned yet.
- **Confusables:** look-alike kanji (未/末, 待/持) and near-synonyms (見る/観る/診る) with the difference explained.
- **Mnemonics:** a suggested memory story for each kanji, editable.
- **Corrections:** for your own sentences (homework, practice), the app suggests a fix and explains why.
- **Trust controls:** every AI field is labelled, editable, and can be regenerated or locked.

## Organization and search

Entries organize themselves by lesson, type, level and links, so you rarely file anything by hand.

- **Lesson timeline:** each class is a page with everything captured that day, in order, plus your notes.
- **Smart collections:** This week, Unsure, Low-confidence recognition, Kanji I can't write yet, Due today, and one per JLPT level.
- **Tags:** your own plus automatic ones (verb group, i-/na-adjective, counters, keigo).
- **Kanji map:** every kanji you've met, grouped by radical or JLPT level, each showing the words of yours that use it.
- **Linked entries:** word ↔ kanji ↔ sentence ↔ grammar point, browsable from any entry.
- **Search anything:** kana, kanji, Spanish or English meaning, or draw a character; searches your notes and examples too. Filters for lesson, type, tag and status.
- **Duplicate merge:** saving 食べる twice merges into one entry that keeps both contexts and both lessons.

## Review and practice

A spaced-repetition queue (FSRS algorithm) schedules every entry, and practice goes beyond flashcards to writing, listening and building sentences.

| Mode | What you do | Best on |
| --- | --- | --- |
| Flashcards (SRS) | Japanese → meaning or the reverse; grade Again / Hard / Good / Easy | Phone |
| Writing practice | See meaning and reading → write the kanji; the app checks shape and stroke order | Phone, tablet |
| Reading | See a kanji word → type its reading | Both |
| Listening | Hear audio → pick or write what you heard | Phone |
| Sentence building | Reorder word tiles from your saved examples into a correct sentence | Both |
| Particle and grammar fill-in | Fill the gap in your own example sentences (に / で / を…) | Both |
| Conjugation drill | Verb + target form → write the form | Both |
| Pre-class review | A short session on last lesson's entries before the next class | Phone |
| Quiz generator | A mock test from a lesson or JLPT level, mixed question types | Desktop |

**Card settings and motivation**

- Choose which directions to study per entry type (e.g. kanji: meaning + writing; words: reading + meaning).
- **Leech help:** cards you keep failing get a "break it down" screen with components, mnemonic and look-alikes.
- Daily limits, streaks, and a reminder the evening before class day.
- Review sessions can be filtered: just this lesson, just kanji, just "unsure".

## Desktop and web version

The web app does everything the phone does, but its layouts are built for reviewing, bulk editing and preparing for class on a big screen.

**Layouts**

- **Three-pane workspace:** lessons and collections on the left, entry list in the middle, full entry detail on the right (readings, kanji breakdown, examples, grammar, notes, original ink).
- **Lesson review sheet:** a class session laid out as a clean study page with a furigana toggle, ready to read, print or save as PDF.
- **Table view:** spreadsheet-style list for bulk edits: tag, merge, move between lessons, fix readings.
- **Kanji wall:** a grid of all your kanji coloured by mastery; click one to drill it.
- **Reader:** paste a text (homework, an easy news article) and the app highlights words you already saved vs new ones; click to add.
- **Inbox:** low-confidence recognitions and "unsure" items from class, with the original ink beside the candidates, to clean up after class.

**Desktop input**

- Drawing with mouse, trackpad or pen tablet; a phone or tablet can act as the drawing pad for the desktop.
- Full keyboard shortcuts (move, edit, flip card, grade).

**Export and import**

- Printable study sheets and kanji practice sheets (grid with faint tracing characters).
- Export to Anki, CSV and Markdown; import from Anki and CSV.
- Export a lesson as PDF to show your teacher.

## Extra features

- **Progress dashboard:** words and kanji learned by JLPT level, entries per lesson, review accuracy, streak.
- **Homework helper:** write your homework sentences and get corrections that explain the rule instead of just fixing it.
- **AI tutor scoped to your notes:** "quiz me on last week", "explain は vs が using my own examples".
- **Textbook packs:** chapter lists for common textbooks and JLPT levels, so entries get tagged by chapter automatically.
- **Teacher/classmate sharing:** out of scope while Nihongo Script is a personal tool.
- **Home-screen widget:** a daily word or kanji drawn from your own entries.
- **Furigana fade-out:** furigana hidden automatically on kanji you've mastered.
- **Font practice:** switch between Mincho and Gothic fonts (and a handwritten style) to learn to read all of them.
- **Comfort:** dark mode, large-kanji display, interface in Spanish.

## System architecture

*Diagram: Recognition runs on the phone; dictionaries and AI fill entries on the server (system architecture · 2 apps, 1 backend, 3 enrichment sources)*

Both apps keep a local database and sync through one backend; the app enriches new entries itself from the bundled dictionary, Gemini's free tier and the phone's text-to-speech, so no paid server is needed.

## Tech stack and data sources

One cross-platform codebase for phone and web keeps this realistic for one developer; recognition and dictionaries can be free and on-device, so the whole stack can run at no cost.

| Layer | Suggested choice | Why / alternatives |
| --- | --- | --- |
| App (phone + web) | React Native with Expo (Android + web) | One codebase for Android and web. Native Kotlin gives the best ink latency but needs a second codebase for web |
| Drawing canvas | react-native-skia (or Flutter's canvas) | Smooth, low-latency strokes; stylus pressure |
| Handwriting recognition | Google ML Kit Digital Ink Recognition (Japanese model) | On-device, offline, free. On web: a recognizer that runs in the browser, so it stays free |
| Word splitting and readings | kuromoji or Sudachi | Splits sentences into words with readings for furigana |
| Local database + sync | Firestore offline cache for your entries; SQLite (phone) or IndexedDB (web) for the bundled dictionary | Offline first with no extra sync layer. The dictionary (\~200k entries) stays local: Firestore charges per read and has no text search |
| Backend | Firebase free (Spark) plan: Firestore and Auth; ink strokes saved as point data in Firestore | No card needed. Cloud Functions are left out because they require the paid Blaze plan |
| AI explanations | Gemini API free tier, called from the app with your own key | Grammar, examples, corrections, tutor. Free within rate limits: generate on demand and cache per entry. Confirm the free tier is available in Spain |
| Audio | Android's built-in Japanese text-to-speech; the browser's speech synthesis on web | Free and offline; quality depends on the installed Japanese voice |
| Spaced repetition | FSRS (open source) | Better scheduling than classic Anki SM-2 |

**Data licensing:** JMdict and KANJIDIC2 (EDRDG) and KanjiVG are under Creative Commons Attribution-ShareAlike licences, and Tatoeba sentences are mostly CC BY. That is fine for a personal app with attribution; check the current terms before publishing commercially.

## Roadmap

Build capture, dictionary enrichment and basic review first: that alone replaces a paper notebook, and everything else layers on top.

1. **MVP:** handwriting and keyboard capture, candidate bar, dictionary enrichment (readings, meanings, kanji details), notebooks and lessons, search, basic flashcards, web app with the three-pane review, sync.
2. **Version 1:** AI grammar explanations and examples, audio, writing practice with stroke-order check, class mode, printable sheets, Anki export.
3. **Version 2:** sentence building and quizzes, reader view, AI tutor, progress dashboard, homework helper.
4. **Later:** textbook packs, widgets, pitch accent, tablet and stylus polish.

## Decisions

Every open question is settled, and these choices are applied throughout this spec.

| Question | Decision | What it changes |
| --- | --- | --- |
| Explanation language | Spanish | Explanations, translations and interface in Spanish; JMdict Spanish meanings, with English where a Spanish one is missing |
| Level | JLPT N3 / CEFR B1 | Explanations and examples pitched at N3; N3 vocabulary and kanji list as the default pack |
| Devices | Android phone + web on a computer | No iOS work; native handwriting recognition on Android only |
| Audience | Personal use only | No sharing features; free tiers and a personal API key are fine |
| Who builds it | Claude, at a later stage | This spec is the brief for that build |
| Running costs | Free | Firebase free (Spark) plan without Cloud Functions; Gemini API free tier; on-device text-to-speech |
| Romaji | Kana only | No romaji anywhere; readings and furigana in kana |
| Theme (15 dic) | Light only | No dark mode; the "Comfort" dark-mode item is dropped |
| Class mode (15 dic) | A section-by-section smart notepad | Draw with a finger, page shows typed text; readings and meanings hidden until press-and-hold; looked-up words go to review |
| Single-word capture (15 dic) | Gboard handwriting in keyboard capture | No standalone drawing canvas or draw-to-search; drawing lives in class mode |
