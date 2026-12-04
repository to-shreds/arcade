import test from 'node:test';
import assert from 'node:assert/strict';
import { RetroRoomClient, normalizeInput, parseRetroInvite, normalizeSyncManifest, NETPLAY_PROTOCOL, MAX_NETPLAY_MESSAGE_BYTES, MAX_NETPLAY_BUFFER_BYTES, nextStreamQuality, streamQualityFeedback } from './rooms.mjs';
const EMPTY = () => ({ buttons: Array(16).fill(0), axes: Array(4).fill(0) });
const roomState = () => ({ code:'ABCDEF',version:1,hostId:'host',me:'host',game:{id:'test',system:'n64',players:4},slots:['host','guest',null,null],members:[{id:'host',connected:true},{id:'guest',connected:true},{id:'spectator',connected:true}],quality:{height:480,fps:60,bitrate:2500000,adaptive:true},allowRelay:false,streaming:true });
const syncManifest = () => ({ protocol:NETPLAY_PROTOCOL,runtime:'4.2.3',core:'fceumm',romHash:'a'.repeat(64),configurationHash:'b'.repeat(64) });
const syncState = () => ({ ...roomState(),mode:'sync',sync:syncManifest(),game:{id:'nes-test',title:'NES fixture',system:'nes',players:4},streaming:false });
function syncClient({memberId='host',...options}={}) {
  const client=new RetroRoomClient(options);client.closed=false;client.memberId=memberId;client.room=syncState();return client;
}
function channel() { return { readyState:'open',bufferedAmount:0,sent:[],send(value){this.sent.push(value);},close(){this.readyState='closed';} }; }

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

test('sync manifests validate exact runtime, console, and hashes and discard private fields',()=>{
  const manifest=syncManifest();
  assert.deepEqual(normalizeSyncManifest({...manifest,romHash:'A'.repeat(64),token:'private',romUrl:'https://private.example/game'},'nes'),manifest);
  for(const changed of [{protocol:2},{runtime:'latest'},{core:'unknown'},{romHash:'a'.repeat(63)},{configurationHash:false},{romHash:{toString:()=>manifest.romHash}}]) assert.equal(normalizeSyncManifest({...manifest,...changed},'nes'),null);
  assert.equal(normalizeSyncManifest(manifest,'n64'),null);
  assert.equal(normalizeSyncManifest({...manifest,core:'mupen64plus_next'},'n64'),null);
});

test('sync creation needs no video, preserves the manifest, and defaults old creation to streaming',async()=>{
  const client=new RetroRoomClient(),requests=[];
  client._request=async(path,body)=>{requests.push({path,body});return{room:syncState(),memberId:'host',token:'c'.repeat(48)};};
  client._start=result=>{client.room=result.room;};
  await client.host({mode:'sync',sync:{...syncManifest(),token:'do-not-send'},game:syncState().game,stream:null});
  assert.equal(requests[0].body.mode,'sync');assert.deepEqual(requests[0].body.sync,syncManifest());assert.equal(client.stream,null);
  await assert.rejects(client.host({game:syncState().game}),/video stream/);
  await assert.rejects(client.host({mode:'automatic',game:syncState().game}),/streaming or synchronized/);
  client.room=null;await client.destroy();
});

test('old room service cannot silently turn sync into streaming; created membership is removed',async()=>{
  const client=new RetroRoomClient(),requests=[];
  client._request=async(path,body,token)=>{requests.push({path,body,token});return{room:roomState(),memberId:'host',token:'c'.repeat(48)};};
  await assert.rejects(client.host({mode:'sync',sync:syncManifest(),game:syncState().game}),/does not support/);
  assert.equal(requests.length,2);assert.equal(requests[1].path,'/api/retro/rooms/ABCDEF/actions');assert.equal(requests[1].body.type,'leave');assert.equal(requests[1].token,'c'.repeat(48));assert.equal(client.room,null);assert.equal(client.closed,true);
  await client.destroy();
});

test('new clients advertise their netplay protocol when joining',async()=>{
  const client=new RetroRoomClient(),requests=[];
  client._request=async(path,body)=>{requests.push({path,body});return{room:syncState(),memberId:'guest',token:'d'.repeat(48)};};client._start=result=>{client.room=result.room;};
  await client.join({code:'ABCDEF',invite:'a'.repeat(48)});assert.equal(requests[0].body.netplayProtocol,NETPLAY_PROTOCOL);
  client.room=null;await client.destroy();
});

