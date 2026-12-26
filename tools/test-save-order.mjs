// Delay the older tab's database open. All storage and transactions are native.
import assert from 'node:assert/strict';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';

const fixture = await startStaticFixture();
const browser = await chromium.launch(browserLaunchOptions);
const errors = [];
async function tab(context, path) {
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.route(fixture.base+'/arcade/**', route => route.fulfill({
    contentType:'text/html',
    body:'<!doctype html><title>Test game</title><script src="/arcade-save.js"></script>'
  }));
  await page.goto(fixture.base+path);
  return page;
}
async function register(page, id) {
  return page.evaluate(async id => {
    // Force both writes into one timestamp. Capturing is opt-in to prevent an
    // incidental pagehide/visibilitychange event from creating a third save.
    Date.now = () => 50000;
    await ArcadeSave.register({
      id,
      capture: () => window.turn ? {turn:window.turn} : undefined,
      summary: () => 'Turn '+window.turn,
      restore: () => true
    });
    return ArcadeSave.getAdapter().id;
  }, id);
}
async function overlap(fallbackOnly, operation) {
  const context = await browser.newContext();
  try {
    const first = await tab(context,'/arcade/chess/');
    const second = await tab(context,'/arcade/chess/index.html');
    assert.equal(await register(first),'chess');
    assert.equal(await register(second),'chess');
    if(operation==='clear'){
      await first.evaluate(async()=>{
        window.turn=1;
        await ArcadeSave.saveNow();
        window.turn=null;
      });
    }
    await first.evaluate(operation => {
      const original = indexedDB;
      Object.defineProperty(window,'indexedDB',{configurable:true,value:{
        open(...args) {
          const pending = {};
          window.releaseOpen = () => {
            Object.defineProperty(window,'indexedDB',{configurable:true,value:original});
            const request = original.open(...args);
            request.onsuccess = () => { pending.result=request.result; pending.onsuccess(); };
            request.onerror = () => { pending.error=request.error; pending.onerror(); };
          };
          return pending;
        }
      }});
      window.turn=1;
      window.pending=operation==='clear'?ArcadeSave.clear():ArcadeSave.saveNow();
      window.turn=null;
    },operation);
    const shadowKey = 'arcade.autosave.data.v1.chess';
    const previous=await first.evaluate(k=>JSON.parse(localStorage.getItem(k)),shadowKey);
    assert.equal(previous?.data.turn,operation==='clear'?undefined:1);
    assert.equal(await first.evaluate(()=>typeof window.releaseOpen),'function');
    const newest = await second.evaluate(async blocked => {
      if(blocked) Object.defineProperty(window,'indexedDB',{value:undefined});
      window.turn=2;
      const entry=await ArcadeSave.saveNow();
      window.turn=null;
      return entry;
    }, fallbackOnly);
    assert.equal(newest.data.turn,2);
    await first.evaluate(async()=>{ window.releaseOpen(); await window.pending; });
    const shadow = await first.evaluate(k=>JSON.parse(localStorage.getItem(k)),shadowKey);
    assert.deepEqual(shadow, fallbackOnly ? newest : null);
    assert.equal(await first.evaluate(()=>ArcadeSave.getRegistry().chess.summary),'Turn 2');
    await first.reload();
    await register(first);
    assert.deepEqual(await first.evaluate(()=>ArcadeSave.getCurrentEntry()),newest);
    await first.evaluate(()=>ArcadeSave.clear());
    assert.equal(await first.evaluate(k=>localStorage.getItem(k),shadowKey),null);
    assert.equal(await first.evaluate(()=>ArcadeSave.getRegistry().chess),undefined);
    await first.reload();
    await register(first);
    assert.equal(await first.evaluate(()=>ArcadeSave.getCurrentEntry()),null,'ordinary clear removes both copies');
    console.log('PASS newer '+(fallbackOnly?'local fallback':'IndexedDB save')+' survives late '+operation+' and reload');
  } finally { await context.close(); }
}
try {
  for(const operation of ['clear','save']){
    await overlap(false,operation);
    await overlap(true,operation);
  }
  const context = await browser.newContext();
  try {
    const game = await tab(context,'/arcade/dots/');
    assert.equal(await register(game),'dots');
    await game.reload();
    assert.equal(await register(game,'custom'),'custom');
  } finally { await context.close(); }
  assert.deepEqual(errors,[]);
  console.log('PASS directory and index paths agree, different games stay separate, explicit IDs win');
} finally {
  await browser.close();
  await fixture.close();
}
