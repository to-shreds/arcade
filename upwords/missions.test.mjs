import test from 'node:test';
import assert from 'node:assert/strict';
import {makePuzzle, evaluate, ladderPath, practiceWords} from './missions.js';
import {previewMove} from './engine.js';

function rng(seed) {
  let state = seed;
  return () => ((state = Math.imul(state,1664525) + 1013904223 >>> 0) / 4294967296);
}
function solve(p) {
  const result = evaluate(p,p.solution);
  assert.ok(result.valid, [p.mode,p.type,p.path,p.practice,result.error].join(' '));
  assert.deepEqual(result,previewMove(p.game,p.solution));
  return result;
}

test('the real engine certifies one-turn goals, both orientations and different racks',() => {
  const rand = rng(840);
  for (const mode of ['five','double','twenty']) {
    const seen = new Set();
    for (let i = 0; i < 160; i++) {
      const puzzle = makePuzzle(mode,{rand});
      const first = JSON.stringify(puzzle.game);
      const {words,score} = solve(puzzle);
      assert.equal(JSON.stringify(puzzle.game),first);
      if (mode === 'five') {
        assert.equal(words[0].word.length,5);
        assert.equal(puzzle.solution.length,2);
      }
      if (mode === 'double') {
        assert.equal(words.length,2);
        assert.equal(puzzle.solution.length,1);
      }
      if (mode === 'twenty') assert.equal(score,20);
      assert.equal(evaluate(puzzle,[]).valid,false);
      assert.equal(evaluate(puzzle,[{row:9,col:9,rackIndex:0}]).valid,false);
      seen.add(words.map(w => w.word).join(' '));
    }
    assert.ok(seen.size >= 10);
  }
});

test('alternate ladder routes work, insufficient moves cannot strand a player',() => {
  const rand = rng(8360);
  for (let n=0;n<90;n++) {
    let p = makePuzzle('ladder',{rand});
    const [start,goal] = p.path;
    let remaining = [...start].filter((c,i) => c !== goal[i]).length;
    while (remaining) {
      const word = solve(p).words[0].word;
      assert.equal(ladderPath(word,goal).length,remaining--);
      if (remaining) p = makePuzzle('ladder',{rand,path:[word,goal]});
      else assert.equal(word,goal);
    }
  }
  const p = makePuzzle('ladder',{path:['COLD','WARM'],rand});
  const rack = p.game.players[0].rack;
  const tryTile = (col,tile) => evaluate(p,[{row:0,col,rackIndex:rack.indexOf(tile)}]);
  assert.equal(tryTile(2,'R').valid,true);
  assert.equal(tryTile(0,'W').valid,true);
  rack[0]='G';
  assert.equal(tryTile(0,'G').valid,false);
});

test('a ten-turn run always offers more than 100 points across its boards',() => {
  const rand = rng(835);
  for (let i=0;i<35;i++) {
    let total = 0;
    for (let turn=0;turn<10;turn++) total += solve(makePuzzle('sprint',{turn,rand})).score;
    assert.ok(total > 100);
  }
});

test('personal practice handles repeated letters, Qu, spelling patterns and malformed history',() => {
  const rand = rng(43186);
  assert.deepEqual(practiceWords('missed',{missed:['BRIAN','TRIAN','ROCCK']}),['BRAIN','TRAIN','ROCK']);
  assert.deepEqual(practiceWords('rare',{rare:[null, {},'stAr','STAR','NON-WORD', 'IS THIS A SENTENCE']}),['STAR']);
  assert.deepEqual(practiceWords('learned',{learned:'DANGER'}),[]);
  for (const category of ['space','ocean','dinosaurs','animals','Prefixes','Suffixes','Vowel pairs','Double letters']) {
    const bank = practiceWords(category);
    assert.ok(bank.length >= 8);
    for (const practice of bank.concat(['QUICK','SQUIRREL','QUEUE','LETTER','QUIZ','AQUARIUM','BASKETBALL'])) {
      const p = makePuzzle('practice',{rand,practice});
      assert.equal(solve(p).words[0].word,practice);
    }
  }
});

test('theme suggestions are allowlisted, normalized and fall back offline',() => {
  assert.deepEqual(practiceWords('space',{},['<svg>','cat','moon','STAR',null]),['STAR','MOON']);
  assert.deepEqual(practiceWords('ocean',{},['unlisted','FALSE',{},'']),practiceWords('ocean'));
  assert.deepEqual(practiceWords('constructor'),[]);
});
