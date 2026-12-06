import test from 'node:test';
import assert from 'node:assert/strict';
import {RetroNetplay,createSyncConfiguration,syncManifest,verifySyncConfiguration,sha256} from './netplay.mjs';

const game = {core:'fceumm',sha256:'a'.repeat(64)};
const config = createSyncConfiguration({core:'fceumm',fileName:'original.nes',coreOptions:{region:'NTSC'}});
const manifest = await syncManifest(game,config);
const zero = () => Array(24).fill(0);

class Engine {
  capabilities = {netplay:true};
  frame = 0;
  count = 0;
  value = 7;
  trace = [];
  loadCount = 0;
  saveState() {
    const bytes = new Uint8Array(8),view = new DataView(bytes.buffer);
    view.setUint32(0,this.count); view.setUint32(4,this.value);
    return bytes;
  }
  loadState(bytes) {
    const view = new DataView(new Uint8Array(bytes).buffer);
    this.count = view.getUint32(0); this.value = view.getUint32(4); this.loadCount++;
  }
  netplayStateHash() { return sha256(this.saveState()); }
  netplayState() { return this.saveState(); }
  async loadNetplayState(bytes,frame=0) { this.loadState(bytes);this.resetNetplayFrame(frame); }
  resetNetplayFrame(n) { this.frame=n; this.trace=[]; }
  startNetplay(callbacks) { this.callbacks=callbacks; }
  stopNetplay() { this.callbacks=null; }
  tick() {
    if (!this.callbacks) return false;
    const inputs = this.callbacks.beforeFrame({frame:this.frame});
    if (!inputs) return false;
    this.trace.push(structuredClone(inputs));
    let sum=0;
    for(let p=0;p<4;p++) for(let i=0;i<24;i++) sum += inputs[p][i]*(1+p*24+i);
    this.value = (Math.imul(this.value,1664525)+1013904223+sum)>>>0;
    this.count++; this.frame++;
    this.callbacks.onFrame({frame:this.frame});
    return true;
  }
}

async function setup({delay=0}={}) {
  const state={mode:'sync',sync:manifest,hostId:'host',slots:['host','guest',null,null],members:[{id:'host',connected:true},{id:'guest',connected:true}],game:{system:'nes'}};
  const events=[],messages=[],engines={host:new Engine(),guest:new Engine()},clients={},sessions={},lastAt=new Map();
  let time=0;
  for (const id of ['host','guest']) {
    clients[id]={room:state,memberId:id,isHost:id==='host',blocked:false,isDataOpen:()=>true,sendData(to,message) {
      if(this.blocked) return false;
      const key=id+to, at=Math.max(time+delay+(time%4),lastAt.get(key)||0);
      lastAt.set(key,at);
      messages.push({id,to,message:structuredClone(message),at});
      return true;
    }};
    sessions[id]=new RetroNetplay({room:clients[id],emulator:engines[id],configuration:config,onStatus:info=>events.push({id,...info})});
  }
  await sessions.host.start(); await sessions.guest.start();
  for(const session of Object.values(sessions)) { clearInterval(session.timer); session.timer=null; }
  const tick=async({host=true,guest=true}={})=>{
    time++;
    const due=messages.filter(m=>m.at<=time);
    for(const m of due) messages.splice(messages.indexOf(m),1);
    for(const m of due) sessions[m.to].receive(m.id,m.message);
    sessions.host._pump(); sessions.guest._pump();
    if(host)engines.host.tick(); if(guest)engines.guest.tick();
    await new Promise(resolve=>setImmediate(resolve));
  };
  const until=async(predicate,max=4000)=>{for(let i=0;i<max&&!predicate();i++)await tick();assert(predicate(),JSON.stringify({host:sessions.host.phase,hframe:sessions.host.nextFrame,guest:sessions.guest.phase,gframe:sessions.guest.nextFrame,status:events.slice(-4)}));};
  return {state,events,messages,engines,clients,sessions,tick,until,close(){Object.values(sessions).forEach(s=>s.destroy());}};
}

