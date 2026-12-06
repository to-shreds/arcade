import {
  copy,
  ensure,
  kinds,
  initialValue,
  limits,
  own,
  plain,
  scalar,
  list,
  valueOf,
  identifier
} from './values.mjs';
import { blocks, candidates, triggers } from './registry.mjs';
import { expressions } from './expressions.mjs';
import { globalType } from './globals.mjs';
import { defaultProps, objectTypes, properties, validProps } from './playground.mjs';

export const makeVariable = (name, type = 'number', initial = initialValue(type), id = identifier('v')) => ({
  id,
  name,
  type,
  initial
});
export const makeObject = (name, type = 'text', slot = 0, id = identifier('o')) => ({
  id,
  name,
  type,
  props: defaultProps(type, slot)
});
export const makeWorkflow = (name = 'Main', trigger = { type: 'start' }, id = identifier('w')) => ({
  id,
  name,
  trigger,
  blocks: []
});
export function newProject(name = 'My project', id = identifier('p')) {
  return {
    format: 'automation-lab',
    version: 1,
    id,
    name,
    variables: [],
    objects: [makeObject('Display')],
    workflows: [makeWorkflow()]
  };
}
export function walk(list, visit, parent = null) {
  for (const b of list) {
    visit(b, list, parent);
    if (b.body) walk(b.body, visit, b);
    for (const branch of b.elseIf || []) walk(branch.body, visit, b);
    if (b.otherwise) walk(b.otherwise, visit, b);
  }
}
export function reidentify(block) {
  const b = copy(block);
  walk([b], (n) => {
    n.id = identifier('b');
  });
  return b;
}
const badKeys = new Set(['__proto__', 'constructor', 'prototype']);
function keys(obj, required, optional = []) {
  ensure(plain(obj), 'Expected a record.');
  for (const k of required) ensure(own(obj, k), 'Missing ' + k + '.');
  for (const k of Object.keys(obj))
    ensure(required.includes(k) || optional.includes(k), 'Unknown field ' + k + '.');
}
export function validName(s) {
  ensure(
    typeof s === 'string' && s.trim().length > 0 && s.length <= 100,
    'Choose a name from 1 to 100 characters.'
  );
  return s;
}
function sizeGuard(root) {
  let nodes = 0;
  const todo = [[root, 0]];
  while (todo.length) {
    const [v, d] = todo.pop();
    ensure(++nodes < 100000 && d < 100, 'This project is too large or nested too deeply.');
    if (v === null || typeof v !== 'object') continue;
    ensure(Array.isArray(v) || plain(v), 'Unknown project data.');
    ensure(Object.keys(v).length <= limits.blocks, 'This project contains an oversized group.');
    for (const [k, child] of Object.entries(v)) {
      ensure(!badKeys.has(k), 'Unsupported field in project.');
      todo.push([child, d + 1]);
    }
  }
  ensure(
    new TextEncoder().encode(JSON.stringify(root)).length <= limits.bytes,
    'The project is larger than 1 MiB.'
  );
}
export function validateProject(p) {
  sizeGuard(p);
  keys(p, ['format', 'version', 'id', 'name', 'variables', 'objects', 'workflows']);
  ensure(p.format === 'automation-lab' && p.version === 1, 'This project format or version is unsupported.');
  const ids = new Set(),
    roles = new Set();
  function id(s) {
    ensure(
      typeof s === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,70}$/.test(s) && !badKeys.has(s) && !ids.has(s),
      'Invalid or repeated identifier: ' + s
    );
    ids.add(s);
  }
  function record(v, which) {
    id(v.id);
    validName(v.name);
    if (own(v, 'role')) {
      validName(v.role);
      const k = which + ':' + v.role;
      ensure(!roles.has(k), 'Repeated playground connection name.');
      roles.add(k);
    }
  }
  id(p.id);
  validName(p.name);
  for (const [key, max] of [
    ['variables', limits.variables],
    ['objects', limits.objects],
    ['workflows', limits.workflows]
  ])
    ensure(Array.isArray(p[key]) && p[key].length <= max, 'Too many or missing ' + key + '.');
  ensure(p.workflows.length > 0, 'Keep at least one workflow.');
  for (const v of p.variables) {
    keys(v, ['id', 'name', 'type', 'initial'], ['role']);
    record(v, 'variable');
    ensure(kinds.includes(v.type), 'Unknown variable type.');
    valueOf(v.type, v.initial);
  }
  for (const o of p.objects) {
    keys(o, ['id', 'name', 'type', 'props'], ['role','onPress']);
    record(o, 'object');
    ensure(own(objectTypes, o.type), 'Unknown object type.');
    validProps(o.type, o.props);
  }
  for (const w of p.workflows) {
    keys(w, ['id', 'name', 'trigger', 'blocks']);
    record(w, 'workflow');
  }
  const object = (id) => {
    const o = p.objects.find((x) => x.id === id);
    ensure(o, 'A referenced object no longer exists: ' + id);
    return o;
  };
  const variable = (id) => {
    const v = p.variables.find((x) => x.id === id);
    ensure(v, 'A referenced variable no longer exists: ' + id);
    return v;
  };
  function compatible(actual, expected) {
    ensure(
      actual === 'any' || !expected || expected === 'any' || actual === expected,
      'This field needs ' + expected + ' but the expression gives ' + actual + '.'
    );
  }
  function exp(e, depth = 0, buttonValue = false) {
    ensure(depth <= limits.depth, 'This expression is nested too deeply.');
    if (Array.isArray(e)) {
      valueOf('list', e);
      return 'list';
    }
    if (!plain(e)) {
      scalar(e);
      return typeof e === 'string' ? 'text' : typeof e;
    }
    if (own(e, 'var')) {
      keys(e, ['var']);
      return variable(e.var).type;
    }
    if (own(e, 'object')) {
      keys(e, ['object', 'property']);
      const o = object(e.object);
      ensure(properties(o.type).includes(e.property), 'Unknown object property.');
      if (e.property === 'elapsed') return 'number';
      if (e.property === 'running') return 'boolean';
      return typeof o.props[e.property] === 'string' ? 'text' : typeof o.props[e.property];
    }
    if (own(e, 'special')) {
      keys(e, ['special']);
      const builtin=globalType(e.special);
      if(builtin)return builtin;
      ensure(['event', 'item', 'iteration', 'clock'].includes(e.special), 'Unknown special value.');
      if(buttonValue)ensure(e.special==='clock','This value is available only inside a workflow.');
      return ['clock', 'iteration'].includes(e.special) ? 'number' : 'any';
    }
    keys(e, ['op', 'args']);
    const op = expressions[e.op];
    ensure(op && Array.isArray(e.args) && e.args.length === op.inputs.length, 'Unknown or incomplete expression.');
    e.args.forEach((x, i) => compatible(exp(x, depth + 1, buttonValue), op.inputs[i]));
    return op.result;
  }
  // Optional object-level shortcuts use the same stable references and expression types as blocks.
  for(const o of p.objects)if(own(o,'onPress')){
    ensure(o.type==='button','Only a button can have a press action.');
    const a=o.onPress;
    ensure(plain(a)&&['set','clear','move'].includes(a.type),'Choose a supported button action.');
    if(a.type==='move'){
      keys(a,['type','target','direction']);object(a.target);
      ensure(['left','right','up','down'].includes(a.direction),'Choose a direction.');
    }else{
      keys(a,['type','variable',...(a.type==='set'?['value']:[])]);
      const v=variable(a.variable);
      if(a.type==='set')compatible(exp(a.value,0,true),v.type);
    }
  }
  let count = 0;
  function sequence(seq, depth, loops) {
    ensure(Array.isArray(seq) && depth <= limits.depth, 'Invalid or overly deep block group.');
    for (const b of seq) {
      ensure(++count <= limits.blocks, 'Too many blocks in this project.');
      const def = plain(b) && blocks[b.type];
      ensure(def, 'Unknown block type.');
      id(b.id);
      const extra = def.structure === 'branches' ? ['body', 'elseIf', 'otherwise'] : def.structure ? ['body'] : [];
      keys(b, ['id', 'type', 'args', ...extra]);
      keys(
        b.args,
        def.fields.map((f) => f.key)
      );
      try {
        for (const f of def.fields) {
          const v = b.args[f.key];
          if (f.kind === 'expression') compatible(exp(v), f.expected);
          else if (f.kind === 'choice') ensure(f.choices.includes(v), 'Choose a listed ' + f.label + '.');
          else if (f.kind === 'name') validName(v);
          else
            ensure(
              candidates(f, p).some((x) => x.id === v),
              'Choose an existing ' + f.label.toLowerCase() + '.'
            );
        }
        def.validateArgs?.(b.args, {
          object,
          variable,
          expressionType: exp,
          requireType: compatible,
          loopDepth: loops
        });
      } catch (error) {
        throw Object.assign(new Error(def.label + ' — ' + error.message), { blockId: b.id });
      }
      if (def.structure) sequence(b.body, depth + 1, loops + (def.group === 'Loops' ? 1 : 0));
      if (def.structure === 'branches') {
        ensure(Array.isArray(b.elseIf) && b.elseIf.length <= 32, 'Too many Otherwise if branches.');
        for (const a of b.elseIf) {
          keys(a, ['when', 'body']);
          compatible(exp(a.when), 'boolean');
          sequence(a.body, depth + 1, loops);
        }
        sequence(b.otherwise, depth + 1, loops);
      }
    }
  }
  for (const w of p.workflows) {
    const t = w.trigger,
      def = plain(t) && own(triggers, t.type) && triggers[t.type];
    ensure(def, 'Unknown trigger.');
    const fields = def.object || def.variable ? ['source'] : def.seconds ? ['seconds'] : def.name ? ['name'] : [];
    keys(t, ['type', ...fields]);
    if (def.object) {
      const o = object(t.source);
      ensure(def.object === 'any' || o.type === def.object, 'This trigger needs a ' + def.object + '.');
    }
    if (def.variable) variable(t.source);
    if (def.name) validName(t.name);
    if (def.seconds)
      ensure(
        Number.isFinite(t.seconds) && t.seconds >= 0.001 && t.seconds <= 86400,
        'Use an interval from 0.001 to 86,400 seconds.'
      );
    sequence(w.blocks, 0, 0);
  }
  return p;
}
export function parseProject(text) {
  ensure(
    typeof text === 'string' &&
      text.length <= limits.bytes &&
      new TextEncoder().encode(text).length <= limits.bytes,
    'The project is larger than 1 MiB.'
  );
  let p;
  try {
    p = JSON.parse(text);
  } catch {
    throw new Error('This file does not contain valid JSON.');
  }
  return validateProject(p);
}
export function exportProject(p) {
  validateProject(p);
  const pretty = JSON.stringify(p, null, 2);
  return new TextEncoder().encode(pretty).length <= limits.bytes ? pretty : JSON.stringify(p);
}
