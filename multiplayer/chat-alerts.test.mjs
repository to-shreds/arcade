import test from "node:test";
import assert from "node:assert/strict";
import {ArcadeChatAlerts,CHAT_ROOMS_KEY,CHAT_SESSION_KEY,CHAT_UNREAD_KEY,savedCloudRooms,validSummary,transitionUnread,readUnread,quietNow,iosInstallNeeded,unreadLabel} from "./chat-alerts.mjs";
const storage=value=>({getItem:key=>value[key]??null});
const token="x".repeat(40);
const base={ok:true,code:"CHAT23",playerId:"p_abc",title:"Family",unread:2,latestIncoming:8,readThrough:3,revision:10};
test("only explicit Internet Chat memberships are used; duplicates and malformed tokens are excluded",()=>{
 const rooms=[{code:"CHAT23",transport:"cloudflare",token,title:"Family"},{code:"CHAT23",transport:"cloudflare",token},{code:"CHAT24",transport:"nearby",token},{code:"CHAT25",token},{code:"CHAT26",transport:"cloudflare",token:"bad"},{code:"<bad>",transport:"cloudflare",token}];
 const last={code:"CHAT27",transport:"cloudflare",token};
 assert.deepEqual(savedCloudRooms(storage({[CHAT_ROOMS_KEY]:JSON.stringify(rooms),[CHAT_SESSION_KEY]:JSON.stringify(last)})),[{code:"CHAT23",token,title:"Family"},{code:"CHAT27",token,title:"Arcade Chat"}]);
 assert.deepEqual(savedCloudRooms(storage({[CHAT_ROOMS_KEY]:"malformed"})),[]);
});
test("unread alerts do not replay on reconnect, reads, deletes or an older response; new membership is separate",()=>{
 assert.equal(validSummary(base,"CHAT23"),true);assert.equal(validSummary({...base,unread:101},"CHAT23"),false);assert.equal(validSummary({...base,code:"CHAT24"},"CHAT23"),false);
 let a=transitionUnread(null,base);assert.equal(a.fresh,true);assert.equal(a.record.unread,2);
 let b=transitionUnread(a.record,base);assert.equal(b.fresh,false);
 let c=transitionUnread(b.record,{...base,unread:0,readThrough:8,revision:11});assert.equal(c.fresh,false);assert.equal(c.record.unread,0);
 assert.deepEqual(transitionUnread(c.record,base),{record:c.record,fresh:false});
 let d=transitionUnread(c.record,{...base,unread:1,latestIncoming:12,readThrough:8,revision:12});assert.equal(d.fresh,true);
 let e=transitionUnread(d.record,{...base,unread:0,latestIncoming:8,readThrough:8,revision:13});assert.equal(e.fresh,false);assert.equal(e.record.seen,12);
 assert.equal(transitionUnread(e.record,{...base,playerId:"p_other",revision:14}).fresh,true);
 assert.equal(transitionUnread(null,{...base,unread:0,readThrough:8}).fresh,false);
});
test("stored records are bounded and contain only safe counters/room title",()=>{
 const r=readUnread(storage({[CHAT_UNREAD_KEY]:JSON.stringify({CHAT23:{playerId:"p_a",seen:4,unread:2,revision:9,title:"<Family>\\u202E",token,body:"secret"},CHAT24:{unread:-2},evil:{unread:2}})}));
 assert.deepEqual(Object.keys(r),["CHAT23"]);assert.equal(r.CHAT23.token,undefined);assert.equal(r.CHAT23.body,undefined);assert.doesNotMatch(r.CHAT23.title,/[<>]/);
 assert.equal(unreadLabel(100),"99+");assert.equal(unreadLabel(2),"2")
});
test("iPhone/iPad regular browser detection distinguishes standalone and ordinary Mac",()=>{
 const browser={matchMedia:()=>({matches:false})},app={matchMedia:()=>({matches:true})};
 assert.equal(iosInstallNeeded(browser,{userAgent:"iPhone",platform:"iPhone"}),true);
 assert.equal(iosInstallNeeded(app,{userAgent:"iPhone"}),false);
 assert.equal(iosInstallNeeded(browser,{userAgent:"Macintosh",platform:"MacIntel",maxTouchPoints:5}),true);
 assert.equal(iosInstallNeeded(browser,{userAgent:"Macintosh",platform:"MacIntel",maxTouchPoints:0}),false);
 assert.equal(iosInstallNeeded(browser,{userAgent:"iPad",standalone:true}),false);
});
test("quiet hours and foreground-only monitoring gate",()=>{
 const q={quiet:{start:21*60,end:7*60,zone:"America/New_York"}};
 assert.equal(quietNow(q,Date.parse("2026-12-06T03:00:00Z")),true);assert.equal(quietNow(q,Date.parse("2026-12-06T13:00:00Z")),false);
 assert.equal(quietNow({quiet:{start:1,end:2,zone:"Not/AZone"}},0),false);
 const before=Object.fromEntries(["window","document","location","navigator"].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 try{
  Object.defineProperties(globalThis,{window:{configurable:true,value:{}},document:{configurable:true,value:{hidden:false}},location:{configurable:true,value:{protocol:"https:"}},navigator:{configurable:true,value:{onLine:true}}});
  let nearby=false,enabled=true;const self={enabled:()=>enabled,shell:{session:{snapshot:()=>({active:nearby})},currentItem:null}};
  self.online=()=>ArcadeChatAlerts.prototype.online.call(self);
  assert.equal(ArcadeChatAlerts.prototype.monitor.call(self),true);
  self.shell.currentItem={folder:"chat-room"};assert.equal(ArcadeChatAlerts.prototype.monitor.call(self),false);self.shell.currentItem={folder:"memory"};
  nearby=true;assert.equal(self.online(),false);nearby=false;
  globalThis.document.hidden=true;assert.equal(self.online(),false);globalThis.document.hidden=false;
  globalThis.navigator.onLine=false;assert.equal(self.online(),false);globalThis.navigator.onLine=true;
  globalThis.window.ArcadeNative={hasOfflineArchive:()=>true};assert.equal(self.online(),false);delete globalThis.window.ArcadeNative;
  enabled=false;assert.equal(self.online(),false)
 }finally{for(const [key,descriptor] of Object.entries(before)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}}
});
