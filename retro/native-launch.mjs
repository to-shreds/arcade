// The Android native companion is optional; browser execution is unchanged.
const MAX=80*1024*1024;
export function nativeBridge(win=globalThis.window){
  try{
    const origin=win.location.origin;
    if(origin!=='https://to-shreds.github.io'||!win.location.pathname.startsWith('/arcade/retro/'))return null;
    const root=win.top,token=root.__arcadeNativeRetroToken;
    const bridge=win.ArcadeNativeRetro||root.ArcadeNativeRetro;
    if(typeof token!=='string'||!token||!bridge||typeof bridge.available!=='function')return null;
    return {bridge,token};
  }catch{return null;}
}
export function supportedNativeGame(game){
  return game?.system==='n64'&&typeof game.fileName==='string'&&/\.(z64|n64|v64|zip)$/i.test(game.fileName)&&Number.isSafeInteger(game.size)&&game.size>=4096&&game.size<=MAX&&/^[a-f0-9]{64}$/.test(game.sha256);
}
export function selectEngine({mode='auto',game,connection,forceBrowser=false,room=false}={}){
  if(forceBrowser||room||!connection||mode==='browser')return 'browser';
  let available=false;try{available=Boolean(connection.bridge.available(connection.token));}catch{}
  if(available&&supportedNativeGame(game))return 'native';
  return mode==='native'?'unavailable':'browser';
}
function encoded(bytes){
  let result='';for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(result);
}
export async function transferNative(connection,game,rom,{signal,onProgress=()=>{}}={}){
  if(!connection||!supportedNativeGame(game)||rom?.size!==game.size)throw Error('ROM is not supported by the native N64 engine.');
  const {bridge,token}=connection;
  const check=()=>{if(signal?.aborted)throw new DOMException('Native launch cancelled.','AbortError');};
  check();const id=bridge.begin(token,game.title,game.sha256,rom.size);
  if(typeof id!=='string'||!id)throw Error('Native engine is not available.');
  let launched=false;
  try{
    for(let offset=0;offset<rom.size;offset+=96*1024){
      check();const bytes=new Uint8Array(await rom.slice(offset,offset+96*1024).arrayBuffer());check();
      if(!bridge.append(token,id,encoded(bytes)))throw Error('Native ROM transfer failed.');
      onProgress(Math.min(rom.size,offset+bytes.length),rom.size);
      if(offset%(8*96*1024)===0)await new Promise(resolve=>setTimeout(resolve,0));
    }
    check();if(!bridge.launch(token,id))throw Error('Native ROM validation or launch failed.');
    launched=true;return {connection,id};
  }finally{if(!launched)try{bridge.cancel(token,id);}catch{}}
}
