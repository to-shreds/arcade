import test from 'node:test';
import assert from 'node:assert/strict';
import { Runtime } from '../core/runtime.mjs';
import { makeObject,makeVariable,makeWorkflow,newProject } from '../core/model.mjs';
import { createBlock,blocks } from '../core/registry.mjs';
import { limits,randomSource } from '../core/values.mjs';
function kit(){
  const p=newProject('Engine tests','project');
  p.objects=[makeObject('Display','text',0,'out'),makeObject('Go','button',1,'go'),makeObject('Clock','timer',2,'timer'),makeObject('Lamp','light',3,'lamp')];
  p.variables=[makeVariable('Count','number',0,'n'),makeVariable('Words','list',['a','b'],'words')];
  let serial=0;
  function b(type,args={},body=[],otherwise=[]){const block=createBlock(type,p,'b'+ ++serial);Object.assign(block.args,args);if(block.body)block.body=body;if(block.otherwise)block.otherwise=otherwise;return block;}
  function flow(id,trigger,body){const w=makeWorkflow(id,trigger,id);w.blocks=body;return w;}
  const show=v=>b('display',{target:'out',value:v}),inc=()=>b('change',{variable:'n',amount:1});
  return {p,b,flow,show,inc};
}
const v={var:'n'},op=(op,...args)=>({op,args});
test('sequences, loops, branches, list items, loop-local exits and input yielding',()=>{
  const {p,b,flow,show,inc}=kit();p.workflows=[
    flow('main',{type:'start'},[b('repeat',{count:3},[inc(),b('if',{condition:op('eq',v,2)},[b('continue')]),show(v)]),b('each',{list:{var:'words'}},[show({special:'item'})]),b('forever',{},[b('break')]),b('repeat',{count:0},[show('bad')]),b('ask',{kind:'number',variable:'n',question:'Number?',choices:[]}),show(v)]),
    flow('press',{type:'button',source:'go'},[inc()])];
  const r=new Runtime(p).run().advance();assert.deepEqual(r.trace.entries.filter(e=>e.kind==='display').map(e=>e.value),['1','3','a','b']);
  assert.equal(r.prompts.length,1);r.interact('go');r.advance();assert.equal(r.variable('n'),4);r.answer(r.prompts[0].id,12);r.advance();assert.equal(r.property('out','text'),'12');
});
test('timer cancellation, simultaneous workflows, stable calls and real variable changes',()=>{
  const {p,b,flow,show,inc}=kit();p.objects[2].props.duration=2;
  p.workflows=[flow('main',{type:'start'},[b('timer',{target:'timer',action:'start'}),b('set',{variable:'n',value:0}),b('call',{workflow:'sub'}),show('returned')]),
    flow('sub',{type:'manual'},[inc(),b('return'),show('bad')]),flow('change',{type:'variable',source:'n'},[show('changed')]),flow('finish',{type:'timer',source:'timer'},[show('done')])];
  const events=[];const r=new Runtime(p,{observe:e=>events.push(e)}).run().advance(1000);
  assert.equal(events.filter(e=>e.kind==='start'&&e.workflowId==='change').length,1);assert.equal(r.property('timer','elapsed'),1);
  r.controlTimer('timer','pause');r.advance(9000);assert.equal(r.property('timer','elapsed'),1);r.controlTimer('timer','start');r.advance(1000);assert.equal(r.property('out','text'),'done');
  r.controlTimer('timer','start');r.controlTimer('timer','reset');r.advance(4000);assert.equal(r.property('timer','elapsed'),0);assert.equal(events.filter(e=>e.kind==='display'&&e.value==='done').length,1);
});
test('timed loops continue beyond the history limit, Stop/Reset cancel all pending work',()=>{
  const {p,b,flow,inc}=kit();p.workflows=[flow('main',{type:'start'},[b('forever',{},[inc(),b('wait',{seconds:.01})])])];
  const r=new Runtime(p).run().advance(20000);assert.equal(r.variable('n'),2001);assert.equal(r.status,'running');assert.equal(r.trace.entries.length,limits.trace);
  r.pause();r.advance(100);assert.equal(r.clock.now,20000);r.step();assert.equal(r.status,'paused');
  for(let i=0;i<150;i++){r.run().advance();r.stop();assert.equal(r.scheduler.events.length+r.active.size+r.prompts.length,0);}
  r.reset();assert.equal(r.variable('n'),0);assert.equal(p.variables[0].initial,0);
});
test('recursion, event storms and empty immediate forever loops fail with a reachable block',()=>{
  for(const kind of ['call','event','forever']){const {p,b,flow}=kit();
    const action=kind==='call'?b('call',{workflow:'main'}):kind==='event'?b('send',{name:'again',value:true}):b('forever');
    p.workflows=[flow('main',kind==='event'?{type:'custom',name:'again'}:{type:'start'},[action])];
    const r=new Runtime(p).run();if(kind==='event')r.emit('custom','again');r.advance();
    assert.equal(r.status,'error');assert.equal(r.error.blockId,action.id);assert.equal(r.scheduler.ready.length+r.active.size,0);
  }
});
test('FIFO rapid presses, concurrent waits, bounded queues, stale answers and deterministic replay',()=>{
  const {p,b,flow,inc,show}=kit();p.workflows=[flow('one',{type:'button',source:'go'},[b('wait',{seconds:.001}),inc()]),
  flow('two',{type:'button',source:'go'},[inc()]),flow('main',{type:'start'},[b('ask',{variable:'n',kind:'number',question:'Number?',choices:[]}),show(op('random',1,9))])];
  const run=()=>{const r=new Runtime(p,{random:randomSource(7)}).run().advance();const stale=r.prompts[0].id;r.reset();r.run().advance();
    assert.equal(r.answer(stale,3),false);r.cancelInput(r.prompts[0].id);r.advance();
    for(let i=0;i<200;i++)r.interact('go');r.advance(300);assert.equal(r.variable('n'),400);return r;};
  assert.deepEqual(run().trace.entries,run().trace.entries);
  const r=run();for(let i=0;i<limits.queue+3;i++)r.emit('custom','burst');assert.equal(r.status,'error');assert.equal(r.scheduler.events.length,0);
});
test('step locates nested instructions and never changes the saved program',()=>{
  const {p,b,flow,show}=kit();p.workflows=[flow('main',{type:'start'},[b('repeat',{count:2},[show('yes')])])];
  const snapshot=JSON.stringify(p),r=new Runtime(p);r.step();r.step();assert.equal(r.trace.entries.at(-1).kind,'iteration');r.step();assert.equal(r.property('out','text'),'yes');assert.equal(JSON.stringify(p),snapshot);
});
test('the registry supplies execution and editable parameters for every instruction',()=>{
  for(const def of Object.values(blocks)){assert.equal(typeof def.execute,'function');assert.ok(def.label&&def.description&&def.group);for(const field of def.fields)assert.ok(field.key&&field.kind&&field.label);}
});
