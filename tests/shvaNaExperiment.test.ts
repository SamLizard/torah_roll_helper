import { describe, expect, it } from 'vitest';
import canonical226 from '../src/data/226/page_first_lines.json';
import canonical245 from '../src/data/245/page_first_lines.json';
import canonical248 from '../src/data/248/page_first_lines.json';
import generated226 from '../experiments/shva-na/out/data/226.json';
import generated245 from '../experiments/shva-na/out/data/245.json';
import generated248 from '../experiments/shva-na/out/data/248.json';
import { stripShvaNa } from '../src/composables/utils';

type PageFirstLine = string[][];

const layouts: Array<[string, PageFirstLine[], PageFirstLine[]]> = [
  ['226', canonical226 as PageFirstLine[], generated226 as PageFirstLine[]],
  ['245', canonical245 as PageFirstLine[], generated245 as PageFirstLine[]],
  ['248', canonical248 as PageFirstLine[], generated248 as PageFirstLine[]],
];

const countChar = (text: string, char: string) =>
  Array.from(text).filter((candidate) => candidate === char).length;

describe('shva-na canonical first-line data', () => {
  it.each(layouts)('matches the validated experiment output for layout %s', (_layout, canonical, generated) => {
    expect(canonical).toEqual(generated);
    expect(countChar(JSON.stringify(canonical), '\u05C8')).toBeGreaterThan(0);
  });

  it.each(layouts)('keeps U+05C8 in the canonical display text for layout %s', (_layout, canonical) => {
    expect(countChar(JSON.stringify(canonical), '\u05C8')).toBeGreaterThan(0);
    // Clipboard-only compatibility: the copied text uses regular shewa.
    canonical.forEach((record) => {
      record.forEach((column) => {
        column.forEach((fragment) => {
          expect(countChar(stripShvaNa(fragment), '\u05C8')).toBe(0);
        });
      });
    });
  });

  it('resolves 248 page 93 using nikkud/taamim and annotates words 1, 3 and 6', () => {
    const annotated = canonical248[92][0][0];
    expect(annotated).toBe(
      'ו\u05C8כַפְתֹּר֙ תַּ֣חַת שׁ\u05C8נֵ֤י הַקָּנִים֙ מִמֶּ֔נָּה ו\u05C8כַפְתֹּ֕ר תַּחַת־',
    );
    expect(countChar(annotated, '\u05C8')).toBe(3);
  });

  it('does not force a correspondence for the ketiv/qere spelling difference on 226 page 213', () => {
    const annotated = canonical226[212][0][0];
    expect(annotated).toContain('הַֽנַּעֲרָ֙');
    expect(annotated).not.toContain('הַֽנַּעֲרָה');
    expect(annotated).toContain('\u05C8');
  });

  it('annotates the pointed qere inside a qere/ketiv construct', () => {
    const annotated = canonical245[235][0][0];
    expect(annotated).toContain('ובעפלים#[');
    expect(annotated).toContain('טּ\u05C8חֹרִ֔ים');
    expect(annotated).toContain('ו\u05C8אֵ֖ין');
  });
});
