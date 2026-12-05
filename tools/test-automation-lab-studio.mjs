import assert from 'node:assert/strict';
import { createBlock } from '../automation-lab/core/registry.mjs';
import { newProject,makeObject,makeVariable,makeWorkflow,exportProject } from '../automation-lab/core/model.mjs';

function waitingProject(){
  const p=newProject('Input and timer','qa-project');
  p.objects=[makeObject('Output','text',0,'out'),makeObject('Clock','timer',1,'watch'),
    makeObject('Count press','button',2,'press'),makeObject('Count','counter',3,'total')];
  p.objects[2].props.text='Count press';
  p.variables=[makeVariable('Reply','text','','reply'),makeVariable('Count','number',0,'count')];
  const start=p.workflows[0],event=makeWorkflow('Count presses',{type:'button',source:'press'},'button-flow');
  p.workflows.push(event);
  function block(id,type,args){const b=createBlock(type,p,id);Object.assign(b.args,args);return b;}
  start.blocks=[block('start-watch','timer',{target:'watch',action:'start'}),
    block('ask','ask',{variable:'reply',kind:'text',question:'What name should the display show?'}),
    block('display-reply','display',{target:'out',value:{var:'reply'}})];
  event.blocks=[block('increase','change',{variable:'count',amount:1}),block('show-count','display',{target:'total',value:{var:'count'}})];
  return p;
}
export async function studioLifecycle(page){
  const action=(name,within=page)=>within.getByRole('button',{name,exact:true});
  await action('Import project').click();
  const modal=page.getByRole('dialog');
  await modal.getByLabel('Paste project JSON').fill(exportProject(waitingProject()));
  await action('Import copy',modal).click();
  await action('Run').click();
  const answer=page.getByLabel('Your answer',{exact:true});
  const clock=page.locator('[data-object-id="watch"] [data-object-value]');
  await answer.fill('Rowan');await answer.focus();
  await page.waitForFunction(()=>Number.parseFloat(document.querySelector('[data-object-id="watch"] [data-object-value]')?.textContent)>=.2);
  assert.equal(await answer.inputValue(),'Rowan');
  assert(await answer.evaluate(n=>document.activeElement===n),'An unrelated timer preserves text input focus');
  await page.setViewportSize({width:832,height:384});
  assert.equal(await answer.inputValue(),'Rowan','Rotation retains an answer draft');
  await action('Count press',page.locator('[data-playground-board]')).click();
  await page.locator('[data-object-id="total"] [data-object-value]').filter({hasText:/^1$/}).waitFor();
  assert.equal(await answer.inputValue(),'Rowan','An independent button handler leaves the input open');
  // Exercise the real Arcade lifecycle event. Headless Chromium has no physical Android activity lifecycle.
  await page.evaluate(()=>window.dispatchEvent(new Event('arcadepause')));
  await page.locator('[data-runtime-status]').filter({hasText:/^Paused$/}).waitFor();
  const held=await clock.textContent();
  await page.waitForTimeout(250);
  assert.equal(await clock.textContent(),held,'Background pause freezes elapsed time');
  await action('Resume').click();
  await action('Answer').click();
  await page.locator('[data-object-id="out"] [data-object-value]').filter({hasText:/^Rowan$/}).waitFor();
  assert.equal(await answer.count(),0);
  await action('Stop').click();await action('Run').click();await answer.waitFor();
  await answer.fill('Discard this pending reply');
  await action('Stop').click();
  assert.equal(await answer.count(),0,'Stop cancels the requesting workflow');
  await action('Run').click();await answer.waitFor();assert.equal(await answer.inputValue(),'');
  await action('Saved projects').click();await action('Open Input and timer').click();
  await page.getByRole('tab',{name:'Playground',exact:true}).click();
  assert.equal(Number.parseFloat(await clock.textContent()),0,'Leaving and reopening restores the initial timer state');
  await page.locator('[data-runtime-status]').filter({hasText:/^Ready$/}).waitFor();
}

