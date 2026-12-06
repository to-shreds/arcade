import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickValue, quickNotation, quickExpressionText, checkVariableName, variableChoices } from '../ui/quick-value.mjs';
import { createRuntime } from '../core/runtime.mjs';
import { globalValue, globalVariables } from '../core/globals.mjs';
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
  assert.equal(parseQuickValue('50% done; 100%%',variables),'50% done; 100%%');
  assert.equal(evaluate(parseQuickValue('100%%Count',variables),env),'100%7');
  assert.equal(parseQuickValue('\\%Count',variables),'%Count');
  assert.equal(parseQuickValue('100%',variables),'100%');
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
  assert.throws(()=>parseQuickValue('%Count',[...variables,makeVariable('COUNT','number',1,'other')]),/More than one/);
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

test('case-insensitive names and reserved built-ins',()=>{
  assert.deepEqual(parseQuickValue('%CoUnT',variables),{var:'count'});
  assert.deepEqual(parseQuickValue('%tImEs',variables,'number','number'),{special:'TIMES'});
  assert.throws(()=>checkVariableName(variables,'COUNT','other'),/already exists/);
  assert.throws(()=>checkVariableName(variables,'time','other'),/built-in/);
  assert.doesNotThrow(()=>checkVariableName(variables,'COUNT','count'));
  assert.equal(quickExpressionText({var:'legacy'},[makeVariable('time','text','old','legacy')]),null);
  assert.deepEqual(parseQuickValue('%time',[makeVariable('time','text','old','legacy')]),{special:'TIME'});
  assert.equal(variableChoices(variables,'any','text')[0].items.length,variables.length);
  assert.equal(variableChoices(variables,'any','text')[1].items.length,globalVariables.length);
  assert.ok(variableChoices(variables,'number','number').every(g=>g.items.every(v=>v.type==='number')));
});
test('built-ins use typed runtime expressions and an injected clock',()=>{
  const stamp=new Date(2026,11,5,18,23,41,250).getTime();
  assert.equal(globalValue('TIME',stamp,0),'18.23');
  assert.equal(globalValue('DATE',stamp,0),'2026-12-05');
  assert.equal(globalValue('DAY',stamp,0),'Saturday');
  assert.equal(globalValue('DAYM',stamp,0),5);
  assert.equal(globalValue('DAYW',stamp,0),7);
  assert.equal(globalValue('MONTH',stamp,0),12);
  assert.equal(globalValue('MONTHNAME',stamp,0),'December');
  assert.equal(globalValue('YEAR',stamp,0),2026);
  assert.equal(globalValue('HOUR',stamp,0),18);
  assert.equal(globalValue('MINUTE',stamp,0),23);
  assert.equal(globalValue('SECOND',stamp,0),41);
  assert.equal(globalValue('TIMES',stamp,0),Math.floor(stamp/1000));
  assert.equal(globalValue('TIMEMS',stamp,0),stamp);
  assert.equal(globalValue('ELAPSED',stamp,1500),1.5);
  const p=newProject('Clock');p.variables=variables;
  const b=createBlock('display',p,'b-time');b.args.value=parseQuickValue('Time: %time / %DAY / %COUNT / 100%',variables);
  p.workflows[0].blocks.push(b);
  const r=createRuntime(p,{wallNow:()=>stamp});r.run().advance(0);
  assert.equal(r.state.objects[p.objects[0].id].text,'Time: 18.23 / Saturday / 7 / 100%');
  assert.equal(r.global('TIMEMS'),stamp);
  assert.equal(createRuntime(p).global('TIMEMS'),Date.UTC(2000,0,1));
  r.advance(2500);assert.equal(r.global('ELAPSED'),2.5);
  assert.throws(()=>parseQuickValue('%day',variables,'number','number'),/needs a number/);
  assert.match(quickExpressionText(b.args.value,variables),/%\{TIME\}/);
  assert.equal(evaluate(parseQuickValue('100%%{COUNT}',variables),env),'100%7');
  const bad=structuredClone(p);bad.workflows[0].blocks[0].args.value={special:'constructor'};
  assert.throws(()=>validateProject(bad),/Unknown special/);
});
