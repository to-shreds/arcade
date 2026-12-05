import { b, challenge, flow, project, v } from './kit.mjs';
import { button, change, checkTimeline, lamp, numberDisplay, onButton, panel, set, show, start, transitions, wait } from './first-tools.mjs';

function countdown() {
  return project('Countdown timer', [['seconds', 'Seconds left', 'number', 10]], [numberDisplay(-1)], [
    start([
      set('seconds', 10), show('screen', v('seconds')),
      b('repeat', { count: 10 }, [wait(1), change('seconds', -1), show('screen', v('seconds'))])
    ])
  ]);
}
function trafficLight() {
  const signal = (color, word, seconds) => [
    b('color', { target: 'lamp', color }), show('panel', word), wait(seconds)
  ];
  return project('Traffic light', [], [lamp('Traffic signal', { color: 'red', on: true }), panel()], [
    start([b('forever', {}, [
      ...signal('green', 'Go', 3), ...signal('amber', 'Prepare to stop', 1), ...signal('red', 'Stop', 2)
    ])])
  ]);
}
function checkTraffic(cycles) {
  return t => {
    const scene = t.run();
    scene.wait(cycles * 6000 - 1);
    const expected = [];
    for (let i = 0; i < cycles; i++) expected.push([i * 6000, 'green'], [i * 6000 + 3000, 'amber'], [i * 6000 + 4000, 'red']);
    checkTimeline(t, scene, 'lamp', 'color', expected, 'Traffic signal');
    t.equal(scene.read('lamp', 'on'), true, 'Traffic signal power');
    t.ok(transitions(scene, 'lamp', 'on').every(e => e.value), 'Keep the traffic signal on through the whole cycle.');
  };
}
function timerDelivery() {
  return project('Timer delivery', [], [button('go', 'Start timer'), ['timer', 'Delivery timer', 'timer', { duration: 2 }], panel()], [
    onButton('begin', 'Begin delivery', 'go', [b('clear', { target: 'panel' }), b('timer', { target: 'timer', action: 'start' })]),
    flow('finish', 'Delivery arrives', { type: 'timer', source: 'timer' }, [show('panel', 'Delivered')])
  ]);
}
function checkDelivery(duration, delay) {
  return t => {
    const scene = t.run({ initialObjects: { timer: { duration } } });
    scene.wait(delay);
    t.equal(scene.read('panel', 'text'), '', 'Message before the timer starts');
    const expected = [];
    for (let delivery = 0; delivery < 2; delivery++) {
      if (delivery) expected.push([scene.runtime.clock.now, '']);
      expected.push([scene.runtime.clock.now + duration * 1000, 'Delivered']);
      scene.press('go');
      t.equal(scene.read('timer', 'running'), true, 'Delivery timer after pressing Start timer');
      scene.wait(duration * 1000 - 1);
      t.equal(scene.read('panel', 'text'), '', 'Message while the delivery timer runs');
      scene.wait(1);
      t.equal(scene.read('timer', 'running'), false, 'Delivery timer at its finish');
      t.equal(scene.read('panel', 'text'), 'Delivered', 'Message as the delivery timer finishes');
      scene.wait(775);
    }
    checkTimeline(t, scene, 'panel', 'text', expected, 'Message');
    t.ok(scene.events('start').some(entry => entry.trigger === 'timer'), 'Use the timer-finished event to announce the delivery.');
  };
}
export const timingChallenges = [
  challenge(6, 'Three-second delay',
    'Keep Message blank for three seconds after Run, then show “Ready”.',
    'Wait measures seconds from the instruction before it. Other workflows can still run.',
    () => project('Three-second delay', [], [panel()], [start([wait(3), show('panel', 'Ready')])]),
    [t => {
      const scene = t.run();
      t.equal(scene.read('panel', 'text'), '', 'Message at the start');
      scene.wait(2999);
      t.equal(scene.read('panel', 'text'), '', 'Message just before three seconds');
      scene.wait(1001);
      checkTimeline(t, scene, 'panel', 'text', [[3000, 'Ready']], 'Message');
    }]),

  challenge(7, 'Five blinks',
    'Turn Beacon on as soon as you press Run. Give it five half-second flashes with a half-second gap between flashes. Leave it off.',
    'A full blink has an on state and an off state. Give each state time to be seen.',
    () => project('Five blinks', [], [lamp('Beacon')], [
      start([b('repeat', { count: 5 }, [
        b('light', { target: 'lamp', value: true }), wait(0.5),
        b('light', { target: 'lamp', value: false }), wait(0.5)
      ])])
    ]),
    [t => {
      const scene = t.run();
      scene.wait(7500);
      const expected = Array.from({ length: 10 }, (_, i) => [i * 500, i % 2 === 0]);
      checkTimeline(t, scene, 'lamp', 'on', expected, 'Beacon');
    }]),

  challenge(8, 'Countdown timer',
    'Show 10 on Number when Run starts. Count down once each second. Show 0 at ten seconds and leave it there.',
    'Decide which number is displayed before the first second passes.',
    countdown,
    [t => {
      const scene = t.run();
      scene.wait(12500);
      const expected = Array.from({ length: 11 }, (_, i) => [i * 1000, 10 - i]);
      checkTimeline(t, scene, 'screen', 'value', expected, 'Countdown');
    }]),

  challenge(9, 'Traffic light',
    'Keep the traffic signal on. Starting at Run, show green for 3 seconds, amber for 1 second, then red for 2 seconds. Repeat until Stop.',
    'One trip through all three colors takes six seconds. Look for the point where the same cycle begins again.',
    trafficLight, [checkTraffic(3), checkTraffic(19)]),

  challenge(10, 'Timer delivery',
    'Start timer should clear Message and start the delivery timer. Use its finish event to show “Delivered”. This must still work when the timer length changes.',
    'A timer can finish while the workflow that started it has already ended.',
    timerDelivery, [checkDelivery(2, 0), checkDelivery(0.5, 4400), checkDelivery(3.75, 125)])
];
