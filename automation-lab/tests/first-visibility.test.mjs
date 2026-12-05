import test from 'node:test';
import assert from 'node:assert/strict';
import { firstChallenges } from '../content/first.mjs';
import { b, flow, verify } from '../content/kit.mjs';
import { alternativeSolution } from './first-fixtures.mjs';

const visibility = (target, value) => b('visible', { target, value });
const wait = seconds => b('wait', { seconds });
const show = (target, value) => b('display', { target, value });
const position = (x, y) => b('position', { target: 'rover', x, y });
const light = value => b('light', { target: 'lamp', value });

function check(number, expected, edit, alternative = false) {
  const definition = firstChallenges[number - 1];
  const candidate = alternative ? alternativeSolution(definition) : definition.solution();
  edit(candidate);
  const result = verify(definition, candidate);
  assert.equal(result.pass, expected, definition.title + ' — ' + result.message);
  return result.message;
}

for (const [number, role] of [[2, 'panel'], [4, 'lamp'], [5, 'rover'], [7, 'lamp'], [8, 'screen'], [12, 'screen'], [13, 'screen']]) {
  test(firstChallenges[number - 1].title + ' requires the sequence to be seen', () => {
    check(number, false, p => {
      const blocks = p.workflows[0].blocks;
      blocks.unshift(visibility(role, false));
      blocks.push(visibility(role, true));
    });
  });
}

test('A configured first value, a repeat write and revealing the same value preserve a valid sequence', () => {
  check(2, true, p => {
    p.objects[0].props.text = 'Arriving';
    p.workflows[0].blocks.unshift(visibility('panel', false), visibility('panel', true));
  });
  check(12, true, p => {
    const props = p.objects.find(o => o.id === 'screen').props;
    Object.assign(props, { visible: false, value: 1 });
    p.workflows[0].blocks.unshift(visibility('screen', true), show('screen', 1));
  }, true);
  check(12, false, p => {
    const props = p.objects.find(o => o.id === 'screen').props;
    Object.assign(props, { visible: false, value: 1 });
    p.workflows[0].blocks.splice(2, 0, visibility('screen', true));
  }, true);
});

test('A value prepared offscreen counts at the instant it appears', () => {
  for (const [seconds, shouldPass] of [[2.999, false], [3, true], [3.001, false]]) {
    check(6, shouldPass, p => {
      p.workflows[0].blocks = [visibility('panel', false), show('panel', 'Ready'), wait(seconds), visibility('panel', true)];
    });
  }
  check(6, false, p => {
    p.workflows[0].blocks.unshift(visibility('panel', false));
    p.workflows[0].blocks.push(wait(0.5), visibility('panel', true));
  });
  check(10, false, p => {
    const announce = p.workflows.find(workflow => workflow.trigger.type === 'timer').blocks;
    announce.unshift(visibility('panel', false));
    announce.push(wait(0.2), visibility('panel', true));
  });
  check(10, true, p => {
    p.workflows.find(w => w.trigger.type === 'button').blocks.unshift(visibility('panel', false));
    p.workflows.find(w => w.trigger.type === 'timer').blocks.push(visibility('panel', true));
  });
});

test('Timed phases must remain visible for their entire duration', () => {
  for (const [number, role, start] of [[6, 'panel', 3.1], [7, 'lamp', 0.1], [8, 'screen', 4.3], [9, 'lamp', 1]]) {
    check(number, false, p => {
      p.workflows.push(flow('cover', 'Briefly hide', { type: 'start' }, [
        wait(start), visibility(role, false), wait(0.1), visibility(role, true)
      ]));
    });
  }
});

test('Colors need a lit beacon and can be prepared before turning it on', () => {
  check(4, false, p => {
    p.objects.find(o => o.id === 'lamp').props.on = false;
    p.workflows[0].blocks.push(light(true));
  });
  check(4, true, p => {
    p.workflows[0].blocks = p.workflows[0].blocks.flatMap(block => block.type === 'color'
      ? [light(false), block, light(true)] : [block]);
  });
  check(9, true, p => {
    const cycle = p.workflows[0].blocks[0];
    cycle.body = cycle.body.flatMap(block => block.type === 'color'
      ? [visibility('lamp', false), block, visibility('lamp', true)] : [block]);
  });
});

test('Moves and reveals at the same time are observed in instruction order', () => {
  // Both routes have identical moves and timestamps. Only one reveals the first checkpoint.
  function route(revealFirst) {
    return [visibility('rover', false), position(2, 0),
      ...(revealFirst ? [visibility('rover', true), position(2, 2)] : [position(2, 2), visibility('rover', true)]),
      position(1, 2)];
  }
  for (const reveal of [true, false]) check(5, reveal, p => { p.workflows[0].blocks = route(reveal); });
  check(5, true, p => {
    p.objects.find(o => o.id === 'rover').props.visible = false;
    p.workflows[0].blocks = route(true);
  });
  const p = firstChallenges[4].solution();
  p.workflows[0].blocks = route(true);
  const result = verify({ cases: [t => {
    const scene = t.run();
    const path = scene.events(undefined, 'rover').filter(e => e.kind === 'move' || e.property === 'visible');
    t.equal(path.map(e => e.kind === 'move' ? [e.x, e.y] : e.value), [false, [2, 0], true, [2, 2], [1, 2]]);
    t.ok(path.every(e => e.time === 0), 'This route happens at a single timestamp.');
  }] }, p);
  assert.ok(result.pass, result.message);
});

test('A counter must remain readable after the player presses Add or Take', () => {
  check(20, false, p => {
    p.workflows.find(w => w.trigger.source === 'plus').blocks.push(visibility('screen', false));
  });
});
