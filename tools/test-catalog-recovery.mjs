import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
const site=await startStaticFixture(), browser=await chromium.launch(browserLaunchOptions);
const errors=[];
try{
 const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
 const page=await context.newPage();
 page.on('pageerror',err=>errors.push(err.message));
 page.setDefaultTimeout(4500);
 await page.goto(site.base+'/');
 await page.waitForSelector('#grid .card');
 const grid=page.locator('#grid .card');
 for(const [query,folder] of [['tanks','tanks'],['TicTacToe','tic-tac-toe'],['two truths and a lie','two-truths'],['make10','make-10'],['comics','comic-reader']]){
   await page.locator('#search').fill(query);
   assert.deepEqual(await grid.evaluateAll(a=>a.map(b=>b.dataset.arcadeFolder)),[folder],query);
 }
 await page.locator('#clearSearch').tap();
 await page.locator('#sort').selectOption('saved');
 assert.equal(await grid.count(),0);
 await page.getByRole('button',{name:'Browse all games and activities'}).tap();
 assert.equal(await page.locator('#sort').inputValue(),'home');
 const other=await page.context().newPage();
 await other.goto(site.base+'/index.html');
 await other.evaluate(()=>localStorage.setItem('arcade.autosave.registry.v1',JSON.stringify({dots:{updatedAt:21},memory:{updatedAt:32},baseball:{updatedAt:35},missing:{updatedAt:42},math:null})));
 await page.locator('#sort').selectOption('saved');
 await page.waitForFunction(()=>document.querySelectorAll('#grid .card').length===2);
 assert.deepEqual(await grid.evaluateAll(a=>a.map(b=>b.dataset.arcadeFolder)),['memory','dots']);
 await page.locator('#grid [data-arcade-folder="memory"]').focus();
 await other.evaluate(()=>localStorage.setItem('arcade.autosave.registry.v1',JSON.stringify({dots:{updatedAt:41},memory:{updatedAt:32}})));
 await page.waitForFunction(()=>document.querySelector('#grid .card')?.dataset.arcadeFolder==='dots');
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.arcadeFolder),'memory','Background saves preserve keyboard and remote focus');
 await page.locator('#search').fill('dots');
 assert.equal(await grid.count(),1);
 await other.evaluate(()=>localStorage.removeItem('arcade.autosave.registry.v1'));
 await page.waitForFunction(()=>!document.querySelector('#grid .card'));
 await page.locator('#search').fill('');
 await page.locator('#grid .empty-state button').tap();
 await page.locator('#manageFavorites').tap();
 await page.locator('#pinQuery').fill('tanks');
 await page.locator('#pinList').getByRole('button',{name:'Tank Tactics',exact:true}).tap();
 await page.locator('#pinDone').tap();
 assert.equal(await grid.nth(1).getAttribute('data-arcade-folder'),'tanks');
 assert.deepEqual(errors,[]);
 console.log('PASS compact title searches, favorites, newest saves, cross-tab updates and empty list recovery');
}finally{await browser.close();await site.close()}
