// Hebrew text utilities for the shva-na experiment.
// Matching uses letters only; annotation transfer is per-letter and only ever
// replaces an existing U+05B0 with U+05C8. No other character is modified.

const HEBREW_LETTER = /[\u05D0-\u05EA]/u;
const SEPARATORS = new Set([' ', '\u05BE', '-', '\u05C0', '~', '\u00A0']);
const SHEWA = '\u05B0';
const VOCAL_SHEWA = '\u05C8';
const DAGESH = '\u05BC';
const STRONG_DOT = '\u05C9';

const lettersOf = (text) => Array.from(text).filter((char) => HEBREW_LETTER.test(char)).join('');

// Pointed signature used only to break ties between otherwise identical
// letter-skeleton matches. U+05C8/U+05C9 are folded back to their generic
// equivalents, and meteg is ignored because it is not part of the distinction.
const POINTED_MARK = /[\u0591-\u05BC\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7\u034F]/u;
const pointedSignature = (text) =>
  Array.from(text)
    .map((char) => {
      if (char === VOCAL_SHEWA) return SHEWA;
      if (char === STRONG_DOT) return DAGESH;
      return char;
    })
    .filter((char) => HEBREW_LETTER.test(char) || POINTED_MARK.test(char))
    .join('');


// Convert the app's raw first-line fragment into the text that is actually
// displayed with niqqud (qere for qere/ketiv, parasha markers hidden), while
// keeping a map from each displayed code-unit index back to its raw index.
const toDisplay = (raw) => {
  const chars = Array.from(raw);
  const out = [];
  const map = [];
  let rawIndex = 0;

  const pushText = (text, startRawIndex) => {
    let index = startRawIndex;
    Array.from(text).forEach((char) => {
      out.push(char);
      map.push(index);
      index += char.length;
    });
  };

  let i = 0;
  while (i < chars.length) {
    const rest = chars.slice(i).join('');

    if (rest.startsWith('#(פ)')) {
      i += 4;
      rawIndex += 4;
      continue;
    }
    if (rest.startsWith('(׆)#') || rest.startsWith('#(׆)')) {
      pushText(' ׆ ', -1);
      i += 4;
      rawIndex += 4;
      continue;
    }
    if (rest.startsWith('#[')) {
      const close = rest.indexOf(']');
      if (close === -1) throw new Error(`Unclosed qere/ketiv bracket in ${raw}`);

      // Hide the unpointed ketiv: remove what was emitted since the last
      // space/maqaf, then emit the pointed qere from inside the brackets.
      let cut = out.length;
      while (cut > 0 && !SEPARATORS.has(out[cut - 1])) cut -= 1;
      out.length = cut;
      map.length = cut;
      pushText(rest.slice(2, close), rawIndex + 2);
      const consumed = close + 1;
      i += consumed;
      rawIndex += consumed;
      continue;
    }

    const char = chars[i];
    out.push(char);
    map.push(rawIndex);
    i += 1;
    rawIndex += char.length;
  }

  return { text: out.join(''), map, raw };
};

const tokenizeDisplay = (display) => {
  const words = [];
  let current = null;
  let index = 0;

  const flush = (end) => {
    if (current) {
      current.end = end;
      words.push(current);
      current = null;
    }
  };

  Array.from(display.text).forEach((char) => {
    if (SEPARATORS.has(char)) {
      flush(index);
    } else {
      if (!current) current = { start: index, end: index, text: '' };
      current.text += char;
    }
    index += char.length;
  });
  flush(index);

  return words
    .filter((word) => Array.from(word.text).some((char) => HEBREW_LETTER.test(char)))
    .map((word) => ({
      ...word,
      rawStart: display.map[word.start] ?? -1,
      rawEnd: display.map[word.end - 1] ?? -1,
    }));
};

// Split a word into Hebrew letters with the non-letter marks that follow each
// letter (vowels, cantillation, punctuation). Indices are code-unit offsets in
// the original word string.
const clustersOf = (text) => {
  const clusters = [];
  let index = 0;
  Array.from(text).forEach((char) => {
    if (HEBREW_LETTER.test(char)) {
      clusters.push({ letter: char, marks: [] });
    } else if (clusters.length > 0) {
      clusters[clusters.length - 1].marks.push({ char, index });
    }
    index += char.length;
  });
  return clusters;
};

