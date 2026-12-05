import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { blocks } from '../automation-lab/core/registry.mjs';
import { parseProject } from '../automation-lab/core/model.mjs';

const button = (root,name) => root.getByRole('button',{name,exact:true});
const tab = (page,name) => page.getByRole('tab',{name,exact:true}).click();
const board = page => page.locator('[data-playground-board]');
const modal = page => page.locator('dialog[open]').last();
const kind = (page,type) => page.locator('[data-block-type="'+type+'"]');

async function addBlock(page,type,configure,owner,branch='body') {
  const insertion = owner
    ? page.locator('[data-add-to="'+owner+'"][data-branch="'+branch+'"]')
    : button(page,'Add block');
  await insertion.click();
  const library = modal(page);
  await library.getByRole('searchbox',{name:'Search blocks'}).fill(blocks[type].label);
  await library.locator('[data-library-block="'+type+'"]').first().click();
  const form = modal(page);
  if(configure)await configure(form);
  await button(form,'Save block').click();
  await form.waitFor({state:'hidden'});
}

async function changeDisplay(page,index,value) {
  await kind(page,'display').nth(index).locator('[data-edit-block]').first().click();
  const form=modal(page);
  await form.getByLabel('Value',{exact:true}).fill(value);
  await button(form,'Save block').click();
}

export async function projectJourney(page,capture) {
  await button(page,'Free Build').tap();
  await button(page,'Add Display').tap();
  await changeDisplay(page,0,'First message');
  await button(page,'Run').tap();
  await board(page).getByText('First message',{exact:true}).waitFor();
  await button(page,'Stop').tap();
  await tab(page,'Workflow');
  await button(page,'Add Display').tap();
  await changeDisplay(page,1,'Second message');
  await kind(page,'display').nth(1).locator('[data-block-actions]').first().click();
  await button(modal(page),'Move up').click();
  await kind(page,'display').first().getByText(/Second message/).first().waitFor();
  await button(page,'Undo').click();
  await kind(page,'display').first().getByText(/First message/).first().waitFor();
  await button(page,'Redo').click();
  await kind(page,'display').first().getByText(/Second message/).first().waitFor();
  await kind(page,'display').first().locator('[data-edit-block]').first().click();
  const edit=modal(page);
  const input=edit.getByLabel('Value',{exact:true});
  await input.fill('Rotated message');
  await page.setViewportSize({width:844,height:390});
  assert.equal(await input.inputValue(),'Rotated message','rotating mid-edit retains the draft');
  await button(edit,'Save block').click();
  await button(page,'Save').click();
  await button(page,'Saved projects').click();
  await button(page,'Open My project').click();
  await kind(page,'display').first().getByText(/Rotated message/).first().waitFor();
  assert.equal(await kind(page,'display').count(),2);
  await page.reload();
  const resume=page.locator('.arcade-save-primary');
  await resume.waitFor();
  await resume.click();
  await kind(page,'display').first().getByText(/Rotated message/).first().waitFor();
  await kind(page,'display').first().locator('[data-edit-block]').first().click();
  await modal(page).getByLabel('Value',{exact:true}).fill('Recovered draft');
  const carryOn=new URL(page.url());
  carryOn.searchParams.set('resume','1');
  await page.goto(carryOn.href);
  await button(page,'Resume edit').click();
  assert.equal(await modal(page).getByLabel('Value',{exact:true}).inputValue(),'Recovered draft','navigation recovers the unfinished parameters');
  await button(modal(page),'Save block').click();
  await button(page,'Run').click();
  await tab(page,'Debugger');
  await page.locator('[data-debug-history]').getByText('Displayed Recovered draft',{exact:true}).waitFor();
  await button(page,'Stop').click();
  await tab(page,'Workflow');
  await button(page,'Save').click();
  await capture(page,'reopened-project');
  await button(page,'Saved projects').click();
  await exportAndImport(page);
}

