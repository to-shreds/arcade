import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { resolve, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RetroEmulator, resolveCore, normalizeInput, normalizeCheats, normalizeCoreCheats, stableGameName, coreAssetFiles } from '../retro/emulator.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const allowNoICE=process.argv.includes('--allow-no-ice');
let checked=0;
function test(name,fn) { fn();checked++;console.log(`PASS ${name}`); }
test('four independent controller ports and both analog directions',()=>{
  for(let port=0;port<4;port++) {
    assert.deepEqual(normalizeInput(port,0,0.3),[port,0,1]);
    assert.deepEqual(normalizeInput(port,19,16383.6),[port,19,16384]);
    assert.deepEqual(normalizeInput(port,18,-20),[port,18,0]);
    assert.deepEqual(normalizeInput(port,23,999999),[port,23,32767]);
  }
});
test('network input cannot reach emulator hotkeys or another port',()=>{
  for(const args of [[4,0,1],[-1,0,1],[0,24,1],[0,28,1],[0,0,NaN],[0,0,Infinity],[0,1.2,1]]) assert.throws(()=>normalizeInput(...args));
});
test('ROM hashes separate same-title games and revisions',()=>{
  assert.notEqual(stableGameName({system:'n64',sha256:'abc',title:'Same'}),stableGameName({system:'n64',sha256:'def',title:'Same'}));
  assert.equal(stableGameName({system:'n64',sha256:'abc',title:'Renamed'}),stableGameName({system:'n64',sha256:'abc',title:'Same'}));
  assert.throws(()=>stableGameName({title:'No identity'}));
});
test('native cheat lines preserved and memory editing rejected',()=>{
  const result=normalizeCheats([{code:'D0123456 0001\n80123456 0009',enabled:true}]);
  assert.equal(result[0].code,'D0123456 0001+80123456 0009');
  assert.equal(result[0].enabled,true);
  assert.throws(()=>normalizeCheats([{code:'12345678 0001',handler:1}]));
  assert.throws(()=>normalizeCheats([{code:'a'.repeat(241)}]));
  assert.throws(()=>normalizeCheats([{code:'<script>'}]));
});
test('N64 GameShark validates native types and memory bounds before touching the core',()=>{
  const validate=code=>normalizeCoreCheats([{code,enabled:true}],'mupen64plus_next');
  assert.equal(validate('D0123456 0001+80123456 0009').length,1);
  assert.equal(validate('50000302 0001+81123456 0009').length,1);
  for(const code of ['80800000 0001','817FFFFF 0001','50000302 0000+817FFFFC 0001','88123456 0001','F1123456 0001','DEADBEEF 0001','50000302 0000','not a code'])assert.throws(()=>validate(code));
});
test('core identifiers match the pinned runtime',()=>{
  assert.equal(resolveCore({system:'gbc'}),'gambatte');
  assert.equal(resolveCore({system:'n64'}),'parallel_n64');
  assert.equal(resolveCore({system:'n64',core:'parallel_n64'}),'parallel_n64');
  assert.equal(resolveCore({system:'n64',core:'mupen64plus_next'}),'mupen64plus_next');
  assert.throws(()=>resolveCore({core:'parallel-n64'}));
  assert(coreAssetFiles('mupen64plus_next').includes('cores/mupen64plus_next-legacy-wasm.data'));
  assert.deepEqual(coreAssetFiles('ppsspp'),['cores/reports/ppsspp.json','cores/ppsspp-thread-wasm.data','cores/ppsspp-assets.zip']);
});
{
  const emulator=new RetroEmulator({appendChild(){throw new Error('An obsolete iframe was created.');}});
  const first=emulator.load({game:{system:'n64',id:'a'},rom:new Blob([1])});
  await emulator.stop();
  await assert.rejects(first,error=>error.name==='AbortError');
  checked++;console.log('PASS rapid load requests cancel before creating an obsolete iframe');
}
{
  const emulator=new RetroEmulator({appendChild(){}});let finish,stopped=0;
  emulator.bridge={captureStream:()=>new Promise(resolve=>finish=resolve),stopCapture(){}};emulator.capabilities={};
  const pending=emulator.captureStream();emulator.stopCapture();
  finish({getTracks:()=>[{stop:()=>stopped++}]});
  await assert.rejects(pending,error=>error.name==='AbortError');assert.equal(stopped,1);
  checked++;console.log('PASS cancelled capture cannot publish a stale media stream');
}

