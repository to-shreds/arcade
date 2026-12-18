import { chooseCpuAction } from './opponent.js';

self.onmessage = event => {
  const { id, game, difficulty, options } = event.data || {};
  try { self.postMessage({ id, action: chooseCpuAction(game, difficulty, options) }); }
  catch (error) { self.postMessage({ id, error: error.message || 'The computer could not choose a move.' }); }
};
