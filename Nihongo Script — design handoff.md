# Nihongo Script — design handoff

Dec 15, 2026 · @Ivan

Functional brief for designing Nihongo Script, a personal Japanese class notebook for Android and web. The full product spec is in the doc "Nihongo Script — product spec".

## The ask

This doc lists what Nihongo Script must do, screen by screen, so the designs cover every function. The visual style, layout and look are described separately.

**Deliverables:** designs for every screen below, on an Android phone and in a desktop browser, covering the components and states listed. P1 screens first, then P2.

## Product context

Nihongo Script turns what a learner writes with a finger or types during Japanese class into enriched study entries, then helps review them with spaced repetition.

- **User:** one adult learner at JLPT N3 / CEFR B1, taking a regular class, using an Android phone in class and a computer at home.
- **Phone job:** capture in seconds while the teacher keeps talking; short reviews on the go.
- **Web job:** review, clean up and study a lesson on a big screen.
- **Entry types:** word, kanji, phrase or sentence, grammar point, set expression, free note. Entries belong to a lesson (one class session) inside a notebook (a course).

| Fixed decision | Design consequence |
| --- | --- |
| Interface in Spanish | All labels, buttons and explanations in Spanish; allow for Spanish text running about a third longer than English |
| Kana only, no romaji | Readings and furigana in kana; never show romaji |
| Android + web, no iOS | Android back gesture works everywhere; no iOS variants |
| Personal use only | No accounts UI beyond sign-in, no sharing, no social features |
| Input: drawing and keyboard only | No camera or microphone entry points anywhere |
| Light theme only (15 dic) | No dark theme; one light palette for every screen |
| Single words via Gboard (15 dic) | No standalone drawing screen: quick words use "Teclear" with Gboard's handwriting input; drawing happens in class mode |

## Android screens

Four main areas: Capturar (capture), Lecciones (lessons), Repasar (practice), Buscar (search). Class mode opens from the home screen in one tap.

| Screen | Purpose | Key elements | Priority |
| --- | --- | --- | --- |
| Capture home | Start class or a quick word | Today's lesson name; large "Clase" and "Teclear" actions; last captures; due-review count; "class in progress" card when a class is open | P1 |
| ~~Handwriting canvas~~ | Removed 15 dic | Replaced by class mode (drawing) and Gboard handwriting in keyboard capture | — |
| ~~Candidate preview~~ | Removed 15 dic | Alternatives now appear inline in class mode when a kanji is uncertain | — |
| Keyboard capture | Type Japanese or a Spanish word | Text field (works with Gboard handwriting); reverse-lookup results ("comer" → 食べる); type picker | P1 |
| Class mode | A smart notepad for the whole class | See "Class mode" below | P1 |
| Entry detail | Everything about one entry | Recognized text with furigana; original ink thumbnail; meanings; tabs or sections for kanji breakdown, conjugations, grammar, examples, notes; audio button; AI marker; edit | P1 |
| Kanji detail | One kanji in depth | Hero kanji; animated stroke order; on/kun readings in kana; meaning; radical and components; your words using it; look-alikes | P1 |
| Review session | Spaced-repetition cards | Card front/back; grade buttons Otra vez / Difícil / Bien / Fácil; progress; session summary | P1 |
| Writing practice | Write the kanji from its meaning | Prompt; canvas; stroke-order feedback overlay; show-answer | P1 |
| Lesson list and lesson page | Browse class sessions | Lessons by date; a lesson page with all its entries in order; "unsure" filter | P2 |
| Search | Find any entry | Search field (Gboard handwriting covers drawing); filters (type, lesson, tag, status); results list | P2 |
| Kanji map | See all kanji met | Grid coloured by mastery; group by radical or JLPT level | P2 |
| Settings | Preferences | Level, furigana behaviour, hidden readings in class, fonts, daily review limit, Gemini API key | P2 |
| Practice hub | Choose how to practise | Repaso del día, Leer frases, Escribir kanji, words looked up in class, doubts, 5-minute session | Added |
| Reading practice | Read handout sentences without help | Sentence without furigana; press and hold to look up (counts as help); reveal reading and translation; grade No pude / Con ayuda / Sin ayuda | Added |
| Sign-in | Single personal account | Grid-paper style; Google or email link, no passwords | Added |

### Class mode (decided 15 dic)

- **Flow:** "Empezar la clase de hoy" opens a dialog to choose the first section. "Siguiente" opens the same dialog for each new activity. "Terminar" ends the class and opens "Fin de la clase".
- **Section types (repeatable, custom titles allowed):** Kanji y vocabulario, Frases de la hoja, Lectura, Ejercicio, Vocabulario, Gramática, Frases útiles (conversation), Escucha, Notas. A custom title makes it Notas.
- **Writing:** the user draws with a finger; the page shows typed text only. Just the word being written shows as ink, then converts. Uncertain kanji get a dashed red underline; tapping shows alternatives, "Redibujar" or "Después" (goes to the inbox).
- **Readings hidden by default:** no automatic furigana or meanings. Press and hold a word to look it up; looked-up words get a mark and go to review. Kanji learned today are underlined in the handout sentences.
- **Conversation classes:** a kana bar ("Oído") for words heard but not yet known in kanji, with a kanji guess revealed on tap.
- **After class:** "Fin de la clase" lists what becomes cards per section; sections can be renamed, merged, retyped, reordered or deleted afterwards. A "class in progress" card on home resumes an open class.
- **Explanations:** highlight → "Explicar" opens an AI sheet (short answer, comparison, examples, follow-up question). Offline they are queued; failures offer retry, retry later, and a dictionary fallback.

