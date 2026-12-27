import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {NetplayFrameDriver,normalizeFrameInputs,supportsNetplay} from '../retro/netplay-driver.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const neutral=()=>Array.from({length:4},()=>Array(24).fill(0));
assert(supportsNetplay({core:'fceumm'}));
assert(!supportsNetplay({core:'mupen64plus_next'}));
assert(!supportsNetplay({core:'fceumm',threads:true}));
assert.throws(()=>normalizeFrameInputs([[0]]));
{
  let nativeFrame=7,completed=0,errors=0,reads=0;
  const manager={getFrameNum:()=>nativeFrame,functions:{simulateInput(){}},toggleMainLoop(){}};
  const driver=new NetplayFrameDriver(manager,{beforeFrame(){reads++;return neutral();},onFrame(){completed++;},onError(){errors++;}});
  assert(driver.before());driver.after(); // A native loop can skip a hidden frame.
  assert.equal(completed,0);assert.equal(reads,1);
  assert(driver.before());nativeFrame++;driver.after();
  assert.equal(completed,1);assert.equal(reads,1,'The skipped frame keeps its exact input packet.');
  nativeFrame+=2;assert.equal(driver.before(),false);assert.equal(errors,1);
  assert.equal(driver.before(),false);assert.equal(errors,1,'A desync fails closed exactly once.');
}
console.log('PASS frame gate rejects invalid, unsupported, and uncontrolled execution.');

