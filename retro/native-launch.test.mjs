import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeBridge,supportedNativeGame,selectEngine,transferNative} from './native-launch.mjs';
const game={system:'n64',title:'Fixture',fileName:'fixture.z64',size:200000,sha256:'a'.repeat(64)};
const bridge={available:()=>true};
const connection={bridge,token:'test'};
test('browser stays browser without the Android bridge',()=>assert.equal(selectEngine({game}),'browser'));
test('native selection, forced browser, rooms and unsupported consoles',()=>{
 assert.equal(selectEngine({game,connection}),'native');
 assert.equal(selectEngine({game,connection,forceBrowser:true}),'browser');
 assert.equal(selectEngine({game,connection,room:true}),'browser');
 assert.equal(selectEngine({game,connection,mode:'browser'}),'browser');
 assert.equal(selectEngine({game:{...game,system:'nes'},connection}),'browser');
 assert.equal(selectEngine({game,connection:{bridge:{available:()=>false},token:'x'},mode:'native'}),'unavailable');
 assert.equal(supportedNativeGame({...game,fileName:'game.7z'}),false);
});
test('bridge origin and token gate',()=>{
 const win={location:{origin:'https://to-shreds.github.io',pathname:'/arcade/retro/index.html'},ArcadeNativeRetro:bridge};win.top={__arcadeNativeRetroToken:'key'};
 assert.equal(nativeBridge(win).token,'key');win.location.origin='https://example.com';assert.equal(nativeBridge(win),null);
});
test('bounded transfer, exact bytes, one launch and no cancel on success',async()=>{
 const data=Uint8Array.from({length:game.size},(_,i)=>i%251);const chunks=[];let launches=0,cancels=0;
 const b={begin:()=> 'id',append:(_,id,str)=>{assert.equal(id,'id');chunks.push(Buffer.from(str,'base64'));return true;},launch:()=>{launches++;return true;},cancel:()=>cancels++};
 const result=await transferNative({bridge:b,token:'test'},game,new Blob([data]));
 assert.equal(result.id,'id');assert.deepEqual(Buffer.concat(chunks),Buffer.from(data));assert.equal(launches,1);assert.equal(cancels,0);
});
test('failed append and cancelled transfer never launch',async()=>{
 let cancelled=0;const b={begin:()=> 'id',append:()=>false,launch:()=>assert.fail('launch after failure'),cancel:()=>cancelled++};
 await assert.rejects(transferNative({bridge:b,token:'test'},game,new Blob([new Uint8Array(game.size)])),/transfer failed/);assert.equal(cancelled,1);
 const controller=new AbortController();controller.abort();await assert.rejects(transferNative({bridge:b,token:'test'},game,new Blob([new Uint8Array(game.size)]),{signal:controller.signal}),{name:'AbortError'});
});
