#!/usr/bin/env python3
"""
Build "Torah Roll Shlomo SemiStam": Shlomo semiStam + U+05C8
(HEBREW POINT SHEVA NA MUDGASH, Unicode 18.0).

Method
------
1. Draw a heavier sheva ("shevana") from Shlomo's OWN sheva outline:
   each of the two dots is enlarged around its own centre, and the two dots
   are pushed slightly apart so they do not merge. No outline is taken from
   any other font (Taamey D is GPLv2 and is only used as a visual reference).
2. Make the precomposed final-kaf + sheva glyph a second time, using shevana.
3. Map U+05C8 -> shevana, and make shevana a GDEF mark.
4. Clone every OpenType rule that mentions "sheva" / "finalkafsheva" (GSUB
   ligatures, multiple substitutions, chaining contexts; GPOS mark-to-base,
   mark-to-mark, chaining contexts), so the new glyph is positioned and
   interacts with other niqqud and ta'amim exactly like the regular sheva.
5. Rename the family (the original reserves the names "SIL" and "Ezra").

Requires:  pip install fonttools brotli
Usage:     python build_shevana.py ShlomosemiStam.ttf out_dir
"""
import copy
import os
import sys
from array import array

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import ttProgram
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates

# ---- design parameters (tweak here, then rebuild) --------------------------
DOT_SCALE = 1.30    # growth of each dot (1.0 = same as regular sheva)
DOT_SPREAD = 1.15   # growth of the distance between the two dot centres
DOT_SHIFT_Y = 0     # move the whole pair up (+) / down (-), font units
MIN_CLEAR = 12      # minimum gap (font units) kept to the descender of the bases below
SHIFT_BASES = ("finalnun", "qof", "qofdagesh")   # bases whose descender sits next to the sheva
# -----------------------------------------------------------------------------

CODEPOINT = 0x05C8
ALIASES = {                       # regular glyph -> its "na" twin (GID order matters)
    "sheva": "shevana",
    "finalkafsheva": "finalkafshevana",
}
FAMILY = "Torah Roll Shlomo SemiStam"
PS_NAME = "TorahRollShlomoSemiStam"
VERSION = "1.000"


# ------------------------------------------------------------------ glyphs ---
def make_heavy_sheva(font):
    glyf = font["glyf"]
    coords, ends, flags = glyf["sheva"].getCoordinates(glyf)
    pts = [tuple(p) for p in coords]

    spans, start = [], 0
    for e in ends:
        spans.append((start, e + 1))
        start = e + 1
    centres = []
    for a, b in spans:
        xs = [p[0] for p in pts[a:b]]
        ys = [p[1] for p in pts[a:b]]
        centres.append(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2))
    mid_y = sum(c[1] for c in centres) / len(centres)

    new_pts = []
    for (a, b), (cx, cy) in zip(spans, centres):
        ny = mid_y + DOT_SHIFT_Y + (cy - mid_y) * DOT_SPREAD   # push dots apart
        for x, y in pts[a:b]:                            # grow around own centre
            new_pts.append((round(cx + (x - cx) * DOT_SCALE),
                            round(ny + (y - cy) * DOT_SCALE)))

    g = Glyph()
    g.numberOfContours = len(ends)
    g.coordinates = GlyphCoordinates(new_pts)
    g.endPtsOfContours = list(ends)
    g.flags = array("B", [f & 1 for f in flags])         # keep on/off-curve only
    g.program = ttProgram.Program()
    g.program.fromBytecode(b"")
    g.recalcBounds(glyf)
    return g


def add_glyph(font, name, glyph, advance, lsb):
    font.getGlyphOrder().append(name)                    # shared list, in place
    font["glyf"].glyphs[name] = glyph
    if name not in font["glyf"].glyphOrder:
        font["glyf"].glyphOrder.append(name)
    font["hmtx"].metrics[name] = (advance, lsb)


# ----------------------------------------------------------- layout cloning ---
def subtables(lookup):
    for st in lookup.SubTable:
        yield st.ExtSubTable if hasattr(st, "ExtSubTable") else st


def extend_coverage(cov):
    for old, new in ALIASES.items():
        if cov is not None and old in cov.glyphs and new not in cov.glyphs:
            cov.glyphs.append(new)


def extend_parallel(cov, records):
    """cov.glyphs and records are parallel lists; clone the record of old -> new."""
    for old, new in ALIASES.items():
        if old not in cov.glyphs:
            continue
        i = cov.glyphs.index(old)
        if new not in cov.glyphs:
            cov.glyphs.append(new)
        if len(records) < len(cov.glyphs):               # (covers shared Coverage objects)
            records.append(copy.deepcopy(records[i]))


