# Shva Na preview experiment

This directory contains an isolated experiment that adds the Unicode 18 character
U+05C8 (HEBREW POINT SHEVA NA MUDGASH) to the app's Torah first-line data, using
the published MAM-basics SDS implementation and source-shaped sidecar.

It is an experiment only:

- no production data file is modified;
- the preview route is registered only in development builds;
- nothing is pushed or deployed.

## Pinned upstream revision

- Repository: <https://github.com/bdenckla/MAM-basics>
- Commit: `053cd9b6f5e83e39902bfe280f0887d824499680`
- `MAM-parsed/plus/` and `Sheva-dagesh-sidecar/` are read from the same checkout.
- `js/sds.mjs` is vendored verbatim in `vendor/sds.mjs` and is the official
  `applySds()` implementation (GPL-3.0-only). No SDS rules are reimplemented.

To reproduce, clone MAM-basics at that commit outside this repository:

```sh
git clone https://github.com/bdenckla/MAM-basics.git /tmp/mam-basics
git -C /tmp/mam-basics checkout 053cd9b6f5e83e39902bfe280f0887d824499680
node experiments/shva-na/generate.mjs --mam-dir /tmp/mam-basics
```

The script refuses to run on a different revision unless
`--allow-revision-mismatch` is passed. It writes:

- `experiments/shva-na/out/data/226.json`
- `experiments/shva-na/out/data/245.json`
- `experiments/shva-na/out/data/248.json`
- `experiments/shva-na/out/data/meta.json`
- `experiments/shva-na/out/report.md`, `report.json`, `unresolved.json`,
  `examples.json`

For the five-book sample check only:

```sh
node experiments/shva-na/generate.mjs --sample-only
```

## What is matched

The active app layouts are 226, 245 and 248 pages. Their first-line files are
`src/data/<layout>/page_first_lines.json`; their per-page verse reference is in
`src/data/<layout>/real_db.json` (book = array index + 1, then chapter and
verse). The 245 source export in `src/scripts/torah/*.json` also has a `verses`
array, but it records verses that *start* in a line, so a line beginning
mid-verse does not repeat the verse containing its first word.

For each record the generator:

1. uses the `real_db` reference as the primary lookup key;
2. retrieves/annotates that MAM verse and the immediately adjacent verses only;
3. matches the first-line word sequence from the start of the referenced verse
   or from within the previous verse (a page may start mid-verse);
4. if needed, widens the local window to four verses on each side. This covers
   MAM's different versification in the two Decalogue chapters;
5. transfers only U+05C8, letter by letter, where both MAM and the app have a
   shewa on the same Hebrew letter. U+05C9 is deliberately not transferred;
6. leaves a record untouched and reports it when a match is ambiguous.

No whole-Tanakh search, OCR, Dicta, LLM, or text replacement is used. Verses are
cached, and duplicate first-line records are processed once.

`page_first_lines_rabbi.json` is an auxiliary reference copy used while
correcting the 248 layout. It is not loaded by the app and has no independent
per-page verse metadata, so it is not processed rather than guessed.

## Annotate a new layout

The reusable CLI accepts any first-line JSON and its matching `real_db.json`:

```sh
node experiments/shva-na/annotate-first-lines.mjs \
  --first-lines src/data/250/page_first_lines.json \
  --real-db src/data/250/real_db.json \
  --out src/data/250/page_first_lines.json
```

The canonical `page_first_lines.json` is the single first-line file used by the
app. It contains the U+05C8 annotations and is always displayed with the Torah
Roll Shlomo SemiStam font; there is no side file or setting. For clipboard
compatibility, the app copies U+05C8 as U+05B0. The script reads the input
before writing, so `--out` may be the same path. It prints warnings and writes
a JSON report next to the output. Warnings cover spelling
or ketiv/qere differences, ambiguous records, unmatched records, MAM
versification offsets and mark-level issues. Use `--mam-dir` if the pinned
MAM-basics checkout is not at `/tmp/mam-basics`.

## Results

See `out/report.md` for the generated statistics and code-point examples.
Summary at the pinned revision:

- 719 first-line records (580 unique, 139 duplicates reused)
- 719 matched, 0 ambiguous, 0 unmatched
- 4427 / 4428 words matched; 1 word is a ketiv/qere spelling variant and is not
  forced
- 1131 U+05C8 inserted in unique records; 1435 in the full output including
  duplicate layouts
- Exodus 25:35 (248 page 93) is resolved by the nikkud/taamim tie-breaker: it is
  the second occurrence in the verse, and words 1, 3 and 6 receive U+05C8.
- Deuteronomy 22:27 (226 page 213) is a ketiv/qere variant: the app writes the
  ketiv `הַֽנַּעֲרָ֙` (without final ה), while MAM's qere is `הַֽנַּעֲרָה֙`. The word
  is intentionally left unchanged; the rest of the line is annotated.

## Local preview

```sh
npm run dev
```

Open <http://localhost:5173/torah_roll_helper/#/shva-preview> (or the base URL
printed by Vite). The page lets you choose the 226/245/248 layout, navigate
pages, toggle the annotations, and switch between Taamey D and the app's regular
font, ShlomosemiStam. Both panels use the app's real `TikkunPreviewLine` layout
component. With the switch off, both panels show the original JSON.

The existing page-preview dialog also has a development-only "Shva Na: on/off"
button, so the annotations can be checked in the normal app flow. It is hidden
in production builds.

## Licensing and provenance

See `PROVENANCE.md` and the files under `vendor/`.
