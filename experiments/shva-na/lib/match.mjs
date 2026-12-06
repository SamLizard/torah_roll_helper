// Local, metadata-anchored matching of app first-line words to MAM verses.
// The layout's real_db reference is always the primary lookup key. The search
// window is a few adjacent verses only; the whole Tanakh is never scanned.

import { lettersOf, pointedSignature } from './text.mjs';

const refKey = ({ book, chapter, verse }) => `${book}:${chapter}:${verse}`;

const createMatcher = (mamStore) => {
  const sequence = mamStore.getVerseSequence();
  const indexByKey = new Map(sequence.map((ref, index) => [refKey(ref), index]));

  const buildWindow = (ref, back, forward) => {
    const refIndex = indexByKey.get(refKey(ref));
    if (refIndex == null) throw new Error(`Unknown MAM verse ${refKey(ref)}`);
    const start = Math.max(0, refIndex - back);
    const end = Math.min(sequence.length - 1, refIndex + forward);
    const words = [];
    const verseStarts = [];

    for (let index = start; index <= end; index += 1) {
      const verseRef = sequence[index];
      verseStarts.push({ index: words.length, ...verseRef });
      mamStore
        .getAnnotatedWords(verseRef.book, verseRef.chapter, verseRef.verse)
        .forEach((word) => words.push({ word, ...verseRef }));
    }

    return { words, verseStarts, refStartIndex: words.length === 0 ? 0 : verseStarts[refIndex - start].index };
  };

  const findCandidates = (ref, targetLetters, { back, forward, anywhere }) => {
    const window = buildWindow(ref, back, forward);
    const letterWords = window.words.map(({ word }) => lettersOf(word));
    const candidates = [];

    for (let start = 0; start < letterWords.length; start += 1) {
      if (!anywhere && start > window.refStartIndex) continue;
      if (start + targetLetters.length > letterWords.length) continue;

      let mismatches = 0;
      for (let offset = 0; offset < targetLetters.length; offset += 1) {
        if (letterWords[start + offset] !== targetLetters[offset]) mismatches += 1;
      }
      candidates.push({ start, mismatches });
    }

    return { window, candidates };
  };

  const selectBest = (window, candidates, targetWords) => {
    if (candidates.length === 0) return { status: 'none', matches: [] };
    const targetLength = targetWords.length;
    const best = Math.min(...candidates.map(({ mismatches }) => mismatches));
    const scored = candidates
      .filter(({ mismatches }) => mismatches === best)
      .map(({ start, mismatches }) => {
        let verseStart = window.verseStarts[0];
        for (const candidate of window.verseStarts) {
          if (candidate.index <= start) verseStart = candidate;
          else break;
        }
        const words = window.words.slice(start, start + targetLength).map(({ word }) => word);
        const pointedScore = words.reduce(
          (score, word, index) =>
            score + (pointedSignature(word) === pointedSignature(targetWords[index]) ? 1 : 0),
          0,
        );
        return {
          mismatches,
          pointedScore,
          verse: { book: verseStart.book, chapter: verseStart.chapter, verse: verseStart.verse },
          wordOffset: start - verseStart.index,
          words,
        };
      });

    // Nikkud and taamim are a tie-breaker only: the letter skeleton and the
    // metadata anchor remain the primary match criteria.
    const bestPointed = Math.max(...scored.map(({ pointedScore }) => pointedScore));
    const matches = scored.filter(({ pointedScore }) => pointedScore === bestPointed);
    return { status: matches.length === 1 ? 'unique' : 'ambiguous', matches };
  };

  const runPass = (ref, targetWords, options) => {
    const targetLetters = targetWords.map(lettersOf);
    const { window, candidates } = findCandidates(ref, targetLetters, options);
    const exact = candidates.filter(({ mismatches }) => mismatches === 0);
    if (exact.length > 0) return { ...selectBest(window, exact, targetWords), window, mode: 'exact' };

    const threshold = Math.max(1, Math.floor(targetLetters.length / 4));
    const relaxed = candidates.filter(({ mismatches }) => mismatches <= threshold);
    if (relaxed.length === 0) return { status: 'none', matches: [], window, mode: 'relaxed' };
    return { ...selectBest(window, relaxed, targetWords), window, mode: 'relaxed' };
  };

  const matchRecord = (ref, targetWords) => {
    const targetLetters = targetWords.map(lettersOf);
    if (targetLetters.length === 0) {
      return { status: 'empty', matches: [], mode: 'exact', widened: false, targetWords };
    }

    const tight = runPass(ref, targetWords, { back: 1, forward: 2, anywhere: false });
    if (tight.status === 'unique') {
      const match = tight.matches[0];
      return {
        status: match.mismatches === 0 ? 'unique' : 'spellingDiff',
        matches: [match],
        mode: tight.mode,
        widened: false,
        targetWords,
      };
    }
    if (tight.status === 'ambiguous') {
      return { status: 'ambiguous', matches: tight.matches, mode: tight.mode, widened: false, targetWords };
    }

    // Versification differences (notably the two Decalogue chapters) can put
    // the first word two or three MAM verses away from the app reference.
    // Widen locally; still no whole-Torah search.
    const wide = runPass(ref, targetWords, { back: 4, forward: 4, anywhere: true });
    if (wide.status === 'unique') {
      const match = wide.matches[0];
      return {
        status: match.mismatches === 0 ? 'unique' : 'spellingDiff',
        matches: [match],
        mode: wide.mode,
        widened: true,
        targetWords,
      };
    }
    if (wide.status === 'ambiguous') {
      return { status: 'ambiguous', matches: wide.matches, mode: wide.mode, widened: true, targetWords };
    }

    return { status: 'unmatched', matches: [], mode: wide.mode, widened: true, targetWords };
  };

  return { sequence, matchRecord, refKey };
};

export { createMatcher, refKey };
