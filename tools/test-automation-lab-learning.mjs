import assert from 'node:assert/strict';

const button=(root,name)=>root.getByRole('button',{name,exact:true});
const modal=page=>page.locator('dialog[open]').last();
const tab=(page,name)=>page.getByRole('tab',{name,exact:true}).click();
export async function chooseValueSource(page,form,label,key){
  await form.getByLabel(label+' source',{exact:true}).click();
  const chooser=modal(page);
  // Search exposes every compatible choice across categories, without a native dropdown.
  await chooser.locator('[data-palette-category="all"]').click();
  await chooser.locator('[data-palette-choice="'+key+'"]').click();
}
async function addWait(page,seconds){
  await button(page,'Add block').click();
  const picker=modal(page);await picker.getByLabel('Search blocks',{exact:true}).fill('Wait');
  await picker.locator('[data-library-block="wait"]').click();const d=modal(page);
  await d.getByLabel('Seconds',{exact:true}).fill(String(seconds));await button(d,'Save block').click();
}
async function display(page,message){
  await button(page,'Add Display').click();await page.locator('[data-edit-block]').last().click();const d=modal(page);
  await d.getByLabel('Value',{exact:true}).fill(message);await button(d,'Save block').click();
}
const outputs=async page=>page.locator('[data-timeline-seq]').evaluateAll(nodes=>nodes.flatMap(n=>{const m=n.textContent.match(/Displayed (B|5|C changed)(?:$|\s)/);return m?[[Number(n.dataset.timelineTime),m[1]]]:[];}));
async function fit(page){const actual=await page.evaluate(()=>[document.documentElement.scrollWidth,document.body.scrollWidth,innerWidth]);assert(Math.max(actual[0],actual[1])<=actual[2]+1,'Horizontal page overflow '+actual);}
export async function learningJourney(page,capture){
  await button(page,'Free Build').click();await button(page,'Add block').click();let d=modal(page);
  assert(await d.locator('.lab-palette-tile').count()>=6);
  const geometry=await d.evaluate(n=>{const tiles=[...n.querySelectorAll('.lab-palette-tile')];const a=tiles[0].getBoundingClientRect(),b=tiles[1].getBoundingClientRect();return {two:Math.abs(a.y-b.y)<1,category:getComputedStyle(n.querySelector('.lab-palette-category')).backgroundColor,tile:getComputedStyle(tiles[0]).backgroundColor,selects:n.querySelectorAll('select').length};});
  assert(geometry.two,'Show two or more tiles in each row');assert.notEqual(geometry.category,geometry.tile);assert.equal(geometry.selects,0);
  await capture(page,'learning-block-palette');
  await d.locator('[data-palette-category="Variables"]').click();await d.locator('[data-library-block="set"]').waitFor();
  await d.getByLabel('Search blocks',{exact:true}).fill('Wait');await d.locator('[data-library-block="wait"]').click();d=modal(page);await d.getByLabel('Seconds',{exact:true}).fill('3');await button(d,'Save block').click();
  await button(page,'Add Display').click();await page.locator('[data-edit-block]').last().click();d=modal(page);
  await d.getByLabel('Value source',{exact:true}).click();let picker=modal(page);assert.equal(await picker.locator('select').count(),0);await capture(page,'learning-value-palette');
  await picker.locator('[data-palette-category="math"]').click();await picker.locator('[data-palette-choice="op/add"]').click();d=modal(page);
  await d.getByLabel('First value',{exact:true}).fill('2');await d.getByLabel('Second value',{exact:true}).fill('3');await button(d,'Save block').click();
  await button(page,'New script').click();d=modal(page);await d.getByLabel('Script name',{exact:true}).fill('Other');await button(d,'Save script').click();
  await addWait(page,2);await display(page,'B');await addWait(page,2);await display(page,'C');
  await tab(page,'All scripts');assert.equal(await page.locator('[data-workflow-track]').count(),2);
  await page.setViewportSize({width:832,height:384});await page.evaluate(()=>window.scrollTo(0,0));await fit(page);await capture(page,'learning-tracks-landscape');
  const lanes=page.locator('[data-workflow-track]');assert((await lanes.last().boundingBox()).x>(await lanes.first().boundingBox()).x);
  await lanes.last().locator('[data-edit-block]').last().click();d=modal(page);await d.getByLabel('Value',{exact:true}).fill('C changed');await button(d,'Save block').click();await lanes.last().getByText(/C changed/).waitFor();
  await tab(page,'Timeline');await button(page,'Preview').click();assert.equal(await page.locator('[data-timeline-lane]').count(),2);assert.deepEqual(await outputs(page),[[2000,'B'],[3000,'5'],[4000,'C changed']]);await fit(page);await capture(page,'learning-timeline-preview');
  const originalWidth=await page.locator('.timeline-canvas').evaluate(n=>n.offsetWidth);await button(page,'Zoom in').click();assert((await page.locator('.timeline-canvas').evaluate(n=>n.offsetWidth))>originalWidth);await fit(page);await button(page,'Fit timeline').click();
  await page.getByLabel('Timeline playhead',{exact:true}).evaluate(n=>{n.value=2000;n.dispatchEvent(new Event('input',{bubbles:true}));});assert.equal(await page.getByLabel('Selected time',{exact:true}).textContent(),'2s');
  const row=page.locator('[data-timeline-seq]').filter({hasText:'Displayed B'});await row.getByRole('button').click();await page.getByRole('tab',{name:'Scripts',exact:true}).getAttribute('aria-selected').then(v=>assert.equal(v,'true'));
  await tab(page,'Timeline');await page.getByLabel('Execution speed',{exact:true}).selectOption('fast');await button(page,'Run').click();await page.locator('[data-timeline-seq]').filter({hasText:'Displayed C changed'}).waitFor();assert.deepEqual(await outputs(page),[[2000,'B'],[3000,'5'],[4000,'C changed']]);await button(page,'Stop').click();
  await page.setViewportSize({width:320,height:568});await page.waitForFunction(()=>document.querySelector('.timeline-canvas').offsetWidth<=document.querySelector('.timeline-scroll').clientWidth+1);await fit(page);await capture(page,'learning-timeline-phone');await tab(page,'All scripts');await fit(page);await capture(page,'learning-tracks-phone');
  await tab(page,'Scripts');await button(page,'Add block').click();d=modal(page);await d.locator('[data-palette-category="recent"]').click();assert(await d.locator('[data-library-block]').count()>0);await button(d,'Close Add a block').click();
}
