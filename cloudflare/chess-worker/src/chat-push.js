// Standards-based Web Push, RFC 8291 (aes128gcm) and RFC 8292 (VAPID).
// Private key stays in a reserved Durable Object; subscriptions and jobs stay
// in the authenticated room's separate storage record, never public room state.
const KEY="arcade-chat-push-v1", KEYPAIR="arcade-vapid-p256-v1";
export const PUSH_KEY_OBJECT="__arcade_chat_vapid_v1__";
const MAX_DEVICES=5,MAX_ROOM=100,TTL=300000,BATCH=8;
const encoder=new TextEncoder();
const utf=s=>encoder.encode(s);
const bytes=x=>x instanceof Uint8Array?x:new Uint8Array(x);
const join=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+bytes(p).length,0));let at=0;for(const p of parts){const a=bytes(p);out.set(a,at);at+=a.length}return out};
export function b64url(value){return btoa(String.fromCharCode(...bytes(value))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
export function unb64(value){if(typeof value!=="string"||!/^[A-Za-z0-9_-]+$/.test(value)||value.length>2000)throw problem(400,"Invalid push key");const text=value.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(text+"=".repeat((4-text.length%4)%4)),c=>c.charCodeAt(0))}
function problem(status,message){return Object.assign(new Error(message),{status})}
function idFor(endpoint){return crypto.subtle.digest("SHA-256",utf(endpoint)).then(b64url)}
function safeText(v,max){return String(v||"").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/g," ").replace(/\s+/g," ").trim().slice(0,max)}
export function validateEndpoint(value){
 if(typeof value!=="string"||value.length>2048)throw problem(400,"Invalid push endpoint");
 let u;try{u=new URL(value)}catch{throw problem(400,"Invalid push endpoint")}
 const host=u.hostname,subdomain=base=>host===base||host.endsWith("."+base);
 const allowed=(host==="fcm.googleapis.com"&&/^\/(?:fcm\/send|wp)\//.test(u.pathname))||(host==="android.googleapis.com"&&u.pathname.startsWith("/gcm/send/"))||(host==="updates.push.services.mozilla.com"&&u.pathname.startsWith("/wpush/"))||subdomain("push.apple.com")||subdomain("notify.windows.com")||subdomain("notify.live.net");
 if(u.protocol!=="https:"||u.port||u.username||u.password||u.hash||!allowed||u.pathname==="/"&&!u.search)throw problem(400,"Unsupported push service endpoint");
 return u.href
}
export async function validateSubscription(value){
 if(!value||typeof value!=="object"||!value.keys)throw problem(400,"Invalid push subscription");
 const endpoint=validateEndpoint(value.endpoint);
 let p256dh,auth;try{p256dh=unb64(value.keys.p256dh);auth=unb64(value.keys.auth);if(p256dh.length!==65||p256dh[0]!==4||auth.length!==16)throw Error();await crypto.subtle.importKey("raw",p256dh,{name:"ECDH",namedCurve:"P-256"},false,[])}catch{throw problem(400,"Invalid push encryption keys")}
 return {endpoint,keys:{p256dh:b64url(p256dh),auth:b64url(auth)}}
}
export function validateSettings(value={}){
 if(value==null||typeof value!=="object"||Array.isArray(value))throw problem(400,"Invalid notification settings");
 if(value.preview!==undefined&&typeof value.preview!=="boolean")throw problem(400,"Invalid preview setting");
 const settings={preview:value.preview===true,quiet:null};
 if(value.quiet!=null){const {start,end,zone}=value.quiet;
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||start>=1440||end<0||end>=1440||start===end||typeof zone!=="string"||zone.length>80)throw problem(400,"Invalid quiet hours");
  try{new Intl.DateTimeFormat("en-US",{timeZone:zone}).format()}catch{throw problem(400,"Invalid time zone")}
  settings.quiet={start,end,zone};
 }return settings
}
export function isQuiet(settings,now=Date.now()){
 const q=settings?.quiet;if(!q)return false;
 try{const p=new Intl.DateTimeFormat("en-US",{timeZone:q.zone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);const minutes=Number(p.find(v=>v.type==="hour").value)*60+Number(p.find(v=>v.type==="minute").value);return q.start<q.end?minutes>=q.start&&minutes<q.end:minutes>=q.start||minutes<q.end}catch{return false}
}
export async function generateVapid(){
 const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
 return {publicKey:b64url(await crypto.subtle.exportKey("raw",pair.publicKey)),privateJwk:await crypto.subtle.exportKey("jwk",pair.privateKey)}
}
async function hkdf(ikm,salt,info,bits){const key=await crypto.subtle.importKey("raw",ikm,"HKDF",false,["deriveBits"]);return bytes(await crypto.subtle.deriveBits({name:"HKDF",hash:"SHA-256",salt,info},key,bits))}
export async function encryptPush(subscription,payload,{pair=null,salt=null}={}){
 const ua=unb64(subscription.keys.p256dh),auth=unb64(subscription.keys.auth);
 const uaKey=await crypto.subtle.importKey("raw",ua,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const sender=pair||await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const pub=bytes(await crypto.subtle.exportKey("raw",sender.publicKey)),secret=bytes(await crypto.subtle.deriveBits({name:"ECDH",public:uaKey},sender.privateKey,256));
 const nonceSalt=salt||crypto.getRandomValues(new Uint8Array(16));
 const ikm=await hkdf(secret,auth,join(utf("WebPush: info"),new Uint8Array([0]),ua,pub),256);
 const cek=await hkdf(ikm,nonceSalt,utf("Content-Encoding: aes128gcm\0"),128),nonce=await hkdf(ikm,nonceSalt,utf("Content-Encoding: nonce\0"),96);
 const plain=typeof payload==="string"?utf(payload):utf(JSON.stringify(payload));if(plain.length>3993)throw Error("Push payload too large");
 const key=await crypto.subtle.importKey("raw",cek,"AES-GCM",false,["encrypt"]);
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv:nonce,tagLength:128},key,join(plain,new Uint8Array([2])));
 const header=new Uint8Array(21);header.set(nonceSalt);new DataView(header.buffer).setUint32(16,4096);header[20]=pub.length;
 return join(header,pub,encrypted)
}
export async function vapidAuthorization(pair,endpoint,now=Date.now()){
 const jwt=b64url(utf(JSON.stringify({typ:"JWT",alg:"ES256"})))+"."+b64url(utf(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+3600,sub:"https://to-shreds.github.io/arcade/"})));
 const key=await crypto.subtle.importKey("jwk",pair.privateJwk,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,utf(jwt));
 return "vapid t="+jwt+"."+b64url(sig)+", k="+pair.publicKey
}
export async function sendPush(pair,subscription,payload,{fetcher=fetch,now=Date.now()}={}){
 const endpoint=validateEndpoint(subscription.endpoint),body=await encryptPush(subscription,payload),authorization=await vapidAuthorization(pair,endpoint,now);
 const topicKey=await crypto.subtle.importKey("raw",unb64(subscription.keys.auth),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const topic=b64url(await crypto.subtle.sign("HMAC",topicKey,utf("arcade-chat:"+payload.code))).slice(0,32);
 const response=await fetcher(endpoint,{method:"POST",redirect:"manual",headers:{Authorization:authorization,"Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream",TTL:"300",Urgency:"high",Topic:topic},body,signal:AbortSignal.timeout(7000)});
 // Never log an endpoint, payload, credentials or provider body.
 try{await response.body?.cancel()}catch{}
 if(response.status>=300&&response.status<400)throw Error("Push redirect refused");
 return response.status
}
function blank(){return {subscriptions:[],jobs:[],sequence:0}}
function active(room,id){return room?.game==="chat"&&room.chatFeatures===2&&room.members.some(m=>m.playerId===id&&!m.leftAt)}
function cleanState(record,room,now){record.subscriptions=record.subscriptions.filter(s=>active(room,s.playerId));const ids=new Set(record.subscriptions.map(s=>s.id));record.jobs=record.jobs.filter(j=>ids.has(j.subId)&&j.expires>now)}
function queue(record,sub,job){record.jobs=record.jobs.filter(j=>j.subId!==sub.id);record.jobs.push({subId:sub.id,generation:sub.generation,...job});sub.status="queued"}
function visible(sub){return sub?{enabled:true,settings:sub.settings,status:sub.status||"registered",lastAttempt:sub.lastAttempt||null}:{enabled:false}}
export class ChatPush {
 constructor(state,env,model,options={}){this.state=state;this.storage=state.storage;this.env=env;this.model=model;this.now=options.now||Date.now;this.sender=options.sender||sendPush;this.keyLoader=options.keyLoader||(()=>this.remoteKey())}
 async keyPair(){return this.state.blockConcurrencyWhile(async()=>{const existing=await this.storage.get(KEYPAIR);if(existing?.publicKey&&existing?.privateJwk)return existing;const created=await generateVapid();await this.storage.put(KEYPAIR,created);return created})}
 async remoteKey(){const namespace=this.env.ARCADE_ROOMS;const res=await namespace.get(namespace.idFromName(PUSH_KEY_OBJECT)).fetch("https://room.internal/push-keypair");if(!res.ok)throw Error("Push key unavailable");const body=await res.json();if(!body?.publicKey||!body?.privateJwk)throw Error("Push key unavailable");return body}
 async change(fn){return this.storage.transaction(async txn=>{const record=await txn.get(KEY)||blank();const result=fn(record);await txn.put(KEY,record);if(record.jobs.length){const earliest=Math.min(...record.jobs.map(j=>j.due));await txn.setAlarm(Math.max(this.now()+5,earliest))}else await txn.deleteAlarm();return result})}
 async manage(token,body){
  if(!body||typeof body!=="object"||!["subscribe","status","remove","test"].includes(body.op))throw problem(400,"Invalid notification action");
  const subscription=body.op==="subscribe"?await validateSubscription(body.subscription):null;
  const endpoint=subscription?.endpoint||validateEndpoint(body.endpoint);
  const settings=subscription?validateSettings(body.settings):null,id=await idFor(endpoint);
  const {room,member}=await this.model.loadForToken(token);
  if(!member)throw problem(401,"Invalid room token");
  if(!active(room,member.playerId))throw problem(409,"Background notifications require an Internet v2 chat room");
  const now=this.now(),playerId=member.playerId;
  return this.change(record=>{
   cleanState(record,room,now);
   let sub=record.subscriptions.find(s=>s.id===id);
   if(sub&&sub.playerId!==playerId)throw problem(409,"This browser subscription belongs to another member in this room");
   if(body.op==="status")return visible(sub);
   if(body.op==="remove"){record.subscriptions=record.subscriptions.filter(s=>s.id!==id);record.jobs=record.jobs.filter(j=>j.subId!==id);return {enabled:false}}
   if(body.op==="subscribe"){
    if(!sub&&(record.subscriptions.length>=MAX_ROOM||record.subscriptions.filter(s=>s.playerId===playerId).length>=MAX_DEVICES))throw problem(409,"Notification device limit reached. Remove an old device first.");
    const fresh={id,playerId,subscription,settings,after:room.chatVersion,generation:crypto.randomUUID(),status:"registered",lastTest:sub?.lastTest||0};
    if(sub){record.subscriptions=record.subscriptions.filter(s=>s.id!==id);record.jobs=record.jobs.filter(j=>j.subId!==id)}
    record.subscriptions.push(fresh);return visible(fresh)
   }
   if(!sub)throw problem(409,"Enable background notifications first");
   if(now-Number(sub.lastTest||0)<30000)throw problem(429,"Wait 30 seconds before another test");
   sub.lastTest=now;queue(record,sub,{id:"test-"+crypto.randomUUID(),code:room.code,title:"Arcade Chat",body:"Your test notification arrived.",test:true,due:now,expires:now+TTL,attempt:0});return visible(sub)
  })
 }
 async onChat(room){
  if(room?.game!=="chat"||room.chatFeatures!==2)return;
  const item=room.chat?.at(-1);if(!item||item.sequence!==room.chatVersion||!item.id)return;
  const old=await this.storage.get(KEY);if(!old?.subscriptions?.length)return;
  const now=this.now();await this.change(record=>{
   cleanState(record,room,now);
   if(item.sequence<=record.sequence)return;
   record.sequence=item.sequence;
   for(const sub of record.subscriptions){
    if(sub.playerId===item.playerId||item.sequence<=sub.after||isQuiet(sub.settings,now))continue;
    const name=safeText(item.username,30)||"Arcade player",preview=safeText(item.text,180)||(item.image?"Shared an image":"New message");
    queue(record,sub,{id:item.id,code:room.code,title:sub.settings.preview?"Arcade Chat · "+name:"Arcade Chat",body:sub.settings.preview?preview:"You have a new chat message.",test:false,due:now,expires:now+TTL,attempt:0});
   }
  })
 }
 async revoke(room){
  const old=await this.storage.get(KEY);if(!old)return;
  await this.change(record=>cleanState(record,room,this.now()))
 }
 async alarm(){
  const room=await this.model.load(),now=this.now();
  const pending=await this.change(record=>{
   cleanState(record,room,now);
   return record.jobs.filter(j=>j.due<=now).slice(0,BATCH).map(j=>({job:{...j},sub:record.subscriptions.find(s=>s.id===j.subId)}))
  });
  if(!pending.length)return;
  let key;try{key=await this.keyLoader()}catch{}
  const results=await Promise.all(pending.map(async({job,sub})=>{
   if(!sub||sub.generation!==job.generation)return {job,code:410};
   if(!job.test&&isQuiet(sub.settings,this.now()))return {job,code:204};
   try{if(!key)throw Error("Key unavailable");const live=await this.model.load();if(!active(live,sub.playerId))return {job,code:410};
    // Re-read the record immediately before sending, so changed settings or
    // explicit revocation cannot cause an older queued payload to be delivered.
    const latest=await this.storage.get(KEY);if(!latest?.jobs?.some(j=>j.id===job.id&&j.subId===job.subId&&j.generation===job.generation))return {job,code:204};
    const payload={kind:"arcade-chat-push-v1",code:job.code,id:job.id,title:job.title,body:job.body,test:job.test===true};
    return {job,code:await this.sender(key,sub.subscription,payload,{now:this.now()})}
   }catch{return {job,code:503}}
  }));
  await this.change(record=>{
   for(const {job,code} of results){
    const sub=record.subscriptions.find(s=>s.id===job.subId&&s.generation===job.generation);
    const current=record.jobs.find(j=>j.subId===job.subId&&j.id===job.id&&j.generation===job.generation);
    if(!sub||!current)continue;
    sub.lastAttempt=this.now();
    if(code===404||code===410){record.subscriptions=record.subscriptions.filter(s=>s.id!==sub.id);record.jobs=record.jobs.filter(j=>j.subId!==sub.id);continue}
    if((code===429||code>=500)&&current.attempt<2&&current.expires>this.now()+15000){current.attempt++;current.due=this.now()+15000*current.attempt;sub.status="retrying";continue}
    sub.status=code>=200&&code<300?"accepted":"failed";
    record.jobs=record.jobs.filter(j=>j!==current)
   }
  })
 }
}
