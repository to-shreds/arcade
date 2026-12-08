import assert from 'node:assert/strict';
import { enableGrownUpTools } from './automation-lab-grown-up.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const output=fileURLToPath(new URL('../test-results/automation-lab/',import.meta.url));
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const modal=page=>page.locator('dialog[open]').last();
const notice=page=>page.locator('#lab-notice');
const openBlock=page=>page.locator('[data-block-type="display"] [data-edit-block]').first();
const selected=(process.env.AUTOMATION_LAB_LIBRARY_CASE??'').split(',').filter(Boolean);
await mkdir(output,{recursive:true});

async function nameInEditor(page,name) {
  await button(page,'Rename project').click();
  const form=modal(page);
  await form.getByLabel('Project name').fill(name);
  await button(form,'Apply name').click();
  await page.getByRole('heading',{name,exact:true}).waitFor();
}
async function displayText(page,value) {
  await openBlock(page).click();
  await modal(page).getByLabel('Value',{exact:true}).fill(value);
  await button(modal(page),'Save block').click();
}
async function addDisplay(page,value) {
  await button(page,'Add Display').click();
  await displayText(page,value);
}
async function readProject(page) {
  await button(page,'Export project').click();
  const form=modal(page);
  const data=JSON.parse(await form.getByLabel('Project JSON').inputValue());
  await form.getByRole('button',{name:/close export project/i}).click();
  return data;
}
async function openFresh(page,base) {
  await page.goto(base+'/automation-lab/index.html');
  await button(page,'Free Build').waitFor();
  await enableGrownUpTools(page);
}
async function libraryHome(page) {
  await button(page,'My Lab').click();
  await button(page,'Free Build').waitFor();
}
async function browseHome(page) {
  await button(page,'← Back to Lab').click();
  await button(page,'Free Build').waitFor();
}
async function positiveSave(page) {
  await button(page,'Save').click();
  await notice(page).filter({hasText:'in this browser. Open My projects'}).waitFor();
}
async function exportDownload(page,form) {
  const [download]=await Promise.all([page.waitForEvent('download'),button(form,'Download JSON file').click()]);
  return JSON.parse(await readFile(await download.path(),'utf8'));
}
async function browseAll(page) {
  await page.screenshot({path:output+'home.png',animations:'disabled',fullPage:true});
  for(const [name,count] of [['Learn',15],['Bug Hunt',15],['Examples',12],['Challenges',50]]){
    await button(page,name).click();
    const cards=page.locator('.course-card');
    await cards.first().waitFor();
    assert.equal(await cards.count(),count,name+' catalog size');
    assert.equal(await cards.evaluateAll(nodes=>nodes.filter(n=>n.disabled).length),0,name+' is unlocked');
    if(name==='Challenges'){
      const category=page.getByLabel('Challenge category');
      const categories=await category.locator('option').allTextContents();
      assert.equal(categories.length,11);
      for(const label of categories.slice(1)){
        await category.selectOption({label});
        assert.equal(await cards.count(),5,'Five independent activities in '+label);
      }
      await category.selectOption('');
      const search=page.getByRole('searchbox',{name:'Search Challenges'});
      await search.fill('shopping list');assert.equal(await cards.count(),1);
      await search.fill('unfindable term');await page.getByText('No activities match this search.').waitFor();
      await search.fill('arithmetic quiz');
      await button(page,'Reusable arithmetic quiz').click();
      await button(page,'Check project').waitFor();
      await libraryHome(page);
    }else await browseHome(page);
  }
}

