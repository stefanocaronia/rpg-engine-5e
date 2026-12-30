# Structure

| Path | Content |
|---|---|
| `package.json` | the package: a `system`, its server code `dist/index.js`, its page code `dist/page.js` |
| `system.yaml` | the sheet: fields, computed numbers, counters, tables, damage, combat |
| `world/` | the pages of the SRD: `creatures/` (monsters and races), `items/`, `topics/` (classes, spells, spell lists and the rest) |
| `decks/` | the Deck of Many Things as cards, with their names in the languages of the translations |
| `rules/` | the chapters of the rules |
| `versions/` | what another version of the SRD changes |
| `words/` | the words of the sheet in each language |
| `translations/` | the pages and the rules in Italian, French, German and Spanish, written by `build/translations/` |
| `images/` | the icons of the creatures and the items, copied by `build/icons.mjs` |
| `instructions/` | what the master AI reads |
| `src/` | the system's code, built into `dist/` by `npm run build`: see below |
| `build/` | the scripts that write the pages from the SRD's PDF, never published: see below |
| `test/` | the tests, on a campaign the engine's test kit makes (`rpg-engine/testing`); `support.ts` holds what they share |

## The code

Two halves, which meet only in data: the server's reads the pages and asks the rolls; the page's draws. Neither imports the other; both read
`shown.ts`.

| Path | Content |
|---|---|
| `src/index.ts` | the server's half, given to the engine |
| `src/dying.ts` | what a character at 0 hit points does: the death saves, damage, healing, stabilizing |
| `src/shown.ts` | what the server gives the cards, and what a death save did, read from its card before and after |
| `src/page.tsx` | the page's half, given to the engine; it stays here, as the engine serves the files beside it |
| `src/page/` | the cards: `death-save` with its `heart-line`, `hit-dice`, `personality` |
| `src/page/style/` | a file of style for each card, joined by its `index.ts` |

## The scripts

Each `.mjs` in `build/` writes one kind of page: `equipment`, `gear`, `magic-items`, `monsters`, `spells`; `icons` gives the pages their
images, and runs after them. `pages.mjs` is how a page is read, named and written.

| Path | Content |
|---|---|
| `build/srd/` | the English SRD: `pdf.py` extracts its PDF, `source.mjs` reads what it wrote, `markdown.mjs` turns lines into markdown |
| `build/icons/` | the icon of each creature and item, by hand |
| `build/translations/` | the translated SRDs: `lines.py` extracts a PDF, `index.mjs` writes `translations/<code>` |
| `build/translations/languages/` | for each language, where the parts of its PDF are, its words, and the errors of its SRD |
| `build/translations/matches/` | for each language, which section each page took, by a run or by hand |
| `build/translations/sections/` | the sections of a translated SRD, a file for each kind |

In `build/translations/`, `source` holds what a run reads; `blocks`, `runs` and `tables` read the PDF's lines, `markdown` writes them;
`readings` and `fingerprints` say what a section holds, `matching` which page it is; `texts`, `headings` and `chapters` make its text.
