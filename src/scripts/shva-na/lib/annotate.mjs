// Shared first-line annotation logic, used by both the experiment generator
// and the standalone annotate-first-lines CLI.

import { refKey } from './match.mjs';
import {
  SHEWA,
  VOCAL_SHEWA,
  STRONG_DOT,
  toDisplay,
  tokenizeDisplay,
  transferAnnotations,
  applyReplacements,
  splitAnnotatedFragments,
  countChar,
} from './text.mjs';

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
    // The canonical input may already contain U+05C8 (the annotator is
    // idempotent). Compare both sides with the mark folded back to U+05B0.
    const baseline = combinedRaw.replaceAll(VOCAL_SHEWA, SHEWA);
    const restored = annotatedCombined.replaceAll(VOCAL_SHEWA, SHEWA);
    if (restored !== baseline) {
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


export { buildPageRefs, countRecordMarks, processRecord };
