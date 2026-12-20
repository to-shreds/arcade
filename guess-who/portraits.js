import { CHARACTERS } from '../multiplayer/models/guess-who-data.js';

// A single local four-column sheet. Only roster indices enter the markup.
const sheets = ['faces.webp','faces2.webp','faces3.webp','faces4.webp','faces5.webp'];
export function portrait(id, board = null) {
  const slot = CHARACTERS.findIndex(c => c.id === id);
  if (slot < 0) return '';
  const index = board?.[slot] ?? slot;
  const i = index % 24;
  const sheet = sheets[Math.floor(index / 24)];
  return `<svg aria-hidden="true" viewBox="0 0 252 252"><svg width="252" height="252" overflow="hidden" viewBox="${256*(i%4)+2} ${256*Math.floor(i/4)+2} 252 252" preserveAspectRatio="xMidYMid meet"><image href="${sheet}" width="1024" height="1536"/></svg></svg>`;
}
