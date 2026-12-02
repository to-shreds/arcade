#!/usr/bin/env node
// Exercises actual IndexedDB and runtime code with small deterministic CDN
// response fixtures. This does not claim that synthetic core bytes can emulate.
import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const fixture=await startStaticFixture(),browser=await chromium.launch(browserLaunchOptions),context=await browser.newContext(),errors=[];
try{
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/retro-runtime-storage-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>Retro runtime storage fixture</title>'}));
  await page.goto(`${fixture.base}/retro-runtime-storage-fixture`);
  const first=await page.evaluate(async()=>{
    const {RetroLibrary,hashBlob}=await import('/retro/library.mjs');
    const {downloadConsole,cachedConsole,releaseConsoleAssets}=await import('/retro/runtime.mjs');
    const {EMULATOR_VERSION,DEFAULT_CORE_BASE}=await import('/retro/emulator.mjs');
    const library=new RetroLibrary(),requests=[],nativeFetch=fetch;
    const key=file=>`runtime:${EMULATOR_VERSION}:${file}`;
    globalThis.fetch=async(url,options={})=>{
      if(!String(url).startsWith(DEFAULT_CORE_BASE))throw Error('Unexpected runtime network origin');
      requests.push({file:String(url).slice(DEFAULT_CORE_BASE.length),credentials:options.credentials});
      return new Response(String(url).endsWith('.json')?'{}':new Uint8Array([0,97,115,109,1,2,3,4]),{headers:{'content-type':String(url).endsWith('.json')?'application/json':'application/octet-stream'}});
    };
    const summary=await downloadConsole(library,'mupen64plus_next',{canUseInternet:()=>true});
    const n64Requests=requests.splice(0),assets=await cachedConsole(library,'mupen64plus_next'),names=Object.keys(assets).sort();
    const blobSizes=await Promise.all(Object.values(assets).map(async url=>(await (await nativeFetch(url)).blob()).size));
    const firstUrl=Object.values(assets)[0];releaseConsoleAssets(assets);let revoked=false;try{await nativeFetch(firstUrl);}catch{revoked=true;}
    const wasm='cores/mupen64plus_next-wasm.data',saved=await library.getSetting(key(wasm));
    const invalid=[];
    for(const patch of [{file:'cores/fceumm-wasm.data'},{version:'wrong'},{sha256:'0'.repeat(64)},{blob:new Blob([]),sha256:await hashBlob(new Blob([]))}]){
      await library.putSetting(key(wasm),{...saved,...patch});invalid.push(await cachedConsole(library,'mupen64plus_next')===null);
    }
    await downloadConsole(library,'mupen64plus_next',{canUseInternet:()=>true});const repaired=requests.splice(0).map(x=>x.file);
    await downloadConsole(library,'ppsspp',{canUseInternet:()=>true});const pspRequests=requests.splice(0).map(x=>x.file);
    await downloadConsole(library,'dosbox_pure',{canUseInternet:()=>true});const dosRequests=requests.splice(0).map(x=>x.file);
    return {summary,n64Requests,names,blobSizes,revoked,invalid,repaired,pspRequests,dosRequests};
  });
  assert.deepEqual(first.n64Requests.map(x=>x.file),['cores/reports/mupen64plus_next.json','cores/mupen64plus_next-wasm.data','cores/mupen64plus_next-legacy-wasm.data']);
  assert(first.n64Requests.every(x=>x.credentials==='omit'));assert.equal(first.summary.files,3);
  assert.deepEqual(first.names,['mupen64plus_next-legacy-wasm.data','mupen64plus_next-wasm.data','mupen64plus_next.json']);assert(first.blobSizes.every(size=>size>0));assert(first.revoked);
  assert.deepEqual(first.invalid,[true,true,true,true]);assert.deepEqual(first.repaired,['cores/mupen64plus_next-wasm.data']);
  assert.deepEqual(first.pspRequests,['cores/reports/ppsspp.json','cores/ppsspp-thread-wasm.data','cores/ppsspp-assets.zip']);
  assert.deepEqual(first.dosRequests,['cores/reports/dosbox_pure.json','cores/dosbox_pure-thread-wasm.data','cores/dosbox_pure-thread-legacy-wasm.data']);
  await page.reload();
  const second=await page.evaluate(async()=>{
    const {RetroLibrary}=await import('/retro/library.mjs');const {downloadConsole,cachedConsole,releaseConsoleAssets}=await import('/retro/runtime.mjs');const {EMULATOR_VERSION}=await import('/retro/emulator.mjs');
    const library=new RetroLibrary(),key=file=>`runtime:${EMULATOR_VERSION}:${file}`;let fetches=0;
    globalThis.fetch=()=>{fetches++;throw Error('Unexpected offline fetch');};
    const restored=await cachedConsole(library,'mupen64plus_next');releaseConsoleAssets(restored);
    await downloadConsole(library,'mupen64plus_next',{canUseInternet:()=>false});
    await library.putSetting(key('cores/mupen64plus_next-legacy-wasm.data'),null);
    const missing=await cachedConsole(library,'mupen64plus_next');let offlineError='';try{await downloadConsole(library,'mupen64plus_next',{canUseInternet:()=>false});}catch(error){offlineError=error.message;}
    const controller=new AbortController();controller.abort();let abortName='';try{await downloadConsole(library,'fceumm',{signal:controller.signal,canUseInternet:()=>true});}catch(error){abortName=error.name;}
    let unknown='';try{await cachedConsole(library,'untrusted-core');}catch(error){unknown=error.message;}
    return {restored:restored&&Object.keys(restored).length,missing,offlineError,abortName,fetches,unknown};
  });
  assert.equal(second.restored,3);assert.equal(second.missing,null);assert.match(second.offlineError,/Connect to the internet/);assert.equal(second.abortName,'AbortError');assert.equal(second.fetches,0);assert.match(second.unknown,/Unknown emulator core/);
  const failures=await page.evaluate(async()=>{
    const {RetroLibrary}=await import('/retro/library.mjs');const {downloadConsole,cachedConsole}=await import('/retro/runtime.mjs');
    const library=new RetroLibrary(),messages=[];let fetches=0,mode='json';
    globalThis.fetch=async url=>{fetches++;if(mode==='json')return new Response('not json');if(mode==='http')return new Response('Unavailable',{status:503});if(String(url).endsWith('.json'))return new Response('{}');return new Response('<html>Unexpected page</html>',{headers:{'content-type':'text/html'}});};
    for(const next of ['json','http','html']){mode=next;try{await downloadConsole(library,'fceumm',{canUseInternet:()=>true});}catch(error){messages.push(error.message);}}
    const invalid=await cachedConsole(library,'fceumm');fetches=0;mode='html';
    let stopped='';try{await downloadConsole(library,'nestopia',{canUseInternet:()=>fetches<1});}catch(error){stopped=error.message;}
    return {messages,invalid,stopped,fetches};
  });
  assert.match(failures.messages[0],/report is invalid/);assert.match(failures.messages[1],/503/);assert.match(failures.messages[2],/webpage/);assert.equal(failures.invalid,null);assert.match(failures.stopped,/Connect to the internet/);assert.equal(failures.fetches,1,'network mode is rechecked before each runtime asset');
  assert.deepEqual(errors,[]);
  console.log('PASS Retro runtime native IndexedDB and reload, stable asset maps including PSP/DOS, checksums and record identity, corrupt-only retry, object URL release, offline zero fetch, cancellation, and invalid CDN responses');
}finally{await context.close();await browser.close();await fixture.close();}
