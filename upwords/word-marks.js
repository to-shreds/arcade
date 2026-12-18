import { BOARD_SIZE } from './engine.js';
import { isWord } from './dictionary.js';

// Highlight all the letters in each affected word, including the existing tiles.
// An invalid crossing wins on the shared square. If the spelling is fine but
// the move itself is illegal (e.g. disconnected), avoid a false green light.
export function wordMarks(preview) {
  const marks = new Map();
  if (!preview?.words?.length) return marks;
  const unknown = new Set(preview.words.filter(line => !isWord(line.word)));
  const illegal = !preview.valid && !unknown.size;
  for (const line of preview.words) {
    const bad = illegal || unknown.has(line);
    for (const {row, col} of line.cells) {
      const key = row * BOARD_SIZE + col;
      if (bad || !marks.has(key)) marks.set(key, bad ? 'word-bad' : 'word-good');
    }
  }
  return marks;
}
