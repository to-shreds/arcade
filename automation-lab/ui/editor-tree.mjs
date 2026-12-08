import { blocks } from '../core/registry.mjs';
import { expressions } from '../core/expressions.mjs';
import { ensure } from '../core/values.mjs';
import { quickNotation, quickExpressionText } from './quick-value.mjs';
import { globalVariables, globalType } from '../core/globals.mjs';
import { readMove } from './kid.mjs';

export const rootGroup = workflowId => ({ workflowId, ownerId: null, slot: 'blocks' });

export function childGroups(block) {
  if (!block.body) return [];
  const groups = [{ slot: 'body', label: block.type === 'if' ? 'Then' : 'Repeat these blocks', list: block.body }];
  for (const [i, branch] of (block.elseIf || []).entries()) {
    groups.push({ slot: 'elseIf:' + i, label: 'Otherwise if ' + (i + 1), list: branch.body });
  }
  if (block.otherwise) groups.push({ slot: 'otherwise', label: 'Otherwise', list: block.otherwise });
  return groups;
}

export function* projectGroups(project) {
  function* visit(list, group, ancestors, label, loopDepth) {
    yield { list, group, ancestors, label, loopDepth };
    for (const [index, block] of list.entries()) {
      for (const child of childGroups(block)) {
        const next = { workflowId: group.workflowId, ownerId: block.id, slot: child.slot };
        const path = label + ' › ' + (index + 1) + '. ' + blocks[block.type].label + ' › ' + child.label;
        yield* visit(child.list, next, [...ancestors, block.id], path, loopDepth + Number(blocks[block.type].group === 'Loops'));
      }
    }
  }
  for (const flow of project.workflows) yield* visit(flow.blocks, rootGroup(flow.id), [], flow.name, 0);
}

export function findBlock(project, id) {
  for (const entry of projectGroups(project)) {
    const index = entry.list.findIndex(b => b.id === id);
    if (index !== -1) return { ...entry, index, block: entry.list[index] };
  }
  throw new Error('That block was removed. Open the script again.');
}

export function findGroup(project, group) {
  for (const entry of projectGroups(project)) {
    const g = entry.group;
    if (g.workflowId === group.workflowId && g.ownerId === group.ownerId && g.slot === group.slot) return entry;
  }
  throw new Error('That block group no longer exists.');
}

export function insertBlock(project, group, before, block) {
  const { list } = findGroup(project, group);
  const index = before ? list.findIndex(b => b.id === before) : list.length;
  ensure(index >= 0, 'That insertion point has changed.');
  list.splice(index, 0, block);
}

export function moveBlock(project, id, group, before) {
  const source = findBlock(project, id);
  const destination = findGroup(project, group);
  ensure(!destination.ancestors.includes(id), 'A group cannot go inside itself.');
  if (before === id && source.list === destination.list) return;
  source.list.splice(source.index, 1);
  insertBlock(project, group, before, source.block);
}

export function referencesTo(project, kind, id) {
  const uses = new Set();
  function hasExpressionReference(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    if (kind === 'variable' && value.var === id) return true;
    if (kind === 'object' && value.object === id) return true;
    return value.args?.some(hasExpressionReference) ?? false;
  }
  for(const o of project.objects){
    if(kind==='object'&&o.id===id)continue;
    const a=o.onPress;if(!a)continue;
    if((kind==='variable'&&a.variable===id)||(kind==='object'&&a.target===id)||hasExpressionReference(a.value))uses.add(o.name+' · When pressed');
  }
  for (const flow of project.workflows) {
    const t = flow.trigger;
    if (t.source === id) uses.add(flow.name + ' · Trigger');
  }
  for (const { list, label, group } of projectGroups(project)) {
    if (kind === 'workflow' && group.workflowId === id) continue;
    for (const [index, block] of list.entries()) {
      const def = blocks[block.type];
      const usesField = def.fields.some(f => f.kind === kind
        ? block.args[f.key] === id
        : f.kind === 'expression' && hasExpressionReference(block.args[f.key]));
      if (usesField || block.elseIf?.some(branch => hasExpressionReference(branch.when))) {
        uses.add(label + ' · ' + (index + 1) + '. ' + def.label);
      }
    }
  }
  return [...uses];
}

