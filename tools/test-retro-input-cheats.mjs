#!/usr/bin/env node
import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY_INPUT,validSnapshot,normalizeAxis,defaultProfile,validateProfile,padSnapshot,inputValues,mergeInputs,ControllerHub} from '../retro/controllers.mjs';
import {normalizeCheat,parseCht,parseCheatFile,exportCheats,storedCheats,rememberCheats,findCheatGames,loadDatabaseCheats,MAX_CHEATS,MAX_ACTIVE_CHEATS} from '../retro/cheats.mjs';

function fakeWindow(){const listeners=new Map();return {listeners,navigator:{getGamepads:()=>[]},document:{hidden:false,addEventListener(){},removeEventListener(){}},addEventListener(name,fn){listeners.set(name,fn);},removeEventListener(name){listeners.delete(name);},requestAnimationFrame:()=>1,cancelAnimationFrame(){}};}
function pad(index=0,id='Bluetooth test controller'){return {index,id,connected:true,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};}
function press(device,index,value=true){device.buttons[index]={pressed:value,value:value?1:0};}
function storage(){const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),values};}
function hub(options={}){const output=[],window=fakeWindow();return {window,output,controller:new ControllerHub({storage:storage(),window,onInput:(port,snapshot)=>output.push({port,snapshot}),...options})};}
const game={id:`n64:${'a'.repeat(64)}`,sha256:'a'.repeat(64),system:'n64',title:'Fixture'};

