import { planSoloTurn } from './solo.js';

globalThis.onmessage = ({ data: { game, difficulty } }) => {
  try {
    globalThis.postMessage({ action:planSoloTurn(game,difficulty) });
  } catch (error) {
    globalThis.postMessage({ error:error.message });
  }
};