export const specialNames = { event: 'Event value', item: 'Current item', iteration: 'Loop iteration', clock: 'Clock (seconds)', ...Object.fromEntries(globalVariables.map(v=>[v.name,'%'+v.name+' · '+v.label])) };
const infix = {
  add: '+', sub: '−', mul: '×', div: '÷', mod: 'remainder', eq: 'equals', ne: 'does not equal',
  gt: 'is greater than', lt: 'is less than', ge: 'is at least', le: 'is at most',
  AND: 'AND', OR: 'OR', XOR: 'XOR', NAND: 'NAND', NOR: 'NOR', contains: 'contains'
};
function compact(text) { return text.length > 52 ? text.slice(0, 49) + '…' : text; }
const kidProperties = {x:'column',y:'row',on:'is on',value:'number',text:'text',visible:'is showing',color:'color',size:'size',rotation:'turn',elapsed:'seconds',running:'is running',min:'smallest',max:'largest',duration:'length',shape:'shape',image:'picture'};
const plainNames = text => text.replace(/%\{((?:\\.|[^}\\])*)\}|%([A-Za-z_][A-Za-z0-9_]*)/g, (_, braced, plain) => braced ?? plain);
export function formatExpression(value, project, depth = 0, options = {}) {
  const kid = options.kid === true;
  if (typeof value === 'string') return '“' + compact(value) + '”';
  if (Array.isArray(value)) return '[' + value.slice(0, 4).map(x => formatExpression(x, project, 0, options)).join(', ') + (value.length > 4 ? ', …' : '') + ']';
  if (kid && typeof value === 'boolean') return value ? 'yes' : 'no';
  if (value === null || typeof value !== 'object') return String(value);
  if (value.var) {const variable=project.variables.find(v=>v.id===value.var);return variable?(kid?variable.name:quickNotation(variable.name)):'Missing variable';}
  if (value.object) return (project.objects.find(o => o.id === value.object)?.name || 'Missing object') + (kid ? ' ' + (kidProperties[value.property] ?? value.property) : ' · ' + value.property);
  if (value.special) return globalType(value.special)?(kid?value.special:'%'+value.special):specialNames[value.special];
  if(value.op==='join'){const template=quickExpressionText(value,project.variables);if(template!==null)return '“'+compact(kid?plainNames(template):template)+'”';}
  if (depth >= 4) return expressions[value.op]?.label + ' (…)';
  const args = value.args.map(v => formatExpression(v, project, depth + 1, options));
  if (infix[value.op]) return '(' + args.join(' ' + infix[value.op] + ' ') + ')';
  if (value.op === 'NOT') return 'NOT (' + args[0] + ')';
  return expressions[value.op].label + ' (' + args.join(', ') + ')';
}