async function exportAndImport(page) {
  const entry=page.getByRole('button',{name:'Open My project',exact:true});
  await entry.waitFor();
  const tools=page.getByRole('button',{name:/manage My project|options for My project/i});
  if(await tools.count())await tools.click();
  await page.getByRole('button',{name:/^Export(?: project| My project)?$/i}).first().click();
  const form=modal(page);
  const source=JSON.parse(await form.getByLabel('Project JSON').inputValue());
  const [download]=await Promise.all([page.waitForEvent('download'),button(form,'Download JSON file').click()]);
  const bytes=await readFile(await download.path());
  const saved=parseProject(bytes.toString('utf8'));
  assert.deepEqual(saved,source,'download contains the configured project');
  assert.deepEqual(saved.workflows[0].blocks.map(b=>b.args.value),['Recovered draft','First message']);
  await form.getByRole('button',{name:/close export project/i}).click();
  await button(page,'Import project').click();
  const importForm=modal(page);
  await importForm.getByLabel('Paste project JSON').fill('{"format":"bad"}');
  await button(importForm,'Import copy').click();
  await importForm.getByRole('status').filter({hasText:/missing|unsupported/i}).waitFor();
  // Exercise a real file input and re-open the independent copy.
  await importForm.getByLabel('Choose a JSON file').setInputFiles({name:'My project.automation-lab.json',mimeType:'application/json',buffer:bytes});
  await kind(page,'display').first().getByText(/Recovered draft/).first().waitFor();
  await changeDisplay(page,0,'Only in copy');
  await button(page,'Rename project').click();
  await modal(page).getByLabel('Project name').fill('Imported copy');
  await button(modal(page),'Apply name').click();
  await button(page,'Save').click();
  await button(page,'Saved projects').click();
  await button(page,'Open Imported copy').waitFor();
  await button(page,'Open My project').click();
  await kind(page,'display').first().getByText(/Recovered draft/).first().waitFor();
}

export async function buildPrograms(page,capture) {
  await button(page,'Free Build').click();
  await tab(page,'Variables');
  await button(page,'Add variable').click();
  const variable=modal(page);
  await variable.getByLabel('Variable name').fill('Count');
  await variable.getByLabel('Variable type').selectOption('number');
  await button(variable,'Create variable').click();

  await tab(page,'Playground');
  await button(page,'Add object').click();
  const object=modal(page);
  await object.getByLabel('Object type').selectOption('light');
  await object.getByLabel('Object name').fill('Signal');
  await object.getByLabel('Column (0–3)').fill('2');
  await object.getByLabel('Row (0–11)').fill('1');
  await button(object,'Add object').click();
  const light=board(page).locator('[data-object-name="Signal"]');
  await light.waitFor();
  assert.equal(await light.locator('..').getAttribute('data-column'),'2');
  assert.equal(await light.locator('..').getAttribute('data-row'),'1');

  await tab(page,'Workflow');
  await addBlock(page,'repeat',form=>form.getByLabel('Times',{exact:true}).fill('2'));
  const outer=await kind(page,'repeat').first().getAttribute('data-block-id');
  await addBlock(page,'repeat',form=>form.getByLabel('Times',{exact:true}).fill('5'),outer);
  const inner=await kind(page,'repeat').nth(1).getAttribute('data-block-id');
  await addBlock(page,'change',async form=>{
    await form.getByLabel('Variable',{exact:true}).selectOption({label:'Count'});
    await form.getByLabel('Amount',{exact:true}).fill('1');
  },inner);
  await addBlock(page,'display',async form=>{
    await form.getByLabel('Value source',{exact:true}).selectOption('variable');
    await form.getByLabel('Value variable',{exact:true}).selectOption({label:'Count'});
  },inner);
  await addBlock(page,'if',async form=>{
    await form.getByLabel('Condition source',{exact:true}).selectOption('op/ge');
    await form.getByLabel('First value source',{exact:true}).selectOption('variable');
    await form.getByLabel('First value variable',{exact:true}).selectOption({label:'Count'});
    await form.getByLabel('Second value',{exact:true}).fill('10');
  });
  const condition=await kind(page,'if').getAttribute('data-block-id');
  await addBlock(page,'repeat',form=>form.getByLabel('Times',{exact:true}).fill('2'),condition);
  const blink=await kind(page,'repeat').last().getAttribute('data-block-id');
  for(const state of ['true','false']){
    await addBlock(page,'light',form=>form.getByLabel('Value',{exact:true}).selectOption(state),blink);
    await addBlock(page,'wait',form=>form.getByLabel('Seconds',{exact:true}).fill('0.25'),blink);
  }
  await capture(page,'nested-conditional-workflow');
  await button(page,'Run').click();
  await board(page).locator('[data-object-type="text"] [data-object-value]').filter({hasText:/^10$/}).waitFor();
  await tab(page,'Debugger');
  const history=page.locator('[data-debug-history]');
  await history.getByText(/Signal on = false/).first().waitFor();
  await page.waitForFunction(()=>{
    const text=document.querySelector('[data-debug-history]')?.innerText||'';
    return (text.match(/Signal on = false/g)||[]).length===2;
  });
  const historyText=await history.innerText();
  for(let value=1;value<=10;value++)assert.match(historyText,new RegExp('Displayed '+value+'(?:\\s|$)'));
  assert.match(historyText,/If was true/);
  await capture(page,'execution-history');
  await button(page,'Pause').click();
  await button(page,'Clear history').click();
  assert(!/Displayed 10/.test(await history.innerText()));
  await button(page,'Stop').click();
  await button(page,'Reset').click();
  await tab(page,'Playground');
  assert.match(await light.innerText(),/Off/);
}