export async function studioObjects(page,capture) {
  const action=(name,within=page)=>within.getByRole('button',{name,exact:true});
  const p=newProject('Object shelf','qa-objects');
  const types=['button','switch','light','text','number','counter','timer','slider','progress','character','shape','image'];
  p.objects=types.map((type,i)=>makeObject(type[0].toUpperCase()+type.slice(1),type,i,'obj-'+type));
  p.objects[0].props.text='Move';
  p.objects.find(o=>o.type==='text').props.text='Ready';
  p.objects.find(o=>o.type==='progress').props.value=65;
  const move=makeWorkflow('Move character',{type:'button',source:'obj-button'},'move-character');
  const b=createBlock('move',p,'move');Object.assign(b.args,{target:'obj-character',x:1,y:1});move.blocks=[b];p.workflows.push(move);
  const flip=makeWorkflow('Switch lamp',{type:'switch',source:'obj-switch'},'switch-lamp');
  const lamp=createBlock('light',p,'light-switch');Object.assign(lamp.args,{target:'obj-light',value:{object:'obj-switch',property:'on'}});flip.blocks=[lamp];p.workflows.push(flip);
  await action('Import project').click();
  const modal=()=>page.getByRole('dialog').last();
  await modal().getByLabel('Paste project JSON').fill(exportProject(p));
  await action('Import copy',modal()).click();
  await page.getByRole('tab',{name:'Playground',exact:true}).click();
  const board=page.locator('[data-playground-board]');
  const tile=type=>board.locator('[data-object-type="'+type+'"]').first();
  assert.equal(await board.locator('[data-object-id]').count(),12);
  for(const type of ['character','image'])assert(await tile(type).locator('img').evaluate(img=>img.complete&&img.naturalWidth>0));
  await tile('light').getByRole('button').click();
  await action('Remove',modal()).click();
  await modal().getByRole('alert').filter({hasText:/Switch lamp/}).waitFor();
  await modal().getByRole('button',{name:/Close Edit/}).click();
  await tile('character').getByRole('button').click();
  await action('Duplicate',modal()).click();
  assert.equal(await board.locator('[data-object-type="character"]').count(),2);
  const duplicate=board.locator('[data-object-name="Character copy"]');
  await duplicate.getByRole('button').click();
  await modal().getByLabel('Color',{exact:true}).selectOption('purple');
  await modal().getByLabel('Rotation (degrees)').fill('45');
  await modal().getByLabel('Picture').selectOption('rocket');
  await action('Apply changes',modal()).click();
  assert.match(await duplicate.locator('img').getAttribute('src'),/rocket\.png$/);
  await duplicate.getByRole('button').click();await action('Remove',modal()).click();
  assert.equal(await board.locator('[data-object-type="character"]').count(),1);
  await action('Undo').click();await duplicate.waitFor();
  await action('Run').click();
  await tile('switch').getByRole('button').click();await tile('light').locator('[data-object-value]').filter({hasText:/^On/}).waitFor();
  const original=board.locator('[data-object-id="obj-character"]');
  const col=()=>original.locator('..').getAttribute('data-column');
  const row=()=>original.locator('..').getAttribute('data-row');
  assert.equal(await col(),'1');assert.equal(await row(),'2');
  await tile('button').getByRole('button').click();assert.equal(await col(),'2');assert.equal(await row(),'3');
  const slider=tile('slider').getByRole('slider');
  await slider.focus();await page.keyboard.press('End');
  assert.equal(await slider.inputValue(),'10');
  if(capture)await capture(page,'playground-objects');
  await action('Stop').click();await action('Reset').click();
  assert.equal(await col(),'1');assert.equal(await row(),'2');
  assert.match(await tile('light').innerText(),/Off/);
  assert.equal(await slider.inputValue(),'0');
}
