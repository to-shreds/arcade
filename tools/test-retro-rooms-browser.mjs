// Genuine two-browser WebRTC video, audio, and controller delivery against the Worker.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
const require = createRequire(new URL('../cloudflare/chess-worker/package.json', import.meta.url));
const { Miniflare } = require('miniflare'), { buildSync } = require('esbuild');
const source = buildSync({entryPoints:[new URL('../cloudflare/chess-worker/src/index.js',import.meta.url).pathname],bundle:true,format:'esm',platform:'browser',write:false}).outputFiles[0].text;
const moduleSource=await readFile(new URL('../retro/rooms.mjs',import.meta.url),'utf8');
const server=createServer((req,res)=>{res.setHeader('content-type',req.url==='/rooms.mjs'?'text/javascript':'text/html');res.end(req.url==='/rooms.mjs'?moduleSource:'<!doctype html><html><body><button id="start">Start</button><canvas id="canvas" width="320" height="240"></canvas><video id="video" autoplay playsinline muted></video></body></html>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const mf=new Miniflare({modules:true,script:source,compatibilityDate:'2026-08-06',bindings:{ALLOWED_ORIGINS:origin},durableObjects:{RETRO_ROOMS:{className:'RetroRoom',useSQLite:true}},host:'127.0.0.1',port:0});
const worker=(await mf.ready).origin;
const report={checks:[],errors:[],passed:false};let browser;
try{
  browser=await chromium.launch({...browserLaunchOptions,args:[...browserLaunchOptions.args,'--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns']});
  const contexts=await Promise.all([browser.newContext(),browser.newContext()]);
  const pages=[];
  for(const context of contexts){const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(origin);await page.evaluate(async baseUrl=>{const{RetroRoomClient}=await import('/rooms.mjs');window.events=[];window.states=[];window.inputs=[];window.client=new RetroRoomClient({baseUrl,onState:room=>states.push(room),onInput:(port,input)=>inputs.push({port,input}),onStream:stream=>{if(stream){const video=document.querySelector('#video');video.srcObject=stream;video.play().catch(()=>{});}},onStatus:value=>events.push(value)});},worker);pages.push(page);}
  const[host,guest]=pages;
  const invitation=await host.evaluate(async()=>{const canvas=document.querySelector('#canvas'),context=canvas.getContext('2d');let counter=0;window.paint=setInterval(()=>{context.fillStyle=counter++%2?'#3c8be0':'#ed982b';context.fillRect(0,0,320,240);context.fillStyle='#ffffff';context.fillRect(counter%280,80,40,40);},33);const stream=canvas.captureStream(30);window.audio=new AudioContext();const osc=audio.createOscillator(),dest=audio.createMediaStreamDestination();osc.frequency.value=440;osc.connect(dest);osc.start();stream.addTrack(dest.stream.getAudioTracks()[0]);await audio.resume();await client.host({name:'Host',game:{id:'rtc-fixture',title:'Stream fixture',system:'n64',players:4},stream,localPorts:[0],allowRelay:false});return{code:client.room.code,invite:client.room.invite};});
  await guest.evaluate(async invite=>{await client.join({...invite,name:'Guest',requestedPorts:2});},invitation);
  await guest.waitForFunction(()=>client.connected,{},{timeout:15000});
  await host.waitForFunction(()=>client.room.members.length===2&&client.room.members[1].connected,{},{timeout:15000});
  await host.evaluate(async()=>{const id=client.room.members.find(m=>!m.host).id;await client.assign(1,id);await client.assign(2,id);});
  await guest.waitForFunction(()=>client.room.slots[1]===client.memberId&&client.room.slots[2]===client.memberId,{},{timeout:15000});
  try{await guest.waitForFunction(()=>document.querySelector('#video').videoWidth>0&&document.querySelector('#video').currentTime>.1,{},{timeout:25000});}catch(error){const evidence=await Promise.all(pages.map(page=>page.evaluate(()=>({events,peers:[...client.peers.entries()].map(([id,p])=>({id,connection:p.pc?.connectionState,ice:p.pc?.iceConnectionState,localDescription:!!p.pc?.localDescription,remoteDescription:!!p.pc?.remoteDescription,localCandidates:(p.pc?.localDescription?.sdp.match(/a=candidate:/g)||[]).length,remoteCandidates:(p.pc?.remoteDescription?.sdp.match(/a=candidate:/g)||[]).length}))}))));report.connectionEvidence=evidence;throw error;}
  const media=await guest.evaluate(()=>{const video=document.querySelector('#video'),stream=video.srcObject;return{width:video.videoWidth,height:video.videoHeight,video:stream.getVideoTracks().length,audio:stream.getAudioTracks().length,time:video.currentTime};});
  assert.equal(media.video,1);assert.equal(media.audio,1);assert(media.width>0&&media.time>0);report.checks.push({name:'real canvas video and Web Audio delivered',media});
  await guest.evaluate(()=>{client.sendInput(1,{buttons:[1],axes:[.5,-.5]});client.sendInput(2,{buttons:[0,1],axes:[-.25,.25]});});
  await host.waitForFunction(()=>inputs.some(x=>x.port===1&&x.input.buttons[0]===1)&&inputs.some(x=>x.port===2&&x.input.buttons[1]===1),{},{timeout:5000});report.checks.push({name:'two independent remote controllers plus local host port'});
  const count=await host.evaluate(()=>inputs.filter(x=>x.port===0&&x.input.buttons[0]).length);
  await guest.evaluate(()=>{const data=client.peers.get(client.room.hostId).data;data.send(JSON.stringify({type:'input',port:0,sequence:900000,buttons:Array(16).fill(1),axes:[1,1,1,1]}));});
  await new Promise(resolve=>setTimeout(resolve,150));assert.equal(await host.evaluate(()=>inputs.filter(x=>x.port===0&&x.input.buttons[0]).length),count);report.checks.push({name:'remote cannot spoof local controller'});
  await guest.evaluate(()=>client.releaseInputs());await host.waitForFunction(()=>inputs.filter(x=>x.port===1).at(-1)?.input.buttons[0]===0,{},{timeout:3000});report.checks.push({name:'button release reaches host'});
  await guest.evaluate(()=>client.sendInput(1,{buttons:[1],axes:[0,0]}));await host.waitForFunction(()=>inputs.filter(x=>x.port===1).at(-1)?.input.buttons[0]===1);
  await host.evaluate(async()=>{await client.assign(1,null);});await host.waitForFunction(()=>inputs.filter(x=>x.port===1).at(-1)?.input.buttons[0]===0);report.checks.push({name:'unassigning held controller releases input'});
  await host.evaluate(async()=>{await client.setQuality({height:360,fps:30,bitrate:700000,adaptive:false});});await guest.waitForFunction(()=>client.room.quality.height===360&&client.room.quality.adaptive===false);report.checks.push({name:'host quality controls broadcast'});
  await host.evaluate(async()=>{await client.leave();});await guest.waitForFunction(()=>client.room===null);report.checks.push({name:'host exit tears down guest room'});
  assert.deepEqual(report.errors,[]);report.passed=true;
  await host.evaluate(()=>{clearInterval(paint);audio.close();});
}finally{await mkdir(new URL('../test-results/retro/',import.meta.url),{recursive:true});await writeFile(new URL('../test-results/retro/rooms-browser.json',import.meta.url),JSON.stringify(report,null,2));await browser?.close();await mf.dispose();await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify(report,null,2));
