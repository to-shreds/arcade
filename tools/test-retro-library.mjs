#!/usr/bin/env node
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,readFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {RetroLibrary,Sha256,hashBlob,localGame,normalizeGame,validateManifest,validateCheatPack,filterGames,safeAssetUrl,gameId} from '../retro/library.mjs';
import {SYSTEMS,getSystem,systemForFile,coreCapability} from '../retro/systems.mjs';
import {buildLibrary} from './build-retro-library.mjs';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const bytes=Uint8Array.from([0x80,0x37,0x12,0x40,1,2,3,4]);
const game=(overrides={})=>normalizeGame({system:'n64',fileName:'Test_Game.z64',size:bytes.length,sha256:sha(bytes),url:'https://example.com/Test_Game.z64',...overrides});
class MemoryLibrary extends RetroLibrary {
  constructor(options={}){super({indexedDB:null,localStorage:null,...options});this.memory=new Map();}
  async read(store,id){return this.memory.get(`${store}:${id}`);}
  async write(store,value){this.memory.set(`${store}:${value.id}`,value);return value;}
  async remove(store,id){this.memory.delete(`${store}:${id}`);}
  async all(store){return [...this.memory.entries()].filter(([key])=>key.startsWith(`${store}:`)).map(([,value])=>value);}
}
async function withRoot(callback){const root=await mkdtemp(join(tmpdir(),'arcade-retro-'));try{return await callback(root);}finally{await rm(root,{recursive:true,force:true});}}

