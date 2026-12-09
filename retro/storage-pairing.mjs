export const DEFAULT_PRIVATE_ENDPOINT='https://r2-webdav.jonathanjablon.workers.dev';
export const FAMILY_PORTAL='https://jon-apps-index.vercel.app';
const HEX=/^[a-f0-9]{64}$/;
export const PENDING_PAIRING_KEY='arcade.content-storage.pending.v1';
const PAIRING_TTL=300000;
export const DEVICE_TOKEN=/^arcdev1_[a-f0-9]{64}$/;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
export function tvDevice(win=globalThis.window){try{return Boolean(win?.ArcadeTvPads||win?.top?.ArcadeTvPads);}catch{return false;}}
export function portalApprovalLink(challenge,name='Arcade device'){
 if(!HEX.test(challenge||''))throw Error('Invalid device connection.');
 const link=new URL('/devices',FAMILY_PORTAL);link.searchParams.set('challenge',challenge);link.searchParams.set('name',String(name).slice(0,64));return link.href;
}
export async function makePairing(name=tvDevice()?'Arcade TV':'Arcade device'){
 const secret=hex(crypto.getRandomValues(new Uint8Array(32))),challenge=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))));
 return {secret,challenge,name:String(name).slice(0,64),link:portalApprovalLink(challenge,name),expiresAt:Date.now()+PAIRING_TTL};
}
// Keep an unfinished connection in this Arcade tab, not in the approval URL.
// A page restore can finish the same approval without changing existing saves.
export function rememberPairing(pairing){
 try{sessionStorage.setItem(PENDING_PAIRING_KEY,JSON.stringify({version:1,secret:pairing.secret,challenge:pairing.challenge,name:pairing.name,expiresAt:pairing.expiresAt}));return true;}catch{return false;}
}
export function forgetPairing(pairing){
 try{
  if(pairing){const saved=JSON.parse(sessionStorage.getItem(PENDING_PAIRING_KEY)||'null');if(saved?.secret!==pairing.secret||saved?.challenge!==pairing.challenge)return;}
  sessionStorage.removeItem(PENDING_PAIRING_KEY);
 }catch{}
}
export async function restorePairing(){
 let raw;
 try{
  raw=sessionStorage.getItem(PENDING_PAIRING_KEY);if(!raw)return null;
  const saved=raw.length<=2048?JSON.parse(raw):null,now=Date.now();
  if(saved?.version!==1||!HEX.test(saved.secret||'')||!HEX.test(saved.challenge||'')||!Number.isSafeInteger(saved.expiresAt)||saved.expiresAt<=now||saved.expiresAt>now+PAIRING_TTL)throw Error('Expired or invalid connection');
  const challenge=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(saved.secret))));
  if(challenge!==saved.challenge)throw Error('Invalid connection proof');
  if(sessionStorage.getItem(PENDING_PAIRING_KEY)!==raw)return null;
  const name=typeof saved.name==='string'?saved.name.slice(0,64):'Arcade device';
  return {secret:saved.secret,challenge,name,link:portalApprovalLink(challenge,name),expiresAt:saved.expiresAt};
 }catch{
  try{if(sessionStorage.getItem(PENDING_PAIRING_KEY)===raw)sessionStorage.removeItem(PENDING_PAIRING_KEY);}catch{}
  return null;
 }
}
export function pairingChallenge(hash){const challenge=new URLSearchParams(String(hash||'').replace(/^#/, '')).get('challenge');return HEX.test(challenge||'')?challenge:null;}
export async function pairPost(action,data,{authorization,signal,fetchImpl=fetch}={}){
 if(!['device-claim','device-status'].includes(action))throw Error('Unknown device authorization action');
 const headers={'Content-Type':'application/json'};if(authorization)headers.Authorization=authorization;
 const response=await fetchImpl(DEFAULT_PRIVATE_ENDPOINT+'/__arcade_library/v1/'+action,{method:'POST',headers,body:JSON.stringify(data),signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
 if(!response.ok){const error=Error(response.status===404?'Waiting for approval in your family portal.':response.status===401||response.status===403?'Device authorization expired or was revoked. Connect again.':response.status===410||response.status===409?'Connection expired. Start again.':'Device connection is temporarily unavailable.');error.status=response.status;throw error;}
 return response.json();
}
export async function claimPairing(pairing,options={}){
 if(!pairing||!HEX.test(pairing.secret||'')||!HEX.test(pairing.challenge||'')||Date.now()>=pairing.expiresAt)throw Error('Connection expired. Start again.');
 const result=await pairPost('device-claim',{secret:pairing.secret},options);
 if(!DEVICE_TOKEN.test(result?.token||'')||result.token!=='arcdev1_'+pairing.secret||result.deviceId!==pairing.challenge)throw Error('Device authorization could not be verified.');
 return result.token;
}