test('configuration fingerprint requires exact ROM, pinned runtime, core, and bounded console settings',async()=>{
  assert.deepEqual(await verifySyncConfiguration(config,manifest),config);
  const reordered=createSyncConfiguration({...config,coreOptions:{z:'last',a:'first'}});
  assert.deepEqual(Object.keys(reordered.coreOptions),['a','z']);
  await assert.rejects(verifySyncConfiguration({...config,legacy:true},manifest),/did not match/);
  await assert.rejects(verifySyncConfiguration(config,{...manifest,runtime:'next'}),/different/);
  await assert.rejects(syncManifest({...game,sha256:'short'},config),/Verify/);
  assert.throws(()=>createSyncConfiguration({...config,coreOptions:{a:1}}),/option/);
  assert.throws(()=>createSyncConfiguration({...config,fileName:'../game.nes'}),/filename/);
  assert.throws(()=>createSyncConfiguration({...config,coreOptions:JSON.parse('{"__proto__":"bad"}')}),/option/);
  assert.throws(()=>createSyncConfiguration({...config,coreOptions:Object.fromEntries(Array.from({length:100},(_,i)=>['key'+i,'中'.repeat(160)]))}),/Too many/);
});

test('independent engines stay identical through delayed inputs, slow guest scheduling, and checkpoint barriers',async()=>{
  const h=await setup({delay:3});
  try {
    const a=zero(),b=zero();a[8]=1;b[7]=1;b[18]=12000;
    h.sessions.host.setInput(0,a);h.sessions.guest.setInput(1,b);
    for(let i=0;i<5000&&h.sessions.guest.nextFrame<240;i++)await h.tick({guest:i%3!==0});
    assert(h.sessions.guest.nextFrame>=240);
    const hostTrace=h.engines.host.trace,guestTrace=h.engines.guest.trace;
    assert.deepEqual(hostTrace.slice(0,240),guestTrace.slice(0,240));
    assert(hostTrace.some(frame=>frame[0][8]===1&&frame[1][7]===1&&frame[1][18]===12000));
    assert(!h.events.some(e=>e.type==='error'),JSON.stringify(h.events));
    assert(h.messages.every(m=>!('rom' in m.message)&&!('stream' in m.message)));
  } finally {h.close();}
});

test('guest cannot control another slot, rewrite an accepted frame, or flood unbounded future inputs',async()=>{
  const h=await setup();
  try {
    await h.until(()=>h.sessions.host.phase==='running'&&h.sessions.guest.phase==='running');
    const s=h.sessions.host,frame=s.nextFrame+10,values=zero(); values[0]=1;
    s.receive('guest',{type:'input',epoch:s.epoch,frame,ports:[{port:0,values}]});
    assert.equal(s.inputs.get(frame),undefined);
    s.receive('guest',{type:'input',epoch:s.epoch,frame,ports:[{port:1,values}]});
    const original=structuredClone(s.inputs.get(frame).get('guest'));
    s.receive('guest',{type:'input',epoch:s.epoch,frame,ports:[{port:1,values:zero()}]});
    assert.deepEqual(s.inputs.get(frame).get('guest'),original);
    s.receive('guest',{type:'input',epoch:s.epoch,frame:frame+10000,ports:[{port:1,values}]});
    assert.equal(s.inputs.has(frame+10000),false);
    s.receive('guest',{type:'input',epoch:'old',frame:frame+1,ports:[{port:1,values}]});
    assert.equal(s.inputs.has(frame+1),false);
  } finally {h.close();}
});

test('backpressure and missing remote input stall without advancing or losing a canonical frame',async()=>{
  const h=await setup();
  try {
    await h.until(()=>h.sessions.host.phase==='running'&&h.sessions.guest.phase==='running');
    h.clients.host.blocked=true;
    const frame=h.sessions.host.nextFrame;
    for(let i=0;i<30;i++)await h.tick();
    assert.equal(h.sessions.host.nextFrame,frame);
    h.clients.host.blocked=false;
    await h.until(()=>h.sessions.host.nextFrame>frame+20&&h.sessions.guest.nextFrame>frame+20);
    assert.deepEqual(h.engines.host.trace.slice(0,frame+20),h.engines.guest.trace.slice(0,frame+20));
  } finally {h.close();}
});

test('different game handshake is rejected before accepting controller input or game state',async()=>{
  const h=await setup();
  try {
    h.sessions.host.ready.delete('guest');
    h.sessions.host.receive('guest',{type:'hello',manifest:{...manifest,romHash:'b'.repeat(64)}});
    assert.equal(h.sessions.host.ready.has('guest'),false);
    assert(h.messages.some(m=>m.message.type==='reject'));
  } finally {h.close();}
});

