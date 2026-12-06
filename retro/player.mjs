import { EMULATOR_VERSION, DEFAULT_CORE_BASE, resolveCore, normalizeInput, normalizeCoreCheats, coreAssetFiles, stableGameName } from './emulator.mjs';
import { NetplayFrameDriver, supportsNetplay, stateHash } from './netplay-driver.mjs';

const vendorBase = new URL(`./vendor/emulatorjs/${EMULATOR_VERSION}/data/`, import.meta.url).href;
const statusElement = document.querySelector('#status');
const audioButton = document.querySelector('#resume-audio');
let emulator = null;
let manager = null;
let running = false;
let paused = false;
let capture = null;
let cancelBoot = null;
let savedOptions = null;
let autosave = null;
let loadError = null;
let expectedCheats = [];
let observer = null;
let netplayDriver = null;
let frameHooksInstalled = false;

function emit(type,detail) {
  if (parent !== window) parent.postMessage({ source:'arcade-retro-player',type,detail },location.origin);
}
function status(message) { statusElement.textContent=message; emit('status',{message}); }
function assertRunning() { if (!running || !manager) throw new Error('The emulator is not running.'); }
function cleanBytes(bytes,limit=128*1024*1024) {
  if (!bytes || !Number.isInteger(bytes.byteLength) || !bytes.byteLength || bytes.byteLength>limit) throw new Error('The save file is empty or too large.');
  return new Uint8Array(bytes);
}
function audioContext() { return manager?.Module?.AL?.currentCtx?.audioCtx || null; }
function syncSaveDisk() {
  if (savedOptions?.settings?.sessionOnly === true) return Promise.resolve();
  return new Promise((resolve,reject) => {
    const timer=setTimeout(()=>reject(new Error('Saving took too long. Export your save before leaving.')),5000);
    manager.FS.syncfs(false,error => {clearTimeout(timer);error?reject(error):resolve();});
  });
}
function audioWarning() { audioButton.hidden=audioContext()?.state !== 'suspended'; }
function requestAudioResume() {
  const context=audioContext();
  // A browser may defer resume() until a fresh tap. Keep gameplay and room setup
  // usable, and leave the explicit audio button available in that situation.
  try { context?.resume().then(audioWarning,audioWarning); } catch { audioWarning(); }
  audioWarning();
}
audioButton.addEventListener('click', async () => {
  try { await audioContext()?.resume(); audioWarning(); } catch { status('Tap the game again to enable its audio.'); }
});

function runtimeURL(path,base) { return new URL(path,base).href; }
function configureNetworkGuard(allowed) {
  if (allowed !== false) return;
  const nativeOpen=XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open=function(method,url,...args) {
    const target=new URL(String(url),location.href);
    if (!['blob:','data:'].includes(target.protocol) && target.origin!==location.origin) throw new Error('External downloads are unavailable in offline or Nearby play. Download this console first.');
    return nativeOpen.call(this,method,url,...args);
  };
  const nativeFetch=window.fetch;
  window.fetch=function(resource,options) {
    const target=new URL(typeof resource==='string'?resource:resource.url,location.href);
    if (!['blob:','data:'].includes(target.protocol) && target.origin!==location.origin) return Promise.reject(new Error('External downloads are unavailable in offline or Nearby play.'));
    return nativeFetch.call(this,resource,options);
  };
}

function handleOptionalWakeLock() {
  // The pinned core catches synchronous errors but can leave an optional wake-lock
  // rejection unhandled until shutdown. Observe it without changing its result.
  const lock=navigator.wakeLock;
  if(typeof lock?.request!=='function') return;
  const request=lock.request.bind(lock);
  lock.request=(...args)=>{const pending=request(...args);pending.catch(()=>{});return pending;};
}