export async function debugAndExamples(page,capture) {
  await button(page,'Fix It').click();
  await button(page,'The starting count').click();
  await button(page,'Check project').click();
  const result=page.locator('[data-check-result]');
  await result.filter({hasText:/expected|starting display|should/i}).waitFor();
  await button(page,'Step').click();
  await tab(page,'Debugger');
  await page.locator('[data-debug-history]').getByText(/Count is now 5/).first().waitFor();
  await button(page,'Stop').click();await tab(page,'Workflow');
  await kind(page,'set').first().locator('[data-edit-block]').first().click();
  const edit=modal(page);
  await edit.getByLabel('Value',{exact:true}).fill('0');
  await button(edit,'Save block').click();
  await button(page,'Check project').click();
  await page.locator('[data-check-result][data-pass="true"]').waitFor();
  await capture(page,'repaired-counter');
  await button(page,'Restart exercise').click();
  await button(page,'Check project').click();
  await page.locator('[data-check-result][data-pass="false"]').waitFor();
  await button(page,'Undo').click();
  await button(page,'Check project').click();
  await page.locator('[data-check-result][data-pass="true"]').waitFor();
  await button(page,'Restart exercise').click();
  await button(page,'Saved projects').click();
  await button(page,'Fix It').click();
  await button(page,'The starting count').getByText('✓ Completed',{exact:true}).waitFor();
  await button(page,'← Back to Lab').click();
  await button(page,'Examples').click();
  await button(page,'Stopwatch').click();
  await button(page,'Run').click();await tab(page,'Playground');
  const watch=board(page).locator('[data-object-type="timer"] [data-object-value]');
  const press=name=>board(page).getByRole('button',{name,exact:true}).click();
  await press('Start');
  await page.waitForFunction(()=>parseFloat(document.querySelector('[data-object-type="timer"] [data-object-value]').textContent)>=0.2);
  await press('Stop');
  const held=await watch.textContent();
  // An intentionally held stopwatch must stay fixed across real browser time.
  await page.waitForTimeout(350);
  assert.equal(await watch.textContent(),held);
  await press('Start');
  await page.waitForFunction(prior => parseFloat(document.querySelector('[data-object-type="timer"] [data-object-value]').textContent)>prior,parseFloat(held));
  await press('Reset');
  assert.equal(parseFloat(await watch.textContent()),0);
  await capture(page,'stopwatch');
  await button(page,'Saved projects').click();
  await button(page,'Learn').click();
  await page.getByRole('button',{name:/logic gates|gate laboratory/i}).click();
  const gate=page.getByLabel('Gate type');
  for(const name of ['AND','OR','NOT','XOR','NAND','NOR']){
    await gate.selectOption(name);
    assert.equal(await page.locator('table tbody tr').count(),name==='NOT'?2:4);
    assert((await page.locator('svg[role="img"]').getAttribute('aria-label')).startsWith(name+' gate.'));
  }
  await gate.selectOption('XOR');
  await page.locator('[data-gate-key="input-A"]').click();
  assert.match(await page.locator('article strong').innerText(),/On/);
  await button(page,'Add a gate').click();
  assert.equal(await page.getByLabel('Gate type').count(),2);
  assert.match(await page.locator('article strong').nth(1).innerText(),/Off/);
}

