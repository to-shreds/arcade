import { b, challenge, flow, op, project, prop } from './kit.mjs';
import { lamp, start, visible } from './first-tools.mjs';

function lightController(title, switches, rule) {
  const sensors = switches.map(([id, name]) => [id, name, 'switch']);
  const call = () => b('call', { workflow: 'refresh' });
  return project(title, [], [...sensors, lamp('Output')], [
    start([call()]),
    ...switches.map(([id, name]) => flow('listen-' + id, name + ' changes', { type: 'switch', source: id }, [call()])),
    flow('refresh', 'Update output', { type: 'manual' }, [b('light', { target: 'lamp', value: rule })])
  ]);
}
function gateStarter(title, switches) {
  // Wiring is supplied so the first edit can be the Boolean expression itself.
  const starter = lightController(title, switches, false);
  const update = starter.workflows.pop();
  starter.workflows.unshift(update);
  return starter;
}
function combinations(switches, expected) {
  // Exercise every starting row and every single-switch transition in both directions.
  return Array.from({ length: 2 ** switches.length }, (_, mask) => t => {
    const values = switches.map((_, i) => Boolean(mask & (1 << i)));
    const initialObjects = Object.fromEntries(switches.map(([id], i) => [id, { on: values[i] }]));
    const scene = t.run({ initialObjects });
    function check() {
      visible(t, scene, 'lamp', 'Output');
      for (const [i, [id, name]] of switches.entries()) t.equal(scene.read(id, 'on'), values[i], name + ' after a switch change');
      const inputs = switches.map(([, name], i) => name + ' ' + (values[i] ? 'on' : 'off')).join(', ');
      t.equal(scene.read('lamp', 'on'), expected(...values), 'Output with ' + inputs);
    }
    check();
    for (const [i, [id]] of switches.entries()) {
      values[i] = !values[i]; scene.press(id, values[i]); check();
      values[i] = !values[i]; scene.press(id, values[i]); check();
    }
  });
}
const pair = [['a', 'Switch A'], ['b', 'Switch B']];
function pairChallenge(number, title, objective, hint, gate, expected) {
  return challenge(number, title, objective, hint,
    () => lightController(title, pair, op(gate, prop('a', 'on'), prop('b', 'on'))),
    combinations(pair, expected), () => gateStarter(title, pair));
}
const one = [['a', 'Switch A']];
const alarm = [['enabled', 'Armed'], ['door', 'Door sensor'], ['window', 'Window sensor']];
export const gateChallenges = [
  pairChallenge(21, 'Both switches',
    'Keep Output on only while Switch A and Switch B are both on. Check the starting switches when Run begins and update whenever either switch changes.',
    'Try all four switch combinations. How many should light Output?',
    'AND', (a, b) => a && b),
  pairChallenge(22, 'Either switch',
    'Keep Output on while at least one switch is on, including when both are on. Update at Run and whenever either switch changes.',
    'Turn both switches on, then turn just one off.',
    'OR', (a, b) => a || b),
  pairChallenge(23, 'Exactly one',
    'Keep Output on while exactly one switch is on. Update at Run and whenever either switch changes.',
    'Compare the two mixed switch settings with the two matching settings.',
    'XOR', (a, b) => a !== b),
  challenge(24, 'Reverse switch',
    'Keep Output on whenever Switch A is off, and off whenever Switch A is on. Apply this rule at Run and after every switch change.',
    'Write down the two possible input states and their opposite outputs.',
    () => lightController('Reverse switch', one, op('NOT', prop('a', 'on'))),
    combinations(one, a => !a), () => gateStarter('Reverse switch', one)),
  challenge(25, 'Sensor alarm',
    'Light Output only while Armed is on and either Door sensor or Window sensor is on. Check all switches at Run and whenever any switch changes.',
    'Work out whether a sensor is active. Then think about what Armed controls.',
    () => lightController('Sensor alarm', alarm,
      op('AND', prop('enabled', 'on'), op('OR', prop('door', 'on'), prop('window', 'on')))),
    combinations(alarm, (enabled, door, window) => enabled && (door || window)), () => gateStarter('Sensor alarm', alarm))
];
