import test from 'node:test';
import assert from 'node:assert/strict';
import { firstChallenges } from '../content/first.mjs';
import { verify } from '../content/kit.mjs';
import { validateProject, walk } from '../core/model.mjs';
import { blocks } from '../core/registry.mjs';
import { alternativeSolution, incorrectSolution } from './first-fixtures.mjs';

function reassigned(original) {
  const p = structuredClone(original);
  const ids = new Map();
  function replaceId(node) {
    const before = node.id, next = 'other-' + ids.size;
    ids.set(before, next);
    node.id = next;
  }
  replaceId(p);
  for (const entity of [...p.variables, ...p.objects, ...p.workflows]) replaceId(entity);
  for (const w of p.workflows) walk(w.blocks, replaceId);
  function expression(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    if (value.var) value.var = ids.get(value.var);
    if (value.object) value.object = ids.get(value.object);
    for (const child of value.args ?? []) expression(child);
  }
  for (const w of p.workflows) {
    if (w.trigger.source) w.trigger.source = ids.get(w.trigger.source);
    walk(w.blocks, block => {
      for (const field of blocks[block.type].fields) {
        const value = block.args[field.key];
        if (['object', 'variable', 'workflow'].includes(field.kind)) block.args[field.key] = ids.get(value);
        if (field.kind === 'expression') expression(value);
      }
      for (const branch of block.elseIf ?? []) expression(branch.when);
    });
  }
  return p;
}
for (const definition of firstChallenges) {
  test('Challenge ' + definition.number + ' · ' + definition.title, () => {
    const reference = definition.solution();
    const original = JSON.stringify(reference);
    for (const project of [reference, alternativeSolution(definition), reassigned(reference)]) {
      const result = verify(definition, validateProject(project));
      assert.ok(result.pass, result.message);
    }
    for (const project of [definition.starter(), incorrectSolution(definition)]) {
      const result = verify(definition, validateProject(project));
      assert.equal(result.pass, false, 'An incomplete or incorrect workflow passed.');
      assert.ok(result.message.length > 12, 'Explain the specific failed behavior.');
    }
    assert.equal(JSON.stringify(reference), original, 'Verification left the submitted project intact.');
  });
}
test('Changing a timer length exposes a hardcoded wait after the first delivery succeeds', () => {
  const delivery = firstChallenges.find(c => c.number === 10);
  const fixedDelay = incorrectSolution(delivery);
  assert.equal(verify({ ...delivery, cases: [delivery.cases[0]] }, fixedDelay).pass, true);
  assert.equal(verify(delivery, fixedDelay).pass, false);
});
test('Gates check every input row, including initial switches before any press', () => {
  for (const c of firstChallenges.slice(20)) {
    const p = c.solution();
    const switches = p.objects.filter(o => o.type === 'switch');
    assert.equal(c.cases.length, 2 ** switches.length);
    p.workflows.find(w => w.trigger.type === 'start').blocks = [];
    assert.equal(verify(c, p).pass, false);
  }
});
test('A display hidden from the learner cannot pass the first-message challenge', () => {
  const c = firstChallenges[0], p = c.solution();
  p.objects[0].props.visible = false;
  assert.equal(verify(c, p).pass, false);
});
