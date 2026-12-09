#!/usr/bin/env node
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const fixture=await startStaticFixture(),browser=await chromium.launch(browserLaunchOptions);
const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
let mode='pending',claims=0;
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const pendingKey='arcade.content-storage.pending.v1',configKey='arcade.content-storage.v1';
const status=()=>page.locator('[role=status]');
try{
 await context.route(fixture.base+'/auth-fixture.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><main id="settings"></main><script type="module">import {mountStorageSettings} from "/retro/r2-library.mjs";mountStorageSettings(document.querySelector("main"),{canUseInternet:()=>true,onChange:()=>window.connectedCount=(window.connectedCount||0)+1});document.querySelector("details").open=true;window.fixtureReady=true;</script>'}));
 await context.route('https://r2-webdav.jonathanjablon.workers.dev/__arcade_library/v1/device-claim',async route=>{
  claims++;const {secret}=route.request().postDataJSON();
  const code=mode==='pending'?404:mode==='revoked'?403:200;
  await route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(code===200?{token:'arcdev1_'+secret,deviceId:createHash('sha256').update(secret).digest('hex')}:{error:'fixture'})});
 });
 const open=async()=>{await page.goto(fixture.base+'/auth-fixture.html');await page.waitForFunction(()=>window.fixtureReady&&!document.querySelector('#connectStoragePhone').disabled);};
 const start=async()=>{await page.locator('#connectStoragePhone').click();await page.waitForFunction(()=>!document.querySelector('a[target="_blank"]').hidden);};
 await open();await start();await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('Waiting for approval'));
 const first=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),pendingKey),link=await page.getByRole('link',{name:'Open approval page',exact:true}).getAttribute('href');
 assert.equal(new URL(link).searchParams.get('challenge'),first.challenge);assert.ok(!link.includes(first.secret));assert.ok(claims>0);
 await page.reload();await page.waitForFunction(()=>!document.querySelector('a[target="_blank"]').hidden);
 assert.equal(await page.getByRole('link',{name:'Open approval page',exact:true}).getAttribute('href'),link,'Reload keeps the same approval');
 mode='approved';await page.getByRole('button',{name:'Check connection now'}).click();await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('Connected. Your library'));
 assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),null);
 assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).token,configKey),'arcdev1_'+first.secret);
 console.log('PASS start, pending poll, trusted QR URL, reload restoration, and successful claim');

 // Preserve actual IndexedDB ROM and save bytes through cancellation and revocation.
 await page.evaluate(async()=>{const {RetroLibrary}=await import('/retro/library.mjs');const lib=new RetroLibrary(),file=new File([new Uint8Array([0x80,0x37,0x12,0x40,1,2,3,4])],'Family.z64'),game=await lib.localGame(file,'n64');await lib.cacheGame(game,file);await lib.putSave(game,game.core,'ram',new Uint8Array([3,1,4]));window.fixtureGame=game;localStorage.setItem('fixture.other-save','keep');});
 mode='pending';await start();await page.getByRole('button',{name:'Cancel connection'}).click();assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),null);
 await page.reload();await page.waitForFunction(()=>window.fixtureReady&&!document.querySelector('#connectStoragePhone').disabled);assert.equal(await page.getByRole('link',{name:'Open approval page',exact:true}).isVisible(),false);
 await start();mode='revoked';await page.getByRole('button',{name:'Check connection now'}).click();await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('was revoked'));
 assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),null);assert.equal(await page.evaluate(key=>Boolean(localStorage.getItem(key)),configKey),true,'Revoked new request leaves prior authorization alone');
 const readPreserved=()=>page.evaluate(async()=>{const {RetroLibrary}=await import('/retro/library.mjs'),lib=new RetroLibrary(),games=await lib.listCached(),game=games[0];return {count:games.length,rom:Array.from(new Uint8Array(await(await lib.getBlob(game)).arrayBuffer())),save:Array.from((await lib.getSave(game,game.core,'ram')).data),other:localStorage.getItem('fixture.other-save')};});
 const expected={count:1,rom:[0x80,0x37,0x12,0x40,1,2,3,4],save:[3,1,4],other:'keep'};assert.deepEqual(await readPreserved(),expected);
 const rejected=await page.evaluate(async()=>{const {readConfig,requestLibrary}=await import('/retro/r2-library.mjs');try{await requestLibrary(readConfig(),'list',{collection:'roms'},{canUseInternet:()=>true,fetchImpl:async()=>new Response('revoked',{status:401})});return '';}catch(error){return error.message;}});
 assert.match(rejected,/needs authorization/);assert.equal(await page.evaluate(key=>localStorage.getItem(key),configKey),null);assert.deepEqual(await readPreserved(),expected);
 console.log('PASS cancellation and revoked approval preserve existing authorization, ROM bytes, and save bytes');

 mode='pending';await start();const beforeReturn=await page.getByRole('link',{name:'Open approval page',exact:true}).getAttribute('href');
 await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
 assert.ok(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey));
 mode='approved';await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('Connected. Your library'));
 assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),null);assert.ok(beforeReturn);
 console.log('PASS a suspended page resumes the same pending connection');

 mode='pending';await start();await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('blocked');}}}));
 await page.getByRole('button',{name:'Copy approval link'}).click();assert.equal(await page.getByRole('textbox',{name:'Approval link'}).isVisible(),true);assert.equal(await page.getByRole('textbox',{name:'Approval link'}).inputValue(),await page.getByRole('link',{name:'Open approval page',exact:true}).getAttribute('href'));
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>window.fixtureCopied=value}}));
 await page.getByRole('button',{name:'Copy approval link'}).click();await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('link copied'));assert.equal(await page.evaluate(()=>window.fixtureCopied),await page.getByRole('link',{name:'Open approval page',exact:true}).getAttribute('href'));
 console.log('PASS native-friendly copy action and blocked-clipboard fallback');

 let obsoleteModuleRequests=0;
 await context.route(fixture.base+'/retro/storage-pairing.mjs',route=>{obsoleteModuleRequests++;return route.fulfill({contentType:'text/javascript',body:'export const DEFAULT_PRIVATE_ENDPOINT="https://fixture.workers.dev";'});});
 await context.route('https://jon-apps-index.vercel.app/devices?**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><h1>Approval fixture</h1>'}));
 const challenge='a'.repeat(64);await page.goto(fixture.base+'/retro/pair.html#challenge='+challenge);await page.waitForURL('https://jon-apps-index.vercel.app/devices?**');
 assert.equal(new URL(page.url()).searchParams.get('challenge'),challenge);assert.equal(new URL(page.url()).searchParams.get('name'),'Arcade device');
 await page.goto(fixture.base+'/retro/pair.html#challenge=invalid');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('missing or invalid'));assert.equal(new URL(page.url()).origin,new URL(fixture.base).origin);
 assert.equal(obsoleteModuleRequests,0,'Legacy bridge is independent of incompatible cached pairing modules');
 assert.deepEqual(errors,[]);console.log('PASS legacy QR challenge bridge and invalid-code rejection; no page errors');
}finally{await context.close();await browser.close();await fixture.close();}
