# Add a Torah scroll layout (page count)

**Difficulty:** medium–hard · Requires accurate scroll data, not just coding.

Every Sefer Torah is written on a specific *klaf* layout, so the same verse falls
on a different **column/page** depending on the scroll. The app normalizes
everything to a **page number**, then computes:

```
pages     = abs(toPage - fromPage)
direction = forward | backward
```

A "layout" is identified by its **total page count** (e.g. `245`, `226`, `248`).
Layouts already present live in `src/data/<pageCount>/`. The registry is
[`src/composables/torahData.ts`](../../src/composables/torahData.ts).

> The hard part is **the data**, not the wiring. You need a reliable source that
> maps every verse to a column/page for the target scroll. Layout `248` is an
> example of a layout that was verified against a second source and then enabled.

## The data model

A layout folder `src/data/<pageCount>/` contains three files.

### `real_db.json` — verse → page index

A 5-element array (one per book: Bereshit…Devarim). Each book is an array of
`[chapter, verse, page]` triples, sorted, marking the **first verse that starts on
each page**. Page lookup is a binary search over these triples.

```json
[
  [ [1,1,1], [1,26,2], [2,18,3], ... ],   // Bereshit
  [ ... ],                                  // Shemot
  ...
]
```

So `[1, 26, 2]` means "Bereshit 1:26 is where page 2 begins".

### `page_first_lines.json` — first line(s) of each page (for OCR/search)

One entry per page, in page order, used by the photo-OCR matcher and the
first-line search dialog. Each entry mirrors the **same two-level structure as the
tikkun.io source `text`**:

- The **outer array is columns.** Almost every page has one column. The exception
  is Haazinu, whose poem is written in two side-by-side columns on a page — there
  the entry has two arrays.
- Each **column is an array of segments**, split where there is a *setuma* (a gap
  in the middle of a line). Most columns have a single segment.

```json
[
  [[ "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃" ]],
  [[ "וְאַתָּ֖ה תְּשׁוּפֶ֥נּוּ עָקֵֽב׃", "אֶֽל־" ]],
  [[ "וַתִּיקַ֖ד עַד־שְׁא֣וֹל תַּחְתִּ֑ית" ], [ "וַתֹּ֤אכַל אֶ֙רֶץ֙ וִֽיבֻלָ֔הּ" ]]
]
```

