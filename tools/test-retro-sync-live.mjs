#!/usr/bin/env node
// Run only after deployment. Verify one disposable, direct-only synchronized room.
// No ROM, emulator, media, ICE, TURN, or account credentials are involved.
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const DEFAULT_BASE='https://arcade-chess.jonathanjablon.workers.dev';
const ORIGIN='https://to-shreds.github.io';
const CODE=/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const TOKEN=/^[a-f0-9]{48}$/;
const RETRY_DELAYS_MS=[1000,2000,4000,8000,8000,8000];
const MANIFEST=Object.freeze({protocol:1,runtime:'4.2.3',core:'fceumm',romHash:'0'.repeat(64),configurationHash:'1'.repeat(64)});
class SmokeFailure extends Error {
  constructor(message,{retryable=false}={}){super(message);this.retryable=retryable;}
}
const check=(condition,message)=>{if(!condition)throw new SmokeFailure(message);};

function serviceBase(value){
  let url;try{url=new URL(value);}catch{throw new SmokeFailure('RETRO_LIVE_BASE must be a service origin.');}
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  check((url.protocol==='https:'||(local&&url.protocol==='http:'))&&!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname==='/', 'RETRO_LIVE_BASE must be an HTTPS origin, or an HTTP localhost origin, without a path or credentials.');
  return url.origin;
}
function session(value){
  if(!CODE.test(value?.room?.code||'')||!TOKEN.test(value?.token||''))return null;
  return {code:value.room.code,token:value.token,memberId:value.memberId,invite:value.room.invite};
}
function expected(response,status,label){
  check(response.status===status,`${label}: expected HTTP ${status}, received ${response.status}.`);
  check(response.origin===ORIGIN,`${label}: the Arcade origin was not allowed by CORS.`);
  check(response.value?.ok===(status>=200&&status<300),`${label}: unexpected API result.`);
}
function synchronizedRoom(room,label){
  check(room?.mode==='sync'&&room.streaming===false&&room.allowRelay===false,`${label}: synchronized, direct-only room mode was not retained.`);
  check(room.sync&&typeof room.sync==='object'&&!Array.isArray(room.sync)&&Object.keys(room.sync).length===Object.keys(MANIFEST).length&&Object.keys(MANIFEST).every(key=>room.sync[key]===MANIFEST[key]),`${label}: the exact pinned synchronization manifest was not retained.`);
}

