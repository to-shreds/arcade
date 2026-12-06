// Exact identities, never substitute a different revision by title alone.
import {hashBlob} from './library.mjs';
export function mergePrivateRomSources(r2=[],mirror=[]){
 const byKey=new Map(r2.map(item=>[item.key,item]));
 const used=new Set(),preferred=[];
 for(const item of mirror){
  const fallback=byKey.get(item.key);
  if(fallback&&fallback.size===item.size)used.add(fallback.key);
  preferred.push({...item,fallback:fallback&&fallback.size===item.size?fallback:null});
 }
 return [...preferred,...r2.filter(item=>!used.has(item.key))];
}
export function matchingPrivateSource(game,items){
 const exact=items.filter(item=>item.system===game.system&&item.size===game.size&&item.sha256===game.sha256);
 if(exact.length===1)return exact[0];
 const named=items.filter(item=>item.system===game.system&&item.size===game.size&&item.fileName===game.fileName&&(!item.sha256||item.sha256===game.sha256));
 return named.length===1?named[0]:null;
}
export async function fetchPreferredRom(config,item,{download,signal,onProgress,canUseInternet}){
 const options={signal,onProgress,canUseInternet};
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 const verify=async source=>{const blob=await download(config,source,options);if(item.sha256&&await hashBlob(blob,{signal})!==item.sha256)throw Error('ROM checksum did not match the GitHub mirror.');return blob;};
 try{return await verify(item);}
 catch(error){if(error?.name==='AbortError'||signal?.aborted||!item.fallback)throw error;return verify(item.fallback);}
}