const tables={AND:[0,0,0,1],OR:[0,1,1,1],NOT:[1,0],XOR:[0,1,1,0],NAND:[1,1,1,0],NOR:[1,0,0,0]};
const state=x=>x?'On · 1':'Off · 0';
async function setInputs(page,a,b) {
  for(const [key,wanted] of [['A',a],['B',b]]){
    if(wanted===undefined)continue;
    const control=page.locator('[data-gate-key="input-'+key+'"]');
    if((await control.getAttribute('aria-pressed')==='true')!==wanted)await control.click();
    assert.equal(await control.getAttribute('aria-pressed'),String(wanted));
  }
}
async function gates(page) {
  await button(page,'Learn').click();await button(page,'Logic gates').click();
  const first=page.locator('.gate-card').first();
  for(const [name,expected] of Object.entries(tables)){
    await first.getByLabel('Gate type').selectOption(name);
    const unary=name==='NOT',rows=first.getByRole('row');
    assert.equal(await rows.count(),expected.length+1);
    for(const [index,value] of expected.entries()){
      const a=unary?Boolean(index):Boolean(index&2),b=unary?undefined:Boolean(index&1);
      await setInputs(page,a,b);
      const row=first.locator('tbody tr').nth(index);
      assert.equal(await row.getAttribute('aria-current'),'true');
      const cells=(await row.locator('td').allTextContents()).map(s=>s.replace(' ✓',''));
      assert.deepEqual(cells,[state(a),...(unary?[]:[state(b)]),state(value)],name+' truth table row '+index);
      await first.getByText('Output · '+state(value),{exact:true}).waitFor();
      await first.getByRole('img',{name:name+' gate. Output '+(value?'on':'off'),exact:true}).waitFor();
    }
  }
  await first.getByLabel('Gate type').selectOption('XOR');
  await button(page,'Add a gate').click();
  const second=page.locator('.gate-card').nth(1);
  await second.getByLabel('Gate type').selectOption('NAND');
  await second.getByLabel('First input').selectOption('Gate 1');
  await second.getByLabel('Second input').selectOption('A');
  for(const [a,b] of [[false,false],[false,true],[true,true],[true,false]]){
    await setInputs(page,a,b);
    await second.getByText('Output · '+state(!((a!==b)&&a)),{exact:true}).waitFor();
  }
  assert.deepEqual(await second.locator('th').allTextContents(),['Gate 1','A','Output'],'Show the selected input sources in the chained truth table.');
  await page.screenshot({path:output+'gate-laboratory.png',animations:'disabled'});
  await second.screenshot({path:output+'gate-circuit.png',animations:'disabled'});
  for(const viewport of [{width:320,height:568},{width:568,height:320}]){
    await page.setViewportSize(viewport);
    const open=button(page,'Open as script');await open.scrollIntoViewIfNeeded();
    const bounds=await open.boundingBox();
    assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width&&bounds.height>=44,'Circuit controls fit '+viewport.width+' pixels.');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Gate lab fits the page horizontally.');
  }
  await button(page,'Open as script').click();
  await page.getByRole('heading',{name:'Gate circuit'}).waitFor();
  await button(page,'Run').click();
  await page.getByRole('tab',{name:'Playground',exact:true}).click();
  const board=page.locator('[data-playground-board]'),lamp=board.locator('[data-object-name="Output"]');
  await lamp.locator('[data-object-value]').filter({hasText:/^Off/}).waitFor();
  const input=id=>board.locator('[data-object-name="Input '+id+'"] button');
  await input('B').click();await lamp.locator('[data-object-value]').filter({hasText:/^On/}).waitFor();
  await input('A').click();await lamp.locator('[data-object-value]').filter({hasText:/^On/}).waitFor();
  await input('B').click();await lamp.locator('[data-object-value]').filter({hasText:/^On/}).waitFor();
  await input('A').click();await lamp.locator('[data-object-value]').filter({hasText:/^Off/}).waitFor();
  await button(page,'Stop').click();await button(page,'Save').click();
}

async function manageProjects(page) {
  await button(page,'Free Build').click();
  await addDisplay(page,'Original message');await libraryHome(page);
  await button(page,'Options for My project').click();
  await button(modal(page),'Rename').click();
  await modal(page).getByRole('textbox',{name:'Project name'}).fill('Signals');
  await button(modal(page),'Save name').click();
  await button(page,'Options for Signals').click();await button(modal(page),'Duplicate').click();
  await page.getByRole('heading',{name:'Signals copy'}).waitFor();
  await displayText(page,'Changed only in copy');await libraryHome(page);
  await button(page,'Open Signals').click();
  assert.equal((await readProject(page)).workflows[0].blocks[0].args.value,'Original message');
  await libraryHome(page);
  await button(page,'Options for Signals copy').click();
  await button(modal(page),'Move to Deleted projects').click();
  await button(page,'Open Signals copy').waitFor({state:'detached'});
  await button(page,'Deleted projects').click();await button(modal(page),'Delete permanently').click();
  await button(modal(page),'Keep project').click();
  await page.waitForFunction(()=>document.activeElement?.textContent==='Delete permanently');
  await button(modal(page),'Restore').click();
  await button(page,'Open Signals copy').click();
  assert.equal((await readProject(page)).workflows[0].blocks[0].args.value,'Changed only in copy');
  await libraryHome(page);
  await button(page,'Options for Signals copy').click();await button(modal(page),'Move to Deleted projects').click();
  await button(page,'Open Signals copy').waitFor({state:'detached'});
  await button(page,'Deleted projects').click();await button(modal(page),'Delete permanently').click();
  await button(modal(page),'Delete permanently').click();await button(page,'Free Build').waitFor();
  await button(page,'Deleted projects').click();await modal(page).getByText('Deleted projects appear here.').waitFor();
}

