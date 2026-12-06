import { copy, display, number, truth, list, position, scalar, ensure } from './values.mjs';
import { colors } from './playground.mjs';

export const categories = {
  Output: '▤',
  Variables: '◆',
  Decisions: '⑂',
  Loops: '↻',
  Timing: '◷',
  Playground: '▧',
  Input: '?',
  Audio: '♫',
  Lists: '☷',
  Workflows: '⇢'
};
const ref = (key, label, kind, types = []) => ({ key, label, kind, types });
const expr = (key, label, expected, initial) => ({ key, label, kind: 'expression', expected, initial });
const menu = (key, label, choices) => ({ key, label, kind: 'choice', choices, initial: choices[0] });
const target = (...types) => ref('target', 'Object', 'object', types);
const variable = (...types) => ref('variable', 'Variable', 'variable', types);
const value = (type = 'any', initial = 0) => expr('value', 'Value', type, initial);
const condition = expr('condition', 'Condition', 'boolean', true);
const items = Object.create(null);
function add(id, label, group, description, fields, execute, { structure = '', validateArgs } = {}) {
  items[id] = Object.freeze({ id, label, group, description, fields, execute, structure, validateArgs });
}
const insideLoop = {
  validateArgs(_args, schema) {
    ensure(schema.loopDepth > 0, 'Place this instruction inside a loop.');
  }
};
add(
  'display',
  'Display',
  'Output',
  'Show a value on a display.',
  [target('text', 'number', 'counter'), value('any', 'Hello')],
  (c, a) => c.output(a.target, c.e(a.value)),
  {
    validateArgs(args, schema) {
      if (schema.object(args.target).type !== 'text')
        schema.requireType(schema.expressionType(args.value), 'number');
    }
  }
);
add(
  'append',
  'Append text',
  'Output',
  'Add text after the current message.',
  [target('text'), value('any', '!')],
  (c, a) => c.output(a.target, c.get(a.target, 'text') + display(c.e(a.value)))
);
add('clear', 'Clear display', 'Output', 'Empty a text display.', [target('text')], (c, a) =>
  c.output(a.target, '')
);
add(
  'set',
  'Set variable',
  'Variables',
  'Store a value or copy another variable.',
  [variable(), value()],
  (c, a) => c.set(a.variable, c.e(a.value)),
  {
    validateArgs(args, schema) {
      schema.requireType(schema.expressionType(args.value), schema.variable(args.variable).type);
    }
  }
);
add(
  'change',
  'Change variable by',
  'Variables',
  'Add an amount. A negative amount subtracts.',
  [variable('number'), expr('amount', 'Amount', 'number', 1)],
  (c, a) => c.set(a.variable, number(c.v(a.variable)) + number(c.e(a.amount)))
);
add('resetVar', 'Reset variable', 'Variables', 'Restore the configured starting value.', [variable()], (c, a) =>
  c.set(a.variable, c.initial(a.variable))
);
add(
  'if',
  'If',
  'Decisions',
  'Run the first branch whose condition is true.',
  [condition],
  (c, a, b) => c.branch(b),
  { structure: 'branches' }
);
for (const [id, label, description, fields] of [
  ['repeat', 'Repeat', 'Run the enclosed blocks a whole number of times.', [expr('count', 'Times', 'number', 3)]],
  ['while', 'Repeat while', 'Check before each turn. Continue when the condition is true.', [condition]],
  ['until', 'Repeat until', 'Check before each turn. Continue when the condition is false.', [condition]],
  ['forever', 'Repeat forever', 'Repeat until stopped. Use Wait to set the pace.', []],
  [
    'each',
    'For each item',
    'Run once per item in a snapshot of the list. Read Current item inside.',
    [expr('list', 'List', 'list', [])]
  ]
])
  add(id, label, 'Loops', description, fields, (c, a, b) => c.loop(b), { structure: 'body' });
add('break', 'Exit loop', 'Loops', 'Leave the nearest loop.', [], (c) => c.leaveLoop(true), insideLoop);
add(
  'continue',
  'Next iteration',
  'Loops',
  'Skip to the next turn of the nearest loop.',
  [],
  (c) => c.leaveLoop(false),
  insideLoop
);
add(
  'wait',
  'Wait',
  'Timing',
  'Let other workflows run for this many seconds.',
  [expr('seconds', 'Seconds', 'number', 1)],
  (c, a) => c.wait(c.e(a.seconds))
);
add(
  'timer',
  'Control timer',
  'Timing',
  'Start or resume, pause, stop, or reset a timer.',
  [target('timer'), menu('action', 'Action', ['start', 'pause', 'stop', 'reset'])],
  (c, a) => c.timer(a.target, a.action)
);
add(
  'light',
  'Switch light',
  'Playground',
  'Turn a light on or off.',
  [target('light'), value('boolean', true)],
  (c, a) => c.put(a.target, 'on', truth(c.e(a.value)))
);
add(
  'color',
  'Change color',
  'Playground',
  'Choose a color for an object.',
  [target(), menu('color', 'Color', colors)],
  (c, a) => c.put(a.target, 'color', a.color)
);
add(
  'visible',
  'Show or hide',
  'Playground',
  'Set whether an object is visible.',
  [target(), value('boolean', true)],
  (c, a) => c.put(a.target, 'visible', c.e(a.value))
);
for (const [id, label, delta] of [
  ['move', 'Move by', true],
  ['position', 'Set position', false]
])
  add(
    id,
    label,
    'Playground',
    delta?'Move across and down. Negative numbers move left or up; the object stays on the grid.':'Set the column and row, using numbers or variables. The position stays on the grid.',
    [
      target(),
      expr('x', delta ? 'Across' : 'Column', 'number', delta ? 1 : 0),
      expr('y', delta ? 'Down' : 'Row', 'number', 0)
    ],
    (c, a) => c.move(a.target, number(c.e(a.x)), number(c.e(a.y)), delta)
  );
