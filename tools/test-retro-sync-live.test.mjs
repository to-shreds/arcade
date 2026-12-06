import assert from 'node:assert/strict';
import test from 'node:test';
import {runRetroSyncLiveSmoke} from './test-retro-sync-live.mjs';

const ORIGIN='https://to-shreds.github.io';
const CODE='ABCDEF',HOST='a'.repeat(48),GUEST='b'.repeat(48),INVITE='c'.repeat(48);
const MANIFEST={protocol:1,runtime:'4.2.3',core:'fceumm',romHash:'0'.repeat(64),configurationHash:'1'.repeat(64)};
const json=(status,value,origin=ORIGIN)=>new Response(JSON.stringify(value),{status,headers:{'access-control-allow-origin':origin,'content-type':'application/json'}});

function fixture({fault}={}){
  const calls=[],logs=[],waits=[];
  let created=false,ended=false,joined=false,slots=['host-fixture',null,null,null];
  const room=token=>({code:CODE,hostId:'host-fixture',mode:'sync',sync:MANIFEST,streaming:false,allowRelay:false,locked:false,game:{system:'nes',players:2},slots:[...slots],members:[{id:'host-fixture'},...(joined?[{id:'guest-fixture'}]:[])],...(token===HOST?{invite:INVITE}:{})});
  const fetcher=async(url,init)=>{
    const path=new URL(url).pathname,body=init.body&&JSON.parse(init.body),token=(init.headers.Authorization||'').replace(/^Bearer /,'');
    const call={path,body,token,method:init.method};calls.push(call);
    function normal(){
      if(path==='/api/retro/capabilities')return json(200,{ok:true,netplayProtocol:1});
      if(path==='/api/retro/rooms'){
        assert.equal(created,false,'creation must never be retried');created=true;
        return json(200,{ok:true,token:HOST,memberId:'host-fixture',room:room(HOST)});
      }
      if(path.endsWith('/join')){
        if(body.netplayProtocol!==1)return json(409,{ok:false});
        joined=true;return json(200,{ok:true,token:GUEST,memberId:'guest-fixture',room:room(GUEST)});
      }
      if(path.endsWith('/actions')){
        if(body.type==='leave'){
          if(token===GUEST){joined=false;slots=slots.map(id=>id==='guest-fixture'?null:id);}
          else if(token===HOST){ended=true;joined=false;}
          else throw Error('Unknown fixture cleanup credential');
          return json(200,{ok:true});
        }
        if(token!==HOST)return json(403,{ok:false});
        if(body.type==='assign'){slots[body.port]=body.memberId;return json(200,{ok:true,room:room(token)});}
      }
      if(path.endsWith('/state'))return ended?json(410,{ok:false}):json(200,{ok:true,room:room(token)});
      throw Error('Unexpected fixture request');
    }
    const overridden=await fault?.({...call,normal,room});
    return overridden||normal();
  };
  return {calls,logs,waits,run:()=>runRetroSyncLiveSmoke({base:'https://fixture.invalid',fetcher,log:message=>logs.push(message),wait:async ms=>waits.push(ms)})};
}
function noLeaks(f){for(const secret of [CODE,HOST,GUEST,INVITE,'host-fixture','guest-fixture'])assert(!f.logs.join('\n').includes(secret));}

test('deployed sync lifecycle uses one direct-only room and cleans up both memberships',async()=>{
  const f=fixture(),result=await f.run();assert.deepEqual(result,{ok:true,created:true,guestCleanup:'left',hostCleanup:'ended',closedVerified:true});
  const creation=f.calls.find(call=>call.path==='/api/retro/rooms');assert.equal(creation.body.mode,'sync');assert.equal(creation.body.allowRelay,false);assert.deepEqual(creation.body.sync,MANIFEST);assert.equal(creation.body.game.system,'nes');
  assert.equal(f.calls.filter(call=>call.path==='/api/retro/rooms').length,1);
  assert.deepEqual(f.calls.filter(call=>call.path.endsWith('/join')).map(call=>call.body.netplayProtocol),[undefined,1]);
  assert.deepEqual(f.calls.filter(call=>call.body?.type==='leave').map(call=>call.token),[GUEST,HOST]);
  assert(f.calls.every(call=>!/(?:ice|ws|rom)/.test(call.path)));assert.deepEqual(f.waits,[]);noLeaks(f);
});

