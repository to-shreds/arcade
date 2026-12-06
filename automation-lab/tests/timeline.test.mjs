import assert from 'node:assert/strict';
import test from 'node:test';
import {newProject,makeWorkflow,makeVariable} from '../core/model.mjs';
import {createBlock} from '../core/registry.mjs';
import {TimelineLog,previewTimeline} from '../core/timeline.mjs';
import {createRuntime} from '../core/runtime.mjs';
function fixture(){
 const p=newProject('Parallel');const a=p.workflows[0];a.name='A';const b=makeWorkflow('B',{type:'start'},'b-workflow');p.workflows.push(b);const target=p.objects[0].id;
 const put=(flow,type,id,args)=>{const block=createBlock(type,p,id);Object.assign(block.args,args);flow.blocks.push(block);return block;};
 const show=(w,id,value)=>put(w,'display',id,{value,target});
 return {p,a,b,put,show,target};
}
const outputs=r=>r.entries.flatMap(e=>e.effects.filter(x=>x.startsWith('Displayed ')).map(v=>[e.time,v]));
test('preview shares the real scheduler, preserves exact interleaving and definition',()=>{
 const {p,a,b,put,show}=fixture();put(a,'wait','a-wait',{seconds:3});show(a,'a-out','A');put(b,'wait','b-wait',{seconds:2});show(b,'b-out','B');put(b,'wait','b-wait2',{seconds:2});show(b,'b-out2','C');
 const before=JSON.stringify(p),r=previewTimeline(p,{now:0});assert.equal(JSON.stringify(p),before);assert.deepEqual(outputs(r),[[2000,'Displayed B'],[3000,'Displayed A'],[4000,'Displayed C']]);assert.deepEqual(r.entries.filter(e=>e.wait!==undefined).map(e=>[e.time,e.wait]),[[0,3000],[0,2000],[2000,2000]]);assert(r.entries.every((e,i)=>e.order===i+1));
});
test('call suspends the caller, other task still runs, and call origin has actual target',()=>{
 const {p,a,b,put,show}=fixture();const helper=makeWorkflow('Helper',{type:'manual'},'helper');p.workflows.push(helper);put(a,'call','invoke',{workflow:helper.id});show(a,'after','caller');put(helper,'wait','helper-wait',{seconds:3});show(helper,'helper-out','helper');put(b,'wait','b-wait',{seconds:1});show(b,'b-out','other');
 const r=previewTimeline(p);assert.deepEqual(outputs(r),[[1000,'Displayed other'],[3000,'Displayed helper'],[3000,'Displayed caller']]);assert.equal(r.entries.find(e=>e.blockId==='invoke').call,helper.id);
});
test('broadcast and variable triggers retain actual causal origin, including queued starts',()=>{
 const {p,a,b,put,show}=fixture();const v=makeVariable('Count','number',0,'count');p.variables.push(v);const c=makeWorkflow('Listener',{type:'custom',name:'Done'},'listener');const d=makeWorkflow('Changed',{type:'variable',source:v.id},'changed');p.workflows.push(c,d);put(a,'send','a-send',{name:'Done',value:true});put(a,'change','increment',{variable:v.id,amount:1});put(a,'send','a-send2',{name:'Done',value:true});put(c,'wait','c-wait',{seconds:1});show(c,'c-out','event');show(d,'d-out','changed');
 const r=previewTimeline(p);const starts=r.entries.filter(e=>e.workflowId===c.id&&e.kind==='start');assert.equal(starts.length,2);assert.equal(starts[0].origin.blockId,'a-send');assert.equal(starts[1].origin.blockId,'a-send2');assert.equal(starts[1].time,1000);assert.equal(starts[1].origin.time,0);assert.equal(r.entries.find(e=>e.workflowId===d.id&&e.kind==='start').origin.blockId,'increment');
});
test('unanswered input never guesses, but independent waits finish; preview limit is bounded',()=>{
 const {p,a,b,put,show}=fixture();const v=makeVariable('Reply','text','','reply');p.variables.push(v);put(a,'ask','question',{variable:v.id,kind:'text',question:'Name?'});show(a,'after','not yet');put(b,'wait','b-wait',{seconds:2});show(b,'b-out','other');const r=previewTimeline(p);assert.equal(r.pendingInput,1);assert.deepEqual(outputs(r),[[2000,'Displayed other']]);put(b,'wait','long',{seconds:120});const limited=previewTimeline(p);assert.equal(limited.clock,30000);assert.equal(limited.limited,true);
});
test('timeline history is bounded and instrumentation does not change state or trace',()=>{
 const {p,a,b,put,show}=fixture();for(let i=0;i<20;i++)show(a,'a'+i,'value '+i);put(b,'wait','b-wait',{seconds:1});show(b,'b-out','other');const log=new TimelineLog(5);const actual=createRuntime(p,{timeline:e=>log.record(e)});const control=createRuntime(p);actual.run().advance(1000);control.run().advance(1000);assert.deepEqual(actual.state,control.state);assert.deepEqual(actual.trace.entries,control.trace.entries);assert.equal(log.entries.length,5);assert(log.snapshot(actual).omitted>0);assert.equal(log.entries.at(-1).time,1000);
});
