// Alternative programs and plausible learner mistakes for the first five units.
// These definitions are test fixtures. Only the production runtime executes them.
import { b, flow, op, prop, special, v } from '../content/kit.mjs';
import { change, onButton, set, show, start, wait } from '../content/first-tools.mjs';
import { makeObject, walk } from '../core/model.mjs';
import { createBlock } from '../core/registry.mjs';

const writeNumber = (target, value) => b('setValue', { target, value });
const sound = sound => b('sound', { sound });
const color = color => b('color', { target: 'lamp', color });
const light = value => b('light', { target: 'lamp', value });
const timer = action => b('timer', { target: 'timer', action });
const text = value => b('label', { target: 'panel', value });

function countedSequence(forward) {
  return [start(Array.from({ length: 10 }, (_, i) => writeNumber('screen', forward ? i + 1 : 10 - i)))];
}
function answerFlows(decision) {
  return [start([b('ask', { kind: 'number', variable: 'answer', question: 'Number?' }), decision])];
}
function reverseChoice(condition, first, second) {
  return answerFlows(b('if', { condition }, [text(first)], [text(second)]));
}
function lookup(ids, choices, truthTable) {
  if (choices.length === ids.length) return light(truthTable(...choices));
  return b('if', { condition: prop(ids[choices.length], 'on') },
    [lookup(ids, [...choices, true], truthTable)], [lookup(ids, [...choices, false], truthTable)]);
}
const gateCases = {
  21: [['a', 'b'], (a, b) => a && b],
  22: [['a', 'b'], (a, b) => a || b],
  23: [['a', 'b'], (a, b) => a !== b],
  24: [['a'], a => !a],
  25: [['enabled', 'door', 'window'], (enabled, door, window) => enabled && (door || window)]
};
const alternatives = {
  1: () => [start([b('clear', { target: 'panel' }), b('append', { target: 'panel', value: op('join', 'Hello, ', 'Lab!') })])],
  2: () => [start([text('Arriving'), wait(0.2), text('Doors open')])],
  3: () => [
    start([sound('low'), b('send', { name: 'Answer' })]),
    flow('respond', 'Answer tones', { type: 'custom', name: 'Answer' }, [sound('high'), sound('middle')])
  ],
  4: () => [start([b('repeat', { count: 3 }, [
    b('if', { condition: op('eq', special('iteration'), 1) }, [color('red')], [color('green')],
      [{ when: op('eq', special('iteration'), 2), body: [color('amber')] }])
  ])])],
  5: () => [start([[1, 0], [1, 0], [0, 1], [0, 1], [-1, 0]].map(([x, y]) => b('move', { target: 'rover', x, y })))],
  6: p => {
    const clock = makeObject('Clock', 'timer', 2, 'deliveryClock');
    clock.props.duration = 3;
    p.objects.push(clock);
    return [start([b('timer', { target: clock.id, action: 'start' })]),
      flow('ready', 'Clock done', { type: 'timer', source: clock.id }, [text('Ready')])];
  },
  7: () => [start([b('repeat', { count: 10 }, [
    light(op('eq', op('mod', special('iteration'), 2), 1)), wait(0.5)
  ])])],
  8: p => {
    p.objects.find(o => o.role === 'screen').props.value = 10;
    return [flow('pulse', 'Every second', { type: 'interval', seconds: 1 }, [
      b('if', { condition: op('gt', prop('screen', 'value'), 0) }, [
        writeNumber('screen', op('sub', prop('screen', 'value'), 1))
      ])
    ])];
  },
  9: p => {
    p.objects.find(o => o.role === 'lamp').props.color = 'green';
    const phase = () => op('mod', special('clock'), 6);
    return [flow('pulse', 'Update signal', { type: 'interval', seconds: 1 }, [
      b('if', { condition: op('lt', phase(), 3) }, [color('green')], [color('red')],
        [{ when: op('eq', phase(), 3), body: [color('amber')] }])
    ])];
  },
  10: () => [
    onButton('begin', 'Start delivery', 'go', [text(''), timer('start')]),
    flow('finish', 'Bell', { type: 'timer', source: 'timer' }, [b('send', { name: 'Arrival' })]),
    flow('announce', 'Announce', { type: 'custom', name: 'Arrival' }, [text('Delivered')])
  ],
  11: () => [start([writeNumber('screen', op('sub', v('count'), v('count'))), set('count', prop('screen', 'value'))])],
  12: () => countedSequence(true),
  13: () => countedSequence(false),
  14: () => [
    start([writeNumber('board', 0), set('score', 0)]),
    onButton('award', 'Award', 'goal', [writeNumber('board', op('add', prop('board', 'value'), 1)), set('score', prop('board', 'value'))])
  ],
  15: () => [
    start([set('score', 0), set('lives', 3), writeNumber('scoreboard', 0), writeNumber('lifeboard', 3)]),
    onButton('scoreGoal', 'Goal', 'goal', [change('score', 1)]),
    onButton('loseLife', 'Lose life', 'miss', [change('lives', -1)]),
    flow('updateScore', 'Update score', { type: 'variable', source: 'score' }, [writeNumber('scoreboard', special('event'))]),
    flow('updateLives', 'Update lives', { type: 'variable', source: 'lives' }, [writeNumber('lifeboard', special('event'))])
  ],
  16: () => reverseChoice(op('le', v('answer'), 5), '5 or below', 'Above 5'),
  17: () => [
    start([set('count', 0), light(false)]),
    onButton('countPress', 'Tally', 'press', [change('count', 1)]),
    flow('trip', 'Check tally', { type: 'variable', source: 'count' }, [
      b('if', { condition: op('eq', v('count'), 5) }, [light(true)])
    ])
  ],
  18: () => answerFlows(b('if', { condition: op('lt', v('answer'), 0) }, [text('Negative')], [
    b('if', { condition: op('eq', v('answer'), 0) }, [text('Zero')], [text('Positive')])
  ])),
  19: () => {
    const half = () => op('div', v('answer'), 2);
    return reverseChoice(op('eq', half(), op('round', half())), 'Even', 'Odd');
  },
  20: () => [
    start([set('count', 0), writeNumber('screen', 0)]),
    onButton('up', 'Add', 'plus', [change('count', 1), writeNumber('screen', v('count'))]),
    onButton('down', 'Take', 'minus', [set('count', op('max', 0, op('sub', v('count'), 1))), writeNumber('screen', v('count'))])
  ]
};