const fixtures=[
 ['cores/fceumm-wasm.data','8c449fd5c36646fb0769423ed6ffa9efbdfc21fbfdc9bac7952b559d34d5b493'],
 ['cores/fceumm-legacy-wasm.data','f1054b094e7149fd6278485bc1b2e51ff75c5259048ddb1134171e53d651f239'],
 ['cores/reports/fceumm.json','13dbbfba0ea1bea087c97c38f47dd49c3fb8f16c3f5ed5678dd75d352b737132'],
];
for(const [name,hash] of fixtures){
 const path=resolve(root,'test-results/retro-smoke-assets',name);let bytes;
 try{bytes=await readFile(path);}catch{}
 if(!bytes||createHash('sha256').update(bytes).digest('hex')!==hash){
  const response=await fetch('https://cdn.emulatorjs.org/4.2.3/data/'+name);
  if(!response.ok)throw new Error(`Core fixture download failed: ${response.status}`);
  bytes=Buffer.from(await response.arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
  await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);
 }
}
const mime={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{try{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/__netplay_driver.html'){res.setHeader('content-type','text/html');return res.end('<!doctype html><body><button id="start">Start test</button><div id="a" style="width:320px;height:240px"></div><div id="b" style="width:320px;height:240px"></div><div id="c" style="width:320px;height:240px"></div></body>');}
 const path=resolve(root,'.'+decodeURIComponent(pathname));if(!path.startsWith(root+sep))throw new Error('Invalid path');
 if(!(await stat(path)).isFile())throw new Error('Not a file');
 res.setHeader('content-type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));
}catch{res.statusCode=404;res.end('Not found');}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {chromium}=await import('playwright');let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||process.env.ARCADE_CHROMIUM||undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const legacy of [true,false]){
  const context=await browser.newContext();const page=await context.newPage();const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/__netplay_driver.html`);await page.locator('#start').click();
  const result=await page.evaluate(async legacy=>{
   const {RetroEmulator}=await import('/retro/emulator.mjs');
   const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
   const wait=async(predicate,message)=>{const deadline=Date.now()+15000;while(!predicate()){if(Date.now()>deadline)throw new Error(message);await sleep(20);}};
   // Original 6502 fixture: reads both NES controllers every vertical blank,
   // accumulates their A-button presses in RAM, and draws a changing palette.
   const code=[];const emit=(...bytes)=>code.push(...bytes);const lda=value=>emit(0xa9,value);const sta=address=>emit(0x8d,address&255,address>>8);
   emit(0x78,0xd8,0xa2,0xff,0x9a,0xe8,0x8e,0x00,0x20,0x8e,0x01,0x20,0x8e,0x10,0x40);lda(0);sta(0);sta(1);
   const loop=0x8000+code.length;emit(0x2c,0x02,0x20,0x10,0xfb);lda(1);sta(0x4016);lda(0);sta(0x4016);
   emit(0xad,0x16,0x40,0x29,1,0x18,0x65,0,0x85,0,0xad,0x17,0x40,0x29,1,0x18,0x65,1,0x85,1);
   lda(0x3f);sta(0x2006);lda(0);sta(0x2006);emit(0xa5,0,0x29,0x0f,0x09,0x10);sta(0x2007);emit(0x4c,loop&255,loop>>8);
   const rom=new Uint8Array(16+16384);rom.set([0x4e,0x45,0x53,0x1a,1,0]);rom.fill(0xea,16);rom.set(code,16);for(const offset of [0x3ffa,0x3ffc,0x3ffe])rom.set([0,0x80],16+offset);
   const game={id:'original-netplay-controller-v1',system:'nes',title:'Original netplay test',fileName:'test.nes'};
   const emus=[],probes=[];const failures=[];let divergence=false;
   const settings={coreBase:location.origin+'/test-results/retro-smoke-assets/',networkAllowed:false,legacy,coreOptions:{webgl2Enabled:legacy?'disabled':'enabled'}};
   for(const [index,id] of ['a','b'].entries()){
    const emu=new RetroEmulator(document.querySelector('#'+id));const info=await emu.load({game,rom:new Blob([rom]),settings:{...settings,sessionOnly:index===1}});
    const probe={goal:0,completed:0,nativeStart:emu.frame.contentWindow.EJS_emulator.gameManager.getFrameNum(),info};probes.push(probe);emus.push(emu);
    emu.startNetplay({beforeFrame:({frame})=>{
     if(frame>=probe.goal)return null;
     const inputs=Array.from({length:4},()=>Array(24).fill(0));
     // Both A and B mappings are set so the fixture observes either core mapping.
     inputs[0][0]=inputs[0][8]=(frame%37)<18?1:0;
     inputs[1][0]=inputs[1][8]=(frame%23)<11?1:0;
     if(divergence&&index===1)inputs[0][0]=inputs[0][8]=1;
     return inputs;
    },onFrame:({frame})=>probe.completed=frame,onError:error=>failures.push(error.message)});
   }
   await sleep(350);const held=emus.map((emu,index)=>emu.frame.contentWindow.EJS_emulator.gameManager.getFrameNum()===probes[index].nativeStart);
   const initial=emus[0].saveState();await Promise.all(emus.map(emu=>emu.loadNetplayState(initial,0)));
   const initialHashes=await Promise.all(emus.map(emu=>emu.netplayStateHash()));
   const hostFS=emus[0].frame.contentWindow.EJS_emulator.gameManager.FS,guestFS=emus[1].frame.contentWindow.EJS_emulator.gameManager.FS;
   const mounts={host:hostFS.lookupPath('/data/saves').node.mount.type===hostFS.filesystems.IDBFS,guest:guestFS.lookupPath('/data/saves').node.mount.type===guestFS.filesystems.MEMFS};
   hostFS.writeFile('/data/saves/netplay-preserve.srm',new Uint8Array([11,22,33]));await new Promise((resolve,reject)=>hostFS.syncfs(false,error=>error?reject(error):resolve()));
   guestFS.writeFile('/data/saves/netplay-preserve.srm',new Uint8Array([90,91,92]));const guestRam=await emus[1].saveRam();
   probes[0].goal=180;await sleep(700);probes[1].goal=180;await wait(()=>probes.every(probe=>probe.completed===180)||failures.length,'The synchronized fixture stopped before 180 frames.');
   const equalHashes=await Promise.all(emus.map(emu=>emu.netplayStateHash()));
   const denied=[];for(const fn of [()=>emus[0].applyCheats([{code:'TPAAAP',enabled:true}]),()=>emus[0].setCoreOption('fceumm_turbo_enable','Both'),()=>emus[0].setFastForward(true),()=>emus[0].setRewind(true),()=>emus[0].loadState(initial)])try{await fn();denied.push(false);}catch{denied.push(true);}
   const directInput=emus[0].input(0,0,1),pause=emus[0].pause(),resume=emus[0].resume();
   divergence=true;probes.forEach(probe=>probe.goal=240);await wait(()=>probes.every(probe=>probe.completed===240)||failures.length,'The divergent fixture stopped before 240 frames.');
   const divergentHashes=await Promise.all(emus.map(emu=>emu.netplayStateHash()));
   const checkpoint=emus[0].saveState();await Promise.all(emus.map(emu=>emu.loadNetplayState(checkpoint,240)));
   const recoveredHashes=await Promise.all(emus.map(emu=>emu.netplayStateHash()));
   emus.forEach(emu=>emu.stopNetplay());const pausedNative=emus.map(emu=>emu.frame.contentWindow.EJS_emulator.gameManager.getFrameNum());await sleep(200);
   const stopped=emus.map((emu,index)=>emu.frame.contentWindow.EJS_emulator.gameManager.getFrameNum()===pausedNative[index]);
   emus[0].resume();await sleep(250);const resumed=emus[0].frame.contentWindow.EJS_emulator.gameManager.getFrameNum()>pausedNative[0];emus[0].pause();
   const {RetroNetplay,createSyncConfiguration,syncManifest}=await import('/retro/netplay.mjs');
   const romHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rom))).map(value=>value.toString(16).padStart(2,'0')).join('');
   const configuration=createSyncConfiguration({core:'fceumm',legacy,fileName:'test.nes'});
   const manifest=await syncManifest({...game,core:'fceumm',sha256:romHash},configuration);
   const roomState={code:'TEST00',mode:'sync',hostId:'host',slots:['host','guest',null,null],members:[{id:'host',connected:true},{id:'guest',connected:true}],sync:manifest};
   const sessions=[],wire={messages:0,checkpoints:[],types:{}};const delivery=[Promise.resolve(),Promise.resolve()];let wireClosed=false;
   for(let index=0;index<2;index++){
    const room={room:structuredClone(roomState),isHost:index===0,memberId:index===0?'host':'guest',isDataOpen:()=>true,sendData(id,message){
     if(message.type==='frame'&&message.frame>=240)return false;
     wire.messages++;wire.types[message.type]=(wire.types[message.type]||0)+1;
     if(message.type==='continue')wire.checkpoints.push(message.frame);
     const copy=structuredClone(message),delay=30+(wire.messages%3)*3;
     const arrive=performance.now()+delay;delivery[index]=delivery[index].then(()=>sleep(Math.max(0,arrive-performance.now()))).then(()=>{if(!wireClosed)sessions[1-index]?.receive(index===0?'host':'guest',copy);});return true;
    }};
    sessions.push(new RetroNetplay({room,emulator:emus[index],configuration,onStatus:status=>{if(status.type==='error')failures.push(status.message);}}));
   }
   await sessions[0].start();await sessions[1].start();
   let hostSaveChecked=false;const touch=setInterval(()=>{if(!hostSaveChecked&&sessions[0].nextFrame>80){hostSaveChecked=true;emus[0].saveRam().catch(error=>failures.push(error.message));}sessions.forEach((session,index)=>{const values=Array(24).fill(0);values[0]=values[8]=Math.floor(performance.now()/90+index)%2;session.setInput(index,values);});},40);
   try{await wait(()=>sessions.every(session=>session.nextFrame===240&&session.phase==='running')||failures.length,'Real coordinator did not finish two checkpoints.');}
   finally{clearInterval(touch);}
   const networkHashes=await Promise.all(emus.map(emu=>emu.netplayStateHash()));
   const network={frames:sessions.map(session=>session.nextFrame),phases:sessions.map(session=>session.phase),hashes:networkHashes,wire};
   wireClosed=true;sessions.forEach(session=>session.destroy());
   await emus[1].stop();
   const check=new RetroEmulator(document.querySelector('#c'));await check.load({game,rom:new Blob([rom]),settings});check.pause();
   const preserved=Array.from(check.frame.contentWindow.EJS_emulator.gameManager.FS.readFile('/data/saves/netplay-preserve.srm'));
   await check.stop();await emus[0].stop();
   return {network,legacy,held,initialHashes,equalHashes,divergentHashes,recoveredHashes,mounts,guestRam,denied,directInput,pause,resume,stopped,resumed,preserved,failures,statesBytes:initial.length,capabilities:probes.map(probe=>probe.info)};
  },legacy);
  assert.deepEqual(result.failures,[]);assert.deepEqual(errors,[]);
  assert.deepEqual(result.network.frames,[240,240]);assert.deepEqual(result.network.phases,['running','running']);assert.equal(result.network.hashes[0],result.network.hashes[1]);assert.deepEqual(result.network.wire.checkpoints,[120,240]);assert(result.held.every(Boolean));assert(result.stopped.every(Boolean));assert(result.resumed);
  for(const pair of [result.initialHashes,result.equalHashes,result.recoveredHashes])assert.equal(pair[0],pair[1]);
  assert.notEqual(result.divergentHashes[0],result.divergentHashes[1],'Different actual game inputs must change native state.');
  assert(result.denied.every(Boolean));assert.equal(result.directInput,false);assert.equal(result.pause,false);assert.equal(result.resume,false);
  assert.deepEqual(result.mounts,{host:true,guest:true});assert.equal(result.guestRam,null);assert.deepEqual(result.preserved,[11,22,33]);
  for(const cap of result.capabilities){assert.equal(cap.netplay,true);assert.equal(cap.legacy,legacy);assert.equal(cap.threads,false);}
  console.log('PASS real NES frame synchronization, input divergence, checkpoint recovery, and guest save isolation:',JSON.stringify({legacy,statesBytes:result.statesBytes,frames:240,hash:result.equalHashes[0],mounts:result.mounts,network:result.network}));
  await context.close();
 }
}finally{await browser?.close();server.close();}
