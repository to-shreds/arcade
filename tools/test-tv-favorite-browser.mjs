#!/usr/bin/env node
import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
const fixture=await startStaticFixture(),browser=await chromium.launch(browserLaunchOptions),context=await browser.newContext({viewport:{width:960,height:540}});
try{
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://raw.githubusercontent.com/to-shreds/Misc/main/ROMs/library.json',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({version:1,games:[]})}));
 await page.route('**/retro/runtime.mjs',r=>r.fulfill({contentType:'text/javascript',body:`export async function downloadConsole(library,core){await library.putSetting('fixtureCore:'+core,true);return true;}export async function cachedConsole(){return null;}export function releaseConsoleAssets(){}`}));
 await page.goto(fixture.base+'/retro/');await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 const bytes=Buffer.from([0x80,0x37,0x12,0x40,1,2,3,4,5,6]);
 await page.locator('#romPicker').setInputFiles({name:'Family_Fixture.z64',mimeType:'application/octet-stream',buffer:bytes});
 await page.locator('#confirmLocal').click();
 await page.locator('#favoriteGame').click();
 await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent.includes('saved for offline play'),null,{timeout:10000});
 await page.reload();
 await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 const saved=await page.evaluate(async()=>{
  const {RetroLibrary}=await import('/retro/library.mjs');
  let fetches=0;const library=new RetroLibrary({offlineCheck:()=>true,fetchImpl:()=>{fetches++;throw Error('Unexpected network');}});
  const games=await library.listCached(),game=games[0],blob=await library.getBlob(game);
  return {count:games.length,bytes:Array.from(new Uint8Array(await blob.arrayBuffer())),favorite:library.favorites().includes(game.id),core:await library.getSetting('fixtureCore:'+game.core),fetches};
 });
 assert.equal(saved.count,1);assert.deepEqual(saved.bytes,Array.from(bytes));assert.equal(saved.favorite,true);assert.equal(saved.core,true);assert.equal(saved.fetches,0);
 await page.locator('[data-game-id]').last().click();await page.locator('#removeGame').click();
 await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent.includes('Downloaded ROM removed'));
 await page.reload();await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 assert.equal(await page.evaluate(async()=>{const {RetroLibrary}=await import('/retro/library.mjs');return (await new RetroLibrary().listCached()).length;}),0);
 assert.deepEqual(errors,[]);console.log('PASS Favorite click persists ROM and core, reload reads local bytes without network, manual removal stays removed');
}finally{await context.close();await browser.close();await fixture.close();}
