import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const levels = [1, 2, 3, 4, 5];

// Run the inline game without rendering or timers. Keep its real rules, phase
// transitions, action selection and undo stack. Never export hooks at runtime.
function game(seed = 104729) {
  const math = Object.create(Math);
  math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const window = {};
  const document = {getElementById: () => ({classList: {add() {}, remove() {}}})};
  const fixture = `
    render=announce=showToast=autoSave=maybeCpu=confetti=sound=animatePawnFrames=animateResolvedAction=()=>{};
    window.cpu={
      create(mode,skill,count=2) {
        state=buildGameState(Array.from({length:count},()=>({cpu:true})),{mode,skill});
        undoStack=[];startTurn();return state;
      },
      choose:chooseCpuAction, legal:legalActionsForCard, restore:applyLoadedGame, undo:undoMove,
      step() {
        if(state.phase==='resolving')completeResolvedAction();
        else if(state.phase==='noMove')finishCard();
        else cpuStep();
      }
    };
  `;
  runInNewContext(script.replace('init();\nregisterArcadeSave();', fixture), {
    window, document, Math: math, setTimeout() {}, clearTimeout() {}
  });
  return {...window.cpu, state: window.SorryGame.getState};
}

test('five CPU levels increase the chance of taking Home even with just two moves', t => {
  const rates = levels.map(skill => {
    const g = game();
    const s = g.create('classic', skill);
    Object.assign(s.pawns[0], {zone:'safety', pos:4});
    Object.assign(s.pawns[1], {zone:'track', pos:12});
    s.pawns[2].zone = 'home';
    const before = JSON.stringify(s);
    const moves = g.legal(s, '1', 0);
    assert.equal(moves.length, 2);
    assert.equal(g.choose(moves, true).enteredHome, true, 'human AUTO stays at full strength');
    assert.equal(g.choose([], false), null);
    let home = 0;
    for(let i=0; i<2000; i++) {
      const move = g.choose(moves, false);
      assert.ok(moves.includes(move));
      if(move.enteredHome) home++;
    }
    assert.equal(JSON.stringify(s), before, 'evaluating moves must not change the game');
    return home / 2000;
  });
  t.diagnostic('Home choice rates: ' + rates.join(', '));
  assert.ok(Math.abs(rates[0] - 0.5) < 0.04);
  for(let i=1; i<rates.length; i++) {
    const step = rates[i] - rates[i-1];
    assert.ok(step > 0.06 && step < 0.18);
  }
  assert.equal(rates.at(-1), 1);
});

test('strong play distinguishes a real backward shortcut from one square behind Start', () => {
  const g = game();
  const s = g.create('classic', 5);
  s.pawns[1].zone = s.pawns[2].zone = 'home';
  Object.assign(s.pawns[0], {zone:'track', pos:4});
  assert.equal(g.choose(g.legal(s, '10', 0), false).kind, 'forward');
  s.pawns[0].pos = 3;
  assert.equal(g.choose(g.legal(s, '10', 0), false).kind, 'backward');
});

test('all skills survive local save restoration and undo', () => {
  for(const skill of levels) {
    const g = game();
    const s = g.create('classic', skill);
    s.deck.push('5');
    assert.ok(g.restore(JSON.parse(JSON.stringify(s)), false));
    g.step();
    assert.equal(g.state().phase, 'action');
    g.step();
    assert.equal(g.state().phase, 'resolving');
    g.undo();
    assert.equal(g.state().skill, skill);
    assert.equal(g.state().phase, 'action');
    assert.ok(g.state().pawns.every(p => p.zone === 'start'));
  }
});

test('CPU finishes games in all three modes, including tokens and five-card hands', () => {
  const phases = new Set();
  for(const mode of ['classic', 'fireIce', 'strategic']) {
    for(const skill of levels) {
      const g = game(48271 + skill);
      const s = g.create(mode, skill, 2 + skill % 3);
      for(let i=0; i<4000 && s.winner===null; i++) {
        phases.add(s.phase);
        g.step();
        const occupied = s.pawns.filter(p => p.zone === 'track').map(p => p.pos);
        assert.equal(new Set(occupied).size, occupied.length);
      }
      assert.notEqual(s.winner, null, mode + ' skill ' + skill + ' stalled in ' + s.phase);
      assert.equal(s.pawns.filter(p => p.player===s.winner && p.zone==='home').length, 3);
    }
  }
  for(const phase of ['action','ice','preFire','fireToken','firePull','chooseCard']) assert.ok(phases.has(phase), phase);
});
