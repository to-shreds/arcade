import assert from 'node:assert/strict';
import test from 'node:test';
import {runRetroLiveSmoke} from './test-retro-live.mjs';

const ORIGIN='https://to-shreds.github.io';
const CAPS={ok:true,maxPlayers:4,maxDevices:8,relayConfigured:false};
const json=(status,value,origin=ORIGIN)=>new Response(JSON.stringify(value),{status,headers:{'access-control-allow-origin':origin,'content-type':'application/json'}});
const html=status=>new Response('<html>Deployment unavailable</html>',{status});
const captures=()=>({calls:[],waits:[],logs:[]});
async function run(trace,responder){
  return runRetroLiveSmoke({base:'https://fixture.invalid',fetcher:async(url,init)=>{trace.calls.push({path:new URL(url).pathname,method:init.method,body:init.body&&JSON.parse(init.body)});return responder(url,init);},wait:async ms=>{trace.waits.push(ms);},log:message=>trace.logs.push(message)});
}

test('capability propagation recovers before the first mutation, which is never retried',async()=>{
  const trace=captures();let reads=0;
  const result=await run(trace,(_url,init)=>{
    if(init.method==='POST')return json(503,{ok:false});
    reads++;
    if(reads===1)return html(404);
    if(reads===2)return html(503);
    if(reads===3)throw new Error('Network detail must not be logged');
    if(reads===4)return json(502,{ok:false});
    return json(200,CAPS);
  });
  assert.equal(result.ok,false);
  assert.deepEqual(trace.waits,[1000,2000,4000,8000]);
  assert.deepEqual(trace.calls.map(call=>call.method),['GET','GET','GET','GET','GET','POST']);
  assert(trace.calls.slice(0,-1).every(call=>call.path==='/api/retro/capabilities'));
  assert.equal(trace.calls.at(-1).path,'/api/retro/rooms');
  assert(!trace.logs.join('\n').includes('Network detail'));
});

for(const failure of ['404','503','network'])test(`capability ${failure} exhaustion is bounded and performs no mutation`,async()=>{
  const trace=captures();
  const result=await run(trace,()=>{if(failure==='network')throw new Error('secret network diagnostics');return html(Number(failure));});
  assert.equal(result.ok,false);assert.equal(result.created,false);
  assert.equal(trace.calls.length,7);
  assert(trace.calls.every(call=>call.method==='GET'&&call.path==='/api/retro/capabilities'));
  assert.deepEqual(trace.waits,[1000,2000,4000,8000,8000,8000]);
  assert(!trace.logs.join('\n').includes('secret network diagnostics'));
});

for(const status of [400,401,403,429])test(`capability HTTP ${status} fails immediately`,async()=>{
  for(const response of [()=>html(status),()=>json(status,{ok:false})]){
    const trace=captures(),result=await run(trace,response);
    assert.equal(result.ok,false);assert.equal(trace.calls.length,1);assert.deepEqual(trace.waits,[]);
  }
});

test('successful HTTP status does not relax capability shape, JSON, or CORS assertions',async()=>{
  for(const response of [()=>html(200),()=>json(200,{...CAPS,maxPlayers:2}),()=>json(200,CAPS,'https://wrong.invalid')]){
    const trace=captures(),result=await run(trace,response);
    assert.equal(result.ok,false);assert.equal(trace.calls.length,1);assert.deepEqual(trace.waits,[]);
  }
});

test('a failed guest mutation is not retried and the created host room is still cleaned up',async()=>{
  const trace=captures(),code='ABCDEF',token='a'.repeat(48),invite='b'.repeat(48),memberId='host-fixture';
  const result=await run(trace,(url,init)=>{
    const path=new URL(url).pathname,body=init.body&&JSON.parse(init.body);
    if(path.endsWith('/capabilities'))return json(200,CAPS);
    if(path==='/api/retro/rooms')return json(200,{ok:true,token,memberId,room:{code,invite,slots:[memberId,memberId,null,null],allowRelay:false}});
    if(path.endsWith('/join'))return json(body.invite?503:403,{ok:false});
    if(path.endsWith('/actions')&&body.type==='lock')return json(401,{ok:false});
    if(path.endsWith('/actions')&&body.type==='leave')return json(200,{ok:true});
    if(path.endsWith('/state'))return json(410,{ok:false});
    throw new Error('Unexpected fixture request');
  });
  assert.equal(result.ok,false);assert.equal(result.created,true);assert.equal(result.hostCleanup,'ended');assert.equal(result.closedVerified,true);
  assert.deepEqual(trace.waits,[]);
  assert.equal(trace.calls.filter(call=>call.path.endsWith('/join')&&call.body.invite).length,1);
  assert.equal(trace.calls.filter(call=>call.body?.type==='leave').length,1);
  for(const sensitive of [code,token,invite,memberId])assert(!trace.logs.join('\n').includes(sensitive));
});
