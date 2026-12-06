# Provenance and licensing

## Application

Torah Roll Helper is MIT-licensed (`LICENSE` at the repository root).

## MAM-basics code (GPL-3.0-only)

`vendor/sds.mjs` is copied verbatim from
`js/sds.mjs` of MAM-basics at commit
`053cd9b6f5e83e39902bfe280f0887d824499680`.
It is used only by the offline generation script in this experiment directory.
It is not imported by the Vue application and is not part of the production
bundle.

The upstream license is preserved in `vendor/LICENSE-GPL-3.0.txt`.
Combining MIT-licensed application code with GPL-3.0 code is possible (MIT is a
permissive GPL-compatible license), but the resulting combined work must comply
with GPL-3.0. Keeping the GPL tool out of the app bundle avoids changing the
app's licensing; if it is ever imported into the shipped app, that implication
must be revisited.

## MAM text and sidecar (CC BY-SA 4.0 + attribution)

The Hebrew text comes from MAM (`MAM-parsed/plus/`) and the shewa/dagesh
distinctions from `Sheva-dagesh-sidecar/`, both at the same pinned revision.
The distinctions are based on Al-Hatorah Mikraot Gedolot
(<https://mg.alhatorah.org>). The sidecar's attribution is preserved in
`vendor/Sheva-dagesh-sidecar-LICENSE.md`; the MAM license statement is in
`vendor/MAM-parsed-LICENSE.md`.

The generated experimental JSON files are derivative data. They retain MAM's
CC BY-SA 4.0 terms and Hebrew Wikisource attribution, and the credit to
Al-Hatorah Mikraot Gedolot. Attribution in English is to "Hebrew Wikisource"
with a link to
<https://en.wikisource.org/wiki/User:Dovi/Miqra_according_to_the_Masorah#beginning>.
The complete upstream statement is repeated below.

## Taamey D font

`src/assets/fonts/Taamey_D.woff2` is copied from
`Taamey-D/font-m-TaD/Taamey_D.woff2` at the same revision. Taamey D is licensed
under GPL-2.0 with the font-embedding exception stated in its OpenType notice.
The font license, notice and GPL-2.0 text are preserved in
`vendor/taamey-d/`. The font's cmap contains U+05B0, U+05C8 and U+05C9 (verified
with a direct cmap inspection at generation time).

## Upstream MAM statement (verbatim)

> License:
>
> "Miqra according to the Masorah" as found in this spreadsheet was prepared by Seth (Avi) Kadish
> from materials that he originally developed at Hebrew Wikisource,
> with major technical assistance from Erel Segal-Halevi and Benjamin Denckla.
> All of the material is available under the CC-BY-SA 4.0 license, which is found at the following link:
>
> [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
>
> Attribution:
>
> Attribution in English and all languages other than Hebrew shall be to "Hebrew Wikisource" (or an equivalent translation) with a direct link to the following page:
>
> [Miqra according to the Masorah](https://en.wikisource.org/wiki/User:Dovi/Miqra_according_to_the_Masorah#beginning)
