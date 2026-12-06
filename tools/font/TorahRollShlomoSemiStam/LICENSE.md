# Torah Roll Shlomo SemiStam

This directory holds the derivative Hebrew font used to render Shva Na in the
app. The production web font is the WOFF2 copy at
`src/assets/fonts/TorahRollShlomoSemiStam.woff2`.

## Provenance

- Original font: **Shlomo semiStam** (2011), derived from the Biblia Hebraica
  Stuttgartensia type design, with OpenType layout intelligence by Ralph Hancock
  and John Hudson.
- Derivative: **Torah Roll Shlomo SemiStam**, supplied by the font developer in
  `TorahRollShlomoSemiStam.zip`. It adds U+05C8 (HEBREW POINT SHEVA NA MUDGASH)
  using outlines derived from Shlomo's own sheva, and clones the relevant
  OpenType rules. The build script is `build_shevana.py`.
- The primary family name is **Torah Roll Shlomo SemiStam**. The reserved names
  **SIL** and **Ezra** are not used as the primary family name.
- The original `src/assets/fonts/ShlomosemiStam.ttf` is not modified.

## Licenses

- The font software is distributed under the **SIL Open Font License 1.1**
  (`OFL.txt`). It remains under that license, including the derivative.
- The Hebrew layout intelligence is under the **MIT/X11 License**
  (`MIT-NOTICE.txt`).
- These notices, and the font's embedded metadata, preserve the original
  copyright and license information.

## Rebuilding

The build script is kept for reproducibility. It requires Python and:

```bash
pip install fonttools brotli
python build_shevana.py /path/to/ShlomosemiStam.ttf /path/to/output-dir
```

It writes:

- `TorahRollShlomoSemiStam.ttf`
- `TorahRollShlomoSemiStam.woff2`

The script does not modify the source font. `proof.png` is the visual proof
supplied by the font developer.

## Verification performed in this repository

- The WOFF2 `cmap` contains U+05B0 and U+05C8.
- The family name in the WOFF2/TTF `name` table is
  `Torah Roll Shlomo SemiStam`.
- The original Shlomo SemiStam font remains unchanged.