def swap(g):
    return ALIASES.get(g, g)



def outline_points(font, glyph_name, y_lo, y_hi, steps=12):
    """Sample the outline (quadratic curves flattened) and keep points inside a y band."""
    from fontTools.pens.basePen import BasePen
    pts = []

    class Flat(BasePen):
        def _moveTo(self, p): self.cur = p
        def _lineTo(self, p):
            self._emit(self.cur, p); self.cur = p
        def _qCurveToOne(self, c, p):
            a = self.cur
            prev = a
            for i in range(1, steps + 1):
                t = i / steps
                q = ((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * p[0],
                     (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * p[1])
                self._emit(prev, q); prev = q
            self.cur = p
        def _curveToOne(self, c1, c2, p):
            raise NotImplementedError
        def _closePath(self): pass
        def _emit(self, a, b):
            for k in range(0, 9):
                t = k / 8
                pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))

    gs = font.getGlyphSet()
    gs[glyph_name].draw(Flat(gs))
    return [p for p in pts if y_lo <= p[1] <= y_hi]


def add_heavy_mark_class(font, st, shevana):
    """In one MarkBasePos subtable: give shevana its own mark class (same anchors as
    sheva), then nudge only the bases whose descender would touch the heavier dots."""
    g = shevana
    k = st.ClassCount
    st.ClassCount = k + 1
    for br in st.BaseArray.BaseRecord:
        br.BaseAnchor.append(None)
    i = st.MarkCoverage.glyphs.index("sheva")
    cls0 = st.MarkArray.MarkRecord[i].Class
    mark_x = st.MarkArray.MarkRecord[i].MarkAnchor.XCoordinate
    for br in st.BaseArray.BaseRecord:
        if br.BaseAnchor[cls0] is not None:
            br.BaseAnchor[k] = copy.deepcopy(br.BaseAnchor[cls0])
    report = []
    for base in SHIFT_BASES:
        if base not in st.BaseCoverage.glyphs:
            continue
        br = st.BaseArray.BaseRecord[st.BaseCoverage.glyphs.index(base)]
        anchor = br.BaseAnchor[k]
        if anchor is None:
            continue
        stem = outline_points(font, base, g.yMin, g.yMax)
        if not stem:
            continue
        sx0, sx1 = min(p[0] for p in stem), max(p[0] for p in stem)
        origin = anchor.XCoordinate - mark_x
        r0, r1 = origin + g.xMin, origin + g.xMax
        gap = max(r0 - sx1, sx0 - r1)
        if gap < MIN_CLEAR:
            move = MIN_CLEAR - gap
            if (r0 + r1) / 2 < (sx0 + sx1) / 2:
                move = -move
            anchor.XCoordinate += round(move)
            report.append((base, round(move)))
    return k, report


def clone_gsub(table):
    for lookup in table.LookupList.Lookup:
        for st in subtables(lookup):
            if lookup.LookupType == 2:                    # multiple substitution
                for old, new in ALIASES.items():
                    if old in st.mapping and new not in st.mapping:
                        st.mapping[new] = [swap(g) for g in st.mapping[old]]
            elif lookup.LookupType == 4:                  # ligature substitution
                for first, ligs in list(st.ligatures.items()):
                    for lig in list(ligs):
                        comps = [first] + list(lig.Component)
                        if any(c in ALIASES for c in comps) or lig.LigGlyph in ALIASES:
                            comps2 = [swap(c) for c in comps]
                            new = copy.deepcopy(lig)
                            new.Component = comps2[1:]
                            new.LigGlyph = swap(lig.LigGlyph)
                            bucket = st.ligatures.setdefault(comps2[0], [])
                            if not any(l.Component == new.Component and l.LigGlyph == new.LigGlyph
                                       for l in bucket):
                                bucket.append(new)
            elif lookup.LookupType == 6:                  # chaining context
                assert st.Format == 3, "only coverage-based contexts are handled"
                for cov in (*st.BacktrackCoverage, *st.InputCoverage, *st.LookAheadCoverage):
                    extend_coverage(cov)
            elif lookup.LookupType == 1:
                for old, new in ALIASES.items():
                    if old in st.mapping or old in st.mapping.values():
                        raise NotImplementedError("single substitution on a cloned glyph")


ADJUSTMENTS = []


def lookup_index(table, lookup):
    return table.LookupList.Lookup.index(lookup)


