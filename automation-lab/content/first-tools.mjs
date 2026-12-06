import { b, flow } from './kit.mjs';
import { propertyWrites } from './second-shared.mjs';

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

export function startingProps(scene, role) {
  const object = scene.runtime.project.objects.find(object => (object.role ?? object.id) === role);
  if (!object) throw new Error('Restore the starting playground object “' + role + '”.');
  return object.props;
}
// A position needs two coordinates. A shining color needs both visibility and
// power. Replay atomic moves and property writes together, even at equal times.
export function sceneChanges(scene, role, read) {
  const props = { ...startingProps(scene, role) };
  const changes = [{ time: 0, value: read(props) }];
  for (const entry of scene.events(undefined, role)) {
    if (entry.kind === 'property') props[entry.property] = entry.value;
    else if (entry.kind === 'move') Object.assign(props, { x: entry.x, y: entry.y });
    else continue;
    const value = read(props);
    if (value !== changes.at(-1).value) changes.push({ time: entry.time, value });
  }
  return changes;
}
function publicValue(props, key) {
  if (props.visible && (key !== 'color' || props.on)) return props[key];
  if (key === 'text') return '';
  if (key === 'on') return false;
  return null;
}
export function observedSteps(scene, role, key, first) {
  const props = startingProps(scene, role);
  const startsVisible = props.visible && (key !== 'color' || props.on);
  const steps = startsVisible && props[key] === first ? [{ time: 0, value: first }] : [];
  let last = !startsVisible && props[key] === first ? undefined : props[key];
  const writes = key === 'color'
    ? sceneChanges(scene, role, state => publicValue(state, key)).slice(1)
    : propertyWrites(scene, role, key);
  for (const entry of writes) {
    if (entry.value === null || entry.value === last) continue;
    steps.push(entry);
    last = entry.value;
  }
  return steps;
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
  // A timed signal lasts until the next change. Preparing and revealing a
  // value at the same instant still gives the player the full requested phase.
  const moments = [];
  for (const entry of sceneChanges(scene, role, state => publicValue(state, key))) {
    if (moments.at(-1)?.time === entry.time) moments.pop();
    moments.push(entry);
  }
  const actual = moments.filter((entry, index) => !index || entry.value !== moments[index - 1].value);
  for (const [i, [time, value]] of expected.entries()) {
    t.ok(i < actual.length, label + ' needs to change to ' + value + ' at ' + time / 1000 + ' seconds.');
    t.ok(actual[i].value !== null, label + ' could not be seen at ' + actual[i].time / 1000 + ' seconds.');
    t.equal(actual[i].value, value, label + ', change ' + (i + 1));
    t.equal(actual[i].time / 1000, time / 1000, 'Seconds from Run when ' + label + ' changes to ' + value);
  }
  t.equal(actual.length, expected.length, 'Number of changes in ' + label);
}
