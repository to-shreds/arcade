import test from "node:test";
import assert from "node:assert/strict";
import { ChatPush, b64url, unb64, validateEndpoint, validateSubscription, validateSettings, isQuiet, encryptPush, generateVapid, vapidAuthorization, sendPush } from "../src/chat-push.js";
import { GenericRoomModel } from "../src/generic-room-model.js";

const ua="BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
const as="BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
const subscription=(suffix="one")=>({endpoint:"https://fcm.googleapis.com/fcm/send/"+suffix,keys:{p256dh:ua,auth:"BTBZMqHH6r4Tts7J_aSIgg"}});
class Storage{
 values=new Map();alarm=null;
 async get(key){return structuredClone(this.values.get(key))}
 async put(key,value){this.values.set(key,structuredClone(value))}
 async transaction(fn){return fn(this)}
 async setAlarm(value){this.alarm=value}
 async deleteAlarm(){this.alarm=null}
}
async function setup(){
 const storage=new Storage(),model=new GenericRoomModel(storage),host=await model.create({code:"CHAT23",game:"chat",username:"Host",cloudChat:true}),guest=await model.join({username:"Guest"});
 const sends=[];let now=Date.now(),response=201;
 const push=new ChatPush({storage,blockConcurrencyWhile:fn=>fn()},null,model,{now:()=>now,keyLoader:async()=>({}),sender:async(k,s,p)=>{sends.push({s,p});return response}});
 return {model,host,guest,storage,push,sends,advance:ms=>now+=ms,response:n=>response=n};
}
async function message(f,user,text){return f.model.act(user.token,{type:"chat",text},new Set())}
test("RFC 8291 published encryption vector",async()=>{
 const pub=unb64(as),privateJwk={kty:"EC",crv:"P-256",x:b64url(pub.slice(1,33)),y:b64url(pub.slice(33)),d:"yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",ext:true};
 const pair={publicKey:await crypto.subtle.importKey("raw",pub,{name:"ECDH",namedCurve:"P-256"},true,[]),privateKey:await crypto.subtle.importKey("jwk",privateJwk,{name:"ECDH",namedCurve:"P-256"},false,["deriveBits"])};
 const encrypted=await encryptPush(subscription(),"When I grow up, I want to be a watermelon",{pair,salt:unb64("DGv6ra1nlYgDCS1FRnbzlw")});
 assert.equal(b64url(encrypted),"DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});
test("VAPID JWT has correct audience, signature and separate public key; no redirects",async()=>{
 const pair=await generateVapid(),s=subscription(),now=Date.now(),auth=await vapidAuthorization(pair,s.endpoint,now);
 const [header,payload,sig]=auth.match(/t=([^,]+),/)[1].split(".");
 assert.deepEqual(JSON.parse(Buffer.from(header,"base64url")),{typ:"JWT",alg:"ES256"});
 const claims=JSON.parse(Buffer.from(payload,"base64url"));assert.equal(claims.aud,"https://fcm.googleapis.com");assert.equal(claims.exp,Math.floor(now/1000)+3600);
 const key=await crypto.subtle.importKey("raw",unb64(pair.publicKey),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 assert.equal(await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,unb64(sig),new TextEncoder().encode(header+"."+payload)),true);
 const response=await sendPush(pair,s,{code:"CHAT23",body:"Test"},{fetcher:async(url,opts)=>{assert.equal(url,s.endpoint);assert.equal(opts.redirect,"manual");assert.equal(opts.headers["Content-Encoding"],"aes128gcm");assert.ok(opts.body.length>86);assert.match(opts.headers.Topic,/^[A-Za-z0-9_-]{32}$/);assert.ok(!opts.headers.Topic.includes("CHAT23"));return new Response(null,{status:201})},now});
 assert.equal(response,201);
});
test("provider allowlist, malformed keys and private destinations",async()=>{
 for(const url of ["http://fcm.googleapis.com/fcm/send/x","https://fcm.googleapis.com.evil.test/fcm/send/x","https://127.0.0.1/x","https://x:pass@fcm.googleapis.com/fcm/send/x","https://fcm.googleapis.com:8443/fcm/send/x","https://fcm.googleapis.com/not-push","https://evil.test/x"])assert.throws(()=>validateEndpoint(url),{status:400});
 for(const url of ["https://fcm.googleapis.com/wp/x","https://updates.push.services.mozilla.com/wpush/v2/x","https://web.push.apple.com/x","https://abc.notify.windows.com/w/?token=x"])assert.equal(validateEndpoint(url),url);
 await assert.rejects(validateSubscription({...subscription(),keys:{p256dh:"bad",auth:"bad"}}),{status:400});
 assert.deepEqual(await validateSubscription(subscription()),subscription());
});
test("quiet hours span midnight and validate timezone",()=>{
 const s=validateSettings({preview:false,quiet:{start:21*60,end:7*60,zone:"America/New_York"}});
 assert.equal(isQuiet(s,Date.parse("2026-12-06T03:00:00Z")),true);
 assert.equal(isQuiet(s,Date.parse("2026-12-06T13:00:00Z")),false);
 assert.throws(()=>validateSettings({quiet:{start:1,end:1,zone:"UTC"}}),{status:400});
 assert.throws(()=>validateSettings({quiet:{start:1,end:2,zone:"Invalid/Zone"}}),{status:400});
});
test("authenticated per-device subscriptions, privacy, sender exclusion, deduplication and revocation",async()=>{
 const f=await setup(),sub=subscription(),own=subscription("own"),op=(user,body)=>f.push.manage(user.token,body);
 await assert.rejects(f.push.manage("wrong",{op:"subscribe",subscription:sub}),{status:401});
 assert.equal((await op(f.guest,{op:"subscribe",subscription:sub})).enabled,true);
 await assert.rejects(op(f.host,{op:"status",endpoint:sub.endpoint}),{status:409});
 await op(f.host,{op:"subscribe",subscription:own,settings:{preview:true}});
 const sent=await message(f,f.host,"Private family message");
 await f.push.onChat(sent);await f.push.onChat(sent);
 assert.ok(f.storage.alarm);await f.push.alarm();
 assert.equal(f.sends.length,1);assert.equal(f.sends[0].s.endpoint,sub.endpoint);
 assert.equal(f.sends[0].p.title,"Arcade Chat");assert.equal(f.sends[0].p.body,"You have a new chat message.");
 assert.equal((await op(f.guest,{op:"status",endpoint:sub.endpoint})).status,"accepted");
 assert.equal(JSON.stringify(await f.model.state(f.host.token,new Set())).includes(sub.endpoint),false);
 const reply=await message(f,f.guest,"Hi Host");await f.push.onChat(reply);await f.push.alarm();
 assert.equal(f.sends.at(-1).p.body,"Hi Host");assert.match(f.sends.at(-1).p.title,/Guest/);
 await op(f.guest,{op:"test",endpoint:sub.endpoint});
 await assert.rejects(op(f.guest,{op:"test",endpoint:sub.endpoint}),{status:429});
 await op(f.guest,{op:"remove",endpoint:sub.endpoint});await f.push.alarm();assert.equal(f.sends.length,2);
 assert.equal((await op(f.guest,{op:"status",endpoint:sub.endpoint})).enabled,false);
});
test("bounded retries, expired subscription cleanup and member departure",async()=>{
 const f=await setup(),sub=subscription(),op=body=>f.push.manage(f.guest.token,body);
 await op({op:"subscribe",subscription:sub});await op({op:"test",endpoint:sub.endpoint});
 f.response(503);await f.push.alarm();assert.equal((await op({op:"status",endpoint:sub.endpoint})).status,"retrying");
 f.advance(15001);f.response(410);await f.push.alarm();assert.equal((await op({op:"status",endpoint:sub.endpoint})).enabled,false);
 await op({op:"subscribe",subscription:sub});await op({op:"test",endpoint:sub.endpoint});
 const kicked=await f.model.act(f.host.token,{type:"chat-kick",playerId:f.guest.playerId},new Set());
 await f.push.revoke(kicked);await f.push.alarm();assert.equal(f.sends.length,2);
 await assert.rejects(op({op:"status",endpoint:sub.endpoint}),{status:401});
});
test("stable VAPID identity is generated once and is not a subscription key",async()=>{
 const storage=new Storage(),push=new ChatPush({storage,blockConcurrencyWhile:f=>f()},null,null);
 const a=await push.keyPair(),b=await push.keyPair();assert.deepEqual(a,b);assert.equal(unb64(a.publicKey).length,65);assert.equal(a.privateJwk.crv,"P-256");
});
