import {getSystem, systemForFile, extensionOf, validateCore} from './systems.mjs';

export const DEFAULT_LIBRARY_URL = 'https://raw.githubusercontent.com/to-shreds/Misc/main/ROMs/library.json';
export const LIBRARY_SCHEMA = 1;
export const MAX_MANIFEST_BYTES = 4 * 1024 * 1024;
export const MAX_GAMES = 10000;
const DB_NAME = 'arcade-retro-v1';
const HASH = /^[0-9a-f]{64}$/;
const MAX_SAVE_BYTES = 128 * 1024 * 1024;
const PREFERENCE_KEY = 'arcade.retro.preferences.v1';
const LEGAL_PROTOCOL = new Set(['https:']);
const textEncoder = new TextEncoder();

function fail(message) { throw new Error(message); }
function shortText(value, fallback = '', max = 240) {
  if (value == null) return fallback;
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) fail('Library text contains an invalid value.');
  return value.trim() || fallback;
}
function positiveSize(value, allowUnknown = false) {
  if (allowUnknown && value == null) return 0;
  if (!Number.isSafeInteger(value) || value < 1) fail('Each game needs its exact positive file size.');
  return value;
}
export function safeAssetUrl(value, base = DEFAULT_LIBRARY_URL, {allowLocal = false} = {}) {
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u0020\u007f\\]/.test(value)) fail('Invalid game asset URL.');
  let url;
  try { url = new URL(value, base); } catch { fail('Invalid game asset URL.'); }
  const loopback = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if ((!LEGAL_PROTOCOL.has(url.protocol) && !(allowLocal && loopback && url.protocol === 'http:')) || url.username || url.password || url.hash) fail('Game assets must use an HTTPS URL without embedded credentials or fragments.');
  const privateAddress = loopback || /^(?:0\.|10\.|127\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(url.hostname) || /^\[(?:fc|fd|fe8|fe9|fea|feb)/i.test(url.hostname);
  if (privateAddress && !(allowLocal && loopback)) fail('Private-network addresses are not accepted in a shared game library.');
  return url.href;
}
export function displayTitle(name) {
  return String(name || '').replace(/\.[^.]+$/, '').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim() || 'Untitled game';
}
export function gameId(system, sha256) {
  const selected = getSystem(system);
  if (!selected || !HASH.test(String(sha256))) fail('Invalid console or ROM checksum.');
  return `${selected.id}:${sha256}`;
}
export function normalizeGame(value, {base = DEFAULT_LIBRARY_URL, allowLocal = false} = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Invalid game record.');
  const system = getSystem(value.system);
  if (!system) fail('Unrecognized console in the game library.');
  const sha256 = String(value.sha256 || '').toLowerCase();
  const id = gameId(system.id,sha256);
  if (value.id != null && value.id !== id) fail('The game ID does not match its ROM checksum.');
  const core = value.core || system.core;
  if (!validateCore(system.id,core)) fail('A game requests an incompatible emulator core.');
  const fileName = shortText(value.fileName || value.name, '', 255);
  if (!fileName || /[\/\\]/.test(fileName) || !system.extensions.includes(extensionOf(fileName))) fail('A game file is not supported by its selected console.');
  const players = value.players ?? system.maxPlayers;
  if (!Number.isInteger(players) || players < 1 || players > system.maxPlayers) fail('Invalid number of players for this console.');
  const result = {
    id,system:system.id,core,title:shortText(value.title,displayTitle(fileName)),fileName,
    sha256,size:positiveSize(value.size),players,
    region:shortText(value.region,'',40),revision:shortText(value.revision,'',80),
    url:safeAssetUrl(value.url,base,{allowLocal}),
    path:shortText(value.path,'',1024),source:value.source==='external'?'external':'github'
  };
  for (const key of ['coverUrl','cheatsUrl','biosUrl']) if (value[key]) result[key] = safeAssetUrl(value[key],base,{allowLocal});
  if (value.biosSha256 != null) {
    if (!HASH.test(String(value.biosSha256))) fail('Invalid BIOS checksum.');
    result.biosSha256=value.biosSha256;
  }
  if (value.description != null) result.description=shortText(value.description,'',1200);
  return result;
}
export function validateManifest(input, options = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.version !== LIBRARY_SCHEMA || !Array.isArray(input.games)) fail('The game library has an unsupported format.');
  if (input.games.length > MAX_GAMES) fail('The game library has too many entries.');
  const games = input.games.map(game => normalizeGame(game,options));
  const seen = new Set();
  for (const game of games) {
    if (seen.has(game.id)) fail('The game library contains duplicate ROM identities.');
    seen.add(game.id);
  }
  games.sort((a,b) => a.title.localeCompare(b.title,undefined,{numeric:true,sensitivity:'base'}) || a.id.localeCompare(b.id));
  return {version:LIBRARY_SCHEMA,generatedAt:shortText(input.generatedAt,'',40),games,warnings:(Array.isArray(input.warnings)?input.warnings:[]).slice(0,100).map(value=>shortText(value,'',1000))};
}
export function filterGames(games,{query='',system='',view='all',favorites=[],recent=[]} = {}) {
  const needle=String(query).trim().toLocaleLowerCase(), liked=new Set(favorites), history=new Map(recent.map((id,index)=>[typeof id==='string'?id:id.id,index]));
  return games.filter(game=>(!system || game.system===system) && (!needle || `${game.title} ${getSystem(game.system)?.label || ''} ${game.region || ''} ${game.revision || ''}`.toLocaleLowerCase().includes(needle)) && (view!=='favorites' || liked.has(game.id)) && (view!=='recent' || history.has(game.id)))
    .sort((a,b)=>view==='recent' ? history.get(a.id)-history.get(b.id) : a.title.localeCompare(b.title,undefined,{numeric:true,sensitivity:'base'}));
}