const transferAnnotations = ({ mamWord, displayWord, displayOffset, displayMap }) => {
  const mamClusters = clustersOf(mamWord);
  const originalClusters = clustersOf(displayWord.text);
  const replacements = [];
  const issues = [];
  const stats = {
    lettersMatched: 0,
    vocalShewaInserted: 0,
    restingShewaKept: 0,
    alreadyAnnotated: 0,
    missingOriginalShewa: 0,
    originalShewaNotInMam: 0,
    dageshChazakSeen: 0,
  };

  if (lettersOf(mamWord) !== lettersOf(displayWord.text)) {
    return { replacements, issues, stats, spellingDiffers: true };
  }

  stats.lettersMatched = mamClusters.length;

  mamClusters.forEach((mamCluster, clusterIndex) => {
    const originalCluster = originalClusters[clusterIndex];
    const mamHasVocal = mamCluster.marks.some(({ char }) => char === VOCAL_SHEWA);
    const mamHasResting = mamCluster.marks.some(({ char }) => char === SHEWA);
    const originalShewa = originalCluster.marks.find(({ char }) => char === SHEWA);
    const originalHasVocal = originalCluster.marks.some(({ char }) => char === VOCAL_SHEWA);

    if (mamCluster.marks.some(({ char }) => char === STRONG_DOT)) stats.dageshChazakSeen += 1;

    if (mamHasVocal) {
      if (originalShewa) {
        const displayCharIndex = displayWord.start + originalShewa.index;
        const rawIndex = displayMap[displayCharIndex];
        if (rawIndex == null || rawIndex < 0) {
          issues.push({ kind: 'unmapped-shewa', mamWord, originalWord: displayWord.text, letter: mamCluster.letter });
          return;
        }
        replacements.push({ rawIndex, from: SHEWA, to: VOCAL_SHEWA });
        stats.vocalShewaInserted += 1;
      } else if (originalHasVocal) {
        stats.alreadyAnnotated += 1;
      } else {
        stats.missingOriginalShewa += 1;
        issues.push({
          kind: 'mam-vocal-shewa-without-original-shewa',
          mamWord,
          originalWord: displayWord.text,
          letter: mamCluster.letter,
        });
      }
      return;
    }

    if (mamHasResting && originalShewa) {
      stats.restingShewaKept += 1;
      return;
    }

    if (originalShewa && !mamHasResting) {
      stats.originalShewaNotInMam += 1;
      issues.push({
        kind: 'original-shewa-not-in-mam',
        mamWord,
        originalWord: displayWord.text,
        letter: mamCluster.letter,
      });
    }
  });

  return { replacements, issues, stats, spellingDiffers: false };
};

const applyReplacements = (raw, replacements) => {
  const chars = raw.split('');
  replacements.forEach(({ rawIndex, from, to }) => {
    if (chars[rawIndex] !== from) {
      throw new Error(`Expected ${JSON.stringify(from)} at raw index ${rawIndex}, found ${JSON.stringify(chars[rawIndex])}`);
    }
    chars[rawIndex] = to;
  });
  return chars.join('');
};

const splitAnnotatedFragments = (annotatedCombined, fragments) => {
  const result = [];
  let position = 0;
  fragments.forEach((fragment, index) => {
    result.push(annotatedCombined.slice(position, position + fragment.length));
    position += fragment.length;
    if (index < fragments.length - 1) {
      if (annotatedCombined[position] !== ' ') throw new Error('Fragment separator changed');
      position += 1;
    }
  });
  if (position !== annotatedCombined.length) throw new Error('Annotated fragment length mismatch');
  return result;
};

const formatCodePoints = (text) =>
  Array.from(text)
    .map((char) => `${char} U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)
    .join(' ');

const countChar = (text, char) => Array.from(text).filter((candidate) => candidate === char).length;

export {
  HEBREW_LETTER,
  SEPARATORS,
  SHEWA,
  VOCAL_SHEWA,
  DAGESH,
  STRONG_DOT,
  lettersOf,
  pointedSignature,
  toDisplay,
  tokenizeDisplay,
  clustersOf,
  transferAnnotations,
  applyReplacements,
  splitAnnotatedFragments,
  formatCodePoints,
  countChar,
};