test('controller input rejects malformed/nonfinite snapshots and clamps valid values',()=>{
  assert.equal(validSnapshot({buttons:Array(15).fill(0),axes:[0,0,0,0]}),null);
  const bad=EMPTY_INPUT();bad.axes[0]=NaN;assert.equal(validSnapshot(bad),null);
  bad.axes[0]=Infinity;assert.equal(validSnapshot(bad),null);
  const extreme=EMPTY_INPUT();extreme.buttons[0]=5;extreme.buttons[1]=-1;extreme.axes=[5,-5,.25,-.25];
  const result=validSnapshot(extreme);assert.deepEqual(result.axes,[1,-1,.25,-.25]);assert.deepEqual(result.buttons.slice(0,2),[1,0]);
  assert.deepEqual(inputValues(bad),Array(24).fill(0));
});
test('N64 default gamepad maps A/B/Z and analog directions into exact libretro slots',()=>{
  const device=pad();press(device,0);press(device,1);press(device,6);device.axes=[1,-1,.5,-.5];
  const snap=padSnapshot(device,defaultProfile('n64'),'n64');assert.equal(snap.buttons[0],1);assert.equal(snap.buttons[1],1);assert.equal(snap.buttons[12],1);
  const values=inputValues(snap);assert.equal(values[16],32767);assert.equal(values[17],0);assert.equal(values[18],0);assert.equal(values[19],32767);assert(values[20]>0);assert.equal(values[21],0);assert.equal(values[22],0);assert(values[23]>0);
});
test('N64 C buttons use right-stick directions instead of alternate-map digital slots',()=>{
  for(const [physical,target]of [[2,21],[3,23],[7,22]]){
    const device=pad();press(device,physical);const values=inputValues(padSnapshot(device,defaultProfile('n64'),'n64'));
    assert.equal(values[target],32767);assert.equal(values[8],0);assert.equal(values[9],0);assert.equal(values.filter(Boolean).length,1);
  }
});
test('N64 keyboard provides analog movement, four C directions, D-pad, and A/B/Z',()=>{
  const {controller}=hub();controller.setSystem('n64');controller.setMenuOpen(false);
  const mapping={ArrowRight:16,ArrowLeft:17,ArrowDown:18,ArrowUp:19,KeyD:20,KeyA:21,KeyS:22,KeyF:23,KeyI:4,KeyK:5,KeyJ:6,KeyL:7,KeyZ:0,KeyX:1,Space:12,KeyQ:10,KeyW:11,Enter:3};
  for(const [code,target]of Object.entries(mapping)){
    controller.key({type:'keydown',code,preventDefault(){}});const values=inputValues(controller.keys);
    assert.equal(values[target],target<16?1:32767,code);assert.equal(values.filter(Boolean).length,1,code);
    controller.key({type:'keyup',code,target:{closest:()=>({})}});assert.deepEqual(controller.keys,EMPTY_INPUT(),`${code} releases even over a field`);
  }
});
test('opposite N64 keyboard directions cancel and releasing either preserves the held opposite',()=>{
  const {controller,window}=hub();controller.setSystem('n64');controller.setMenuOpen(false);
  const key=(code,type='keydown')=>controller.key({type,code,preventDefault(){}});
  key('ArrowLeft');key('ArrowRight');assert.equal(controller.keys.axes[0],0);key('ArrowLeft','keyup');assert.equal(inputValues(controller.keys)[16],32767);key('ArrowRight','keyup');assert.equal(controller.keys.axes[0],0);
  key('KeyS');key('KeyF');assert.equal(controller.keys.axes[3],0);key('KeyF','keyup');assert.equal(inputValues(controller.keys)[22],32767);
  window.listeners.get('blur')();assert.equal(controller.heldKeys.size,0);assert.deepEqual(controller.keys,EMPTY_INPUT());
});
test('button remapping can target C directions while preserving unrelated analog axes and swapping a prior binding',()=>{
  const {controller}=hub();controller.setSystem('n64');const device=pad();controller.tick(200,[device]);
  controller.remap(0,21);press(device,5);controller.tick(500,[device]);
  const profile=controller.profile(device);assert.equal(profile.mapping[5],21);assert.equal(profile.mapping[2],11);
  device.axes=[.7,-.7,.5,0];let values=inputValues(padSnapshot(device,profile,'n64'));
  assert.equal(values[21],32767);assert.equal(values[20],0);assert(values[16]>0);assert(values[19]>0);
  press(device,5,false);values=inputValues(padSnapshot(device,profile,'n64'));assert.equal(values[21],0);assert(values[20]>0,'physical stick remains available after the remapped C button releases');
  press(device,2);assert.equal(inputValues(padSnapshot(device,profile,'n64'))[11],1);
});
test('controller calibration and profile validation preserve bounds and remove drift',()=>{
  assert.equal(normalizeAxis(.1,.16),0);assert.equal(normalizeAxis(.2,.16,.2),0);assert.equal(normalizeAxis(-1,.16),-1);
  const validated=validateProfile({mapping:Array(16).fill(-1),axes:[Infinity,4,-1,16],centers:[NaN,2,-2,0],deadzone:9},'n64');
  assert.deepEqual(validated.mapping,defaultProfile('n64').mapping);assert.deepEqual(validated.axes,[0,4,2,3]);assert.deepEqual(validated.centers,[0,.5,-.5,0]);assert.equal(validated.deadzone,.45);
  const {controller}=hub();const device=pad();device.axes=[.1,-.08,.03,0];controller.tick(100,[device]);controller.calibrate(0);assert.deepEqual(controller.profile(device).centers,device.axes);
});
test('two controllers claim separate seats and disconnect releases only their active inputs',()=>{
  const {controller,output}=hub();controller.setMenuOpen(false);const first=pad(0,'Pad A'),second=pad(1,'Pad B');
  press(first,0);press(second,1);controller.tick(200,[first,second]);assert.equal(controller.assignments.get(0),0);assert.equal(controller.assignments.get(1),1);
  let latest=new Map(output.map(v=>[v.port,v.snapshot]));assert(latest.get(0).buttons.some(Boolean));assert(latest.get(1).buttons.some(Boolean));
  controller.tick(400,[second]);latest=new Map(output.map(v=>[v.port,v.snapshot]));assert(latest.get(0).buttons.every(v=>v===0));assert(latest.get(1).buttons.some(Boolean));
  controller.setPorts([2]);assert.equal(controller.assignments.size,0);assert.equal(controller.inputPort,2);
  assert.throws(()=>controller.assign(1,0),/another device/);
});
test('input snapshots refresh periodically and all controls release on blur',()=>{
  const {controller,window,output}=hub();controller.setMenuOpen(false);const device=pad();press(device,0);
  controller.tick(200,[device]);const count=output.length;controller.tick(240,[device]);assert.equal(output.length,count);controller.tick(310,[device]);assert(output.length>count,'held state heartbeat');
  window.listeners.get('blur')();const latest=new Map(output.map(v=>[v.port,v.snapshot]));for(const value of latest.values())assert.deepEqual(value,EMPTY_INPUT());
  controller.tick(500,[device]);for(const value of new Map(output.map(v=>[v.port,v.snapshot])).values())assert.deepEqual(value,EMPTY_INPUT());
});
test('background controllers cannot open menus',()=>{
  let menus=0;const {controller,window}=hub({onMenu:()=>menus++});window.listeners.get('blur')();const device=pad();press(device,16);controller.tick(200,[device]);assert.equal(menus,0);
});
test('a button captured for remapping cannot also activate a menu button',()=>{
  const navigations=[];const {controller}=hub({onNavigate:action=>navigations.push(action)});const device=pad();controller.tick(200,[device]);let remapped=false;
  controller.remap(0,12,()=>remapped=true);press(device,0);controller.tick(500,[device]);assert.equal(remapped,true);assert.deepEqual(navigations,[]);assert.equal(controller.profile(device).mapping[0],12);
});
test('keyboard keyup releases held input even after focus moves into an editable field',()=>{
  const {controller,output}=hub();controller.setMenuOpen(false);
  controller.key({type:'keydown',code:'KeyZ',repeat:false,target:{closest:()=>null},preventDefault(){}});
  assert.equal(new Map(output.map(v=>[v.port,v.snapshot])).get(0).buttons[0],1);
  controller.key({type:'keyup',code:'KeyZ',target:{closest:()=>({})},preventDefault(){}});
  assert.equal(new Map(output.map(v=>[v.port,v.snapshot])).get(0).buttons[0],0);
});
test('touch and controller input merge without cancelling a pressed button',()=>{
  const a=EMPTY_INPUT(),b=EMPTY_INPUT();a.buttons[0]=1;a.axes[0]=.3;b.buttons[1]=1;b.axes[0]=-.8;
  const merged=mergeInputs([a,b,{bad:true}]);assert.equal(merged.buttons[0],1);assert.equal(merged.buttons[1],1);assert.equal(merged.axes[0],-.8);
});
test('CHT imports support multiple code lines and keep every imported cheat disabled',()=>{
  const result=parseCht('cheats = 2\ncheat0_desc = "Infinite energy"\ncheat0_code = "80000000 0001+80000001 0002"\ncheat0_enable = true\ncheat1_desc = "Game Genie test"\ncheat1_code = "APZLGK"');
  assert.equal(result.cheats.length,2);assert.equal(result.cheats[0].code,'80000000 0001+80000001 0002');assert(result.cheats.every(cheat=>cheat.enabled===false));
  assert.equal(parseCht('cheat0_desc = "No raw code"\ncheat0_address = 123\ncheat1_desc = "Actual code"\ncheat1_code = "80000000 0001"').skipped,1);
});
test('RetroArch memory-search handlers and variable codes cannot be enabled as native cheat codes',()=>{
  assert.equal(normalizeCheat({name:'Memory search',code:'80000000 0001',handler:1,enabled:true}).enabled,false);
  assert.equal(normalizeCheat({name:'Memory search',code:'80000000 0001',handler:1}).supported,false);
  const variable=normalizeCheat({name:'Choose value',code:'80000000 ????',enabled:true});assert.equal(variable.enabled,false);assert.equal(variable.supported,false);
});
test('cheat import rejects another ROM or console and roundtrips as disabled exports',()=>{
  const cheats=[normalizeCheat({name:'Test',code:'80000000 0001',enabled:true})];
  const exported=exportCheats(cheats,game);assert.equal(parseCheatFile(exported,game).cheats[0].enabled,false);
  assert.throws(()=>parseCheatFile(exported,{...game,sha256:'b'.repeat(64)}),/different ROM/);
  assert.throws(()=>parseCheatFile(exported,{...game,system:'nes'}),/different console/);
  assert.equal(parseCheatFile('[ ["Test", "APZLGK"] ]',game).cheats[0].enabled,false);
});
test('cheat persistence is separated by exact ROM and core',()=>{
  const saved=storage(),cheats=[normalizeCheat({name:'Test',code:'80000000 0001',enabled:true})];
  rememberCheats(game,'mupen64plus_next',cheats,saved);assert.equal(storedCheats(game,'mupen64plus_next',saved)[0].enabled,true);
  assert.deepEqual(storedCheats(game,'parallel_n64',saved),[]);assert.deepEqual(storedCheats({...game,id:'another'},'mupen64plus_next',saved),[]);
});
test('large cheat databases are searchable while native active-code limits remain smaller',()=>{
  assert(MAX_CHEATS>=512);assert(MAX_ACTIVE_CHEATS<=64);
  const index={games:[{system:'n64',title:'Family Game (USA)',path:'cht/Nintendo 64/a.cht'},{system:'n64',title:'Family Game (Europe)',path:'cht/Nintendo 64/b.cht'},{system:'nes',title:'Family Game (USA)',path:'cht/Nintendo/a.cht'}]};
  assert.equal(findCheatGames(index,'n64','Family USA').length,1);assert.equal(findCheatGames(index,'n64','Family',1).length,1);
});
test('database fetch accepts only the selected pinned catalog entry and rejects path traversal',async()=>{
  const entry={system:'n64',title:'Fixture',path:'cht/Nintendo 64/Fixture (USA).cht'},index={commit:'a'.repeat(40),games:[entry]};let requested='';
  const result=await loadDatabaseCheats(index,entry,async url=>{requested=url;return new Response('cheat0_desc = "Fixture"\ncheat0_code = "80000000 0001"');});
  assert.equal(result.cheats.length,1);assert.equal(requested,`https://raw.githubusercontent.com/libretro/libretro-database/${index.commit}/cht/Nintendo%2064/Fixture%20(USA).cht`);
  await assert.rejects(()=>loadDatabaseCheats(index,{...entry,path:'cht/../evil'},()=>{throw Error('Should not fetch');}),/Unknown/);
});

