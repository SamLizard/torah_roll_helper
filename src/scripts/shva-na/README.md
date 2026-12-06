# Shva Na first-line annotator

Contributor tool used when adding a Torah layout. It reads a layout's
`page_first_lines.json` and `real_db.json`, applies the official MAM-basics SDS
implementation, and writes the canonical first-line JSON with U+05C8 in place.
It does not run at application runtime.

## Usage

```bash
node src/scripts/shva-na/annotate-first-lines.mjs \
  --first-lines src/data/<pageCount>/page_first_lines.json \
  --real-db src/data/<pageCount>/real_db.json \
  --out src/data/<pageCount>/page_first_lines.json
```

Run `generate-layout-data` first. The script reads the input before writing, so
using the same path for `--out` is safe, and re-running it is idempotent. It
prints warnings and writes `<out>.report.json`.

Warnings cover spelling/ketiv-qere differences, ambiguous or unmatched records,
MAM versification offsets and mark-level issues. Ambiguous and unmatched records
are left untouched; review them manually rather than guessing.

## Source and license

- MAM-basics commit: `053cd9b6f5e83e39902bfe280f0887d824499680`
- `vendor/sds.mjs` is the official `applySds()` implementation (GPL-3.0-only).
- `MAM-parsed/plus/` and `Sheva-dagesh-sidecar/` are read from that same checkout.
  Set `--mam-dir` or `MAM_BASICS_DIR` if it is not at `/tmp/mam-basics`.
- MAM text: CC BY-SA 4.0 with Hebrew Wikisource attribution.
- Shewa/dagesh distinctions: Al-Hatorah Mikraot Gedolot.

See `vendor/` for the upstream license notices.