So `[["A","B"]]` is **one column with a setuma** between A and B, while
`[["A"],["B"]]` is **two columns** (Haazinu). The text must be the exact source
text (letters and vowels/te'amim). A recorded line may be shorter than the full
physical line — record up to wherever you stopped — but it must be an exact prefix
of the source and keep the setuma/column splits.

The array length must equal `<pageCount>`.

### `page_titles_keys.json` — parasha key(s) per page

One entry per page (length = `<pageCount>`). Each entry lists the parasha key(s)
that appear on that page (used for page titles/preview).

```json
[
  [ "bereshit" ],
  [ "bereshit" ],
  ...
]
```

**You don't write this file by hand.** The generator script (step 2) produces it
for you from `real_db.json` + the first lines.

### Shva Na in `page_first_lines.json`

`page_first_lines.json` is the **single canonical first-line file**. It contains
the original letters/niqqud/taamim plus U+05C8 (HEBREW POINT SHEVA NA MUDGASH)
where MAM's SDS analysis identifies a vocal shva. Do not create a separate
annotated side file.

The app always displays this text with the Torah Roll Shlomo SemiStam font;
there is no option to turn the annotations off. U+05C8 is part of the canonical
text, like the other vowels and taamim. For clipboard compatibility, copying
text temporarily replaces U+05C8 with U+05B0.

**You don't add U+05C8 by hand.** Generate it with the annotation script
described in step 3.

## Steps

### 1. Create the two input files

Create `src/data/<pageCount>/` and add only the two files **you** are responsible
for:

- `real_db.json` — covers all 5 books with correct `[chapter, verse, page]` triples.
- `page_first_lines.json` — exactly `<pageCount>` entries.

The third file (`page_titles_keys.json`) and the per-target page numbers in
`target_pages.json` are generated and verified in the next step.

### 2. Run the generator

[`src/scripts/generate-layout-data.ts`](../../src/scripts/generate-layout-data.ts)
does three things at once: it **verifies** your two files against the original
Torah text, **updates** `src/data/target_pages.json` with this layout's page
numbers, and **generates** `src/data/<pageCount>/page_titles_keys.json`.

```bash
# from the repo root
npm run generate-layout-data -- --layout <pageCount>

# preview without writing any files
npm run generate-layout-data -- --layout <pageCount> --dry-run
```

If the page count can't be inferred from `page_first_lines.json`, pass it
explicitly: `--page-count <n>`.

**Torah source files.** The script needs the original tikkun.io Torah page JSON
(`1.json`..`245.json`). By default it looks in `src/scripts/torah`. If you keep
those files somewhere else, point the script at them:

```bash
npm run generate-layout-data -- --layout <pageCount> --source-dir path/to/torah-json
```

**What it checks (and refuses to write on failure):**

- `real_db.json` has exactly one valid entry per page, no duplicates, all within
  `1..pageCount`.
- `page_first_lines.json` has exactly `<pageCount>` entries. Each entry is found in
  order in the Torah text, is the **exact** source text (letters and
  vowels/te'amim), maps to the verse `real_db.json` claims starts that page, and
  has the **right column/setuma structure** (it won't accept a setuma merged into
  one string, or a two-column Haazinu page collapsed into one).
- The base `245` layout still verifies (a safety net for the shared logic).

When it succeeds it prints how many `target_pages` refs it set and where it wrote
the title-keys file. Read any error: it names the exact page and the
expected/actual text or verse so you can fix your input.

**Auto-fixing the first lines.** If the verifier reports problems with
`page_first_lines.json` (wrong vowels, a merged setuma, etc.), you can let the
script rewrite that file from the source — exact text and correct
setuma/column segmentation, keeping each line's length:

```bash
# preview which pages would change
npm run generate-layout-data -- --layout <pageCount> --fix-first-lines --dry-run

# actually rewrite page_first_lines.json
npm run generate-layout-data -- --layout <pageCount> --fix-first-lines
```

It only rewrites pages that fail verification, leaves correct pages byte-for-byte
untouched, and re-running it changes nothing. Always review the git diff
afterward — you have git to roll back if needed.

> The script never rewrites a file whose content hasn't actually changed (it
> preserves the existing line endings), so a no-op run leaves a clean `git status`.

Other useful flags (run with `--help` to see all): `--real-db`, `--first-lines`,
`--title-keys-output`, `--target-pages`.

### 3. Generate the Shva Na annotations

Run the annotator with the two input files. It uses the pinned MAM-basics SDS
implementation and writes the canonical annotated first-line file in place:

```bash
node src/scripts/shva-na/annotate-first-lines.mjs \
  --first-lines src/data/<pageCount>/page_first_lines.json \
  --real-db src/data/<pageCount>/real_db.json \
  --out src/data/<pageCount>/page_first_lines.json
```

The script reads the whole input before writing, so using the same path for
`--out` is safe. Run `generate-layout-data` **before** this step; it also accepts
the annotated file (U+05C8/U+05C9 are folded to their generic equivalents for
verification). Re-running the annotator is idempotent.

The script needs a local checkout of [MAM-basics](https://github.com/bdenckla/MAM-basics)
at the pinned revision. By default it looks in `/tmp/mam-basics`; use
`--mam-dir <path>` (or `MAM_BASICS_DIR`) to point elsewhere. The required commit
is recorded in `src/scripts/shva-na/README.md`.

It prints warnings and writes `<out>.report.json`. Interpret them as follows:

- **spelling/ketiv-qere difference**: the app text and MAM differ in spelling or
  use ketiv/qere. The word is deliberately left unchanged. This is expected for
  cases such as Deuteronomy 22:27 (`הַֽנַּעֲרָ֙` ketiv / `הַֽנַּעֲרָה֙` qere).
- **versification offset**: the app reference and MAM's verse numbering differ
  (notably the Decalogue chapters). The script reports the MAM verse it used;
  verify that the match is the intended one.
- **ambiguous**: the first line matches more than one place in the local MAM
  window, even after using nikkud/taamim. The record is left untouched. Review it
  manually; never guess.
- **unmatched**: no local match was found. The record is left untouched. Check
  the first-line text and `real_db` reference.
- **mark-level issue**: a shewa exists in one source but not the other at the
  same letter. The transfer is skipped for that letter.

Re-run the command after changing `page_first_lines.json` or `real_db.json`, and
commit the annotated `page_first_lines.json` with the layout.

### 4. Register the layout in `torahData.ts`

In [`src/composables/torahData.ts`](../../src/composables/torahData.ts), import the
three files and add an entry to `LAYOUT_DATA`:

```ts
import realDb<pageCount> from '@/data/<pageCount>/real_db.json';
import pageFirstLines<pageCount> from '@/data/<pageCount>/page_first_lines.json';
import pageTitlesKeys<pageCount> from '@/data/<pageCount>/page_titles_keys.json';

const LAYOUT_DATA: Record<string, LayoutData> = {
  // ...existing...
  '<pageCount>': {
    realDb: realDb<pageCount> as RealDb,
    pageFirstLines: pageFirstLines<pageCount> as PageFirstLine[],
    pageTitlesKeys: pageTitlesKeys<pageCount> as string[][],
  },
};
```

The layout key is the **string of the page count** (e.g. `'226'`).

### 5. Add the option in the store

In [`src/stores/options.ts`](../../src/stores/options.ts), add to `TORAH_TYPE_OPTIONS`:

```ts
const TORAH_TYPE_OPTIONS = [
  { id: 'klaf_245', pageCount: 245 },
  { id: 'klaf_226', pageCount: 226 },
  { id: 'klaf_<pageCount>', pageCount: <pageCount> },
] as const;
```

`getLayoutKey()` turns the `pageCount` into the layout key used by `torahData.ts`,
so no other store wiring is needed.

### 6. Add the translation label

Add a key `settings.torahTypeOptions.klaf_<pageCount>` in **every** locale file in
`src/locales/` (`en.json`, `fr.json`, `he.json`, and any others). See
[add-a-language.md](add-a-language.md).

> Step 2 already added the `"<pageCount>"` key to every `page` object in
> `src/data/target_pages.json`. If you ever need to do it by hand, every `ref`,
> `refEndPartial`, and `refEnd` has a `page` object keyed by layout — add your
> `"<pageCount>"` to each, or `resolvePageForLayout()` falls back to `245` and the
> roll counts will be wrong.

## Verify in the app

The generator (step 2) already verified `real_db.json`, `page_first_lines.json`,
`target_pages.json`, and `page_titles_keys.json` against the Torah text.

Then test in the app:

```bash
npm run dev
```

- Pick your new layout in Settings.
- Spot-check several known references (manual entry) against the real scroll.
- Test the photo/first-line flow on a few pages.
- Check that first-line previews render U+05C8 with the Torah Roll Shlomo
  SemiStam font and that copied text uses regular shewa (U+05B0).
- `npm run type-check` and `npm run lint` before the PR.

## Checklist

- [ ] `src/data/<pageCount>/real_db.json` (5 books, correct triples)
- [ ] `src/data/<pageCount>/page_first_lines.json` (length = `<pageCount>`)
- [ ] `npm run generate-layout-data -- --layout <pageCount>` passes and writes
      `page_titles_keys.json` + updates `target_pages.json`
- [ ] `node src/scripts/shva-na/annotate-first-lines.mjs ...` updates the
      canonical `page_first_lines.json`; warnings reviewed
- [ ] `LAYOUT_DATA` entry in `torahData.ts`
- [ ] `TORAH_TYPE_OPTIONS` entry in `options.ts`
- [ ] `settings.torahTypeOptions.klaf_<pageCount>` in all locales
- [ ] Verified with the sanity script and against a real scroll