export function alternativeSolution(definition) {
  const p = definition.solution();
  if (definition.number <= 20) p.workflows = alternatives[definition.number](p);
  else {
    const [ids, table] = gateCases[definition.number];
    p.workflows.find(w => w.id === 'refresh').blocks = [lookup(ids, [], table)];
  }
  for (const w of p.workflows) walk(w.blocks, block => {
    block.args = { ...createBlock(block.type, p, block.id).args, ...block.args };
  });
  return p;
}

const mistakes = {
  1: p => { p.workflows[0].blocks[0].args.value = 'Hello'; },
  2: p => { p.workflows[0].blocks.reverse(); },
  3: p => { p.workflows[0].blocks.find(x => x.args.sound === 'high').args.sound = 'low'; },
  4: p => { p.workflows[0].blocks.find(x => x.args.color === 'amber').args.color = 'blue'; },
  5: p => { p.workflows[0].blocks = p.workflows[0].blocks.filter(x => x.args.x !== 2 || x.args.y !== 2); },
  6: p => { p.workflows[0].blocks[0].args.seconds = 2.9; },
  7: p => { p.workflows[0].blocks[0].args.count = 4; },
  8: p => { p.workflows[0].blocks.find(x => x.type === 'repeat').body[0].args.seconds = 0.9; },
  9: p => {
    const cycle = p.workflows[0].blocks[0];
    cycle.type = 'repeat';
    cycle.args = { count: 3 };
  },
  10: p => {
    p.workflows[0].blocks.push(wait(2), show('panel', 'Delivered'));
    p.workflows[1].blocks = [];
  },
  11: p => { p.workflows[0].blocks[0].args.value = 1; },
  12: p => { p.workflows = [start([show('screen', 10)])]; },
  13: p => { p.workflows[0].blocks.find(x => x.type === 'repeat').args.count = 9; },
  14: p => { p.workflows[1].blocks[0] = set('score', 1); },
  15: p => { p.workflows[2].blocks.push(set('score', 0)); },
  16: p => { p.workflows[0].blocks[1].args.condition.op = 'ge'; },
  17: p => { p.workflows[1].blocks[1].args.value.op = 'gt'; },
  18: p => { p.workflows[0].blocks[1].elseIf = []; },
  19: p => {
    const choice = p.workflows[0].blocks[1];
    choice.args.condition = op('eq', op('mod', v('answer'), 2), 1);
    [choice.body, choice.otherwise] = [choice.otherwise, choice.body];
  },
  20: p => { p.workflows[2].blocks[0] = change('count', -1); },
  21: p => { p.workflows.at(-1).blocks[0].args.value.op = 'OR'; },
  22: p => { p.workflows.at(-1).blocks[0].args.value.op = 'AND'; },
  23: p => { p.workflows.at(-1).blocks[0].args.value.op = 'OR'; },
  24: p => { p.workflows.at(-1).blocks[0].args.value = prop('a', 'on'); },
  25: p => { p.workflows.at(-1).blocks[0].args.value = op('OR', prop('door', 'on'), prop('window', 'on')); }
};
export function incorrectSolution(definition) {
  const p = definition.solution();
  mistakes[definition.number](p);
  return p;
}