async function load(options) {
  if (savedOptions) throw new Error('Load each game in a fresh player screen.');
  savedOptions=options;
  const {game,rom,bios,settings={}}=options;
  const core=resolveCore(game);
  const gameKey=stableGameName(game);
  // Native wrappers use instanceof checks; rebuild cross-frame Blobs in this realm.
  const localRom=new File([rom],String(game.fileName || game.filename || `${gameKey}.${({n64:'z64',nes:'nes',snes:'sfc',gb:'gb',gbc:'gbc',gba:'gba',segaMD:'md',psx:'bin',nds:'nds',psp:'iso',atari2600:'a26',arcade:'zip',mame:'zip',dos:'zip'})[game.system] || 'rom'}`).split(/[\\/]/).pop());
  const biosName=String(bios?.name || game.biosFileName || (game.biosUrl?new URL(game.biosUrl,location.href).pathname.split('/').pop():'') || 'bios.bin').split(/[\\/]/).pop();
  const localBios=bios?new File([bios],biosName):'';
  const needsThreads=['ppsspp','dosbox_pure'].includes(core);
  if (needsThreads && !(crossOriginIsolated && typeof SharedArrayBuffer==='function')) {
    throw new Error(`${game.system==='psp'?'PSP':'DOS'} needs a browser page with cross-origin isolation. Choose another console on this Arcade host.`);
  }
  const coreBase=settings.coreBase || settings.runtimeBase || DEFAULT_CORE_BASE;
  const parsedBase=new URL(coreBase,location.href);
  if (!['https:','http:'].includes(parsedBase.protocol) || (parsedBase.protocol==='http:' && parsedBase.origin!==location.origin)) throw new Error('Emulator assets must use HTTPS or this Arcade origin.');
  configureNetworkGuard(settings.networkAllowed);
  handleOptionalWakeLock();
  const paths={ 'emulator.min.js':runtimeURL('emulator.bundle.js',vendorBase),'emulator.min.css':runtimeURL('emulator.css',vendorBase) };
  for (const path of coreAssetFiles(core)) paths[path.split('/').pop()]=runtimeURL(path,parsedBase.href);
  // Root may provide locally cached, verified blob URLs for an offline console.
  for (const [key,url] of Object.entries(settings.assetUrls || {})) {
    if (!/^[A-Za-z0-9_.-]+$/.test(key) || typeof url!=='string') continue;
    const parsed=new URL(url,location.href);
    if (parsed.origin===location.origin || parsed.protocol==='blob:') paths[key]=parsed.href;
  }
  const emptyControls={};
  for(let port=0;port<4;port++) { emptyControls[port]={}; for(let i=0;i<30;i++) emptyControls[port][i]={value:'',value2:''}; }
  Object.assign(window,{
    EJS_player:'#game', EJS_core:core, EJS_gameUrl:localRom, EJS_biosUrl:localBios,
    EJS_gameName:gameKey, EJS_gameID:1, EJS_pathtodata:vendorBase, EJS_paths:paths,
    EJS_startOnLoaded:true, EJS_noAutoFocus:true, EJS_language:'en-US', EJS_disableAutoLang:false,
    EJS_disableLocalStorage:true, EJS_disableDatabases:true, EJS_defaultControls:emptyControls,
    EJS_VirtualGamepadSettings:[], EJS_cheats:[], EJS_netplayServer:'', EJS_threads:needsThreads || settings.threads===true,
    EJS_volume:Math.max(0,Math.min(1,Number.isFinite(settings.volume)?settings.volume:0.7)),
    EJS_color:'#59a5ff', EJS_backgroundColor:'#080d17',
    EJS_Buttons:{playPause:false,restart:false,mute:false,settings:false,fullscreen:false,saveState:false,loadState:false,screenRecord:false,gamepad:false,cheat:false,cacheManager:false,saveSavFiles:false,loadSavFiles:false,quickSave:false,quickLoad:false,screenshot:false,exitEmulation:false},
    EJS_defaultOptions:{'virtual-gamepad':'disabled','save-state-location':'download','save-save-interval':'30',
      'rewindEnabled':settings.rewind===true?'enabled':'disabled','ejs_threads':needsThreads || settings.threads===true?'enabled':'disabled',
      ...(settings.coreOptions || {})},
  });
  if (settings.legacy===true) window.EJS_forceLegacyCores=true;
  status('Loading emulator and console…');
  const boot=new Promise((resolve,reject) => {
    const timeout=setTimeout(()=>reject(new Error('The game did not start. Check its console, ROM format, required BIOS, and connection.')),120000);
    const finish=(error,result) => { clearTimeout(timeout); cancelBoot=null; loadError=null; error?reject(error):resolve(result); };
    cancelBoot=()=>finish(new DOMException('Loading cancelled.','AbortError'));
    loadError=error=>finish(error instanceof Error?error:new Error(String(error)));
    window.EJS_ready=()=>{
      emulator=window.EJS_emulator;
      const originalError=emulator.startGameError.bind(emulator);
      emulator.startGameError=(message)=>{ originalError(message); loadError?.(new Error(String(message))); };
      observer=new MutationObserver(()=>{ const text=emulator?.textElem?.textContent?.trim(); if(text && !running) status(text); });
      if(emulator.textElem) observer.observe(emulator.textElem,{childList:true,characterData:true,subtree:true});
      // The shell is the sole input authority, for local and remote ports alike.
      emulator.gamepad?.terminate();
      emulator.gamepadEvent=()=>{};
      emulator.keydown=()=>{};
    };
    window.EJS_onGameStart=async()=>{
      try {
        emulator=window.EJS_emulator; manager=emulator.gameManager;
        emulator.gamepad?.terminate();
        emulator.gamepadSelection=['','','',''];
        emulator.controls=emptyControls;
        manager.setKeyboardEnabled(false);
        running=true; paused=false;
        statusElement.hidden=true;
        observer?.disconnect(); observer=null;
        audioWarning();
        if(settings.sessionOnly !== true) autosave=setInterval(()=>{ if(running) saveRam().catch(error=>emit('error',{message:`Game save could not be stored: ${error.message}`})); },30000);
        const threaded=emulator.preGetSetting('ejs_threads') === 'enabled' || window.EJS_threads;
        const capabilities={ version:EMULATOR_VERSION,core,states:manager.supportsStates(),ram:emulator.saveFileExt!==false,
          video:typeof emulator.canvas?.captureStream==='function',audio:!!audioContext(),ports:4,
          cheats:!['fbneo','mame2003','mame2003_plus','stella2014','dosbox_pure','ppsspp'].includes(core),
          rewind:settings.rewind===true, legacy:!(emulator.supportsWebgl2 && emulator.webgl2Enabled),threads:threaded,
          sessionOnly:settings.sessionOnly === true,
          netplay:frameHooksInstalled && manager.supportsStates() && supportsNetplay({core,threads:threaded}) };
        if(options.cheats?.length) {
          const result=await applyCheats(options.cheats);
          if(result.backup) emit('cheatbackup',{bytes:result.backup});
        }
        emit('started',capabilities);
        finish(null,capabilities);
      } catch(error) { finish(error); }
    };
    const style=document.createElement('link');style.rel='stylesheet';style.href=runtimeURL('emulator.css',vendorBase);document.head.appendChild(style);
    const script=document.createElement('script');
    script.src=runtimeURL('emulator.bundle.js',vendorBase);
    script.onerror=()=>finish(new Error('The local emulator runtime could not load. Refresh the Arcade download.'));
    script.onload=()=>{
      try {
        // Arcade controls upgrades. Disable the upstream localhost-only update fetch.
        window.EmulatorJS.prototype.checkForUpdates=()=>{};
        // Emscripten snapshots these hooks during module initialization. Forward
        // through the live driver so ordinary play is unaffected between rooms.
        const originalInitModule=window.EmulatorJS.prototype.initModule;
        window.EmulatorJS.prototype.initModule=function(...args){
          const runtime=window.EJS_Runtime;
          window.EJS_Runtime=config=>{
            frameHooksInstalled=true;
            return runtime({...config,preMainLoop:()=>netplayDriver ? netplayDriver.before() : true,
              postMainLoop:()=>netplayDriver?.after()});
          };
          try { return originalInitModule.apply(this,args); }
          finally { window.EJS_Runtime=runtime; }
        };
        const originalDownload=window.EmulatorJS.prototype.downloadFile;
        window.EmulatorJS.prototype.downloadFile=function(path,progress,notWithPath,opts={}){
          if(settings.networkAllowed===false && typeof path==='string') {
            const target=notWithPath?path:(this.config.filePaths?.[path.split('/').pop()] || this.config.dataPath+path);
            const url=new URL(target,location.href);
            if(!['blob:','data:'].includes(url.protocol)&&url.origin!==location.origin) return Promise.resolve(-1);
          }
          // 4.2.3 checks `type` only in its blob branch, while callers pass responseType.
          return originalDownload.call(this,path,progress,notWithPath,{...opts,type:opts.type || opts.responseType});
        };
        // The upstream BIOS cache assumes a URL string. Supplied files already
        // passed the shell's checks, so preserve their names and extract locally.
        window.EmulatorJS.prototype.downloadBios=async function(){
          if(!localBios) return;
          const files=await this.checkCompression(new Uint8Array(await localBios.arrayBuffer()),this.localization('Decompress Game BIOS'));
          const gamePath='/'+this.fileName,directory=gamePath.slice(0,gamePath.lastIndexOf('/')+1);
          for(const [name,bytes] of Object.entries(files)) {
            if(name.endsWith('/')) continue;
            this.gameManager.FS.writeFile(directory+(name==='!!notCompressedData'?biosName:name.split('/').pop()),bytes);
          }
          this.config.biosUrl=biosName;
        };
        // Keep native save files distinct even when two ZIPs contain the same filename.
        const saveDirectory=`/data/saves/${core}-${gameKey}`;
        const originalConfig=window.EJS_GameManager.prototype.getRetroArchCfg;
        const originalMount=window.EJS_GameManager.prototype.mountFileSystems;
        window.EJS_GameManager.prototype.getRetroArchCfg=function(){return originalConfig.call(this).replace(/^savefile_directory\s*=.*$/m,`savefile_directory = "${saveDirectory}"`);};
        window.EJS_GameManager.prototype.mountFileSystems=async function(){
          if(settings.sessionOnly === true) {
            // A guest must never mount the local cartridge saves, even briefly.
            // Mount a disposable memory filesystem at the native save path.
            this.mkdir('/data');this.mkdir('/data/saves');
            this.FS.mount(this.FS.filesystems.MEMFS,{},'/data/saves');
          } else await originalMount.call(this);
          this.mkdir(saveDirectory);
        };
        emulator=window.EJS_emulator=new window.EmulatorJS('#game',{
          gameUrl:localRom,biosUrl:localBios,system:core,gameName:gameKey,gameId:1,dataPath:vendorBase,filePaths:paths,
          startOnLoad:true,noAutoFocus:true,defaultControllers:emptyControls,VirtualGamepadSettings:[],cheats:[],
          disableDatabases:true,disableLocalStorage:true,netplayUrl:'',threads:window.EJS_threads,
          volume:window.EJS_volume,color:window.EJS_color,backgroundColor:'#080d17',
          buttonOpts:window.EJS_Buttons,defaultOptions:window.EJS_defaultOptions,forceLegacyCores:settings.legacy===true,
          shaders:window.EJS_SHADERS || {},
        });
        emulator.on('ready',window.EJS_ready);
        emulator.on('start',window.EJS_onGameStart);
      }catch(error){finish(error);}
    };
    document.head.appendChild(script);
  });
  return boot;
}