const soundNames = { low:'the low beep', middle:'the middle beep', high:'the high beep', chime:'a chime', pop:'a pop', bell:'a bell' };
const squares = (value, fmt) => typeof value === 'number' ? value + (Math.abs(value) === 1 ? ' square' : ' squares') : fmt(value) + ' squares';
/** A readable sentence for a block. Kid mode uses plain words and drops the % in variable names. */
export function describeBlock(block, project, { kid = false } = {}) {
  const d = blocks[block.type], a = block.args;
  const fmt = v => formatExpression(v, project, 0, { kid });
  const name = id => [...project.objects, ...project.variables, ...project.workflows].find(x => x.id === id)?.name || (kid ? 'something' : 'Choose a target');
  const variable = id => { const v = project.variables.find(x => x.id === id); return v ? (kid ? v.name : quickNotation(v.name)) : name(id); };
  switch (block.type) {
    case 'display': return (kid ? 'Show ' : 'Display ') + fmt(a.value) + ' on ' + name(a.target);
    case 'append': return (kid ? 'Add ' + fmt(a.value) + ' to the end of ' : 'Append ' + fmt(a.value) + ' to ') + name(a.target);
    case 'clear': return 'Clear ' + name(a.target);
    case 'set': return 'Set ' + name(a.variable) + ' to ' + fmt(a.value);
    case 'change':
      if (kid && typeof a.amount === 'number') return a.amount < 0 ? 'Take ' + (-a.amount) + ' away from ' + variable(a.variable) : 'Add ' + a.amount + ' to ' + variable(a.variable);
      return 'Change ' + name(a.variable) + ' by ' + fmt(a.amount);
    case 'resetVar': return 'Reset ' + variable(a.variable) + ' to its starting value';
    case 'if': return 'If ' + fmt(a.condition);
    case 'repeat': return 'Repeat ' + fmt(a.count) + ' times';
    case 'while': case 'until': return d.label + ' ' + fmt(a.condition);
    case 'each': return 'For each item in ' + fmt(a.list);
    case 'break': return kid ? 'Stop the loop' : 'Exit loop';
    case 'continue': return kid ? 'Skip to the next turn' : 'Next iteration';
    case 'wait': return 'Wait ' + fmt(a.seconds) + (a.seconds === 1 ? ' second' : ' seconds');
    case 'timer': return a.action[0].toUpperCase() + a.action.slice(1) + ' ' + name(a.target);
    case 'light': return 'Set ' + name(a.target) + ' to ' + (a.value === true ? 'on' : a.value === false ? 'off' : fmt(a.value));
    case 'color': return 'Change ' + name(a.target) + ' to ' + a.color;
    case 'visible': return a.value === true ? 'Show ' + name(a.target) : a.value === false ? 'Hide ' + name(a.target) : 'Show or hide ' + name(a.target) + ': ' + fmt(a.value);
    case 'move': {
      const simple = readMove(a);
      if (simple) return 'Move ' + name(a.target) + ' ' + squares(simple.steps, fmt) + ' ' + simple.direction;
      return 'Move ' + name(a.target) + ' across ' + fmt(a.x) + ' and down ' + fmt(a.y);
    }
    case 'position': return 'Put ' + name(a.target) + ' at column ' + fmt(a.x) + ', row ' + fmt(a.y);
    case 'size': return 'Set ' + name(a.target) + ' size to ' + fmt(a.value) + '%';
    case 'rotate': return 'Turn ' + name(a.target) + ' to ' + fmt(a.value) + ' degrees';
    case 'label': return 'Change ' + name(a.target) + ' text to ' + fmt(a.value);
    case 'setValue': return 'Set ' + name(a.target) + ' to ' + fmt(a.value);
    case 'setSwitch': return a.value === true ? 'Turn ' + name(a.target) + ' on' : a.value === false ? 'Turn ' + name(a.target) + ' off' : 'Set ' + name(a.target) + ' to ' + fmt(a.value);
    case 'ask': return kid ? 'Ask ' + fmt(a.question) + ' and save the answer in ' + variable(a.variable) : 'Ask ' + fmt(a.question) + ' → ' + name(a.variable);
    case 'speak': return 'Say ' + fmt(a.value);
    case 'sound': return 'Play ' + (kid ? soundNames[a.sound] ?? a.sound : a.sound);
    case 'silence': return 'Stop all sounds';
    case 'listAdd': return 'Add ' + fmt(a.value) + ' to ' + variable(a.variable);
    case 'listClear': return 'Empty ' + variable(a.variable);
    case 'listRemove': return 'Remove item ' + fmt(a.index) + ' from ' + variable(a.variable);
    case 'listReplace': return 'Replace item ' + fmt(a.index) + ' in ' + variable(a.variable) + ' with ' + fmt(a.value);
    case 'call': return (kid ? 'Run script ' : 'Call ') + name(a.workflow);
    case 'return': return kid ? 'Finish this script' : 'Return';
    case 'send': return (kid ? 'Send message “' : 'Send event “') + a.name + '”';
    case 'enable': return a.value === true ? 'Turn on script ' + name(a.workflow) : a.value === false ? 'Turn off script ' + name(a.workflow) : 'Turn script ' + name(a.workflow) + ' on or off: ' + fmt(a.value);
    case 'stop': return a.scope === 'all workflows' ? (kid ? 'Stop everything' : 'Stop all scripts') : 'Stop this script';
    case 'restart': return 'Start this script again';
    default: {
      const args = d.fields.map(f => {
        const v = a[f.key];
        if (f.kind === 'expression') return fmt(v);
        if (['object','variable','workflow'].includes(f.kind)) return name(v);
        return v;
      });
      return d.label + (args.length ? ' · ' + args.join(' · ') : '');
    }
  }
}