if(!process.argv.includes('--browser')) {
  console.log(`${checked} emulator adapter checks passed. Use --browser for actual N64 WASM playback and WebRTC streaming.`);
  process.exit(0);
}

// Public-domain homebrew only. Assets are fetched for testing and never included in the ROM library.
const fixtures=[
  ['JoypadTest.z64','https://raw.githubusercontent.com/meeq/JoypadTest-N64/4ae94192b2155c7aa988bfab61a148803d42d10d/JoypadTest.z64','210c6ddc39deed0e7d1f3892bc83caf0b93433f0887ba3056dcec60bd046846c'],
  ['LICENSE.md','https://raw.githubusercontent.com/meeq/JoypadTest-N64/4ae94192b2155c7aa988bfab61a148803d42d10d/LICENSE.md','88d9b4eb60579c191ec391ca04c16130572d7eedc4a86daa58bf28c6e14c9bcd'],
  ['cores/mupen64plus_next-wasm.data','https://cdn.emulatorjs.org/4.2.3/data/cores/mupen64plus_next-wasm.data','2da1cbce9fda395e3ae83ca5787353baa159142d45ef3ea90f108b92524f76cc'],
  ['cores/mupen64plus_next-legacy-wasm.data','https://cdn.emulatorjs.org/4.2.3/data/cores/mupen64plus_next-legacy-wasm.data','425072f4bf94eec02633cbe9b84f47d6803dc0ec1b3c3b8de3ebbd2eb5617c3f'],
  ['cores/reports/mupen64plus_next.json','https://cdn.emulatorjs.org/4.2.3/data/cores/reports/mupen64plus_next.json','270105553cec57fd1058c50e0541b8b89dbd30b2323fd70682036f6919b805cc'],
  ['cores/fceumm-wasm.data','https://cdn.emulatorjs.org/4.2.3/data/cores/fceumm-wasm.data','8c449fd5c36646fb0769423ed6ffa9efbdfc21fbfdc9bac7952b559d34d5b493'],
  ['cores/fceumm-legacy-wasm.data','https://cdn.emulatorjs.org/4.2.3/data/cores/fceumm-legacy-wasm.data','f1054b094e7149fd6278485bc1b2e51ff75c5259048ddb1134171e53d651f239'],
  ['cores/reports/fceumm.json','https://cdn.emulatorjs.org/4.2.3/data/cores/reports/fceumm.json','13dbbfba0ea1bea087c97c38f47dd49c3fb8f16c3f5ed5678dd75d352b737132'],
];
for(const [name,url,hash] of fixtures) {
  const path=resolve(root,'test-results/retro-smoke-assets',name);
  let data;
  try {data=await readFile(path);}catch{}
  if(!data || createHash('sha256').update(data).digest('hex')!==hash) {
    const result=await fetch(url);
    if(!result.ok) throw new Error(`Fixture download failed: ${url} (${result.status})`);
    data=Buffer.from(await result.arrayBuffer());
    assert.equal(createHash('sha256').update(data).digest('hex'),hash,`Fixture checksum: ${name}`);
    await mkdir(dirname(path),{recursive:true});await writeFile(path,data);
  }
}
const {chromium}=await import('playwright');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{
  try {
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/__retro_smoke.html') {res.setHeader('Content-Type','text/html');return res.end('<!doctype html><html><body style="margin:0;background:#080d17"><button id="start">Start test</button><div id="display" style="width:640px;height:480px"></div></body></html>');}
    const path=resolve(root,'.'+decodeURIComponent(pathname));
    if(!path.startsWith(root+sep)) {res.statusCode=403;return res.end();}
    const meta=await stat(path);if(!meta.isFile()) throw new Error('not a file');
    res.setHeader('Content-Type',mime[extname(path)] || 'application/octet-stream');
    res.end(await readFile(path));
  }catch{res.statusCode=404;res.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || process.env.ARCADE_CHROMIUM || undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:800,height:600}});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const outsideRequests=[];page.on('request',request=>{const url=new URL(request.url());if(['https:','http:'].includes(url.protocol)&&url.origin!==base)outsideRequests.push(request.url());});
  page.on('console',message=>{if(message.type()==='error') console.error('browser:',message.text());});
  await page.goto(base+'/__retro_smoke.html');
  await page.locator('#start').click();
  const info=await page.evaluate(async()=>{
    const {RetroEmulator}=await import('/retro/emulator.mjs');
    const {cachedConsole}=await import('/retro/runtime.mjs');
    const {hashBlob}=await import('/retro/library.mjs');
    window.testEmulator=new RetroEmulator(document.querySelector('#display'));
    const settings=new Map();
    for(const file of ['cores/reports/mupen64plus_next.json','cores/mupen64plus_next-wasm.data','cores/mupen64plus_next-legacy-wasm.data']) {
      const blob=await (await fetch('/test-results/retro-smoke-assets/'+file)).blob();
      settings.set('runtime:4.2.3:'+file,{version:'4.2.3',file,blob,sha256:await hashBlob(blob)});
    }
    const assetUrls=await cachedConsole({getSetting:async key=>settings.get(key)},'mupen64plus_next');
    const rom=await (await fetch('/test-results/retro-smoke-assets/JoypadTest.z64')).blob();
    return testEmulator.load({game:{id:'test-joypad-4ae94192',sha256:'210c6ddc39deed0e7d1f3892bc83caf0b93433f0887ba3056dcec60bd046846c',system:'n64',core:'mupen64plus_next',title:'Homebrew Joypad Test'},rom,settings:{assetUrls,networkAllowed:false}});
  });
  assert.equal(info.core,'mupen64plus_next');assert.equal(info.video,true);assert.equal(info.ports,4);
  console.log('Core option format sample:',await page.evaluate(()=>testEmulator.getCoreOptions().split('\n').slice(0,3)));
  await page.waitForTimeout(3500);
  const before=await page.evaluate(()=>new Promise(resolve=>testEmulator.frame.contentWindow.requestAnimationFrame(()=>resolve(testEmulator.frame.contentWindow.EJS_emulator.canvas.toDataURL()))));
  const inputResult=await page.evaluate(async()=>{
    testEmulator.input(0,0,1);testEmulator.input(1,16,20000);testEmulator.input(2,1,1);testEmulator.input(3,17,15000);
    await new Promise(resolve=>setTimeout(resolve,300));
    const snapshot=testEmulator.saveState();
    const png=await new Promise(resolve=>testEmulator.frame.contentWindow.requestAnimationFrame(()=>resolve(testEmulator.frame.contentWindow.EJS_emulator.canvas.toDataURL())));
    testEmulator.releaseAll();
    testEmulator.loadState(snapshot);
    const stream=await testEmulator.captureStream({height:480,fps:60});
    const localVideo=document.createElement('video');localVideo.muted=true;localVideo.playsInline=true;localVideo.srcObject=stream;
    await localVideo.play();
    await new Promise(resolve=>setTimeout(resolve,300));
    const readPixels=video=>{
      const canvas=document.createElement('canvas');canvas.width=video.videoWidth||640;canvas.height=video.videoHeight||480;
      const context=canvas.getContext('2d');context.drawImage(video,0,0);
      let lit=0;const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>40||pixels[i+1]>40||pixels[i+2]>40)lit++;
      return {png:canvas.toDataURL(),lit};
    };
    const local=readPixels(localVideo);
    const a=new RTCPeerConnection(),b=new RTCPeerConnection();
    let candidates=0;
    a.onicecandidate=e=>{if(e.candidate){candidates++;b.addIceCandidate(e.candidate);}};b.onicecandidate=e=>{if(e.candidate){candidates++;a.addIceCandidate(e.candidate);}};
    const video=document.createElement('video');video.autoplay=true;video.muted=true;video.playsInline=true;document.body.appendChild(video);
    const remote=new MediaStream();b.ontrack=e=>{remote.addTrack(e.track);video.srcObject=remote;video.play().catch(()=>{});};
    stream.getTracks().forEach(track=>a.addTrack(track,stream));
    const offer=await a.createOffer();await a.setLocalDescription(offer);await b.setRemoteDescription(offer);
    const answer=await b.createAnswer();await b.setLocalDescription(answer);await a.setRemoteDescription(answer);
    const timeout=Date.now()+15000;
    while(video.readyState<2&&Date.now()<timeout) {
      if(a.iceGatheringState==='complete'&&b.iceGatheringState==='complete'&&candidates===0)break;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    await new Promise(resolve=>setTimeout(resolve,500));
    const stats=await b.getStats();let frames=0;for(const report of stats.values())if(report.type==='inbound-rtp'&&report.kind==='video')frames+=report.framesDecoded||0;
    const received=readPixels(video);
    const result={png,localPNG:local.png,localLitPixels:local.lit,remotePNG:received.png,litPixels:received.lit,stateBytes:snapshot.length,savePath:testEmulator.frame.contentWindow.EJS_emulator.gameManager.getSaveFilePath(),tracks:stream.getTracks().map(t=>({kind:t.kind,state:t.readyState})),remoteTracks:remote.getTracks().map(t=>t.kind),ready:video.readyState,frames,candidates,connection:[a.connectionState,b.connectionState],frameNum:testEmulator.frame.contentWindow.EJS_emulator.gameManager.functions.getFrameNum()};
    a.close();b.close();localVideo.srcObject=null;testEmulator.stopCapture();
    return result;
  });
  await mkdir(resolve(root,'test-results/retro-smoke'),{recursive:true});
  await page.screenshot({path:resolve(root,'test-results/retro-smoke/n64-stream.png')});
  await writeFile(resolve(root,'test-results/retro-smoke/n64-canvas.png'),Buffer.from(inputResult.png.split(',')[1],'base64'));
  await writeFile(resolve(root,'test-results/retro-smoke/n64-remote.png'),Buffer.from(inputResult.remotePNG.split(',')[1],'base64'));
  await writeFile(resolve(root,'test-results/retro-smoke/n64-captured.png'),Buffer.from(inputResult.localPNG.split(',')[1],'base64'));
  console.log('N64 browser evidence:',JSON.stringify({...inputResult,png:undefined,remotePNG:undefined,localPNG:undefined}));
  assert(inputResult.stateBytes>0,'N64 save state contains real core data');
  assert(inputResult.savePath.startsWith('/data/saves/mupen64plus_next-arcade-n64-210c6ddc39deed0e7d1f3892bc83caf0b93433f0887ba3056dcec60bd046846c/'),'Native RAM path separates both ROM revision and emulator core');
  assert.notEqual(createHash('sha256').update(before).digest('hex'),createHash('sha256').update(inputResult.png).digest('hex'),'Controller input changes the rendered N64 display');
  assert(inputResult.tracks.some(t=>t.kind==='video'&&t.state==='live'));
  assert(inputResult.tracks.some(t=>t.kind==='audio'&&t.state==='live'));
  assert(inputResult.remoteTracks.includes('video'));assert(inputResult.remoteTracks.includes('audio'));
  assert(inputResult.localLitPixels>1000,'Captured video stream contains real game pixels');
  const noICE=inputResult.candidates===0;
  if(noICE&&allowNoICE) console.log('BLOCKED WebRTC transport: this environment provides no ICE candidates, including for same-page peers. Source A/V capture was verified.');
  else {
    assert(inputResult.ready>=2,'remote player receives a video frame');
    assert(inputResult.litPixels>1000,'WebRTC receiver decodes real game pixels');
  }
  await mkdir(resolve(root,'test-results/retro-smoke'),{recursive:true});
  await page.screenshot({path:resolve(root,'test-results/retro-smoke/n64-stream.png')});
  await page.evaluate(()=>testEmulator.stop());
  assert.equal(await page.locator('iframe').count(),0);
  const audioAndGenie=await page.evaluate(async()=>{
    // An original 6502 test program, generated in memory: constant APU tone and
    // a solid palette color read from ROM address $8100 each vertical blank.
    const code=[];const emit=(...bytes)=>code.push(...bytes);
    const lda=value=>emit(0xa9,value);const sta=address=>emit(0x8d,address&255,address>>8);
    emit(0x78,0xd8,0xa2,0xff,0x9a,0xe8,0x8e,0x00,0x20,0x8e,0x01,0x20,0x8e,0x10,0x40);
    lda(0x40);sta(0x4017);lda(1);sta(0x4015);lda(0xbf);sta(0x4000);lda(8);sta(0x4001);lda(0xfd);sta(0x4002);lda(8);sta(0x4003);
    const loop=0x8000+code.length;
    emit(0x2c,0x02,0x20,0x10,0xfb);lda(0x3f);sta(0x2006);lda(0);sta(0x2006);emit(0xad,0x00,0x81);sta(0x2007);emit(0x4c,loop&255,loop>>8);
    const rom=new Uint8Array(16+16384);rom.set([0x4e,0x45,0x53,0x1a,1,0]);rom.fill(0xea,16);rom.set(code,16);rom[16+0x100]=0x21;
    for(const offset of [0x3ffa,0x3ffc,0x3ffe])rom.set([0,0x80],16+offset);
    await testEmulator.load({game:{id:'original-tone-genie-v1',system:'nes',title:'Original sound and cheat test',fileName:'test.nes'},rom:new Blob([rom]),bios:new File([new Uint8Array([1,2,3])],'fixture-bios.bin'),settings:{coreBase:location.origin+'/test-results/retro-smoke-assets/',networkAllowed:false}});
    const biosBytes=Array.from(testEmulator.frame.contentWindow.EJS_emulator.gameManager.FS.readFile('/fixture-bios.bin'));
    const pixel=()=>new Promise(resolve=>testEmulator.frame.contentWindow.requestAnimationFrame(()=>{
      const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;const context=canvas.getContext('2d');
      context.drawImage(testEmulator.frame.contentWindow.EJS_emulator.canvas,0,0,1,1);resolve(Array.from(context.getImageData(0,0,1,1).data));
    }));
    await new Promise(resolve=>setTimeout(resolve,400));
    const originalColor=await pixel();
    const stream=await testEmulator.captureStream();
    const audioContext=new AudioContext();await audioContext.resume();const analyser=audioContext.createAnalyser();
    const source=audioContext.createMediaStreamSource(stream);source.connect(analyser);const samples=new Float32Array(analyser.fftSize);
    // Keep the analysis graph active without playing a second copy of the tone.
    const sink=audioContext.createGain();sink.gain.value=0;analyser.connect(sink);sink.connect(audioContext.destination);
    // Sources can initialize after capture starts. Wait for measured audio, not
    // a fixed delay shorter than the adapter's source-discovery interval.
    const started=performance.now(),measurements=[];let rms=0;
    do {
      await new Promise(resolve=>setTimeout(resolve,100));analyser.getFloatTimeDomainData(samples);
      const measured=Math.sqrt(samples.reduce((sum,n)=>sum+n*n,0)/samples.length);
      rms=Math.max(rms,measured);measurements.push({elapsedMs:Math.round(performance.now()-started),rms:measured});
    } while(rms<=0.005 && performance.now()-started<5000);
    const nativeAudio=testEmulator.frame.contentWindow.EJS_emulator.gameManager.Module.AL.currentCtx;
    const audioDiagnostics={measurements,analysisContext:audioContext.state,analysisTime:audioContext.currentTime,
      emulatorContext:nativeAudio?.audioCtx?.state,emulatorTime:nativeAudio?.audioCtx?.currentTime,
      sourceGains:Object.values(nativeAudio?.sources||{}).filter(Boolean).map(entry=>entry.gain?.gain?.value),
      tracks:stream.getAudioTracks().map(track=>({state:track.readyState,muted:track.muted,enabled:track.enabled}))};
    // TPAAAP is the native six-letter Game Genie encoding for $8100 = $16.
    const applied=await testEmulator.applyCheats([{name:'Change test palette',code:'TPAAAP',enabled:true}]);
    await new Promise(resolve=>setTimeout(resolve,250));const cheatColor=await pixel();
    await testEmulator.applyCheats([]);await new Promise(resolve=>setTimeout(resolve,250));const restoredColor=await pixel();
    source.disconnect();analyser.disconnect();sink.disconnect();await audioContext.close();testEmulator.stopCapture();await testEmulator.stop();
    return {rms,audioDiagnostics,originalColor,cheatColor,restoredColor,backupBytes:applied.backup?.length||0,biosBytes};
  });
  await writeFile(resolve(root,'test-results/retro-smoke/audio-evidence.json'),JSON.stringify(audioAndGenie,null,2)+'\n');
  console.log('NES audio evidence:',JSON.stringify(audioAndGenie));
  assert.deepEqual(audioAndGenie.biosBytes,[1,2,3],'Supplied BIOS files preserve their exact names and contents');
  assert(audioAndGenie.rms>0.005,'Captured emulator audio contains the generated APU signal');
  assert.notDeepEqual(audioAndGenie.originalColor,audioAndGenie.cheatColor,'Native Game Genie changes the ROM palette value');
  assert.deepEqual(audioAndGenie.originalColor,audioAndGenie.restoredColor,'Disabling native Game Genie restores original ROM behavior');
  assert(audioAndGenie.backupBytes>0,'Applying cheats returns a pre-cheat save-state backup');
  assert.deepEqual(outsideRequests,[],'Cached console playback makes no external network requests');
  assert.deepEqual(errors,[],'No uncaught browser errors');
  console.log('PASS original NES audio, native Game Genie effect and removal, cheat backup, and supplied BIOS filename');
  await writeFile(resolve(root,'test-results/retro-smoke/results.json'),JSON.stringify({
    testedAt:new Date().toISOString(),emulatorVersion:'4.2.3',browser:await browser.version(),
    unitChecks:checked,n64:{core:info.core,stateBytes:inputResult.stateBytes,nativeSavePath:inputResult.savePath,fourPorts:true,capturedLitPixels:inputResult.localLitPixels},
    audioAndGameGenie:audioAndGenie,n64GameShark:{evidence:'Native core source verified; no ROM effect test',checks:'Format, supported live types, repeat bounds, and memory range validated'},cachedCoreExternalRequests:outsideRequests.length,
    webRTC:{result:noICE?'BLOCKED: environment provided no ICE candidates':'PASS',candidates:inputResult.candidates,decodedFrames:inputResult.frames,remoteLitPixels:inputResult.litPixels},
    fixture:{name:'JoypadTest.z64',source:fixtures[0][1],sha256:fixtures[0][2],license:fixtures[1][1]},
  },null,2)+'\n');
  console.log(JSON.stringify({result:noICE?'PASS emulator and A/V capture; BLOCKED WebRTC transport':'PASS emulator, A/V capture, and WebRTC transport',core:info.core,stateBytes:inputResult.stateBytes,tracks:inputResult.tracks,remoteTracks:inputResult.remoteTracks,frames:inputResult.frames}));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
