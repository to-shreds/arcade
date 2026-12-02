import test from 'node:test';
import assert from 'node:assert/strict';
import { RetroRoomClient, normalizeInput, parseRetroInvite } from './rooms.mjs';
const EMPTY = () => ({ buttons: Array(16).fill(0), axes: Array(4).fill(0) });
const roomState = () => ({ code:'ABCDEF',version:1,hostId:'host',me:'host',game:{id:'test',system:'n64',players:4},slots:['host','guest',null,null],members:[{id:'host',connected:true},{id:'guest',connected:true},{id:'spectator',connected:true}],quality:{height:480,fps:60,bitrate:2500000,adaptive:true},allowRelay:false,streaming:true });

test('private invitation parsing requires complete code and key, with hash kept out of query', async () => {
  const key = 'a'.repeat(48);
  assert.deepEqual(parseRetroInvite('https://arcade.example/retro/#retro=ABCDEF.'+key),{code:'ABCDEF',invite:key});
  assert.deepEqual(parseRetroInvite('abcdef.'+key),{code:'ABCDEF',invite:key});
  assert.equal(parseRetroInvite('ABCDEF'),null);
  assert.equal(parseRetroInvite('https://example.com/?retro=ABCDEF.'+key),null);
  assert.equal(parseRetroInvite('ABCDEF.'+'a'.repeat(47)),null);
  const client=new RetroRoomClient();client.closed=false;client.memberId='host';client.room={...roomState(),invite:key};
  assert.equal(new URL(client.inviteUrl('https://arcade.example/retro/')).search,'');
  client._end('done');
});
test('controller snapshots validate finite bounded arrays',()=>{
  assert.equal(normalizeInput({buttons:Array(17).fill(0),axes:[]}),null);
  assert.equal(normalizeInput({buttons:[NaN],axes:[]}),null);
  assert.equal(normalizeInput({buttons:['1'],axes:[]}),null);
  const input=normalizeInput({buttons:[2,-1],axes:[2,-4]});assert.deepEqual(input.buttons.slice(0,2),[1,0]);assert.deepEqual(input.axes.slice(0,2),[1,-1]);
});
test('host ignores spoofed ports, replay, malformed inputs, and spectator control',()=>{
  const events=[],client=new RetroRoomClient({onInput:(port,input)=>events.push({port,input})});client.closed=false;client.memberId='host';client.room=roomState();
  const entry={lastReceived:new Map(),inputTimes:[]};client.peers.set('guest',entry);
  const data={close(){}};client._bindData('guest',entry,data);
  const send=value=>data.onmessage({data:JSON.stringify(value)}),base={type:'input',port:1,sequence:1,...EMPTY()};base.buttons[0]=1;
  send(base);assert.equal(events.length,1);assert.equal(events[0].port,1);assert.equal(events[0].input.buttons[0],1);
  send({...base,port:0,sequence:2});send({...base,sequence:0});send({...base,buttons:['1'],sequence:3});send({...base,type:'cheat',sequence:4});assert.equal(events.length,1);
  const previous=client.room;client._setRoom({...previous,version:2,slots:['host',null,null,null]});assert.equal(events.at(-1).input.buttons[0],0);
  send({...base,sequence:5});assert.equal(events.length,2);
  client._end('done');
});
test('disconnect and input timeout release all held buttons',()=>{
  const events=[],client=new RetroRoomClient({onInput:(port,input)=>events.push({port,input})});client.closed=false;client.memberId='host';client.room=roomState();
  client.remoteInput.set(1,{memberId:'guest',at:performance.now()-1000});client._tick();assert.equal(events.length,1);assert.deepEqual(events[0].input,EMPTY());assert.equal(client.remoteInput.size,0);
  client.remoteInput.set(1,{memberId:'guest',at:performance.now()});client._releasePeerInputs('guest');assert.equal(events.length,2);client._end('done');
});
test('Nearby guard prevents creation, join, credentials, and control requests',async()=>{
  let calls=0;const original=globalThis.fetch;globalThis.fetch=async()=>{calls++;throw Error('must not fetch');};
  const client=new RetroRoomClient({canUseInternet:()=>false});
  try{await assert.rejects(client.host({}),/Disconnect Nearby/);await assert.rejects(client.join({code:'ABCDEF',invite:'a'.repeat(48)}),/Disconnect Nearby/);await assert.rejects(client._request('/api/retro/rooms',{}),/Disconnect Nearby/);assert.equal(calls,0);}finally{globalThis.fetch=original;await client.destroy();}
});
test('guest can send only assigned slots; queue drops do not accumulate',()=>{
  const sent=[],client=new RetroRoomClient();client.closed=false;client.memberId='guest';client.room=roomState();const data={readyState:'open',bufferedAmount:0,send:text=>sent.push(JSON.parse(text)),close(){}};client.peers.set('host',{data});
  assert.equal(client.sendInput(0,EMPTY()),false);assert.equal(client.sendInput(1,EMPTY()),true);assert.equal(sent.length,1);
  data.bufferedAmount=20000;assert.equal(client.sendInput(1,EMPTY()),false);assert.equal(sent.length,1);
  data.bufferedAmount=0;client.releaseInputs();assert.equal(sent.length,2);assert.deepEqual(sent[1].buttons,EMPTY().buttons);client._end('done');
});

test('leaving while host creation is pending aborts request and rejects late activation',async()=>{
  const original=globalThis.fetch;let signal;
  globalThis.fetch=(_url,opts)=>{signal=opts.signal;return new Promise((_resolve,reject)=>{opts.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')));});};
  const client=new RetroRoomClient({canUseInternet:()=>true});
  try{
    const pending=client.host({game:{title:'Test'},stream:{getVideoTracks:()=>[{}]}});
    while(!signal) await new Promise(resolve=>setImmediate(resolve));
    await client.leave();
    await assert.rejects(pending,/cancelled/);assert.equal(signal.aborted,true);assert.equal(client.closed,true);assert.equal(client.room,null);
  }finally{globalThis.fetch=original;await client.destroy();}
});
