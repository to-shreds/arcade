import { ensure, number, truth, string, list, same, scalar, position, display, limits, own } from './values.mjs';

const definitions = Object.create(null);
function define(id, label, group, inputs, result, evaluate) {
  definitions[id] = Object.freeze({ id, label, group, inputs, result, evaluate });
}
for (const [id, label, op] of [
  ['add', 'Add', (a, b) => a + b],
  ['sub', 'Subtract', (a, b) => a - b],
  ['mul', 'Multiply', (a, b) => a * b],
  [
    'div',
    'Divide',
    (a, b) => {
      ensure(b !== 0, 'You cannot divide by zero.');
      return a / b;
    }
  ],
  [
    'mod',
    'Remainder',
    (a, b) => {
      ensure(b !== 0, 'Remainder needs a divisor other than zero.');
      return a % b;
    }
  ],
  ['min', 'Minimum', Math.min],
  ['max', 'Maximum', Math.max]
])
  define(id, label, 'Mathematics', ['number', 'number'], 'number', ([a, b]) => number(op(number(a), number(b))));
for (const [id, label, op] of [
  ['round', 'Round', Math.round],
  ['abs', 'Absolute value', Math.abs]
])
  define(id, label, 'Mathematics', ['number'], 'number', ([a]) => op(number(a)));
define('random', 'Random whole number', 'Mathematics', ['number', 'number'], 'number', ([a, b], env) => {
  ensure(
    Number.isSafeInteger(a) && Number.isSafeInteger(b) && a <= b && Number.isSafeInteger(b - a + 1),
    'Choose two whole numbers with the smaller one first.'
  );
  return a + Math.floor(env.random() * (b - a + 1));
});
for (const [id, label, op] of [
  ['eq', 'Equals', same],
  ['ne', 'Does not equal', (a, b) => !same(a, b)]
])
  define(id, label, 'Comparisons', ['any', 'any'], 'boolean', ([a, b]) => op(a, b));
for (const [id, label, op] of [
  ['gt', 'Greater than', (a, b) => a > b],
  ['lt', 'Less than', (a, b) => a < b],
  ['ge', 'At least', (a, b) => a >= b],
  ['le', 'At most', (a, b) => a <= b]
])
  define(id, label, 'Comparisons', ['number', 'number'], 'boolean', ([a, b]) => op(number(a), number(b)));
define(
  'between',
  'Between (including endpoints)',
  'Comparisons',
  ['number', 'number', 'number'],
  'boolean',
  ([v, a, b]) => {
    [v, a, b].forEach(number);
    return v >= a && v <= b;
  }
);
define('contains', 'Contains', 'Comparisons', ['any', 'any'], 'boolean', ([a, b]) =>
  Array.isArray(a) ? a.some((v) => same(v, b)) : string(a).includes(string(b))
);
define(
  'empty',
  'Is empty',
  'Comparisons',
  ['any'],
  'boolean',
  ([v]) => (Array.isArray(v) ? v : string(v)).length === 0
);
define('true', 'Is true', 'Comparisons', ['boolean'], 'boolean', ([v]) => truth(v));
define('false', 'Is false', 'Comparisons', ['boolean'], 'boolean', ([v]) => !truth(v));
export const gates = {
  AND: 'Both inputs must be on.',
  OR: 'At least one input must be on.',
  NOT: 'The output reverses the input.',
  XOR: 'Exactly one input must be on.',
  NAND: 'The output turns off only when both inputs are on.',
  NOR: 'The output turns on only when both inputs are off.'
};
export function gateValue(name, a, b) {
  truth(a);
  if (name !== 'NOT') truth(b);
  switch (name) {
    case 'AND':
      return a && b;
    case 'OR':
      return a || b;
    case 'NOT':
      return !a;
    case 'XOR':
      return a !== b;
    case 'NAND':
      return !(a && b);
    case 'NOR':
      return !(a || b);
    default:
      throw new Error('Unknown gate.');
  }
}
for (const name of Object.keys(gates))
  define(name, name, 'Logic', name === 'NOT' ? ['boolean'] : ['boolean', 'boolean'], 'boolean', ([a, b]) =>
    gateValue(name, a, b)
  );
define('join', 'Combine text', 'Text', ['any', 'any'], 'text', ([a, b]) => string(display(a) + display(b)));
define('text', 'Number to text', 'Text', ['number'], 'text', ([v]) => String(number(v)));
define('number', 'Text to number', 'Text', ['text'], 'number', ([v]) => {
  const s = string(v).trim();
  ensure(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s), 'Enter text containing a number.');
  return number(Number(s));
});
define('length', 'Text length', 'Text', ['text'], 'number', ([v]) => Array.from(string(v)).length);
define(
  'slice',
  'Part of text (start, length)',
  'Text',
  ['text', 'number', 'number'],
  'text',
  ([s, start, count]) => {
    ensure(
      Number.isInteger(start) && start >= 1 && Number.isInteger(count) && count >= 0,
      'Start at position 1 or later and use a whole length.'
    );
    return Array.from(string(s))
      .slice(start - 1, start - 1 + count)
      .join('');
  }
);
define('count', 'Count items', 'Lists', ['list'], 'number', ([v]) => list(v).length);
define('at', 'Item at position', 'Lists', ['list', 'number'], 'any', ([v, i]) => list(v)[position(i, v.length)]);
define('pick', 'Random item', 'Lists', ['list'], 'any', ([v], env) => {
  list(v);
  ensure(v.length, 'The list is empty. Add an item first.');
  return v[Math.floor(env.random() * v.length)];
});
export const expressions = Object.freeze(definitions);
export function evaluate(e, env, depth = 0) {
  ensure(depth <= limits.depth, 'This expression is nested too deeply.');
  if (Array.isArray(e)) {
    list(e).forEach(scalar);
    return e.slice();
  }
  if (e === null || typeof e !== 'object') return scalar(e);
  if (own(e, 'var')) return env.variable(e.var);
  if (own(e, 'object')) return env.property(e.object, e.property);
  if (own(e, 'special')) return env.special(e.special);
  const op = expressions[e.op];
  ensure(
    op && Array.isArray(e.args) && e.args.length === op.inputs.length,
    'This expression has missing or unknown parts.'
  );
  const args = e.args.map((arg) => evaluate(arg, env, depth + 1));
  return op.evaluate(args, env);
}