test('reliable sync delivery is bidirectional and bound to current authenticated peers',()=>{
  const received=[],states=[],client=syncClient({onData:(id,value)=>received.push({id,value}),onPeerState:(id,state)=>states.push({id,state})});
  const entry={},data=channel();client.peers.set('guest',entry);client._bindSyncData('guest',entry,data);
  assert.equal(client.isDataOpen('guest'),true);assert.deepEqual(states,[{id:'guest',state:'open'}]);
  data.onmessage({data:JSON.stringify({type:'ready',epoch:1})});assert.deepEqual(received,[{id:'guest',value:{type:'ready',epoch:1}}]);
  assert.equal(client.sendData('guest',{type:'frame',frame:1}),true);assert.equal(data.sent.length,1);
  const oldMessage=data.onmessage,newData=channel();client._bindSyncData('guest',entry,newData);oldMessage({data:'{"type":"stale"}'});assert.equal(received.length,1);
  client.room.members.find(m=>m.id==='guest').connected=false;newData.onmessage({data:'{"type":"disconnected"}'});assert.equal(received.length,1);assert.equal(client.isDataOpen('guest'),false);assert.equal(client.sendData('guest',{type:'frame'}),false);
  client._end('done');
  const guest=syncClient({memberId:'guest',onData:(id,value)=>received.push({id,value})}),hostData=channel(),hostEntry={};guest.peers.set('host',hostEntry);guest._bindSyncData('host',hostEntry,hostData);hostData.onmessage({data:'{"type":"frame","frame":3}'});assert.equal(received.at(-1).id,'host');
  const otherData=channel(),otherEntry={};guest.peers.set('spectator',otherEntry);guest._bindSyncData('spectator',otherEntry,otherData);otherData.onmessage({data:'{"type":"frame","frame":4}'});assert.equal(received.at(-1).value.frame,3);assert.equal(guest.sendData('spectator',{type:'input'}),false);guest._end('done');
});

test('sync channels reject invalid JSON shapes, excess UTF-8 bytes, stale generations, and flooding',()=>{
  const received=[],client=syncClient({onData:(_id,value)=>received.push(value)}),entry={},data=channel();client.peers.set('guest',entry);client._bindSyncData('guest',entry,data);
  for(const raw of ['null','[]','"text"','{bad',new Uint8Array(8)])data.onmessage({data:raw});assert.equal(received.length,0);
  assert.equal(data.readyState,'closed');
  const fresh=channel();client._bindSyncData('guest',entry,fresh);fresh.onmessage({data:JSON.stringify({payload:'😀'.repeat(9000)})});assert.equal(fresh.readyState,'closed');
  const limited=channel();client._bindSyncData('guest',entry,limited);for(let i=0;i<501;i++)limited.onmessage({data:JSON.stringify({type:'ack',frame:i})});assert.equal(received.length,500);assert.equal(limited.readyState,'closed');
  const stale=channel();client._bindSyncData('guest',entry,stale);client.generation++;stale.onmessage({data:'{"type":"stale"}'});assert.equal(received.length,500);client._end('done');
});

test('sync sends stop at the byte queue limit, reject huge payloads, and do not use unreliable controls',()=>{
  const client=syncClient({memberId:'guest'}),entry={},data=channel();client.peers.set('host',entry);client._bindSyncData('host',entry,data);
  data.bufferedAmount=MAX_NETPLAY_BUFFER_BYTES;assert.equal(client.sendData('host',{type:'input'}),false);assert.equal(data.sent.length,0);
  data.bufferedAmount=0;assert.equal(client.sendData('host',{text:'x'.repeat(MAX_NETPLAY_MESSAGE_BYTES)}),false);assert.equal(client.sendData('host',{text:'😀'.repeat(9000)}),false);
  const loop={};loop.loop=loop;assert.equal(client.sendData('host',loop),false);assert.equal(client.sendData('host',[]),false);
  assert.equal(client.sendInput(1,EMPTY()),false);assert.equal(data.sent.length,0);
  for(let i=0;i<400;i++)assert.equal(client.sendData('host',{type:'input',frame:i}),true);assert.equal(client.sendData('host',{type:'input',frame:400}),false);
  client._end('done');
});

test('sync ownership updates notify room state without injecting unsynchronized controller releases',()=>{
  const inputs=[],states=[],client=syncClient({onInput:(port,input)=>inputs.push({port,input}),onState:state=>states.push(state)});
  const changed={...syncState(),version:2,slots:['host',null,null,null]};client._setRoom(changed);
  assert.equal(states.at(-1),changed);assert.equal(inputs.length,0);client._end('done');
});

test('sync peer offers use reliable ordered data and add no media tracks',async()=>{
  const Native=globalThis.RTCPeerConnection,created=[];
  globalThis.RTCPeerConnection=class { constructor(){this.connectionState='new';created.push(this);}createDataChannel(label,options){this.channel={...channel(),readyState:'connecting',label,options};return this.channel;}addTrack(){throw Error('sync must not add video or audio');}close(){this.connectionState='closed';} };
  const client=syncClient();client._getIce=async()=>[];
  try{const entry=await client._makePeer('guest');assert.equal(created.length,1);assert.equal(entry.data.label,'arcade-netplay-v1');assert.deepEqual(entry.data.options,{ordered:true});await assert.rejects(client.setStream({}),/End synchronized/);}finally{client._end('done');globalThis.RTCPeerConnection=Native;}
});

