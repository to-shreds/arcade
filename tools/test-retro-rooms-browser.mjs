// Genuine two-browser WebRTC video, audio, and controller delivery against the Worker.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
// Optional deployed-service smoke test. Relay-only mode is deliberately test scoped.
const liveBase=(process.env.RETRO_LIVE_BASE||'').trim().replace(/\/$/,'');
const requireRelay=process.env.RETRO_REQUIRE_RELAY==='1';
if(liveBase){const url=new URL(liveBase);assert.equal(url.protocol,'https:','RETRO_LIVE_BASE must use HTTPS');assert.equal(url.origin,liveBase,'RETRO_LIVE_BASE must be a service origin');}
const require = createRequire(new URL('../cloudflare/chess-worker/package.json', import.meta.url));
const { Miniflare } = require('miniflare'), { buildSync } = require('esbuild');
const source = liveBase?null:buildSync({entryPoints:[new URL('../cloudflare/chess-worker/src/index.js',import.meta.url).pathname],bundle:true,format:'esm',platform:'browser',write:false}).outputFiles[0].text;
const moduleSource=await readFile(new URL('../retro/rooms.mjs',import.meta.url),'utf8');
const server=createServer((req,res)=>{res.setHeader('content-type',req.url==='/rooms.mjs'?'text/javascript':'text/html');res.end(req.url==='/rooms.mjs'?moduleSource:'<!doctype html><html><body><button id="start">Start</button><canvas id="canvas" width="320" height="240"></canvas><video id="video" autoplay playsinline muted></video></body></html>');});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(liveBase?8787:0,'127.0.0.1',resolve);});
const origin='http://127.0.0.1:'+server.address().port;
const mf=liveBase?null:new Miniflare({modules:true,script:source,compatibilityDate:'2026-08-06',bindings:{ALLOWED_ORIGINS:origin},durableObjects:{RETRO_ROOMS:{className:'RetroRoom',useSQLite:true}},host:'127.0.0.1',port:0});
const worker=liveBase||(await mf.ready).origin;
const report={target:liveBase?'live':'miniflare',relayRequired:requireRelay,checks:[],errors:[],cleanupErrors:[],passed:false};let browser;
const pages=[],memberships=[];
try{
  browser=await chromium.launch({...browserLaunchOptions,args:[...browserLaunchOptions.args,'--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns']});
  const contexts=await Promise.all([browser.newContext(),browser.newContext()]);
  for(const context of contexts){const page=await context.newPage();pages.push(page);page.on('pageerror',e=>report.errors.push(e.message));await page.goto(origin);await page.evaluate(async({baseUrl,requireRelay})=>{if(requireRelay){const NativePeerConnection=window.RTCPeerConnection;window.RTCPeerConnection=class extends NativePeerConnection{constructor(config,...rest){super({...config,iceTransportPolicy:'relay'},...rest);}};}const{RetroRoomClient}=await import('/rooms.mjs');window.events=[];window.states=[];window.inputs=[];window.dataMessages=[];window.peerEvents=[];window.client=new RetroRoomClient({baseUrl,onState:room=>states.push(room),onInput:(port,input)=>inputs.push({port,input}),onData:(id,message)=>dataMessages.push({id,message}),onPeerState:(id,state)=>peerEvents.push({id,state}),onStream:stream=>{if(stream){const video=document.querySelector('#video');video.srcObject=stream;video.play().catch(()=>{});}},onStatus:value=>events.push(value)});},{baseUrl:worker,requireRelay});}
  const[host,guest]=pages;
  const{cleanupToken,...invitation}=await host.evaluate(async allowRelay=>{const canvas=document.querySelector('#canvas'),context=canvas.getContext('2d');let counter=0;window.paint=setInterval(()=>{context.fillStyle=counter++%2?'#3c8be0':'#ed982b';context.fillRect(0,0,320,240);context.fillStyle='#ffffff';context.fillRect(counter%280,80,40,40);},33);const stream=window.capture=document.querySelector('#canvas').captureStream(30);window.audio=new AudioContext();const osc=audio.createOscillator(),dest=audio.createMediaStreamDestination();osc.frequency.value=440;osc.connect(dest);osc.start();stream.addTrack(dest.stream.getAudioTracks()[0]);await audio.resume();await client.host({name:'Host',game:{id:'rtc-fixture',title:'Stream fixture',system:'n64',players:4},stream,localPorts:[0],allowRelay});return{code:client.room.code,invite:client.room.invite,cleanupToken:client.token};},requireRelay);
  memberships.push({code:invitation.code,token:cleanupToken});
  memberships.push(await guest.evaluate(async invite=>{await client.join({...invite,name:'Guest',requestedPorts:2});return{code:client.room.code,token:client.token};},invitation));
  await guest.waitForFunction(()=>client.connected,{},{timeout:15000});
  await host.waitForFunction(()=>client.room.members.length===2&&client.room.members[1].connected,{},{timeout:15000});
  await host.evaluate(async()=>{const id=client.room.members.find(m=>!m.host).id;await client.assign(1,id);await client.assign(2,id);});
  await guest.waitForFunction(()=>client.room.slots[1]===client.memberId&&client.room.slots[2]===client.memberId,{},{timeout:15000});
  try{await guest.waitForFunction(()=>document.querySelector('#video').videoWidth>0&&document.querySelector('#video').currentTime>.1,{},{timeout:25000});}catch(error){const evidence=await Promise.all(pages.map(page=>page.evaluate(()=>({events,peers:[...client.peers.entries()].map(([id,p])=>({id,connection:p.pc?.connectionState,ice:p.pc?.iceConnectionState,localDescription:!!p.pc?.localDescription,remoteDescription:!!p.pc?.remoteDescription,localCandidates:(p.pc?.localDescription?.sdp.match(/a=candidate:/g)||[]).length,remoteCandidates:(p.pc?.remoteDescription?.sdp.match(/a=candidate:/g)||[]).length}))}))));report.connectionEvidence=evidence;throw error;}
  const media=await guest.evaluate(()=>{const video=document.querySelector('#video'),stream=video.srcObject;return{width:video.videoWidth,height:video.videoHeight,video:stream.getVideoTracks().length,audio:stream.getAudioTracks().length,time:video.currentTime};});
  assert.equal(media.video,1);assert.equal(media.audio,1);assert(media.width>0&&media.time>0);report.checks.push({name:'real canvas video and Web Audio delivered',media});
  await guest.evaluate(()=>{client.sendInput(1,{buttons:[1],axes:[.5,-.5]});client.sendInput(2,{buttons:[0,1],axes:[-.25,.25]});});
  await host.waitForFunction(()=>inputs.some(x=>x.port===1&&x.input.buttons[0]===1)&&inputs.some(x=>x.port===2&&x.input.buttons[1]===1),{},{timeout:5000});report.checks.push({name:'two independent remote controllers plus local host port'});
  if(requireRelay){
    const selectedPairs=await Promise.all(pages.map(page=>page.evaluate(async()=>Promise.all([...client.peers.values()].map(async entry=>{const stats=await entry.pc.getStats(),transports=[...stats.values()].filter(item=>item.type==='transport'&&item.selectedCandidatePairId);return{policy:entry.pc.getConfiguration().iceTransportPolicy,connection:entry.pc.connectionState,pairs:transports.map(transport=>{const pair=stats.get(transport.selectedCandidatePairId),local=stats.get(pair?.localCandidateId),remote=stats.get(pair?.remoteCandidateId);return{state:pair?.state,localType:local?.candidateType,remoteType:remote?.candidateType,protocol:local?.protocol,bytesSent:pair?.bytesSent,bytesReceived:pair?.bytesReceived};})};})))));
    report.relayEvidence=selectedPairs;
    for(const peer of selectedPairs.flat()){assert.equal(peer.policy,'relay');assert.equal(peer.connection,'connected');assert(peer.pairs.length>0,'A selected ICE candidate pair must be reported');for(const pair of peer.pairs){assert.equal(pair.state,'succeeded');assert(pair.localType==='relay'||pair.remoteType==='relay','The selected candidate pair must use TURN relay');}}
    assert.equal(selectedPairs.flat().length,2,'Both live room peers must prove their selected relay path');
    report.checks.push({name:'selected ICE candidate pairs prove TURN relay transport'});
  }
  const count=await host.evaluate(()=>inputs.filter(x=>x.port===0&&x.input.buttons[0]).length);
  await guest.evaluate(()=>{const data=client.peers.get(client.room.hostId).data;data.send(JSON.stringify({type:'input',port:0,sequence:900000,buttons:Array(16).fill(1),axes:[1,1,1,1]}));});
  await new Promise(resolve=>setTimeout(resolve,150));assert.equal(await host.evaluate(()=>inputs.filter(x=>x.port===0&&x.input.buttons[0]).length),count);report.checks.push({name:'remote cannot spoof local controller'});
  await guest.evaluate(()=>client.releaseInputs());await host.waitForFunction(()=>inputs.filter(x=>x.port===1).at(-1)?.input.buttons[0]===0,{},{timeout:3000});report.checks.push({name:'button release reaches host'});
  await guest.evaluate(()=>client.sendInput(1,{buttons:[1],axes:[0,0]}));await host.waitForFunction(()=>inputs.filter(x=>x.port===1).at(-1)?.input.buttons[0]===1);
  await host.evaluate(async()=>{await client.assign(1,null);});await host.waitForFunction(()=>inputs.filter(x=>x.port===1).at(-1)?.input.buttons[0]===0);report.checks.push({name:'unassigning held controller releases input'});
  await host.evaluate(async()=>{await client.setQuality({height:360,fps:30,bitrate:700000,adaptive:false});});await guest.waitForFunction(()=>client.room.quality.height===360&&client.room.quality.adaptive===false);report.checks.push({name:'host quality controls broadcast'});
  await host.evaluate(async()=>{await client.leave();});await guest.waitForFunction(()=>client.room===null);report.checks.push({name:'host exit tears down guest room'});
  const syncInvite=await host.evaluate(async allowRelay=>{const sync={protocol:1,runtime:'4.2.3',core:'fceumm',romHash:'a'.repeat(64),configurationHash:'b'.repeat(64)};await client.host({name:'Sync host',mode:'sync',sync,game:{id:'sync-fixture',title:'Synchronized fixture',system:'nes',players:2},stream:null,localPorts:[0],allowRelay});return{code:client.room.code,invite:client.room.invite,token:client.token};},requireRelay);
  memberships.push({code:syncInvite.code,token:syncInvite.token});
  memberships.push(await guest.evaluate(async invite=>{await client.join({code:invite.code,invite:invite.invite,name:'Sync guest',requestedPorts:1});return{code:client.room.code,token:client.token};},syncInvite));
  await guest.waitForFunction(()=>client.isDataOpen(client.room?.hostId),{},{timeout:25000});
  await host.waitForFunction(()=>client.room?.members.some(member=>!member.host&&client.isDataOpen(member.id)),{},{timeout:25000});
  const syncConnections=await Promise.all(pages.map(page=>page.evaluate(()=>[...client.peers.values()].map(peer=>({senders:peer.pc.getSenders().length,receivers:peer.pc.getReceivers().length,label:peer.data.label,ordered:peer.data.ordered,maxRetransmits:peer.data.maxRetransmits,maxPacketLifeTime:peer.data.maxPacketLifeTime})))));
  for(const peer of syncConnections.flat()){assert.equal(peer.senders,0);assert.equal(peer.receivers,0);assert.equal(peer.label,'arcade-netplay-v1');assert.equal(peer.ordered,true);assert.equal(peer.maxRetransmits,null);assert.equal(peer.maxPacketLifeTime,null);}
  assert(await guest.evaluate(()=>client.sendData(client.room.hostId,{type:'ready',epoch:1})));
  await host.waitForFunction(()=>dataMessages.some(event=>event.message.type==='ready'&&event.message.epoch===1));
  assert(await host.evaluate(()=>client.sendData(client.room.members.find(member=>!member.host).id,{type:'checkpoint',epoch:1,payload:'a'.repeat(16000)})));
  await guest.waitForFunction(()=>dataMessages.some(event=>event.message.type==='checkpoint'&&event.message.payload.length===16000));
  assert.equal(await guest.evaluate(()=>client.sendData('another-guest',{type:'frame',frame:1})),false);
  assert.equal(await guest.evaluate(()=>client.sendInput(1,{buttons:[1],axes:[]})),false);
  report.checks.push({name:'reliable bidirectional data-only synchronization transport without video or audio tracks',connections:syncConnections});
  await host.evaluate(()=>client.leave());await guest.waitForFunction(()=>client.room===null);
  assert(await guest.evaluate(()=>peerEvents.some(event=>event.state==='closed')));report.checks.push({name:'synchronized room exit notifies coordinator and closes peers'});
  assert.deepEqual(report.errors,[]);report.passed=true;
}finally{
  for(const page of [...pages].reverse())try{await page.evaluate(async()=>{clearInterval(window.paint);window.capture?.getTracks().forEach(track=>track.stop());await window.client?.destroy();if(window.audio&&audio.state!=='closed')await audio.close();});}catch{report.cleanupErrors.push('Browser fixture cleanup did not complete.');}
  // These credentials belong only to memberships created above. Never enumerate or stop other rooms.
  if(liveBase)for(const membership of [...memberships].reverse())try{const response=await fetch(`${worker}/api/retro/rooms/${membership.code}/actions`,{method:'POST',headers:{origin,'content-type':'application/json',authorization:`Bearer ${membership.token}`},body:JSON.stringify({type:'leave'}),signal:AbortSignal.timeout(8000)});if(!response.ok&&![401,404,410].includes(response.status))throw new Error();}catch{report.cleanupErrors.push('The fixture membership could not be removed from the live service.');}
  if(report.cleanupErrors.length)report.passed=false;
  await mkdir(new URL('../test-results/retro/',import.meta.url),{recursive:true});await writeFile(new URL('../test-results/retro/rooms-browser.json',import.meta.url),JSON.stringify(report,null,2));await browser?.close();await mf?.dispose();await new Promise(resolve=>server.close(resolve));
}
assert.deepEqual(report.cleanupErrors,[]);
console.log(JSON.stringify(report,null,2));
