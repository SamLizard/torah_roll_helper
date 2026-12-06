// Reproducible generator for the shva-na experiment.
//
// Usage (from the repository root):
//   node experiments/shva-na/generate.mjs --mam-dir /tmp/mam-basics
//   node experiments/shva-na/generate.mjs --sample-only
//
// The MAM-basics checkout is pinned to PINNED_MAM_COMMIT. The script never
// writes to the original page_first_lines.json / real_db.json files.

import { execFileSync } from 'node:child_process';
import process from 'node:process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMamStore } from './lib/mam.mjs';
import { createMatcher, refKey } from './lib/match.mjs';
import {
  SHEWA,
  VOCAL_SHEWA,
  STRONG_DOT,
  lettersOf,
  toDisplay,
  tokenizeDisplay,
  transferAnnotations,
  applyReplacements,
  splitAnnotatedFragments,
  formatCodePoints,
  countChar,
} from './lib/text.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, '..', '..');
const PINNED_MAM_COMMIT = '053cd9b6f5e83e39902bfe280f0887d824499680';
const ACTIVE_LAYOUTS = ['226', '245', '248'];
const AUXILIARY_FILES = [
  {
    id: '248_rabbi',
    file: 'src/data/248/page_first_lines_rabbi.json',
    reason: 'Auxiliary reference copy used to correct the 248 layout; it is not loaded by the app and has no independent per-page verse metadata. Skipped to avoid guessing.',
  },
];
const DEFAULT_OUT_DIR = join(REPO_ROOT, 'src', 'data', 'experimental', 'shva-na');
const DEFAULT_REPORT_DIR = join(SCRIPT_DIR, 'out');

