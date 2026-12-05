import test from 'node:test';
import assert from 'node:assert/strict';
import {secondChallenges} from '../content/second.mjs';
import {verify} from '../content/kit.mjs';
import {validateProject,walk} from '../core/model.mjs';
import {blocks} from '../core/registry.mjs';
import {Runtime} from '../core/runtime.mjs';
import {alternatives,incorrect} from './second-alternatives.mjs';

function changeAllIds(project) {
  const p=JSON.parse(JSON.stringify(project));
  const ids=new Map();let serial=0;
  const replace=record=>{const next='remapped-'+ ++serial;ids.set(record.id,next);record.id=next;};
  replace(p);for(const record of [...p.variables,...p.objects,...p.workflows])replace(record);
  function expression(e){
    if(!e||typeof e!=='object'||Array.isArray(e))return;
    if('var' in e)e.var=ids.get(e.var);
    else if('object' in e)e.object=ids.get(e.object);
    else for(const arg of e.args||[])expression(arg);
  }
  for(const flow of p.workflows){
    if(flow.trigger.source)flow.trigger.source=ids.get(flow.trigger.source);
    walk(flow.blocks,b=>{
      replace(b);
      for(const f of blocks[b.type].fields){
        if(f.kind==='expression')expression(b.args[f.key]);
        if(['object','variable','workflow'].includes(f.kind))b.args[f.key]=ids.get(b.args[f.key]);
      }
      for(const branch of b.elseIf||[])expression(branch.when);
    });
  }
  return p;
}
for(const c of secondChallenges){
  test(c.number+' '+c.title+' accepts the working reference without changing it',()=>{
    const project=c.solution(),original=JSON.stringify(project);
    const result=verify(c,project);assert.ok(result.pass,result.message);
    assert.equal(JSON.stringify(project),original);
  });
  test(c.number+' accepts a different working implementation with fresh identifiers',()=>{
    const p=c.solution();alternatives[c.number](p);validateProject(p);
    const remapped=changeAllIds(p);validateProject(remapped);
    const result=verify(c,remapped);assert.ok(result.pass,result.message);
  });
  test(c.number+' rejects the playable incorrect implementation and unfinished starter',()=>{
    const wrong=c.solution();incorrect[c.number](wrong);validateProject(wrong);
    const result=verify(c,wrong);assert.equal(result.pass,false);assert.ok(result.message);
    assert.equal(verify(c,c.starter()).pass,false);
  });
}
test('The example calculator serializes rapidly tapped operations and preserves the entered numbers',()=>{
  const c=secondChallenges.find(c=>c.number===43),p=c.solution(),r=new Runtime(p).run().advance();
  r.interact('plus');r.interact('divide');r.advance();assert.equal(r.prompts.length,1);
  const answer=n=>{r.answer(r.prompts[0].id,n);r.advance();};
  answer(2);answer(3);assert.equal(r.property('result','value'),5);
  answer(12);answer(4);assert.equal(r.property('result','value'),3);
  assert.equal(r.error,null);assert.equal(r.prompts.length,0);
});
test('Checking a running memory game preserves the current signal, score, virtual clock and project',()=>{
  const c=secondChallenges.find(c=>c.number===48),p=c.solution(),r=new Runtime(p).run().advance();
  r.interact('newGame');r.advance(300);
  const before=JSON.stringify([p,r.state,r.trace.entries,r.clock.now]);
  assert.ok(verify(c,p).pass);
  assert.equal(JSON.stringify([p,r.state,r.trace.entries,r.clock.now]),before);
  r.advance(400);assert.equal(r.property('status','text'),'Your turn');
});
