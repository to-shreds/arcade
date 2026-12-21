import {RetroLibrary,hashBlob,safeAssetUrl,displayTitle} from './library.mjs';
import {readConfig,listCollection,listMirror,downloadObject,mountStorageSettings,privateRomSystem} from './r2-library.mjs';
import {tvDevice} from './storage-pairing.mjs';
import {mergePrivateRomSources,matchingPrivateSource,fetchPreferredRom} from './rom-sources.mjs';
import {FavoriteDownloadQueue} from './favorite-cache.mjs';
import {SYSTEMS,getSystem,systemsForFile,coreCapability} from './systems.mjs';
import {libraryRows,pageRows,recommendationCatalog,resolveRecommendations} from './library-view.mjs';
import {createPlayPresentation} from './play-presentation.mjs';
import {RetroEmulator} from './emulator.mjs';
import {ControllerHub,inputValues,controlNames,EMPTY_INPUT} from './controllers.mjs';
import {RetroRoomClient,parseRetroInvite} from './rooms.mjs';
import {RetroNetplay,createSyncConfiguration,syncManifest,verifySyncConfiguration} from './netplay.mjs';
import {NETPLAY_CORES} from './netplay-driver.mjs';
import {normalizeCheat,parseCheatFile,exportCheats,storedCheats,rememberCheats,loadCheatIndex,findCheatGames,loadDatabaseCheats,MAX_ACTIVE_CHEATS} from './cheats.mjs';
import {downloadConsole,cachedConsole,releaseConsoleAssets} from './runtime.mjs';
import {nativeBridge,supportedNativeGame,selectEngine,transferNative} from './native-launch.mjs';

const $=id=>document.getElementById(id);
const safeStorage=(()=>{try{return localStorage;}catch{return null;}})();
let shellNearby=false,refreshAbort=null,cacheAbort=null,databaseAbort=null;
let r2Files=[],r2DownloadAbort=null,libraryPage=0,recommendAbort=null,recommendGeneration=0,recommendCatalog=null;
const shellFrameId=`retro_${Array.from(crypto.getRandomValues(new Uint8Array(16)),value=>value.toString(16).padStart(2,'0')).join('')}`;
export function internetAllowed(){
  try{const params=new URLSearchParams(location.search),shell=window.ArcadeShell||window.parent?.ArcadeShell,transport=window.ArcadeMultiplayer?.getStatus?.();return !shellNearby&&params.get('_arcadeTransport')!=='nearby'&&params.get('transport')!=='nearby'&&!shell?.getNearbyState?.()?.active&&!transport?.effectiveNearby&&transport?.effectiveTransport!=='nearby'&&!window.ArcadeNative?.hasOfflineArchive?.()&&navigator.onLine!==false;}catch{return false;}
}
const library=new RetroLibrary({offlineCheck:()=>!internetAllowed(),localStorage:safeStorage,fallback:async(game,{signal,onProgress})=>{
 const config=readConfig(),item=matchingPrivateSource(game,r2Files);if(!config||!item||!internetAllowed())return null;
 return fetchPreferredRom(config,item,{download:downloadObject,signal,canUseInternet:internetAllowed,onProgress:(loaded,total)=>onProgress?.({phase:'download',loaded,total})});
}});
const settings={touch:'auto',volume:.7,height:480,fps:60,bitrate:2500000,relay:true,autoQuality:true,rewind:false,legacy:false,...library.getPreference('settings',{})};
let games=[],localGames=[],cachedGames=[],selected=null,activeGame=null,activeCore=null,playing=false,loading=false,menuTab='game',consoleFilter='',pendingFile=null,cheats=[],cheatIndex=null,pendingSaveImport='state',mappingPad=null,loadGeneration=0,downloadAbort=null,assetUrls=null,previousFocus=null,toastTimer=null,saveTask=null,roomState=null,pendingRoomAction=false;
const presentation=createPlayPresentation({document,window,onChange:({expanded})=>{const button=$('fullscreen');button.setAttribute('aria-pressed',String(expanded));button.setAttribute('aria-label',expanded?'Restore game layout':'Expand game');button.title=expanded?'Restore game layout':'Expand game';}});
const biosBySystem=new Map();
const lastInputs=new Map();
let streamUpdate=Promise.resolve();
let netplay=null,syncConfiguration=null,syncRows=[],syncAbort=null,guestSession=false,activeLegacy=false,activeBiosHash='',roomGeneration=0;
const pendingSyncData=[];
let pendingNative=null;
const engineModes=['auto','native','browser'];
function engineMode(game){const per=game&&library.getPreference('engine:'+game.id,'default');const global=library.getPreference('nativeEngine','auto');return engineModes.includes(per)?per:engineModes.includes(global)?global:'auto';}
function renderEnginePicker(game){
  let box=$('nativeEngineChoice');const connection=nativeBridge();
  if(!connection){if(box)box.hidden=true;return;}
  if(!box){box=el('div',null,{id:'nativeEngineChoice'});$('coreSelect').closest('.field').before(box);}
  box.hidden=false;box.replaceChildren();if(!game){box.hidden=true;return;}
  const select=el('select',null,{'aria-label':'Emulation engine'});
  for(const [value,label] of [['default','Use default engine'],['auto','Automatic'],['native','Native N64'],['browser','Browser']])select.append(el('option',label,{value}));
  select.value=library.getPreference('engine:'+game.id,'default');if(!select.value)select.value='default';select.disabled=loading||playing||Boolean(pendingNative);
  select.addEventListener('change',()=>{library.setPreference('engine:'+game.id,select.value);renderSelected();});
  const label=el('label','Emulation engine ');label.append(select);box.append(label);
  const mode=selectEngine({mode:engineMode(game),game,connection});
  const nativeReady=selectEngine({mode:'auto',game,connection})==='native';
  const note=mode==='native'?'Native Mupen64Plus-Next (built into APK). Browser core below is for fallback and online rooms only. Native saves are separate.':!supportedNativeGame(game)?'This game uses the browser engine.':mode==='unavailable'?'Native engine unavailable on this device. Choose Browser.':nativeReady?'Browser engine • choose Automatic or Native N64 for native play.':'Browser engine • native playback is unavailable on this device.';
  box.append(el('small',note,{class:'muted'}));
}
function renderDefaultEngine(){let box=$('defaultNativeEngine');const connection=nativeBridge();if(!connection){if(box)box.hidden=true;return;}
  if(!box){box=el('div',null,{id:'defaultNativeEngine'});$('coreOptions').before(box);}
  box.hidden=false;box.replaceChildren();const select=el('select',null,{'aria-label':'Default emulation engine'});for(const [value,label] of [['auto','Automatic (native when available)'],['native','Native N64'],['browser','Browser']])select.append(el('option',label,{value}));
  select.value=library.getPreference('nativeEngine','auto');if(!select.value)select.value='auto';select.addEventListener('change',()=>{library.setPreference('nativeEngine',select.value);renderSelected();});const label=el('label','Default emulation engine ');label.append(select);box.append(label,el('small','Online multiplayer and unsupported systems use the browser. Native and browser saves are separate.',{class:'muted'}));
}
function checkNativeResult(){if(!pendingNative||document.hidden)return;const current=pendingNative;let result;try{result=current.connection.bridge.result(current.connection.token,current.id);}catch{result='unknown';}if(!['returned','cancelled','failed','unknown'].includes(result))return;pendingNative=null;renderSelected();if(result==='failed'||result==='unknown'){status('Native emulator did not complete.');if(current.mode==='auto'&&selected?.id===current.gameId&&!playing&&!loading&&!room.room&&!pendingRoomAction){startGame(true).catch(error=>report(error));}else status('Native emulator failed. Choose Browser and try again.');}else status(result==='returned'?'Returned from native game. Native saves are separate.':'Native launch cancelled.');}
setInterval(checkNativeResult,1000);addEventListener('focus',checkNativeResult);addEventListener('visibilitychange',checkNativeResult);addEventListener('arcadenativeretroready',()=>{renderSelected();renderOptions();});
const emulator=new RetroEmulator($('emulatorMount'),{onStatus:info=>{$('playStatus').textContent=info.message||'';$('playLoading').textContent=info.message||'';}});
const hub=new ControllerHub({storage:safeStorage,onInput:routeInput,onChange:()=>{renderControllers();updateTouch();},onMenu:()=>{if(visibleOverlay())closeTopOverlay();else openMenu('game');},onNavigate:navigate});
const room=new RetroRoomClient({canUseInternet:internetAllowed,onState:onRoomState,onStream:stream=>{
  const video=$('remoteVideo');if(!stream){video.pause();video.srcObject=null;video.hidden=true;$('emulatorMount').hidden=!activeGame;$('unmuteRemote').hidden=true;return;}video.srcObject=stream;video.hidden=false;$('emulatorMount').hidden=true;$('playLoading').hidden=true;
  video.muted=false;video.volume=settings.volume;video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});$('unmuteRemote').hidden=false;});
},onInput:(port,input)=>{if(room.room?.mode!=='sync')applyInput(port,input);},onData:onRoomData,onPeerState:onRoomPeer,onStatus:info=>{
  if(info.message){$('roomConnection').textContent=info.message;$('playStatus').textContent=info.message;}
  if(info.type==='stats'){const peers=info.peers||[];$('roomMetrics').textContent=peers.map(p=>`${p.relay?'Relayed':'Direct'}${p.rtt!=null?' · '+Math.round(p.rtt*1000)+' ms':''}${p.bitrate?' · target '+(p.bitrate/1e6).toFixed(1)+' Mbps · '+p.height+'p/'+p.fps+' FPS':''}`).join(' | ');}
  if(info.type==='relay')$('relayNote').textContent=info.message;
  if(info.type==='error')toast(info.message);
}});