test('a guest response regression still removes guest and host without retrying mutations',async()=>{
  const f=fixture({fault:async({path,body,normal})=>{
    if(path.endsWith('/join')&&body.netplayProtocol===1){const response=normal(),value=await response.json();value.room.sync={...MANIFEST,runtime:'wrong'};return json(200,value);}
  }});
  const result=await f.run();assert.equal(result.ok,false);assert.equal(result.guestCleanup,'left');assert.equal(result.hostCleanup,'ended');assert.equal(result.closedVerified,true);
  assert.equal(f.calls.filter(call=>call.path.endsWith('/join')&&call.body.netplayProtocol===1).length,1);assert.deepEqual(f.calls.filter(call=>call.body?.type==='leave').map(call=>call.token),[GUEST,HOST]);noLeaks(f);
});

test('failed guest cleanup cannot prevent host cleanup or expose failure details',async()=>{
  const f=fixture({fault:({body,token})=>{if(body?.type==='leave'&&token===GUEST)throw Error('secret transport diagnostics');}}),result=await f.run();
  assert.equal(result.ok,false);assert.equal(result.guestCleanup,'failed');assert.equal(result.hostCleanup,'ended');assert.equal(result.closedVerified,true);
  assert.equal(f.calls.filter(call=>call.body?.type==='leave'&&call.token===HOST).length,1);assert(!f.logs.join('\n').includes('secret transport diagnostics'));noLeaks(f);
});

test('legacy clients unexpectedly accepted by a bad deployment are also cleaned up',async()=>{
  const f=fixture({fault:({path,body,normal})=>{
    if(path.endsWith('/join')&&body.netplayProtocol===undefined){body.netplayProtocol=1;return normal();}
  }}),result=await f.run();assert.equal(result.ok,false);assert.equal(result.guestCleanup,'left');assert.equal(result.hostCleanup,'ended');assert.equal(result.closedVerified,true);assert.equal(f.calls.filter(call=>call.path.endsWith('/join')).length,1);noLeaks(f);
});

test('a malformed guest response cannot cause cleanup of a different room',async()=>{
  const f=fixture({fault:async({path,body,normal})=>{
    if(path.endsWith('/join')&&body.netplayProtocol===1){const response=normal(),value=await response.json();value.room.code='ZZZZZZ';return json(200,value);}
  }}),result=await f.run();assert.equal(result.ok,false);assert.equal(result.hostCleanup,'ended');assert(f.calls.every(call=>!call.path.includes('ZZZZZZ')));noLeaks(f);
});

test('capability propagation retries reads only, then creates exactly once',async()=>{
  let reads=0;
  const f=fixture({fault:({path})=>{if(path.endsWith('/capabilities')&&++reads<3)return json(200,{ok:true});}}),result=await f.run();
  assert.equal(result.ok,true);assert.deepEqual(f.waits,[1000,2000]);assert.equal(f.calls.filter(call=>call.path==='/api/retro/rooms').length,1);noLeaks(f);
});

test('missing protocol exhausts a bounded read window and creates no room',async()=>{
  const f=fixture({fault:({path})=>{if(path.endsWith('/capabilities'))return json(200,{ok:true});}}),result=await f.run();
  assert.equal(result.ok,false);assert.equal(result.created,false);assert.equal(f.calls.length,7);assert(f.calls.every(call=>call.method==='GET'));assert.deepEqual(f.waits,[1000,2000,4000,8000,8000,8000]);noLeaks(f);
});

test('creation errors are never retried and a bad origin performs no network request',async()=>{
  const f=fixture({fault:({path})=>{if(path==='/api/retro/rooms')return json(503,{ok:false});}}),result=await f.run();assert.equal(result.ok,false);assert.equal(result.created,false);assert.equal(f.calls.filter(call=>call.method==='POST').length,1);assert.deepEqual(f.waits,[]);noLeaks(f);
  let calls=0;const invalid=await runRetroSyncLiveSmoke({base:'https://user:password@fixture.invalid/',fetcher:()=>{calls++;},log:()=>{}});assert.equal(invalid.ok,false);assert.equal(calls,0);
});
