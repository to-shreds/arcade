// Start a static server at the Arcade root, then run with ARCADE_UPWORDS_URL set to its origin.
import { chromium,browserLaunchOptions } from './browser-runtime.mjs';
import assert from 'node:assert/strict';
const base=process.env.ARCADE_UPWORDS_URL || 'http://127.0.0.1:8814';
const browser=await chromium.launch(browserLaunchOptions);
try{
const p=await browser.newPage({viewport:{width:390,height:740}});
const errors=[], calls=[];
p.on('pageerror',e=>errors.push(String(e)));
await p.addInitScript(()=>{
  const orig=crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=47,a):orig(a);
  sessionStorage.setItem('arcade.content-storage.v1',JSON.stringify({endpoint:'https://r2-webdav.jonathanjablon.workers.dev',token:'arcdev1_'+'0'.repeat(64)}));
});
await p.route('https://arcade.toshreds.com/api/arcade/coach',r=>{
 const data=r.request().postDataJSON();calls.push(data);
 const stub={hint:{clue:'A small clue.'},banter:{line:'A fine turn!'},simplify:{definition:'A pet with whiskers.'}};
 return r.fulfill({json:stub[data.task]||{},headers:{'access-control-allow-origin':'*'}});
});
p.setDefaultTimeout(6000);
await p.goto(base+'/upwords/');
await p.waitForFunction(()=>window.UpwordsGame);
const snap=async name=>{if(process.env.WORD_SCREENSHOTS)await p.screenshot({path:process.env.WORD_SCREENSHOTS+'/'+name+'.png'})};
await snap('setup');
await p.click('#missions');await p.waitForSelector('.wm-choice');await snap('missions');await p.keyboard.press('Escape');
await p.selectOption('#rival','pirate');await p.check('#secret');await p.click('#localStart');await snap('playing');
const coords=await p.locator('#board').boundingBox();
await p.click('#hint');
await p.waitForSelector('#modalActions button.gold');
for(let i=0;i<3;i++)await p.click('#modalActions button.gold');
assert.equal(await p.locator('.review-grid span').count(),100);
await snap('hint');await p.click('#modalClose');
assert.deepEqual(await p.locator('#board').boundingBox(),coords);
await p.click('.dictionary-panel summary');await p.fill('#wordCheck','CAT');await p.press('#wordCheck','Enter');
await p.click('#define');await p.getByText('Explain with AI').click();
await p.getByText('A pet with whiskers.').waitFor();
await p.click('#modalClose');await p.click('.dictionary-panel summary');
await p.click('#pass');await p.click('#modalActions .gold');
await p.waitForFunction(()=>UpwordsGame.getState().moveNumber===2);
const state=await p.evaluate(()=>UpwordsGame.capture());
assert.ok(state.tutor.reviews.length);
assert.equal(state.tutor.personality,'pirate');
assert.equal(state.tutor.clues.length,1);
await snap('clue');await p.click('#mystery');await p.getByRole('button',{name:state.tutor.topic,exact:true}).click();
assert.equal(await p.locator('#points0').textContent(),'12');
await p.click('#modalClose');await p.locator('#board .occupied').first().click();
await p.waitForSelector('#modal[open]');await p.click('#modalClose');
assert.ok(calls.every(c=>!Object.keys(c).some(k=>/rack|name|token|board|room/i.test(k))));
assert.ok(calls.some(c=>c.task==='hint'));assert.ok(calls.some(c=>c.task==='simplify'));
assert.deepEqual(errors,[]);
console.log('PASS locked board, missions, progressive hints, linked-device definition, private review, secret theme, bonus, word tap');
}finally{await browser.close()}
