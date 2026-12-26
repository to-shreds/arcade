#!/usr/bin/env node
// UI integration fixtures only. Actual emulator execution and real WebRTC are
// exercised by separate adapter/room tests; this suite does not claim gameplay.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const emulatorFixture = `
export class RetroEmulator extends EventTarget {
 constructor(container,{onStatus}={}){super();this.container=container;this.onStatus=onStatus;this.capabilities=null;this.inputs=[];this.cheats=[];globalThis.__retroEmulator=this;}
 async load(options){this.options=options;if(options.settings?.sessionOnly&&globalThis.__delaySyncLoad)await new Promise((resolve,reject)=>{this.rejectLoad=()=>reject(new DOMException('Cancelled','AbortError'));});this.capabilities={states:true,rewind:true,cheats:true,netplay:true,legacy:options.settings?.legacy===true};this.loadCount=(this.loadCount||0)+1;this.container.innerHTML='<canvas width="320" height="240" aria-label="Emulator UI fixture"></canvas>';const c=this.container.firstChild;c.getContext('2d').fillRect(0,0,320,240);this.onStatus?.({message:'UI emulator fixture ready'});}
 async stop(){this.rejectLoad?.();this.rejectLoad=null;this.capabilities=null;this.container.replaceChildren();}
 input(port,index,value){this.inputs.push({port,index,value});}
 pause(){this.paused=true;}resume(){this.paused=false;}
 saveState(){return new Uint8Array([1,3,5,7,9]);}loadState(bytes){this.restored=Array.from(bytes);}
 async saveRam(){this.saveRamCalls=(this.saveRamCalls||0)+1;return new Uint8Array([2,4,6,8]);}async importRam(bytes){this.ram=Array.from(bytes);}
 async applyCheats(cheats){this.cheats=cheats;return {backup:this.saveState()};}
 async captureStream(){return this.container.firstChild.captureStream(30);}stopCapture(){this.captureStops=(this.captureStops||0)+1;}
 setVolume(value){this.volume=value;}setFastForward(value){this.fastForward=value;}setRewind(value){this.rewind=value;}
 getCoreOptions(){return [];}setCoreOption(){}
}
`;
const roomFixture = `
export function parseRetroInvite(value){return String(value).includes('ABCDEF.')?{code:'ABCDEF',invite:'a'.repeat(48)}:null;}
export class RetroRoomClient {
 constructor(options){this.options=options;this.room=null;this.memberId=null;this.inputs=[];this.sentData=[];this.hostCalls=0;globalThis.__retroRoom=this;}
 get isHost(){return this.room?.hostId===this.memberId;}
 async leave(){this.room=null;this.memberId=null;this.options.onState(null);}
 async host({game,localPorts,mode='stream',sync}){this.hostCalls++;this.memberId='host';this.room={code:this.hostCalls===1?'ABCDEF':'ABCDEG',game,mode,sync,hostId:'host',slots:Array.from({length:4},(_,i)=>localPorts.includes(i)?'host':null),members:[{id:'host',name:'Host',connected:true}],locked:false};this.options.onState(this.room);}
 async join(){this.memberId='guest';this.room={code:'ABCDEF',game:{id:'fixture',title:'Remote Fixture',system:'n64'},hostId:'host',slots:['host','guest',null,null],members:[{id:'host',name:'Host',connected:true},{id:'guest',name:'Guest',connected:true}],locked:false,...globalThis.__nextSyncRoom};this.options.onState(this.room);}
 isDataOpen(){return true;}
 sendData(id,message){this.sentData.push({id,message});if(message.type==='describe'&&globalThis.__nextSyncConfiguration)queueMicrotask(()=>this.options.onData(id,{type:'configuration',configuration:__nextSyncConfiguration,manifest:this.room.sync}));return true;}
 async setQuality(){}async setRelay(){}sendInput(port,input){this.inputs.push({port,input});}
 async assign(port,id){this.room.slots[port]=id;this.options.onState(this.room);}
 async lock(value){this.room.locked=value;this.options.onState(this.room);}async kick(){}
 inviteUrl(base){return base+'#retro=ABCDEF.'+'a'.repeat(48);}
}
`;
const netplayFixture=`
export const createSyncConfiguration=configuration=>({...configuration,coreOptions:{...configuration.coreOptions}});
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,'0')).join('');
export async function syncManifest(game,configuration){return{protocol:1,runtime:'4.2.3',core:game.core,romHash:game.sha256,configurationHash:await digest(configuration)};}
export async function verifySyncConfiguration(configuration,manifest){if(await digest(configuration)!==manifest.configurationHash)throw Error('Settings mismatch');return configuration;}
export class RetroNetplay{
 constructor({room,emulator,configuration,onStatus}){this.room=room;this.emulator=emulator;this.configuration=configuration;this.onStatus=onStatus;this.inputs=[];globalThis.__netplay=this;}
 async start(){this.started=true;this.onStatus({type:'ready',message:'Synchronized UI fixture ready'});}
 receive(){}peerState(){}updateRoom(){}setInput(port,values){this.inputs.push({port,values});}
 async resynchronize(){this.resynced=true;}
 destroy(){this.destroyed=true;this.emulator.pause();}
}
`;
const runtimeFixture=`export async function downloadConsole(){return true;} export async function cachedConsole(){return null;} export function releaseConsoleAssets(){}`;
const rom={name:'Family_Fixture.z64',mimeType:'application/octet-stream',buffer:Buffer.from([0x80,0x37,0x12,0x40,1,2,3,4,5,6])};
const cheatFile={name:'fixture.cht',mimeType:'text/plain',buffer:Buffer.from('cheats = 3\ncheat0_desc = "Infinite lives"\ncheat0_code = "80000000 0001"\ncheat0_enable = true\ncheat1_desc = "Choose item"\ncheat1_code = "80000001 ????"\ncheat2_desc = "Memory search"\ncheat2_code = "80000002 0001"\ncheat2_handler = 1\n')};
const fixture=await startStaticFixture(),browser=await chromium.launch(browserLaunchOptions),errors=[],results=[];
await mkdir('test-results/retro-app',{recursive:true});
try{
  if(!process.argv.includes('--sync-only')){
  if(!process.argv.includes('--recommend-only')){
  // TV search is an explicit action, not a text field in the D-pad focus path.
  for(const viewport of [{width:960,height:540},{width:740,height:360}]){
    const context=await browser.newContext({viewport});
    await context.addInitScript(()=>{globalThis.ArcadeTvPads={};});
    await context.route('**/retro/netplay.mjs',route=>route.fulfill({contentType:'text/javascript',body:netplayFixture}));
    await context.route('**/retro/emulator.mjs',route=>route.fulfill({contentType:'text/javascript',body:emulatorFixture}));
    await context.route('**/retro/rooms.mjs',route=>route.fulfill({contentType:'text/javascript',body:roomFixture}));
    await context.route('**/retro/runtime.mjs',route=>route.fulfill({contentType:'text/javascript',body:runtimeFixture}));
    await context.route('https://raw.githubusercontent.com/to-shreds/Misc/main/ROMs/library.json',route=>{errors.push('Retired catalog request');return route.abort();});
    const page=await context.newPage();page.on('pageerror',error=>errors.push('TV entry '+viewport.width+': '+error.message));
    await page.goto(fixture.base+'/retro/');await page.waitForFunction(()=>document.querySelectorAll('#systems button').length===15&&!document.querySelector('#refresh').disabled);
    assert(await page.locator('#connectTVStorage').isVisible());assert(await page.locator('#connectLibraryHint').isVisible());
    assert.equal(await page.locator('#emptyLibrary a').count(),0);
    const search=page.locator('#openLibrarySearch'),field=page.locator('#search');
    assert(await search.isVisible());assert(await field.isHidden());
    await search.focus();await page.keyboard.press('Tab');assert(await field.isHidden());
    await page.locator('#romPicker').setInputFiles(rom);await page.locator('#confirmLocal').click();
    await page.waitForFunction(()=>document.activeElement.id==='startGame');
    await page.locator('#closeMenu').click();
    await search.focus();await page.keyboard.press('Enter');await field.waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'search');
    await field.fill('Family');assert.equal(await page.locator('#gameGrid .game-card').count(),1);
    await field.press('Enter');assert(await field.isHidden());assert.equal(await search.textContent(),'Search: Family');
    await search.click();await field.fill('not found');await page.locator('#finishLibrarySearch').click();
    await page.locator('#clearLibraryFilters').click();assert(await field.isHidden());
    assert.equal(await page.evaluate(()=>document.activeElement.id),'openLibrarySearch');
    await page.locator('#gameGrid .game-card').click();
    await page.waitForFunction(()=>document.activeElement.id==='startGame');
    const geometry=await page.locator('#startGame').evaluate(button=>{const r=button.getBoundingClientRect(),b=button.closest('.dialog-body').getBoundingClientRect();return{visible:r.top>=b.top-1&&r.bottom<=b.bottom+1,first:r.top<document.querySelector('#coreSelect').getBoundingClientRect().top};});
    assert.ok(geometry.visible&&geometry.first,'Play is visible above core selection');assert.equal(await page.locator('#coreSelect').inputValue(),'parallel_n64');
    await page.keyboard.press('Enter');await page.locator('#menuOverlay').waitFor({state:'hidden'});
    assert(await page.locator('#playScreen').isVisible());assert.equal(await page.evaluate(()=>__retroEmulator.loadCount),1);
    await context.close();console.log('PASS TV deliberate search and primary launch at '+viewport.width+'x'+viewport.height);
  }
  for(const viewport of [{width:1280,height:800},{width:320,height:568},{width:740,height:360}]){
    const context=await browser.newContext({viewport,hasTouch:viewport.width<800});
    await context.addInitScript(width=>{globalThis.__pads=[];Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>globalThis.__pads});globalThis.__orientation=[];globalThis.__fullscreenRequests=0;
      if(width===320)globalThis.ArcadeNative={setGameOrientation:value=>__orientation.push(value),hasOfflineArchive:()=>false};
      if(width===740)Element.prototype.requestFullscreen=function(){__fullscreenRequests++;return Promise.reject(Error('Fullscreen not supported'));};
    },viewport.width);
    await context.route('**/retro/netplay.mjs',route=>route.fulfill({contentType:'text/javascript',body:netplayFixture}));
    await context.route('**/retro/emulator.mjs',route=>route.fulfill({contentType:'text/javascript',body:emulatorFixture}));
    await context.route('**/retro/rooms.mjs',route=>route.fulfill({contentType:'text/javascript',body:roomFixture}));
    await context.route('**/retro/runtime.mjs',route=>route.fulfill({contentType:'text/javascript',body:runtimeFixture}));
    await context.route('https://raw.githubusercontent.com/to-shreds/Misc/main/ROMs/library.json',route=>{errors.push('Retired catalog request');return route.abort();});
    await context.route('**/retro/cheat-index.json',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({schema:1,commit:'a'.repeat(40),games:[{system:'n64',title:'Family Fixture (USA)',path:'cht/Nintendo 64/Family Fixture (USA).cht'}]})}));
    await context.route('https://raw.githubusercontent.com/libretro/libretro-database/**',route=>route.fulfill({contentType:'text/plain',body:'cheat0_desc = "Database health"\ncheat0_code = "80000003 0001"\n'}));
    const page=await context.newPage();page.on('pageerror',error=>errors.push(`${viewport.width}: ${error.message}`));
    await page.goto(`${fixture.base}/retro/`);await page.waitForFunction(()=>document.querySelectorAll('#systems button').length===15&&!document.querySelector('#refresh').disabled);
    assert(await page.locator('#emptyLibrary').isVisible());assert.match(await page.locator('#emptyLibrary').innerText(),/Ready for your games/);
    assert.equal(await page.locator('#romPicker').getAttribute('accept'),null,'Android file picker is not MIME restricted');
    await page.locator('#romPicker').setInputFiles(rom);await page.locator('#pickerOverlay').waitFor({state:'visible'});assert.equal(await page.locator('#localSystem').inputValue(),'n64');await page.locator('#confirmLocal').click();
    await page.waitForFunction(()=>document.querySelector('#coreSelect')?.value==='parallel_n64');
    await page.waitForFunction(()=>document.querySelector('#selectedInfo h3')?.textContent==='Family Fixture');
    await page.locator('[data-tab="saves"]').click();assert(await page.locator('#saveState').isDisabled());assert(await page.locator('#loadState').isDisabled());
    await page.locator('[data-tab="game"]').click();await page.locator('#favoriteGame').click();await page.locator('#closeMenu').click();await page.locator('#viewFilter').selectOption('favorites');assert.equal(await page.locator('.game-card').count(),1);
    await page.locator('#search').fill('not a game');assert.equal(await page.locator('.game-card').count(),0);await page.locator('#search').fill('Family');assert.equal(await page.locator('.game-card').count(),1);
    await page.locator('[data-system="nes"]').click();assert.equal(await page.locator('.game-card').count(),0);await page.locator('[data-system="n64"]').click();await page.locator('.game-card').click();
    await page.locator('[data-tab="cheats"]').click();await page.locator('#cheatPicker').setInputFiles(cheatFile);await page.waitForFunction(()=>document.querySelectorAll('#cheatsList .cheat-row').length===3);
    assert.equal(await page.locator('#cheatsList input:checked').count(),0);assert(await page.getByRole('checkbox',{name:'Enable Choose item'}).isDisabled());assert(await page.getByRole('checkbox',{name:'Enable Memory search'}).isDisabled());
    await page.locator('#browseCheats').click();await page.locator('#databaseResults button').waitFor();await page.locator('#databaseResults button').click();await page.waitForFunction(()=>document.querySelectorAll('#cheatsList .cheat-row').length===4);assert.equal(await page.locator('#cheatsList input:checked').count(),0);
    await page.locator('[data-tab="game"]').click();
    if(viewport.width===740){
      // Favoriting above downloads the ROM and shows a success toast. Settle
      // that earlier action before attributing any toast to fullscreen launch.
      await page.waitForFunction(()=>!document.querySelector('#startGame').disabled);
      const previousToast=await page.locator('#toast').evaluate(node=>({visible:!node.hidden,text:node.textContent}));
      assert.ok(!previousToast.visible||previousToast.text==='Family Fixture downloaded.',`unexpected pre-launch notification: ${previousToast.text}`);
      if(previousToast.visible)console.log('Settling the earlier favorite-download success notice before testing fullscreen failure.');
      await page.locator('#toast').waitFor({state:'hidden'});
    }
    await page.locator('#startGame').click();await page.locator('#menuOverlay').waitFor({state:'hidden'});assert(await page.locator('#playScreen').isVisible());
    assert(await page.locator('#dpad').isVisible(),'N64 D-pad is available at every viewport');
    assert(await page.locator('#stick').isVisible(),'N64 retains its separate analog stick');
    assert(await page.evaluate(()=>document.documentElement.classList.contains('retro-expanded')),'launch automatically expands the game');
    if(viewport.width===320)assert.deepEqual(await page.evaluate(()=>__orientation),['landscape']);
    if(viewport.width===740){
      assert.equal(await page.evaluate(()=>__fullscreenRequests),1);
      const stage=await page.locator('#gameStage').boundingBox();assert.ok(stage.width>=viewport.width-1&&stage.height>=viewport.height-1,'landscape fallback fills viewport');
      const launchToast=await page.locator('#toast').evaluate(node=>({visible:!node.hidden,text:node.textContent}));
      assert.ok(!launchToast.visible,`unsupported native API is not a game error: ${launchToast.text}`);
    }
    const pressDirection=async index=>{
      const button=page.locator('#dpad [data-input="'+index+'"]'),box=await button.boundingBox();
      assert.ok(box&&box.width>=29&&box.height>=29,'D-pad target is visible');
      await page.evaluate(()=>{__retroEmulator.inputs=[];});
      if(viewport.width<800){
        const session=await context.newCDPSession(page);
        const point={x:box.x+box.width/2,y:box.y+box.height/2};
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
        await page.waitForFunction(index=>__retroEmulator.inputs.some(i=>i.port===0&&i.index===index&&i.value===1),index);
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await session.detach();
      }else{
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
        await page.waitForFunction(index=>__retroEmulator.inputs.some(i=>i.port===0&&i.index===index&&i.value===1),index);await page.mouse.up();
      }
      await page.waitForFunction(index=>__retroEmulator.inputs.some(i=>i.port===0&&i.index===index&&i.value===0),index);
    };
    for(const index of [4,5,6,7])await pressDirection(index);
    await page.evaluate(()=>{
      globalThis.__pads=[0,1].map(index=>({index,id:`Fixture Bluetooth ${index}`,connected:true,mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}));
      __pads[0].buttons[0]={pressed:true,value:1};__pads[1].buttons[1]={pressed:true,value:1};
    });
    await page.waitForFunction(()=>__retroEmulator.inputs.some(i=>i.port===0&&i.index===0&&i.value===1)&&__retroEmulator.inputs.some(i=>i.port===1&&i.index===1&&i.value===1));
    assert(await page.locator('#touchControls').isHidden(),'touch controls auto-hide after controllers claim seats');
    await page.evaluate(()=>{__pads=[];});await page.waitForFunction(()=>document.querySelector('#padCount').textContent==='0');
    assert(await page.locator('#touchControls').isVisible());
    await page.locator('#playMenu').click();await page.locator('[data-tab="cheats"]').click();
    await page.evaluate(async()=>{const {RetroLibrary}=await import('/retro/library.mjs');globalThis.__originalRetroWrite=RetroLibrary.prototype.write;RetroLibrary.prototype.write=function(store,value){if(store==='saves')throw Error('Storage fixture full');return __originalRetroWrite.call(this,store,value);};});
    await page.getByRole('checkbox',{name:'Enable Infinite lives'}).click();await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent==='Storage fixture full');
    assert.equal(await page.getByRole('checkbox',{name:'Enable Infinite lives'}).isChecked(),false);assert.equal(await page.evaluate(()=>__retroEmulator.cheats.length),0,'failed backup prevents native cheat changes');
    await page.evaluate(async()=>{const {RetroLibrary}=await import('/retro/library.mjs');RetroLibrary.prototype.write=__originalRetroWrite;});
    await page.getByRole('checkbox',{name:'Enable Infinite lives'}).check();await page.waitForFunction(()=>__retroEmulator.cheats.length===1);
    await page.locator('[data-tab="saves"]').click();await page.locator('#saveState').click();await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent==='State saved.');await page.locator('#loadState').click();await page.waitForFunction(()=>Array.isArray(__retroEmulator.restored));
    assert.equal(await page.evaluate(()=>__retroEmulator.restored.join(',')),'1,3,5,7,9');
    for(const tab of ['game','controllers','cheats','saves','room','options']){
      await page.locator(`[data-tab="${tab}"]`).click();
      const overflow=await page.evaluate(()=>({width:document.documentElement.scrollWidth,inner:innerWidth,dialog:document.querySelector('#menuOverlay .dialog').getBoundingClientRect().toJSON(),body:document.querySelector('.dialog-body').getBoundingClientRect().toJSON()}));
      assert(overflow.width<=overflow.inner+1,`no horizontal overflow ${viewport.width} ${tab}`);assert(overflow.dialog.bottom<=viewport.height+1,`dialog fits ${viewport.width} ${tab}`);assert(overflow.body.height>40,`scrollable menu body ${viewport.width} ${tab}`);
    }
    await page.locator('#closeMenu').click();await page.locator('#backLibrary').click();await page.locator('#libraryScreen').waitFor({state:'visible'});
    assert(!(await page.evaluate(()=>document.documentElement.classList.contains('retro-expanded'))),'return to library restores layout');
    if(viewport.width===320)assert.equal(await page.evaluate(()=>__orientation.at(-1)),'any');
    await page.locator('#viewFilter').selectOption('all');await page.locator('#search').fill('');
    assert.equal(await page.locator('#recentGames .recent-game strong').textContent(),'★ Family Fixture');
    await page.locator('#recentGames button[aria-label="See all recently played games"]').click();assert.equal(await page.locator('#viewFilter').inputValue(),'recent');
    assert.equal(await page.locator('#gameGrid .game-card').count(),1);
    await page.locator('#joinRoom').click();await page.locator('#joinName').fill('Bob');await page.locator('#joinCode').fill(`ABCDEF.${'a'.repeat(48)}`);await page.locator('#joinForm button[type="submit"]').click();await page.waitForFunction(()=>document.querySelector('#roomRole').textContent==='Guest');
    await page.locator('[data-tab="saves"]').click();for(const id of ['saveState','loadState','exportState','importState','exportRam','importRam'])assert(await page.locator(`#${id}`).isDisabled(),`guest ${id} disabled`);
    await page.locator('[data-tab="cheats"]').click();for(const id of ['browseCheats','addCheat','importCheats','disableCheats'])assert(await page.locator(`#${id}`).isDisabled(),`guest ${id} disabled`);
    await page.locator('[data-tab="game"]').click();await page.locator('#menuHome').click();await page.waitForURL(url=>!url.pathname.includes('/retro/'));
    results.push(`${viewport.width}×${viewport.height}`);await context.close();
  }
  for(const mode of ['nearby','native-archive','offline']){
    const context=await browser.newContext({viewport:{width:390,height:844}}),external=[];
    await context.addInitScript(mode=>{globalThis.__pads=[];Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>__pads});if(mode==='native-archive')globalThis.ArcadeNative={hasOfflineArchive:()=>true};if(mode==='offline')Object.defineProperty(navigator,'onLine',{configurable:true,value:false});},mode);
    await context.route('**/retro/netplay.mjs',route=>route.fulfill({contentType:'text/javascript',body:netplayFixture}));
    await context.route('**/retro/emulator.mjs',route=>route.fulfill({contentType:'text/javascript',body:emulatorFixture}));
    await context.route('**/retro/rooms.mjs',route=>route.fulfill({contentType:'text/javascript',body:roomFixture}));
    await context.route('**/retro/runtime.mjs',route=>route.fulfill({contentType:'text/javascript',body:runtimeFixture}));
    await context.route('https://**',route=>{external.push(route.request().url());return route.abort();});
    const page=await context.newPage();page.on('pageerror',error=>errors.push(`${mode}: ${error.message}`));
    await page.goto(`${fixture.base}/retro/${mode==='nearby'?'?_arcadeTransport=nearby':''}`);await page.waitForFunction(()=>document.querySelectorAll('#systems button').length===15&&!document.querySelector('#refresh').disabled);
    await page.locator('#romPicker').setInputFiles(rom);await page.locator('#confirmLocal').click();await page.waitForFunction(()=>document.querySelector('#selectedInfo h3')?.textContent==='Family Fixture');
    await page.locator('#cacheGame').click();await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent.includes('Go online'));
    await page.locator('#hostRoom').click();await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent.includes('Internet rooms are unavailable'));
    await page.locator('#startGame').click();await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent.includes('Download this console once while online'));
    assert.deepEqual(external,[],`${mode} makes no public network requests`);await context.close();
  }
  {
    const context=await browser.newContext({viewport:{width:900,height:800}});
    await context.addInitScript(()=>{
      const nativeFetch=globalThis.fetch;
      globalThis.__heldRequests=[];globalThis.__holdRequests=false;
      globalThis.fetch=(input,options={})=>{
        if(__holdRequests&&(String(input).startsWith('https://raw.githubusercontent.com/')||String(input).startsWith('https://arcade.test.workers.dev/'))){
          __heldRequests.push({url:String(input),signal:options.signal});
          return new Promise((resolve,reject)=>{const abort=()=>reject(new DOMException('Cancelled','AbortError'));if(options.signal?.aborted)abort();else options.signal?.addEventListener('abort',abort,{once:true});});
        }
        return nativeFetch(input,options);
      };
    });
    await context.route('**/retro/netplay.mjs',route=>route.fulfill({contentType:'text/javascript',body:netplayFixture}));
    await context.route('**/retro/emulator.mjs',route=>route.fulfill({contentType:'text/javascript',body:emulatorFixture}));
    await context.route('**/retro/rooms.mjs',route=>route.fulfill({contentType:'text/javascript',body:roomFixture}));
    await context.route('**/retro/runtime.mjs',route=>route.fulfill({contentType:'text/javascript',body:`export async function cachedConsole(){return null;}export function releaseConsoleAssets(){}export async function downloadConsole(library,core,{signal}){globalThis.__runtimeSignal=signal;return new Promise((resolve,reject)=>{const abort=()=>reject(new DOMException('Cancelled','AbortError'));if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});});}`}));
    await context.route('https://raw.githubusercontent.com/to-shreds/Misc/main/ROMs/library.json',route=>{errors.push('Retired catalog request');return route.abort();});
    await context.route('**/retro/cheat-index.json',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({schema:1,commit:'a'.repeat(40),games:[{system:'n64',title:'Family Fixture (USA)',path:'cht/Nintendo 64/Family Fixture (USA).cht'}]})}));
    await context.route('**/retro-shell-fixture',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><title>Transport bridge fixture</title><style>html,body,iframe{width:100%;height:100%;margin:0;border:0}</style><iframe id="retro" src="/retro/"></iframe><script>window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==document.querySelector('iframe').contentWindow||event.data?.type!=='hello')return;window.retroFrameId=event.data.frameId;sendNearby(false);});window.sendNearby=(nearby,frameId=window.retroFrameId)=>document.querySelector('iframe').contentWindow.postMessage({scope:'arcade-multiplayer',bridgeVersion:1,frameId,type:'transport-state',state:{nearby}},location.origin);</script>`}));
    const page=await context.newPage();page.on('pageerror',error=>errors.push(`dynamic Nearby: ${error.message}`));await page.goto(`${fixture.base}/retro-shell-fixture`);await page.waitForFunction(()=>Boolean(window.retroFrameId));
    const frame=page.frames().find(frame=>frame.url().endsWith('/retro/'));assert(frame);
    await frame.waitForFunction(()=>document.querySelectorAll('#systems button').length===15&&!document.querySelector('#refresh').disabled);
    await frame.locator('#romPicker').setInputFiles(rom);await frame.locator('#confirmLocal').click();await frame.waitForFunction(()=>document.querySelector('#selectedInfo h3')?.textContent==='Family Fixture');
    await frame.locator('#hostRoom').click();await frame.waitForFunction(()=>__retroRoom.isHost&&Boolean(__retroEmulator.capabilities));
    await frame.locator('[data-tab="game"]').click();await frame.locator('#cacheGame').click();await frame.waitForFunction(()=>Boolean(window.__runtimeSignal));
    await frame.evaluate(()=>{
      sessionStorage.setItem('arcade.content-storage.v1',JSON.stringify({endpoint:'https://arcade.test.workers.dev',token:'fixture-r2-key'}));
      __holdRequests=true;document.querySelector('#refresh').click();
    });
    await frame.waitForFunction(()=>__heldRequests.length===2);
    assert(await frame.evaluate(()=>__heldRequests.every(item=>item.url.startsWith('https://arcade.test.workers.dev/'))));
    await frame.locator('[data-tab="cheats"]').click();await frame.locator('#browseCheats').click();await frame.locator('#databaseResults button').click();await frame.waitForFunction(()=>__heldRequests.length===3);
    await page.evaluate(()=>sendNearby(true,'wrong_frame'));await frame.evaluate(()=>window.postMessage({scope:'arcade-multiplayer',bridgeVersion:1,frameId:parent.retroFrameId,type:'transport-state',state:{nearby:true}},location.origin));
    assert.equal(await frame.evaluate(async()=>(await import('/retro/app.mjs')).internetAllowed()),true,'unrelated frame and child-originated messages cannot change transport');assert.equal(await frame.evaluate(()=>__runtimeSignal.aborted),false);
    await page.evaluate(()=>sendNearby(true));await frame.waitForFunction(()=>__runtimeSignal.aborted&&__heldRequests.every(request=>request.signal?.aborted)&&__retroRoom.room===null);
    assert.equal(await frame.evaluate(async()=>(await import('/retro/app.mjs')).internetAllowed()),false);assert(await frame.locator('#playScreen').isVisible());assert.equal(await frame.evaluate(()=>Boolean(__retroEmulator.capabilities)),true,'host can continue its local game');
    const before=await frame.evaluate(()=>__heldRequests.length);await frame.locator('#databaseResults button').click();await frame.waitForFunction(()=>document.querySelector('#databaseStatus').textContent.includes('Go online'));assert.equal(await frame.evaluate(()=>__heldRequests.length),before,'Nearby cannot start another public cheat request');
    await page.evaluate(()=>sendNearby(false));assert.equal(await frame.evaluate(async()=>(await import('/retro/app.mjs')).internetAllowed()),true);
    await frame.locator('[data-close="cheatBrowserOverlay"]').click();await frame.locator('#closeMenu').click();await frame.locator('#backLibrary').click();await frame.locator('#joinRoom').click();await frame.locator('#joinName').fill('Bob');await frame.locator('#joinCode').fill(`ABCDEF.${'a'.repeat(48)}`);await frame.locator('#joinForm button[type="submit"]').click();await frame.waitForFunction(()=>__retroRoom.room&&!__retroRoom.isHost);
    await page.evaluate(()=>sendNearby(true));await frame.locator('#libraryScreen').waitFor({state:'visible'});assert.equal(await frame.evaluate(()=>__retroRoom.room),null);await context.close();
  }

  }
  // Reproduce the reported large private library at a narrow phone viewport.
  {
    const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true});
    await context.addInitScript(()=>sessionStorage.setItem('arcade.content-storage.v1',JSON.stringify({endpoint:'https://arcade.test.workers.dev',token:'fixture-r2-key'})));
    for(const [path,body] of [['emulator',emulatorFixture],['rooms',roomFixture],['runtime',runtimeFixture],['netplay',netplayFixture]])await context.route('**/retro/'+path+'.mjs',route=>route.fulfill({contentType:'text/javascript',body}));
    await context.route('https://raw.githubusercontent.com/to-shreds/Misc/main/ROMs/library.json',route=>{errors.push('Retired catalog request');return route.abort();});
    const groups=[['Atari',535,'zip'],['GBC',577,'zip'],['N64',1,'z64'],['NES',1047,'zip'],['Genesis',884,'zip']];
    const catalog=groups.flatMap(([folder,count,ext])=>Array.from({length:count},(_,i)=>({key:'ROMS/'+folder+'/'+folder+'_Game_'+(count-i)+'.'+ext,size:4,etag:'fixture',version:'v1'})));
    const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,content-type','access-control-expose-headers':'etag,content-length'};
    await context.route('https://arcade.test.workers.dev/**',async route=>{
      if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
      const url=new URL(route.request().url());
      if(url.pathname.endsWith('/file')){assert.equal(url.searchParams.get('key'),'ROMS/NES/NES_Game_1047.zip');return route.fulfill({status:200,headers:{...cors,etag:'"fixture"','content-length':'4'},contentType:'application/octet-stream',body:Buffer.from([1,2,3,4])});}
      const start=Number(url.searchParams.get('cursor')||0),end=start+250;
      return route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify({version:1,objects:catalog.slice(start,end),cursor:end<catalog.length?String(end):null})});
    });
    let calls=0,unavailable=true;
    await context.route('https://jon-apps-ai.vercel.app/api/arcade-setup',async route=>{
      if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
      calls++;
      assert.equal(route.request().headers().authorization,undefined);
      const body=route.request().postDataJSON(),source=JSON.parse(body.context);
      assert.equal(body.task,'arcade-recommendations');assert.equal(body.consent,true);assert.equal(body.routingVersion,3);assert.equal(source.console,'Nintendo');assert.equal(source.entries.length,1047);
      assert.ok(!body.context.includes('ROMS/'));assert.ok(!body.context.includes('fixture-r2-key'));
      if(unavailable)return route.fulfill({status:502,headers:cors,contentType:'application/json',body:JSON.stringify({error:'Free AI temporarily unavailable.'})});
      return route.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify({provider:'OpenAI',result:{summary:'Try this title',recommendations:[{id:1,reason:'Fixture recommendation'}]},usage:{total_tokens:22}})});
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push('large private list: '+error.message));
    await page.goto(fixture.base+'/retro/');
    await page.waitForFunction(()=>document.querySelector('#libraryStatus').textContent.includes('3044 private games'));
    assert(await page.locator('#connectTVStorage').isHidden());assert(await page.locator('#connectLibraryHint').isHidden());
    await page.locator('[data-system="nes"]').click();assert.equal(await page.locator('#gameGrid .game-card').count(),100);
    assert.equal(await page.locator('#gameGrid .game-card strong').first().textContent(),'NES Game 1');
    assert.match(await page.locator('#visibleCount').textContent(),/1047 games/);
    assert.equal(await page.locator('#gameGrid .game-art').count(),0);
    const geometry=await page.locator('#gameGrid .game-card').first().evaluate(row=>{const a=row.getBoundingClientRect(),b=row.querySelector('strong').getBoundingClientRect();return{height:a.height,visible:b.top>=a.top&&b.bottom<=a.bottom,width:document.documentElement.scrollWidth,inner:innerWidth}});
    assert.ok(geometry.height>=44&&geometry.visible&&geometry.width<=geometry.inner+1,'names fit in nonshrinking rows');
    await page.locator('#nextGames').click();assert.equal(await page.locator('#gameGrid .game-card strong').first().textContent(),'NES Game 101');
    await page.locator('#search').fill('Game 1047');assert.equal(await page.locator('#gameGrid .game-card').count(),1);assert.equal(await page.locator('#gameGrid .game-card strong').textContent(),'NES Game 1047');
    await page.locator('#recommendGames').click();assert.equal(await page.locator('#recommendConsole').inputValue(),'nes');
    await page.locator('#recommendPrompt').fill('Two player games');assert.equal(await page.locator('#recommendToken').count(),0);
    await page.locator('#recommendSubmit').click();assert.equal(calls,0,'no AI calls before adult consent');
    await page.locator('#recommendConsent').check();await page.locator('#recommendSubmit').click();
    await page.waitForFunction(()=>document.querySelector('#recommendStatus').textContent.includes('temporarily unavailable'));assert.equal(await page.locator('#recommendResults .recommend-result').count(),0);
    unavailable=false;await page.locator('#recommendConsent').check();await page.locator('#recommendSubmit').click();
    await page.waitForFunction(()=>document.querySelector('#recommendResults .recommend-result'));assert.equal(await page.locator('#recommendStatus').textContent(),'1 recommendations');
    assert.equal(calls,2);assert.equal(await page.locator('#recommendResults strong').textContent(),'NES Game 1');
    await page.locator('[data-close="recommendationsOverlay"]').click();assert.equal(await page.locator('#recommendToken').count(),0);
    await page.locator('#gameGrid .game-card').click();await page.waitForFunction(()=>document.querySelector('#selectedInfo h3')?.textContent==='NES Game 1047');await page.locator('#startGame').click();
    await page.locator('#menuOverlay').waitFor({state:'hidden'});
    assert(await page.locator('#dpad').isVisible());assert(await page.locator('#stick').isHidden(),'NES does not substitute an analog stick for its D-pad');
    for(const index of [4,5,6,7]){
      await page.evaluate(()=>{__retroEmulator.inputs=[];});await page.locator('#dpad [data-input="'+index+'"]').tap();
      await page.waitForFunction(i=>__retroEmulator.inputs.some(x=>x.port===0&&x.index===i&&x.value===1)&&__retroEmulator.inputs.some(x=>x.port===0&&x.index===i&&x.value===0),index);
    }
    await page.locator('#backLibrary').click();await page.locator('#libraryScreen').waitFor({state:'visible'});
    await page.reload();await page.waitForFunction(()=>document.querySelector('#libraryStatus').textContent.includes('3044 private games'));
    assert.equal(await page.locator('#recentGames .recent-game strong').textContent(),'NES Game 1047');
    await page.locator('#recentGames .recent-game').click();await page.waitForFunction(()=>document.querySelector('#selectedInfo h3')?.textContent==='NES Game 1047');await page.locator('#closeMenu').click();
    await page.locator('#recommendGames').click();await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:false});window.dispatchEvent(new Event('offline'));});
    assert(await page.locator('#recommendationsOverlay').isHidden());assert(await page.locator('#recommendGames').isDisabled());assert.equal(calls,2);
    await context.close();console.log('PASS 3,044 private game list, phone row geometry, A-Z, pagination, console and name filter, scoped AI payload, consent, digital touch input, recent R2 reopen, and offline gate');
  }
  }
  if(!process.argv.includes('--recommend-only'))for(const viewport of [{width:390,height:844},{width:740,height:360}]){
    const context=await browser.newContext({viewport,hasTouch:true});
    await context.route('**/retro/netplay.mjs',route=>route.fulfill({contentType:'text/javascript',body:netplayFixture}));
    await context.route('**/retro/emulator.mjs',route=>route.fulfill({contentType:'text/javascript',body:emulatorFixture}));
    await context.route('**/retro/rooms.mjs',route=>route.fulfill({contentType:'text/javascript',body:roomFixture}));
    await context.route('**/retro/runtime.mjs',route=>route.fulfill({contentType:'text/javascript',body:runtimeFixture}));
    await context.route('https://raw.githubusercontent.com/to-shreds/Misc/main/ROMs/library.json',route=>{errors.push('Retired catalog request');return route.abort();});
    const page=await context.newPage();page.on('pageerror',error=>errors.push('sync '+viewport.width+': '+error.message));
    await page.goto(fixture.base+'/retro/');await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
    const nes={...rom,name:'Family_Fixture.nes'};
    await page.locator('#romPicker').setInputFiles(nes);await page.locator('#confirmLocal').click();await page.locator('#startGame').click();await page.locator('#menuOverlay').waitFor({state:'hidden'});
    await page.locator('#playMenu').click();await page.locator('[data-tab="room"]').click();
    assert.equal(await page.locator('#roomMode').inputValue(),'stream','streaming is the default');
    await page.locator('#createRoom').click();await page.waitForFunction(()=>__retroRoom.room?.mode==='stream');
    await page.evaluate(()=>{__retroEmulator.capabilities.netplay=false;globalThis.__priorStops=__retroEmulator.captureStops||0;});
    await page.locator('#switchRoomMode').click();await page.waitForFunction(()=>document.querySelector('#menuStatus').textContent.includes('not available for this emulator'));
    assert.equal(await page.evaluate(()=>__retroRoom.room.mode),'stream','unsupported fallback keeps the existing streaming room');assert.equal(await page.evaluate(()=>__retroEmulator.captureStops||0),await page.evaluate(()=>__priorStops),'unsupported fallback does not stop video capture');
    await page.evaluate(()=>{__retroEmulator.capabilities.netplay=true;});
    await page.locator('#switchRoomMode').click();await page.waitForFunction(()=>globalThis.__netplay?.started&&__retroRoom.room?.mode==='sync');
    assert.equal(await page.evaluate(()=>__retroEmulator.loadCount),1,'switch preserves the existing host emulator');
    assert.equal(await page.locator('#roomCode').textContent(),'ABCDEG','switch creates a new invitation');
    assert.equal(await page.locator('#roomModeLabel').textContent(),'Synchronized play');
    await page.locator('[data-tab="saves"]').click();for(const id of ['saveState','loadState','exportState','importState','exportRam','importRam'])assert(await page.locator('#'+id).isDisabled(),'synchronized '+id+' guarded');
    await page.locator('[data-tab="cheats"]').click();assert(await page.locator('#addCheat').isDisabled());
    await page.locator('[data-tab="options"]').click();assert(await page.locator('#streamHeight').isDisabled());assert(await page.locator('#fastForward').isDisabled());
    await page.locator('[data-tab="room"]').click();await page.locator('#syncResync').click();assert(await page.evaluate(()=>__netplay.resynced));
    const geometry=await page.locator('#menuOverlay .dialog').evaluate(node=>({right:node.getBoundingClientRect().right,bottom:node.getBoundingClientRect().bottom,scrollWidth:document.documentElement.scrollWidth,width:innerWidth,height:innerHeight}));
    assert.ok(geometry.scrollWidth<=geometry.width+1&&geometry.right<=geometry.width+1&&geometry.bottom<=geometry.height+1,'sync menu fits phone and landscape');
    await page.screenshot({path:'test-results/retro-app/netplay-room-'+viewport.width+'.png'});
    await page.locator('#switchRoomMode').click();await page.waitForFunction(()=>__retroRoom.room?.mode==='stream');assert(await page.evaluate(()=>__netplay.destroyed));
    assert.equal(await page.evaluate(()=>__retroEmulator.loadCount),1,'return to streaming keeps host progress');
    await page.locator('#leaveRoom').click();await page.locator('#closeMenu').click();await page.locator('#backLibrary').click();await page.locator('#libraryScreen').waitFor({state:'visible'});
    await page.evaluate(async bytes=>{
      const {RetroLibrary}=await import('/retro/library.mjs');const library=new RetroLibrary();const file=new File([new Uint8Array(bytes)],'Family_Fixture.nes');const game=await library.localGame(file,'nes');await library.putSave(game,game.core,'ram',new Uint8Array([55,66,77]));
      const {syncManifest,createSyncConfiguration}=await import('/retro/netplay.mjs');globalThis.__nextSyncConfiguration=createSyncConfiguration({core:game.core,legacy:false,coreOptions:{},biosHash:'',fileName:game.fileName});
      globalThis.__nextSyncRoom={mode:'sync',game:{id:game.id,title:game.title,system:game.system,players:2},sync:await syncManifest(game,__nextSyncConfiguration)};globalThis.__guestGame=game;
      globalThis.__guestSaveWrites=0;const write=RetroLibrary.prototype.putSave;RetroLibrary.prototype.putSave=function(...args){__guestSaveWrites++;return write.apply(this,args);};
    },Array.from(nes.buffer));
    await page.locator('#joinRoom').click();await page.locator('#joinName').fill('Bob');await page.locator('#joinCode').fill('ABCDEF.'+'a'.repeat(48));await page.locator('#joinForm button[type="submit"]').click();
    await page.waitForFunction(()=>document.querySelector('#syncOpenFile').disabled===false);assert(await page.locator('#syncGamePicker').isVisible());
    await page.screenshot({path:'test-results/retro-app/netplay-guest-'+viewport.width+'.png'});
    await page.locator('#syncRomPicker').setInputFiles({...nes,buffer:Buffer.from([9,8,7])});await page.waitForFunction(()=>document.querySelector('#syncStatus').textContent.includes('different game file'));
    assert.equal(await page.evaluate(()=>__retroEmulator.loadCount),1,'wrong ROM rejected before starting an emulator');
    await page.evaluate(()=>{globalThis.__delaySyncLoad=true;});await page.locator('#syncRomPicker').setInputFiles(nes);await page.waitForFunction(()=>__retroEmulator.rejectLoad);await page.locator('#syncCancelLoad').click();await page.waitForFunction(()=>!document.querySelector('#syncOpenFile').disabled);
    assert.equal(await page.evaluate(()=>__retroRoom.room.mode),'sync','cancelling emulator boot leaves the invitation available for retry');assert.equal(await page.evaluate(()=>__retroEmulator.capabilities),null,'cancelling stops the incomplete emulator');
    await page.evaluate(()=>{__delaySyncLoad=false;});await page.locator('#syncRomPicker').setInputFiles(nes);await page.waitForFunction(()=>__retroEmulator.options.settings.sessionOnly&&__netplay.started&&!__netplay.destroyed);
    assert.equal(await page.evaluate(()=>__retroEmulator.options.cheats.length),0);assert.equal(await page.evaluate(()=>__retroEmulator.options.settings.rewind),false);
    assert.equal(await page.evaluate(()=>__retroEmulator.ram?.join(',')||''),'','guest does not restore personal save RAM');
    assert(await page.locator('#remoteVideo').isHidden(),'synchronized guest renders its own emulator');
    await page.locator('[data-tab="saves"]').click();assert(await page.locator('#saveState').isDisabled());
    await page.locator('#closeMenu').click();await page.evaluate(()=>{__retroRoom.room=null;__retroRoom.memberId=null;__retroRoom.options.onState(null);});
    await page.locator('#playMenu').click();await page.locator('[data-tab="saves"]').click();assert(await page.locator('#saveState').isDisabled(),'room-ending event cannot remove guest save protection');
    await page.locator('#closeMenu').click();await page.locator('#backLibrary').click();await page.locator('#libraryScreen').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>__guestSaveWrites),0,'guest load, disconnect, and exit write no personal saves');
    assert.equal(await page.evaluate(async()=>{const{RetroLibrary}=await import('/retro/library.mjs');const saved=await new RetroLibrary().getSave(__guestGame,__guestGame.core,'ram');return Array.from(saved.data).join(',');}),'55,66,77','existing personal save survives the guest session');
    await context.close();console.log('PASS synchronized fallback UI '+viewport.width+'×'+viewport.height+': mode switch, host state preservation, settings/cheat guards, ROM mismatch, guest save isolation, and compact layout');
  }
  assert.deepEqual(errors,[],'No unexpected UI errors');if(!process.argv.includes('--sync-only')&&!process.argv.includes('--recommend-only'))console.log(`PASS Retro app UI fixtures at ${results.join(', ')}: local file, favorites/search/filter, independent controller seats, cheats, database import, backup-failure preservation, native saves, guest authority, overflow, Home; Nearby/native-archive/offline guards make zero public requests; authenticated dynamic transport changes cancel downloads and guests while preserving host local play`);
}finally{await browser.close();await fixture.close();}