// Streaming SHA-256 avoids a second ROM-sized ArrayBuffer when identifying large
// local disc images. The emulator may still require enough memory for its ROM.
const SHA_K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rotr=(value,bits)=>(value>>>bits)|(value<<(32-bits));
export class Sha256 {
  constructor(){this.h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);this.buffer=new Uint8Array(64);this.w=new Uint32Array(64);this.used=0;this.length=0;this.done=false;}
  block(bytes,offset=0){
    const w=this.w;
    for(let i=0;i<16;i++){const p=offset+i*4;w[i]=(bytes[p]<<24)|(bytes[p+1]<<16)|(bytes[p+2]<<8)|bytes[p+3];}
    for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=(w[i-16]+(rotr(a,7)^rotr(a,18)^(a>>>3))+w[i-7]+(rotr(b,17)^rotr(b,19)^(b>>>10)))>>>0;}
    let [a,b,c,d,e,f,g,h]=this.h;
    for(let i=0;i<64;i++){const t1=(h+(rotr(e,6)^rotr(e,11)^rotr(e,25))+((e&f)^(~e&g))+SHA_K[i]+w[i])>>>0;const t2=((rotr(a,2)^rotr(a,13)^rotr(a,22))+((a&b)^(a&c)^(b&c)))>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
    [a,b,c,d,e,f,g,h].forEach((v,i)=>this.h[i]=(this.h[i]+v)>>>0);
  }
  update(input){
    if(this.done)fail('Cannot update a completed checksum.');
    const bytes=input instanceof Uint8Array?input:new Uint8Array(input);this.length+=bytes.byteLength;let at=0;
    if(this.used){const take=Math.min(64-this.used,bytes.length);this.buffer.set(bytes.subarray(0,take),this.used);this.used+=take;at=take;if(this.used===64){this.block(this.buffer);this.used=0;}}
    for(;at+64<=bytes.length;at+=64)this.block(bytes,at);
    if(at<bytes.length){this.buffer.set(bytes.subarray(at));this.used=bytes.length-at;}
    return this;
  }
  digest(){
    if(this.done)return this.result;
    const tail=new Uint8Array(this.used<56?64:128);tail.set(this.buffer.subarray(0,this.used));tail[this.used]=0x80;
    const view=new DataView(tail.buffer),bits=BigInt(this.length)*8n;view.setUint32(tail.length-8,Number(bits>>32n));view.setUint32(tail.length-4,Number(bits&0xffffffffn));
    for(let i=0;i<tail.length;i+=64)this.block(tail,i);
    this.done=true;this.result=Array.from(this.h,v=>v.toString(16).padStart(8,'0')).join('');return this.result;
  }
}
export async function hashBlob(blob,{onProgress,signal}={}) {
  if (!(blob instanceof Blob)) fail('A game file is required.');
  const hash=new Sha256();
  for(let offset=0;offset<blob.size;offset+=1024*1024){
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    hash.update(new Uint8Array(await blob.slice(offset,offset+1024*1024).arrayBuffer()));
    onProgress?.({phase:'checksum',loaded:Math.min(offset+1024*1024,blob.size),total:blob.size});
    if(offset%(8*1024*1024)===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  return hash.digest();
}
async function rejectPointer(blob) {
  if(blob.size < 1024 && (await blob.slice(0,200).text()).startsWith('version https://git-lfs.github.com/spec/')) fail('This file is a Git LFS pointer. Download the actual ROM or use an external HTTPS game URL.');
}
export async function localGame(file,systemId,options={}) {
  if (!(file instanceof Blob) || !file.size) fail('Choose a nonempty game file.');
  const system=getSystem(systemId)||systemForFile(file.name);
  if(!system)fail('Choose the console for this file. ZIP and disc images can belong to several consoles.');
  const fileName=shortText(file.name,'',255);
  if(!system.extensions.includes(extensionOf(fileName)))fail(/\.(?:cue|bin|m3u)$/i.test(fileName)?'For a disc with multiple files, package its CUE sheet and all tracks in one ZIP, or choose a supported single-file image.':'This file type is not supported by the selected console.');
  await rejectPointer(file);
  const sha256=await hashBlob(file,options);
  return {id:gameId(system.id,sha256),system:system.id,core:system.core,title:displayTitle(fileName),fileName,sha256,size:file.size,players:system.maxPlayers,region:'',revision:'',source:'local',file};
}

function requestValue(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error || new Error('Storage could not be read.'));});}
export class RetroLibrary {
  constructor({manifestUrl=DEFAULT_LIBRARY_URL,fetchImpl=globalThis.fetch?.bind(globalThis),offlineCheck=()=>false,indexedDB=globalThis.indexedDB,localStorage=availableLocalStorage(),fallback=null}={}) {
    this.manifestUrl=safeAssetUrl(manifestUrl,DEFAULT_LIBRARY_URL,{allowLocal:true});this.allowLocal=['localhost','127.0.0.1','[::1]'].includes(new URL(this.manifestUrl).hostname);this.fetchImpl=fetchImpl;this.offlineCheck=offlineCheck;this.fallback=fallback;this.indexedDB=indexedDB;this.localStorage=localStorage;this.games=[];this.memoryPrefs={favorites:[],recent:[],values:{}};this.dbPromise=null;
  }
  async db(){
    if(!this.indexedDB)fail('Browser storage is unavailable. Export progress before leaving this page.');
    if(!this.dbPromise)this.dbPromise=new Promise((resolve,reject)=>{
      const request=this.indexedDB.open(DB_NAME,1);
      request.onupgradeneeded=()=>{const db=request.result;for(const name of ['catalog','roms','saves','settings'])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:'id'});};
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();this.dbPromise=null;};resolve(db);};
      request.onerror=()=>{this.dbPromise=null;reject(new Error('Browser storage could not be opened. Export progress before leaving this page.',{cause:request.error}));};
      request.onblocked=()=>{this.dbPromise=null;reject(new Error('Close other Emulator City! tabs, then retry the storage operation.'));};
    });
    return this.dbPromise;
  }
  async read(store,id){const db=await this.db();return requestValue(db.transaction(store,'readonly').objectStore(store).get(id));}
  async all(store){const db=await this.db();return requestValue(db.transaction(store,'readonly').objectStore(store).getAll());}
  async write(store,value){const db=await this.db();return new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(value);tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(storageError(tx.error));});}
  async remove(store,id){const db=await this.db();return new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).delete(id);tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(storageError(tx.error));});}
  async refresh({signal,cacheOnly=false}={}) {
    let previous;try{previous=await this.read('catalog',this.manifestUrl);}catch{}
    if(this.offlineCheck())return this.cachedResult(previous,'Offline mode is using the last saved game list.');
    if(cacheOnly)return this.cachedResult(previous,'');
    try{
      const response=await this.fetchImpl(this.manifestUrl,{cache:'no-cache',credentials:'omit',signal});
      if(!response.ok)fail(response.status===404?'The ROM folder has no published library yet. Add games to Misc/ROMs, or load a local file.':`The game library could not be downloaded (${response.status}).`);
      const manifest=validateManifest(await readBoundedJson(response,MAX_MANIFEST_BYTES),{base:this.manifestUrl,allowLocal:this.allowLocal});
      this.games=manifest.games;let warning=manifest.warnings.join(' ');
      try{await this.write('catalog',{id:this.manifestUrl,manifest,updatedAt:Date.now()});}catch(error){warning=[warning,error.message].filter(Boolean).join(' ');}
      return {games:this.games,source:'network',warning,generatedAt:manifest.generatedAt};
    }catch(error){if(error?.name==='AbortError')throw error;return this.cachedResult(previous,error.message || 'The game library is unavailable.');}
  }
  cachedResult(previous,warning){
    try{this.games=previous?validateManifest(previous.manifest,{base:this.manifestUrl,allowLocal:this.allowLocal}).games:this.games;}catch{this.games=[];}
    return {games:this.games,source:this.games.length?'cache':'empty',warning};
  }
  async localGame(file,systemId,options={}){return localGame(file,systemId,options);}
  async getBlob(game,{onProgress,signal,cache=false}={}) {
    assertIdentity(game);
    let record;try{record=await this.read('roms',game.id);}catch{}
    let blob=game.file instanceof Blob?game.file:record?.blob;
    if(blob){
      if(blob.size!==game.size || await hashBlob(blob,{signal,onProgress})!==game.sha256){
        if(record)await this.remove('roms',game.id);
        if(game.file)fail('The local file changed or no longer matches this game.');
        blob=null;
      }
    }
    if(!blob){
      if(this.offlineCheck())fail('This game is not downloaded on this device. Go online once to download it.');
      try{
      if(!game.url)fail('Choose the local game file again, or download a copy before leaving this page.');
      const response=await this.fetchImpl(safeAssetUrl(game.url,this.manifestUrl,{allowLocal:this.allowLocal}),{credentials:'omit',signal});
      if(!response.ok)fail(`Game download failed (${response.status}).`);
      const expected=game.size;const declared=Number(response.headers?.get('content-length'));
      if(declared>0 && !response.headers?.get('content-encoding') && declared!==expected)fail('The downloaded game size differs from the library. Refresh the game list and retry.');
      const chunks=[],hasher=new Sha256();let loaded=0;
      if(response.body?.getReader){const reader=response.body.getReader();try{while(true){const {done,value}=await reader.read();if(done)break;loaded+=value.byteLength;if(loaded>expected)fail('The downloaded game is larger than its published checksum record.');hasher.update(value);chunks.push(value);onProgress?.({phase:'download',loaded,total:expected});}}finally{await reader.cancel().catch(()=>{});}}
      else{const buffer=await response.arrayBuffer();loaded=buffer.byteLength;hasher.update(new Uint8Array(buffer));chunks.push(buffer);}
      if(loaded!==expected || hasher.digest()!==game.sha256)fail('The game download failed its checksum. Refresh the game list and retry; the previous saved progress is intact.');
      blob=new Blob(chunks,{type:'application/octet-stream'});await rejectPointer(blob);
      }catch(error){
        if(error?.name==='AbortError'||signal?.aborted||!this.fallback||this.offlineCheck())throw error;
        const alternate=await this.fallback(game,{signal,onProgress});
        if(!(alternate instanceof Blob)||alternate.size!==game.size||await hashBlob(alternate,{signal,onProgress})!==game.sha256)throw error;
        await rejectPointer(alternate);blob=alternate;
      }
    }
    if(cache)await this.cacheGame(game,blob);
    return blob;
  }
  async cacheGame(game,blobOrOptions={}) {
    const blob=blobOrOptions instanceof Blob?blobOrOptions:await this.getBlob(game,blobOrOptions);
    const signal=blobOrOptions instanceof Blob?undefined:blobOrOptions.signal;
    assertIdentity(game);if(blob.size!==game.size || await hashBlob(blob,{signal})!==game.sha256)fail('Cannot save an offline ROM with a different checksum.');
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    const {file,...metadata}=game;
    await this.write('roms',{id:game.id,game:metadata,blob,updatedAt:Date.now()});
    return metadata;
  }
  async removeCached(id){await this.remove('roms',id);}
  async listCached(){return (await this.all('roms')).map(record=>({...record.game,cached:true,cachedAt:record.updatedAt}));}
  preferences(){
    try{const raw=this.localStorage?.getItem(PREFERENCE_KEY);if(raw){const value=JSON.parse(raw);if(value && typeof value==='object' && !Array.isArray(value)){this.memoryPrefs={favorites:Array.isArray(value.favorites)?value.favorites.filter(v=>typeof v==='string').slice(0,MAX_GAMES):[],recent:Array.isArray(value.recent)?value.recent.filter(v=>typeof v==='string').slice(0,50):[],values:value.values && typeof value.values==='object'&&!Array.isArray(value.values)?value.values:{}};}}}catch{}
    return this.memoryPrefs;
  }
  storePreferences(value){this.memoryPrefs=value;try{this.localStorage?.setItem(PREFERENCE_KEY,JSON.stringify(value));return Boolean(this.localStorage);}catch{return false;}}
  favorites(){return [...this.preferences().favorites];}
  recent(){return [...this.preferences().recent];}
  toggleFavorite(id){const preferences=this.preferences(),set=new Set(preferences.favorites);set.has(id)?set.delete(id):set.add(id);preferences.favorites=[...set];this.storePreferences(preferences);return set.has(id);}
  recentSources(){const p=this.preferences(),sources=p.values.recentR2||{};return Object.fromEntries(p.recent.flatMap(id=>{const s=sources[id];return s&&typeof s.r2Endpoint==='string'&&s.r2Endpoint.length<=512&&typeof s.r2Key==='string'&&s.r2Key.length<=1024&&typeof s.r2Version==='string'&&s.r2Version.length<=256?[[id,{r2Endpoint:s.r2Endpoint,r2Key:s.r2Key,r2Version:s.r2Version}]]:[];}));}
  markPlayed(id,game){const sources=this.recentSources(),preferences=this.preferences();preferences.recent=[id,...preferences.recent.filter(other=>other!==id)].slice(0,50);
    if(game?.id===id&&typeof game.r2Endpoint==='string'&&game.r2Endpoint.length<=512&&typeof game.r2Key==='string'&&game.r2Key.length<=1024&&typeof game.r2Version==='string'&&game.r2Version.length<=256)sources[id]={r2Endpoint:game.r2Endpoint,r2Key:game.r2Key,r2Version:game.r2Version};
    preferences.values={...preferences.values,recentR2:Object.fromEntries(preferences.recent.filter(key=>Object.hasOwn(sources,key)).map(key=>[key,sources[key]]))};return this.storePreferences(preferences);
  }
  getPreference(key,fallback=null){const values=this.preferences().values;return Object.hasOwn(values,key)?values[key]:fallback;}
  setPreference(key,value){if(typeof key!=='string'||key.length>200||['__proto__','prototype','constructor'].includes(key))fail('Invalid preference key.');const preferences=this.preferences();preferences.values={...preferences.values,[key]:value};return this.storePreferences(preferences);}
  async putSetting(id,value){return this.write('settings',{id,value});}
  async getSetting(id,fallback=null){return (await this.read('settings',id))?.value??fallback;}
  async putSave(game,core,slot,data,{label=''}={}) {
    const id=saveId(game,core,slot);const blob=asBlob(data);
    if(!blob.size||blob.size>MAX_SAVE_BYTES)fail('This save file is empty or exceeds the 128 MiB save-state limit.');
    const save={id,gameId:game.id,sha256:game.sha256,system:game.system,core,slot:String(slot),label:shortText(label,'',120),blob,checksum:await hashBlob(blob),updatedAt:Date.now()};
    await this.write('saves',save);return {...save,blob:undefined};
  }
  async getSave(game,core,slot){const record=await this.read('saves',saveId(game,core,slot));if(!record)return null;if(!(record.blob instanceof Blob)||await hashBlob(record.blob)!==record.checksum)fail('This saved state failed its checksum. Choose another slot or import a backup.');return {...record,data:new Uint8Array(await record.blob.arrayBuffer())};}
  async listSaves(game,core){saveId(game,core,'check');return (await this.all('saves')).filter(record=>record.gameId===game.id&&record.core===core).map(({blob,...record})=>record).sort((a,b)=>b.updatedAt-a.updatedAt);}
  async deleteSave(game,core,slot){return this.remove('saves',saveId(game,core,slot));}
  async exportSave(game,core,slot){const record=await this.getSave(game,core,slot);if(!record)fail('This save slot is empty.');const header=textEncoder.encode(JSON.stringify({version:1,gameId:game.id,sha256:game.sha256,system:game.system,core,slot:String(slot),label:record.label,checksum:record.checksum,size:record.blob.size}));const length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,header.length);return new Blob(['ARCADESAVE1\n',length,header,record.blob],{type:'application/octet-stream'});}
  async importSave(game,core,slot,file){if(!(file instanceof Blob)||file.size>MAX_SAVE_BYTES+8192)fail('Invalid save file.');if(await file.slice(0,12).text()!=='ARCADESAVE1\n')fail('Choose an Arcade exported save file.');const length=new DataView(await file.slice(12,16).arrayBuffer()).getUint32(0);if(length<1||length>8192)fail('Invalid save header.');let header;try{header=JSON.parse(await file.slice(16,16+length).text());}catch{fail('Invalid save header.');}if(header.version!==1||header.gameId!==game.id||header.sha256!==game.sha256||header.system!==game.system||header.core!==core)fail('This save belongs to a different ROM or emulator core.');if((header.slot==='ram')!==(String(slot)==='ram'))fail('In-game saves and emulator states cannot be imported into each other’s slots.');const blob=file.slice(16+length);if(blob.size!==header.size||await hashBlob(blob)!==header.checksum)fail('This save file failed its checksum.');return this.putSave(game,core,slot,blob,{label:header.label});}
  async fetchCheats(game,{signal}={}){
    assertIdentity(game);if(!game.cheatsUrl)return [];
    if(this.offlineCheck())return (await this.getSetting(`cheats:${game.id}`,[]));
    const response=await this.fetchImpl(safeAssetUrl(game.cheatsUrl,this.manifestUrl,{allowLocal:this.allowLocal}),{credentials:'omit',signal});if(!response.ok)fail(`The cheat list could not be downloaded (${response.status}).`);
    const data=await readBoundedJson(response,1024*1024),cheats=validateCheatPack(data,game);
    await this.putSetting(`cheats:${game.id}`,cheats).catch(()=>{});return cheats;
  }
}
function storageError(cause){return new Error(cause?.name==='QuotaExceededError'?'There is not enough browser storage. Remove a downloaded game or export saves, then retry.':'The browser could not save this change. Export your progress before leaving.',{cause});}
function availableLocalStorage(){try{return globalThis.localStorage;}catch{return null;}}
function assertIdentity(game){if(!game||gameId(game.system,game.sha256)!==game.id)fail('Invalid game identity.');positiveSize(game.size);}
function saveId(game,core,slot){assertIdentity(game);if(!validateCore(game.system,core))fail('The save core does not match the game.');const key=String(slot);if(!/^[a-zA-Z0-9_-]{1,50}$/.test(key))fail('Invalid save slot.');return `${game.id}:${core}:${key}`;}
function asBlob(data){if(data instanceof Blob)return data;if(data instanceof ArrayBuffer||ArrayBuffer.isView(data))return new Blob([data]);fail('Save data must be binary.');}
async function readBoundedJson(response,maxBytes){const declared=Number(response.headers?.get('content-length'));if(declared>maxBytes)fail('The metadata file is too large.');let text;if(response.body?.getReader){const reader=response.body.getReader(),chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes)fail('The metadata file is too large.');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}text=await new Blob(chunks).text();}else{text=await response.text();if(textEncoder.encode(text).length>maxBytes)fail('The metadata file is too large.');}try{return JSON.parse(text);}catch{fail('The metadata file is not valid JSON.');}}
export function validateCheatPack(data,game){
  if(!data||data.version!==1||data.system!==game.system||data.sha256!==game.sha256||(data.core && data.core!==game.core)||!Array.isArray(data.cheats)||data.cheats.length>2000)fail('These cheats do not match this exact ROM and emulator core.');
  const seen=new Set();return data.cheats.map((cheat,index)=>{const name=shortText(cheat.name,'',160),format=shortText(cheat.format,'Core code',40);if(!name||typeof cheat.code!=='string'||cheat.code.length>8192||!/^[a-zA-Z0-9\s:+\-=.,()\[\]?]+$/.test(cheat.code))fail('A cheat entry is invalid.');const id=shortText(cheat.id,`cheat-${index}`,100);if(seen.has(id))fail('Duplicate cheat identity.');seen.add(id);return {id,name,code:cheat.code.trim(),format,enabled:false};});
}
