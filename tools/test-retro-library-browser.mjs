#!/usr/bin/env node
import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const fixture=await startStaticFixture();
const browser=await chromium.launch(browserLaunchOptions);
const context=await browser.newContext();
const errors=[];
try{
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/retro-library-storage-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>Retro storage fixture</title><p>Native storage verification</p>'}));
  await page.goto(`${fixture.base}/retro-library-storage-fixture`);
  const first=await page.evaluate(async()=>{
    const {RetroLibrary,localGame}=await import('/retro/library.mjs');
    const library=new RetroLibrary({fetchImpl:()=>{throw Error('Unexpected network');}});
    const file=new File([new Uint8Array([0x80,0x37,0x12,0x40,2,4,6,8])],'Native_Test.z64');
    const game=await localGame(file,'n64');
    await library.cacheGame(game,file);library.toggleFavorite(game.id);library.markPlayed(game.id);
    const state=Uint8Array.from({length:65537},(_,index)=>(index*19+7)%256);
    await library.putSave(game,game.core,1,state,{label:'Before cheats'});
    const exported=await library.exportSave(game,game.core,1);
    await library.importSave(game,game.core,2,exported);
    await library.putSetting(`cheats:${game.id}`,[{id:'custom',name:'Custom',code:'80000000 0001',enabled:false}]);
    return {id:game.id,sha256:game.sha256,cached:(await library.listCached()).length,saves:(await library.listSaves(game,game.core)).length};
  });
  assert.equal(first.cached,1);assert.equal(first.saves,2);
  await page.reload();
  const restored=await page.evaluate(async()=>{
    const {RetroLibrary}=await import('/retro/library.mjs');
    let fetches=0;const library=new RetroLibrary({offlineCheck:()=>true,fetchImpl:()=>{fetches++;throw Error('Unexpected network');}});
    const game=(await library.listCached())[0];
    const blob=await library.getBlob(game),save=await library.getSave(game,game.core,1),slots=await library.listSaves(game,game.core);
    // Test an actual alternate core without serializing a full save on failure.
    const otherCore=game.core==='parallel_n64'?'mupen64plus_next':'parallel_n64';
    const isolated=(await library.getSave(game,otherCore,1))===null;
    const favorites=library.favorites(),recent=library.recent(),cheats=await library.getSetting(`cheats:${game.id}`);
    await library.removeCached(game.id);
    return {id:game.id,size:blob.size,stateSize:save.data.length,valid:Array.from(save.data).every((value,index)=>value===(index*19+7)%256),slots:slots.length,isolated,favorites,recent,cheats:cheats.length,fetches,cachedAfter:(await library.listCached()).length,savesAfter:(await library.listSaves(game,game.core)).length};
  });
  assert.equal(restored.id,first.id);assert.equal(restored.size,8);assert.equal(restored.stateSize,65537);assert.equal(restored.valid,true);assert.equal(restored.slots,2);assert.equal(restored.isolated,true);assert.deepEqual(restored.favorites,[first.id]);assert.deepEqual(restored.recent,[first.id]);assert.equal(restored.cheats,1);assert.equal(restored.fetches,0);assert.equal(restored.cachedAfter,0);assert.equal(restored.savesAfter,2);
  assert.deepEqual(errors,[]);
  console.log('PASS native IndexedDB ROM cache, save slots, portable import/export, core isolation, preferences, page reload, offline zero-network, and cache deletion preserving saves');
}finally{await context.close();await browser.close();await fixture.close();}
