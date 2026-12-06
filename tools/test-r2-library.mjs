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

test('large name-first library is alphabetical, searchable, paginated, and grounded by console',async()=>{
 const {libraryRows,pageRows,recommendationCatalog,resolveRecommendations}=await import('../retro/library-view.mjs');
 const groups=[['atari2600',535],['gbc',577],['n64',1],['nes',1047],['segaMD',884]];
 const remote=groups.flatMap(([system,count])=>Array.from({length:count},(_,i)=>({system,title:system+' Game '+(count-i),key:'ROMS/'+system+'/fixture-'+i+'.zip',version:'v1',endpoint:config.endpoint,size:4})));
 const all=libraryRows([],remote);assert.equal(all.length,3044);assert.equal(pageRows(all).rows.length,100);assert.equal(pageRows(all,30).rows.length,44);
 const nes=libraryRows([],remote,{system:'nes'});assert.equal(nes.length,1047);assert.equal(nes[0].title,'nes Game 1');assert.equal(nes.at(-1).title,'nes Game 1047');
 assert.equal(pageRows(nes,999).index,10);assert.equal(libraryRows([],remote,{system:'nes',query:'game 1047'}).length,1);
 assert.equal(libraryRows([],remote,{online:false}).length,0);assert.equal(libraryRows([],remote,{view:'favorites'}).length,0);
 const loaded={id:'loaded',system:'nes',title:nes[0].title,r2Key:nes[0].game.key,r2Endpoint:config.endpoint,r2Version:'v1'};
 assert.equal(libraryRows([loaded],remote).length,3044);assert.equal(libraryRows([loaded],remote,{view:'favorites',favorites:['loaded']}).length,1);
 const catalog=recommendationCatalog(all,'nes');assert.equal(catalog.count,1047);assert.equal(catalog.truncated,false);
 const context=JSON.parse(catalog.context);assert.equal(context.console,'Nintendo');assert.equal(context.entries.length,1047);
 assert.ok(!catalog.context.includes('ROMS/'));assert.ok(!catalog.context.includes(config.endpoint));assert.ok(!catalog.context.includes(config.token));
 const result=resolveRecommendations({summary:'Find',recommendations:[{id:1047,reason:'Test'}]},catalog);assert.equal(result.recommendations[0].row.title,'nes Game 1047');
 assert.throws(()=>resolveRecommendations({summary:'',recommendations:[{id:9999,reason:'bad'}]},catalog));
 assert.throws(()=>resolveRecommendations({summary:'',recommendations:[{id:1,reason:'a'},{id:1,reason:'b'}]},catalog));
 assert.equal(resolveRecommendations({summary:'No match',recommendations:[]},catalog).recommendations.length,0);
 const huge=recommendationCatalog(Array.from({length:2000},(_,i)=>({system:'nes',title:'Long '+i+' '+ 'x'.repeat(230)})),'nes');
 assert.ok(huge.truncated);assert.ok(huge.context.length<=100000);assert.equal(huge.count,JSON.parse(huge.context).entries.length);
});

test('recent private games survive a new library instance and use only exact available object versions',async()=>{
 const {RetroLibrary}=await import('../retro/library.mjs'),{libraryRows}=await import('../retro/library-view.mjs');
 const values=new Map(),localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
 const lib=new RetroLibrary({localStorage}),id='nes:'+'a'.repeat(64),localId='nes:'+'b'.repeat(64);
 const item={key:'ROMS/NES/Recent.zip',endpoint:config.endpoint,version:'v1',system:'nes',title:'Recent',size:4,etag:'abcd'};
 const game={id,system:'nes',title:'Recent',r2Endpoint:item.endpoint,r2Key:item.key,r2Version:item.version,token:'do-not-store-this'};
 lib.markPlayed(localId);lib.markPlayed(id,game);
 const reopened=new RetroLibrary({localStorage}),opts={view:'recent',recent:reopened.recent(),recentSources:reopened.recentSources()};
 assert.deepEqual(reopened.recent(),[id,localId]);assert.ok(!JSON.stringify([...values]).includes('do-not-store-this'));
 const local={id:localId,system:'nes',title:'Local'};
 const rows=libraryRows([local],[item],opts);assert.deepEqual(rows.map(x=>x.title),['Recent','Local']);assert.equal(rows[0].remote,true);
 assert.deepEqual(libraryRows([local],[{...item,version:'v2'},{...item,endpoint:'https://else.workers.dev'}],opts).map(x=>x.title),['Local']);
 assert.deepEqual(libraryRows([local],[item],{...opts,online:false}).map(x=>x.title),['Local']);
 assert.equal(libraryRows([game,local],[item],opts).length,2);assert.equal(libraryRows([game,local],[item],opts)[0].remote,false);
 assert.equal(libraryRows([local],[item],{...opts,query:'recent'}).length,1);
 for(let i=0;i<55;i++)lib.markPlayed('nes:'+String(i).padStart(64,'0'));
 assert.equal(lib.recent().length,50);assert.equal(Object.keys(lib.recentSources()).length,0);
});
