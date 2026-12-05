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
  await action('Back to Lab').click();await action('Open Input and timer').click();
  await page.getByRole('tab',{name:'Playground',exact:true}).click();
  assert.equal(Number.parseFloat(await clock.textContent()),0,'Leaving and reopening restores the initial timer state');
  await page.locator('[data-runtime-status]').filter({hasText:/^Ready$/}).waitFor();
}
