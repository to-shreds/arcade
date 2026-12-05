import { randomSource } from '../core/values.mjs';
import { b, challenge, op, project, v } from './kit.mjs';
import { button, change, lamp, numberDisplay, onButton, panel, set, show, start, visible } from './first-tools.mjs';

const answer = () => v('answer');
function question(name, instruction, decision) {
  return project(name, [['answer', 'Answer', 'number', 0]], [panel()], [start([
    b('ask', { kind: 'number', variable: 'answer', question: instruction }), decision
  ])]);
}
function questionStarter(title, prompt) {
  return question(title, prompt, b('if', { condition: true }));
}
function sampleNumbers(seed, whole = false) {
  const next = randomSource(seed);
  return Array.from({ length: 6 }, () => {
    const n = Math.round(next() * 1000) - 500;
    return whole ? n : n / 13;
  });
}
function classify(values, expected) {
  return values.map(value => t => {
    const scene = t.run();
    scene.answer(value);
    visible(t, scene, 'panel', 'Message');
    t.equal(scene.read('panel', 'text'), expected(value), 'Message for ' + value);
  });
}
function floorCounter() {
  return project('Counter floor', [['count', 'Count', 'number', 0]], [
    button('plus', 'Add one', 'green'), button('minus', 'Take one', 'amber'), numberDisplay()
  ], [
    start([set('count', 0), show('screen', v('count'))]),
    onButton('up', 'Count up', 'plus', [change('count', 1), show('screen', v('count'))]),
    onButton('down', 'Count down', 'minus', [
      b('if', { condition: op('gt', v('count'), 0) }, [change('count', -1)]), show('screen', v('count'))
    ])
  ]);
}
function checkFloor(actions) {
  return t => {
    const scene = t.run();
    let expected = 0;
    visible(t, scene, 'screen', 'Number');
    t.equal(scene.variable('count'), 0, 'Starting Count');
    t.equal(scene.read('screen', 'value'), 0, 'Starting Number');
    for (const [i, key] of actions.entries()) {
      scene.press(key);
      expected = Math.max(0, expected + (key === 'plus' ? 1 : -1));
      visible(t, scene, 'screen', 'Number');
      t.equal(scene.variable('count'), expected, 'Count after press ' + (i + 1));
      t.equal(scene.read('screen', 'value'), expected, 'Number after press ' + (i + 1));
    }
    t.ok(scene.events('variable', 'count').every(e => e.value >= 0), 'Count dipped below zero during a button press.');
  };
}
export const conditionChallenges = [
  challenge(16, 'Above five?',
    'Ask for a number. Show “Above 5” when it is greater than 5. Otherwise show “5 or below”.',
    'Try entering exactly five. Which group includes it?',
    () => question('Above five?', 'Enter a number', b('if', { condition: op('gt', answer(), 5) },
      [show('panel', 'Above 5')], [show('panel', '5 or below')])),
    classify([5, 6, -7, 4.9, 5.01, 0, 28, ...sampleNumbers(916)], n => n > 5 ? 'Above 5' : '5 or below'),
    () => questionStarter('Above five?', 'Enter a number')),

  challenge(17, 'Five presses',
    'Keep Lamp off at first. Turn it on at the fifth press of Count press. Keep it on through later presses.',
    'Think about the fourth press, the fifth press, and the press after that.',
    () => project('Five presses', [['count', 'Presses', 'number', 0]], [button('press', 'Count press'), lamp('Lamp')], [
      start([set('count', 0), b('light', { target: 'lamp', value: false })]),
      onButton('track', 'Record press', 'press', [
        change('count', 1), b('light', { target: 'lamp', value: op('ge', v('count'), 5) })
      ])
    ]),
    [[0, 0, 0, 0, 0, 0, 0], [100, 4100, 5, 9200, 45, 0, 1900, 0, 0, 0]].map(delays => t => {
      const scene = t.run();
      t.equal(scene.read('lamp', 'on'), false, 'Lamp before any presses');
      for (const [index, delay] of delays.entries()) {
        scene.wait(delay);
        if (index >= 5) visible(t, scene, 'lamp', 'Lamp');
        t.equal(scene.read('lamp', 'on'), index >= 5, 'Lamp before press ' + (index + 1));
        scene.press('press');
        visible(t, scene, 'lamp', 'Lamp');
        t.equal(scene.read('lamp', 'on'), index + 1 >= 5, 'Lamp after press ' + (index + 1));
      }
    })),

  challenge(18, 'Number signs',
    'Ask for a number. Show “Positive”, “Zero”, or “Negative” on Message according to the answer.',
    'One comparison has two answers. A second comparison can distinguish the two cases that remain.',
    () => question('Number signs', 'Enter a number', b('if', { condition: op('gt', answer(), 0) },
      [show('panel', 'Positive')], [show('panel', 'Negative')],
      [{ when: op('eq', answer(), 0), body: [show('panel', 'Zero')] }])),
    classify([8, 0, -3, 0.125, -0.5, 37, -26, ...sampleNumbers(918)], n => n < 0 ? 'Negative' : n > 0 ? 'Positive' : 'Zero'),
    () => questionStarter('Number signs', 'Enter a number')),

  challenge(19, 'Odd or even',
    'Ask for a whole number. Show “Even” if it divides into pairs with nothing left over. Show “Odd” otherwise. Include zero and negative numbers.',
    'Look for a calculation that tells you what is left after dividing by two.',
    () => question('Odd or even', 'Enter a whole number', b('if', { condition: op('eq', op('mod', answer(), 2), 0) },
      [show('panel', 'Even')], [show('panel', 'Odd')])),
    classify([0, 1, 2, -1, -8, -47, 96, 137, ...sampleNumbers(919, true)], n => n % 2 === 0 ? 'Even' : 'Odd'),
    () => questionStarter('Odd or even', 'Enter a whole number')),

  challenge(20, 'Counter floor',
    'Start Count at 0. Add one increases it and Take one decreases it. Count must always be at least 0. Show the result on Number.',
    'Try taking one from an empty counter, then adding one.',
    floorCounter, [
      checkFloor(['minus', 'minus', 'plus', 'minus', 'plus']),
      checkFloor(['plus', 'plus', 'plus', 'minus', 'minus', 'minus', 'minus', 'plus', 'plus', 'minus']),
      checkFloor(['plus', 'minus', 'minus', 'minus', 'plus', 'plus', 'plus', 'plus', 'minus'])
    ])
];