const parseArgs = (argv) => {
  const options = {
    mamDir: process.env.MAM_BASICS_DIR ?? '/tmp/mam-basics',
    outDir: DEFAULT_OUT_DIR,
    reportDir: DEFAULT_REPORT_DIR,
    layouts: ACTIVE_LAYOUTS,
    sampleOnly: false,
    allowRevisionMismatch: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    if (arg === '--mam-dir') { options.mamDir = resolve(next); index += 1; continue; }
    if (arg === '--out-dir') { options.outDir = resolve(next); index += 1; continue; }
    if (arg === '--report-dir') { options.reportDir = resolve(next); index += 1; continue; }
    if (arg === '--layouts') { options.layouts = next.split(',').map((value) => value.trim()); index += 1; continue; }
    if (arg === '--sample-only') { options.sampleOnly = true; continue; }
    if (arg === '--allow-revision-mismatch') { options.allowRevisionMismatch = true; continue; }
    if (arg === '--help') {
      console.log('Usage: node experiments/shva-na/generate.mjs [--mam-dir DIR] [--layouts 226,245,248] [--sample-only] [--allow-revision-mismatch]');
      process.exit(0);
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  return options;
};

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};

const getLayoutPath = (layout) => join(REPO_ROOT, 'src', 'data', layout, 'page_first_lines.json');
const getRealDbPath = (layout) => join(REPO_ROOT, 'src', 'data', layout, 'real_db.json');

const buildPageRefs = (realDb) => {
  const pageRefs = [];
  realDb.forEach((bookEntries, bookIndex) => {
    bookEntries.forEach(([chapter, verse, page]) => {
      pageRefs[page] = { book: bookIndex + 1, chapter, verse };
    });
  });
  return pageRefs;
};

const countRecordMarks = (record) =>
  record.flat(2).reduce((total, fragment) => total + countChar(fragment, VOCAL_SHEWA), 0);

const processRecord = ({ record, ref, matcher }) => {
  const resultColumns = [];
  const columnResults = [];
  let recordMarks = 0;
  let wordsTotal = 0;
  let wordsMatched = 0;
  let spellingDiffWords = 0;
  const spellingIssues = [];
  const markIssues = [];

  record.forEach((column) => {
    const combinedRaw = column.join(' ');
    const display = toDisplay(combinedRaw);
    const words = tokenizeDisplay(display);
    const targetWords = words.map((word) => word.text);

    if (targetWords.length === 0) {
      resultColumns.push([...column]);
      columnResults.push({ status: 'empty', matches: [], targetWords });
      return;
    }

    const match = matcher.matchRecord(ref, targetWords);
    const baseColumnResult = {
      status: match.status,
      mode: match.mode,
      widened: match.widened,
      matches: match.matches,
      targetWords,
    };

    if (match.status !== 'unique' && match.status !== 'spellingDiff') {
      resultColumns.push([...column]);
      columnResults.push(baseColumnResult);
      return;
    }

    const matchedWords = match.matches[0].words;
    if (matchedWords.length !== words.length) {
      throw new Error(`Internal alignment error at ${refKey(ref)}: ${matchedWords.length} MAM words vs ${words.length} app words`);
    }

    const replacements = [];
    words.forEach((word, wordIndex) => {
      const transfer = transferAnnotations({
        mamWord: matchedWords[wordIndex],
        displayWord: word,
        displayMap: display.map,
      });

      wordsTotal += 1;
      if (transfer.spellingDiffers) {
        spellingDiffWords += 1;
        spellingIssues.push({
          ref: refKey(ref),
          wordIndex,
          appWord: word.text,
          mamWord: matchedWords[wordIndex],
        });
        return;
      }

      wordsMatched += 1;
      replacements.push(...transfer.replacements);
      recordMarks += transfer.stats.vocalShewaInserted;
      markIssues.push(...transfer.issues.map((issue) => ({ ...issue, ref: refKey(ref), wordIndex })));
    });

    const annotatedCombined = applyReplacements(combinedRaw, replacements);
    const restored = annotatedCombined.replaceAll(VOCAL_SHEWA, SHEWA);
    if (restored !== combinedRaw) {
      throw new Error(`Invariant failed at ${refKey(ref)}: annotation changed more than U+05B0 -> U+05C8`);
    }
    if (annotatedCombined.includes(STRONG_DOT)) {
      throw new Error(`Unexpected U+05C9 in output at ${refKey(ref)}`);
    }

    resultColumns.push(splitAnnotatedFragments(annotatedCombined, column));
    columnResults.push({
      ...baseColumnResult,
      annotatedWords: words.map((word) => word.text),
      matchedMamWords: matchedWords,
      marksInserted: replacements.length,
    });
  });

  const statuses = columnResults.map(({ status }) => status);
  let status = 'unique';
  if (statuses.some((value) => value === 'unmatched')) status = 'unmatched';
  else if (statuses.some((value) => value === 'ambiguous')) status = 'ambiguous';
  else if (statuses.some((value) => value === 'spellingDiff')) status = 'spellingDiff';

  return {
    record: resultColumns,
    status,
    columnResults,
    wordsTotal,
    wordsMatched,
    spellingDiffWords,
    spellingIssues,
    markIssues,
    marksInserted: recordMarks,
  };
};

const findSamplePages = (pageRefList, layout, results, generated) => {
  const samples = [];
  for (let book = 1; book <= 5; book += 1) {
    let chosen = null;
    for (let page = 1; page < pageRefList.length; page += 1) {
      const ref = pageRefList[page];
      const result = results[layout][page - 1];
      if (!ref || ref.book !== book || !result) continue;
      if (result.status === 'unmatched' || result.status === 'ambiguous') continue;
      const matchesInBook = result.columnResults.some((column) =>
        column.matches?.[0]?.verse?.book === book);
      if (!matchesInBook) continue;
      if (countRecordMarks(generated[layout][page - 1]) === 0) continue;
      chosen = page;
      break;
    }
    if (chosen != null) samples.push({ book, page: chosen });
  }
  return samples;
};

const buildExamples = ({ samples, layout, original, generated, pageRefs }) =>
  samples.map(({ book, page }) => {
    const originalRecord = original[layout][page - 1];
    const generatedRecord = generated[layout][page - 1];
    const originalWords = originalRecord.flat(2).join(' ').split(/\s+/u);
    const annotatedWords = generatedRecord.flat(2).join(' ').split(/\s+/u);
    const changedWords = [];

    annotatedWords.forEach((word, index) => {
      if (word === originalWords[index] || !word.includes(VOCAL_SHEWA)) return;
      changedWords.push({
        original: originalWords[index],
        annotated: word,
        codePoints: formatCodePoints(word),
      });
    });

    return {
      book,
      layout,
      page,
      ref: pageRefs[layout][page],
      original: originalRecord,
      annotated: generatedRecord,
      changedWords: changedWords.slice(0, 6),
      marks: countRecordMarks(generatedRecord),
    };
  });

const main = () => {
  const options = parseArgs(process.argv.slice(2));

  let revision = 'unknown';
  try {
    revision = execFileSync('git', ['-C', options.mamDir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    if (!options.allowRevisionMismatch) {
      throw new Error(`Cannot read MAM-basics revision in ${options.mamDir}. Clone it or pass --mam-dir.`);
    }
  }
  if (!options.allowRevisionMismatch && revision !== PINNED_MAM_COMMIT) {
    throw new Error(`MAM-basics revision ${revision} does not match pinned ${PINNED_MAM_COMMIT}. Use --allow-revision-mismatch to override.`);
  }

  const mamStore = createMamStore(options.mamDir);
  const matcher = createMatcher(mamStore);

  const original = {};
  const pageRefs = {};
  options.layouts.forEach((layout) => {
    original[layout] = readJson(getLayoutPath(layout));
    pageRefs[layout] = buildPageRefs(readJson(getRealDbPath(layout)));
  });

  const results = {};
  const generated = {};
  const cache = new Map();
  const stats = {
    totalRecords: 0,
    uniqueRecords: 0,
    duplicateRecords: 0,
    matchedRecords: 0,
    spellingDiffRecords: 0,
    ambiguousRecords: 0,
    unmatchedRecords: 0,
    wordsTotal: 0,
    wordsMatched: 0,
    spellingDiffWords: 0,
    marksInsertedUnique: 0,
    markIssues: 0,
  };
  const unresolved = [];
  const spellingIssues = [];
  const markIssues = [];
  const widenedMatches = [];
  const matchLocations = { atRefStart: 0, previousVerse: 0, insideReferencedVerse: 0, otherVerse: 0 };

  options.layouts.forEach((layout) => {
    results[layout] = [];
    generated[layout] = [];
    stats.totalRecords += original[layout].length;

    original[layout].forEach((record, pageIndex) => {
      const page = pageIndex + 1;
      const ref = pageRefs[layout][page];
      if (!ref) throw new Error(`Missing real_db reference for layout ${layout} page ${page}`);
      const cacheKey = `${JSON.stringify(record)}|${refKey(ref)}`;

      let processed = cache.get(cacheKey);
      if (!processed) {
        processed = processRecord({ record, ref, matcher });
        cache.set(cacheKey, processed);
        stats.uniqueRecords += 1;
        stats.wordsTotal += processed.wordsTotal;
        stats.wordsMatched += processed.wordsMatched;
        stats.spellingDiffWords += processed.spellingDiffWords;
        stats.marksInsertedUnique += processed.marksInserted;
        spellingIssues.push(...processed.spellingIssues.map((issue) => ({ layout, page, ...issue })));
        markIssues.push(...processed.markIssues.map((issue) => ({ layout, page, ...issue })));
      }

      results[layout][pageIndex] = processed;
      generated[layout][pageIndex] = processed.record;

      if (processed.status === 'unique' || processed.status === 'spellingDiff') {
        stats.matchedRecords += 1;
        if (processed.status === 'spellingDiff') stats.spellingDiffRecords += 1;
      } else if (processed.status === 'ambiguous') {
        stats.ambiguousRecords += 1;
      } else {
        stats.unmatchedRecords += 1;
      }

      processed.columnResults.forEach((column) => {
        const match = column.matches?.[0];
        if (!match) return;
        const sameVerse = match.verse.book === ref.book
          && match.verse.chapter === ref.chapter
          && match.verse.verse === ref.verse;
        if (sameVerse && match.wordOffset === 0) matchLocations.atRefStart += 1;
        else if (sameVerse) matchLocations.insideReferencedVerse += 1;
        else if (!column.widened) matchLocations.previousVerse += 1;
        else matchLocations.otherVerse += 1;

        if (column.widened) {
          widenedMatches.push({
            layout,
            page,
            ref: refKey(ref),
            matchedVerse: refKey(match.verse),
            wordOffset: match.wordOffset,
            mode: column.mode,
          });
        }
      });

      if (processed.status === 'ambiguous' || processed.status === 'unmatched') {
        unresolved.push({
          layout,
          page,
          ref,
          status: processed.status,
          text: record,
          candidates: processed.columnResults.flatMap((column) => column.matches ?? []),
        });
      }
    });
  });

  stats.duplicateRecords = stats.totalRecords - stats.uniqueRecords;
  stats.markIssues = markIssues.length;

  const samples = findSamplePages(pageRefs['245'], '245', results, generated);
  const examples = buildExamples({ samples, layout: '245', original, generated, pageRefs });

  if (options.sampleOnly) {
    const sampleReport = { revision, pinned: PINNED_MAM_COMMIT, examples };
    writeJson(join(options.reportDir, 'sample-validation.json'), sampleReport);
    examples.forEach((example) => {
      console.log(`\nBook ${example.book} | layout ${example.layout} page ${example.page} | ref ${refKey(example.ref)}`);
      console.log('ORIGINAL :', JSON.stringify(example.original));
      console.log('ANNOTATED:', JSON.stringify(example.annotated));
      example.changedWords.forEach((word) => {
        console.log(`  ${word.original}  ->  ${word.annotated}`);
        console.log(`  ${word.codePoints}`);
      });
    });
    console.log('\nSample validation written to', join(options.reportDir, 'sample-validation.json'));
    return;
  }

  options.layouts.forEach((layout) => {
    writeJson(join(options.outDir, `${layout}.json`), generated[layout]);
  });

  const meta = {
    experiment: 'shva-na-preview',
    mamBasicsCommit: revision,
    pinnedMamBasicsCommit: PINNED_MAM_COMMIT,
    layouts: Object.fromEntries(options.layouts.map((layout) => [layout, {
      records: generated[layout].length,
      marksInOutput: generated[layout].reduce((total, record) => total + countRecordMarks(record), 0),
    }])),
    auxiliaryFilesNotProcessed: AUXILIARY_FILES,
    note: 'Generated from the original page_first_lines.json files. U+05C8 replaces U+05B0 only; no other character is changed.',
  };
  writeJson(join(options.outDir, 'meta.json'), meta);

  const report = {
    revision,
    pinned: PINNED_MAM_COMMIT,
    stats,
    perLayout: Object.fromEntries(options.layouts.map((layout) => [layout, {
      records: original[layout].length,
      matched: results[layout].filter((result) => result.status === 'unique' || result.status === 'spellingDiff').length,
      ambiguous: results[layout].filter((result) => result.status === 'ambiguous').length,
      unmatched: results[layout].filter((result) => result.status === 'unmatched').length,
      marksInOutput: generated[layout].reduce((total, record) => total + countRecordMarks(record), 0),
    }])),
    unresolved,
    spellingIssues,
    markIssues,
    widenedMatches,
    matchLocations,
    auxiliaryFilesNotProcessed: AUXILIARY_FILES,
  };
  writeJson(join(options.reportDir, 'report.json'), report);
  writeJson(join(options.reportDir, 'unresolved.json'), unresolved);
  writeJson(join(options.reportDir, 'examples.json'), examples);

  const reportMd = [
    '# Shva-na experiment report',
    '',
    `MAM-basics revision: \`${revision}\` (pinned: \`${PINNED_MAM_COMMIT}\`)`,
    '',
    '## Statistics',
    '',
    `- Total first-line records: ${stats.totalRecords}`,
    `- Unique records processed: ${stats.uniqueRecords}`,
    `- Duplicate records reused: ${stats.duplicateRecords}`,
    `- Matched records: ${stats.matchedRecords} (of which ${stats.spellingDiffRecords} with spelling differences)`,
    `- Ambiguous records left untouched: ${stats.ambiguousRecords}`,
    `- Unmatched records left untouched: ${stats.unmatchedRecords}`,
    `- Words matched: ${stats.wordsMatched} / ${stats.wordsTotal}`,
    `- Words with spelling differences: ${stats.spellingDiffWords}`,
    `- U+05C8 marks inserted (unique records): ${stats.marksInsertedUnique}`,
    `- MAM verses processed with applySds(): ${mamStore.stats.versesProcessed}`,
    `- Mark-level issues recorded: ${stats.markIssues}`,
    '',
    '## Per layout',
    '',
    ...options.layouts.map((layout) => `- ${layout}: ${report.perLayout[layout].matched}/${report.perLayout[layout].records} matched, ${report.perLayout[layout].ambiguous} ambiguous, ${report.perLayout[layout].unmatched} unmatched, ${report.perLayout[layout].marksInOutput} U+05C8 in output`),
    '',
    '## Representative examples (layout 245)',
    '',
    ...examples.flatMap((example) => [
      `### Book ${example.book}, page ${example.page} (${refKey(example.ref)})`,
      '',
      `Original: ${JSON.stringify(example.original)}`,
      '',
      `Annotated: ${JSON.stringify(example.annotated)}`,
      '',
      ...example.changedWords.flatMap((word) => [
        `- ${word.original} -> ${word.annotated}`,
        `  - ${word.codePoints}`,
      ]),
      '',
    ]),
    '## Notes',
    '',
    `- Match locations: ${matchLocations.atRefStart} at the referenced verse start, ${matchLocations.previousVerse} in the previous verse (normal when a page starts mid-verse), ${matchLocations.insideReferencedVerse} inside the referenced verse, ${matchLocations.otherVerse} in a more distant verse.`,
    `- Widened local matches (MAM versification differs, e.g. the Decalogue chapters): ${widenedMatches.length}. Details in \`report.json\` under \`widenedMatches\`.`,
    '- `page_first_lines_rabbi.json` is an auxiliary reference copy, not an active app layout, and has no independent verse metadata; it was not processed.',
    '',
  ].join('\n');
  writeFileSync(join(options.reportDir, 'report.md'), `${reportMd}\n`);

  console.log(JSON.stringify({ stats, perLayout: report.perLayout, revision }, null, 2));
  console.log(`Generated data: ${options.outDir}`);
  console.log(`Report: ${join(options.reportDir, 'report.md')}`);
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exit(1);
}