test('digital consoles accept joystick direction and preserve separately held D-pad and face input',()=>{
 const {controller,output}=hub();controller.setSystem('nes');controller.setMenuOpen(false);
 const latest=()=>new Map(output.map(v=>[v.port,inputValues(v.snapshot)])).get(0);
 controller.touchDpad(-1,0);controller.touchAxis(0,-1);controller.touchButton(0,true);
 assert.equal(latest()[6],1);assert.equal(latest()[4],1);assert.equal(latest()[0],1);
 controller.touchAxis(0,0);assert.equal(latest()[4],0);assert.equal(latest()[6],1);
 controller.touchDpad(0,0);assert.equal(latest()[6],0);assert.equal(latest()[0],1);
 controller.clearTouch();assert.deepEqual(latest(),Array(24).fill(0));
 const device=pad();device.axes=[-.9,.9,0,0];press(device,12);
 const digital=inputValues(padSnapshot(device,defaultProfile('nes'),'nes'));
 assert.equal(digital[4],1);assert.equal(digital[5],1);assert.equal(digital[6],1);
 const analog=inputValues(padSnapshot(device,defaultProfile('n64'),'n64'));
 assert.equal(analog[6],0);assert.equal(analog[5],0);assert.ok(analog[17]>0);
 controller.setSystem('n64');controller.touchAxis(1,0);controller.touchDpad(0,1);
 assert.equal(latest()[16],32767);assert.equal(latest()[5],1);assert.equal(latest()[7],0);
 controller.setMenuOpen(true);assert.deepEqual(latest(),Array(24).fill(0));
});
test('expanded presentation uses native landscape instead of unsupported WebView fullscreen',async()=>{
 const {createPlayPresentation}=await import('../retro/play-presentation.mjs');
 const calls=[],classes=new Set(),listeners={};
 const target={classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)},requestFullscreen(){throw Error('Native WebView must not request fullscreen')}};
 const doc={documentElement:target,fullscreenEnabled:true,addEventListener:(n,f)=>listeners[n]=f};
 const win={ArcadeNative:{setGameOrientation:value=>calls.push(value)}};
 const p=createPlayPresentation({document:doc,window:win});
 await p.enter();assert.equal(p.expanded,true);assert.ok(classes.has('retro-expanded'));assert.deepEqual(calls,['landscape']);
 p.leave();assert.equal(p.expanded,false);assert.ok(!classes.has('retro-expanded'));assert.deepEqual(calls,['landscape','any']);
});
test('fullscreen attempts synchronously, keeps dialogs inside the root, and falls back without throwing',async()=>{
 const {createPlayPresentation}=await import('../retro/play-presentation.mjs');
 let requests=0,unlocks=0,exits=0,lock='';const listeners={};const classes=new Set();
 const target={classList:{toggle:(n,on)=>on?classes.add(n):classes.delete(n)}};
 const doc={documentElement:target,fullscreenEnabled:true,fullscreenElement:null,addEventListener:(n,f)=>listeners[n]=f,exitFullscreen:async()=>{exits++;doc.fullscreenElement=null;listeners.fullscreenchange?.();}};
 target.requestFullscreen=()=>{requests++;doc.fullscreenElement=target;return Promise.resolve();};
 const win={screen:{orientation:{lock:async v=>{lock=v},unlock:()=>unlocks++}}};
 const p=createPlayPresentation({document:doc,window:win});
 const pending=p.enter();assert.equal(requests,1);await pending;assert.equal(doc.fullscreenElement,target);assert.equal(lock,'landscape');
 p.leave();assert.equal(exits,1);assert.equal(unlocks,1);assert.equal(p.expanded,false);
 target.requestFullscreen=()=>{requests++;return Promise.reject(Error('Fullscreen not supported'))};
 await p.enter();assert.equal(p.expanded,true);assert.ok(classes.has('retro-expanded'));p.leave();
 doc.fullscreenEnabled=false;await p.enter();assert.equal(requests,2);assert.equal(p.expanded,true);p.leave();
});
