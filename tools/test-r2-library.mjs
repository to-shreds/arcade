import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeConfig,listCollection,downloadObject,privateRomSystem} from '../retro/r2-library.mjs';
const config={endpoint:'https://arcade.test.workers.dev',token:'a'.repeat(40)};
const item={key:'Comics/Series/A #1.cbz',size:4,etag:'abcd',version:'v1'};
const internet=()=>true;
test('private catalog pages, auth headers and no credential in URL',async()=>{
 let calls=0;
 const result=await listCollection(config,'comics',{canUseInternet:internet,fetchImpl:async(url,init)=>{
  assert.equal(init.headers.Authorization,'Bearer '+config.token);assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');assert.ok(!url.includes(config.token));
  assert.equal(new URL(url).searchParams.get('cursor'),calls?'next':null);
  return Response.json({version:1,objects:calls++?[]:[item],cursor:calls===1?'next':null});
 }});
 assert.equal(calls,2);assert.deepEqual(result,[{...item,endpoint:config.endpoint}]);
});
test('stream size and etag checks',async()=>{
 const record={...item,endpoint:config.endpoint};let progress=0;
 const download=(body,etag='"abcd"')=>downloadObject(config,record,{canUseInternet:internet,onProgress:n=>progress=n,fetchImpl:async(url,init)=>{
  assert.equal(new URL(url).searchParams.get('key'),item.key);assert.equal(init.headers['If-Match'],'"abcd"');
  return new Response(new Uint8Array(body),{headers:{etag,'content-length':'4'}});
 }});
 assert.equal((await download([1,2,3,4])).size,4);assert.equal(progress,4);
 await assert.rejects(download([1,2,3]),/Incomplete/);await assert.rejects(download([1,2,3,4,5]),/exceeded/);
 await assert.rejects(download([1,2,3,4],'"different"'),/changed/);
});
test('offline and invalid endpoints fail before network',async()=>{
 assert.throws(()=>normalizeConfig({...config,endpoint:'http://arcade.test.workers.dev'}));
 await assert.rejects(listCollection(config,'roms',{canUseInternet:()=>false,fetchImpl:()=>assert.fail('network')}),/offline/);
});

test('chunked private downloads do not require Content-Length but still validate size',async()=>{
 const record={...item,endpoint:config.endpoint};
 const download=body=>downloadObject(config,record,{canUseInternet:internet,fetchImpl:async()=>new Response(new Uint8Array(body),{headers:{etag:'"abcd"'}})});
 assert.equal((await download([1,2,3,4])).size,4);
 await assert.rejects(download([1,2,3]),/Incomplete/);
 await assert.rejects(download([1,2,3,4,5]),/exceeded/);
});

test('any nonempty key works without application length or character restrictions',async()=>{
 for(const token of ['a','short','password!@#$%',' leading and trailing ','café 🔑','a'.repeat(512),'!'.repeat(1024)]){
  const input={...config,token};
  assert.equal(normalizeConfig(input).token,token);
  await listCollection(input,'roms',{canUseInternet:internet,fetchImpl:async(url,init)=>{
   const expected=/^[A-Za-z0-9_-]+$/.test(token)?'Bearer '+token:'ArcadeKey '+Buffer.from(token,'utf8').toString('base64');
   assert.equal(init.headers.Authorization,expected);
   assert.equal(new URL(url).searchParams.has('token'),false);
   return Response.json({version:1,objects:[],cursor:null});
  }});
 }
 assert.throws(()=>normalizeConfig({...config,token:''}),/Enter your read-only access key/);
});

test('mixed-case ROM paths and legacy roots retain original keys and console classification',async()=>{
 const groups=[['ROMS/Atari',535,'zip','atari2600'],['ROMS/GBC',577,'zip','gbc'],['ROMS/N64',1,'z64','n64'],['ROMS/NES',1047,'zip','nes'],['Sega ROMS',884,'zip','segaMD']];
 const expected=groups.flatMap(([dir,n,ext,id])=>Array.from({length:n},(_,i)=>({key:dir+'/fixture-'+i+'.'+ext,size:4,etag:'abcd',version:'v1',id})));
 const entries=expected.map(({id,...o})=>o);let reads=0;
 const result=await listCollection(config,'roms',{canUseInternet:internet,fetchImpl:async(url,init)=>{
  const start=Number(new URL(url).searchParams.get('cursor')||0),end=start+250;reads++;
  return Response.json({version:1,objects:entries.slice(start,end),cursor:end<entries.length?String(end):null});
 }});
 assert.equal(reads,13);assert.equal(result.length,3044);
 for(let i=0;i<result.length;i++){assert.equal(result[i].key,expected[i].key);assert.equal(privateRomSystem(result[i].key)?.id,expected[i].id);}
 const sega=result.find(x=>x.key==='Sega ROMS/fixture-0.zip');
 const blob=await downloadObject(config,sega,{canUseInternet:internet,fetchImpl:async(url,init)=>{
  assert.equal(new URL(url).searchParams.get('key'),sega.key);assert.equal(init.headers['If-Match'],'"abcd"');
  return new Response(new Uint8Array([1,2,3,4]),{headers:{etag:'"abcd"','content-length':'4'}});
 }});
 assert.equal(blob.size,4);
 assert.equal(privateRomSystem('ROMS/Atari 2600 ROMS/game.ZIP')?.id,'atari2600');
 assert.equal(privateRomSystem('ROMs/Sega/game.md')?.id,'segaMD');
 for(const key of ['Media/a.zip','Other/Sega ROMS/a.zip','ROMS/NES/game.cfg','ROMS/N64/../game.z64','Sega ROMS/.hidden.zip','ROMs/flat.z64']){
  assert.equal(privateRomSystem(key),null);
  await assert.rejects(listCollection(config,'roms',{canUseInternet:internet,fetchImpl:async()=>Response.json({version:1,objects:[{...item,key}],cursor:null})}),/invalid file metadata/);
 }
});