function el(tag,text,attrs={}){const n=document.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(attrs)){if(k==='class')n.className=v;else n.setAttribute(k,String(v));}return n;}
function icon(id){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href',`#${id}`);svg.append(use);return svg;}
function status(message,error=false,target='menuStatus'){const node=$(target);node.textContent=message||'';node.classList.toggle('error',error);}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,5500);}
function report(error,target='menuStatus'){if(error?.name==='AbortError')return;status(error?.message||String(error),true,target);toast(error?.message||String(error));}
function run(fn,target='menuStatus'){return async event=>{try{await fn(event);}catch(error){report(error,target);}};}
function on(id,type,fn,target){$(id).addEventListener(type,run(fn,target));}
function fmtBytes(value){return value>=1024**3?`${(value/1024**3).toFixed(1)} GB`:value>=1024**2?`${(value/1024**2).toFixed(1)} MB`:`${Math.ceil(value/1024)} KB`;}
function download(blob,name){const url=URL.createObjectURL(blob),a=el('a',null,{href:url,download:name.replace(/[\\/:*?"<>|]/g,'_')});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function saveSettings(){library.setPreference('settings',settings);}
function visibleOverlay(){return ['librarySearchOverlay','recommendationsOverlay','cheatBrowserOverlay','joinOverlay','pickerOverlay','menuOverlay'].find(id=>!$(id).hidden);}
function openOverlay(id,focusSelector=''){resetTouchControls();previousFocus=document.activeElement;$(id).hidden=false;hub.setMenuOpen(true);if(id==='librarySearchOverlay'){$('search').focus();return;}setTimeout(()=>{if(visibleOverlay()!==id)return;const target=focusSelector?$(id).querySelector(focusSelector):null;(target&&!target.disabled&&target.getClientRects().length?target:$(id).querySelector('input:not([hidden]),button,select'))?.focus();},0);}
function closeTopOverlay(){const id=visibleOverlay();if(!id)return;if(id==='menuOverlay'){closeMenu();return;}if(id==='recommendationsOverlay')clearRecommendationRequest();$(id).hidden=true;hub.cancelRemap();hub.setMenuOpen(Boolean(visibleOverlay())||!playing);if(previousFocus?.isConnected)previousFocus.focus();}
function openMenu(tab='game'){
  if(activeGame)selected=activeGame;
  if(playing&&emulator.capabilities&&!room.room){try{emulator.pause();}catch{}}
  openOverlay('menuOverlay',tab==='game'?'#startGame':'');showTab(tab);status('');
}
function closeMenu(){
  $('menuOverlay').hidden=true;hub.cancelRemap();hub.setMenuOpen(!playing||Boolean(visibleOverlay()));
  if(playing&&emulator.capabilities&&room.room?.mode!=='sync'&&!guestSession){try{emulator.resume();}catch{}}
  if(previousFocus?.isConnected)previousFocus.focus();else $('playMenu').focus();
}
function showTab(tab){
  menuTab=tab;for(const node of document.querySelectorAll('.tab-panel'))node.hidden=node.id!==`tab-${tab}`;
  for(const node of document.querySelectorAll('[data-tab]')){node.classList.toggle('selected',node.dataset.tab===tab);node.setAttribute('aria-pressed',String(node.dataset.tab===tab));}
  $('menuTitle').textContent=selected?.title||'Game menu';
  if(tab==='game'){renderSelected();$('menuOverlay').querySelector('.dialog-body').scrollTop=0;}if(tab==='controllers')renderControllers();if(tab==='cheats')renderCheats();if(tab==='saves')renderSaves().catch(report);if(tab==='room')renderRoom();if(tab==='options')renderOptions();
}
function navigate(action){
  // TV menu navigation uses the same focus/scroll engine as the remote.
  // ControllerHub continues to own gameplay and analog input.
  if(action!=='back'&&tvDevice()){try{const result=window.top.__arcadeTvNavigate?.(action,true);if(result?.handled)return;}catch{}}
  if(action==='back'){if(visibleOverlay())closeTopOverlay();else if(playing)openMenu();return;}
  const scope=visibleOverlay()?$(visibleOverlay()):playing?$('playScreen'):$('libraryScreen');
  const items=[...scope.querySelectorAll('button,a[href],input,select,textarea,summary')].filter(n=>!n.disabled&&n.getClientRects().length&&n.type!=='hidden');
  if(!items.length)return;let index=items.indexOf(document.activeElement);
  const focused=document.activeElement;
  if((action==='left'||action==='right')&&index>=0){const step=action==='left'?-1:1;if(focused.tagName==='SELECT'){const options=[...focused.options].filter(option=>!option.disabled),current=options.indexOf(focused.selectedOptions[0]);focused.value=options[(current+step+options.length)%options.length]?.value||'';focused.dispatchEvent(new Event('change',{bubbles:true}));return;}if(focused.type==='range'){focused.value=String(Math.max(Number(focused.min)||0,Math.min(Number(focused.max)||100,Number(focused.value)+step*(Number(focused.step)||1))));focused.dispatchEvent(new Event('input',{bubbles:true}));focused.dispatchEvent(new Event('change',{bubbles:true}));return;}}
  if(action==='accept'){if(index>=0&&['BUTTON','A','SUMMARY'].includes(focused.tagName))focused.click();else if(index>=0&&['checkbox','radio'].includes(focused.type))focused.click();else if(index<0)items[0].focus();return;}
  const direction=action==='up'||action==='left'?-1:1;index=(index+direction+items.length)%items.length;items[index].focus();items[index].scrollIntoView({block:'nearest'});
}
document.addEventListener('keydown',event=>{
  const id=visibleOverlay();if(!id||event.key!=='Tab')return;const items=[...$(id).querySelectorAll('button,a[href],input,select,textarea,summary')].filter(n=>!n.disabled&&n.getClientRects().length);if(!items.length)return;
  if(event.shiftKey&&document.activeElement===items[0]){event.preventDefault();items.at(-1).focus();}else if(!event.shiftKey&&document.activeElement===items.at(-1)){event.preventDefault();items[0].focus();}
});

async function refreshLibrary(){
  refreshAbort?.abort();const controller=refreshAbort=new AbortController();$('refresh').disabled=true;status('Refreshing game library…',false,'libraryStatus');
  const config=readConfig();
  try{
    const [github,privateList,mirrorList]=await Promise.allSettled([
      // Keep the previous index for existing saves and downloads. The live catalog now requires family access.
      library.refresh({signal:controller.signal,cacheOnly:true}),
      config&&internetAllowed()?listCollection(config,'roms',{signal:controller.signal,canUseInternet:internetAllowed}):Promise.resolve([]),
      config&&internetAllowed()?listMirror(config,{signal:controller.signal,canUseInternet:internetAllowed}):Promise.resolve([])
    ]);
    if(controller.signal.aborted||refreshAbort!==controller)return;
    cachedGames=await library.listCached().catch(()=>[]);
    if(controller.signal.aborted||refreshAbort!==controller)return;
    if(github.status==='fulfilled')games=github.value.games;
    r2Files=mergePrivateRomSources(privateList.status==='fulfilled'?privateList.value:[],mirrorList.status==='fulfilled'?mirrorList.value:[]).flatMap(item=>{
      const parts=item.key.split('/'),system=privateRomSystem(item.key),fileName=parts.at(-1);
      if(!system||fileName.length>255||!system.extensions.some(ext=>fileName.toLowerCase().endsWith('.'+ext)))return [];
      return [{...item,system:system.id,fileName,title:displayTitle(fileName)}];
    });
    renderLibrary();
    resumeFavoriteDownloads();
    const messages=[...(config&&internetAllowed()&&privateList.status==='fulfilled'?[r2Files.length+' private games']:[]),github.status==='fulfilled'?github.value.warning:github.reason?.message,privateList.status==='rejected'?privateList.reason?.message:''].filter(Boolean);
    status(messages.join(' · '),privateList.status==='rejected'||github.status==='rejected','libraryStatus');
  }finally{if(refreshAbort===controller){refreshAbort=null;$('refresh').disabled=false;}}
}
function sameR2(game,item){return game.r2Endpoint===item.endpoint&&game.r2Key===item.key&&game.r2Version===item.version;}
async function openR2Game(item){
  if(!internetAllowed())throw Error('Go online to open this private game.');
  if(r2DownloadAbort)throw Error('A private game is already downloading. Cancel it or wait for it to finish.');
  if(playing||loading||room.room||pendingRoomAction)throw Error('Return to the game library before opening a private game.');
  const config=readConfig();if(!config)throw Error('Connect private storage first.');
  const controller=r2DownloadAbort=new AbortController();
  $('cancelR2Download').hidden=false;status('Downloading '+item.title+'…',false,'libraryStatus');
  try{
    const blob=await fetchPreferredRom(config,item,{download:downloadObject,signal:controller.signal,canUseInternet:internetAllowed,onProgress:(loaded,total)=>status('Downloading '+item.title+': '+Math.round(100*loaded/total)+'%',false,'libraryStatus')});
    const file=new File([blob],item.fileName,{type:'application/octet-stream'});
    const game=await library.localGame(file,item.system,{signal:controller.signal,onProgress:info=>status('Checking ROM '+fmtBytes(info.loaded||0)+'…',false,'libraryStatus')});
    if(controller.signal.aborted||!internetAllowed()||playing||loading||room.room||pendingRoomAction)return;
    Object.assign(game,{source:item.source==='github-private'?'github-private':'r2',r2Endpoint:item.endpoint,r2Key:item.key,r2Version:item.version,r2Etag:item.etag});
    localGames=localGames.filter(g=>g.id!==game.id);localGames.push(game);selected=game;renderLibrary();openMenu('game');
    status('Private game verified. Add to favorites to download for offline play.',false,'libraryStatus');
  }finally{if(r2DownloadAbort===controller){r2DownloadAbort=null;$('cancelR2Download').hidden=true;}}
}
function privateStorageChanged(){favoriteQueue.abort();if(!$('recommendationsOverlay').hidden)clearRecommendationRequest();r2DownloadAbort?.abort();r2Files=[];localGames=localGames.filter(g=>!['r2','github-private'].includes(g.source));if(!playing&&['r2','github-private'].includes(selected?.source)&&!cachedGames.some(g=>g.id===selected.id))selected=null;renderLibrary();refreshLibrary().catch(error=>report(error,'libraryStatus'));}
function allGames(){const merged=new Map();for(const game of [...games,...cachedGames,...localGames])merged.set(game.id,{...merged.get(game.id),...game});return [...merged.values()];}
function renderSystems(){const nav=$('systems');nav.replaceChildren();for(const system of [{id:'',label:'All consoles'},...SYSTEMS]){const b=el('button',system.label,{'data-system':system.id,'aria-pressed':String(consoleFilter===system.id)});b.classList.toggle('selected',consoleFilter===system.id);b.addEventListener('click',()=>{consoleFilter=system.id;libraryPage=0;renderSystems();renderLibrary();});nav.append(b);}}
function updateLibrarySearchButton(){const query=$('search').value.trim();$('openLibrarySearch').textContent=query?'Search: '+query:'Search games';}
function setupLibrarySearch(){
 if(!tvDevice()||!$('openLibrarySearch').hidden)return;
 $('librarySearchField').append($('search'));$('openLibrarySearch').hidden=false;updateLibrarySearchButton();
}
function currentLibraryRows(options={}){
 return libraryRows(allGames(),r2Files,{query:$('search').value,system:consoleFilter,view:$('viewFilter').value,favorites:library.favorites(),recent:library.recent(),recentSources:library.recentSources(),downloaded:cachedGames.map(g=>g.id),online:internetAllowed(),...options});
}
function selectLibraryRow(row){
 if(row.remote)return openR2Game(row.game);
 selected={...row.game};openMenu('game');
}
function libraryRowButton(row,downloaded,favorites,recent=false){
 const game=row.game,system=getSystem(row.system);
 const attrs={'class':recent?'recent-game':'game-card','type':'button','aria-label':'Open '+row.title,...(row.remote?{'data-r2-key':game.key}:{'data-game-id':game.id})};
 const button=el('button',null,attrs),copy=el('span',null,{class:'game-copy'});
 const details=[system?.label||row.system,row.remote?(game.source==='github-private'?'GitHub (private)':'Private storage'):downloaded.has(game.id)?'Downloaded':game.region||'',fmtBytes(game.size)].filter(Boolean).join(' · ');
 copy.append(el('strong',(!row.remote&&favorites.has(game.id)?'★ ':'')+row.title),el('small',details));
 button.append(copy,el('span','›',{class:'row-arrow','aria-hidden':'true'}));
 button.addEventListener('click',run(()=>selectLibraryRow(row),'libraryStatus'));return button;
}
function renderLibrary({preservePosition=false}={}){
 const rows=currentLibraryRows(),page=pageRows(rows,libraryPage);
 libraryPage=page.index;
 const grid=$('gameGrid'),downloaded=new Set(cachedGames.map(g=>g.id)),favorites=new Set(library.favorites());
 const scrollTop=grid.scrollTop,focused=grid.contains(document.activeElement)?document.activeElement:null;
 const focusIdentity=focused?.dataset.gameId||focused?.dataset.r2Key;
 const fragment=document.createDocumentFragment();
 if($('viewFilter').value==='all'&&!$('search').value.trim()&&page.index===0){
  const recent=currentLibraryRows({query:'',view:'recent'}).slice(0,5);
  if(recent.length){
   const section=el('section',null,{id:'recentGames',class:'recent-section','aria-labelledby':'recentHeading'});
   const heading=el('div',null,{class:'recent-heading'}),all=el('button','See all',{type:'button','aria-label':'See all recently played games'});
   heading.append(el('h2','Recently played',{id:'recentHeading'}),all);
   all.addEventListener('click',()=>{$('viewFilter').value='recent';libraryPage=0;renderLibrary();});
   section.append(heading,...recent.map(row=>libraryRowButton(row,downloaded,favorites,true)));
   fragment.append(section,el('h2','All games',{class:'list-section-title'}));
  }
 }
 for(const row of page.rows)fragment.append(libraryRowButton(row,downloaded,favorites));
 grid.replaceChildren(fragment);grid.scrollTop=preservePosition?scrollTop:0;
 if(preservePosition&&focusIdentity){const replacement=Array.from(grid.querySelectorAll('button[data-game-id],button[data-r2-key]')).find(b=>(b.dataset.gameId||b.dataset.r2Key)===focusIdentity);replacement?.focus({preventScroll:true});}
 $('emptyLibrary').hidden=page.total>0;grid.hidden=page.total===0;
 const filtered=Boolean(consoleFilter||$('search').value.trim()||$('viewFilter').value!=='all');
 $('emptyLibrary').querySelector('h2').textContent=filtered?'No games match this view':'Ready for your games';
 $('emptyLibrarySetup').hidden=filtered;$('clearLibraryFilters').hidden=!filtered;
 const count=page.total+' '+(page.total===1?'game':'games');
 $('gameCount').textContent=count;
 $('visibleCount').textContent=count+(consoleFilter?' · '+(getSystem(consoleFilter)?.label||''):'');
 $('libraryPager').hidden=page.pages<=1;
 $('pageInfo').textContent='Page '+(page.index+1)+' / '+page.pages;
 $('previousGames').disabled=page.index===0;$('nextGames').disabled=page.index+1>=page.pages;
 $('recommendGames').disabled=!internetAllowed()||!(allGames().length||r2Files.length);
 updateTVConnectButton();
}
function clearRecommendationRequest(){
 recommendGeneration++;recommendAbort?.abort();recommendAbort=null;recommendCatalog=null;
 $('recommendSubmit').disabled=false;$('recommendResults').replaceChildren();$('recommendStatus').textContent='';
 $('recommendConsent').checked=false;
}
function updateRecommendationCatalog(){
 clearRecommendationRequest();
 try{
  recommendCatalog=recommendationCatalog(currentLibraryRows({query:'',system:'',view:'all'}),$('recommendConsole').value);
  const c=recommendCatalog;
  $('recommendCatalogInfo').textContent=c.count+' distinct game titles will be sent'+(c.truncated?' (first '+c.count+' of '+c.total+' distinct titles, alphabetically)':'')+'.';
  $('recommendSubmit').disabled=!c.count||!internetAllowed();
 }catch(e){$('recommendCatalogInfo').textContent=e.message;$('recommendSubmit').disabled=true;}
}
function openRecommendations(){
 if(!internetAllowed())throw Error('AI recommendations require internet access.');
 const rows=currentLibraryRows({query:'',system:'',view:'all'}),options=SYSTEMS.filter(s=>rows.some(r=>r.system===s.id));
 if(!options.length)throw Error('No games are available to recommend.');
 $('recommendConsole').replaceChildren(...options.map(s=>el('option',s.label,{value:s.id})));
 if(options.some(s=>s.id===consoleFilter))$('recommendConsole').value=consoleFilter;
 updateRecommendationCatalog();openOverlay('recommendationsOverlay');
}
async function requestRecommendations(event){
 event.preventDefault();if(recommendAbort)return;
 if(!internetAllowed())throw Error('AI recommendations require internet access.');
 if(!$('recommendConsent').checked)throw Error('An adult must approve the request.');
 const prompt=$('recommendPrompt').value.trim();
 if(!prompt)throw Error('Describe the games you want to find.');
 const catalog=recommendationCatalog(currentLibraryRows({query:'',system:'',view:'all'}),$('recommendConsole').value);
 if(!catalog.count)throw Error('No games are available for this console.');
 if(!window.PersonalAI?.request)throw Error('The shared AI client is unavailable. Update the Arcade.');
 const generation=++recommendGeneration,controller=new AbortController();recommendAbort=controller;
 $('recommendSubmit').disabled=true;$('recommendResults').replaceChildren();
 status('Finding games…',false,'recommendStatus');
 try{
  const data=await window.PersonalAI.request({task:'arcade-recommendations',instruction:prompt,context:catalog.context,consent:true,signal:controller.signal});
  if(generation!==recommendGeneration||$('recommendationsOverlay').hidden||!internetAllowed())return;
  const result=resolveRecommendations(data.result,catalog);
  status(result.recommendations.length?result.recommendations.length+' recommendations':'No suitable matches',false,'recommendStatus');
  const list=$('recommendResults');if(result.summary)list.append(el('p',result.summary,{class:'muted'}));
  for(const rec of result.recommendations){
   const button=el('button',null,{type:'button',class:'recommend-result','aria-label':'Open '+rec.row.title});
   button.append(el('strong',rec.row.title),el('small',rec.reason));
   button.addEventListener('click',run(async()=>{
    const fresh=currentLibraryRows({query:'',system:'',view:'all'}).find(row=>row.remote===rec.row.remote&&(row.remote?row.game.key===rec.row.game.key&&row.game.endpoint===rec.row.game.endpoint&&row.game.version===rec.row.game.version:row.game.id===rec.row.game.id));
    if(!fresh)throw Error('This game is no longer available. Refresh the library.');
    closeTopOverlay();await selectLibraryRow(fresh);
   },'libraryStatus'));
   list.append(button);
  }
 }catch(e){if(generation===recommendGeneration&&!controller.signal.aborted)status(e.message||'AI service unavailable.',true,'recommendStatus');}
 finally{if(generation===recommendGeneration){recommendAbort=null;$('recommendSubmit').disabled=false;$('recommendConsent').checked=false;}}
}
function renderSelected(){
  const info=$('selectedInfo');info.replaceChildren();const system=getSystem(selected?.system);
  if(!selected){info.append(el('h3','Choose a game'),el('p','Open a local ROM, or choose a game from the library.'));}else{info.append(el('h3',selected.title),el('p',`${system.label}${selected.region?' · '+selected.region:''}${selected.revision?' · '+selected.revision:''} · ${fmtBytes(selected.size)}`));}
  $('coreSelect').replaceChildren();for(const core of system?.cores||[]){const option=el('option',core.replaceAll('_',' '),{value:core});option.selected=core===(activeCore||selected?.core);$('coreSelect').append(option);}
  $('coreSelect').disabled=Boolean(activeGame)||loading;
  $('coreNote').textContent=system?.note||'Emulator files download when first needed.';
  for(const id of ['startGame','hostRoom','favoriteGame','cacheGame','removeGame','loadBios'])$(id).disabled=!selected||loading;
  $('startGame').textContent=loading?'Loading…':playing?'Resume game':'Play game';
  $('favoriteGame').textContent=selected&&library.favorites().includes(selected.id)?'Remove favorite':'Add to favorites';
  if(selected&&favoriteQueue.has(selected.id)){ $('cacheGame').disabled=true;$('removeGame').disabled=true;if(!playing){$('startGame').disabled=true;$('startGame').textContent='Saving offline…';} }
  $('removeGame').hidden=!selected||!cachedGames.some(g=>g.id===selected.id);
  $('loadBios').hidden=!system?.bios&&!['nds','arcade','mame'].includes(system?.id);
  $('biosStatus').textContent=selected&&biosBySystem.has(selected.system)?`BIOS selected: ${biosBySystem.get(selected.system).name||'saved file'}`:'';
  if(isGuest()){$('hostRoom').disabled=true;$('loadBios').disabled=true;$('startGame').textContent=room.room?.mode==='sync'?'Return to game':'Return to stream';}
  renderEnginePicker(selected);if(pendingNative){$('startGame').disabled=true;$('hostRoom').disabled=true;}
}
async function chooseLocal(file){
  if(!file)return;pendingFile=file;const candidates=systemsForFile(file.name);$('localFileName').textContent=file.name;$('localSystem').replaceChildren();
  for(const system of candidates.length?candidates:SYSTEMS)$('localSystem').append(el('option',system.label,{value:system.id}));
  if(consoleFilter&&candidates.some(s=>s.id===consoleFilter))$('localSystem').value=consoleFilter;
  $('localSystemNote').textContent=getSystem($('localSystem').value)?.note||'Choose the console this game was made for.';openOverlay('pickerOverlay');
}
async function confirmLocal(){
  const file=pendingFile;if(!file)return;$('confirmLocal').disabled=true;
  try{const game=await library.localGame(file,$('localSystem').value);localGames=localGames.filter(g=>g.id!==game.id);localGames.push(game);selected=game;pendingFile=null;$('pickerOverlay').hidden=true;renderLibrary();openMenu('game');}
  finally{$('confirmLocal').disabled=false;}
}
function progress(info){const total=info.total?` / ${fmtBytes(info.total)}`:'';status(`${info.phase==='checksum'?'Checking':'Downloading'} ${fmtBytes(info.loaded||0)}${total}…`);$('playLoading').textContent=$('menuStatus').textContent;}
function assertGeneration(generation){if(generation!==loadGeneration)throw new DOMException('This game session ended.','AbortError');}
function assertGameSession(game,core,generation,bridge){if(generation!==null)assertGeneration(generation);if(activeGame!==game||activeCore!==core||emulator.bridge!==bridge||!emulator.capabilities)throw new DOMException('This game session ended.','AbortError');}
async function startGame(forceBrowser=false){
  if(playing){closeMenu();return;}if(!selected||loading||pendingNative)return;
  const game={...selected,core:$('coreSelect').value||selected.core},system=getSystem(game.system),bootLegacy=settings.legacy;
  const mode=engineMode(game),connection=nativeBridge(),engine=selectEngine({mode,game,connection,forceBrowser:forceBrowser===true,room:Boolean(room.room||pendingRoomAction||shellNearby)});
  if(engine==='unavailable'&&supportedNativeGame(game))throw Error('Native N64 engine unavailable on this device. Choose Browser.');
  const checkBrowser=()=>{const capability=coreCapability(game.system,game.core,{crossOriginIsolated,webgl2:!!document.createElement('canvas').getContext('webgl2')});if(!capability.supported)throw Error(capability.reason);};
  if(engine!=='native')checkBrowser();
  const gen=++loadGeneration,controller=downloadAbort=new AbortController();loading=true;renderSelected();$('libraryScreen').hidden=true;$('playScreen').hidden=false;$('emulatorMount').hidden=false;$('remoteVideo').hidden=true;$('playTitle').textContent=game.title;$('playLoading').hidden=false;presentation.enter();
  try{
    const rom=await library.getBlob(game,{onProgress:progress,signal:controller.signal});if(gen!==loadGeneration)return;
    if(engine==='native'){
      try{
        const launch=await transferNative(connection,game,rom,{signal:controller.signal,onProgress:(loaded,total)=>{status('Preparing native game: '+Math.round(100*loaded/total)+'%');$('playLoading').textContent='Preparing native game: '+Math.round(100*loaded/total)+'%';}});assertGeneration(gen);
        pendingNative={...launch,mode,gameId:game.id};library.markPlayed(game.id,game);presentation.leave();$('playLoading').hidden=true;$('playScreen').hidden=true;$('libraryScreen').hidden=false;openMenu('game');status('Opening native Nintendo 64…');renderLibrary();return;
      }catch(error){assertGeneration(gen);if(error?.name==='AbortError'||mode==='native')throw error;status('Native launch unavailable. Opening browser emulator.');checkBrowser();}
    }
    let bios=biosBySystem.get(game.system);if(!bios)bios=await library.getSetting(`bios:${game.system}`,null).catch(()=>null);
    if(gen!==loadGeneration)return;
    if(!bios&&game.biosUrl){if(!internetAllowed())throw Error('Download the required BIOS while online.');const response=await fetch(safeAssetUrl(game.biosUrl),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('The BIOS file could not be downloaded.');bios=await response.blob();if(game.biosSha256&&await hashBlob(bios,{signal:controller.signal})!==game.biosSha256)throw Error('The BIOS checksum does not match.');}
    const loadedAssets=await cachedConsole(library,game.core,{legacy:settings.legacy}).catch(()=>null);
    if(gen!==loadGeneration){releaseConsoleAssets(loadedAssets);return;}assetUrls=loadedAssets;
    if(!internetAllowed()&&!assetUrls)throw Error('Download this console once while online, using Download for offline.');
    let gameCheats=storedCheats(game,game.core,safeStorage);
    if(!gameCheats.length&&game.cheatsUrl){try{gameCheats=(await library.fetchCheats(game,{signal:controller.signal})).map((c,i)=>normalizeCheat({...c,enabled:false},i));}catch(error){if(error?.name!=='AbortError')toast(error.message);}}
    if(gen!==loadGeneration)return;
    await emulator.load({game:{...game,romHash:game.sha256},rom,bios,cheats:[],settings:{volume:settings.volume,rewind:settings.rewind,legacy:settings.legacy,networkAllowed:internetAllowed(),assetUrls:assetUrls||{},coreOptions:library.getPreference(`core:${game.core}`,{})}});
    if(gen!==loadGeneration)return;
    activeLegacy=typeof emulator.capabilities?.legacy==='boolean'?emulator.capabilities.legacy:bootLegacy;activeBiosHash=bios?await hashBlob(bios,{signal:controller.signal}):'';assertGeneration(gen);
    const ram=await library.getSave(game,game.core,'ram').catch(()=>null);assertGeneration(gen);if(ram){try{await emulator.importRam(ram.data);}catch(error){assertGeneration(gen);toast(`Saved game could not be restored: ${error.message}`);}}assertGeneration(gen);
    activeGame=game;selected=game;activeCore=game.core;playing=true;cheats=gameCheats;hub.setSystem(game.system);hub.setPorts(Array.from({length:Math.min(game.players||system.maxPlayers,4)},(_,i)=>i));
    const activeCheats=cheats.filter(c=>c.enabled&&c.supported&&c.code.length<=240&&!c.code.includes('?'));if(activeCheats.length){try{await applyCheatChanges(activeCheats);}catch(error){assertGeneration(gen);cheats=cheats.map(c=>({...c,enabled:false}));toast(`Cheats were not enabled: ${error.message}`);}}assertGeneration(gen);
    library.markPlayed(game.id,game);$('playLoading').hidden=true;$('playStatus').textContent=`${system.label} · ${game.core.replaceAll('_',' ')}`;closeMenu();updateTouch();renderLibrary();
  }catch(error){if(gen===loadGeneration){presentation.leave();resetTouchControls();playing=false;activeGame=null;activeCore=null;await emulator.stop();releaseConsoleAssets(assetUrls);assetUrls=null;$('playScreen').hidden=true;$('libraryScreen').hidden=false;openMenu('game');}throw error;}
  finally{if(gen===loadGeneration){loading=false;downloadAbort=null;renderSelected();}}
}
async function persistProgress({state=false}={}){
  if(guestSession)return;if(saveTask){await saveTask;if(!state)return;}if(guestSession||!activeGame||!emulator.capabilities)return;const game=activeGame,core=activeCore,bridge=emulator.bridge;
  const task=(async()=>{const ram=await emulator.saveRam();assertGameSession(game,core,null,bridge);if(ram?.byteLength)await library.putSave(game,core,'ram',ram,{label:'In-game save'});assertGameSession(game,core,null,bridge);if(state&&emulator.capabilities.states)await library.putSave(game,core,'auto',emulator.saveState(),{label:'Last session'});})();saveTask=task;
  try{await task;}finally{if(saveTask===task)saveTask=null;}
}
async function stopGame(){
  loadGeneration++;roomGeneration++;downloadAbort?.abort();downloadAbort=null;syncAbort?.abort();syncAbort=null;loading=false;presentation.leave();resetTouchControls();
  stopNetplaySession();
  await room.leave();roomState=null;try{await persistProgress({state:true});}catch(error){toast(error.message);}
  playing=false;hub.setMenuOpen(true);hub.clear();await emulator.stop();releaseConsoleAssets(assetUrls);assetUrls=null;activeGame=null;activeCore=null;activeBiosHash='';activeLegacy=false;guestSession=false;syncConfiguration=null;pendingSyncData.length=0;lastInputs.clear();
  const video=$('remoteVideo');video.pause();video.srcObject=null;$('unmuteRemote').hidden=true;$('playLoading').hidden=true;$('playScreen').hidden=true;$('libraryScreen').hidden=false;$('menuOverlay').hidden=true;renderLibrary();
}
async function goHome(){r2DownloadAbort?.abort();await stopGame();await window.ArcadeSave.goHome();}

function routeInput(port,input){
  if(!playing)return;if(room.room?.mode==='sync'){if(room.room.slots[port]===room.memberId)netplay?.setInput(port,inputValues(input));return;}if(guestSession&&!room.room)return;if(room.room&&!room.isHost){room.sendInput(port,input);return;}
  if(room.room&&room.room.slots[port]!==room.memberId)return;applyInput(port,input);
}
function applyInput(port,input){
  if(!emulator.capabilities)return;const values=inputValues(input),last=lastInputs.get(port)||[];for(let i=0;i<values.length;i++)if(last[i]!==values[i])emulator.input(port,i,values[i]);lastInputs.set(port,values);
}
emulator.addEventListener('keyboard',event=>{const value=event.detail;hub.key({...value,preventDefault:()=>{},target:null});});
emulator.addEventListener('error',event=>toast(event.detail?.message||'Emulator error.'));
function renderControllers(){
  $('padCount').textContent=String(hub.devices.length);if(menuTab!=='controllers'||$('menuOverlay').hidden)return;
  $('keyboardHint').textContent=(activeGame?.system||selected?.system||room.room?.game?.system)==='n64'?'Keyboard: arrows move the analog stick; Z/X are A/B; A/S/D/F are C Left/Down/Right/Up; Q/W are L/R; Space is Z; Enter is Start; I/J/K/L are the D-pad. Escape opens the menu.':'Keyboard: arrows move; Z, X, A, and S are face buttons; Q/W are L/R; Space is L2; Enter is Start. Escape opens the menu.';
  const list=$('controllersList'),focus=document.activeElement?.dataset?.controller;list.replaceChildren();
  if(!hub.devices.length)list.append(el('p','No controller detected yet. Pair it in Bluetooth settings, return here, and press a button.',{class:'muted'}));
  for(const pad of hub.devices){
    const row=el('div',null,{class:'list-row controller-row'}),copy=el('div',null,{class:'row-copy'});copy.append(el('strong',pad.id||`Controller ${pad.index+1}`),el('small',`Controller ${pad.index+1} · ${pad.mapping==='standard'?'Standard layout':'Custom layout available'}`));
    const select=el('select',null,{'aria-label':`Player for controller ${pad.index+1}`,'data-controller':pad.index});select.append(el('option','Unassigned',{value:''}));for(const port of hub.ports)select.append(el('option',`Player ${port+1}`,{value:port}));select.value=hub.assignments.has(pad.index)?String(hub.assignments.get(pad.index)):'';select.addEventListener('change',()=>hub.assign(pad.index,select.value===''?null:Number(select.value)));
    const actions=el('div',null,{class:'controller-actions'}),map=el('button','Map buttons'),calibrate=el('button','Calibrate sticks');map.addEventListener('click',()=>{mappingPad=pad.index;renderMapping();});calibrate.addEventListener('click',()=>{hub.calibrate(pad.index);status('Stick centers saved. Release both sticks while calibrating.',false,'mappingStatus');});actions.append(map,calibrate);row.append(copy,select,actions);list.append(row);
  }
  $('inputPort').replaceChildren();if(!hub.ports.length)$('inputPort').append(el('option','Waiting for player slot',{value:-1}));for(const port of hub.ports)$('inputPort').append(el('option',`Player ${port+1}`,{value:port}));$('inputPort').value=String(hub.inputPort);$('inputPort').disabled=!hub.ports.length;
  if(focus!=null)list.querySelector(`[data-controller="${focus}"]`)?.focus();renderMapping();
}
function renderMapping(){
  const pad=hub.devices.find(p=>p.index===mappingPad),grid=$('mappingGrid');grid.replaceChildren();if(!pad)return;const names=controlNames(activeGame?.system||selected?.system),profile=hub.profile(pad);
  const targets=(activeGame?.system||selected?.system)==='n64'?[0,1,3,4,5,6,7,10,11,12,16,17,18,19,20,21,22,23]:Array.from({length:24},(_,i)=>i);
  for(const i of targets){const mapped=profile.mapping.indexOf(i),b=el('button',`${names[i]} · ${mapped>=0?'button '+(mapped+1):'no button'}`);b.addEventListener('click',()=>{status(`Press the controller button for ${names[i]}.`,false,'mappingStatus');hub.remap(pad.index,i,()=>{status(`Saved ${names[i]} mapping.`,false,'mappingStatus');renderMapping();});});grid.append(b);}
  const dz=el('label','Stick dead zone',{class:'field'}),input=el('input',null,{type:'range',min:.05,max:.45,step:.01,value:profile.deadzone,'aria-label':'Analog stick dead zone'});input.addEventListener('change',()=>{const next=hub.profile(pad);next.deadzone=Number(input.value);hub.saveProfile(pad,next);});dz.append(input);grid.append(dz);
}
function updateTouch(){
 const havePad=[...hub.assignments.values()].some(p=>hub.ports.includes(p)),hidden=!playing||!hub.ports.length||settings.touch==='off'||(settings.touch==='auto'&&havePad);
 if(hidden&&!$('touchControls').hidden)resetTouchControls();$('touchControls').hidden=hidden;
 const system=activeGame?.system||room.room?.game?.system,n64=system==='n64',analog=['n64','psx','psp'].includes(system);
 $('stick').hidden=!analog;$('cButtons').hidden=!n64;$('touchB').textContent=n64?'A':'B';$('touchY').textContent=n64?'B':'Y';$('touchA').hidden=n64;$('touchX').hidden=n64;$('touchZ').textContent=n64?'Z':'L2';
}
// Each pointer owns one control. Release on cancellation, menus, blur, or rotation.
const heldButtons=new Map(),dpadPointers=new Map();let stickPointer=null;
function resetTouchControls(){
 heldButtons.clear();dpadPointers.clear();stickPointer=null;
 for(const button of document.querySelectorAll('#touchControls button.pressed'))button.classList.remove('pressed');
 $('stick').firstElementChild.style.transform='';hub.clearTouch();
}
function startTouch(event,node){
 if(!playing||visibleOverlay()||$('touchControls').hidden||(event.pointerType==='mouse'&&event.button!==0)||!hub.activateTouch())return false;
 event.preventDefault();try{node.setPointerCapture(event.pointerId);}catch{}return true;
}
function publishButtons(){
 const snapshot=EMPTY_INPUT();
 for(const button of heldButtons.values()){
  if(button.dataset.input!==undefined)snapshot.buttons[Number(button.dataset.input)]=1;
  else{const [index,value]=button.dataset.axis.split(',').map(Number);snapshot.axes[index]+=value;}
 }
 snapshot.axes=snapshot.axes.map(value=>Math.max(-1,Math.min(1,value)));
 for(const button of document.querySelectorAll('#touchControls button:not(#dpad button)'))button.classList.toggle('pressed',[...heldButtons.values()].includes(button));
 hub.touch=snapshot;hub.publish();
}
for(const button of document.querySelectorAll('#touchControls [data-input]:not(#dpad [data-input]),#touchControls [data-axis]')){
 button.addEventListener('pointerdown',event=>{if(!startTouch(event,button))return;heldButtons.set(event.pointerId,button);publishButtons();});
 button.addEventListener('lostpointercapture',event=>{if(heldButtons.delete(event.pointerId))publishButtons();});
}
const dpad=$('dpad');
function updateDpad(){
 let left=false,right=false,up=false,down=false;
 for(const {x,y} of dpadPointers.values()){left||=x<-.3;right||=x>.3;up||=y<-.3;down||=y>.3;}
 const x=Number(right)-Number(left),y=Number(down)-Number(up);
 hub.touchDpad(x,y);
 for(const button of dpad.querySelectorAll('button'))button.classList.toggle('pressed',({4:y<0,5:y>0,6:x<0,7:x>0})[button.dataset.input]||false);
}
function moveDpad(event){
 const r=dpad.getBoundingClientRect();if(!r.width||!r.height)return;
 dpadPointers.set(event.pointerId,{x:(event.clientX-r.left-r.width/2)/(r.width/2),y:(event.clientY-r.top-r.height/2)/(r.height/2)});updateDpad();
}
dpad.addEventListener('pointerdown',event=>{if(startTouch(event,dpad))moveDpad(event);});
dpad.addEventListener('pointermove',event=>{if(dpadPointers.has(event.pointerId)){event.preventDefault();moveDpad(event);}});
dpad.addEventListener('lostpointercapture',event=>{if(dpadPointers.delete(event.pointerId))updateDpad();});
function moveStick(event){if(event.pointerId!==stickPointer)return;const r=$('stick').getBoundingClientRect(),max=r.width*.34,x=Math.max(-1,Math.min(1,(event.clientX-r.left-r.width/2)/max)),y=Math.max(-1,Math.min(1,(event.clientY-r.top-r.height/2)/max)),magnitude=Math.max(1,Math.hypot(x,y));hub.touchAxis(x/magnitude,y/magnitude);$('stick').firstElementChild.style.transform=`translate(${x/magnitude*max}px,${y/magnitude*max}px)`;}
$('stick').addEventListener('pointerdown',event=>{if(stickPointer!==null||!startTouch(event,$('stick')))return;stickPointer=event.pointerId;moveStick(event);});
$('stick').addEventListener('pointermove',moveStick);
function releaseTouch(event){
 if(heldButtons.delete(event.pointerId))publishButtons();
 if(dpadPointers.delete(event.pointerId))updateDpad();
 if(event.pointerId===stickPointer){stickPointer=null;hub.touchAxis(0,0);$('stick').firstElementChild.style.transform='';}
}
$('stick').addEventListener('lostpointercapture',releaseTouch);
for(const event of ['pointerup','pointercancel'])window.addEventListener(event,releaseTouch,true);
window.addEventListener('blur',()=>{if(!document.hasFocus()||document.hidden)resetTouchControls();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetTouchControls();});
window.addEventListener('orientationchange',resetTouchControls);

function isGuest(){return guestSession||Boolean(room.room&&!room.isHost);}
function isSynchronized(){return room.room?.mode==='sync';}
function currentGame(){return activeGame||selected;}
function requireOwner({allowSync=false}={}){if(isGuest())throw Error('Only the host can change cheats or saves.');if(!allowSync&&isSynchronized())throw Error('End synchronized play before changing cheats, saves, or emulator settings.');if(!activeGame||!emulator.capabilities)throw Error('Start a game first.');}
async function applyCheatChanges(active){
  requireOwner();if(!emulator.capabilities.cheats)throw Error('This emulator core does not support native cheat codes.');if(active.length>MAX_ACTIVE_CHEATS)throw Error(`Enable up to ${MAX_ACTIVE_CHEATS} cheats at a time.`);
  const game=activeGame,core=activeCore,gen=loadGeneration,bridge=emulator.bridge,selection=cheats.map(c=>({...c}));active=active.map(c=>({...c}));
  if(active.some(c=>c.code.length>240||c.code.includes('?')))throw Error('This code needs a shorter native format or replacement values before it can be enabled.');
  if(emulator.capabilities.states)await library.putSave(game,core,'before-cheats',emulator.saveState(),{label:'Before changing cheats'});assertGameSession(game,core,gen,bridge);
  await emulator.applyCheats(active);assertGameSession(game,core,gen,bridge);
  try{rememberCheats(game,core,selection,safeStorage);}catch(error){toast('Cheats changed, but this browser could not remember the selection. Export the codes to keep them.');}
}
function renderCheats(){
  const game=currentGame();if(!activeGame&&game)cheats=storedCheats(game,$('coreSelect').value||game.core,safeStorage);
  $('cheatIntro').textContent=game?`${getSystem(game.system)?.label}: ${(getSystem(game.system)?.cheats||[]).join(', ')||'Native codes depend on the core'}`:'Choose a game to browse its cheats.';
  $('cheatAuthority').textContent=isSynchronized()?'Cheats stay unchanged during synchronized play. End the room to change them.':isGuest()?'The host controls cheats for everyone in this room.':'Saved selections apply only to this ROM revision and emulator.';
  const allowed=Boolean(game)&&!isGuest()&&!isSynchronized();for(const id of ['browseCheats','addCheat','importCheats','exportCheats','disableCheats','saveCustomCheat'])$(id).disabled=!allowed;
  const list=$('cheatsList');list.replaceChildren();const needle=$('cheatSearch').value.trim().toLowerCase(),visible=cheats.map((c,i)=>({c,i})).filter(({c})=>c.name.toLowerCase().includes(needle)||c.code.toLowerCase().includes(needle));
  if(!cheats.length)list.append(el('p','Find preloaded cheats, add a GameShark or Game Genie code, or import a cheat file.',{class:'muted'}));
  for(const {c,i}of visible.slice(0,100)){
    const row=el('div',null,{class:'list-row cheat-row'}),toggle=el('input',null,{type:'checkbox','aria-label':`Enable ${c.name}`});toggle.checked=c.enabled;toggle.disabled=!allowed||!c.supported||c.code.length>240||c.code.includes('?')||Boolean(emulator.capabilities&&!emulator.capabilities.cheats);
    toggle.addEventListener('change',run(async()=>{const old=c.enabled;c.enabled=toggle.checked;try{if(activeGame)await applyCheatChanges(cheats.filter(x=>x.enabled));else rememberCheats(game,$('coreSelect').value||game.core,cheats,safeStorage);status(c.enabled?'Cheat enabled.':'Cheat disabled. A restart or restore may be needed to undo changes already made.');}catch(error){c.enabled=old;toggle.checked=old;throw error;}}));
    const copy=el('div',null,{class:'row-copy'});copy.append(el('strong',c.name),el('code',c.code));if(c.handler!==0)copy.append(el('small','Requires RetroArch memory editing; not available in this core adapter.'));else if(c.code.length>240)copy.append(el('small','Too long for this stable core’s native code buffer. Use a shorter code.'));else if(c.code.includes('?'))copy.append(el('small','Replace the question marks with valid values before using this code.'));
    const remove=el('button','✕',{class:'remove-cheat','aria-label':`Remove ${c.name}`});remove.disabled=!allowed;remove.addEventListener('click',run(async()=>{const prior=[...cheats];cheats.splice(i,1);try{if(activeGame&&c.enabled)await applyCheatChanges(cheats.filter(x=>x.enabled));else rememberCheats(game,$('coreSelect').value||game.core,cheats,safeStorage);}catch(error){cheats=prior;throw error;}renderCheats();}));row.append(toggle,copy,remove);list.append(row);
  }
  if(visible.length>100)list.append(el('p',`Showing 100 of ${visible.length} cheats. Search to narrow the list.`,{class:'muted'}));
}
async function browseCheats(){if(!currentGame())throw Error('Choose a game first.');openOverlay('cheatBrowserOverlay');status('Opening cheat catalog…',false,'databaseStatus');cheatIndex=cheatIndex||await loadCheatIndex();$('databaseSearch').value=currentGame().title.replace(/\([^)]*\)/g,'').trim();renderDatabase();}
function renderDatabase(){if(!cheatIndex)return;const games=findCheatGames(cheatIndex,currentGame().system,$('databaseSearch').value),list=$('databaseResults');list.replaceChildren();for(const entry of games){const button=el('button',entry.title,{class:'database-entry'});button.addEventListener('click',run(async()=>{if(!internetAllowed())throw Error('Go online to download this cheat file. Previously imported cheats remain available.');status('Downloading cheats…',false,'databaseStatus');const result=await downloadDatabaseCheats(entry);await addCheats(result.cheats);$('cheatBrowserOverlay').hidden=true;status(`Imported ${result.cheats.length} cheats, all disabled.${result.skipped?' Some unsupported entries were skipped.':''}`);renderCheats();},'databaseStatus'));list.append(button);}status(games.length?`${games.length} title matches. Choose the correct region and revision.`:'No matching titles. Try a shorter game name.',false,'databaseStatus');}
async function downloadDatabaseCheats(entry){
  databaseAbort?.abort();const controller=databaseAbort=new AbortController();
  try{return await loadDatabaseCheats(cheatIndex,entry,(url,options={})=>{if(!internetAllowed())throw Error('Go online to download this cheat file.');return fetch(url,{...options,signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});});}
  finally{if(databaseAbort===controller)databaseAbort=null;}
}
async function addCheats(incoming){if(isGuest()||isSynchronized())throw Error('End this room before changing cheats.');const game=currentGame();if(!game)throw Error('Choose a game first.');const keys=new Set(cheats.map(c=>`${c.name}|${c.code}`));for(const entry of incoming){const c=normalizeCheat({...entry,enabled:false},cheats.length);if(!keys.has(`${c.name}|${c.code}`)){cheats.push(c);keys.add(`${c.name}|${c.code}`);}}rememberCheats(game,activeCore||$('coreSelect').value||game.core,cheats,safeStorage);}

async function renderSaves(){
  const game=currentGame(),core=activeCore||$('coreSelect').value||game?.core,list=$('savesList');list.replaceChildren();
  for(const id of ['saveState','loadState','exportState','importState','exportRam','importRam'])$(id).disabled=!game||isGuest()||isSynchronized()||(['saveState','loadState','importRam'].includes(id)&&!activeGame);
  if(!game)return;const saved=await library.listSaves(game,core);if(!saved.length)list.append(el('p','No saved states yet.',{class:'muted'}));
  for(const item of saved){const row=el('div',null,{class:'list-row'}),copy=el('div',null,{class:'row-copy'});copy.append(el('strong',item.label||item.slot),el('small',new Date(item.updatedAt).toLocaleString()));row.append(copy);list.append(row);}
  $('saveIntro').textContent=isSynchronized()?'The host keeps progress. Guest sessions do not touch personal saves; end the room to load or import a save.':isGuest()?'The host keeps the saved game. Guests cannot overwrite it.':emulator.capabilities&&!emulator.capabilities.states?'This core does not support save states. In-game saves may still be available.':'In-game saves are preserved automatically. Save states capture the current moment.';
}
async function saveState(){requireOwner();await library.putSave(activeGame,activeCore,$('saveSlot').value,emulator.saveState(),{label:$('saveSlot').selectedOptions[0].textContent});status('State saved.');await renderSaves();}
async function loadState(){requireOwner();const game=activeGame,core=activeCore,gen=loadGeneration,bridge=emulator.bridge,saved=await library.getSave(game,core,$('saveSlot').value);assertGameSession(game,core,gen,bridge);requireOwner();if(!saved)throw Error('This save slot is empty.');emulator.loadState(saved.data);hub.clear();lastInputs.clear();status('State restored.');}
async function exportState(slot=$('saveSlot').value){if(isGuest())throw Error('Guests cannot export the host’s saved game.');const game=currentGame();if(!game)throw Error('Choose a game first.');download(await library.exportSave(game,activeCore||$('coreSelect').value||game.core,slot),`${game.title}-${slot}.arcadesave`);status('Save exported.');}

function stopNetplaySession(){
  const current=netplay;netplay=null;current?.destroy();syncConfiguration=null;pendingSyncData.length=0;
}
function netplayStatus(info){
  const message=typeof info==='string'?info:info?.message;if(!message)return;
  $('syncStatus').textContent=message;$('roomConnection').textContent=message;$('playStatus').textContent=message;
  $('syncStatus').classList.toggle('error',info?.type==='error'||info?.type==='desync');
}
function currentCoreConfiguration(){
  let options=emulator.getCoreOptions(),coreOptions={};
  if(typeof options==='string')for(const line of options.split('\n')){const divider=line.indexOf(';');if(divider<0)continue;const [key,value]=line.slice(0,divider).trim().split('|');const fallback=line.slice(divider+1).trim().split('|')[0];if(key)coreOptions[key]=value||fallback||'';}
  else if(Array.isArray(options))for(const option of options){const key=option.name||option.key;const first=(option.options||option.values||[])[0];if(key)coreOptions[key]=String(option.value??option.default??(typeof first==='string'?first:first?.value)??'');}
  return createSyncConfiguration({core:activeCore,legacy:activeLegacy,coreOptions,biosHash:activeBiosHash,fileName:activeGame.fileName});
}
async function startNetplaySession(configuration){
  const current=new RetroNetplay({room,emulator,configuration,onStatus:netplayStatus});netplay=current;await current.start();
  if(netplay!==current||room.room?.mode!=='sync'){current.destroy();throw new DOMException('Synchronized play cancelled.','AbortError');}
  for(const member of room.room?.members||[])if(member.id!==room.memberId&&room.isDataOpen?.(member.id))netplay.peerState(member.id,'open');
  for(const [id,message] of pendingSyncData.splice(0))netplay.receive(id,message);
}
async function hostRoom(modeOverride){
  if(pendingRoomAction)return;if(!internetAllowed())throw Error('Internet rooms are unavailable in Nearby or offline mode.');if(isGuest())throw Error('Leave the current room before hosting.');
  const mode=typeof modeOverride==='string'?modeOverride:$('roomMode').value;
  pendingRoomAction=true;const generation=roomGeneration;let touchedRoom=false;
  try{
    if(!playing)await startGame(true);requireOwner({allowSync:true});if(room.isHost&&(room.room.mode||'stream')===mode){openMenu('room');return;}
    let configuration=null,manifest=null;
    if(mode==='sync'){
      if(emulator.capabilities.netplay!==true)throw Error('Synchronized play is not available for this emulator. Use Streaming for this game.');
      if(cheats.some(c=>c.enabled))throw Error('Turn off active cheats before creating a synchronized room.');
      configuration=currentCoreConfiguration();manifest=await syncManifest(activeGame,configuration);
      if(generation!==roomGeneration||!internetAllowed())throw new DOMException('Room creation cancelled.','AbortError');
    }
    const replacing=Boolean(room.room),localPorts=[...new Set([hub.inputPort,...hub.assignments.values()])].filter(p=>p>=0);
    touchedRoom=true;stopNetplaySession();if(replacing)await room.leave();
    const stream=mode==='sync'?null:await emulator.captureStream({height:settings.height,fps:settings.fps,audio:true});
    if(generation!==roomGeneration||!internetAllowed())throw new DOMException('Room creation cancelled.','AbortError');
    await room.host({mode,sync:manifest,name:$('playerName').value.trim()||'Host',game:{id:activeGame.id,title:activeGame.title,system:activeGame.system,players:activeGame.players},stream,localPorts:localPorts.length?localPorts:[0],allowRelay:settings.relay});
    if(generation!==roomGeneration||!room.room)throw new DOMException('Room creation cancelled.','AbortError');
    if(mode==='sync'){syncConfiguration=configuration;await startNetplaySession(configuration);}
    else{await room.setQuality({height:settings.height,fps:settings.fps,bitrate:settings.bitrate,adaptive:settings.autoQuality});if(generation!==roomGeneration||!room.isHost)throw new DOMException('Room creation cancelled.','AbortError');emulator.resume();}
    if(generation!==roomGeneration||!room.isHost)throw new DOMException('Room creation cancelled.','AbortError');
    $('roomMode').value=mode;$('toast').hidden=true;openMenu('room');status(replacing?'New room created. Share its new invitation with everyone.':'Room open. Share the invitation, then assign guest players.');
  }catch(error){if(generation===roomGeneration){if(touchedRoom){stopNetplaySession();if(room.isHost)await room.leave();emulator.stopCapture();}if(!room.room&&emulator.capabilities)emulator.pause();}throw error;}finally{pendingRoomAction=false;renderRoom();}
}
function openJoin(){openOverlay('joinOverlay');$('joinName').value='';$('joinName').focus();status('',false,'joinStatus');}
async function joinRoom(event){
  event.preventDefault();if(pendingRoomAction)return;const invitation=parseRetroInvite($('joinCode').value);if(!invitation)throw Error('Paste the complete invitation link or full room key from the host.');
  const name=$('joinName').value.trim();
  if(!name || /^(guest|player)([ _-]*\d+)?$/i.test(name)){status('Enter your name to join.',true,'joinStatus');$('joinName').focus();return;}
  status('Joining…',false,'joinStatus');if(playing||loading||room.room)await stopGame();
  pendingRoomAction=true;const generation=++roomGeneration;
  try{
    await room.join({...invitation,name,requestedPorts:Number($('joinPorts').value)});
    if(generation!==roomGeneration||!room.room)return;
    guestSession=true;presentation.enter();playing=true;activeGame=null;activeCore=null;selected=null;$('joinOverlay').hidden=true;$('libraryScreen').hidden=true;$('playScreen').hidden=false;$('emulatorMount').hidden=true;$('remoteVideo').hidden=room.room.mode==='sync';$('playTitle').textContent=room.room.game.title;$('playLoading').textContent=room.room.mode==='sync'?'Choose the matching game in Room.':'Waiting for the host’s video…';$('playLoading').hidden=room.room.mode!=='sync';hub.setSystem(room.room.game.system);hub.setMenuOpen(false);
    if(room.room.mode==='sync'){$('syncSearch').value=room.room.game.title;room.sendData(room.room.hostId,{type:'describe',protocol:1});}
    onRoomState(room.room);openMenu('room');
  }finally{pendingRoomAction=false;renderRoom();}
}
function onRoomPeer(id,state){
  if(netplay){netplay.peerState(id,state);return;}
  if(state==='open'&&room.room?.mode==='sync'&&!room.isHost)room.sendData(id,{type:'describe',protocol:1});
}
function onRoomData(id,message){
  if(room.room?.mode!=='sync')return;
  if(netplay){netplay.receive(id,message);return;}
  if(room.isHost){if(message?.type==='describe'&&pendingSyncData.length<16)pendingSyncData.push([id,message]);return;}
  if(id!==room.room.hostId||message?.type!=='configuration'||syncConfiguration)return;
  const generation=roomGeneration,session=room.room,code=session.code;
  Promise.resolve().then(async()=>{
    await verifySyncConfiguration(message.configuration,session.sync);
    if(generation!==roomGeneration||room.room?.code!==code||room.isHost)return;
    syncConfiguration=createSyncConfiguration(message.configuration);netplayStatus('Choose the identical game file or a matching copy from your library.');renderRoom();
  }).catch(error=>{if(generation===roomGeneration)netplayStatus({type:'error',message:error.message});});
}
function renderSyncPicker(){
  const needsGame=isSynchronized()&&!room.isHost&&!activeGame;
  $('syncGamePicker').hidden=!needsGame;if(!needsGame)return;
  $('syncGameName').textContent=syncConfiguration?.fileName||room.room.game.title;
  const query=$('syncSearch').value,previous=$('syncGameSelect').value;
  syncRows=currentLibraryRows({query,system:room.room.game.system,view:'all'}).slice(0,100);
  const select=$('syncGameSelect');select.replaceChildren();
  for(const [index,row] of syncRows.entries())select.append(el('option',row.title+(row.remote?' · Private storage':row.game.sha256===room.room.sync?.romHash?' · Exact match':' · This library'),{value:String(index)}));
  if([...select.options].some(option=>option.value===previous))select.value=previous;
  $('syncUseGame').disabled=loading||!syncConfiguration||!syncRows.length;$('syncOpenFile').disabled=loading||!syncConfiguration;$('syncGameSelect').disabled=loading||!syncConfiguration;$('syncSearch').disabled=loading;$('syncCancelLoad').hidden=!loading;
  $('syncLibraryNote').textContent=!syncConfiguration?'Waiting for the host’s game settings…':syncRows.length?'Choose a game. Its checksum must exactly match the host’s copy. Search to narrow the first 100 matches.':'No matching title found. Change the search, or open the game file on this device.';
}
async function loadSyncGame(fileOrRow){
  if(!isSynchronized()||room.isHost||!syncConfiguration||loading)return;
  const configuration=syncConfiguration,session=room.room,generation=++loadGeneration,controller=syncAbort=new AbortController();
  const check=()=>{if(controller.signal.aborted||generation!==loadGeneration||room.room?.code!==session.code||!internetAllowed())throw new DOMException('Game loading cancelled.','AbortError');};
  loading=true;guestSession=true;renderSyncPicker();netplayStatus('Checking the matching game…');
  try{
    let game,rom;
    if(fileOrRow instanceof Blob){game=await library.localGame(fileOrRow,session.game.system,{signal:controller.signal});rom=fileOrRow;}
    else if(fileOrRow?.remote){
      const config=readConfig();if(!config)throw Error('Connect your own private storage in Settings, then choose the game again.');
      const item=fileOrRow.game,blob=await fetchPreferredRom(config,item,{download:downloadObject,signal:controller.signal,canUseInternet:internetAllowed,onProgress:(loaded,total)=>netplayStatus('Downloading matching game: '+Math.round(loaded/total*100)+'%')});
      check();rom=new File([blob],item.fileName,{type:'application/octet-stream'});game=await library.localGame(rom,session.game.system,{signal:controller.signal});
    }else{game=fileOrRow?.game;if(!game)throw Error('Choose a game first.');rom=await library.getBlob(game,{signal:controller.signal,onProgress:info=>netplayStatus('Loading matching game: '+fmtBytes(info.loaded||0))});}
    check();if(game.system!==session.game.system||game.sha256!==session.sync.romHash)throw Error('This is a different game file or revision. Choose the exact same copy as the host.');
    let bios=null;if(configuration.biosHash){bios=biosBySystem.get(game.system)||await library.getSetting(`bios:${game.system}`,null);if(!bios||await hashBlob(bios,{signal:controller.signal})!==configuration.biosHash)throw Error('This room needs the same BIOS file as the host. Leave the room and choose that BIOS before rejoining.');}
    check();const loadedAssets=await cachedConsole(library,configuration.core,{legacy:configuration.legacy}).catch(()=>null);try{check();}catch(error){releaseConsoleAssets(loadedAssets);throw error;}assetUrls=loadedAssets;
    $('emulatorMount').hidden=false;$('remoteVideo').hidden=true;$('playLoading').hidden=false;$('playLoading').textContent='Starting synchronized game…';
    game={...game,core:configuration.core,fileName:configuration.fileName,title:session.game.title};
    await emulator.load({game:{...game,romHash:game.sha256},rom,bios,cheats:[],settings:{sessionOnly:true,volume:settings.volume,rewind:false,legacy:configuration.legacy,networkAllowed:internetAllowed(),assetUrls:assetUrls||{},coreOptions:configuration.coreOptions}});
    check();if(emulator.capabilities.netplay!==true)throw Error('This device cannot synchronize this emulator. Ask the host to use Streaming.');
    activeGame=game;activeCore=game.core;selected=game;activeLegacy=configuration.legacy;activeBiosHash=configuration.biosHash;cheats=[];
    await startNetplaySession(configuration);check();$('playLoading').hidden=true;hub.setSystem(game.system);onRoomState(room.room);renderSelected();updateTouch();
  }catch(error){
    if(generation===loadGeneration){stopNetplaySession();syncConfiguration=configuration;await emulator.stop();releaseConsoleAssets(assetUrls);assetUrls=null;activeGame=null;activeCore=null;$('emulatorMount').hidden=true;$('playLoading').hidden=true;if(error?.name!=='AbortError')netplayStatus({type:'error',message:error.message});}
    if(error?.name!=='AbortError')throw error;
  }finally{if(generation===loadGeneration){loading=false;syncAbort=null;renderRoom();}}
}
async function cancelSyncLoading(){
  if(!syncAbort)return;const configuration=syncConfiguration,code=room.room?.code;syncAbort.abort();syncAbort=null;loadGeneration++;loading=false;
  stopNetplaySession();await emulator.stop();releaseConsoleAssets(assetUrls);assetUrls=null;activeGame=null;activeCore=null;
  if(isSynchronized()&&!room.isHost&&room.room.code===code)syncConfiguration=configuration;
  $('emulatorMount').hidden=true;$('playLoading').hidden=true;netplayStatus('Game loading cancelled. Choose another copy when ready.');renderRoom();
}
function onRoomState(state){
  const previous=roomState;roomState=state;
  if(!state&&previous){syncAbort?.abort();stopNetplaySession();emulator.stopCapture();if(guestSession){try{if(emulator.capabilities)emulator.pause();}catch{}}}
  if(state){const ports=state.slots.map((id,i)=>id===room.memberId?i:-1).filter(p=>p>=0);if(hub.ports.join()!==ports.join())hub.setPorts(ports);hub.setSystem(state.game.system);$('playTitle').textContent=state.game.title;netplay?.updateRoom(state);}
  else{if(activeGame&&!guestSession)hub.setPorts(Array.from({length:Math.min(activeGame.players||4,4)},(_,i)=>i));else{hub.setPorts([]);$('playStatus').textContent='Room ended. Return to the library to choose a game.';}}
  renderRoom();renderControllers();updateTouch();
}
function renderRoom(){
  const state=room.room,supported=NETPLAY_CORES.map(core=>({fceumm:'NES with FCEUmm',mupen64plus_next:'Nintendo 64 with Mupen64Plus'}[core]||core.replaceAll('_',' '))).join(', ');$('syncSupportNote').textContent='Synchronized play is currently available for '+supported+'.';$('roomSyncSupport').textContent=$('syncSupportNote').textContent;$('roomStart').hidden=Boolean(state);$('roomActive').hidden=!state;$('createRoom').disabled=!selected||loading;
  $('roomModeNote').textContent=$('roomMode').value==='sync'?'Each device runs the same game. This experimental fallback requires matching files and supported emulators; connection delay can still affect play.':'The host runs the game. Guests receive video and sound, and return controller inputs.';
  if(!state)return;$('roomCode').textContent=state.code;$('roomRole').textContent=room.isHost?'Host':'Guest';$('lockRoom').hidden=!room.isHost;$('lockRoom').textContent=state.locked?'Unlock room':'Lock room';$('leaveRoom').textContent=room.isHost?'End room':'Leave room';$('copyInvite').hidden=!room.isHost;$('showQr').hidden=!room.isHost;
  $('roomModeLabel').textContent=state.mode==='sync'?'Synchronized play':'Streaming';$('roomConnection').hidden=state.mode==='sync';$('syncPanel').hidden=state.mode!=='sync';$('switchRoomMode').hidden=!room.isHost;$('switchRoomMode').disabled=pendingRoomAction;$('switchRoomMode').textContent=state.mode==='sync'?'Create streaming room':'Try synchronized play';$('syncResync').hidden=!room.isHost;$('syncResync').disabled=!netplay||loading;renderSyncPicker();
  const seats=$('roomSeats');seats.replaceChildren();for(let port=0;port<(state.game.players||4);port++){
    const id=state.slots[port],member=state.members.find(m=>m.id===id),row=el('div',null,{class:'list-row'}),copy=el('div',null,{class:'row-copy'});copy.append(el('strong',`Player ${port+1}`),el('small',member?(member.id===room.memberId?'This device':member.name):'Available'));row.append(copy);
    if(room.isHost){const select=el('select',null,{'aria-label':`Assign player ${port+1}`});select.append(el('option','Available',{value:''}));for(const m of state.members)select.append(el('option',m.id===room.memberId?'This device':m.name,{value:m.id}));select.value=id||'';select.addEventListener('change',run(()=>room.assign(port,select.value||null)));row.append(select);}seats.append(row);
  }
  const members=$('roomMembers');members.replaceChildren();for(const member of state.members){const row=el('div',null,{class:'list-row'}),copy=el('div',null,{class:'row-copy'}),assigned=state.slots.some(id=>id===member.id);copy.append(el('strong',member.name),el('small',`${member.connected?'Connected':'Reconnecting'} · ${assigned?'Playing':'Watching'}${member.requestedPorts?' · '+member.requestedPorts+' requested player slots':''}`));row.append(copy);if(room.isHost&&member.id!==room.memberId){const kick=el('button','Remove');kick.addEventListener('click',run(()=>room.kick(member.id)));row.append(kick);}members.append(row);}
  $('inviteText').value=room.isHost?room.inviteUrl(new URL('./index.html',location.href).href):'';
}
async function copyInvite(){const text=room.inviteUrl(new URL('./index.html',location.href).href);try{await navigator.clipboard.writeText(text);status('Invitation copied.');}catch{$('inviteText').hidden=false;$('inviteText').value=text;$('inviteText').focus();$('inviteText').select();status('Select and copy the invitation above.');}}
function showQr(){const qr=window.qrcode(0,'M');qr.addData(room.inviteUrl(new URL('./index.html',location.href).href));qr.make();$('roomQr').innerHTML=qr.createSvgTag({cellSize:4,margin:2,scalable:true});$('roomQr').hidden=!$('roomQr').hidden;}

function renderOptions(){
  renderDefaultEngine();
  $('touchMode').value=settings.touch;$('volume').value=settings.volume;$('streamHeight').value=settings.height;$('streamFps').value=settings.fps;$('streamBitrate').value=settings.bitrate;$('allowRelay').checked=settings.relay;$('autoQuality').checked=settings.autoQuality;$('rewind').checked=settings.rewind;$('legacyCore').checked=settings.legacy;
  for(const id of ['streamHeight','streamFps','streamBitrate','autoQuality','rewind','legacyCore'])$(id).disabled=isSynchronized();
  $('fastForward').disabled=!emulator.capabilities||isGuest()||Boolean(room.room);$('rewindNow').disabled=!emulator.capabilities?.rewind||isGuest()||Boolean(room.room);
  const container=$('coreOptions');container.replaceChildren();if(!emulator.capabilities){container.append(el('p','Start a game to view its core options.',{class:'muted'}));return;}
  let options;try{options=emulator.getCoreOptions();}catch{return;}if(typeof options==='string')options=options.split('\n').map(line=>{const divider=line.indexOf(';');if(divider<0)return null;const [key,value]=line.slice(0,divider).trim().split('|'),values=line.slice(divider+1).trim().split('|').filter(Boolean);return {key,value:value||values[0],values,desc:key.replace(/^[^-]+-/,'').replaceAll('_',' ')};}).filter(Boolean);if(!Array.isArray(options)||!options.length){container.append(el('p','Core-specific options are unavailable in this engine.',{class:'muted'}));return;}
  for(const option of options){const name=option.name||option.key,values=option.options||option.values;if(!name||!Array.isArray(values))continue;const select=el('select',null,{'aria-label':option.desc||name});for(const v of values)select.append(el('option',typeof v==='string'?v:v.label||v.value,{value:typeof v==='string'?v:v.value}));select.value=option.value||option.default||values[0];select.disabled=isGuest()||isSynchronized();select.addEventListener('change',run(()=>{requireOwner();emulator.setCoreOption(name,select.value);const saved=library.getPreference(`core:${activeCore}`,{});saved[name]=select.value;library.setPreference(`core:${activeCore}`,saved);status('Core setting saved. Some changes require a restart.');}));container.append(el('label',option.desc||name),select);}
}
async function changeStreamSettings(){
  const changedCapture=settings.height!==Number($('streamHeight').value)||settings.fps!==Number($('streamFps').value);settings.height=Number($('streamHeight').value);settings.fps=Number($('streamFps').value);settings.bitrate=Number($('streamBitrate').value);settings.autoQuality=$('autoQuality').checked;saveSettings();if(!room.isHost||isSynchronized())return;
  const code=room.room.code,gen=loadGeneration,quality={height:settings.height,fps:settings.fps,bitrate:settings.bitrate,adaptive:settings.autoQuality};
  streamUpdate=streamUpdate.catch(()=>{}).then(async()=>{if(!room.isHost||isSynchronized()||room.room.code!==code||gen!==loadGeneration)return;if(changedCapture){const stream=await emulator.captureStream({...quality,audio:true});if(!room.isHost||room.room.code!==code||gen!==loadGeneration){for(const track of stream.getTracks())track.stop();return;}await room.setStream(stream);}if(!room.isHost||isSynchronized()||room.room.code!==code||gen!==loadGeneration)return;await room.setQuality(quality);status('Streaming settings updated.');});return streamUpdate;
}
function updateTVConnectButton(){
 let button=$('connectTVStorage');if(!button){button=el('button','Connect library',{id:'connectTVStorage',type:'button'});$('refresh').after(button);button.addEventListener('click',()=>{openMenu('options');const details=$('r2StorageSettings').querySelector('details');if(details)details.open=true;$('r2StorageSettings').querySelector('#connectStoragePhone')?.click();});}
 button.hidden=Boolean(readConfig());
 const hint=$('connectLibraryHint');if(hint)hint.hidden=button.hidden||!internetAllowed();
}
const favoriteQueue=new FavoriteDownloadQueue(async(game,core,signal)=>{
 const show=message=>{if(selected?.id===game.id)status(message);else status(message,false,'libraryStatus');};
 show('Saving '+game.title+' for offline play…');
 let romSaved=false;
 try{
  await library.cacheGame(game,{signal,onProgress:info=>show((info.phase==='checksum'?'Checking ':'Downloading ')+game.title+' '+Math.round(100*info.loaded/Math.max(1,info.total))+'%')});
  romSaved=true;cachedGames=await library.listCached();
  if(signal.aborted)throw new DOMException('Cancelled','AbortError');
  const native=selectEngine({mode:engineMode(game),game,connection:nativeBridge()})==='native';
  if(!native||internetAllowed()){
   if(!internetAllowed())throw Error('Go online once to finish the emulator files.');
   await downloadConsole(library,core,{onProgress:show,legacy:settings.legacy,canUseInternet:internetAllowed,signal});
  }
  library.setPreference('offlineReady:'+game.id+':'+core,true);
  await navigator.storage?.persist?.().catch(()=>false);
  show(game.title+' saved for offline play.');toast(game.title+' downloaded.');
 }catch(error){
  if(error?.name!=='AbortError'){show((romSaved?'ROM saved; emulator files not complete. ':'Favorite download incomplete. ')+error.message);toast('Download incomplete. Use Download for offline to retry.');}
  throw error;
 }
});
function queueOffline(game,core){
 const task=favoriteQueue.enqueue({...game},core);renderSelected();
 return task.finally(()=>{renderLibrary({preservePosition:true});renderSelected();});
}
function favoriteSourceRecords(){const value=library.getPreference('favoriteSources',{});return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
function rememberFavorite(game,added,core){
 const records=favoriteSourceRecords();
 if(added){const {file,...metadata}=game;records[game.id]={...metadata,core};}else delete records[game.id];
 library.setPreference('favoriteSources',Object.fromEntries(Object.entries(records).slice(-500)));
}
function resumeFavoriteDownloads(){
 if(!internetAllowed())return;
 const records=favoriteSourceRecords(),catalog=allGames(),cached=new Set(cachedGames.map(g=>g.id));
 for(const id of library.favorites()){
  const game=catalog.find(g=>g.id===id)||records[id];if(!game||favoriteQueue.has(id)||library.getPreference('offlineOptOut:'+id,false))continue;
  const core=records[id]?.core||game.core;if(cached.has(id)&&library.getPreference('offlineReady:'+id+':'+core,false))continue;
  queueOffline(game,core).catch(()=>{});
 }
}
async function cacheSelected(){
 const game=currentGame();if(!game)throw Error('Choose a game first.');
 library.setPreference('offlineOptOut:'+game.id,false);
 await queueOffline(game,activeCore||$('coreSelect').value||game.core);
}
async function toggleSelectedFavorite(){
 if(!selected)return;
 const game={...selected},core=$('coreSelect').value||game.core,added=library.toggleFavorite(game.id);
 rememberFavorite(game,added,core);renderSelected();renderLibrary();
 if(added){library.setPreference('offlineOptOut:'+game.id,false);await queueOffline(game,core).catch(()=>{});}
 else status('Favorite removed. Downloaded copy and saved progress are kept.');
}

on('home','click',goHome);on('menuHome','click',goHome);on('backLibrary','click',stopGame);on('settings','click',()=>openMenu('options'));on('playMenu','click',()=>openMenu('game'));on('controllerManager','click',()=>openMenu('controllers'));on('closeMenu','click',closeMenu);on('about','click',()=>openMenu('options'));
for(const button of document.querySelectorAll('[data-tab]'))button.addEventListener('click',()=>showTab(button.dataset.tab));for(const button of document.querySelectorAll('[data-close]'))button.addEventListener('click',closeTopOverlay);
on('clearLibraryFilters','click',()=>{
 consoleFilter='';$('search').value='';$('viewFilter').value='all';libraryPage=0;
 renderSystems();renderLibrary();updateLibrarySearchButton();($('openLibrarySearch').hidden?$('search'):$('openLibrarySearch')).focus();
});
on('openLibrarySearch','click',()=>openOverlay('librarySearchOverlay'));
on('finishLibrarySearch','click',closeTopOverlay);
on('clearLibrarySearch','click',()=>{$('search').value='';libraryPage=0;updateLibrarySearchButton();renderLibrary();closeTopOverlay();});
$('search').addEventListener('keydown',event=>{if(event.key==='Enter'&&visibleOverlay()==='librarySearchOverlay'){event.preventDefault();closeTopOverlay();}});
on('refresh','click',()=>{libraryPage=0;return refreshLibrary();},'libraryStatus');on('search','input',()=>{libraryPage=0;updateLibrarySearchButton();renderLibrary();});on('viewFilter','change',()=>{libraryPage=0;renderLibrary();});on('previousGames','click',()=>{libraryPage--;renderLibrary();});on('nextGames','click',()=>{libraryPage++;renderLibrary();});on('recommendGames','click',openRecommendations,'libraryStatus');on('recommendConsole','change',updateRecommendationCatalog,'recommendStatus');on('recommendForm','submit',requestRecommendations,'recommendStatus');$('recommendConsent').addEventListener('change',()=>{if(!$('recommendConsent').checked&&recommendAbort)clearRecommendationRequest();});$('recommendPrompt').addEventListener('input',()=>{clearRecommendationRequest();});on('loadLocal','click',()=>$('romPicker').click());on('romPicker','change',async()=>{const file=$('romPicker').files[0];$('romPicker').value='';await chooseLocal(file);});on('localSystem','change',()=>{$('localSystemNote').textContent=getSystem($('localSystem').value)?.note||'';});on('confirmLocal','click',confirmLocal);
on('startGame','click',startGame);on('coreSelect','change',()=>{if(selected&&!activeGame)selected.core=$('coreSelect').value;renderSelected();});on('favoriteGame','click',toggleSelectedFavorite);on('cacheGame','click',cacheSelected);on('removeGame','click',async()=>{if(!selected)return;if(favoriteQueue.has(selected.id))return;await library.removeCached(selected.id);library.setPreference('offlineOptOut:'+selected.id,true);library.setPreference('offlineReady:'+selected.id+':'+($('coreSelect').value||selected.core),false);cachedGames=await library.listCached();status('Downloaded ROM removed. Saved progress is kept.');renderLibrary();renderSelected();});
on('loadBios','click',()=>$('biosPicker').click());on('biosPicker','change',async()=>{const file=$('biosPicker').files[0];$('biosPicker').value='';if(!file||!selected)return;if(file.size>64*1024*1024)throw Error('Choose a BIOS file or BIOS archive smaller than 64 MB.');biosBySystem.set(selected.system,file);await library.putSetting(`bios:${selected.system}`,file);renderSelected();status('BIOS saved for this console. It will be used on the next launch.');});
on('inputPort','change',()=>hub.setInputPort(Number($('inputPort').value)));on('touchToggle','click',()=>{settings.touch=$('touchControls').hidden?'on':'off';saveSettings();updateTouch();});on('touchMode','change',()=>{settings.touch=$('touchMode').value;saveSettings();updateTouch();});
on('fullscreen','click',()=>presentation.toggle());on('unmuteRemote','click',async()=>{$('remoteVideo').muted=false;await $('remoteVideo').play();$('unmuteRemote').hidden=true;});
on('cheatSearch','input',renderCheats);on('browseCheats','click',browseCheats);on('databaseSearch','input',renderDatabase);on('addCheat','click',()=>{$('customCheat').hidden=!$('customCheat').hidden;$('cheatName').focus();});on('saveCustomCheat','click',async()=>{await addCheats([{name:$('cheatName').value,code:$('cheatCode').value}]);$('cheatName').value='';$('cheatCode').value='';$('customCheat').hidden=true;renderCheats();status('Code added. Enable it when ready.');});
on('importCheats','click',()=>$('cheatPicker').click());on('cheatPicker','change',async()=>{const file=$('cheatPicker').files[0];$('cheatPicker').value='';if(!file)return;if(file.size>2*1024*1024)throw Error('Choose a cheat file smaller than 2 MB.');const result=parseCheatFile(await file.text(),currentGame());await addCheats(result.cheats);renderCheats();status(`Imported ${result.cheats.length} cheats, all disabled.`);});on('exportCheats','click',()=>download(new Blob([exportCheats(cheats,currentGame())],{type:'application/json'}),`${currentGame().title}-cheats.json`));on('disableCheats','click',async()=>{const previous=cheats;cheats=cheats.map(c=>({...c,enabled:false}));try{if(activeGame)await applyCheatChanges([]);else rememberCheats(selected,$('coreSelect').value||selected.core,cheats,safeStorage);}catch(error){cheats=previous;throw error;}renderCheats();status('Cheats disabled. Restore the backup or restart to undo lasting game changes.');});
on('saveState','click',saveState);on('loadState','click',loadState);on('exportState','click',()=>exportState());on('importState','click',()=>{pendingSaveImport='state';$('savePicker').click();});on('exportRam','click',async()=>{if(activeGame)await persistProgress();await exportState('ram');});on('importRam','click',()=>{pendingSaveImport='ram';$('savePicker').click();});on('savePicker','change',async()=>{const file=$('savePicker').files[0];$('savePicker').value='';if(!file)return;if(isGuest()||isSynchronized())throw Error('End this room before importing saves.');const game=currentGame(),core=activeCore||$('coreSelect').value||game.core,slot=pendingSaveImport==='ram'?'ram':$('saveSlot').value,gen=loadGeneration,bridge=emulator.bridge,restore=slot==='ram'&&activeGame===game;await library.importSave(game,core,slot,file);if(restore){assertGameSession(game,core,gen,bridge);const value=await library.getSave(game,core,slot);assertGameSession(game,core,gen,bridge);await emulator.importRam(value.data);assertGameSession(game,core,gen,bridge);}status('Save imported and verified for this ROM and emulator.');await renderSaves();});
on('roomMode','change',renderRoom);on('switchRoomMode','click',()=>hostRoom(isSynchronized()?'stream':'sync'));on('syncResync','click',()=>netplay?.resynchronize());on('syncSearch','input',renderSyncPicker);on('syncUseGame','click',()=>loadSyncGame(syncRows[Number($('syncGameSelect').value)]));on('syncOpenFile','click',()=>$('syncRomPicker').click());on('syncRomPicker','change',()=>{const file=$('syncRomPicker').files[0];$('syncRomPicker').value='';if(file)return loadSyncGame(file);});on('syncCancelLoad','click',cancelSyncLoading);
on('hostRoom','click',hostRoom);on('createRoom','click',hostRoom);on('joinRoom','click',openJoin);on('openJoin','click',openJoin);on('joinForm','submit',joinRoom,'joinStatus');on('copyInvite','click',copyInvite);on('showQr','click',showQr);on('lockRoom','click',()=>room.lock(!room.room.locked));on('leaveRoom','click',async()=>{const host=room.isHost;stopNetplaySession();await room.leave();emulator.stopCapture();if(!host)await stopGame();else{onRoomState(null);status('Room closed. You can continue playing locally.');}});
on('volume','input',()=>{settings.volume=Number($('volume').value);saveSettings();if(emulator.capabilities)emulator.setVolume(settings.volume);$('remoteVideo').volume=settings.volume;});for(const id of ['streamHeight','streamFps','streamBitrate','autoQuality'])on(id,'change',changeStreamSettings);on('allowRelay','change',async()=>{settings.relay=$('allowRelay').checked;saveSettings();if(room.isHost&&room.setRelay)await room.setRelay(settings.relay);status('Relay preference saved. It applies when creating a room.');});on('rewind','change',()=>{settings.rewind=$('rewind').checked;saveSettings();});on('legacyCore','change',()=>{settings.legacy=$('legacyCore').checked;saveSettings();});
for(const[id,method]of [['fastForward','setFastForward'],['rewindNow','setRewind']]){const button=$(id);button.addEventListener('pointerdown',run(event=>{requireOwner();if(room.room)throw Error('Speed controls are available during local play.');button.setPointerCapture(event.pointerId);emulator.resume();emulator[method](true);}));for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>{try{emulator[method](false);if(!visibleOverlay())emulator.resume();else emulator.pause();}catch{}});}
setInterval(()=>{if(playing&&activeGame)persistProgress().catch(error=>toast(error.message));},30000);
addEventListener('pagehide',()=>{favoriteQueue.abort();presentation.leave();resetTouchControls();recommendAbort?.abort();r2DownloadAbort?.abort();hub.clear();syncAbort?.abort();stopNetplaySession();room.leave().catch(()=>{});persistProgress().catch(()=>{});});
function enforceInternetRestriction(){
  if(internetAllowed())return;
  if(!$('recommendationsOverlay').hidden){clearRecommendationRequest();$('recommendationsOverlay').hidden=true;hub.setMenuOpen(Boolean(visibleOverlay())||!playing);}
  const interrupted=Boolean(loading||cacheAbort||databaseAbort||room.room||pendingRoomAction),stopPlayback=loading||Boolean(room.room&&!room.isHost);
  refreshAbort?.abort();cacheAbort?.abort();favoriteQueue.abort();databaseAbort?.abort();downloadAbort?.abort();r2DownloadAbort?.abort();
  if(room.room||pendingRoomAction){emulator.stopCapture();hub.clear();}
  if(stopPlayback)stopGame().catch(error=>report(error));else room.leave().catch(error=>report(error));
  // Refresh the name-only list to hide unavailable remote entries.
  renderLibrary();
  if(interrupted){const message='Internet rooms and downloads stopped for Nearby or offline play.';status(message);toast(message);}
}
addEventListener('offline',enforceInternetRestriction);
addEventListener('arcademultiplayerchange',enforceInternetRestriction);
addEventListener('message',event=>{
  if(window.parent===window||event.origin!==location.origin||event.source!==window.parent)return;
  const message=event.data;
  if(!message||typeof message!=='object'||message.scope!=='arcade-multiplayer'||message.bridgeVersion!==1||message.frameId!==shellFrameId||!['hello-result','transport-state'].includes(message.type)||typeof message.state?.nearby!=='boolean')return;
  shellNearby=message.state.nearby;enforceInternetRestriction();
});
if(window.parent!==window){try{window.parent.postMessage({scope:'arcade-multiplayer',bridgeVersion:1,frameId:shellFrameId,type:'hello'},location.origin);}catch{}}
mountStorageSettings($('r2StorageSettings'),{canUseInternet:internetAllowed,onChange:privateStorageChanged});
on('cancelR2Download','click',()=>{r2DownloadAbort?.abort();status('Private download cancelled.',false,'libraryStatus');});
addEventListener('storage',event=>{if(event.key==='arcade.content-storage.v1'||event.key===null)privateStorageChanged();});
setupLibrarySearch();renderSystems();renderLibrary();renderOptions();hub.start();refreshLibrary().catch(error=>report(error,'libraryStatus'));
const invitation=parseRetroInvite(location.href);if(invitation){openJoin();$('joinCode').value=location.href;history.replaceState(null,'',location.pathname+location.search);}
