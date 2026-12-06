import test from 'node:test';
import assert from 'node:assert/strict';
import { challenges,examples,fixes,lessons } from '../content/catalog.mjs';
import { groups,verify } from '../content/kit.mjs';
import { Runtime } from '../core/runtime.mjs';
import { parseProject,exportProject } from '../core/model.mjs';

test('all activities are independently addressable and every category has its five objectives',()=>{
  assert.deepEqual(challenges.map(c=>c.id),Array.from({length:50},(_,i)=>i+1));
  assert.deepEqual(groups.map(g=>challenges.filter(c=>c.group===g).length),Array(10).fill(5));
  assert.equal(fixes.length,15);assert.equal(examples.length,12);assert.equal(lessons.length,15);
});
for(const c of challenges)test('Challenge '+c.number+' · '+c.title,()=>{
  const p=parseProject(exportProject(c.solution())),before=JSON.stringify(p),r=verify(c,p);
  assert.equal(r.pass,true,r.message);assert.equal(JSON.stringify(p),before);
  const negative=verify(c,c.starter());assert.equal(negative.pass,false);assert.ok(negative.message.length>8);
});
for(const fix of fixes)test('Fix It · '+fix.title,()=>{
  const broken=fix.starter(),saved=JSON.stringify(broken);assert.equal(verify(fix,broken).pass,false,fix.title+' should begin broken');
  assert.equal(JSON.stringify(broken),saved);const solved=verify(fix,fix.solution());assert.equal(solved.pass,true,solved.message);
});
for(const example of examples)test('Example · '+example.title,()=>{
  const copy=example.starter(),r=verify(example,copy);assert.equal(r.pass,true,r.message);
  copy.workflows[0].blocks.length=0;const fresh=example.starter();assert.notEqual(fresh.id,copy.id);
  assert.equal(verify(example,fresh).pass,true);
});
for(const l of lessons)test('Learn · '+l.title,()=>{
  const p=l.starter(),r=new Runtime(p).run().advance(2000);assert.equal(r.error,null);
});
