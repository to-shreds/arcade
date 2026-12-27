import assert from 'node:assert/strict';
import { learningJourney, chooseValueSource } from './test-automation-lab-learning.mjs';
import {buttonActionsJourney,beginnerErrorsJourney} from './test-automation-lab-buttons.mjs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';
import { enableGrownUpTools } from './automation-lab-grown-up.mjs';
import { offlineJourney } from './test-automation-lab-offline.mjs';
import { studioLifecycle, studioObjects } from './test-automation-lab-studio.mjs';
import { buildPrograms, debugAndExamples, keyboardTree, projectJourney, runawayLoop, unavailableAudio } from './test-automation-lab-editing.mjs';

const destination = fileURLToPath(new URL('../test-results/automation-lab/',import.meta.url));
const output = [];
const selected = (process.env.AUTOMATION_LAB_BROWSER_CASE || '').split(',').filter(Boolean);
const browser = await chromium.launch(browserLaunchOptions);
let fixture;
await mkdir(destination,{recursive:true});
const capture = (page,name) => page.screenshot({path:destination+name+'.png',animations:'disabled'});
const button = (root,name) => root.getByRole('button',{name,exact:true});

async function reachable(control,reason) {
  await control.scrollIntoViewIfNeeded();
  const result = await control.evaluate(node=>{
    const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    const top=document.elementFromPoint(x,y);
    return {width:r.width,height:r.height,visible:top===node||node.contains(top)};
  });
  assert(result.width>=43 && result.height>=43,reason+' target below 44 CSS pixels: '+JSON.stringify(result));
  assert(result.visible,reason+' cannot be reached at its center');
}

async function fits(page,description) {
  const layout=await page.evaluate(()=>{
    const root=document.documentElement;
    return {view:innerWidth,width:root.scrollWidth,body:document.body.scrollWidth};
  });
  assert(Math.max(layout.width,layout.body)<=layout.view+1,description+' unexpectedly scrolls horizontally: '+JSON.stringify(layout));
}

async function sweep(page,width,height,hasTouch) {
  await fits(page,'Lab home');
  const open=button(page,'Free Build');
  await reachable(open,'Free Build');
  if(hasTouch)await open.tap();
  else { await open.focus();await page.keyboard.press('Enter'); }
  const display=button(page,'Add Display');
  await reachable(display,'Add Display');
  await display.click();
  await page.locator('[data-block-type="display"]').waitFor();
  await fits(page,'Workflow');
  const edit=page.locator('[data-edit-block]').first();
  await edit.click();
  const form=page.getByRole('dialog');
  const value=form.getByLabel('Value',{exact:true});
  await value.fill('Test '+width);
  await reachable(button(form,'Save block'),'Save block in '+height+'px height');
  await fits(page,'Block editor');
  await button(form,'Save block').click();
  const run=button(page,'Run');
  await reachable(run,'Run');
  await run.click();
  const stop=button(page,'Stop');
  await reachable(stop,'Stop');
  const board=page.locator('[data-playground-board]');
  if(!await board.isVisible())await page.getByRole('tab',{name:'Playground',exact:true}).click();
  await board.locator('[data-object-value]').filter({hasText:'Test '+width}).waitFor();
  await fits(page,'Running playground');
  await capture(page,'viewport-'+width+'x'+height);
  await stop.click();
  await page.getByRole('tab',{name:'Debugger',exact:true}).click();
  await page.locator('[data-debug-history]').getByText(/Displayed Test/).first().waitFor();
  await fits(page,'Debugger');
}

