// Shared private R2 client for Arcade Home, Retro and Comics.
import {getSystem,extensionOf} from './systems.mjs';
import {DEFAULT_PRIVATE_ENDPOINT,FAMILY_PORTAL,DEVICE_TOKEN,tvDevice,makePairing,claimPairing,rememberPairing,restorePairing,forgetPairing} from './storage-pairing.mjs';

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
export async function requestLibrary(config,action,params,{signal,etag,retryDownload=false,fetchImpl=fetch,canUseInternet=storageInternetAllowed}={}){
  if(!canUseInternet())throw Error('Private storage is unavailable in Nearby or offline mode.');
  const safe=normalizeConfig(config),url=new URL(ROUTE+action,safe.endpoint);
  for(const [k,v] of Object.entries(params))if(v!=null)url.searchParams.set(k,v);
  const headers={Authorization:keyAuthorization(safe.token)};if(etag)headers['If-Match']='"'+etag+'"';
  let response;
  if(retryDownload && safe.endpoint===DEFAULT_PRIVATE_ENDPOINT && DEVICE_TOKEN.test(safe.token) && ['file','mirror-file'].includes(action) && privateRomSystem(params.key)){
    response=await fetchImpl('https://arcade.toshreds.com/api/arcade/library-download',{
      method:'POST',headers:{Authorization:headers.Authorization,'Content-Type':'application/json'},
      body:JSON.stringify({action,key:params.key,version:params.version,etag}),
      signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
  }else{
    response=await fetchImpl(url.href,{headers,signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
  }
  if(!response.ok){
    if(response.status===401&&DEVICE_TOKEN.test(safe.token)){
      const current=readConfig();if(current?.endpoint===safe.endpoint&&current?.token===safe.token){try{removeConfig();}catch{}}
    }
    throw Error(response.status===401?'Library access needs authorization. Select Connect library using your family login.':response.status===503?'Private library is temporarily unavailable.':response.status===412?'This file changed. Refresh the library and try again.':response.status===404?'Private library or file not found.':'Private storage returned HTTP '+response.status+'.');
  }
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
  try{return await readPrivateObject(safe,item,{...options,retryDownload:false});}
  catch(error){
    if(options.signal?.aborted || !(error instanceof TypeError) ||
       globalThis.location?.origin!=='https://arcade.toshreds.com' ||
       safe.endpoint!==DEFAULT_PRIVATE_ENDPOINT || !DEVICE_TOKEN.test(safe.token) ||
       !privateRomSystem(item.key))throw error;
    return readPrivateObject(safe,item,{...options,retryDownload:true});
  }
}
async function readPrivateObject(safe,item,options){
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
// Native WebViews deliberately block external document navigation. Sign in
// directly to the existing family portal over HTTPS, without ambient cookies,
// a portal session, or transmitting the device's private claim proof.
export async function approveFamilyDevice(pairing,password,{signal,fetchImpl=fetch}={}){
 if(!pairing||!(/^[a-f0-9]{64}$/).test(pairing.challenge||'')||Date.now()>=pairing.expiresAt)throw Error('Approval expired. Select Connect again.');
 if(typeof password!=='string'||!password||password.length>1024)throw Error('Enter your usual /all password.');
 const response=await fetchImpl(FAMILY_PORTAL+'/api/arcade-device-approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({challenge:pairing.challenge,name:pairing.name,password}),signal,mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
 if(response.status===401)throw Error('Incorrect password. Try again.');
 if(!response.ok)throw Error('Could not approve this device. Try again or copy the approval link.');
 const result=await response.json();if(result?.approved!==true)throw Error('Could not verify approval. Try again.');
}
function nativeStorageViewer(){
 try{return Boolean(window.ArcadeNative||window.top?.ArcadeNative)||/ArcadePlatform\//.test(navigator.userAgent);}catch{return /ArcadePlatform\//.test(navigator.userAgent);}
}
export function mountStorageSettings(container,{onChange=()=>{},canUseInternet=storageInternetAllowed}={}){
 if(!container||container.dataset.r2Mounted)return;
 container.dataset.r2Mounted='1';
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e;};
 const details=node('details');details.style.margin='0.5rem 0';
 const summary=node('summary','Family game library');details.append(summary);
 const box=node('section');box.style.cssText='display:grid;gap:9px;padding:8px 0;';details.append(box);container.append(details);
 const native=nativeStorageViewer(),inline=location.origin==='https://to-shreds.github.io'&&!tvDevice();
 const status=node('p');status.setAttribute('role','status');status.style.margin='0';
 const start=node('button','Connect with family login');start.type='button';start.id='connectStoragePhone';
 const disconnect=node('button','Disconnect this device');disconnect.type='button';
 const login=node('form');login.hidden=true;login.autocomplete='off';login.style.margin='0';
 const passwordLabel=node('label','Family login password');
 const passwordInput=node('input');passwordInput.type='password';passwordInput.autocomplete='off';passwordInput.required=true;passwordInput.maxLength=1024;passwordInput.setAttribute('aria-label','Family login password');passwordInput.style.cssText='display:block;width:100%;box-sizing:border-box;margin:6px 0 9px;';passwordLabel.append(passwordInput);
 const signIn=node('button','Sign in and connect');signIn.type='submit';signIn.style.width='100%';
 const loginMessage=node('p');loginMessage.setAttribute('aria-live','polite');loginMessage.style.margin='6px 0 0';login.append(passwordLabel,signIn,loginMessage);
 const qr=node('canvas');qr.hidden=true;qr.style.cssText='max-width:240px;width:100%;height:auto;background:white;justify-self:center';
 const approve=node('a','Open approval page');approve.target='_blank';approve.rel='noopener noreferrer';approve.hidden=true;
 const copy=node('button','Copy approval link');copy.type='button';copy.hidden=true;
 const approvalUrl=node('input');approvalUrl.type='url';approvalUrl.readOnly=true;approvalUrl.hidden=true;approvalUrl.setAttribute('aria-label','Approval link');
 const code=node('small');code.hidden=true;
 const check=node('button','Check connection now');check.type='button';check.hidden=true;
 const cancel=node('button','Cancel connection');cancel.type='button';cancel.hidden=true;
 const manage=node('a','Manage authorized devices');manage.href=FAMILY_PORTAL+'/devices';manage.target='_blank';manage.rel='noopener noreferrer';manage.hidden=native||tvDevice();
 const hint=node('small','Use the same password as your /all portal. No Cloudflare or storage key is needed.');
 box.append(status,start,login,qr,code,approve,copy,approvalUrl,check,cancel,disconnect,hint,manage);
 let current=null,pairing=null,timer=null,controller=null,approvalController=null,starting=false,restoring=false,suspended=false,generation=0;
 function sync(){
  current=readConfig();const authorized=Boolean(current);
  if(!pairing&&!starting&&!restoring){status.textContent=authorized?'Library connected. It will reconnect automatically.':'Connect once to see your private games and books.';}
  start.textContent=authorized?'Authorize with family login':'Connect with family login';
  disconnect.hidden=!authorized;
  if(authorized&&!DEVICE_TOKEN.test(current.token))hint.textContent='Your old connection still works. Authorize with family login to give this device its own revocable access.';
  else hint.textContent='Use your usual /all login. No separate storage key.';
 }
 function clearPair(){
  forgetPairing(pairing);generation++;clearTimeout(timer);timer=null;controller?.abort();controller=null;approvalController?.abort();approvalController=null;pairing=null;starting=false;restoring=false;qr.hidden=true;approve.hidden=true;approve.removeAttribute('href');copy.hidden=true;approvalUrl.hidden=true;approvalUrl.value='';code.hidden=true;check.hidden=true;cancel.hidden=true;start.disabled=false;login.hidden=true;passwordInput.value='';signIn.disabled=false;loginMessage.textContent='';
 }
 function schedule(delay=3500){clearTimeout(timer);if(pairing&&!suspended&&!approvalController)timer=setTimeout(()=>claim(),delay);}
 async function showPair(device,g){
  approve.href=device.link;approve.hidden=native||tvDevice();copy.hidden=false;approvalUrl.value=device.link;code.textContent='Match this code: '+device.challenge.slice(0,8).toUpperCase();code.hidden=inline&&native;check.hidden=false;cancel.hidden=false;login.hidden=!inline;
  status.textContent=tvDevice()?'Scan with your phone, sign in to /all if needed, and approve. The TV connects automatically.':inline?'Enter your usual /all password to connect this device.':native?'Copy the approval link, open it in your browser, then return here.':'Open the approval page and use your /all login, then return here to finish connecting.';
  if(!(inline&&native))try{const {renderQrToCanvas}=await import('../multiplayer/qr.mjs');await renderQrToCanvas(device.link,qr,{size:240,errorCorrection:'M'});if(g===generation)qr.hidden=false;}catch{}
  if(g===generation)schedule(100);
 }
 async function resumePair(){
  const g=generation;restoring=true;start.disabled=true;
  try{const saved=await restorePairing();if(g!==generation||suspended)return;if(saved){pairing=saved;await showPair(saved,g);}}
  finally{if(g===generation){restoring=false;start.disabled=false;sync();}}
 }
 async function claim(){
  if(!pairing||controller||approvalController||suspended)return;
  if(Date.now()>=pairing.expiresAt){clearPair();sync();status.textContent='Approval expired. Select Connect again.';return;}
  if(!canUseInternet()||document.hidden){schedule(5000);return;}
  const active=pairing,g=generation,c=controller=new AbortController();check.disabled=true;
  try{
   const token=await claimPairing(active,{signal:c.signal});
   if(g!==generation||c.signal.aborted||!canUseInternet())return;
   saveConfig(normalizeConfig({endpoint:DEFAULT_PRIVATE_ENDPOINT,token}),true);
   clearPair();sync();status.textContent='Connected. Your library will load automatically.';onChange();
  }catch(error){
   if(g!==generation||c.signal.aborted)return;
   if(error.status===401||error.status===403||error.status===410||error.status===409){clearPair();sync();status.textContent='Approval expired or was revoked. Connect again.';return;}
   status.textContent=error.status===404?(inline?'Enter your usual /all password to connect this device.':native&&!tvDevice()?'Waiting for approval. Copy the approval link to your browser.':'Waiting for approval. Scan the code or open the approval page.'):error.message;
   schedule(error.status===404?3500:8000);
  }finally{if(controller===c)controller=null;check.disabled=false;}
 }
 start.addEventListener('click',async()=>{
  if(!canUseInternet()){status.textContent='Go online to connect your library.';return;}
  clearPair();const g=generation;starting=true;start.disabled=true;
  try{
   const device=await makePairing(tvDevice()?'Arcade TV':'Arcade browser / Android');
   if(g!==generation||suspended)return;pairing=device;rememberPairing(device);await showPair(device,g);
  }catch(error){if(g===generation){clearPair();sync();status.textContent=error.message||'Unable to create device connection.';}}
  finally{if(g===generation){starting=false;start.disabled=false;}}
 });
 login.addEventListener('submit',async event=>{
  event.preventDefault();if(!inline||!pairing||approvalController||suspended)return;
  if(!canUseInternet()){passwordInput.value='';loginMessage.textContent='Go online to connect your library.';return;}
  if(Date.now()>=pairing.expiresAt){clearPair();sync();status.textContent='Approval expired. Select Connect again.';return;}
  const active=pairing,g=generation,c=approvalController=new AbortController();
  clearTimeout(timer);controller?.abort();controller=null;signIn.disabled=true;check.disabled=true;loginMessage.textContent='Connecting…';
  const value=passwordInput.value;passwordInput.value='';
  const timeout=setTimeout(()=>c.abort(),15000);
  let approved=false;
  try{await approveFamilyDevice(active,value,{signal:c.signal});approved=true;}
  catch(error){if(g===generation&&approvalController===c)loginMessage.textContent=c.signal.aborted?'Connection timed out. Try again.':error instanceof TypeError?'Could not reach the family login service. Try again or copy the approval link.':error.message;}
  finally{clearTimeout(timeout);if(approvalController===c){approvalController=null;signIn.disabled=false;check.disabled=false;}}
  if(g!==generation||pairing!==active||suspended)return;
  if(approved){loginMessage.textContent='Approved. Connecting…';await claim();}else schedule(3500);
 });
 check.addEventListener('click',()=>{clearTimeout(timer);claim();});
 copy.addEventListener('click',async()=>{
  if(!pairing)return;const active=pairing;
  try{
   if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
   await navigator.clipboard.writeText(active.link);
   if(pairing===active)status.textContent='Approval link copied. Open it in your phone browser, approve, then return here.';
  }catch{
   if(pairing!==active)return;approvalUrl.hidden=false;approvalUrl.focus();approvalUrl.select();approvalUrl.setSelectionRange(0,approvalUrl.value.length);
   status.textContent='Copy the selected link and open it in your phone browser, then return here after approval.';
  }
 });
 cancel.addEventListener('click',()=>{clearPair();sync();});
 disconnect.addEventListener('click',()=>{clearPair();try{removeConfig();sync();onChange();}catch{status.textContent='Could not disconnect this device.';}});
 details.addEventListener('toggle',()=>{if(details.open)sync();});
 window.addEventListener('arcadecontentstoragechange',sync);
 window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)sync();});
 window.addEventListener('focus',()=>{if(pairing)schedule(100);});
 document.addEventListener('visibilitychange',()=>{if(pairing&&!document.hidden)schedule(100);});
 window.addEventListener('pagehide',()=>{suspended=true;generation++;clearTimeout(timer);timer=null;controller?.abort();controller=null;approvalController?.abort();approvalController=null;passwordInput.value='';signIn.disabled=false;loginMessage.textContent='';starting=false;restoring=false;});
 window.addEventListener('pageshow',()=>{suspended=false;if(pairing)schedule(100);else resumePair();});
 sync();resumePair();
}
