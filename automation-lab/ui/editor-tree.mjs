import { blocks } from '../core/registry.mjs';
import { expressions } from '../core/expressions.mjs';
import { ensure } from '../core/values.mjs';
import { quickNotation, quickExpressionText } from './quick-value.mjs';
import { globalVariables, globalType } from '../core/globals.mjs';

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
  throw new Error('That block was removed. Open the workflow again.');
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
export function formatExpression(value, project, depth = 0) {
  if (typeof value === 'string') return '“' + compact(value) + '”';
  if (Array.isArray(value)) return '[' + value.slice(0, 4).map(x => formatExpression(x, project)).join(', ') + (value.length > 4 ? ', …' : '') + ']';
  if (value === null || typeof value !== 'object') return String(value);
  if (value.var) {const variable=project.variables.find(v=>v.id===value.var);return variable?quickNotation(variable.name):'Missing variable';}
  if (value.object) return (project.objects.find(o => o.id === value.object)?.name || 'Missing object') + ' · ' + value.property;
  if (value.special) return globalType(value.special)?'%'+value.special:specialNames[value.special];
  if(value.op==='join'){const template=quickExpressionText(value,project.variables);if(template!==null)return '“'+compact(template)+'”';}
  if (depth >= 4) return expressions[value.op]?.label + ' (…)';
  const args = value.args.map(v => formatExpression(v, project, depth + 1));
  if (infix[value.op]) return '(' + args.join(' ' + infix[value.op] + ' ') + ')';
  if (value.op === 'NOT') return 'NOT (' + args[0] + ')';
  return expressions[value.op].label + ' (' + args.join(', ') + ')';
}
export function describeBlock(block, project) {
  const d = blocks[block.type], a = block.args;
  const fmt = v => formatExpression(v, project);
  const name = id => [...project.objects, ...project.variables, ...project.workflows].find(x => x.id === id)?.name || 'Choose a target';
  switch (block.type) {
    case 'display': return 'Display ' + fmt(a.value) + ' on ' + name(a.target);
    case 'append': return 'Append ' + fmt(a.value) + ' to ' + name(a.target);
    case 'set': return 'Set ' + name(a.variable) + ' to ' + fmt(a.value);
    case 'change': return 'Change ' + name(a.variable) + ' by ' + fmt(a.amount);
    case 'if': return 'If ' + fmt(a.condition);
    case 'repeat': return 'Repeat ' + fmt(a.count) + ' times';
    case 'while': case 'until': return d.label + ' ' + fmt(a.condition);
    case 'each': return 'For each item in ' + fmt(a.list);
    case 'wait': return 'Wait ' + fmt(a.seconds) + (a.seconds === 1 ? ' second' : ' seconds');
    case 'timer': return a.action[0].toUpperCase() + a.action.slice(1) + ' ' + name(a.target);
    case 'light': return 'Set ' + name(a.target) + ' to ' + (a.value === true ? 'on' : a.value === false ? 'off' : fmt(a.value));
    case 'color': return 'Change ' + name(a.target) + ' to ' + a.color;
    case 'ask': return 'Ask ' + fmt(a.question) + ' → ' + name(a.variable);
    case 'call': return 'Call ' + name(a.workflow);
    case 'send': return 'Send event “' + a.name + '”';
    case 'sound': return 'Play ' + a.sound;
    case 'stop': return 'Stop ' + a.scope;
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
