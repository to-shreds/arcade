import assert from 'node:assert/strict';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';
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
  await tab('Workflow').tap();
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
  await tab('Workflow').tap();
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
  await waitForm.getByLabel('Seconds source',{exact:true}).selectOption('variable');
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
  await tab('Workflow').tap();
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
  await tab('Workflow').tap();
  await page.locator('[data-edit-block]').first().tap();
  assert.match(await page.locator('dialog[open]').last().getByLabel('Value',{exact:true}).inputValue(),/%\{TIME\}/);
  await button(page.locator('dialog[open]').last(),'Save block').tap();
}

async function runCase(name,initialViewport,test,options={}) {
  if(selected.length && !selected.includes(name) && !(name.startsWith('viewport-') && selected.includes('viewports')))return;
  const context=await browser.newContext({
    viewport:initialViewport,hasTouch:initialViewport.width<1024,acceptDownloads:true,
    reducedMotion:'reduce',...options
  });
  const errors=[];
  const missing=[];
  const page=await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(fixture.base+'/automation-lab/'))missing.push(r.status()+' '+r.url());});
  try{
    await page.goto(fixture.base+'/automation-lab/index.html');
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
