import { b, challenge, project } from './kit.mjs';
import { checkSequence, lamp, observedSteps, panel, sceneChanges, show, start, startingProps, visible, wait } from './first-tools.mjs';

export const sequenceChallenges = [
  challenge(1, 'First message',
    'When you press Run, show “Hello, Lab!” on Message.',
    'A Start trigger runs the blocks underneath it.',
    () => project('First message', [], [panel()], [start([show('panel', 'Hello, Lab!')])]),
    [t => {
      const scene = t.run();
      scene.wait(30000);
      visible(t, scene, 'panel', 'Message');
      t.equal(scene.read('panel', 'text'), 'Hello, Lab!', 'Message after Run');
    }]),

  challenge(2, 'Station announcement',
    'Show “Arriving” on Message, then replace it with “Doors open”. Leave the second message on screen.',
    'Work through the instructions from top to bottom. Debugger shows even the fastest changes.',
    () => project('Station announcement', [], [panel()], [
      start([show('panel', 'Arriving'), wait(1), show('panel', 'Doors open')])
    ]),
    [t => {
      const scene = t.run();
      scene.wait(30000);
      visible(t, scene, 'panel', 'Message');
      checkSequence(t, observedSteps(scene, 'panel', 'text', 'Arriving').map(entry => entry.value), ['Arriving', 'Doors open'], 'Announcement');
    }]),

  challenge(3, 'Three-tone call',
    'Play the low beep, the high beep, then the middle beep. Play each once.',
    'Try the three sound choices. A short wait can make the order easier to hear.',
    () => project('Three-tone call', [], [panel()], [
      start([
        b('sound', { sound: 'low' }), wait(0.3),
        b('sound', { sound: 'high' }), wait(0.3),
        b('sound', { sound: 'middle' })
      ])
    ]),
    [t => {
      const scene = t.run();
      scene.wait(30000);
      const sounds = scene.events('audio').filter(entry => entry.action === 'sound').map(entry => entry.value);
      checkSequence(t, sounds, ['low', 'high', 'middle'], 'Beep sequence');
    }]),

  challenge(4, 'Signal colors',
    'Show red on Beacon, then amber, then green. Leave it shining green.',
    'Color and on/off are different properties of a light.',
    () => project('Signal colors', [], [lamp('Beacon', { on: true, color: 'white' })], [
      start([
        b('color', { target: 'lamp', color: 'red' }), wait(0.6),
        b('color', { target: 'lamp', color: 'amber' }), wait(0.6),
        b('color', { target: 'lamp', color: 'green' })
      ])
    ]),
    [t => {
      const scene = t.run();
      scene.wait(30000);
      visible(t, scene, 'lamp', 'Beacon');
      checkSequence(t, observedSteps(scene, 'lamp', 'color', 'red').map(entry => entry.value), ['red', 'amber', 'green'], 'Beacon colors');
      t.equal(scene.read('lamp', 'on'), true, 'Beacon at the end');
    }]),

  challenge(5, 'Rover checkpoints',
    'Rover starts at (0, 0). Visit (2, 0), then (2, 2), and finish at (1, 2). You may travel through other squares.',
    'The first coordinate is the column across. The second is the row down. Both start at zero.',
    () => project('Rover checkpoints', [], [['rover', 'Rover', 'character', { x: 0, y: 0 }]], [
      start([
        b('position', { target: 'rover', x: 2, y: 0 }), wait(0.5),
        b('position', { target: 'rover', x: 2, y: 2 }), wait(0.5),
        b('position', { target: 'rover', x: 1, y: 2 })
      ])
    ]),
    [t => {
      const scene = t.run();
      scene.wait(30000);
      visible(t, scene, 'rover', 'Rover');
      const stops = ['0, 0', '2, 0', '2, 2', '1, 2'];
      const origin = startingProps(scene, 'rover');
      let next = origin.x === 0 && origin.y === 0 ? 1 : 0;
      for (const { value } of sceneChanges(scene, 'rover', props => props.visible ? props.x + ', ' + props.y : null)) {
        if (value === stops[next]) next++;
        if (next === stops.length) break;
      }
      if (next < stops.length) t.ok(false, 'Rover still needs to be seen at (' + stops[next] + ') in order.');
      t.equal([scene.read('rover', 'x'), scene.read('rover', 'y')], [1, 2], 'Final rover square');
    }])
];
