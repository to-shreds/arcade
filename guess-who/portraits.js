import { CHARACTERS } from '../multiplayer/models/guess-who-data.js';

// A single local four-column sheet. Only roster indices enter the markup.
export function portrait(id) {
  const i = CHARACTERS.findIndex(c => c.id === id);
  if (i < 0) return '';
  return `<svg aria-hidden="true" viewBox="0 0 252 252"><svg width="252" height="252" overflow="hidden" viewBox="${256*(i%4)+2} ${256*Math.floor(i/4)+2} 252 252" preserveAspectRatio="xMidYMid meet"><image href="faces.webp" width="1024" height="1536"/></svg></svg>`;
}
