// Standalone CLI: annotate any Torah first-line JSON with shva-na (U+05C8).
//
// Usage:
//   node experiments/shva-na/annotate-first-lines.mjs \
//     --first-lines src/data/250/page_first_lines.json \
//     --real-db src/data/250/real_db.json \
//     --out src/data/250/page_first_lines.json
//
// The canonical first-line JSON is now the single source of truth: --out may be
// the same path as --first-lines (the input is fully read before writing), or a
// separate file for review. Warnings (spelling/ketiv-qere differences, ambiguous
// or unmatched records, versification offsets, mark-level issues) are printed
// and written to a JSON report next to the output.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { createMamStore } from './lib/mam.mjs';
import { createMatcher, refKey } from './lib/match.mjs';
import { buildPageRefs, countRecordMarks, processRecord } from './lib/annotate.mjs';

const PINNED_MAM_COMMIT = '053cd9b6f5e83e39902bfe280f0887d824499680';

const usage = `Usage:
  node experiments/shva-na/annotate-first-lines.mjs \\
    --first-lines <page_first_lines.json> \\
    --real-db <real_db.json> \\
    [--out <annotated.json>] \\
    [--report <report.json>] \\
    [--mam-dir <MAM-basics checkout>] \\
    [--allow-revision-mismatch]

Defaults:
  --out     the --first-lines path itself (canonical in-place update)
  --report  <out>.report.json
  --mam-dir $MAM_BASICS_DIR or /tmp/mam-basics`;

const parseArgs = (argv) => {
  const options = {
    firstLines: null,
    realDb: null,
    out: null,
    report: null,
    mamDir: process.env.MAM_BASICS_DIR ?? '/tmp/mam-basics',
    allowRevisionMismatch: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    if (arg === '--first-lines') { options.firstLines = resolve(next); index += 1; continue; }
    if (arg === '--real-db') { options.realDb = resolve(next); index += 1; continue; }
    if (arg === '--out') { options.out = resolve(next); index += 1; continue; }
    if (arg === '--report') { options.report = resolve(next); index += 1; continue; }
    if (arg === '--mam-dir') { options.mamDir = resolve(next); index += 1; continue; }
    if (arg === '--allow-revision-mismatch') { options.allowRevisionMismatch = true; continue; }
    if (arg === '--help' || arg === '-h') { console.log(usage); process.exit(0); }
    throw new Error(`Unknown argument: ${arg}\n\n${usage}`);
  }

  if (!options.firstLines || !options.realDb) {
    throw new Error(`--first-lines and --real-db are required.\n\n${usage}`);
  }
  if (!options.out) {
    options.out = options.firstLines;
  }
  if (!options.report) options.report = `${options.out}.report.json`;
  return options;
};

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};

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
    throw new Error(`MAM-basics revision ${revision} does not match pinned ${PINNED_MAM_COMMIT}.`);
  }

  const records = readJson(options.firstLines);
  const realDb = readJson(options.realDb);
  if (!Array.isArray(records) || !Array.isArray(realDb)) {
    throw new Error('Both inputs must be JSON arrays.');
  }

  const pageRefs = buildPageRefs(realDb);
  const mamStore = createMamStore(options.mamDir);
  const matcher = createMatcher(mamStore);
  const cache = new Map();
  const warnings = [];
  const generated = [];

  const stats = {
    records: records.length,
    matched: 0,
    spellingDiff: 0,
    ambiguous: 0,
    unmatched: 0,
    marksInOutput: 0,
  };

  records.forEach((record, index) => {
    const page = index + 1;
    const ref = pageRefs[page];
    if (!ref) throw new Error(`real_db has no reference for page ${page}`);

    const key = `${JSON.stringify(record)}|${refKey(ref)}`;
    let processed = cache.get(key);
    if (!processed) {
      processed = processRecord({ record, ref, matcher });
      cache.set(key, processed);
    }
    generated.push(processed.record);

    if (processed.status === 'unique') stats.matched += 1;
    if (processed.status === 'spellingDiff') { stats.matched += 1; stats.spellingDiff += 1; }
    if (processed.status === 'ambiguous') stats.ambiguous += 1;
    if (processed.status === 'unmatched') stats.unmatched += 1;

    processed.spellingIssues.forEach((issue) => {
      warnings.push({ type: 'spelling-difference', page, ...issue });
      console.log(`page ${page} (${refKey(ref)}): spelling/ketiv-qere difference: ${issue.appWord} vs MAM ${issue.mamWord}; word left unchanged`);
    });
    processed.markIssues.forEach((issue) => {
      warnings.push({ type: 'mark-issue', page, ...issue });
      console.log(`page ${page} (${refKey(ref)}): ${issue.kind}: ${issue.originalWord} / MAM ${issue.mamWord}`);
    });
    processed.columnResults.forEach((column) => {
      if (column.widened && column.matches?.[0]) {
        warnings.push({
          type: 'versification-offset',
          page,
          ref: refKey(ref),
          matchedVerse: refKey(column.matches[0].verse),
          wordOffset: column.matches[0].wordOffset,
        });
        console.log(`page ${page}: app ref ${refKey(ref)} matched MAM ${refKey(column.matches[0].verse)} (versification offset)`);
      }
    });
    if (processed.status === 'ambiguous') {
      warnings.push({
        type: 'ambiguous',
        page,
        ref: refKey(ref),
        text: record,
        candidates: processed.columnResults.flatMap((column) => column.matches ?? []),
      });
      console.log(`page ${page} (${refKey(ref)}): AMBIGUOUS, left untouched`);
    }
    if (processed.status === 'unmatched') {
      warnings.push({ type: 'unmatched', page, ref: refKey(ref), text: record });
      console.log(`page ${page} (${refKey(ref)}): NO LOCAL MATCH, left untouched`);
    }
  });

  stats.marksInOutput = generated.reduce((total, record) => total + countRecordMarks(record), 0);
  writeJson(options.out, generated);
  writeJson(options.report, {
    source: options.firstLines,
    realDb: options.realDb,
    mamBasicsCommit: revision,
    pinnedMamBasicsCommit: PINNED_MAM_COMMIT,
    stats,
    warnings,
  });

  console.log('\nSummary:', JSON.stringify(stats));
  console.log(`Annotated file: ${options.out}`);
  console.log(`Warnings report: ${options.report} (${warnings.length} warnings)`);
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exit(1);
}
