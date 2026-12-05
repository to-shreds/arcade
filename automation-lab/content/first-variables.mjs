import { b, challenge, project, v } from './kit.mjs';
import { button, change, checkSequence, numberDisplay, observedSteps, onButton, set, show, start, visible, wait } from './first-tools.mjs';

function countProject(forward) {
  const first = forward ? 0 : 11;
  return project(forward ? 'Count to 10' : 'Reverse count', [['count', 'Count', 'number', first]], [numberDisplay()], [
    start([
      set('count', first),
      b('repeat', { count: 10 }, [change('count', forward ? 1 : -1), show('screen', v('count')), wait(0.4)])
    ])
  ]);
}
function checkCount(forward) {
  return t => {
    const scene = t.run();
    scene.wait(30000);
    const expected = Array.from({ length: 10 }, (_, i) => forward ? i + 1 : 10 - i);
    visible(t, scene, 'screen', 'Number');
    checkSequence(t, observedSteps(scene, 'screen', 'value', expected[0]).map(entry => entry.value), expected, 'Number');
  };
}
function scoreButton() {
  return project('Point button', [['score', 'Score', 'number', 0]], [button('goal', 'Point'), ['board', 'Scoreboard', 'counter']], [
    start([set('score', 0), show('board', v('score'))]),
    onButton('award', 'Score a point', 'goal', [change('score', 1), show('board', v('score'))])
  ]);
}
function checkPoints(delays) {
  return t => {
    const scene = t.run();
    for (let n = 0; n <= delays.length; n++) {
      visible(t, scene, 'board', 'Scoreboard');
      t.equal(scene.variable('score'), n, 'Score after ' + n + ' presses');
      t.equal(scene.read('board', 'value'), n, 'Scoreboard after ' + n + ' presses');
      if (n === delays.length) break;
      scene.wait(delays[n]);
      visible(t, scene, 'board', 'Scoreboard');
      t.equal(scene.read('board', 'value'), n, 'Score while waiting for the next press');
      scene.press('goal');
    }
  };
}
function separateCounters() {
  return project('Score and lives', [['score', 'Score', 'number', 0], ['lives', 'Lives', 'number', 3]], [
    button('goal', 'Goal', 'green'), button('miss', 'Miss', 'amber'),
    ['scoreboard', 'Scoreboard', 'counter'], ['lifeboard', 'Lives left', 'counter', { value: 3 }]
  ], [
    start([set('score', 0), set('lives', 3), show('scoreboard', v('score')), show('lifeboard', v('lives'))]),
    onButton('scoreGoal', 'Count a goal', 'goal', [change('score', 1), show('scoreboard', v('score'))]),
    onButton('loseLife', 'Count a miss', 'miss', [change('lives', -1), show('lifeboard', v('lives'))])
  ]);
}
function checkCounters(actions) {
  return t => {
    const scene = t.run();
    let score = 0, lives = 3;
    function check(note) {
      visible(t, scene, 'scoreboard', 'Scoreboard');
      visible(t, scene, 'lifeboard', 'Lives left');
      t.equal(scene.variable('score'), score, 'Score ' + note);
      t.equal(scene.read('scoreboard', 'value'), score, 'Scoreboard ' + note);
      t.equal(scene.variable('lives'), lives, 'Lives ' + note);
      t.equal(scene.read('lifeboard', 'value'), lives, 'Lives left display ' + note);
    }
    check('at the start');
    for (const [i, action] of actions.entries()) {
      scene.press(action);
      if (action === 'goal') score++; else lives--;
      check('after press ' + (i + 1) + ' (' + action + ')');
    }
  };
}
export const variableChallenges = [
  challenge(11, 'Start at zero',
    'When Run starts, set the Count variable to zero and show it on Number. Try changing Count’s starting value before running again.',
    'The starting value is part of the project. A Set block can give the running project a different value.',
    () => project('Start at zero', [['count', 'Count', 'number', 4]], [numberDisplay(4)], [
      start([set('count', 0), show('screen', v('count'))])
    ]),
    [4, -9, 31].map(initial => t => {
      const scene = t.run({ initialVariables: { count: initial } });
      visible(t, scene, 'screen', 'Number');
      t.equal(scene.variable('count'), 0, 'Count after starting from ' + initial);
      t.equal(scene.read('screen', 'value'), 0, 'Number after Run');
    })),

  challenge(12, 'Count to 10',
    'Show the numbers 1 through 10 on Number, in order. Leave 10 on screen. You choose the pace.',
    'Debugger keeps a history of values, even when they appear too quickly to read.',
    () => countProject(true), [checkCount(true)]),

  challenge(13, 'Reverse count',
    'Show the numbers 10 down through 1 on Number, in order. Leave 1 on screen.',
    'Changing a number by a negative amount makes it smaller.',
    () => countProject(false), [checkCount(false)]),

  challenge(14, 'Point button',
    'Start Score at zero. Each press of Point adds one to Score and shows the new value on Scoreboard. Waiting should keep the same score.',
    'A button press is an event. The shared variable remembers earlier presses.',
    scoreButton, [checkPoints([0, 180, 0]), checkPoints([1700, 0, 0, 5200, 30, 0, 2000, 0, 115])]),

  challenge(15, 'Score and lives',
    'Start Score at 0 and Lives at 3. Goal adds one point. Miss takes one life. Show both variables on their own counters through a round of up to three misses.',
    'Check the other counter as well as the one each button changes.',
    separateCounters, [
      checkCounters(['goal', 'miss', 'goal', 'goal', 'miss', 'miss']),
      checkCounters(['miss', 'miss', 'goal', 'goal', 'miss']),
      checkCounters(['goal', 'goal', 'goal', 'goal', 'miss', 'goal'])
    ])
];
