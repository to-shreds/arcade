import {DEFAULT_CORE_BASE,EMULATOR_VERSION,CORE_NAMES} from './emulator.mjs';
import {hashBlob} from './library.mjs';

function requiredFiles(core){
  if(!CORE_NAMES.includes(core))throw Error('Unknown emulator core.');
  const variants=core==='ppsspp'?['-thread']:core==='dosbox_pure'?['-thread','-thread-legacy']:['','-legacy'];
  return [`cores/reports/${core}.json`,...variants.map(suffix=>`cores/${core}${suffix}-wasm.data`),...(core==='ppsspp'?['cores/ppsspp-assets.zip']:[])];
}
const key=file=>`runtime:${EMULATOR_VERSION}:${file}`;
async function readRecord(library,file){const record=await library.getSetting(key(file),null);if(!record||record.file!==file||!(record.blob instanceof Blob)||record.blob.size<1||record.version!==EMULATOR_VERSION||await hashBlob(record.blob)!==record.sha256)return null;return record;}
export async function downloadConsole(library,core,{onProgress=()=>{},canUseInternet=()=>navigator.onLine!==false,signal}={}){
  const files=requiredFiles(core);let downloaded=0;
  for(const file of files){
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    if(await readRecord(library,file)){downloaded++;onProgress(`Console files: ${downloaded} of ${files.length} downloaded.`);continue;}
    if(!canUseInternet())throw Error('Connect to the internet to finish downloading this console.');
    onProgress(`Downloading ${core.replaceAll('_',' ')}: file ${downloaded+1} of ${files.length}…`);
    const response=await fetch(new URL(file,DEFAULT_CORE_BASE),{credentials:'omit',cache:'no-cache',signal,referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error(`Console file could not be downloaded (${response.status}). The ROM is saved; retry Download for offline to finish.`);
    const blob=await response.blob();if(blob.size<1)throw Error('The console download was empty.');
    if(file.endsWith('.json')){try{JSON.parse(await blob.text());}catch{throw Error('The console report is invalid.');}}
    else if(/text\/html/i.test(blob.type))throw Error('The emulator download returned a webpage instead of the console file.');
    const sha256=await hashBlob(blob);await library.putSetting(key(file),{version:EMULATOR_VERSION,file,sha256,blob});downloaded++;onProgress(`Console files: ${downloaded} of ${files.length} downloaded.`);
  }
  return {version:EMULATOR_VERSION,core,files:files.length};
}
export async function cachedConsole(library,core){
  const files=requiredFiles(core),records=[];
  for(const file of files){const record=await readRecord(library,file);if(!record)return null;records.push(record);}
  return Object.fromEntries(records.map(record=>[record.file.split('/').at(-1),URL.createObjectURL(record.blob)]));
}
export function releaseConsoleAssets(assets){for(const url of Object.values(assets||{}))if(typeof url==='string'&&url.startsWith('blob:'))URL.revokeObjectURL(url);}