function input(port,index,value) {
  assertRunning();
  if(paused || netplayDriver) return false;
  manager.simulateInput(...normalizeInput(port,index,value));
  return true;
}
function releaseAll() { if(manager) for(let port=0;port<4;port++) for(let index=0;index<24;index++) manager.simulateInput(port,index,0); }
function saveState() { assertRunning(); if(!manager.supportsStates()) throw new Error('This console does not support save states.'); return new Uint8Array(manager.getState()); }
function loadState(bytes) { assertRunning(); if(netplayDriver) throw new Error('Use room synchronization to restore a game during synchronized play.'); releaseAll(); manager.loadState(cleanBytes(bytes)); return true; }
async function saveRam() {
  assertRunning();
  if(savedOptions?.settings?.sessionOnly === true) return null;
  if(emulator.saveFileExt===false) return null;
  const bytes=manager.getSaveFile();
  await syncSaveDisk();
  return bytes?new Uint8Array(bytes):null;
}
async function importRam(bytes) {
  assertRunning();
  if(netplayDriver || savedOptions?.settings?.sessionOnly === true) throw new Error('Cartridge saves cannot be imported during synchronized play.');
  if(emulator.saveFileExt===false) throw new Error('This console does not support cartridge save import.');
  const clean=cleanBytes(bytes,32*1024*1024);
  const backup=manager.getSaveFile();
  const path=manager.getSaveFilePath();
  if(!path.startsWith('/data/saves/')) throw new Error('The emulator did not provide a valid save location.');
  manager.FS.writeFile(path,clean);
  manager.loadSaveFiles();
  await syncSaveDisk();
  return { backup:backup?new Uint8Array(backup):null };
}
function pause() { assertRunning(); if(netplayDriver) return false; releaseAll(); manager.toggleMainLoop(0); paused=true; }
function resume() { assertRunning(); if(netplayDriver) {requestAudioResume();return false;} manager.toggleMainLoop(1); paused=false; requestAudioResume(); return true; }
function startNetplay(callbacks) {
  assertRunning();
  const core=resolveCore(savedOptions.game);
  if(!frameHooksInstalled || !supportsNetplay({core,threads:window.EJS_threads || emulator.preGetSetting('ejs_threads') === 'enabled'}) || !manager.supportsStates()) {
    throw new Error('Synchronized play is not available for this console. Use streaming.');
  }
  if(expectedCheats.some(cheat=>cheat.enabled)) throw new Error('Turn off cheats before starting synchronized play.');
  if(netplayDriver) throw new Error('Synchronized play is already active.');
  releaseAll();
  manager.toggleFastForward(0);manager.toggleSlowMotion(0);manager.simulateInput(0,28,0);
  netplayDriver=new NetplayFrameDriver(manager,callbacks);
  manager.toggleMainLoop(1);paused=false;requestAudioResume();
  return netplayDriver;
}
function resetNetplayFrame(frame=0) {
  if(!netplayDriver) throw new Error('Synchronized play is not active.');
  return netplayDriver.reset(frame);
}
function loadNetplayState(bytes,frame=0) {
  if(!netplayDriver) throw new Error('Synchronized play is not active.');
  return netplayDriver.loadCheckpoint(cleanBytes(bytes),frame);
}
function stopNetplay() {
  if(!netplayDriver) return false;
  netplayDriver.stop();netplayDriver=null;releaseAll();paused=true;
  return true;
}
function netplayState() { return saveState(); }
function netplayStateHash() { return stateHash(saveState()); }
async function applyCheats(cheats) {
  assertRunning();
  if(netplayDriver) throw new Error('Cheats cannot change during synchronized play.');
  const clean=normalizeCoreCheats(cheats,resolveCore(savedOptions.game));
  const wasPaused=paused;
  if(!wasPaused) pause();
  let backup=null;
  try {
    if(manager.supportsStates()) backup=saveState();
    manager.resetCheat();
    // Some native cores ignore enabled=false. Only send active codes after resetting.
    clean.filter(c=>c.enabled).forEach((cheat,index)=>manager.setCheat(index,1,cheat.code));
    expectedCheats=clean;
    return {backup,enabled:clean.filter(c=>c.enabled).length};
  } catch(error) {
    manager.resetCheat();
    expectedCheats.filter(c=>c.enabled).forEach((cheat,index)=>manager.setCheat(index,1,cheat.code));
    if(backup) manager.loadState(backup);
    throw error;
  } finally { if(!wasPaused) await resume(); }
}
function setVolume(value) {
  assertRunning();
  const v=Math.max(0,Math.min(1,Number(value)||0));
  emulator.volume=v;emulator.setVolume(v); return v;
}
function getCoreOptions() { assertRunning(); return manager.getCoreOptions(); }
function setCoreOption(name,value) {
  assertRunning();
  if(netplayDriver) throw new Error('Console options cannot change during synchronized play.');
  if(typeof name!=='string'||name.length>120||typeof value!=='string'||value.length>160) throw new Error('Invalid console option.');
  manager.setVariable(name,value);
}
function setFastForward(enabled,ratio=2) { assertRunning(); if(netplayDriver) throw new Error('Speed controls are unavailable during synchronized play.'); manager.setFastForwardRatio(Math.max(1,Math.min(4,Number(ratio)||2))); manager.toggleFastForward(enabled?1:0); }
function setRewind(enabled) { assertRunning(); if(netplayDriver) throw new Error('Rewind is unavailable during synchronized play.'); if(enabled&&!emulator.rewindEnabled) throw new Error('Enable rewind before starting this game.'); manager.simulateInput(0,28,enabled?1:0); }

