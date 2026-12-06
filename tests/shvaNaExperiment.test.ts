import { describe, expect, it } from 'vitest';
import original226 from '../src/data/226/page_first_lines.json';
import original245 from '../src/data/245/page_first_lines.json';
import original248 from '../src/data/248/page_first_lines.json';
import generated226 from '../src/data/experimental/shva-na/226.json';
import generated245 from '../src/data/experimental/shva-na/245.json';
import generated248 from '../src/data/experimental/shva-na/248.json';

type PageFirstLine = string[][];

const layouts: Array<[string, PageFirstLine[], PageFirstLine[]]> = [
  ['226', original226 as PageFirstLine[], generated226 as PageFirstLine[]],
  ['245', original245 as PageFirstLine[], generated245 as PageFirstLine[]],
  ['248', original248 as PageFirstLine[], generated248 as PageFirstLine[]],
];

const countChar = (text: string, char: string) =>
  Array.from(text).filter((candidate) => candidate === char).length;

describe('shva-na experimental data', () => {
  it.each(layouts)('preserves layout %s structure and original characters', (_layout, original, generated) => {
    expect(generated).toHaveLength(original.length);

    original.forEach((record, recordIndex) => {
      const generatedRecord = generated[recordIndex];
      expect(generatedRecord).toHaveLength(record.length);

      record.forEach((column, columnIndex) => {
        expect(generatedRecord[columnIndex]).toHaveLength(column.length);
        column.forEach((fragment, fragmentIndex) => {
          const annotated = generatedRecord[columnIndex][fragmentIndex];
          // The only permitted change is U+05B0 -> U+05C8.
          expect(annotated.replaceAll('\u05C8', '\u05B0')).toBe(fragment);
          expect(annotated).not.toContain('\u05C9');
        });
      });
    });
  });

  it.each(layouts)('contains real U+05C8 marks in layout %s', (_layout, _original, generated) => {
    const marks = generated
      .flat(2)
      .reduce((total, fragment) => total + countChar(fragment, '\u05C8'), 0);
    expect(marks).toBeGreaterThan(0);
  });

  it('resolves 248 page 93 using nikkud/taamim and annotates words 1, 3 and 6', () => {
    const annotated = generated248[92][0][0];
    expect(annotated).toBe(
      'ו\u05C8כַפְתֹּר֙ תַּ֣חַת שׁ\u05C8נֵ֤י הַקָּנִים֙ מִמֶּ֔נָּה ו\u05C8כַפְתֹּ֕ר תַּחַת־',
    );
    expect(countChar(annotated, '\u05C8')).toBe(3);
  });

  it('does not force a correspondence for the spelling difference on 226 page 213', () => {
    const original = original226[212][0][0];
    const annotated = generated226[212][0][0];
    expect(annotated).toContain('הַֽנַּעֲרָ֙');
    expect(annotated).not.toContain('הַֽנַּעֲרָה');
    expect(annotated).toContain('\u05C8');
  });

  it('annotates the pointed qere inside a qere/ketiv construct', () => {
    const annotated = generated245[235][0][0];
    expect(annotated).toContain('ובעפלים#[');
    expect(annotated).toContain('טּ׈חֹרִ֔ים');
    // The unpointed ketiv is not modified.
    expect(annotated.startsWith('וְאֵ֖ין')).toBe(false);
    expect(annotated).toContain('ו׈אֵ֖ין');
  });
});
