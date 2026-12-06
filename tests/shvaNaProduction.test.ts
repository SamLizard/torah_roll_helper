import { existsSync } from 'node:fs';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useOptionsStore } from '../src/stores/options';
import { useTorahData } from '../src/composables/torahData';
import { stripShvaNa } from '../src/composables/utils';
import canonical226 from '../src/data/226/page_first_lines.json';
import canonical245 from '../src/data/245/page_first_lines.json';
import canonical248 from '../src/data/248/page_first_lines.json';
import experimental226 from '../experiments/shva-na/out/data/226.json';
import experimental245 from '../experiments/shva-na/out/data/245.json';
import experimental248 from '../experiments/shva-na/out/data/248.json';

type PageFirstLine = string[][];

const countChar = (text: string, char: string) =>
  Array.from(text).filter((candidate) => candidate === char).length;

const countMarks = (records: PageFirstLine[]) =>
  records.flat(2).reduce((total, fragment) => total + countChar(fragment, '\u05C8'), 0);

describe('Shva Na production integration', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('uses one canonical annotated file per layout, identical to the validated experiment', () => {
    expect(canonical226).toEqual(experimental226);
    expect(canonical245).toEqual(experimental245);
    expect(canonical248).toEqual(experimental248);
    expect(countMarks(canonical226 as PageFirstLine[])).toBe(399);
    expect(countMarks(canonical245 as PageFirstLine[])).toBe(522);
    expect(countMarks(canonical248 as PageFirstLine[])).toBe(514);
  });

  it('uses the canonical annotated text for every layout', () => {
    const options = useOptionsStore();

    options.changeTorahType('klaf_226');
    expect(useTorahData().pageFirstLines.value).toEqual(canonical226);
    options.changeTorahType('klaf_245');
    expect(useTorahData().pageFirstLines.value).toEqual(canonical245);
    options.changeTorahType('klaf_248');
    expect(useTorahData().pageFirstLines.value).toEqual(canonical248);
  });

  it('copies shva na as a regular shewa for now', () => {
    expect(stripShvaNa('בּ׈רֵאשִׁית')).toBe('בְּרֵאשִׁית');
    expect(stripShvaNa('שׁ׈נֵ֤י')).toBe('שְׁנֵ֤י');
  });

  it('ships the production WOFF2 font and its source/build files', () => {
    expect(existsSync('src/assets/fonts/TorahRollShlomoSemiStam.woff2')).toBe(true);
    expect(existsSync('tools/font/TorahRollShlomoSemiStam/TorahRollShlomoSemiStam.ttf')).toBe(true);
    expect(existsSync('tools/font/TorahRollShlomoSemiStam/build_shevana.py')).toBe(true);
    expect(existsSync('tools/font/TorahRollShlomoSemiStam/OFL.txt')).toBe(true);
    expect(existsSync('tools/font/TorahRollShlomoSemiStam/MIT-NOTICE.txt')).toBe(true);
  });
});