async function progress(page) {
  await button(page,'Challenges').click();await button(page,'First message').click();
  await addDisplay(page,'Hello, Lab!');
  await button(page,'Check project').click();
  await page.locator('[data-check-result][data-pass="true"]').waitFor();
  await button(page,'Restart exercise').click();
  await page.locator('[data-block-type="display"]').waitFor({state:'detached'});
  await button(page,'Check project').click();await page.locator('[data-check-result][data-pass="false"]').waitFor();
  await libraryHome(page);
  await button(page,'Challenges').getByText('1 of 50 complete').waitFor();
  await button(page,'Challenges').click();await button(page,'First message').getByText(/Completed/).waitFor();
  await browseHome(page);
  await button(page,'Bug Hunt').click();await button(page,'The starting count').click();
  await button(page,'Check project').click();await page.locator('[data-check-result][data-pass="false"]').waitFor();
  await page.getByText('Hint',{exact:true}).click();await page.getByText('More help',{exact:true}).click();
  const set=page.locator('[data-block-type="set"]').first();
  await set.locator('[data-edit-block]').first().click();
  await modal(page).getByLabel('Value',{exact:true}).fill('0');await button(modal(page),'Save block').click();
  await button(page,'Check project').click();await page.locator('[data-check-result][data-pass="true"]').waitFor();
  await button(page,'Restart exercise').click();
  await set.getByText(/5/).first().waitFor();
  await libraryHome(page);
  await page.reload();await button(page,'Free Build').waitFor();
  // The shell may offer the last edited draft while the Lab's own library stays available.
  const fresh=page.locator('.arcade-save-fresh');
  await page.waitForFunction(()=>Boolean(window.ArcadeSave?.getAdapter()));
  if(await fresh.isVisible())await fresh.click();
  await button(page,'Bug Hunt').click();await button(page,'The starting count').getByText(/Completed/).waitFor();
}

async function examplesStayOriginal(page) {
  await button(page,'Examples').click();await button(page,'Stopwatch').click();
  const original=await readProject(page);
  await page.locator('[data-block-type="timer"] [data-edit-block]').first().click();
  await modal(page).getByLabel('Action',{exact:true}).selectOption('reset');
  await button(modal(page),'Save block').click();
  await nameInEditor(page,'Changed example draft');await libraryHome(page);
  await button(page,'Examples').click();await button(page,'Stopwatch').click();
  await page.getByRole('heading',{name:'Stopwatch',exact:true}).waitFor();
  const reopened=await readProject(page);
  assert.equal(reopened.name,original.name,'The Examples library opens a pristine example.');
  assert.equal(reopened.workflows[0].blocks[0].args.action,original.workflows[0].blocks[0].args.action,'The original instruction still starts the stopwatch.');
  await button(page,'Copy to Free Build').click();
  await nameInEditor(page,'Independent watch');await libraryHome(page);
  await button(page,'Open Independent watch').waitFor();
}