def clone_gpos(font, table):
    for lookup in table.LookupList.Lookup:
        for st in subtables(lookup):
            t = lookup.LookupType
            if t == 4:                                    # mark-to-base
                if "sheva" in st.MarkCoverage.glyphs and "shevana" not in st.MarkCoverage.glyphs:
                    k, rep = add_heavy_mark_class(font, st, font["glyf"]["shevana"])
                    ADJUSTMENTS.append((lookup_index(table, lookup), rep))
                    rec = copy.deepcopy(st.MarkArray.MarkRecord[st.MarkCoverage.glyphs.index("sheva")])
                    rec.Class = k
                    st.MarkCoverage.glyphs.append("shevana")
                    st.MarkArray.MarkRecord.append(rec)
                extend_parallel(st.BaseCoverage, st.BaseArray.BaseRecord)
            elif t == 6:                                  # mark-to-mark
                extend_parallel(st.Mark1Coverage, st.Mark1Array.MarkRecord)
                extend_parallel(st.Mark2Coverage, st.Mark2Array.Mark2Record)
            elif t == 8:                                  # chaining context
                assert st.Format == 3
                for cov in (*st.BacktrackCoverage, *st.InputCoverage, *st.LookAheadCoverage):
                    extend_coverage(cov)
            elif t in (1, 2, 3, 5, 7):
                for attr in ("Coverage", "MarkCoverage", "BaseCoverage", "LigatureCoverage"):
                    cov = getattr(st, attr, None)
                    if cov is not None and any(a in cov.glyphs for a in ALIASES):
                        raise NotImplementedError(f"GPOS type {t} references a cloned glyph")


# ------------------------------------------------------------------- naming ---
def rename(font):
    name = font["name"]
    mac13 = name.getName(13, 1, 0, 0)
    mac14 = name.getName(14, 1, 0, 0)
    values = {
        1: FAMILY, 2: "Regular", 4: FAMILY, 6: PS_NAME, 16: FAMILY, 17: "Regular",
        3: f"{VERSION};{PS_NAME};based on Shlomo semiStam 2011",
        5: f"Version {VERSION}; Shlomo semiStam 2011 plus U+05C8",
    }
    for rec in list(name.names):
        if rec.nameID in values:
            name.setName(values[rec.nameID], rec.nameID, rec.platformID, rec.platEncID, rec.langID)
    # The Windows records carry a FontCreator placeholder ("may not use ... for
    # commercial purposes") that contradicts the OFL declared in nameID 0 / the
    # Macintosh records of the very same font. Make them consistent with the OFL.
    if mac13 is not None:
        for rec in list(name.names):
            if rec.platformID == 3 and rec.nameID == 13:
                name.setName(str(mac13), 13, 3, rec.platEncID, rec.langID)
            if rec.platformID == 3 and rec.nameID == 14 and mac14 is not None:
                name.setName(str(mac14), 14, 3, rec.platEncID, rec.langID)


# --------------------------------------------------------------------- main ---
def build(src, out_dir):
    font = TTFont(src, lazy=False)
    glyf, hmtx = font["glyf"], font["hmtx"]

    sheva_na = make_heavy_sheva(font)
    add_glyph(font, ALIASES["sheva"], sheva_na, 0, sheva_na.xMin)

    fk = copy.deepcopy(glyf["finalkafsheva"])             # composite: finalkaf + sheva
    for comp in fk.components:
        comp.glyphName = swap(comp.glyphName)
    add_glyph(font, ALIASES["finalkafsheva"], fk, *hmtx["finalkafsheva"])

    for t in font["cmap"].tables:                         # BMP Unicode subtables only
        if t.isUnicode() and t.format in (4, 12):
            t.cmap[CODEPOINT] = ALIASES["sheva"]

    classes = font["GDEF"].table.GlyphClassDef.classDefs
    for old, new in ALIASES.items():
        classes[new] = classes[old]

    clone_gsub(font["GSUB"].table)
    clone_gpos(font, font["GPOS"].table)
    rename(font)

    for li, rep in ADJUSTMENTS:
        if rep:
            print(f"  GPOS lookup {li}: shevana anchor nudged for {rep}")
    ADJUSTMENTS.clear()

    os.makedirs(out_dir, exist_ok=True)
    ttf = os.path.join(out_dir, PS_NAME + ".ttf")
    font.save(ttf)
    woff = TTFont(ttf)
    woff.flavor = "woff2"
    woff2 = os.path.join(out_dir, PS_NAME + ".woff2")
    woff.save(woff2)
    return ttf, woff2


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    for p in build(sys.argv[1], sys.argv[2]):
        print("wrote", p, os.path.getsize(p), "bytes")