test('adaptive streaming backs off promptly and recovers conservatively; manual overrides are exact',()=>{
  const q=roomState().quality;
  let s=nextStreamQuality(q,null,{capacity:700000,rtt:.35,loss:.1});
  assert(s.bitrate<=500000);assert.equal(s.height,240);assert.equal(s.fps,60);
  for(let i=0;i<7;i++)s=nextStreamQuality(q,s,{capacity:8000000,rtt:.03,loss:0});
  assert(s.bitrate<=500000);assert.equal(s.height,240);
  s=nextStreamQuality(q,s,{capacity:8000000,rtt:.03,loss:0});assert(s.bitrate>496000);
  assert.deepEqual(nextStreamQuality({...q,adaptive:false},s,{cpu:true,loss:.8}),{key:'480:60:2500000:false',bitrate:2500000,height:480,fps:60,clean:0,badCpu:0,baseRtt:null});
  s=nextStreamQuality({...q,height:360,fps:30,bitrate:1000000},s,{});assert.equal(s.height,360);assert.equal(s.fps,30);assert.equal(s.bitrate,1000000);
  const low={...q,height:240,fps:30,bitrate:350000};
  for(let i=0;i<20;i++)s=nextStreamQuality(low,s,{capacity:1000,cpu:true});
  assert.equal(s.height,240);assert.equal(s.fps,30);assert.equal(s.bitrate,350000);
  s=nextStreamQuality(q,null,{rtt:.3,capacity:8000000});assert.equal(s.bitrate,q.bitrate);
  s=nextStreamQuality(q,s,{rtt:.45,capacity:8000000});assert(s.bitrate<q.bitrate);
});
test('encoder pressure reduces video resolution before frame rate; unavailable stats do not increase quality',()=>{
  const q=roomState().quality;
  let s=nextStreamQuality(q,null,{cpu:true});assert.equal(s.height,360);assert.equal(s.fps,60);assert.equal(s.bitrate,q.bitrate);
  s=nextStreamQuality(q,s,{cpu:true});assert.equal(s.height,240);assert.equal(s.fps,30);
  for(let i=0;i<30;i++)s=nextStreamQuality(q,s,{});
  assert.equal(s.fps,30);assert.equal(s.height,240);
  for(let i=0;i<8;i++)s=nextStreamQuality(q,s,{rtt:.03,capacity:8000000});
  assert.equal(s.fps,60);assert.equal(s.height,240);
});
test('stats use selected ICE pair and associated fresh video receiver report, not absent packet counters',()=>{
  const reports=new Map([
    ['transport',{type:'transport',selectedCandidatePairId:'pair'}],
    ['pair',{type:'candidate-pair',localCandidateId:'local',remoteCandidateId:'remote',availableOutgoingBitrate:1200000,currentRoundTripTime:.08,bytesSent:500}],
    ['local',{candidateType:'host'}],['remote',{candidateType:'relay'}],
    ['out',{id:'out',type:'outbound-rtp',kind:'video',remoteId:'in',bytesSent:100,qualityLimitationReason:'cpu'}],
    ['in',{id:'in',type:'remote-inbound-rtp',kind:'video',localId:'out',timestamp:1000,roundTripTimeMeasurements:3,fractionLost:.12}],
    ['audio',{type:'remote-inbound-rtp',kind:'audio',fractionLost:.9}]
  ]);
  let f=streamQualityFeedback(reports);assert.equal(f.loss,.12);assert.equal(f.rtt,.08);assert.equal(f.relay,true);assert.equal(f.cpu,true);assert.equal(f.capacity,1200000);
  reports.get('in').timestamp=2000;assert.equal(streamQualityFeedback(reports,f).loss,null);
  reports.get('in').roundTripTimeMeasurements=4;assert.equal(streamQualityFeedback(reports,f).loss,.12);
  assert.equal(streamQualityFeedback(new Map(),null).loss,null);
});
test('quality application is per peer, skips duplicate writes and never alters sync or audio',async()=>{
  const client=new RetroRoomClient();client.closed=false;client.memberId='host';client.room=roomState();
  function peer(feedback){
    let params={encodings:[{}]},writes=0,audioWrites=0;
    const sender={track:{kind:'video',getSettings:()=>({height:480})},getParameters:()=>JSON.parse(JSON.stringify(params)),async setParameters(p){params=p;writes++;}};
    const audio={track:{kind:'audio'},getParameters:()=>({encodings:[{}]}),async setParameters(){audioWrites++;}};
    return {pc:{getSenders:()=>[sender,audio]},adaptation:nextStreamQuality(client.room.quality,null,feedback),read:()=>({params,writes,audioWrites})};
  }
  const slow=peer({capacity:700000}),fast=peer({capacity:8000000});client.peers.set('guest',slow);client.peers.set('spectator',fast);
  await Promise.all([client._applyQuality(),client._applyQuality()]);
  assert.equal(slow.read().params.encodings[0].scaleResolutionDownBy,2);assert.equal(fast.read().params.encodings[0].scaleResolutionDownBy,1);
  assert.equal(slow.read().writes,1);assert.equal(fast.read().writes,1);assert.equal(slow.read().audioWrites,0);
  client.room={...client.room,quality:{...client.room.quality,adaptive:false}};
  await client._applyQuality();assert.equal(slow.read().params.encodings[0].maxBitrate,2500000);
  client.room={...client.room,mode:'sync'};await client._applyQuality();assert.equal(slow.read().writes,2);
});
