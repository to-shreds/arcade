import {test} from 'node:test';
import assert from 'node:assert/strict';
import {retryDownload} from './library-download.mjs';
const origin='https://arcade.toshreds.com';
const headers={Origin:origin,Authorization:'Bearer arcdev1_'+'0'.repeat(64),'Content-Type':'application/json'};
const item={key:'ROMS/N64/demo.z64',version:'v1',etag:'abc',action:'file'};
const post=(body={},extra={})=>new Request(origin+'/api/arcade/library-download',{method:'POST',headers:{...headers,...extra},body:JSON.stringify({...item,...body})});
test('versioned read with no declared length',async()=>{
 const r=await retryDownload(post(),async(url,options)=>{
  assert.equal(new URL(url).searchParams.get('version'),'v1');
  assert.equal(options.headers['If-Match'],'"abc"');
  assert.equal(options.headers.Authorization,headers.Authorization);
  assert.equal(options.redirect,'manual');
  return new Response('demo',{headers:{ETag:'"abc"'}});
 });
 assert.equal(await r.text(),'demo');
 assert.match(r.headers.get('Cache-Control'),/no-store/);
});
test('reject invalid requests before upstream',async()=>{
 for(const [req,status] of [[post({key:'../bad'}),400],[post({action:'list'}),400],[post({key:'x'.repeat(9000)}),413],[post({},{Origin:'https://example.org'}),403],[post({},{Authorization:'bad'}),401]])assert.equal((await retryDownload(req,()=>{throw Error()})).status,status);
});
test('respect upstream denials and version checks',async()=>{
 assert.equal((await retryDownload(post(),()=>Response.redirect("https://example.org"))).status,502);
 for(const status of [401,403,404,412])assert.equal((await retryDownload(post(),()=>new Response(null,{status}))).status,status);
 assert.equal((await retryDownload(post(),()=>new Response('wrong'))).status,412);
});
