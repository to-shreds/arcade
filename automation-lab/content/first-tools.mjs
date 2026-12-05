import { b, flow } from './kit.mjs';

export const start = blocks => flow('main', 'Start', { type: 'start' }, blocks);
export const onButton = (id, name, source, blocks) => flow(id, name, { type: 'button', source }, blocks);
export const show = (target, value) => b('display', { target, value });
export const wait = seconds => b('wait', { seconds });
export const set = (variable, value) => b('set', { variable, value });
export const change = (variable, amount) => b('change', { variable, amount });
export const button = (id, name, color = 'blue') => [id, name, 'button', { text: name, color }];
export const panel = () => ['panel', 'Message', 'text'];
export const numberDisplay = (initial = 0) => ['screen', 'Number', 'number', { value: initial }];
export const lamp = (name = 'Light', props = {}) => ['lamp', name, 'light', props];

export function transitions(scene, role, key) {
  // Several ordinary blocks can cause the same observable property change.
  return scene.events('property', role).filter(entry => entry.property === key && entry.changed);
}
// A configured starting value is observable, too. For example, a countdown may
// start with 10 already on its display and replace it after the first second.
export function observedSteps(scene, role, key, first) {
  const state = scene.runtime.project.objects.find(object => (object.role ?? object.id) === role);
  const changes = transitions(scene, role, key);
  return state?.props[key] === first ? [{ time: 0, value: first }, ...changes] : changes;
}
export function visible(t, scene, role, label) {
  t.equal(scene.read(role, 'visible'), true, label + ' needs to be visible on the playground');
}
export function checkSequence(t, actual, expected, label) {
  for (const [i, value] of expected.entries()) {
    t.ok(i < actual.length, label + ' stopped before step ' + (i + 1) + '. The next value should be ' + value + '.');
    t.equal(actual[i], value, label + ', step ' + (i + 1));
  }
  t.equal(actual.length, expected.length, 'Number of steps in ' + label);
}
export function checkTimeline(t, scene, role, key, expected, label) {
  const first = expected[0];
  const actual = first[0] === 0 ? observedSteps(scene, role, key, first[1]) : transitions(scene, role, key);
  visible(t, scene, role, label);
  for (const [i, [time, value]] of expected.entries()) {
    t.ok(i < actual.length, label + ' needs to change to ' + value + ' at ' + time / 1000 + ' seconds.');
    t.equal(actual[i].value, value, label + ', change ' + (i + 1));
    t.equal(actual[i].time / 1000, time / 1000, 'Seconds from Run when ' + label + ' changes to ' + value);
  }
  t.equal(actual.length, expected.length, 'Number of changes in ' + label);
}
