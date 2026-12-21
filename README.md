# Bom Lab · Brazilian Portuguese

A skill tree for talking with Brazilian friends and family. It's the Portuguese sister of [genki-lab](https://github.com/rohitrmohanty/genki-lab) (The Road to Japan) and uses the same metro-map layout: lines, numbered stations, a proof for each one, and a Common mistakes view.

## The goal, and how it compares to genki-lab

genki-lab follows **Genki I** (lessons 1–12). That's about **JLPT N5**, or roughly **CEFR A1 to low A2**. It's a practical survival goal: read kana, handle a set of trip situations, understand staff, and recognise sign kanji.

Bom Lab aims for the same kind of goal, but for family and friends instead of a trip: **a solid CEFR A2**.

> Hold a 15-minute conversation with a patient Brazilian relative. Introduce yourself, talk about family, work and your day, tell what happened and what you plan, follow slow speech and voice notes, and write WhatsApp messages.

Portuguese has no new script, so the same study time gets you further than Japanese does. That's why the target is a solid A2 rather than A1+. A2 usually takes around 180–200 guided hours from zero, and less if you already know some Spanish.

**Brazilian Portuguese is the target.** Every station has a 🇧🇷 vs 🇵🇹 note saying where Portugal differs. Many stations also have an "If you know Spanish" note about the traps Spanish speakers fall into.

## Start here

The home page has a **Start here** card: eight stations in order for someone with a little Spanish and a little Portuguese (about A1). The order comes from a placement check that found three gaps:

- Spanish false friends (*esquisito*, *buscar*, *parentes*)
- Spanish sentence habits (*vivo a Dublin*, *fue* → *foi*)
- Building sentences without options to choose from

Sounds and listening were already ahead. The card ends with an A1 checkpoint before you follow the lines in order. Edit it in `skills.json` → `meta.route`.

## Lines

| Line | Code | What it covers |
| --- | --- | --- |
| Sounds · Sons | S | vowels, nasals, the r's, ti/di, stress, regional accents (8) |
| Grammar to A2 · Gramática | G | ser/estar to past tenses, pronouns, subjunctive phrases (12) |
| With family and friends · Família | F | greetings, names, the table, plans, WhatsApp, parties, care, stories, final 15-minute talk (12) |
| What they say to you · Ouvir | O | slow speech, tá/pra/né, numbers, voice notes, accents, Portugal (8) |
| Careful · Cuidado! | C | Spanish and English false friends, Spanish habits, gender flips, Brazil vs Portugal words and grammar, risky words (8) |

There's no textbook. The syllabus is built around the goal above.

## Trainer (`#train`)

- **Placement test** (`#train/placement`): 24 questions on false friends, sounds, verbs, gender, casual speech, Brazil vs Portugal and Spanish→Portuguese. Three of them are sentences you type. It gives a score for each area and links to the station to start at. Take it first.
- **Today**: spaced repetition. A right answer moves the card further out (1, 3, 7, 16, 35, 75, 150 days). A wrong answer brings it back today, and again three questions later in the same session. You get up to 25 reviews and 10 new cards a day.
- **Decks**: False friends, Spanish → Portuguese, Brazil vs Portugal, Gender & plurals, Sounds, Verbs (15 verbs × present and past × 4 persons, generated), Casual speech, WhatsApp, Family & manners, and **Say it yourself**. That's 352 cards in total.
- **Say it yourself** (typed): you get English and type the Portuguese.
  - Case, punctuation and a leading *eu* don't count against you.
  - Missing accents are accepted, with a warning.
  - Common Brazilian variants are accepted too.
  - If the checker is too strict, press **I was right**.
- **New cards** are dealt from the decks in turn, starting with false friends, sentences and Spanish → Portuguese.
- **Weak cards**: any card you missed twice in its last four tries.
- **Say it aloud**: uses your device's pt-BR voice if it has one.
- Keyboard: 1–4 to answer, Enter for the next question.

Stations link to the matching deck with "Practise this in the trainer".

## Edit the content

- Stations: `data/*.json`. Fields are `id`, `title`, `pt` (the big sign text), `requires`, `ref`, `why`, `proof`, `use`, `br` (Brazil vs Portugal), `es` (Spanish note, optional), `mistake {title, why, fix, proof}` and `train {learn, mistake}`.
- Lines: `skills.json`.
- Cards: `cards.js`. Each card is `[question, answer, [wrong options], note]`. In a typed deck (`typed: true`), the third item is the list of other accepted answers. Verbs are in the `PT_VERBS` table.

## Run locally

    python3 -m http.server

Then open http://localhost:8000.

## Publish

Go to Settings → Pages → Deploy from branch → `main` / root.

Progress is saved in your browser. **Backup and reset** on the home page lets you copy it to another device. Supabase sync from genki-lab isn't wired up here yet.