async function captureStream({height=480,fps=60,audio=true}={}) {
  assertRunning();
  stopCapture();
  if(typeof emulator.canvas?.captureStream!=='function') throw new Error('This browser cannot stream the game display.');
  const targetHeight=[240,360,480,720,1080].includes(height)?height:480;
  const targetFps=fps===30?30:60;
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('2d',{alpha:false});
  if(!context) throw new Error('The game stream could not create a video surface.');
  const ratio=manager.getVideoDimensions('aspect') || 4/3;
  canvas.height=targetHeight;canvas.width=Math.round(targetHeight*ratio/2)*2;
  context.imageSmoothingEnabled=false;
  const stream=canvas.captureStream(targetFps);
  if(!stream.getVideoTracks().length) throw new Error('The browser could not capture game video.');
  const sourceNodes=new Set();
  let destination=null,raf=0,lastFrame=-Infinity,audioTimer=null;
  const refreshAudio=()=>{
    const al=manager?.Module?.AL?.currentCtx;
    if(!al?.audioCtx || !destination) return;
    for(const source of Object.values(al.sources || {})) {
      if(source?.gain&&!sourceNodes.has(source.gain)) { source.gain.connect(destination); sourceNodes.add(source.gain); }
    }
  };
  if(audio) {
    const ctx=audioContext();
    if(!ctx) { stream.getTracks().forEach(t=>t.stop()); throw new Error('This emulator did not expose game audio for streaming.'); }
    requestAudioResume();
    destination=ctx.createMediaStreamDestination();
    refreshAudio();
    const track=destination.stream.getAudioTracks()[0];
    if(!track) { stream.getTracks().forEach(t=>t.stop()); destination.disconnect(); throw new Error('The browser could not capture game audio.'); }
    stream.addTrack(track);
    audioTimer=setInterval(refreshAudio,500);
  }
  const draw=(time)=>{
    if(!capture || capture.stream!==stream) return;
    if(time-lastFrame>=1000/targetFps-1) {
      context.drawImage(emulator.canvas,0,0,canvas.width,canvas.height); lastFrame=time;
    }
    raf=requestAnimationFrame(draw);
  };
  capture={stream,stop:()=>{
    cancelAnimationFrame(raf); clearInterval(audioTimer);
    for(const node of sourceNodes) try{node.disconnect(destination);}catch{}
    destination?.disconnect(); stream.getTracks().forEach(track=>track.stop());
    canvas.width=1;canvas.height=1;
  }};
  raf=requestAnimationFrame(draw);
  audioWarning();
  return stream;
}
function stopCapture() { capture?.stop();capture=null; }
async function stop() {
  cancelBoot?.(); cancelBoot=null;
  clearInterval(autosave);autosave=null;
  observer?.disconnect();observer=null;
  stopNetplay();
  stopCapture();releaseAll();
  if(running) {
    try { await saveRam(); } catch(error) { emit('error',{message:`Game save could not be stored: ${error.message}`}); }
    manager.toggleMainLoop(0);
  }
  emulator?.gamepad?.terminate();
  // The parent removes this iframe, releasing its WASM, workers, and audio graph.
  await audioContext()?.close().catch(()=>{});
  running=false;paused=false;
}

window.addEventListener('error',event=>{ if(loadError) loadError(event.error || new Error(event.message)); });
window.addEventListener('unhandledrejection',event=>{ if(loadError) loadError(event.reason); });
window.addEventListener('pagehide',()=>{ releaseAll();stopCapture(); });
for (const type of ['keydown','keyup']) window.addEventListener(type,event=>{
  if(event.target?.closest?.('input,textarea,select,button')) return;
  event.preventDefault();
  emit('keyboard',{type,code:event.code,key:event.key,repeat:event.repeat});
},true);
window.ArcadeRetroPlayer=Object.freeze({load,input,captureStream,stopCapture,saveState,loadState,saveRam,importRam,pause,resume,applyCheats,setVolume,setCoreOption,getCoreOptions,setFastForward,setRewind,startNetplay,resetNetplayFrame,loadNetplayState,stopNetplay,netplayState,netplayStateHash,stop});
emit('ready',{version:EMULATOR_VERSION});
