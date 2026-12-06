# Shva Na: add it to a Torah text, fonts, and clipboard behaviour

Personal guide for reusing the Shva Na work in this repository.

**Merge with the complete change:** [3a1a766 on GitHub](https://github.com/SamLizard/torah_roll_helper/commit/3a1a76686f8ae0201302b3fc3ddeee7feec56a69)

## 1. Add shva na to an existing Torah text

The app's first-line data is the canonical text in
`src/data/<pageCount>/page_first_lines.json`. It already contains U+05C8
(HEBREW POINT SHEVA NA MUDGASH) where MAM's SDS analysis identifies a vocal
shva. There is no runtime MAM processing in the website.

To annotate an existing layout (or to regenerate it), use the reusable
contributor tool:

```bash
# 1. Validate the layout and generate its derived files first.
npm run generate-layout-data -- --layout <pageCount>

# 2. Add U+05C8 to the canonical first-line JSON.
node src/scripts/shva-na/annotate-first-lines.mjs \
  --first-lines src/data/<pageCount>/page_first_lines.json \
  --real-db src/data/<pageCount>/real_db.json \
  --out src/data/<pageCount>/page_first_lines.json
```

The script reads the input before writing, so using the same path for `--out`
is safe. It is idempotent: running it on an already annotated file changes
nothing. A JSON report is written next to the output.

### MAM-basics prerequisite

The annotator uses the official `applySds()` implementation and the
source-shaped v2 sidecar from a local MAM-basics checkout pinned to:

```
053cd9b6f5e83e39902bfe280f0887d824499680
```

For example:

```bash
git clone https://github.com/bdenckla/MAM-basics.git /tmp/mam-basics
git -C /tmp/mam-basics checkout 053cd9b6f5e83e39902bfe280f0887d824499680
```

Use `--mam-dir <path>` or `MAM_BASICS_DIR` if the checkout is elsewhere.

### Warnings

- **spelling/ketiv-qere difference**: the word is left unchanged. This is
  expected for cases such as Deuteronomy 22:27 (`הַֽנַּעֲרָ֙` ketiv /
  `הַֽנַּעֲרָה֙` qere).
- **versification offset**: MAM and the app number a verse differently
  (notably the Decalogue chapters); the used MAM verse is reported.
- **ambiguous** or **unmatched**: the record is left untouched. Review it
  manually; never guess.
- **mark-level issue**: a shewa exists in only one source at that letter, so
  the transfer is skipped.

The transfer only changes U+05B0 to U+05C8 where both texts have a shewa on
the same letter. It never rewrites the surrounding text, and U+05C9 is not
transferred.

## 2. The two font options

1. **Torah Roll Shlomo SemiStam** — the modified production font.
   - File: `src/assets/fonts/TorahRollShlomoSemiStam.woff2`
   - Contains U+05C8 and is the font the app uses for annotated first-line
     previews.
   - License notices: `src/assets/fonts/licenses/`.
2. **Shlomo SemiStam** — the original font.
   - File: `src/assets/fonts/ShlomosemiStam.ttf` (unchanged).
   - It has no U+05C8 glyph, so it cannot display shva na correctly. It is kept
     for reference/source purposes and is not loaded by the production app.

Taamey D was only a visual reference during development and is not part of
the production app. The font build script, source TTF and proof are preserved
in the experiment branch history.

## 3. Clipboard behaviour

For now, copied text uses **regular shewa (U+05B0)** rather than U+05C8 because
many fonts, browsers and Apple/CoreText versions do not render the new Unicode
18 character yet.

Implementation:

- `src/App.vue` listens for the `copy` event and replaces U+05C8 in the copied
  selection.
- `src/composables/utils.ts` provides the single `stripShvaNa()` helper.

There is a TODO in `App.vue` to invert this once U+05C8 is widely supported. To
copy U+05C8 as-is now, remove the `copy` event listener (or make
`stripShvaNa()` return the input unchanged).

## 4. Verify after a change

```bash
npx vitest run
npm run build-only
npm run type-check
node --experimental-strip-types src/scripts/generate-layout-data.ts --layout <pageCount> --dry-run
```

The production build should include `TorahRollShlomoSemiStam-*.woff2` and no
Taamey D or original Shlomo SemiStam asset.