async function mobileWorkbench(page) {
  const tab=name=>page.getByRole('tab',{name,exact:true});
  await button(page,'Free Build').tap();
  await tab('Variables').tap();
  await button(page,'Add variable').tap();
  const create=page.getByRole('dialog');
  await create.getByLabel('Variable name',{exact:true}).fill('Count');
  await create.getByLabel('Starting value',{exact:true}).fill('7');
  await button(create,'Create variable').tap();
  await page.getByText('%Count',{exact:true}).waitFor();
  await tab('Scripts').tap();
  const display=button(page,'Add Display');
  for(let i=0;i<18;i++)await display.tap();
  assert.equal(await page.locator('[data-block-type="display"]').count(),18);
  await page.evaluate(()=>window.scrollTo(0,0));
  // Real touch scrolling, not programmatic scrolling through an overflow:hidden root.
  const cdp=await page.context().newCDPSession(page);
  try{
    const x=190,start=page.viewportSize().height-120,end=260;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:start}]});
    for(let i=1;i<=8;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:start+(end-start)*i/8}]});
      await page.waitForTimeout(25);
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForFunction(()=>window.scrollY>80);
  }finally{await cdp.detach();}
  await reachable(button(page,'Run'),'Run after touch scroll');
  await reachable(display,'Add Display after 18 blocks');
  await reachable(button(page,'Add block'),'Add block after 18 blocks');
  const speed=page.getByLabel('Execution speed');
  await reachable(speed,'Visible speed control');
  await speed.selectOption('fast');
  const last=page.locator('[data-edit-block]').last();
  await last.click();
  const form=page.getByRole('dialog'),value=form.getByLabel('Value',{exact:true});
  await value.fill('%Missing');
  assert.equal(await value.evaluate(n=>n.validity.valid),false);
  await value.fill('Score: %Count');
  assert.equal(await value.evaluate(n=>n.validity.valid),true);
  await button(form,'Save block').tap();
  await last.click();
  assert.match(await page.getByRole('dialog').getByLabel('Value',{exact:true}).inputValue(),/Score: %\{?Count/);
  await button(page.getByRole('dialog'),'Save block').tap();
  await button(page,'Run').tap();
  await page.locator('[data-object-value]').filter({hasText:'Score: 7'}).waitFor();
  await page.getByRole('button',{name:'Show last executed block'}).filter({hasText:/Score:/}).waitFor();
  await reachable(button(page,'Stop'),'Stop during long workflow');
  await button(page,'Stop').tap();
  await tab('Scripts').tap();
  await page.setViewportSize({width:568,height:320});
  await fits(page,'long workflow landscape');
  await reachable(button(page,'Add block'),'Add block landscape');
  await reachable(page.getByLabel('Execution speed'),'Speed landscape');
  await page.setViewportSize({width:320,height:568});
  await fits(page,'long workflow narrow portrait');
  await reachable(button(page,'Add block'),'Add block narrow portrait');
  await capture(page,'mobile-workbench-long');
  // A number field accepts a variable directly, and reopens in the typed view.
  await button(page,'Add block').click();
  const picker=page.getByRole('dialog');
  await picker.getByRole('searchbox',{name:'Search blocks'}).fill('Wait');
  await picker.locator('[data-library-block="wait"]').first().click();
  let waitForm=page.getByRole('dialog');
  await waitForm.getByLabel('Seconds',{exact:true}).fill('%Count');
  await button(waitForm,'Save block').click();
  const waitBlock=page.locator('[data-block-type="wait"] [data-edit-block]');
  await waitBlock.click();
  waitForm=page.getByRole('dialog');
  assert.equal(await waitForm.getByLabel('Seconds',{exact:true}).inputValue(),'%Count');
  await chooseValueSource(page,waitForm,"Seconds","variable");
  assert.equal(await waitForm.getByLabel('Seconds variable',{exact:true}).locator('option:checked').innerText(),'Count');
  await button(waitForm,'Save block').click();
  await waitBlock.getByText(/Wait %Count seconds/).waitFor();
}

async function globalVariableJourney(page) {
  const tab=name=>page.getByRole('tab',{name,exact:true});
  await button(page,'Free Build').tap();
  await tab('Variables').tap();
  await button(page,'Add variable').tap();
  let create=page.locator('dialog[open]').last();
  await create.getByLabel('Variable name',{exact:true}).fill('Count');
  await create.getByLabel('Starting value',{exact:true}).fill('7');
  await button(create,'Create variable').tap();
  await button(page,'Add variable').tap();
  create=page.locator('dialog[open]').last();
  await create.getByLabel('Variable name',{exact:true}).fill('COUNT');
  await button(create,'Create variable').tap();
  await create.getByRole('alert').filter({hasText:/already exists/}).waitFor();
  await create.getByLabel('Variable name',{exact:true}).fill('time');
  await button(create,'Create variable').tap();
  await create.getByRole('alert').filter({hasText:/built-in/}).waitFor();
  await button(create,'Cancel').tap();
  await tab('Scripts').tap();
  await button(page,'Add Display').tap();
  await page.locator('[data-edit-block]').first().tap();
  const form=page.locator('dialog[open]').last(),value=form.getByLabel('Value',{exact:true});
  await value.fill('Score: %cOuNt, 100%, 100%%, time: ');
  await value.evaluate(n=>n.setSelectionRange(n.value.length,n.value.length));
  await button(form,'Insert variable').tap();
  const menu=page.locator('dialog[open]').last();
  await menu.getByLabel('Find a variable').fill('TIME');
  await menu.getByRole('button',{name:/^%TIME ·/}).tap();
  assert.equal(await value.inputValue(),'Score: %cOuNt, 100%, 100%%, time: %TIME');
  await value.fill((await value.inputValue())+', unix: %times');
  await button(form,'Save block').tap();
  const before=await page.evaluate(()=>Math.floor(Date.now()/1000));
  await button(page,'Run').tap();
  const output=page.locator('[data-object-value]').filter({hasText:/Score: 7, 100%, 100%%, time: \d{2}\.\d{2}, unix: \d+/});
  await output.waitFor();
  const actual=Number((await output.textContent()).match(/unix: (\d+)$/)[1]);
  const after=await page.evaluate(()=>Math.floor(Date.now()/1000));
  assert(actual>=before&&actual<=after,'built-ins use the device wall clock');
  await button(page,'Stop').tap();
  await tab('Scripts').tap();
  await page.locator('[data-edit-block]').first().tap();
  assert.match(await page.locator('dialog[open]').last().getByLabel('Value',{exact:true}).inputValue(),/%\{TIME\}/);
  await button(page.locator('dialog[open]').last(),'Save block').tap();
}

