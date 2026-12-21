import { CHARACTERS } from '../multiplayer/models/guess-who-data.js';

// Keep the original indices so in-progress games and saved choices stay valid.
// The square sheet replaces portraits with bubblegum or opaque eyewear.
const clearFaces = [16,19,26,30,38,49,63,66,78,87,93,99,104];
const sheets = ['faces.webp','faces2.webp','faces3.webp','faces4.webp','faces5.webp'];
export function portrait(id, board = null) {
  const slot = CHARACTERS.findIndex(c => c.id === id);
  if (slot < 0) return '';
  const index = board?.[slot] ?? slot;
  const replacement = clearFaces.indexOf(index);
  const i = replacement < 0 ? index % 24 : replacement;
  const sheet = replacement < 0 ? sheets[Math.floor(index / 24)] : 'faces-clear.webp';
  return `<svg aria-hidden="true" viewBox="0 0 252 252"><svg width="252" height="252" overflow="hidden" viewBox="${256*(i%4)+2} ${256*Math.floor(i/4)+2} 252 252" preserveAspectRatio="xMidYMid meet"><image href="${sheet}" width="1024" height="${replacement < 0 ? 1536 : 1024}"/></svg></svg>`;
}
