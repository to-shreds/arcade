import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject,parseProject,exportProject,validateProject } from '../core/model.mjs';
import { createBlock } from '../core/registry.mjs';
import { evaluate,gateValue,gates } from '../core/expressions.mjs';
import { randomSource } from '../core/values.mjs';
test('a portable project round trips and rejects unknown instructions, references, versions and dangerous fields',()=>{
  const p=newProject();const b=createBlock('display',p,'example');p.workflows[0].blocks.push(b);
  assert.deepEqual(parseProject(exportProject(p)),p);
  for(const change of [q=>q.version++,q=>q.workflows[0].blocks[0].type='missing',q=>q.objects=[],q=>q.workflows[0].blocks[0].args.value={op:'eval',args:[]},q=>q.workflows[0].blocks[0].id=q.id]){
    const q=structuredClone(p);change(q);assert.throws(()=>validateProject(q));
  }
  assert.throws(()=>parseProject('{"__proto__":{}}'));assert.throws(()=>parseProject('{'));assert.throws(()=>parseProject(' '.repeat(1048577)));
});
test('all six truth tables share the expression semantics',()=>{
  const tables={AND:'0001',OR:'0111',XOR:'0110',NAND:'1110',NOR:'1000',NOT:'1100'};
  for(const g of Object.keys(gates))for(let i=0;i<4;i++){
    const a=!!(i&2),b=!!(i&1);assert.equal(gateValue(g,a,b),tables[g][i]==='1');
    assert.equal(evaluate({op:g,args:g==='NOT'?[a]:[a,b]},{}),gateValue(g,a,b));
  }
});
test('calculation errors, type checks and random bounds',()=>{
  const env={random:randomSource(45)},op=(name,...args)=>evaluate({op:name,args},env);
  assert.throws(()=>op('div',5,0),/zero/);assert.throws(()=>op('number','x'));assert.throws(()=>op('add',true,2));
  assert.equal(op('slice','apple',2,3),'ppl');assert.equal(op('at',['a','b'],1),'a');assert.throws(()=>op('at',[],0));
  const results=Array.from({length:200},()=>op('random',1,6));assert.deepEqual([...new Set(results)].sort(),[1,2,3,4,5,6]);
});