export async function runawayLoop(page) {
  await button(page,'Fix It').click();
  await button(page,'A loop with no pause').click();
  const status=page.locator('[data-runtime-status]');
  for(let cycle=0;cycle<4;cycle++){
    await button(page,'Run').click();
    await board(page).getByText('Tick',{exact:true}).waitFor();
    await button(page,'Stop').tap();
    await status.filter({hasText:/^Stopped$/}).waitFor();
  }

  // Leave the accidental loop running long enough for the production instruction budget.
  await button(page,'Run').click();
  await status.filter({hasText:/^Error$/}).waitFor({timeout:20000});
  await page.getByRole('alert').filter({hasText:/keeps running without waiting/}).waitFor();
  await button(page,'Show block').click();
  const highlighted=page.locator('[data-block-id][aria-current="step"]');
  await highlighted.waitFor();
  assert(await highlighted.evaluate(node=>node.contains(document.activeElement)),'runtime error focuses the instruction that exhausted the budget');
  await button(page,'Reset').click();
  await status.filter({hasText:/^Ready$/}).waitFor();
  await button(page,'Saved projects').click();
  await button(page,'Free Build').waitFor();
}

export async function unavailableAudio(page,context) {
  await context.addInitScript(()=>{
    Object.defineProperty(window,'speechSynthesis',{value:undefined,configurable:true});
    Object.defineProperty(window,'AudioContext',{value:undefined,configurable:true});
    Object.defineProperty(window,'webkitAudioContext',{value:undefined,configurable:true});
  });
  await page.reload();
  await button(page,'Free Build').click();
  await addBlock(page,'speak',form=>form.getByLabel('Value',{exact:true}).fill('Finished speaking'));
  await addBlock(page,'sound');
  await button(page,'Add Display').click();
  await button(page,'Run').click();
  await board(page).getByText('Hello',{exact:true}).waitFor();
  const captions=page.locator('[data-audio-caption]');
  await captions.filter({hasText:'No offline speech available · Finished speaking'}).waitFor();
  assert.match(await captions.innerText(),/Sound unavailable on this device.*low/);
  await tab(page,'Debugger');
  const history=page.locator('[data-debug-history]');
  await history.getByText(/Speak.*Finished speaking/).first().waitFor();
  assert.match(await history.innerText(),/Played low/);
}

