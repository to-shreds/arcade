// Shared private R2 client for Arcade Home, Retro and Comics.
import {getSystem,extensionOf} from './systems.mjs';
import {DEFAULT_PRIVATE_ENDPOINT,tvDevice,makePairing,pairPost} from './storage-pairing.mjs';

const ROM_FOLDER_ALIASES = Object.freeze({
  nintendo64:'n64',nintendoentertainmentsystem:'nes',supernintendo:'snes',
  sega:'segamd',segaroms:'segamd',segagenesis:'segamd',
  atari2600roms:'atari2600',playstation1:'psx',playstationportable:'psp',msdos:'dos'
});
function normalizeFolder(value){
  const name=String(value||'').trim().toLowerCase().replace(/[ _-]+/g,'');
  return Object.hasOwn(ROM_FOLDER_ALIASES,name)?ROM_FOLDER_ALIASES[name]:name;
}
// Keep original R2 keys for downloads and save identity. The Sega legacy root
// maps to Genesis; archive contents are not inspected during catalog discovery.
export function privateRomSystem(key){
  if(typeof key!=='string'||key.length>1024||/[\u0000-\u001f\u007f\\]/.test(key))return null;
  const parts=key.split('/');
  if(parts.some(p=>!p||p.startsWith('.'))||parts.at(-1).length>255)return null;
  let folder;
  if(parts[0]?.toLowerCase()==='roms'&&parts.length>=3)folder=normalizeFolder(parts[1]);
  else if(String(parts[0]||'').trim().toLowerCase().replace(/[ _-]+/g,'')==='segaroms'&&parts.length>=2)folder='segamd';
  else return null;
  const system=getSystem(folder);
  return system&&system.extensions.includes(extensionOf(parts.at(-1)))?system:null;
}
const KEY='arcade.content-storage.v1';
const ROUTE='/__arcade_library/v1/';
const COLLECTIONS=new Set(['roms','comics','books']);
// Preserve the legacy bearer format for simple keys; encode arbitrary UTF-8 keys
// for safe HTTP header transport, including spaces and punctuation.
export function keyAuthorization(key){
  if(/^[A-Za-z0-9_-]+$/.test(key))return 'Bearer '+key;
  const bytes=new TextEncoder().encode(key);let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return 'ArcadeKey '+btoa(binary);
}
export function normalizeConfig(input){
  let url;
  try{url=new URL(String(input?.endpoint||'').trim());}catch{throw Error('Enter your full HTTPS workers.dev URL.');}
  if(url.protocol!=='https:'||!url.hostname.endsWith('.workers.dev')||url.port||url.username||url.password||url.hash||url.search||url.pathname!=='/')throw Error('Use the root HTTPS workers.dev address from Cloudflare.');
  const token=typeof input?.token==='string'?input.token:'';
  if(!token.length)throw Error('Enter your read-only access key.');
  return {endpoint:url.origin,token};
}
export function readConfig(){
  try{const raw=sessionStorage.getItem(KEY)||localStorage.getItem(KEY);return raw?normalizeConfig(JSON.parse(raw)):null;}catch{return null;}
}
function saveConfig(config,remember){
  if(remember){localStorage.setItem(KEY,JSON.stringify(config));sessionStorage.removeItem(KEY);}
  else{sessionStorage.setItem(KEY,JSON.stringify(config));localStorage.removeItem(KEY);}
  window.dispatchEvent(new Event('arcadecontentstoragechange'));
}
function removeConfig(){sessionStorage.removeItem(KEY);localStorage.removeItem(KEY);window.dispatchEvent(new Event('arcadecontentstoragechange'));}
export function storageInternetAllowed(){
  try{const q=new URLSearchParams(location.search),shell=window.ArcadeShell||window.parent?.ArcadeShell,status=window.ArcadeMultiplayer?.getStatus?.();return navigator.onLine!==false&&!window.ArcadeNative?.hasOfflineArchive?.()&&!shell?.getNearbyState?.()?.active&&!status?.effectiveNearby&&status?.effectiveTransport!=='nearby'&&q.get('_arcadeTransport')!=='nearby'&&q.get('transport')!=='nearby';}catch{return false;}
}
export async function requestLibrary(config,action,params,{signal,etag,fetchImpl=fetch,canUseInternet=storageInternetAllowed}={}){
  if(!canUseInternet())throw Error('Private storage is unavailable in Nearby or offline mode.');
  const safe=normalizeConfig(config),url=new URL(ROUTE+action,safe.endpoint);
  for(const [k,v] of Object.entries(params))if(v!=null)url.searchParams.set(k,v);
  const headers={Authorization:keyAuthorization(safe.token)};if(etag)headers['If-Match']='"'+etag+'"';
  const response=await fetchImpl(url.href,{headers,signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error(response.status===401?'Private storage access key was rejected.':response.status===503?'Set ARCADE_READ_TOKEN in the Cloudflare Worker.':response.status===412?'This file changed. Refresh the library and try again.':response.status===404?'Private library or file not found. Check the Worker deployment and address.':'Private storage returned HTTP '+response.status+'.');
  return response;
}
function validObject(o,collection){
  const prefix={comics:'Comics/',books:'Books/'}[collection];
  return o&&typeof o.key==='string'&&o.key.length<=1024&&(collection==='roms'?Boolean(privateRomSystem(o.key)):Boolean(prefix&&o.key.startsWith(prefix)))&&!o.key.split('/').some(p=>!p||p.startsWith('.'))&&!/[\u0000-\u001f\u007f\\]/.test(o.key)&&Number.isSafeInteger(o.size)&&o.size>0&&/^[A-Za-z0-9_-]{1,128}$/.test(o.etag)&&typeof o.version==='string'&&o.version.length>0&&o.version.length<=256;
}
export async function listCollection(config,collection,options={}){
  if(!COLLECTIONS.has(collection))throw Error('Unknown private library.');
  let cursor=null;const seen=new Set(),objects=new Map();
  for(let page=0;page<100;page++){
    const response=await requestLibrary(config,'list',{collection,cursor},options);
    const data=await response.json();
    if(data?.version!==1||!Array.isArray(data.objects)||data.objects.length>250)throw Error('Private library returned an invalid catalog.');
    for(const item of data.objects){if(!validObject(item,collection))throw Error('Private library returned invalid file metadata.');objects.set(item.key,{key:item.key,size:item.size,etag:item.etag,version:item.version,endpoint:normalizeConfig(config).endpoint});}
    cursor=data.cursor;
    if(cursor===null)return [...objects.values()];
    if(typeof cursor!=='string'||!cursor||cursor.length>4096||seen.has(cursor))throw Error('Private library returned an invalid continuation.');
    seen.add(cursor);
  }
  throw Error('Private library listing exceeds 100 pages.');
}
export async function listMirror(config,options={}){
 const res=await requestLibrary(config,'mirror-list',{},options),data=await res.json();
 if(data?.version!==1||!Array.isArray(data.objects)||data.objects.length>500)throw Error('Invalid private GitHub mirror catalog.');
 return data.objects.map(item=>{
  if(!validObject(item,'roms')||item.source!=='github-private'||!/^github-[a-f0-9]{40}$/.test(item.version)||!/^[a-f0-9]{64}$/.test(item.sha256)||item.etag!==item.sha256)throw Error('Invalid private GitHub mirror record.');
  return {...item,endpoint:normalizeConfig(config).endpoint};
 });
}
export async function downloadObject(config,item,options={}){
  const safe=normalizeConfig(config);
  if(item.endpoint!==safe.endpoint||![...COLLECTIONS].some(c=>validObject(item,c)))throw Error('Refresh the private library before downloading.');
  const res=await requestLibrary(safe,item.source==='github-private'?'mirror-file':'file',{key:item.key,version:item.version},{...options,etag:item.etag});
  if(res.headers.get('etag')!=='"'+item.etag+'"')throw Error('The private file changed. Refresh the library.');
  // Cloudflare may stream without a Content-Length header; the final byte count is always checked.
  const lengthHeader=res.headers.get('content-length');
  if(lengthHeader!==null&&!res.headers.get('content-encoding')&&Number(lengthHeader)!==item.size)throw Error('The private file size changed. Refresh the library.');
  let received=0;
  const stream=res.body&&typeof TransformStream==='function'?res.body.pipeThrough(new TransformStream({transform(chunk,controller){
    received+=chunk.byteLength;if(received>item.size)throw Error('The private download exceeded its expected size.');
    options.onProgress?.(received,item.size);controller.enqueue(chunk);
  }}),{signal:options.signal}):null;
  const blob=stream?await new Response(stream).blob():await res.blob();
  if(blob.size!==item.size)throw Error('Incomplete private download. Please retry.');
  return blob;
}
export function mountStorageSettings(container,{onChange=()=>{},canUseInternet=storageInternetAllowed}={}){
  if(!container||container.dataset.r2Mounted)return;
  container.dataset.r2Mounted='1';
  const details=document.createElement('details');details.style.margin='0.5rem 0';
  const summary=document.createElement('summary');summary.textContent='Private Arcade storage';details.append(summary);
  const form=document.createElement('form');form.noValidate=true;form.style.cssText='display:grid;gap:8px;padding:8px 0;';
  const input=(label,type,placeholder)=>{const wrapper=document.createElement('label');wrapper.style.cssText='display:grid;gap:4px;';wrapper.textContent=label;const node=document.createElement('input');node.type=type;node.placeholder=placeholder;node.autocomplete='off';node.spellcheck=false;node.style.cssText='width:100%;min-width:0;';wrapper.append(node);form.append(wrapper);return node;};
  const endpoint=input('Worker URL','url',DEFAULT_PRIVATE_ENDPOINT);
  const token=input('Read-only access key','password','ARCADE_READ_TOKEN');token.autocomplete='new-password';
  const rememberLabel=document.createElement('label'),remember=document.createElement('input');remember.type='checkbox';remember.checked=false;rememberLabel.append(remember,' Remember on this device');form.append(rememberLabel);
  const note=document.createElement('small');note.textContent='Use the separate read-only key, never your WebDAV password. Remembering stores the key in browser storage accessible to other scripts on this site. Do not enable on a shared or untrusted device.';form.append(note);
  const actions=document.createElement('div');actions.style.cssText='display:flex;gap:6px;flex-wrap:wrap;';
  const save=document.createElement('button');save.type='submit';save.textContent='Test and connect';
  const disconnect=document.createElement('button');disconnect.type='button';disconnect.textContent='Disconnect';
  actions.append(save,disconnect);form.append(actions);
  const status=document.createElement('p');status.setAttribute('role','status');status.style.margin='0';form.append(status);
  details.append(form);container.append(details);
  let pairing=null,pairAbort=null;
  if(tvDevice()){
   const pairBox=document.createElement('section');pairBox.style.cssText='display:grid;gap:8px;padding:8px 0;';
   const start=document.createElement('button');start.type='button';start.id='connectStoragePhone';start.textContent='Connect using phone';
   const qr=document.createElement('canvas');qr.hidden=true;qr.style.cssText='max-width:230px;width:100%;height:auto;background:white;justify-self:center';
   const hint=document.createElement('small');hint.textContent='Scan a pairing QR with your phone instead of typing the key on the TV.';
   const finish=document.createElement('button');finish.type='button';finish.textContent='Finish connection';finish.hidden=true;
   pairBox.append(start,qr,hint,finish);details.insertBefore(pairBox,form);
   start.addEventListener('click',async()=>{
    if(!canUseInternet())return;pairAbort?.abort();pairing=null;finish.hidden=true;qr.hidden=true;start.disabled=true;
    try{pairing=await makePairing();const {renderQrToCanvas}=await import('../multiplayer/qr.mjs');await renderQrToCanvas(pairing.link,qr,{size:230,errorCorrection:'M'});qr.hidden=false;finish.hidden=false;hint.textContent='Scan with phone camera, approve, then select Finish connection. Code: '+pairing.challenge.slice(0,8).toUpperCase();}
    catch(error){hint.textContent=error.message||'Phone pairing unavailable. Use the manual key below.';}
    finally{start.disabled=false;}
   });
   finish.addEventListener('click',async()=>{
    if(!pairing||!canUseInternet())return;if(Date.now()>=pairing.expiresAt){hint.textContent='Pairing expired. Select Connect using phone again.';finish.hidden=true;qr.hidden=true;pairing=null;return;}
    pairAbort?.abort();const controller=pairAbort=new AbortController();finish.disabled=true;
    try{const result=await pairPost('pair-claim',{secret:pairing.secret},{signal:controller.signal});if(controller.signal.aborted||!canUseInternet())return;
     const config=normalizeConfig({endpoint:DEFAULT_PRIVATE_ENDPOINT,token:result.token});saveConfig(config,true);pairing=null;qr.hidden=true;finish.hidden=true;sync();hint.textContent='Connected. This TV will reconnect automatically.';onChange();
    }catch(error){if(!controller.signal.aborted)hint.textContent=error.message;}
    finally{if(pairAbort===controller){pairAbort=null;finish.disabled=false;}}
   });
  }
  function sync(){
    const current=readConfig();endpoint.value=current?.endpoint||DEFAULT_PRIVATE_ENDPOINT;token.value='';try{remember.checked=tvDevice()||Boolean(localStorage.getItem(KEY));}catch{}
    status.textContent=current?'Connected on this device. Leave key blank to keep the existing key.':'Not connected.';
  }
  sync();details.addEventListener('toggle',()=>{if(details.open)sync();});
  let testing=null;
  form.addEventListener('submit',async event=>{
    event.preventDefault();testing?.abort();const controller=testing=new AbortController();save.disabled=true;
    try{const current=readConfig();const newToken=token.value||((current&&endpoint.value.trim().replace(/\/$/,'')===current.endpoint)?current.token:'');const config=normalizeConfig({endpoint:endpoint.value,token:newToken});
      status.textContent='Testing connection…';await requestLibrary(config,'list',{collection:'roms'},{signal:controller.signal,canUseInternet});
      if(controller.signal.aborted)return;saveConfig(config,remember.checked);sync();status.textContent='Connected. Refresh ROMs or comics to see your files.';onChange();
    }catch(error){if(!controller.signal.aborted)status.textContent=error.message||'Connection failed.';}
    finally{if(testing===controller){testing=null;save.disabled=false;}}
  });
  disconnect.addEventListener('click',()=>{testing?.abort();pairAbort?.abort();pairing=null;testing=null;save.disabled=false;try{removeConfig();sync();onChange();}catch(error){status.textContent=error.message;}});
  const restrict=()=>{if(!canUseInternet()){testing?.abort();pairAbort?.abort();}};
  window.addEventListener('offline',restrict);window.addEventListener('arcademultiplayerchange',restrict);
}
