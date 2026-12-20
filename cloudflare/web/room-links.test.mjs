import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const get=(path,method='GET')=>worker.fetch(new Request('https://arcade.toshreds.com'+path,{method}),{
  ASSETS:{fetch:r=>new Response(new URL(r.url).pathname)}
});
test('short room redirects strip extra parameters and do not join on the server',async()=>{
  for(const method of ['GET','HEAD'])for(const code of ['123456','abC234','ZZZYYY']) {
    for(const suffix of ['','/','?game=other']){
      const r=await get('/'+code+suffix,method);
      assert.equal(r.status,302);
      assert.equal(r.headers.get('Location'),'https://arcade.toshreds.com/arcade/?join='+code.toUpperCase());
      assert.match(r.headers.get('Cache-Control'),/no-store/);
      assert.equal(await r.text(),'');
    }
  }
});
test('keep the hub, game paths and malformed URLs separate',async()=>{
  assert.equal((await get('/arcade')).headers.get('location'),'https://arcade.toshreds.com/arcade/');
  assert.equal(await (await get('/arcade/')).text(),'/arcade/index.html');
  assert.equal(await (await get('/arcade/chess/')).text(),'/arcade/chess/index.html');
  for(const path of ['/12345','/1234567','/123456/x','/ab%2F2'])assert.equal((await get(path)).status,404);
  assert.equal((await get('/ABC234','POST')).status,405);
});
