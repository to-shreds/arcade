import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAction, chooseCpuAction, cpuLevel, createGame, previewFlight, validateGame } from './engine.js';
import { openingSuggestion, planSoloTurn } from './solo.js';
import { CHALLENGES, challengeHit, firePractice, practiceField } from './practice.js';

test('five solo levels take legal turns and increase in small steps on shared fields', () => {
  const levels = ['easy','casual','normal','skilled','hard'];
  assert.deepEqual([0,1,2].map(value => cpuLevel(value).id), ['easy','normal','hard']);
  assert.equal(cpuLevel('unknown').id,'normal');
  const totals = levels.map(() => 0);
  for (const terrainType of ['flat','hilly','random']) {
    // Include adjacent seeds and broadly spaced values across the game's 32-bit range.
    for (const seed of [1,2,3,4,5,6,0x1161ba05,0x42d47a66,0x7261cdab,0x81c79510,0xb2236194,0xfa932102]) {
      const game = createGame({seed,terrainType,starter:0});
      const state = applyAction(game,openingSuggestion(game));
      const checkpoint = JSON.stringify(state);
      for (const [index,id] of levels.entries()) {
        assert.equal(cpuLevel(id).id,id);
        let next = applyAction(state,planSoloTurn(state,id));
        if (next.turn === 1) {
          assert.equal(next.tanks[1].movesLeft,3);
          next = applyAction(next,planSoloTurn(validateGame(next),id));
        }
        assert.equal(next.turn,0);
        assert.equal(next.shotsTotal,2);
        assert.equal(next.tanks[1].inventory.length,9);
        assert.equal(JSON.stringify(state),checkpoint);
        totals[index] += next.tanks[1].score - state.tanks[1].score
                       - (next.tanks[0].score - state.tanks[0].score);
      }
    }
  }
  // Compare aggregate gains. Individual fields can favor a different choice.
  const span = totals.at(-1) - totals[0];
  for (let i = 1; i < levels.length; i++) {
    const step = totals[i] - totals[i-1];
    assert.ok(step > .1 * span && step < .4 * span, `Uneven solo levels: ${totals}`);
  }
});

test('aim difficulty separates from top to bottom on the same starting fields', () => {
  const totals = { easy:0, normal:0, hard:0 };
  for (const terrainType of ['flat','hilly','random']) {
    for (const seed of [5,17,29,188]) {
      const game = createGame({ seed, terrainType, starter:1 });
      for (const difficulty of Object.keys(totals)) {
        const aim = chooseCpuAction(game,difficulty);
        const gain = applyAction(game,aim).lastShot.scoreGain;
        totals[difficulty] += gain[1] - gain[0];
      }
      const opening = createGame({ seed, terrainType });
      assert.ok(applyAction(opening,openingSuggestion(opening)).lastShot.scoreGain[0] > 0);
    }
  }
  assert.ok(totals.normal > totals.easy + 160);
  assert.ok(totals.hard > totals.normal + 160);
});

test('solo CPU can reposition without gaining extra shots or moving twice in one turn', () => {
  const start = createGame({ seed:3, terrainType:'flat', starter:1 });
  const move = planSoloTurn(start,'normal');
  assert.equal(move.type,'move');
  assert.deepEqual(planSoloTurn(start,'normal'),move);
  const after = applyAction(start,move);
  assert.equal(after.turn,1);
  assert.equal(after.shotsTotal,0);
  assert.equal(after.tanks[1].movesLeft,3);
  const shot = planSoloTurn(validateGame(after),'normal');
  assert.equal(shot.type,'fire');
  assert.equal(applyAction(after,shot).turn,0);
});

test('Hard can choose a mine after weighing the next exchange', () => {
  let game = createGame({ seed:2769253908, terrainType:'flat' });
  while (game.shotsTotal < 3) game = applyAction(game,planSoloTurn(game,game.turn === 1 ? 'hard' : 'easy'));
  const intent = planSoloTurn(game,'hard');
  const placed = applyAction(game,intent);
  assert.equal(intent.weaponId,'minefield');
  assert.notEqual(chooseCpuAction(game,'hard').weaponId,intent.weaponId);
  assert.ok(placed.mines.some(mine=>mine.owner===1));
});

test('all three challenges are winnable with real shots and keep the practice shooter on the left', () => {
  const solutions = { ridge:[[52,42]], bounce:[[8,34]], 'two-hits':[[8,82],[8,78]] };
  for (const challenge of CHALLENGES) {
    let field = practiceField(challenge);
    const opening = JSON.stringify(field);
    for (const [angle,power] of solutions[challenge.id]) {
      const { before, after } = firePractice(field,{ angle,power,weaponId:challenge.weaponId },challenge);
      assert.equal(before.turn,0);
      assert.deepEqual(before.terrain,field.terrain);
      assert.ok(challengeHit(challenge,after.lastShot));
      field = after;
    }
    assert.equal(solutions[challenge.id].length,challenge.hits);
    assert.equal(JSON.stringify(practiceField(challenge)),opening);
  }
});

test('trajectory guide predicts the actual first collision without changing the field', () => {
  const challenge = CHALLENGES[0];
  const field = practiceField(challenge);
  const original = JSON.stringify(field);
  const aim = { angle:52,power:42,weaponId:challenge.weaponId };
  const { before, after } = firePractice(field,aim,challenge);
  const guide = previewFlight(before,0,aim);
  const impact = after.lastShot.effects.find(effect=>effect.kind==='explosion');
  assert.equal(guide.kind,'impact');
  assert.ok(Math.abs(guide.x-impact.x)<.01 && Math.abs(guide.y-impact.y)<.01);
  assert.ok(guide.points.length>2);
  assert.equal(JSON.stringify(field),original);
});
