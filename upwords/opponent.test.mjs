import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, applyAction, previewMove, publicGame, validateGame} from './engine.js';
import {chooseCpuAction} from './opponent.js';

const levels = ['easy','casual','normal','advanced','hard'];
function position(rack) {
  const {schema, dictionaryId, board} = createGame({seed: 99});
  return {schema, dictionaryId, board, turn: 0, moveNumber: 0, players: [{rack},{}]};
}
function find(game, level, options) {
  const action = chooseCpuAction(game, level, options);
  const preview = previewMove(game, action.placements);
  assert.equal(preview.valid, true, preview.error);
  return preview;
}

test('secret words must be playable, and fresh clues take priority over repeats', () => {
  const game = position([...'CATHFIS']);
  const options = {themeWords: ['bad input!', 'cat', 'fish', 'xxxxxxxx', null]};
  game.history = [{seat: 0, words: [{word: 'CAT'}]}];
  for (const level of levels) {
    assert.equal(find(game, level, options).words[0].word, 'FISH');
  }
  assert.equal(find(game, 'hard', {themeWords:['OCEAN']}).words[0].word, 'CATFISH');
  assert.equal(find(game, 'easy', {coach:true}).score, find(game, 'hard').score);
});

test('personalities break ties without changing difficulty, and QU uses one tile', () => {
  const game = position([...'CARTSIP']);
  const ordinary = find(game, 'normal'), pirate = find(game, 'normal', {personality:'pirate'});
  assert.equal(ordinary.score, pirate.score);
  assert.equal(pirate.words[0].word, 'STAR');
  assert.notEqual(pirate.words[0].word, ordinary.words[0].word);
  const qu = position(['QU','I','E','T','Z','J','X']);
  for (const personality of ['professor','sneaky','robot','pirate','champion']) {
    const move = find(qu, 'easy', {personality, themeWords:['QUIET']});
    assert.equal(move.placements.length, 4);
    assert.equal(move.words[0].word, 'QUIET');
  }
});

test('a mystery prompt cannot expand the computer vocabulary or change the human dictionary', () => {
  const game = position([...'ZA']);
  assert.equal(previewMove(game, [0,1].map(i => ({row:4, col:4+i, rackIndex:i}))).valid, true);
  assert.equal(chooseCpuAction(game, 'hard', {themeWords:['ZA']}).type, 'pass');
});

test('the module worker forwards options and accepts a position with only the active rack', async t => {
  const game = position([...'CATHFIS']);
  let answer;
  globalThis.self = {postMessage(reply) {answer = reply}};
  t.after(() => {delete globalThis.self});
  await import('./cpu-worker.js');
  self.onmessage({data:{id:77, game, difficulty:'hard', options:{themeWords:['fish']}}});
  assert.equal(answer.id, 77);
  assert.equal(previewMove(game, answer.action.placements).words[0].word, 'FISH');
  self.onmessage({data:{id:78, game:{finished:true}}});
  assert.equal(answer.id, 78);
  assert.ok(answer.error);
});

test('a shared seeded match keeps all five levels in order and distributes score gains', t => {
  const totals = levels.map(() => 0);
  let game = createGame({seed:42});
  while (!game.finished && game.moveNumber < 150) {
    const view = publicGame(game, game.turn);
    const outcomes = levels.map(level => applyAction(game, chooseCpuAction(view, level)));
    const scores = outcomes.map(g => g.lastMove.score);
    assert.deepEqual(scores, [...scores].sort((a,b) => a-b));
    scores.forEach((score,i) => {totals[i] += score});
    game = validateGame(outcomes[2]);
  }
  assert.ok(game.finished);
  for (let i=1; i<totals.length; i++) {
    const step = (totals[i]-totals[i-1]) / (totals.at(-1)-totals[0]);
    assert.ok(step > 0.14 && step < 0.37, JSON.stringify(totals));
  }
  t.diagnostic(JSON.stringify({turns:game.moveNumber, totals}));
});

test('neighboring opponents finish seeded matches, alternating starters', t => {
  for (let i=0; i<levels.length-1; i++) {
    const totals = [0,0], wins = [0,0];
    for (let match=0; match<4; match++) {
      let game = createGame({seed:456+match, starter:match%2});
      while (!game.finished && game.moveNumber < 150) {
        game = applyAction(game, chooseCpuAction(game, levels[i+game.turn]));
      }
      validateGame(game);
      assert.ok(game.finished);
      game.players.forEach(({score},seat) => {
        totals[seat] += score;
        wins[seat] += Number(game.winner === seat);
      });
    }
    t.diagnostic(JSON.stringify({levels:levels.slice(i,i+2), totals, wins}));
    assert.ok(totals[1] > totals[0]);
  }
});
