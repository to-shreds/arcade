import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject,makeWorkflow,makeVariable,validateProject,reidentify } from '../core/model.mjs';
import { createBlock } from '../core/registry.mjs';
import { findGroup,findBlock,insertBlock,moveBlock,referencesTo,rootGroup } from '../ui/editor-tree.mjs';
import { applyDraft, checkDraft, draftRecord } from '../ui/block-draft.mjs';

function project(){
  const p=newProject('Edit tests','p');p.variables=[makeVariable('Count','number',0,'count')];
  p.workflows=[makeWorkflow('Main',{type:'start'},'main'),makeWorkflow('Signal',{type:'variable',source:'count'},'signal')];
  return p;
}
test('move entire groups across workflows and protect their children',()=>{
  const p=project(),top=rootGroup('main');
  const loop=createBlock('repeat',p,'loop'),branch=createBlock('if',p,'choice'),out=createBlock('display',p,'out');
  branch.otherwise.push(out);loop.body.push(branch);insertBlock(p,top,null,loop);
  assert.throws(()=>moveBlock(p,'loop',{workflowId:'main',ownerId:'choice',slot:'otherwise'},null),/inside itself/);
  assert.equal(findBlock(p,'out').loopDepth,1);
  moveBlock(p,'loop',rootGroup('signal'),null);
  assert.equal(findBlock(p,'out').group.workflowId,'signal');
  const second=reidentify(loop);insertBlock(p,rootGroup('signal'),'loop',second);validateProject(p);
  assert.deepEqual(findGroup(p,rootGroup('signal')).list.map(b=>b.id),[second.id,'loop']);
  assert.notEqual(second.body[0].otherwise[0].id,'out');
});
test('dependency checks recognize fields, nested expressions, branches and triggers and skip identical literal text',()=>{
  const p=project(),top=rootGroup('main');
  const b=createBlock('if',p,'choice'),literal=createBlock('display',p,'literal'),assignment=createBlock('set',p,'assign');
  b.elseIf.push({when:{op:'gt',args:[{var:'count'},0]},body:[assignment]});literal.args.value='count';
  insertBlock(p,top,null,literal);insertBlock(p,top,null,b);
  const uses=referencesTo(p,'variable','count');assert.equal(uses.length,3);
  assert(uses.some(v=>v==='Signal · Trigger'));assert(uses.every(v=>!v.includes('Display')));
  assert.equal(referencesTo(p,'object',p.objects[0].id).length,1);
  validateProject(p);
});
test('moving a block within a group uses stable destination identities',()=>{
  const p=project(),g=rootGroup('main');
  for(const id of ['a','b','c','d'])insertBlock(p,g,null,createBlock('display',p,id));
  moveBlock(p,'a',g,'c');moveBlock(p,'d',g,'b');moveBlock(p,'c',g,'c');
  assert.deepEqual(p.workflows[0].blocks.map(b=>b.id),['d','b','a','c']);validateProject(p);
});

test('restoring a block form preserves other edits and refuses a stale block',()=>{
  const p=project(),g=rootGroup('main'),b=createBlock('display',p,'display');
  insertBlock(p,g,null,b);
  const staged=structuredClone(p),changed=findBlock(staged,b.id).block;
  staged.variables.push(makeVariable('Draft value','text','hello','draftVar'));
  changed.args.value={var:'draftVar'};
  const record=draftRecord(p,staged,changed,g,null,b.id);
  const current=structuredClone(p);
  current.name='Renamed while the form was open';
  checkDraft(current,record);applyDraft(current,record);validateProject(current);
  assert.equal(current.name,'Renamed while the form was open');assert.equal(current.variables.at(-1).id,'draftVar');
  const stale=structuredClone(p);stale.workflows[0].blocks[0].args.value='Different edit';
  assert.throws(()=>checkDraft(stale,record),/changed/);assert.equal(stale.variables.length,1);
});