test('malformed or corrupt checkpoint is rejected before calling native state restoration',async()=>{
  const h=await setup();
  try {
    const guest=h.sessions.guest,loads=h.engines.guest.loadCount;
    guest.receive('host',{type:'state-begin',epoch:'a'.repeat(24),size:1e9,hash:'b'.repeat(64),stateHash:'b'.repeat(64),configurationHash:manifest.configurationHash,delay:3});
    assert.equal(guest.phase,'failed');assert.equal(h.engines.guest.loadCount,loads);
    guest.receive('host',{type:'state-begin',epoch:'c'.repeat(24),size:8,hash:'b'.repeat(64),stateHash:'b'.repeat(64),configurationHash:manifest.configurationHash,delay:3});
    guest.receive('host',{type:'state-chunk',epoch:'c'.repeat(24),index:0,data:btoa('\0'.repeat(8))});
    await new Promise(resolve=>setTimeout(resolve,5));
    assert.equal(guest.phase,'failed');assert.equal(h.engines.guest.loadCount,loads);
  } finally {h.close();}
});

test('periodic comparison detects divergent emulator state and pauses every player',async()=>{
  const h=await setup();
  try {
    await h.until(()=>h.sessions.guest.nextFrame>80);
    h.engines.guest.value^=0xffff;
    await h.until(()=>h.sessions.host.phase==='failed'&&h.sessions.guest.phase==='failed');
    assert(h.events.some(e=>/no longer match/.test(e.message)));
    const frames=[h.engines.host.frame,h.engines.guest.frame];
    for(let i=0;i<20;i++)await h.tick();
    assert.deepEqual([h.engines.host.frame,h.engines.guest.frame],frames);
    await h.sessions.host.resynchronize();
    await h.until(()=>h.sessions.guest.nextFrame>20&&h.sessions.host.phase==='running');
    assert.deepEqual(h.engines.host.trace.slice(0,20),h.engines.guest.trace.slice(0,20));
  } finally {h.close();}
});

test('a disconnected assigned player pauses; removing their assignment permits a fresh epoch',async()=>{
  const h=await setup();
  try {
    await h.until(()=>h.sessions.guest.nextFrame>10);
    h.clients.host.isDataOpen=()=>false;
    h.state.members[1].connected=false;
    h.sessions.host.peerState('guest','closed');h.sessions.host.updateRoom(h.state);
    const count=h.engines.host.count;
    for(let i=0;i<10;i++)await h.tick({guest:false});
    assert.equal(h.engines.host.count,count);assert.equal(h.sessions.host.phase,'waiting');
    h.state.slots[1]=null;h.sessions.host.updateRoom(h.state);
    await h.until(()=>h.engines.host.count>count+10);
  } finally {h.close();}
});

test('sequence gaps fail closed and a timed-out peer cannot leave held inputs running',async()=>{
  const h=await setup();
  try {
    await h.until(()=>h.sessions.guest.phase==='running');
    const guest=h.sessions.guest;
    guest.receive('host',{type:'frame',epoch:guest.epoch,frame:guest.receivedFrame+2,inputs:Array.from({length:4},zero)});
    assert.equal(guest.phase,'failed');
    h.sessions.host.lastProgress=performance.now()-21000;h.sessions.host._pump();
    assert.equal(h.sessions.host.phase,'failed');
    assert(h.sessions.host.localInputs.every(values=>values.every(v=>v===0)));
  } finally {h.close();}
});

test('destroy cancels pending state verification and releases buffers without saving guest progress',async()=>{
  const h=await setup();
  const guest=h.sessions.guest;
  guest.destroy();
  await h.tick();
  assert.equal(guest.closed,true);assert.equal(guest.phase,'closed');assert.equal(h.engines.guest.callbacks,null);
  assert.equal(guest.pending.size,0);assert.equal(guest.transfers.size,0);assert.equal(guest.incoming,null);
  h.close();
});

test('unchanged room updates after readiness do not restart the running epoch',async()=>{
  const h=await setup();
  try {
    await h.until(()=>h.sessions.guest.nextFrame>10);
    const epoch=h.sessions.host.epoch;
    h.sessions.host.updateRoom(h.state);
    await h.tick();
    assert.equal(h.sessions.host.epoch,epoch);
  } finally {h.close();}
});
