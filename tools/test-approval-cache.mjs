import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../sw.js',import.meta.url),'utf8');
function worker(mode='online',network=async()=>new Response('fresh')){
 const calls={network:[],cached:[]},scope='https://arcade.test/arcade/';
 const context=vm.createContext({URL,Request,Response,Headers,AbortController,setTimeout,clearTimeout,console,Map,Set,Uint8Array,
  self:{registration:{scope},location:{origin:'https://arcade.test'},addEventListener(){}},
  fetch:async(request,options)=>{calls.network.push({url:request.url,cache:options.cache});return network(request,options);},
  fixtureMode:mode,fixtureCached:async(request,strict)=>{calls.cached.push({url:request.url,strict});return new Response('cached');}
 });
 vm.runInContext(source+'\nclientNetworkMode=async()=>fixtureMode;bindShellIframeMode=async()=>"";cacheFirst=fixtureCached;globalThis.route=handleFetch;',context);
 return {calls,request:async(path,requestMode='cors',method='GET')=>context.route({request:{url:scope+path,mode:requestMode,method},clientId:'fixture'})};
}

test('online legacy approval page and script bypass an obsolete snapshot',async()=>{
 const w=worker();for(const path of ['retro/pair.html','retro/pair-page.mjs?revision=1'])assert.equal(await(await w.request(path)).text(),'fresh');
 assert.equal(w.calls.cached.length,0);assert.equal(w.calls.network.length,2);assert.ok(w.calls.network.every(call=>call.cache==='no-store'));
 assert.equal(await(await w.request('retro/app.mjs')).text(),'cached');assert.equal(w.calls.cached.length,1);assert.equal(w.calls.network.length,2);
});

test('strict offline and Nearby retain their zero-network rule for approval',async()=>{
 for(const mode of ['offline','nearby']){
  const w=worker(mode);assert.equal(await(await w.request('retro/pair.html','navigate')).text(),'cached');assert.equal(w.calls.network.length,0);assert.equal(w.calls.cached[0].strict,true);
 }
});

test('failed online approval load reports failure instead of reviving an obsolete form',async()=>{
 for(const network of [async()=>new Response('missing',{status:404}),async()=>{throw Error('offline');}]){
  const w=worker('online',network),response=await w.request('retro/pair.html','navigate');assert.equal(response.status,503);assert.match(await response.text(),/reopen this QR link/);assert.equal(w.calls.cached.length,0);
 }
});