for (const [id, label, key, expected, initial, types] of [
  ['size', 'Change size', 'size', 'number', 100, []],
  ['rotate', 'Set rotation', 'rotation', 'number', 90, []],
  ['label', 'Change displayed text', 'text', 'text', 'Hello', ['button', 'text']],
  ['setValue', 'Set object value', 'value', 'number', 1, ['counter', 'number', 'slider', 'progress']],
  ['setSwitch', 'Set switch', 'on', 'boolean', true, ['switch']]
])
  add(
    id,
    label,
    'Playground',
    'Set the ' + key + ' property.',
    [target(...types), value(expected, initial)],
    (c, a) => c.put(a.target, key, c.e(a.value))
  );
add(
  'ask',
  'Ask for input',
  'Input',
  'Wait for an answer and store it in a variable.',
  [
    menu('kind', 'Ask for', ['number', 'text', 'boolean', 'selection']),
    variable(),
    expr('question', 'Question', 'text', 'Enter a number'),
    expr('choices', 'Selection options', 'list', ['Yes', 'No'])
  ],
  (c, a) => c.ask(a),
  {
    validateArgs(args, schema) {
      if (args.kind !== 'selection') schema.requireType(args.kind, schema.variable(args.variable).type);
    }
  }
);
add(
  'speak',
  'Speak',
  'Audio',
  'Read text with an installed voice. A caption is always available.',
  [value('any', 'Finished!')],
  (c, a) => c.audio('speak', display(c.e(a.value)))
);
add(
  'sound',
  'Beep or sound effect',
  'Audio',
  'Play a locally made sound.',
  [menu('sound', 'Sound', ['low', 'middle', 'high', 'chime', 'pop', 'bell'])],
  (c, a) => c.audio('sound', a.sound)
);
add('silence', 'Stop sound', 'Audio', 'Stop current speech and sounds.', [], (c) => c.audio('silence', ''));
const listTarget = variable('list'),
  at = expr('index', 'Position (starts at 1)', 'number', 1);
add('listAdd', 'Add item', 'Lists', 'Put an item at the end.', [listTarget, value('any', 'Item')], (c, a) =>
  c.set(a.variable, [...list(c.v(a.variable)), scalar(c.e(a.value))])
);
add('listClear', 'Clear list', 'Lists', 'Remove every item.', [listTarget], (c, a) => c.set(a.variable, []));
for (const [id, label, replace] of [
  ['listRemove', 'Remove item', false],
  ['listReplace', 'Replace item', true]
])
  add(
    id,
    label,
    'Lists',
    'Choose a one-based position.',
    [listTarget, at, ...(replace ? [value('any', 'Item')] : [])],
    (c, a) => {
      const next = [...list(c.v(a.variable))],
        index = position(c.e(a.index), next.length);
      if (replace) next[index] = scalar(c.e(a.value));
      else next.splice(index, 1);
      c.set(a.variable, next);
    }
  );
add(
  'call',
  'Call workflow',
  'Workflows',
  'Run another workflow and wait for its return.',
  [ref('workflow', 'Workflow', 'workflow')],
  (c, a) => c.call(a.workflow)
);
add('return', 'Return', 'Workflows', 'Return to the calling workflow, or finish this one.', [], (c) =>
  c.endCall()
);
add(
  'send',
  'Send event',
  'Workflows',
  'Queue this named event for all listening workflows.',
  [{ key: 'name', kind: 'name', label: 'Event name', initial: 'Signal' }, value('any', '')],
  (c, a) => c.send(a.name, c.e(a.value))
);
add(
  'enable',
  'Enable or disable trigger',
  'Workflows',
  'Choose whether a workflow accepts new events.',
  [ref('workflow', 'Workflow', 'workflow'), value('boolean', true)],
  (c, a) => c.enable(a.workflow, truth(c.e(a.value)))
);
add(
  'stop',
  'Stop workflow',
  'Workflows',
  'End this execution or stop the whole project.',
  [menu('scope', 'Stop', ['this workflow', 'all workflows'])],
  (c, a) => c.stop(a.scope)
);
add('restart', 'Restart workflow', 'Workflows', 'Start the current workflow body again.', [], (c) => c.restart());
export const blocks = Object.freeze(items);
export const triggers = {
  start: { label: 'Start is pressed' },
  button: { label: 'Button is pressed', object: 'button' },
  anyButton: { label: 'Any button is pressed' },
  switch: { label: 'Switch changes', object: 'switch' },
  slider: { label: 'Slider changes', object: 'slider' },
  tap: { label: 'Playground is tapped' },
  touch: { label: 'Object is touched', object: 'any' },
  timer: { label: 'Timer finishes', object: 'timer' },
  interval: { label: 'Every interval', seconds: true },
  variable: { label: 'Variable changes', variable: true },
  custom: { label: 'Custom event arrives', name: true },
  manual: { label: 'Called by another workflow' }
};
export function candidates(field, p) {
  const values = { object: p.objects, variable: p.variables, workflow: p.workflows }[field.kind] || [];
  return values.filter((v) => !field.types?.length || field.types.includes(v.type));
}
export function createBlock(type, p, id) {
  const def = blocks[type];
  ensure(def, 'Unknown block.');
  const b = { id, type, args: {} };
  for (const field of def.fields)
    b.args[field.key] = field.initial !== undefined ? copy(field.initial) : candidates(field, p)[0]?.id || '';
  if (def.structure) b.body = [];
  if (def.structure === 'branches') {
    b.elseIf = [];
    b.otherwise = [];
  }
  return b;
}
