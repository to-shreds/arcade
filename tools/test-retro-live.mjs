#!/usr/bin/env node
// Run only after deployment. This creates one disposable, direct-only room.
// RETRO_LIVE_BASE may override the service origin; no credentials are needed.
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const DEFAULT_BASE='https://arcade-chess.jonathanjablon.workers.dev';
const ORIGIN='https://to-shreds.github.io';
const CODE=/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const TOKEN=/^[a-f0-9]{48}$/;
// Seven read attempts at most: 31 seconds of backoff plus the existing request timeouts.
const CAPABILITY_RETRY_DELAYS_MS=[1000,2000,4000,8000,8000,8000];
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

export async function runRetroLiveSmoke({base=process.env.RETRO_LIVE_BASE||DEFAULT_BASE,fetcher=globalThis.fetch,log=console.log,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
  const failures=[];let host=null,guest=null,created=false,creationAttempted=false;
  let guestCleanup='not joined',hostCleanup='not created',closedVerified=false;
  const noteFailure=error=>failures.push(error instanceof SmokeFailure?error.message:'Unexpected smoke failure; response and credential details withheld.');
  let origin;
  async function request(path,{body,token,label,retryPropagation=false}={}){
    let response;
    try{
      response=await fetcher(origin+'/api/retro'+path,{
        method:body===undefined?'GET':'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
        headers:{Origin:ORIGIN,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{})},
        ...(body===undefined?{}:{body:JSON.stringify(body)})
      });
      // Cloudflare may briefly route this read to an older deployment or an
      // unavailable edge. Check status before JSON parsing because its error
      // response may be HTML. No mutation enables this retry classification.
      if(retryPropagation&&(response.status===404||response.status>=500)){
        try{await response.body?.cancel();}catch{}
        throw new SmokeFailure(`${label}: service unavailable during deployment propagation (HTTP ${response.status}).`,{retryable:true});
      }
      const text=await response.text();check(new TextEncoder().encode(text).length<=65536,`${label}: response exceeded the smoke-test limit.`);
      let value;try{value=JSON.parse(text);}catch{throw new SmokeFailure(`${label}: response was not JSON (HTTP ${response.status}).`);}
      return {status:response.status,value,origin:response.headers.get('access-control-allow-origin')};
    }catch(error){if(error instanceof SmokeFailure)throw error;throw new SmokeFailure(`${label}: request failed or timed out; sensitive details withheld.`,{retryable:retryPropagation});}
  }
  async function waitForCapabilities(){
    for(let attempt=0;;attempt++){
      try{return await request('/capabilities',{label:'Capabilities',retryPropagation:true});}
      catch(error){
        if(!error.retryable||attempt>=CAPABILITY_RETRY_DELAYS_MS.length)throw error;
        log(`WAIT capabilities: deployment propagation; retry ${attempt+1} of ${CAPABILITY_RETRY_DELAYS_MS.length}.`);
        await wait(CAPABILITY_RETRY_DELAYS_MS[attempt]);
      }
    }
  }
  const path=()=>`/rooms/${host.code}`;
  try{
    origin=serviceBase(base);
    const capabilities=await waitForCapabilities();expected(capabilities,200,'Capabilities');
    const caps=capabilities.value;
    check(caps.maxPlayers===4&&Number.isInteger(caps.maxDevices)&&caps.maxDevices>=2&&typeof caps.relayConfigured==='boolean','Capabilities: incompatible room limits or relay metadata.');
    log(`PASS capabilities: ${caps.maxPlayers} players, ${caps.maxDevices} devices, relay ${caps.relayConfigured?'configured':'not configured'}.`);

    creationAttempted=true;
    const creation=await request('/rooms',{label:'Room creation',body:{name:'Deployment smoke host',game:{id:`deployment-smoke-${randomUUID()}`,title:'Disposable deployment check',system:'n64',players:4},localPorts:[0,1],allowRelay:false}});
    // Preserve usable credentials before checking the rest of the response so
    // cleanup still runs if a deployed response has a shape or CORS regression.
    host=session(creation.value);created=Boolean(host);expected(creation,200,'Room creation');
    check(host&&typeof host.memberId==='string'&&TOKEN.test(host.invite||''),'Room creation: required session fields are missing.');
    check(creation.value.room.slots?.[0]===host.memberId&&creation.value.room.slots?.[1]===host.memberId,'Room creation: the two local player slots were not retained.');
    check(creation.value.room.allowRelay===false,'Room creation: direct-only preference was not retained.');

    const anonymous=await request(path()+'/actions',{label:'Anonymous action',body:{type:'lock',value:true}});expected(anonymous,401,'Anonymous action');
    const noInvite=await request(path()+'/join',{label:'Join without invitation',body:{name:'Uninvited smoke check',requestedPorts:2}});expected(noInvite,403,'Join without invitation');
    const joining=await request(path()+'/join',{label:'Guest join',body:{name:'Deployment smoke guest',invite:host.invite,requestedPorts:2}});
    guest=session(joining.value);expected(joining,200,'Guest join');
    check(guest&&guest.code===host.code&&guest.memberId!==host.memberId&&guest.token!==host.token,'Guest join: a separate guest session was not created.');
    check(joining.value.room.invite===undefined,'Guest join: the private host invitation was exposed.');
    const guestRoom=JSON.stringify(joining.value.room);
    check(![host.token,guest.token,host.invite].some(secret=>guestRoom.includes(secret)),'Guest join: credentials appeared in the public room view.');
    const denied=await request(path()+'/actions',{label:'Guest ownership action',token:guest.token,body:{type:'assign',port:0,memberId:guest.memberId}});expected(denied,403,'Guest ownership action');
    log('PASS auth: anonymous action 401; missing invitation 403; guest ownership action 403.');

    for(const port of [2,3]){
      const assigned=await request(path()+'/actions',{label:'Host slot assignment',token:host.token,body:{type:'assign',port,memberId:guest.memberId}});expected(assigned,200,'Host slot assignment');
    }
    const state=await request(path()+'/state',{label:'Guest room state',token:guest.token});expected(state,200,'Guest room state');
    const slots=state.value.room?.slots;
    check(Array.isArray(slots)&&slots.length===4&&slots[0]===host.memberId&&slots[1]===host.memberId&&slots[2]===guest.memberId&&slots[3]===guest.memberId,'Player assignment: two host and two guest slots were not preserved.');
    check(state.value.room.members?.some(member=>member.id===guest.memberId&&member.requestedPorts===2),'Player assignment: the guest request for two controllers was not retained.');
    log('PASS controllers: two local host slots and two guest slots persisted.');
  }catch(error){noteFailure(error);}
  finally{
    if(host){
      if(guest){
        try{
          const left=await request(path()+'/actions',{label:'Guest cleanup',token:guest.token,body:{type:'leave'}});expected(left,200,'Guest cleanup');guestCleanup='left';
          const state=await request(path()+'/state',{label:'Guest cleanup verification',token:host.token});expected(state,200,'Guest cleanup verification');
          check(!state.value.room?.members?.some(member=>member.id===guest.memberId)&&!state.value.room?.slots?.includes(guest.memberId),'Guest cleanup: membership or assigned slots remain.');
        }catch(error){guestCleanup='failed';noteFailure(error);}
      }
      // Host cleanup is independent of guest cleanup and runs after any earlier
      // assertion fails. No TURN/ICE request or media connection is made.
      try{
        const ended=await request(path()+'/actions',{label:'Host cleanup',token:host.token,body:{type:'leave'}});expected(ended,200,'Host cleanup');hostCleanup='ended';
        const closed=await request(path()+'/state',{label:'Closed-room verification',token:host.token});expected(closed,410,'Closed-room verification');closedVerified=true;
      }catch(error){hostCleanup='failed';noteFailure(error);}
    }
    if(creationAttempted&&!host)hostCleanup='unconfirmed; no usable room credentials were returned';
    log(`${created&&hostCleanup!=='failed'&&guestCleanup!=='failed'?'PASS':creationAttempted?'FAIL':'SKIP'} cleanup: guest ${guestCleanup}; host ${hostCleanup}${closedVerified?'; ended room rejects access with 410':''}.`);
    host=null;guest=null;
  }
  for(const message of failures)log(`FAIL ${message}`);
  if(!failures.length)log('PASS live Retro deployment smoke.');
  return {ok:failures.length===0,created,guestCleanup,hostCleanup,closedVerified};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const result=await runRetroLiveSmoke();if(!result.ok)process.exitCode=1;
}
