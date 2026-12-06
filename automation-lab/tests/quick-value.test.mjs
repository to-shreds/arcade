import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickValue, quickNotation, quickExpressionText } from '../ui/quick-value.mjs';
import { evaluate } from '../core/expressions.mjs';
import { newProject, makeVariable, validateProject } from '../core/model.mjs';
import { createBlock } from '../core/registry.mjs';

const variables=[
  makeVariable('Count','number',7,'count'),
  makeVariable('My score','number',3,'score'),
  makeVariable('Greeting','text','Hello','greeting'),
  makeVariable('Enabled','boolean',true,'enabled'),
  makeVariable('Items','list',[1,'two'],'items')
];
const env={variable:id=>variables.find(v=>v.id===id).initial};
test('typed variable references retain type and IDs',()=>{
  assert.deepEqual(parseQuickValue('%Count',variables,'number','number'),{var:'count'});
  assert.deepEqual(parseQuickValue('%count',variables),{var:'count'});
  assert.deepEqual(parseQuickValue('%{My score}',variables,'number','number'),{var:'score'});
  assert.deepEqual(parseQuickValue('%Enabled',variables,'boolean','reference'),{var:'enabled'});
  assert.deepEqual(parseQuickValue('%Items',variables,'list','reference'),{var:'items'});
  assert.equal(parseQuickValue('1.25e2',variables,'number','number'),125);
});
test('templates evaluate using live values and survive variable renaming',()=>{
  const value=parseQuickValue('%Greeting, score: %Count / %{My score}',variables);
  assert.equal(evaluate(value,env),'Hello, score: 7 / 3');
  const copy=variables.map(v=>({...v,name:v.id==='count'?'Total':v.name}));
  assert.equal(evaluate(value,{variable:id=>copy.find(v=>v.id===id).initial}),'Hello, score: 7 / 3');
  assert.match(quickExpressionText(value,copy),/%\{Total\}/);
  assert.equal(evaluate(parseQuickValue('%Count',variables,'text'),env),'7');
});
test('literal percent signs and escaped names round trip',()=>{
  assert.equal(parseQuickValue('50% done; %%Count',variables),'50% done; %Count');
  const weird=[makeVariable('a}\\b','boolean',true,'weird')];
  assert.deepEqual(parseQuickValue(quickNotation(weird[0].name),weird,'boolean','reference'),{var:'weird'});
  const expression={op:'join',args:['%Count: ',{var:'count'}]};
  assert.deepEqual(parseQuickValue(quickExpressionText(expression,variables),variables),expression);
  assert.equal(evaluate(parseQuickValue('%{Count}points',variables),env),'7points');
  const adjacent={op:'join',args:['100%',{var:'count'}]};
  assert.equal(evaluate(parseQuickValue(quickExpressionText(adjacent,variables),variables),env),'100%7');
  const split={op:'join',args:['%', 'Count']};
  assert.equal(evaluate(parseQuickValue(quickExpressionText(split,variables),variables),env),'%Count');
});
test('invalid shorthand is rejected instead of silently selecting another value',()=>{
  assert.throws(()=>parseQuickValue('%Missing',variables),/No variable/);
  assert.throws(()=>parseQuickValue('%Greeting',variables,'number','number'),/needs a number/);
  assert.throws(()=>parseQuickValue('%{Count',variables),/Finish/);
  assert.throws(()=>parseQuickValue('%Count',[...variables,makeVariable('Count','number',1,'other')]),/More than one/);
  assert.throws(()=>parseQuickValue('%Count points',variables,'number','number'),/single/);
  assert.throws(()=>parseQuickValue('1e999',variables,'number','number'),/Enter a number/);
  assert.throws(()=>parseQuickValue('',variables,'number','number'),/Enter a number/);
});
test('generated shorthand AST is compatible with the portable project schema',()=>{
  const p=newProject('Shorthand');p.variables=variables;
  const b=createBlock('display',p,'display');b.args.value=parseQuickValue('Score: %Count',variables);
  p.workflows[0].blocks.push(b);
  assert.doesNotThrow(()=>validateProject(p));
  assert.equal(evaluate(b.args.value,env),'Score: 7');
});
