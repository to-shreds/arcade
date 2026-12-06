import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,makeObject,makeVariable,makeWorkflow,validateProject,exportProject,parseProject} from '../core/model.mjs';
import {createRuntime} from '../core/runtime.mjs';
import {createBlock} from '../core/registry.mjs';
import {eventChallenges} from '../content/second-events.mjs';
import {verify} from '../content/kit.mjs';
import {referencesTo} from '../ui/editor-tree.mjs';
function setup(){
  const p=newProject('Buttons');p.objects=[makeObject('Left','button',0,'left'),makeObject('Right','button',1,'right'),makeObject('Rover','character',5,'rover'),makeObject('Display','text',8,'out')];
  p.variables=[makeVariable('Direction','text','Initial','dir'),makeVariable('Count','number',7,'count')];
  p.objects[0].onPress={type:'set',variable:'dir',value:'Left'};
  p.objects[1].onPress={type:'clear',variable:'dir'};
  const w=p.workflows[0];w.trigger={type:'anyButton'};
  const b=createBlock('display',p,'show');b.args={target:'out',value:{special:'event'}};w.blocks=[b];
  return p;
}
test('every press fires any-button, sets first, and same-value writes do not emit change',()=>{
  const p=setup();const changed=makeWorkflow('Changed',{type:'variable',source:'dir'},'changed');
  const b=createBlock('change',p,'add');b.args={variable:'count',amount:1};changed.blocks=[b];p.workflows.push(changed);
  const r=createRuntime(p).run().advance(0);
  for(const id of ['left','left','right','right']){
    r.interact(id);r.advance(0);assert.equal(r.property('out','text'),id==='left'?'Left':'Right');
    assert.equal(r.variable('dir'),id==='left'?'Left':'');
  }
  assert.equal(r.variable('count'),9);
  assert.equal(r.trace.entries.filter(e=>e.kind==='start'&&e.trigger==='anyButton').length,4);
  r.stop();r.interact('left');assert.equal(r.variable('dir'),'');
  r.run();r.advance(0);assert.equal(r.variable('dir'),'Initial');
});
test('rover direct button shortcuts pass original behavioral challenge with a single empty workflow',()=>{
  const c=eventChallenges.find(c=>c.number===34),p=c.starter();assert.equal(p.workflows.length,1);
  for(const o of p.objects)if(o.type==='button')o.onPress={type:'move',target:'rover',direction:o.id};
  assert.equal(verify(c,p).pass,true);
  const r=createRuntime(p).run().advance(0);
  for(let i=0;i<20;i++){r.interact('left');r.advance(0);r.interact('up');r.advance(0);}
  assert.deepEqual([r.property('rover','x'),r.property('rover','y')],[0,0]);
  for(let i=0;i<20;i++){r.interact('right');r.advance(0);r.interact('down');r.advance(0);}
  assert.deepEqual([r.property('rover','x'),r.property('rover','y')],[3,11]);
});
test('named button handlers keep their original true event and direct action is visible to them',()=>{
  const p=setup(),w=p.workflows[0];w.trigger={type:'button',source:'left'};
  w.blocks[0].args.value={var:'dir'};
  const r=createRuntime(p).run().advance(0);r.interact('left');r.advance(0);
  assert.equal(r.property('out','text'),'Left');
  assert.equal(r.trace.entries.find(e=>e.kind==='start').trigger,'button');
  const b=createBlock('display',p,'event-show');b.args={target:'out',value:{special:'event'}};w.blocks.push(b);
  const r2=createRuntime(p).run().advance(0);r2.interact('left');r2.advance(0);assert.equal(r2.property('out','text'),'true');
});
test('typed clear, expressions, invalid references and portable round trip',()=>{
  const p=setup();p.objects[0].onPress={type:'set',variable:'count',value:{op:'add',args:[{var:'count'},1]}};
  p.objects[1].onPress={type:'clear',variable:'count'};
  assert.deepEqual(parseProject(exportProject(p)),p);assert(referencesTo(p,'variable','count').some(x=>x.includes('When pressed')));
  const r=createRuntime(p).run().advance(0);r.interact('left');r.advance(0);assert.equal(r.variable('count'),8);
  r.interact('right');r.advance(0);assert.equal(r.variable('count'),0);
  const bad=structuredClone(p);bad.objects[0].onPress.value={special:'event'};assert.throws(()=>validateProject(bad),/only inside a workflow/);
  bad.objects[0].onPress.value='wrong';assert.throws(()=>validateProject(bad),/needs number/);
  bad.objects[0].onPress.value=0;bad.objects[0].onPress.variable='missing';assert.throws(()=>validateProject(bad),/no longer exists/);
  bad.objects[0].onPress={type:'move',target:'rover',direction:'up'};assert(referencesTo(bad,'object','rover').some(x=>x.includes('When pressed')));
  bad.objects[0].onPress.direction='sideways';assert.throws(()=>validateProject(bad),/direction/);
});
test('button action evaluation error stops safely and identifies the button',()=>{
  const p=setup();p.objects[0].onPress={type:'set',variable:'count',value:{op:'div',args:[1,0]}};
  const r=createRuntime(p).run().advance(0);r.interact('left');
  assert.equal(r.status,'error');assert.equal(r.error.objectId,'left');assert.match(r.error.message,/divide by zero/);assert.equal(r.variable('count'),7);
});