test('streaming SHA-256 agrees with Node for padding edges, large random input, and chunk boundaries',async()=>{
  for(const length of [0,1,3,55,56,57,63,64,65,119,120,127,128,255,1000,65537,2097169]){
    const input=randomBytes(length),expected=sha(input),hash=new Sha256();
    let at=0;while(at<input.length){const end=Math.min(input.length,at+1+((at*17)%153));hash.update(input.subarray(at,end));at=end;}
    assert.equal(hash.digest(),expected,`chunked ${length}`);assert.equal(hash.digest(),expected,'repeated digest');
    assert.equal(await hashBlob(new Blob([input])),expected,`blob ${length}`);
    assert.throws(()=>hash.update(new Uint8Array([1])),/completed/);
  }
  assert.equal(new Sha256().update(new TextEncoder().encode('abc')).digest(),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
test('systems use stable core identifiers and capability gates',()=>{
  assert.equal(getSystem('N64').core,'parallel_n64');
  assert.deepEqual(getSystem('N64').cores,['parallel_n64','mupen64plus_next']);
  assert.equal(game().core,'parallel_n64');
  assert.equal(game({core:'mupen64plus_next'}).core,'mupen64plus_next');
  assert.equal(getSystem('GameBoyColor').core,'gambatte');
  assert.equal(systemForFile('GAME.Z64').id,'n64');assert.equal(systemForFile('disk.zip'),null);
  assert.equal(coreCapability('psp','ppsspp',{webgl2:true}).supported,false);
  assert.equal(coreCapability('psp','ppsspp',{crossOriginIsolated:true,webgl2:false}).supported,false);
  assert.equal(coreCapability('dos','dosbox_pure',{crossOriginIsolated:true}).supported,true);
  assert.equal(coreCapability('n64','gambatte',{}).supported,false);
  assert.equal(SYSTEMS.length,14);
});
test('catalog validates identity, URLs, core, and player limits without trusting filenames',()=>{
  const valid=game();assert.equal(valid.id,`n64:${sha(bytes)}`);assert.equal(valid.title,'Test Game');assert.equal(valid.players,4);
  assert.throws(()=>game({id:'spoof'}),/ID/);assert.throws(()=>game({core:'gambatte'}),/core/);assert.throws(()=>game({players:5}),/players/);
  for(const url of ['javascript:alert(1)','data:application/octet-stream,x','file:///etc/passwd','http://example.com/x','https://u:p@example.com/x','https://127.0.0.1/x','https://10.1.1.1/x','https://[::1]/x','https://[fd00::1]/x','https://example.com/x#secret','https://example.com/a\\b'])assert.throws(()=>game({url}),undefined,url);
  assert.equal(safeAssetUrl('http://localhost:8787/rom',undefined,{allowLocal:true}),'http://localhost:8787/rom');
  assert.throws(()=>validateManifest({version:1,games:[valid,valid]}),/duplicate/);
  assert.throws(()=>validateManifest({version:2,games:[]}),/format/);
});
test('local file identity survives rename and differs for changed bytes or console',async()=>{
  const first=await localGame(new File([bytes],'First.z64'),'n64');assert.equal(first.core,'parallel_n64');
  const renamed=await localGame(new File([bytes],'Renamed.z64'),'n64');assert.equal(first.id,renamed.id);
  const changed=await localGame(new File([new Uint8Array([1,2,3])],'First.z64'),'n64');assert.notEqual(changed.id,first.id);
  assert.notEqual(gameId('nes',first.sha256),first.id);
  await assert.rejects(()=>localGame(new File(['version https://git-lfs.github.com/spec/v1\noid sha256:x'],'File.z64'),'n64'),/LFS/);
  await assert.rejects(()=>localGame(new File([bytes],'tracks.cue'),'psx'),/CUE/);
  await assert.rejects(()=>localGame(new File([bytes],'ambiguous.zip')),/Choose the console/);
});
test('downloads verify size/checksum and never replace a good cache with bad data',async()=>{
  let fetched=0;const library=new MemoryLibrary({fetchImpl:async()=>{fetched++;return new Response(bytes);}}),entry=game();
  const blob=await library.getBlob(entry,{cache:true});assert.equal(blob.size,bytes.length);assert.equal(fetched,1);assert.equal((await library.listCached()).length,1);
  await library.getBlob(entry);assert.equal(fetched,1,'cache hit verified without network');
  library.fetchImpl=async()=>new Response(new Uint8Array([1,2,3]));await library.removeCached(entry.id);
  await assert.rejects(()=>library.getBlob(entry,{cache:true}),/checksum/);assert.equal((await library.listCached()).length,0);
  library.fetchImpl=async()=>new Response(bytes,{headers:{'content-length':'9'}});await assert.rejects(()=>library.getBlob(entry),/size/);
  library.fetchImpl=async()=>new Response(new Uint8Array([...bytes,9]));await assert.rejects(()=>library.getBlob(entry),/larger/);
});
test('offline mode does not make external requests and corrupt caches fail closed',async()=>{
  const library=new MemoryLibrary({offlineCheck:()=>true,fetchImpl:()=>{throw new Error('Network must not run');}}),entry=game();
  await assert.rejects(()=>library.getBlob(entry),/not downloaded/);
  await library.write('roms',{id:entry.id,game:entry,blob:new Blob([bytes])});assert.equal((await library.getBlob(entry)).size,bytes.length);
  await library.write('roms',{id:entry.id,game:entry,blob:new Blob([new Uint8Array(bytes.length)])});await assert.rejects(()=>library.getBlob(entry),/not downloaded/);assert.equal(await library.read('roms',entry.id),undefined);
});
test('catalog refresh preserves last good catalogue on HTTP, JSON, and validation failures',async()=>{
  const entry=game(),library=new MemoryLibrary({fetchImpl:async()=>Response.json({version:1,games:[entry]})});
  assert.equal((await library.refresh()).source,'network');
  let requests=0;library.fetchImpl=()=>{requests++;throw Error('Retired catalog');};
  const saved=await library.refresh({cacheOnly:true});assert.equal(requests,0);assert.equal(saved.warning,'');assert.equal(saved.games[0].id,entry.id);
  for(const response of [new Response('',{status:503}),new Response('{broken'),Response.json({version:1,games:[{...entry,sha256:'bad'}]})]){
    library.fetchImpl=async()=>response;const result=await library.refresh();assert.equal(result.source,'cache');assert.equal(result.games[0].id,entry.id);assert(result.warning);
  }
  library.offlineCheck=()=>true;library.fetchImpl=()=>{throw Error('Must not fetch');};assert.equal((await library.refresh()).games.length,1);
});
test('favorites, recent history, and filters intersect without altering original data',()=>{
  const library=new MemoryLibrary(),a=game({title:'A'}),b=game({fileName:'B.z64',title:'B',sha256:'b'.repeat(64)});
  library.toggleFavorite(a.id);library.markPlayed(a.id);library.markPlayed(b.id);library.markPlayed(a.id);
  assert.deepEqual(library.recent(),[a.id,b.id]);
  assert.deepEqual(filterGames([a,b],{view:'favorites',favorites:library.favorites()}).map(x=>x.title),['A']);
  assert.deepEqual(filterGames([a,b],{view:'favorites',favorites:library.favorites(),query:'B'}),[]);
  assert.deepEqual(filterGames([a,b],{view:'recent',recent:[b.id,a.id]}).map(x=>x.title),['B','A']);
  assert.throws(()=>library.setPreference('__proto__',{}),/Invalid/);
});
test('save slots are separated by ROM and core; exports detect wrong ROM and corruption',async()=>{
  const library=new MemoryLibrary(),entry=game(),state=randomBytes(1027);
  await library.putSave(entry,entry.core,1,state,{label:'Before cheats'});
  assert.deepEqual(Buffer.from((await library.getSave(entry,entry.core,1)).data),state);
  assert.equal(await library.getSave(entry,'mupen64plus_next',1),null);
  const file=await library.exportSave(entry,entry.core,1);await library.importSave(entry,entry.core,2,file);
  assert.equal((await library.listSaves(entry,entry.core)).length,2);
  const changed=game({sha256:'a'.repeat(64)});await assert.rejects(()=>library.importSave(changed,changed.core,1,file),/different ROM/);
  const corrupt=new Blob([file.slice(0,-1),new Uint8Array([state.at(-1)^1])]);await assert.rejects(()=>library.importSave(entry,entry.core,1,corrupt),/checksum/);
  assert.deepEqual(Buffer.from((await library.getSave(entry,entry.core,1)).data),state,'original save remains intact');
});
test('save imports cannot overwrite in-game RAM with a state or a state with RAM',async()=>{
  const library=new MemoryLibrary(),entry=game(),state=randomBytes(37),ram=randomBytes(23);
  await library.putSave(entry,entry.core,'slot1',state);await library.putSave(entry,entry.core,'ram',ram);
  const stateFile=await library.exportSave(entry,entry.core,'slot1'),ramFile=await library.exportSave(entry,entry.core,'ram');
  await assert.rejects(()=>library.importSave(entry,entry.core,'ram',stateFile),/In-game saves and emulator states/);
  await assert.rejects(()=>library.importSave(entry,entry.core,'slot1',ramFile),/In-game saves and emulator states/);
  assert.deepEqual(Buffer.from((await library.getSave(entry,entry.core,'ram')).data),ram,'existing RAM is preserved');
  assert.deepEqual(Buffer.from((await library.getSave(entry,entry.core,'slot1')).data),state,'existing state is preserved');
  await library.importSave(entry,entry.core,'slot2',stateFile);assert.deepEqual(Buffer.from((await library.getSave(entry,entry.core,'slot2')).data),state,'states can move between state slots');
});
test('cheat packs require the exact ROM, optional core match, and start disabled',()=>{
  const entry=game(),pack={version:1,system:'n64',sha256:entry.sha256,cheats:[{name:'Custom test',code:'80000000 0001',format:'GameShark'}]};
  assert.equal(validateCheatPack(pack,entry)[0].enabled,false);
  assert.throws(()=>validateCheatPack({...pack,sha256:'a'.repeat(64)},entry),/exact ROM/);
  assert.throws(()=>validateCheatPack({...pack,core:'mupen64plus_next'},entry),/exact ROM/);
  assert.throws(()=>validateCheatPack({...pack,cheats:[{name:'x',code:'<script>bad</script>'}]},entry),/invalid/);
});
test('indexer creates exact hashes, encoded URLs, metadata and external large-game records',()=>withRoot(async root=>{
  await mkdir(join(root,'N64'));await writeFile(join(root,'N64','Test (USA).z64'),bytes);
  await writeFile(join(root,'N64','Test (USA).z64.json'),JSON.stringify({title:'Family Game',players:4,region:'USA',revision:'1.0'}));
  await writeFile(join(root,'external-games.json'),JSON.stringify({version:1,games:[{system:'psx',fileName:'Big.chd',size:300*1024*1024,sha256:'c'.repeat(64),url:'https://example.com/Big.chd'}]}));
  const manifest=await buildLibrary({root,ref:'abc123',generatedAt:'2026-12-02T00:00:00Z'});
  assert.equal(manifest.games.length,2);const entry=manifest.games.find(g=>g.system==='n64');assert.equal(entry.sha256,sha(bytes));assert.equal(entry.title,'Family Game');assert.equal(entry.region,'USA');assert.equal(entry.players,4);assert.equal(entry.url,'https://raw.githubusercontent.com/to-shreds/Misc/abc123/ROMs/N64/Test%20(USA).z64');
  assert.equal(manifest.games.find(g=>g.system==='psx').size,300*1024*1024);
}));
test('indexer rejects pointer files, symlink escapes, and mismatched metadata instead of publishing partial index',()=>withRoot(async root=>{
  await mkdir(join(root,'N64'));const path=join(root,'N64','Game.z64');await writeFile(path,'version https://git-lfs.github.com/spec/v1\noid sha256:abc');
  await assert.rejects(()=>buildLibrary({root}),/LFS pointer/);
  await writeFile(path,bytes);await writeFile(`${path}.json`,JSON.stringify({sha256:'f'.repeat(64)}));await assert.rejects(()=>buildLibrary({root}),/checksum/);
  await rm(`${path}.json`);await symlink('/etc/passwd',join(root,'N64','escape.z64'));await assert.rejects(()=>buildLibrary({root}),/symbolic/);
}));
test('indexer deduplicates identical ROM bytes and preserves a useful warning',()=>withRoot(async root=>{
  await mkdir(join(root,'N64'));await writeFile(join(root,'N64','A.z64'),bytes);await writeFile(join(root,'N64','B.z64'),bytes);
  const manifest=await buildLibrary({root});assert.equal(manifest.games.length,1);assert.match(manifest.warnings[0],/Duplicate ROM/);
}));
