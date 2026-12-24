import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const site=await startStaticFixture();
const browser=await chromium.launch(browserLaunchOptions);
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:360,height:720},hasTouch:true,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  const folderOrder=()=>page.locator('#grid .card').evaluateAll(nodes=>nodes.map(node=>node.dataset.arcadeFolder));
  await page.goto(site.base+'/');
  await page.waitForSelector('.card.favorite');
  const initial=await folderOrder();
  assert.equal(initial[0],'memory');
  await page.locator('#manageFavorites').tap();
  await page.locator('#pinQuery').fill('Minesweeper');
  await page.locator('#pinEditor').getByRole('button',{name:'Minesweeper',exact:true}).tap();
  await page.locator('#pinQuery').fill('');
  await page.getByRole('button',{name:'Move Minesweeper up'}).tap();
  await page.locator('#pinDone').tap();
  assert.deepEqual((await folderOrder()).slice(0,2),['minesweeper','memory']);
  await page.evaluate(()=>localStorage.setItem('arcade.recent.v1',JSON.stringify(['memory','tanks','minesweeper'])));
  await page.reload();
  await page.waitForSelector('.card.favorite');
  assert.deepEqual((await folderOrder()).slice(0,3),['minesweeper','memory','tanks']);
  assert.equal(new Set(await folderOrder()).size,initial.length);
  await page.locator('#sort').selectOption('favorites');
  assert.deepEqual(await folderOrder(),['minesweeper','memory']);
  await page.locator('#manageFavorites').tap();
  const panel=page.locator('#pinEditor');
  for(const name of ['Memory','Minesweeper'])await panel.getByRole('button',{name,exact:true}).tap();
  await page.locator('#pinDone').tap();
  assert.equal(await page.locator('#grid .empty').textContent(),'No favorites yet');
  await page.reload();
  await page.waitForSelector('#grid .card');
  assert.equal(await page.locator('.favorite').count(),0);
  for(const [width,height] of [[320,568],[390,844],[844,390]]){
    await page.setViewportSize({width,height});
    await page.goto(site.base+'/memory/');
    if(width!==320){
      await page.locator('.arcade-save-fresh').tap();
      assert.ok((await page.locator('#memorySummary').textContent()).includes('5 × 9'));
    }
    assert.equal(await page.locator('#sizeChoices').isVisible(),false);
    assert.equal(await page.locator('#memoryAiSetup').isVisible(),false);
    for(const [difficulty,summary] of [['Easy','6 pairs'],['Medium','8 pairs'],['Hard','8 triples']]){
      await page.getByRole('button',{name:difficulty,exact:true}).tap();
      assert.ok((await page.locator('#memorySummary').textContent()).includes(summary));
    }
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1));
    await page.locator('#memoryCustom summary').tap();
    assert.equal(await page.locator('#memoryAiSetup').isVisible(),true);
    await page.locator('#sizeChoices [data-value="5x9"]').tap();
    assert.ok((await page.locator('#memorySummary').textContent()).includes('Custom'));
    await page.locator('#memoryCustom summary').tap();
    await page.locator('#startBtn').tap();
    await page.waitForSelector('#board .card');
    assert.equal(await page.locator('#board .card').count(),45);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('arcade.memory.board.v1'))),['5x9','3']);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS favorites, pin order, reload, empty set, recent deduplication, Memory presets and custom starts in three viewports');
}finally{
  await browser.close();
  await site.close();
}