export async function runRetroSyncLiveSmoke({base=process.env.RETRO_LIVE_BASE||DEFAULT_BASE,fetcher=globalThis.fetch,log=console.log,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
  const failures=[],guests=[];let host=null,origin,creationAttempted=false,created=false,closedVerified=false;
  let guestCleanup='not joined',hostCleanup='not created';
  const noteFailure=error=>failures.push(error instanceof SmokeFailure?error.message:'Unexpected synchronized-room verification failure; sensitive details withheld.');
  async function request(path,{body,token,label,retryPropagation=false}={}){
    try{
      const response=await fetcher(origin+'/api/retro'+path,{
        method:body===undefined?'GET':'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
        headers:{Origin:ORIGIN,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{})},
        ...(body===undefined?{}:{body:JSON.stringify(body)})
      });
      if(retryPropagation&&(response.status===404||response.status>=500)){
        try{await response.body?.cancel();}catch{}
        throw new SmokeFailure(`${label}: service unavailable during deployment propagation (HTTP ${response.status}).`,{retryable:true});
      }
      const raw=await response.text();check(new TextEncoder().encode(raw).byteLength<=65536,`${label}: response exceeded the verification limit.`);
      let value;try{value=JSON.parse(raw);}catch{throw new SmokeFailure(`${label}: response was not JSON (HTTP ${response.status}).`);}
      return {status:response.status,value,origin:response.headers.get('access-control-allow-origin')};
    }catch(error){if(error instanceof SmokeFailure)throw error;throw new SmokeFailure(`${label}: request failed or timed out; sensitive details withheld.`,{retryable:retryPropagation});}
  }
  async function capabilities(){
    for(let attempt=0;;attempt++){
      try{
        const result=await request('/capabilities',{label:'Synchronization capabilities',retryPropagation:true});expected(result,200,'Synchronization capabilities');
        if(result.value.netplayProtocol!==1)throw new SmokeFailure('Synchronization capabilities: protocol 1 is not deployed yet.',{retryable:true});
        return;
      }catch(error){
        if(!error.retryable||attempt>=RETRY_DELAYS_MS.length)throw error;
        log(`WAIT synchronized capabilities: deployment propagation; retry ${attempt+1} of ${RETRY_DELAYS_MS.length}.`);
        await wait(RETRY_DELAYS_MS[attempt]);
      }
    }
  }
  const path=()=>`/rooms/${host.code}`;
  try{
    origin=serviceBase(base);await capabilities();log('PASS synchronized capabilities: protocol 1 is deployed.');
    creationAttempted=true;
    const creation=await request('/rooms',{label:'Synchronized room creation',body:{name:'Sync deployment host',mode:'sync',sync:MANIFEST,game:{id:`sync-deployment-smoke-${randomUUID()}`,title:'Disposable synchronized deployment check',system:'nes',players:2},localPorts:[0],allowRelay:false}});
    // Retain usable credentials before assertions so a response regression still cleans up.
    host=session(creation.value);created=Boolean(host);expected(creation,200,'Synchronized room creation');
    check(host&&typeof host.memberId==='string'&&TOKEN.test(host.invite||''),'Synchronized room creation: required session fields are missing.');
    synchronizedRoom(creation.value.room,'Synchronized room creation');
    check(creation.value.room.game?.system==='nes'&&creation.value.room.game.players===2,'Synchronized room creation: the NES game metadata changed.');
    check(creation.value.room.slots?.[0]===host.memberId,'Synchronized room creation: the host player slot was not retained.');

    const legacy=await request(path()+'/join',{label:'Legacy guest rejection',body:{name:'Legacy sync check',invite:host.invite,requestedPorts:1}});
    const unexpected=session(legacy.value);if(unexpected&&unexpected.code===host.code&&unexpected.token!==host.token)guests.push(unexpected);
    expected(legacy,409,'Legacy guest rejection');
    log('PASS compatibility: a guest without protocol 1 is rejected with HTTP 409.');

    const joining=await request(path()+'/join',{label:'Synchronized guest join',body:{name:'Sync deployment guest',invite:host.invite,requestedPorts:1,netplayProtocol:1}});
    const guest=session(joining.value);if(guest&&guest.code===host.code&&guest.token!==host.token)guests.push(guest);expected(joining,200,'Synchronized guest join');
    check(guest&&guest.code===host.code&&guest.memberId!==host.memberId&&guest.token!==host.token,'Synchronized guest join: a separate guest session was not created.');
    synchronizedRoom(joining.value.room,'Synchronized guest join');
    check(joining.value.room.invite===undefined,'Synchronized guest join: the host invitation was exposed.');
    const publicView=JSON.stringify(joining.value.room);
    check(![host.token,guest.token,host.invite].some(secret=>publicView.includes(secret)),'Synchronized guest join: credentials appeared in the public room view.');

    const denied=await request(path()+'/actions',{label:'Guest ownership rejection',token:guest.token,body:{type:'assign',port:0,memberId:guest.memberId}});expected(denied,403,'Guest ownership rejection');
    const locked=await request(path()+'/actions',{label:'Guest room-control rejection',token:guest.token,body:{type:'lock',value:true}});expected(locked,403,'Guest room-control rejection');
    const assigned=await request(path()+'/actions',{label:'Host synchronized slot assignment',token:host.token,body:{type:'assign',port:1,memberId:guest.memberId}});expected(assigned,200,'Host synchronized slot assignment');
    const state=await request(path()+'/state',{label:'Synchronized guest state',token:guest.token});expected(state,200,'Synchronized guest state');synchronizedRoom(state.value.room,'Synchronized guest state');
    check(state.value.room.hostId===host.memberId&&state.value.room.locked===false,'Synchronized guest state: host authority or lock state changed.');
    const slots=state.value.room.slots;
    check(Array.isArray(slots)&&slots.length===4&&slots[0]===host.memberId&&slots[1]===guest.memberId&&slots[2]===null&&slots[3]===null,'Synchronized guest state: host and guest controller ownership changed.');
    log('PASS synchronized lifecycle: exact manifest, no streaming or relay, compatible guest, host authority, and assigned controller slots.');
  }catch(error){noteFailure(error);}
  finally{
    if(host){
      if(guests.length){
        guestCleanup='left';
        for(const guest of guests){
          try{
            const left=await request(`/rooms/${guest.code}/actions`,{label:'Synchronized guest cleanup',token:guest.token,body:{type:'leave'}});expected(left,200,'Synchronized guest cleanup');
            const state=await request(path()+'/state',{label:'Synchronized guest cleanup verification',token:host.token});expected(state,200,'Synchronized guest cleanup verification');
            check(!state.value.room?.members?.some(member=>member.id===guest.memberId)&&!state.value.room?.slots?.includes(guest.memberId),'Synchronized guest cleanup: membership or assigned slots remain.');
          }catch(error){guestCleanup='failed';noteFailure(error);}
        }
      }
      // Host cleanup is independent of all preceding guest or assertion failures.
      try{
        const ended=await request(path()+'/actions',{label:'Synchronized host cleanup',token:host.token,body:{type:'leave'}});expected(ended,200,'Synchronized host cleanup');hostCleanup='ended';
        const closed=await request(path()+'/state',{label:'Synchronized closed-room verification',token:host.token});expected(closed,410,'Synchronized closed-room verification');closedVerified=true;
      }catch(error){hostCleanup='failed';noteFailure(error);}
    }
    if(creationAttempted&&!host)hostCleanup='unconfirmed; no usable room credentials were returned';
    log(`${created&&hostCleanup!=='failed'&&guestCleanup!=='failed'?'PASS':creationAttempted?'FAIL':'SKIP'} synchronized cleanup: guest ${guestCleanup}; host ${hostCleanup}${closedVerified?'; ended room rejects access with 410':''}.`);
    host=null;guests.length=0;
  }
  for(const message of failures)log(`FAIL ${message}`);
  if(!failures.length)log('PASS live synchronized-room deployment verification.');
  return {ok:failures.length===0,created,guestCleanup,hostCleanup,closedVerified};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const result=await runRetroSyncLiveSmoke();if(!result.ok)process.exitCode=1;
}
