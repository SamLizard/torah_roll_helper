// MAM-parsed-plus access and the source-shaped SDS annotation workflow.
// Uses the vendored official applySds() implementation; no linguistic rules are
// reimplemented here.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applySds } from '../vendor/sds.mjs';
import { tokenizeDisplay } from './text.mjs';

const BOOKS = {
  1: { name: 'Genesis', file: 'A1-Genesis.json' },
  2: { name: 'Exodus', file: 'A2-Exodus.json' },
  3: { name: 'Levit', file: 'A3-Levit.json' },
  4: { name: 'Numbers', file: 'A4-Numbers.json' },
  5: { name: 'Deuter', file: 'A5-Deuter.json' },
};

const SIDECAR_SCHEMA = 'mam-sheva-dagesh-sidecar-v2';

// Scripture-bearing fields, mirroring the documented SDS template policy.
const TEXT_FIELDS = new Map([
  ['מ:אות-ג', '1'], ['מ:אות-ק', '1'], ['מ:אות תלויה', '1'], ['מודגש', '1'],
  ['מ:סיום בטוב', '1'], ['נוסח', '1'], ['מ:סילוק לפני געיה', '1'],
  ['מ:הערה-2', '1'], ['כו״ק', '2'], ['קו״כ', '2'], ['מ:כו״ק מיוחד', '2'],
]);

const CHOICE_FIELDS = new Map([
  ['מ:קו״כ-אם-2', '3'], // pointed qere
  ['מ:דחי', '1'],
  ['מ:צינור', '1'],
  ['מ:קמץ', 'ד'], // documented MAM variant
  ['מ:כפול', 'א'], // first cantillation strand; letters/vowels are shared
]);

const BOUNDARY_TEMPLATES = new Set([
  'מ:אין פרשה בתחילת פרק', 'מ:אין פרשה בתחילת פרק בספרי אמ״ת',
  'מ:אין רווח של פרשה בתחילת פרשת השבוע', 'מ:ששש',
  'ר0', 'ר1', 'ר2', 'ר3', 'ר4', 'מ:פסק', 'מ:מקף אפור',
  'סס', 'ססס', 'פפ', 'פפפ', 'כתיב ולא קרי',
]);

const COPY_TEMPLATES = new Set([
  'מ:לגרמיה-2', 'ש', 'מ:נו״ן הפוכה', 'מ:ספר חדש',
  'מ:רווח בתרי עשר בפסוק הראשון', 'מ:רווח לספר בתהלים בפסוק הראשון',
  'מ:קישור בהערה', 'מ:קישור פנימי בהערה', 'מ:פסוק', 'מ:עלייה',
]);

const QERE_ONLY = 'קרי ולא כתיב';
const SPECIAL_LETTER = 'מ:אות-מיוחדת-במילה';

// Flatten only the annotatable Scripture of a MAM-parsed-plus row. Alternatives
// choose the qere/documented branch; boundary templates become a space so
// adjacent words do not merge.
const extractScripture = (row) => {
  let out = '';

  const walk = (node) => {
    if (typeof node === 'string') {
      out += node;
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node === null || typeof node !== 'object') return;

    const name = String(node.tmpl_name).replaceAll('"', '״');
    const params = node.tmpl_params ?? {};

    if (TEXT_FIELDS.has(name)) {
      walk(params[TEXT_FIELDS.get(name)]);
      return;
    }
    if (CHOICE_FIELDS.has(name)) {
      walk(params[CHOICE_FIELDS.get(name)]);
      return;
    }
    if (BOUNDARY_TEMPLATES.has(name)) {
      out += ' ';
      return;
    }
    if (COPY_TEMPLATES.has(name)) return;
    if (name === QERE_ONLY) {
      walk(params['2']);
      return;
    }
    if (name === SPECIAL_LETTER) {
      walk(params['2']);
      return;
    }
    throw new Error(`Unknown MAM template in Scripture: ${name}`);
  };

  walk(row[2]);
  return out;
};

const createMamStore = (mamDir) => {
  const parsedCache = new Map();
  const sidecarCache = new Map();
  const annotatedWordsCache = new Map();
  const stats = { versesProcessed: 0 };

  const loadParsed = (book) => {
    if (!parsedCache.has(book)) {
      const meta = BOOKS[book];
      if (!meta) throw new Error(`Unknown Torah book number ${book}`);
      parsedCache.set(book, JSON.parse(readFileSync(join(mamDir, 'MAM-parsed', 'plus', meta.file), 'utf8')));
    }
    return parsedCache.get(book);
  };

  const loadSidecar = (book) => {
    if (!sidecarCache.has(book)) {
      const meta = BOOKS[book];
      if (!meta) throw new Error(`Unknown Torah book number ${book}`);
      sidecarCache.set(book, JSON.parse(readFileSync(join(mamDir, 'Sheva-dagesh-sidecar', meta.file), 'utf8')));
    }
    return sidecarCache.get(book);
  };

  const getRow = (book, chapter, verse) => {
    const row = loadParsed(book).book39s[0].chapters[String(chapter)]?.[String(verse)];
    if (!row) throw new Error(`Missing MAM verse ${BOOKS[book]?.name ?? book} ${chapter}:${verse}`);
    return row;
  };

  const getSidecarEntries = (book, chapter, verse) =>
    loadSidecar(book).entries
      .filter((entry) => entry.chapter === chapter && entry.verse === verse)
      .map(({ path, offset, form }) => ({ path, offset, form }));

  const getAnnotatedText = (book, chapter, verse) => {
    const row = getRow(book, chapter, verse);
    const entries = getSidecarEntries(book, chapter, verse);
    const marked = applySds(
      { book: BOOKS[book].name, chapter, verse, row },
      { schema: SIDECAR_SCHEMA, book: BOOKS[book].name, chapter, verse, entries },
    );
    stats.versesProcessed += 1;
    return extractScripture(marked.row);
  };

  const getAnnotatedWords = (book, chapter, verse) => {
    const key = `${book}:${chapter}:${verse}`;
    if (!annotatedWordsCache.has(key)) {
      const text = getAnnotatedText(book, chapter, verse);
      annotatedWordsCache.set(key, tokenizeDisplay({ text, map: [], raw: text }).map((word) => word.text));
    }
    return annotatedWordsCache.get(key);
  };

  const getVerseSequence = () => {
    const sequence = [];
    Object.keys(BOOKS).map(Number).sort((a, b) => a - b).forEach((book) => {
      const chapters = loadParsed(book).book39s[0].chapters;
      Object.keys(chapters).map(Number).sort((a, b) => a - b).forEach((chapter) => {
        Object.keys(chapters[String(chapter)]).map(Number).sort((a, b) => a - b)
          .forEach((verse) => sequence.push({ book, chapter, verse }));
      });
    });
    return sequence;
  };

  return { BOOKS, stats, getRow, getSidecarEntries, getAnnotatedText, getAnnotatedWords, getVerseSequence };
};

export { BOOKS, SIDECAR_SCHEMA, createMamStore, extractScripture };