## Web screens

The web app has every phone feature, laid out for reviewing and editing with a mouse and keyboard. Navigation gives access to notebooks, lessons and smart collections (Esta semana, Dudas, Para repasar, per JLPT level).

| Screen | Purpose | Key elements | Priority |
| --- | --- | --- | --- |
| Workspace | Main home | Browse notebooks and lessons, list entries (type, text, reading, status) and see one entry's full detail at the same time: ink, meanings, kanji, examples, grammar, notes | P1 |
| Lesson study sheet | Read a whole class session | Clean printable page: date, chapter, entries grouped by type, furigana toggle, print/PDF action | P1 |
| Inbox | Clean up after class | Low-confidence and "unsure" items; original ink beside candidates; accept, fix, merge, delete; keyboard-driven | P1 |
| Review session (web) | Spaced repetition on a big screen | Large card centred; keyboard shortcuts shown (space, 1–4); writing practice with mouse or pen tablet | P1 |
| Table view | Bulk edit | Spreadsheet-like list; multi-select; tag, move lesson, merge, edit reading inline | P2 |
| Kanji wall | Mastery overview | Large grid coloured by mastery; filter by JLPT/radical; hover shows meaning; click to drill | P2 |
| Reader | Study a text | Pasted Japanese text with saved words highlighted and new words underlined; click to add | P2 |
| Progress | Quiet stats | Words and kanji learned by JLPT level, review accuracy, streak | P2 |
| Practice sheet export | Print kanji practice | Grid with faint tracing characters; preview before print | P2 |

## Components and states

Design these once and reuse them on both platforms.

**Components**

- **Furigana text:** kanji with kana above; per-kanji hidden state for known kanji; tap to reveal.
- **Candidate bar:** horizontal chips, first one highlighted, scrollable; long-press affordance.
- **Drawing canvas:** now the class notepad: ruled paper, current word as ink, tools (pen, highlighter, eraser, lasso, doubt, keyboard, undo).
- **Entry card (list item):** type icon, main text with furigana, short Spanish meaning, status dot, lesson/date.
- **Ink thumbnail:** the user's original strokes at small size, tappable to enlarge.
- **Kanji tile:** character, stroke count, mastery level.
- **Conjugation table:** form name in Spanish, form in kana/kanji.
- **AI-content marker:** small label plus regenerate and lock actions.
- **Grade buttons:** four review grades with next-interval hints.
- **Type tags and status chips:** word, kanji, sentence, grammar, expression, note; new, learning, known.
- **Audio button:** play, playing, unavailable.

**States to show**

- Recognition: writing, candidates ready, low confidence, no match (offer component search).
- Enrichment: saved but still loading (skeleton), complete, failed (retry), offline (queued).
- Empty states: first launch, empty lesson, nothing due today, no search results.
- Sync: offline banner, syncing, conflict on an entry.
- ~~Light and dark theme for every P1 screen~~ — light theme only (15 dic).
- All of the above are shown on real screens (Android and web "Estados" rows), not only on the components board.

## Sample content

Use real N3-level content in every mockup instead of lorem ipsum; Japanese text length and furigana spacing are part of the design.

**Notebook and lesson:** "Clase de los martes" › "Lección 12 · 15 dic 2026".

| Type | Japanese | Reading | Spanish |
| --- | --- | --- | --- |
| Word | 経験 | けいけん | experiencia |
| Word (verb) | 確認する | かくにんする | confirmar, comprobar |
| Kanji | 確 | カク / たし（か） | seguro, cierto · 15 trazos · radical 石 |
| Kanji | 験 | ケン / ゲン | prueba, efecto · 18 trazos · radical 馬 |
| Grammar | 〜ようにする | — | procurar hacer algo |
| Grammar | 〜たばかり | — | acabar de hacer algo |
| Sentence | 毎日日本語を話すようにしています。 | まいにちにほんごをはなすようにしています | Procuro hablar japonés todos los días. |
| Sentence | 日本に来たばかりです。 | にほんにきたばかりです | Acabo de llegar a Japón. |
| Expression | お疲れ様です | おつかれさまです | saludo entre compañeros tras el trabajo |

**Edge cases to mock up**

- A low-confidence capture where the candidates are 未 and 末 side by side.
- An entry marked "unsure" with a note: "Preguntar a la profesora".
- A long sentence that wraps onto two lines with furigana.
- A review session summary: 24 cards, 3 "Otra vez".

## Constraints and out of scope

**Constraints**

- Everything works offline; anything that needs the network (AI explanations, sync) shows that it is queued.
- Kana only: no romaji anywhere, including search results and review cards.
- Interface text in Spanish; Japanese content never translated in place, only explained beside it.
- Every screen respects the system font size setting and works with a screen reader; the canvas has an alternative (keyboard capture) for anyone who can't draw.
- The user's original ink is always stored and reachable from the entry it produced, even though class mode shows typed text.
- Icons are always drawn line icons, never text characters.

**Out of scope**

- Camera, photo and voice input.
- iOS.
- Accounts beyond a single sign-in, sharing, classmates or teachers, social features.
- Paid features or upgrade screens.
