export const DEFAULT_PRIVATE_ENDPOINT='https://r2-webdav.jonathanjablon.workers.dev';
const HEX=/^[a-f0-9]{64}$/;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
export function tvDevice(win=globalThis.window){try{return Boolean(win?.ArcadeTvPads||win?.top?.ArcadeTvPads);}catch{return false;}}
export async function makePairing(){
 const secret=hex(crypto.getRandomValues(new Uint8Array(32))),challenge=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))));
 const link=new URL('./pair.html',import.meta.url);link.hash='challenge='+challenge;
 return {secret,challenge,link:link.href,expiresAt:Date.now()+300000};
}
export function pairingChallenge(hash){const challenge=new URLSearchParams(String(hash||'').replace(/^#/, '')).get('challenge');return HEX.test(challenge||'')?challenge:null;}
export async function pairPost(action,data,{authorization,signal,fetchImpl=fetch}={}){
 if(!['pair-approve','pair-claim'].includes(action))throw Error('Unknown pairing action');
 const headers={'Content-Type':'application/json'};if(authorization)headers.Authorization=authorization;
 const response=await fetchImpl(DEFAULT_PRIVATE_ENDPOINT+'/__arcade_library/v1/'+action,{method:'POST',headers,body:JSON.stringify(data),signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
 if(!response.ok){const error=Error(response.status===404?'Waiting for phone approval.':response.status===401?'Storage key was rejected.':response.status===410?'Pairing expired. Start again.':'Storage pairing is unavailable.');error.status=response.status;throw error;}
 return response.json();
}