async function compactWorkbench(page,capture) {
  const tab=name=>page.getByRole('tab',{name,exact:true});
  await button(page,'Free Build').click();
  const root=page.locator('.automation-studio');
  assert.equal(await root.getAttribute('data-layout'),'side');
  const display=button(page,'Add Display');
  for(let i=0;i<18;i++)await display.click();
  const blocks=page.locator('[data-block-type="display"]');
  assert.equal(await blocks.count(),18);
  for(const [width,height,minRows] of [[390,750,10],[320,568,6],[568,320,2],[832,384,3]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(80);
    const result=await page.evaluate(()=>{
      const rail=document.querySelector('.studio-commandbar');
      const r=rail.getBoundingClientRect(), first=document.querySelector('.ed-block').getBoundingClientRect();
      const tail=document.querySelector('.ed-root-tail')?.getBoundingClientRect();
      const bottom=tail&&tail.top<innerHeight?tail.top:innerHeight;
      const rows=[...document.querySelectorAll('[data-block-type="display"]')].filter(node=>{
        const b=node.getBoundingClientRect();return b.top>=0&&b.bottom<=bottom+1;
      }).length;
      return {rows,railRight:r.right,firstLeft:first.left,scrollWidth:document.documentElement.scrollWidth,background:getComputedStyle(document.body).backgroundColor,railHeight:rail.clientHeight,railScroll:rail.scrollHeight};
    });
    console.log('COMPACT '+width+'x'+height+' '+JSON.stringify(result));
    assert(result.rows>=minRows,'Too few complete blocks: '+JSON.stringify(result));
    assert(result.railRight<=result.firstLeft+1,'Controls must sit to the left of the blocks');
    assert(result.scrollWidth<=width+1,'Horizontal overflow');
    const look=await page.locator('html').getAttribute('data-look');
    assert.equal(result.background,look==='yellow'?'rgb(0, 0, 0)':'rgb(41, 42, 44)');
    await capture(page,'compact-'+width+'x'+height);
    await reachable(button(page,'Run'),'Compact Run');
    await reachable(button(page,'Stop'),'Compact Stop');
    await reachable(page.getByLabel('Execution speed'),'Compact speed');
    await reachable(button(page,'Add block'),'Compact Add block');
  }
  await page.setViewportSize({width:390,height:750});
  // Create a variable inside a staged expression. It must be inserted at the cursor and committed with the block.
  await blocks.last().locator('[data-edit-block]').click();
  let form=page.locator('dialog[open]').last(),value=form.getByLabel('Value',{exact:true});
  await value.fill('Score: ');
  await value.evaluate(n=>n.setSelectionRange(n.value.length,n.value.length));
  await button(form,'Insert variable').click();
  let menu=page.locator('dialog[open]').last();
  await button(menu,'New variable').click();
  let create=page.locator('dialog[open]').last();
  await create.getByLabel('Variable name',{exact:true}).fill('Score');
  await create.getByLabel('Starting value',{exact:true}).fill('42');
  await button(create,'Create variable').click();
  await page.waitForFunction(()=>document.querySelectorAll('dialog[open]').length===1);
  assert.equal(await value.inputValue(),'Score: %Score');
  await button(form,'Save block').click();
  await button(page,'Run').click();
  await page.locator('[data-object-value]').filter({hasText:'Score: 42'}).waitFor();
  await button(page,'Stop').click();
  await tab('Scripts').click();
  await blocks.last().locator('[data-edit-block]').click();
  form=page.locator('dialog[open]').last();value=form.getByLabel('Value',{exact:true});
  await value.fill('Temporary: ');
  await value.evaluate(n=>n.setSelectionRange(n.value.length,n.value.length));
  await button(form,'Insert variable').click();
  menu=page.locator('dialog[open]').last();
  await button(menu,'New variable').click();
  create=page.locator('dialog[open]').last();
  await create.getByLabel('Variable name',{exact:true}).fill('Temp');
  await button(create,'Create variable').click();
  await page.waitForFunction(()=>document.querySelectorAll('dialog[open]').length===1);
  assert.equal(await value.inputValue(),'Temporary: %Temp');
  await button(form,'Cancel').click();
  await tab('Variables').click();
  assert.equal(await page.getByText('%Score',{exact:true}).count(),1);
  assert.equal(await page.getByText('%Temp',{exact:true}).count(),0);
  // Settings persist across projects, and the alternate layout remains usable.
  await tab('Scripts').click();
  await button(page,'Layout settings').click();
  const settings=page.locator('dialog[open]').last();
  await settings.getByLabel('Controls',{exact:true}).selectOption('top');
  await settings.getByLabel('Spacing',{exact:true}).selectOption('comfortable');
  await settings.getByLabel('Text size',{exact:true}).selectOption('large');
  await button(settings,'Apply layout').click();
  assert.equal(await root.getAttribute('data-layout'),'top');
  assert.equal(await page.locator('body').getAttribute('data-lab-density'),'comfortable');
  assert.equal(await page.locator('body').getAttribute('data-lab-font'),'large');
  await page.setViewportSize({width:320,height:568});await fits(page,'Large comfortable top layout');
  await reachable(button(page,'Run'),'Alternate layout Run');
  await capture(page,'compact-alternate-layout');
  await button(page,'My Lab').click();
  await button(page,'Free Build').click();
  assert.equal(await root.getAttribute('data-layout'),'top');
  assert.equal(await page.locator('body').getAttribute('data-lab-font'),'large');
}

async function runCase(name,initialViewport,test,options={}) {
  if(selected.length && !selected.includes(name) && !(name.startsWith('viewport-') && selected.includes('viewports')))return;
  const {kid,look,...contextOptions}=options;
  const context=await browser.newContext({
    viewport:initialViewport,hasTouch:initialViewport.width<1024,acceptDownloads:true,
    reducedMotion:'reduce',...contextOptions
  });
  const errors=[];
  const missing=[];
  if(look)await context.addInitScript(value=>localStorage.setItem('arcade.look',value),look);
  const page=await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(fixture.base+'/automation-lab/'))missing.push(r.status()+' '+r.url());});
  try{
    await page.goto(fixture.base+'/automation-lab/index.html');
    if(!options.kid)await enableGrownUpTools(page);
    await test(page,context);
    assert.deepEqual(errors,[],'Uncaught browser errors');
    assert.deepEqual(missing,[],'Missing application assets');
    await rm(destination+name+'-failure.png',{force:true});
    output.push({name,pass:true});
    console.log('PASS '+name);
  }catch(e){
    await capture(page,name+'-failure').catch(()=>{});
    output.push({name,pass:false,reason:e.message,errors,missing});
    throw e;
  }finally{
    await writeFile(destination+'browser-report.json',JSON.stringify(output,null,2));
    await context.close();
  }
}

