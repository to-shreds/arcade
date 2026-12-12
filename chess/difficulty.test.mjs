import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Run the actual inline engine without the board UI or real-time deadlines.
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const rules = html.slice(html.indexOf('const clamp ='), html.indexOf('const boardEl ='));
const search = html.slice(html.indexOf('const VAL ='), html.indexOf('function maybeAutoCpu('));
function game(){
  const math = Object.create(Math);
  const clock = {now: () => 0};
  const engine = new Function('Math', 'performance', 'window', `
    "use strict";
    ${rules}
    ${search}
    return {settings, state, snapshot, computeHash, algToSq, genLegalMoves, makeMoveEngine, searchBestMove};
  `)(math, clock, {});
  return {...engine, math, clock};
}

function seeded(seed){
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32;
}

function play(g, from, to){
  const move = g.genLegalMoves().find(m => m.from === g.algToSq(from) && m.to === g.algToSq(to));
  assert.ok(move);
  g.makeMoveEngine(move);
}

test('Chess spots a mate in one more consistently at each of the ten levels', t => {
  const g = game();
  play(g, 'f2', 'f3');
  play(g, 'e7', 'e5');
  play(g, 'g2', 'g4');
  const before = g.snapshot();
  const legal = g.genLegalMoves();
  const rates = [];
  const trials = 400;
  for(let level = 1; level <= 10; level++){
    g.settings.diff = level;
    g.math.random = seeded(8129);
    let mates = 0;
    for(let i = 0; i < trials; i++){
      const move = g.searchBestMove();
      assert.ok(legal.some(m => m.from === move.from && m.to === move.to && m.promo === move.promo));
      if(move.san === 'Qh4#') mates++;
    }
    assert.deepEqual(g.snapshot(), before);
    rates.push(mates / trials);
  }
  t.diagnostic('Mate rates by level: ' + rates.map(r => Math.round(r * 100) + '%').join(', '));
  assert.ok(rates[0] < .08);
  assert.equal(rates.at(-1), 1);
  for(let i = 1; i < rates.length; i++){
    const step = rates[i] - rates[i - 1];
    assert.ok(step > .025 && step < .18, `Level ${i + 1} step: ${step}`);
  }
  g.settings.diff = 1;
  assert.equal(g.searchBestMove({hint:true}).san, 'Qh4#', 'Hints ignore the beginner error rate');
  play(g, 'd8', 'h4');
  assert.equal(g.searchBestMove(), null);
});

test('Chess considers recapture when it looks ahead and restores the game after timeout', () => {
  const g = game();
  const {state} = g;
  state.board.fill(0);
  state.castling = {K:false, Q:false, k:false, q:false};
  state.kingB = g.algToSq('h8');
  state.board[state.kingB] = -6;
  state.board[state.kingW] = 6;
  state.board[g.algToSq('d1')] = 5;
  state.board[g.algToSq('d5')] = -1;
  state.board[g.algToSq('d8')] = -4;
  g.computeHash();
  const before = g.snapshot();
  g.settings.diff = 5;
  let rolls = [0, .99, 0];
  g.math.random = () => rolls.shift();
  assert.equal(g.searchBestMove().san, 'Qxd5', 'Takes the pawn without seeing the reply');
  rolls = [0, 0, .99, 0];
  assert.notEqual(g.searchBestMove().san, 'Qxd5', 'Sees that the rook can take the queen');
  assert.deepEqual(g.snapshot(), before);

  g.settings.diff = 10;
  g.math.random = () => 0;
  // Expire inside a reply, after the first pass has evaluated all legal moves.
  const deadline = g.genLegalMoves().length + 2;
  let calls = 0;
  g.clock.now = () => ++calls > deadline ? 2000 : 0;
  assert.equal(g.searchBestMove().san, 'Qxd5', 'Uses the last complete pass');
  assert.ok(calls > deadline);
  assert.deepEqual(g.snapshot(), before);
});

test('Chess keeps both sides legal through repeated CPU turns at every level', () => {
  for(let level = 1; level <= 10; level++){
    const g = game();
    g.settings.diff = level;
    g.math.random = seeded(1297 + level);
    // A deterministic work limit exercises timeouts without timing the host.
    let time = 0;
    g.clock.now = () => time += 5;
    for(let ply = 0; ply < 40; ply++){
      const before = g.snapshot();
      const legal = g.genLegalMoves();
      const move = g.searchBestMove();
      assert.deepEqual(g.snapshot(), before);
      if(!legal.length){
        assert.equal(move, null);
        break;
      }
      const {san, ...played} = move;
      assert.ok(san);
      assert.deepEqual(played, legal.find(m => m.from === move.from && m.to === move.to && m.promo === move.promo));
      g.makeMoveEngine(move);
      const hash = g.state.hash;
      g.computeHash();
      assert.equal(g.state.hash, hash);
    }
  }
});