/** Work entirely through the focusable editor controls, including grouped copy and in-context creation. */
export async function keyboardTree(page,capture) {
  await button(page,'Free Build').focus();
  await page.keyboard.press('Enter');
  await addBlock(page,'repeat',form=>form.getByLabel('Times',{exact:true}).fill('2'));
  await button(page,'Add Display').click();
  await changeDisplay(page,0,'Nested result');
  const outer=await kind(page,'repeat').getAttribute('data-block-id');
  const actions=id=>page.locator('[data-block-actions="'+id+'"]').click();
  const displayId=await kind(page,'display').getAttribute('data-block-id');
  await actions(displayId);
  await button(modal(page),'Move inside previous block').click();
  const original=page.locator('[data-block-id="'+outer+'"]');
  assert.equal(await original.locator('[data-block-type="display"]').count(),1);
  const fold=page.locator('[data-fold-block="'+outer+'"]');
  await fold.focus();
  await page.keyboard.press('Enter');
  assert.equal(await fold.getAttribute('aria-expanded'),'false');
  assert.equal(await kind(page,'display').count(),0);
  await page.keyboard.press('Enter');
  assert.equal(await fold.getAttribute('aria-expanded'),'true');
  await actions(outer);
  await button(modal(page),'Copy block').click();
  await page.locator('[data-add-root]').click();
  await button(modal(page),'Paste block').click();
  assert.equal(await kind(page,'repeat').count(),2);
  assert.equal(await kind(page,'display').count(),2);
  const ids=await page.locator('[data-block-id]').evaluateAll(nodes=>nodes.map(node=>node.dataset.blockId));
  assert.equal(new Set(ids).size,ids.length,'pasting a group assigns new IDs to its descendants');
  await page.keyboard.press('Control+z');
  assert.equal(await kind(page,'repeat').count(),1);
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await kind(page,'repeat').count(),2);
  await actions(displayId);
  await button(modal(page),'Move out of group').click();
  assert.equal(await original.locator('[data-block-type="display"]').count(),0);

  await button(page,'New workflow').click();
  const form=modal(page);
  await form.getByLabel('Workflow name').fill('Press and display');
  await form.getByLabel('Trigger',{exact:true}).selectOption('button');
  await button(form,'New object').click();
  const create=modal(page);
  await create.getByLabel('Object name').fill('Trigger key');
  await button(create,'Create object').click();
  assert.equal(await form.getByLabel('Trigger object').locator('option:checked').innerText(),'Trigger key');
  await button(form,'Save workflow').click();
  await button(page,'Add Display').click();
  await changeDisplay(page,0,'Button event');
  await button(page,'Workflow options').click();
  await button(modal(page),'Duplicate workflow').click();
  assert.equal(await page.getByLabel('Workflow',{exact:true}).locator('option').count(),3);
  await button(page,'Edit trigger').click();
  await modal(page).getByLabel('Workflow name').fill('Tap and display');
  await modal(page).getByLabel('Trigger',{exact:true}).selectOption('tap');
  await button(modal(page),'Save workflow').click();
  await changeDisplay(page,0,'Playground event');
  await button(page,'Run').click();await tab(page,'Playground');
  await board(page).locator('[data-object-name="Trigger key"] [data-object-control]').click();
  await board(page).locator('[data-object-value]').filter({hasText:/^Button event$/}).waitFor();
  await button(page,'Tap playground').click();
  await board(page).locator('[data-object-value]').filter({hasText:/^Playground event$/}).waitFor();
  await button(page,'Stop').click();await tab(page,'Workflow');
  await addBlock(page,'if',async edit=>{
    await edit.getByLabel('Condition source',{exact:true}).selectOption('op/OR');
    await edit.getByLabel('First input source',{exact:true}).selectOption('op/NOT');
    await edit.getByLabel('Input',{exact:true}).selectOption('false');
    await button(edit,'Add Otherwise if').click();
    await edit.getByLabel('Otherwise if 1 source',{exact:true}).selectOption('op/ge');
    const fields=edit.locator('.ed-branch-list');
    await fields.getByLabel('First value',{exact:true}).fill('3');
    await fields.getByLabel('Second value',{exact:true}).fill('4');
    const geometry=await edit.evaluate(node=>({width:node.clientWidth,scroll:node.scrollWidth}));
    assert(geometry.scroll<=geometry.width+1,'nested expression dialog fits at 320px');
    await capture(page,'nested-expression-phone');
  });
  await button(page,'Add block').click();
  await modal(page).getByLabel('Block category').selectOption('recent');
  assert(await modal(page).locator('[data-library-block="if"]').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(),0);
}