try {
  fixture=await startStaticFixture();
  const sizes=[[320,568],[390,844],[568,320],[832,384],[768,1024],[1024,768],[1280,800]];
  for(const [width,height] of sizes)await runCase('viewport-'+width+'x'+height,{width,height},page=>sweep(page,width,height,width<1024));
  await runCase('mobile-workbench',{width:390,height:750},mobileWorkbench);
  await runCase('global-variables',{width:390,height:750},globalVariableJourney);
  for(const look of ['yellow','original'])await runCase(look==='yellow'?'compact-workbench':'compact-original',{width:390,height:750},async page=>{
    assert.equal(await page.locator('html').getAttribute('data-look'),look);
    await compactWorkbench(page,capture);
  },{look});
  await runCase('learning-views',{width:390,height:750},page=>learningJourney(page,capture));
  await runCase('button-actions',{width:390,height:750},page=>buttonActionsJourney(page,capture));
  await runCase('beginner-errors',{width:390,height:750},page=>beginnerErrorsJourney(page,capture));
  await runCase('first-project',{width:390,height:844},page=>projectJourney(page,capture));
  await runCase('build-programs',{width:1280,height:800},page=>buildPrograms(page,capture));
  await runCase('debug-and-examples',{width:768,height:1024},page=>debugAndExamples(page,capture));
  await runCase('keyboard-tree',{width:320,height:568},page=>keyboardTree(page,capture));
  await runCase('studio-lifecycle',{width:390,height:844},studioLifecycle);
  await runCase('playground-objects',{width:1024,height:768},page=>studioObjects(page,capture));
  await runCase('runaway-loop',{width:568,height:320},runawayLoop);
  await runCase('unavailable-audio',{width:568,height:320},(page,context)=>unavailableAudio(page,context));
  if(!selected.length||selected.includes('offline')){
    try{
      await offlineJourney(browser,capture);
      output.push({name:'offline',pass:true});
    }catch(error){
      output.push({name:'offline',pass:false,reason:error.message});
      throw error;
    }
  }
  assert(output.length>0,'No matching Automation Lab browser case.');
}finally{
  await writeFile(destination+'browser-report.json',JSON.stringify(output,null,2));
  await fixture?.close();
  await browser.close();
}