async function conflict(page,context,base) {
  const other=await context.newPage();other.setDefaultTimeout(7000);
  await openFresh(other,base);
  await button(page,'Free Build').click();await nameInEditor(page,'Shared draft');
  await positiveSave(page);await libraryHome(page);
  await button(other,'Learn').click();await browseHome(other); // reload the project library
  await button(other,'Open Shared draft').click();await button(page,'Open Shared draft').click();
  await addDisplay(page,'Saved by first window');await positiveSave(page);
  await addDisplay(other,'Kept by second window');
  await notice(other).filter({hasText:/another window/i}).waitFor();
  await button(other,'Save').click();
  const recovery=modal(other);await recovery.getByRole('heading',{name:'Keep your edits'}).waitFor();
  await button(recovery,'Export project').click();
  const divergent=JSON.parse(await modal(other).getByLabel('Project JSON').inputValue());
  assert.equal(divergent.workflows[0].blocks[0].args.value,'Kept by second window');
  await modal(other).getByRole('button',{name:/close export project/i}).click();
  await button(other,'Save').click();await button(modal(other),'Save as a new copy').click();
  await other.getByRole('heading',{name:'Shared draft copy'}).waitFor();await positiveSave(other);
  await libraryHome(other);
  await button(other,'Open Shared draft').click();
  assert.equal((await readProject(other)).workflows[0].blocks[0].args.value,'Saved by first window',
    'After preserving the conflicting copy, the original in the same window must reopen the durable revision.');
  await libraryHome(other);await button(other,'Open Shared draft copy').click();
  const duplicate=await readProject(other);assert.notEqual(duplicate.id,divergent.id);
  assert.equal(duplicate.workflows[0].blocks[0].args.value,'Kept by second window');
  await other.close();
}

async function denied(page) {
  await notice(page).filter({hasText:/unavailable/i}).waitFor();
  await button(page,'Free Build').click();await addDisplay(page,'Recover this edit');
  await button(page,'Save').click();
  const recovery=modal(page);await recovery.getByRole('heading',{name:'Keep your edits'}).waitFor();
  assert.doesNotMatch(await notice(page).textContent(),/in this browser. Open My projects/i);
  await button(recovery,'Export project').click();
  const form=modal(page),json=JSON.parse(await form.getByLabel('Project JSON').inputValue());
  assert.equal(json.workflows[0].blocks[0].args.value,'Recover this edit');
  assert.deepEqual(await exportDownload(page,form),json,'A recovery file contains the current edit.');
  await form.getByRole('button',{name:/close export project/i}).click();
  await button(page,'Back to Arcade').click();await modal(page).getByRole('heading',{name:'Leave Automation Lab?'}).waitFor();
  await button(modal(page),'Keep editing').click();
  await libraryHome(page);await page.getByText('In this window',{exact:true}).waitFor();
  await button(page,'Open My project').click();
  assert.equal((await readProject(page)).workflows[0].blocks[0].args.value,'Recover this edit');
}

const cases=[['browse',browseAll],['gates',gates],['management',manageProjects],['progress',progress],['examples',examplesStayOriginal],['conflict',conflict],['denied',denied]];
const fixture=await startStaticFixture();
const report=[];
let browser;
try {
  browser=await chromium.launch(browserLaunchOptions);
  for(const [name,exercise] of cases){
    if(selected.length&&!selected.includes(name))continue;
    const context=await browser.newContext({viewport:{width:768,height:1024},hasTouch:true,acceptDownloads:true,reducedMotion:'reduce'});
    if(name==='denied')await context.addInitScript(()=>{
      IDBFactory.prototype.open=function(){throw new DOMException('Storage unavailable','SecurityError');};
      for(const method of ['getItem','setItem','removeItem'])Storage.prototype[method]=function(){throw new DOMException('Storage unavailable','SecurityError');};
    });
    const errors=[],missing=[];
    function watch(page){
      page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.url().startsWith(fixture.base+'/automation-lab/')&&r.status()>=400)missing.push(r.status()+' '+r.url());});
    }
    context.on('page',watch);
    const page=await context.newPage();
    try{
      await openFresh(page,fixture.base);await exercise(page,context,fixture.base);
      assert.deepEqual(errors,[],'Uncaught page errors');assert.deepEqual(missing,[],'Missing activity files');
      report.push({name,passed:true});console.log('PASS project library '+name);
    }catch(error){
      await page.screenshot({path:output+'library-'+name+'-failure.png',animations:'disabled'}).catch(()=>{});
      report.push({name,passed:false,message:error.message,errors,missing});console.error('FAIL project library '+name+'\n'+error.stack);process.exitCode=1;
    }finally{await context.close();}
  }
  assert(report.length,'No selected library checks matched.');
  await writeFile(output+'library-report.json',JSON.stringify(report,null,2));
}finally{await browser?.close();await fixture.close();}
