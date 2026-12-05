import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject, makeObject, makeWorkflow, makeVariable } from '../core/model.mjs';
import { createBlock } from '../core/registry.mjs';
import { createRuntime } from '../core/runtime.mjs';
import { EditHistory, RuntimeDriver } from '../ui/session.mjs';
import { StudioAudio } from '../ui/audio.mjs';

test('history batches a group edit, rejects broken edits, branches safely and preserves the original',()=>{
  const base=newProject('Blank','project');
  const history=new EditHistory(base);
  history.edit(p=>{p.name='Two steps';p.workflows[0].blocks.push(createBlock('display',p,'display1'),createBlock('display',p,'display2'));});
  assert.throws(()=>history.edit(p=>{p.objects=[];}),/existing/);
  assert.equal(history.back.length,1);assert.equal(history.project.objects.length,1);
  history.undo();assert.equal(history.project.name,'Blank');assert.equal(history.project.workflows[0].blocks.length,0);
  history.redo();assert.equal(history.project.workflows[0].blocks.length,2);
  history.undo();history.edit(p=>{p.name='A different project';});
  assert.equal(history.redo(),false);assert.equal(base.name,'Blank');
  for(let i=0;i<70;i++)history.edit(p=>{p.name='Edit '+i;});
  assert.equal(history.back.length,32);
});

function wallClock(runtime,speed){
  let ms=0,serial=0,updates=0;
  const pending=new Map();
  const driver=new RuntimeDriver(runtime,()=>{updates++;},{
    speed,now:()=>ms,schedule(fn,delay){const id=++serial;pending.set(id,{fn,time:ms+delay});return id;},
    cancel(id){pending.delete(id);}
  });
  return {driver,pending,get updates(){return updates;},
    elapse(duration){
      const end=ms+duration;let calls=0;
      for(;;){
        const next=[...pending.entries()].sort((a,b)=>a[1].time-b[1].time)[0];
        if(!next||next[1].time>end)break;
        assert(++calls<10000,'driver must yield');ms=next[1].time;pending.delete(next[0]);next[1].fn();
      }
      ms=end;
    }};
}

test('armed projects sleep until input, then capture accurate elapsed time even after a long idle',()=>{
  const p=newProject();p.objects.push(makeObject('Go','button',1,'go'));
  const flow=makeWorkflow('Read time',{type:'button',source:'go'},'read');
  flow.blocks=[createBlock('display',p,'out')];flow.blocks[0].args.value={special:'clock'};p.workflows.push(flow);
  const r=createRuntime(p);const {driver,pending,elapse}=wallClock(r);
  driver.run();assert.equal(pending.size,0);elapse(8900);driver.input(()=>r.interact('go'));
  assert.equal(r.property(p.objects[0].id,'text'),'8.9');assert.equal(pending.size,0);
  driver.dispose();elapse(100000);assert.equal(pending.size,0);
});

test('suspension freezes time, resuming avoids catch-up and stopping cancels outstanding wakes',()=>{
  const p=newProject();const w=p.workflows[0];const wait=createBlock('wait',p,'wait');wait.args.seconds=3;
  w.blocks=[wait,createBlock('display',p,'display')];const r=createRuntime(p);const {driver,pending,elapse}=wallClock(r);
  driver.run();assert.equal(pending.size,1);elapse(1200);driver.pause();
  assert.equal(r.clock.now,1200);assert.equal(pending.size,0);elapse(80000);driver.resume();
  elapse(1799);assert.equal(r.property(p.objects[0].id,'text'),'');elapse(1);assert.equal(r.property(p.objects[0].id,'text'),'Hello');
  driver.run();driver.stop();assert.equal(pending.size,0);elapse(5000);assert.equal(r.property(p.objects[0].id,'text'),'');
  driver.reset();assert.equal(r.clock.now,0);driver.step();assert.equal(r.status,'paused');assert.equal(pending.size,0);
  driver.step();assert.equal(r.clock.now,3000);assert.equal(r.property(p.objects[0].id,'text'),'Hello');
});

test('changing execution speed retains elapsed time, and paced blocks remain individually observable',()=>{
  const p=newProject();p.variables.push(makeVariable('Count','number',0,'count'));
  const w=p.workflows[0],show=createBlock('display',p,'show');const wait=createBlock('wait',p,'wait');wait.args.seconds=2;
  w.blocks=[wait,show];const r=createRuntime(p);const {driver,pending,elapse}=wallClock(r);
  driver.run();elapse(1000);driver.setSpeed('fast');elapse(249);assert.equal(r.property(p.objects[0].id,'text'),'');
  elapse(1);assert.equal(r.property(p.objects[0].id,'text'),'Hello');
  driver.stop();driver.setSpeed('slow');w.blocks.push(createBlock('display',p,'later'));
  driver.run();assert.equal(r.location.blockId,'wait');assert.equal(pending.size,1);driver.dispose();assert.equal(pending.size,0);
});

test('speech uses an explicitly local voice, announces missing capabilities and clears resources',()=>{
  const messages=[],spoken=[];
  const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
    speechSynthesis:{getVoices:()=>[{name:'Cloud',lang:'en-US',localService:false}],speak:u=>spoken.push(u),cancel(){this.canceled=true;}}};
  const audio=new StudioAudio(msg=>messages.push(msg),host);
  audio.prepare();audio.play('speak','Read');audio.play('sound','bell');
  assert.deepEqual(spoken,[]);assert.match(messages[0],/offline speech.*Read/);assert.match(messages[1],/unavailable.*bell/);
  host.speechSynthesis.getVoices=()=>[{name:'Cloud',lang:'en-US',localService:false},{name:'Local',lang:'en-US',localService:true}];
  audio.play('speak','Read');assert.equal(spoken[0].voice.name,'Local');audio.dispose();
  assert.equal(host.speechSynthesis.canceled,true);assert.equal(audio.utterances.size,0);
});
