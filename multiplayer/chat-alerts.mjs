// Open-Arcade Chat alerts. Never connects to a room's gameplay socket, and
// never fetches message content. This is not background Web Push.
export const CHAT_API="https://arcade-chess.jonathanjablon.workers.dev";
export const CHAT_ROOMS_KEY="arcadeChat_rooms_v2";
export const CHAT_SESSION_KEY="arcadeChat_session_v1";
export const CHAT_UNREAD_KEY="arcadeChat_unread_v1";
export const CHAT_ALERT_KEY="arcadeChat_alerts_v1";
export const CHAT_SOUND_KEY="arcadeChat_sound_v1";
const PUSH_KEY="arcadeChat_push_rooms_v1",INSTALL_KEY="arcadeChat_ios_install_tip_v1";
const CODE=/^[A-HJ-NP-Z2-9]{6}$/,POLL_MS=12000,RETRY_MS=30000,ROOM_BATCH=6;
const $=selector=>document.querySelector(selector);
const safe=(s,n=60)=>String(s??"").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/g," ").replace(/\s+/g," ").trim().slice(0,n);
const integer=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
function get(storage,key){try{return storage?.getItem(key)??null}catch{return null}}
function put(storage,key,value){try{storage?.setItem(key,value)}catch{}}
function parse(storage,key,fallback){try{return JSON.parse(get(storage,key)||"null")??fallback}catch{return fallback}}
function object(value){return !!value&&typeof value==="object"&&!Array.isArray(value)}
export function savedCloudRooms(storage){
  const rooms=parse(storage,CHAT_ROOMS_KEY,[]),last=parse(storage,CHAT_SESSION_KEY,null);
  const result=[],seen=new Set();
  for(const value of [...(Array.isArray(rooms)?rooms:[]),last]){
    if(!object(value)||value.transport!=="cloudflare"||!CODE.test(value.code||"")||typeof value.token!=="string"||value.token.length<21||value.token.length>512||seen.has(value.code))continue;
    seen.add(value.code);result.push({code:value.code,token:value.token,title:safe(value.title)||"Arcade Chat"});
  }
  return result;
}
export function validSummary(value,code){
  return object(value)&&value.ok===true&&value.code===code&&CODE.test(code)&&typeof value.playerId==="string"&&/^p_[A-Za-z0-9_-]{1,100}$/.test(value.playerId)&&typeof value.title==="string"&&integer(value.unread,100)&&integer(value.latestIncoming)&&integer(value.readThrough)&&integer(value.revision);
}
export function transitionUnread(previous,summary){
  const same=previous?.playerId===summary.playerId;
  if(same&&integer(previous.revision)&&previous.revision>summary.revision)return {record:previous,fresh:false};
  const seen=same&&integer(previous.seen)?previous.seen:0;
  const latest=Math.max(seen,summary.latestIncoming);
  return {record:{playerId:summary.playerId,unread:summary.unread,seen:latest,revision:summary.revision,title:safe(summary.title)||"Arcade Chat"},fresh:summary.unread>0&&summary.latestIncoming>Math.max(seen,summary.readThrough)};
}
export function readUnread(storage){
  const value=parse(storage,CHAT_UNREAD_KEY,{});
  if(!object(value))return {};
  return Object.fromEntries(Object.entries(value).filter(([code,r])=>CODE.test(code)&&object(r)&&typeof r.playerId==="string"&&integer(r.seen)&&integer(r.unread,100)).map(([code,r])=>[code,{playerId:r.playerId,seen:r.seen,unread:r.unread,revision:integer(r.revision)?r.revision:0,title:safe(r.title)||"Arcade Chat"}]));
}
export function iosInstallNeeded(win=globalThis.window,nav=globalThis.navigator){
  const ios=/iPad|iPhone|iPod/i.test(nav?.userAgent||"")||(nav?.platform==="MacIntel"&&Number(nav.maxTouchPoints)>1);
  if(!ios)return false;
  try{return !nav.standalone&&!win?.matchMedia?.("(display-mode: standalone)")?.matches}catch{return !nav?.standalone}
}
export function quietNow(settings,now=Date.now()){
  const q=settings?.quiet;if(!q||!integer(q.start,1439)||!integer(q.end,1439)||q.start===q.end||typeof q.zone!=="string")return false;
  try{
    const parts=new Intl.DateTimeFormat("en-US",{timeZone:q.zone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
    const min=Number(parts.find(p=>p.type==="hour").value)*60+Number(parts.find(p=>p.type==="minute").value);
    return q.start<q.end?min>=q.start&&min<q.end:min>=q.start||min<q.end;
  }catch{return false}
}
export function unreadLabel(value){return value>99?"99+":String(value)}
function element(tag,text,cls){const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node}

export class ArcadeChatAlerts{
  constructor(shell,{storage,fetcher=globalThis.fetch?.bind(globalThis),pollMs=POLL_MS,now=Date.now}={}){
    this.shell=shell;this.fetcher=fetcher;this.pollMs=pollMs;this.now=now;
    try{this.storage=storage??localStorage}catch{this.storage=null}
    this.records=readUnread(this.storage);this.cursor=0;this.started=false;this.controller=null;this.timer=null;this.bannerTimer=null;this.backoff=new Map();this.audio=null;this.lastPoll=0;this.installTipShown=false;this.lastChime=0;this.wasMonitoring=false;
    this.buildUi();
  }
  enabled(){return get(this.storage,CHAT_ALERT_KEY)!=="0"}
  soundEnabled(){return get(this.storage,CHAT_SOUND_KEY)!=="0"}
  online(){
    try{return this.enabled()&&!document.hidden&&navigator.onLine!==false&&!this.shell.session.snapshot().active&&location.protocol!=="file:"&&!window.ArcadeNative?.hasOfflineArchive?.()}
    catch{return false}
  }
  monitor(){return this.online()&&this.shell.currentItem?.folder!=="chat-room"}
  modalOpen(){return ["#nearbyDrawer","#pairOverlay","#arcadeSettingsOverlay"].some(sel=>{const n=$(sel);return n&&!n.hidden})}
  buildUi(){
    const settings=$("#arcadeSettingsOverlay .arcade-settings-list");
    const makeSetting=(title,help,id,click)=>{
      const row=element("div",null,"arcade-setting"),copy=element("div"),label=element("strong",title),note=element("small",help),button=element("button");
      button.id=id;button.type="button";button.addEventListener("click",click);copy.append(label,note);row.append(copy,button);settings?.append(row);return button
    };
    this.enableButton=makeSetting("Chat alerts while playing","Show unread counts and new message banners while Arcade is open. No Internet requests in Nearby or offline play.","chatAlertsSetting",()=>{
      put(this.storage,CHAT_ALERT_KEY,this.enabled()?"0":"1");this.contextChanged()
    });
    this.soundButton=makeSetting("Chat message sound","A short sound for incoming messages. Your browser may require a tap first.","chatAlertSoundSetting",()=>{
      put(this.storage,CHAT_SOUND_KEY,this.soundEnabled()?"0":"1");if(this.soundEnabled())this.unlockAudio();this.renderSettings()
    });
    if(iosInstallNeeded()){
      const guide=element("details",null,"arcade-setting chat-install-guide");guide.id="arcadeIOSInstallGuide";
      const summary=element("summary","iPhone and iPad: get alerts when Arcade is closed");
      const intro=element("p","While this browser is open, Arcade can show message banners. For Lock Screen alerts, install the web app once. No App Store is needed.");
      const steps=element("ol");for(const line of ["Open the Arcade home page in Safari.","Tap Share (the square with an up arrow). Choose Add to Home Screen. If it is missing, scroll through the Share menu.","Turn on Open as Web App if offered, then tap Add.","Launch Arcade using its new icon. Join your chat room, tap its bell, and enable background notifications."])steps.append(element("li",line));
      guide.append(summary,intro,steps,element("p","Requires iOS/iPadOS 16.4 or later. The installed app may have separate saved rooms, so keep your six-character room code handy. If your old nickname is in use, choose another."));settings?.append(guide);
    }
    this.banner=element("aside",null,"arcade-chat-banner");this.banner.id="arcadeChatBanner";this.banner.hidden=true;
    this.bannerCopy=element("div",null,"arcade-chat-banner-copy");this.bannerCopy.setAttribute("role","status");
    this.bannerTitle=element("strong");this.bannerText=element("span");this.bannerCopy.append(this.bannerTitle,this.bannerText);
    this.bannerOpen=element("button","Open Chat","arcade-chat-banner-action");this.bannerOpen.type="button";
    this.bannerClose=element("button","×","arcade-chat-banner-close");this.bannerClose.type="button";this.bannerClose.setAttribute("aria-label","Dismiss chat alert");
    this.bannerOpen.addEventListener("click",()=>this.bannerAction?.());
    this.bannerClose.addEventListener("click",()=>this.hideBanner());
    this.banner.append(this.bannerCopy,this.bannerOpen,this.bannerClose);document.body.append(this.banner);
    this.renderSettings();
  }
  renderSettings(){
    for(const [button,on,yes,no] of [[this.enableButton,this.enabled(),"Alerts on","Alerts off"],[this.soundButton,this.soundEnabled(),"Sound on","Muted"]]){
      if(!button)continue;button.textContent=on?yes:no;button.classList.toggle("on",on);button.setAttribute("aria-pressed",String(on))
    }
  }
  start(){
    if(this.started)return;this.started=true;
    if(typeof window.MutationObserver==="function"&&this.shell.grid){this.observer=new window.MutationObserver(()=>this.renderBadge());this.observer.observe(this.shell.grid,{childList:true})}
    const wake=()=>this.contextChanged();
    for(const type of ["arcade:game-opened","arcade:game-closed","online","offline","pageshow"])window.addEventListener(type,wake);
    window.addEventListener("storage",event=>{
      if(event.key===CHAT_UNREAD_KEY){this.records=readUnread(this.storage);this.renderBadge();return}
      if([null,CHAT_ROOMS_KEY,CHAT_SESSION_KEY,CHAT_ALERT_KEY,CHAT_SOUND_KEY,PUSH_KEY].includes(event.key))wake()
    });
    document.addEventListener("visibilitychange",wake);
    // Prime WebAudio only from a real user gesture. No autoplay prompt, looping
    // audio, hidden keepalive, or gesture interception.
    for(const event of ["pointerdown","keydown"])window.addEventListener(event,()=>this.unlockAudio(),{capture:true,passive:true});
    this.contextChanged()
  }
  roomList(){return savedCloudRooms(this.storage)}
  refreshRecords(){
    const allowed=new Set(this.roomList().map(s=>s.code));
    this.records=Object.fromEntries(Object.entries(readUnread(this.storage)).filter(([code])=>allowed.has(code)));
    return allowed
  }
  renderBadge(){
    const card=document.querySelector('.card[data-arcade-folder="chat-room"]');if(!card)return;
    const codes=new Set(this.roomList().map(s=>s.code));
    const total=this.enabled()?Object.entries(this.records).reduce((sum,[code,r])=>sum+(codes.has(code)?r.unread:0),0):0;
    let badge=card.querySelector(".chat-unread-badge");
    if(total){if(!badge){badge=element("span",null,"chat-unread-badge");badge.setAttribute("aria-hidden","true");card.append(badge)}badge.textContent=unreadLabel(total)}
    else badge?.remove();
    const base=(card.getAttribute("aria-label")||"Arcade Chat").replace(/, [\d+]+ unread messages?$/,"");
    card.setAttribute("aria-label",total?base+", "+unreadLabel(total)+" unread messages":base)
  }
  hideBanner(){clearTimeout(this.bannerTimer);this.banner.hidden=true;this.bannerAction=null;this.bannerKind=""}
  showBanner(title,text,action,label="Open Chat",kind="message",duration=7000){
    if(!this.monitor()||this.modalOpen())return false;
    this.bannerTitle.textContent=title;this.bannerText.textContent=text;this.bannerOpen.textContent=label;this.bannerAction=action;this.bannerKind=kind;this.banner.hidden=false;
    clearTimeout(this.bannerTimer);this.bannerTimer=setTimeout(()=>this.hideBanner(),duration);return true
  }
  refreshVisibility(){if(!this.monitor()||this.modalOpen())this.hideBanner()}
  contextChanged(){
    this.refreshRecords();this.renderSettings();this.renderBadge();this.refreshVisibility();
    if(!this.started)return;
    const allowed=this.monitor()&&this.roomList().length>0;
    const resumed=allowed&&!this.wasMonitoring;this.wasMonitoring=allowed;
    if(!allowed){clearTimeout(this.timer);this.timer=null;this.controller?.abort();return}
    if(this.controller||this.timer)return;
    // Unrelated session/storage events must not increase the request frequency.
    const wait=resumed?0:Math.max(0,this.pollMs-(this.now()-this.lastPoll));
    this.timer=setTimeout(()=>this.poll(),wait)
  }
  async fetchSummary(entry,signal){
    try{
      const response=await this.fetcher(CHAT_API+"/api/arcade/rooms/"+entry.code+"/chat-summary",{method:"GET",headers:{authorization:"Bearer "+entry.token},credentials:"omit",cache:"no-store",redirect:"error",signal});
      if([401,403,404,409,410].includes(response.status))return {entry,inactive:true};
      if(!response.ok)return {entry,error:true};
      const value=await response.json();return validSummary(value,entry.code)?{entry,value}:{entry,error:true}
    }catch{return {entry,error:true}}
  }
  async poll(){
    clearTimeout(this.timer);this.timer=null;
    if(this.controller||!this.monitor())return;
    const rooms=this.roomList(),now=this.now();
    if(!rooms.length)return;
    const eligible=rooms.filter(s=>{const b=this.backoff.get(s.code);return !b||b.token!==s.token||b.until<=now});
    const batch=[];
    for(let i=0;i<Math.min(ROOM_BATCH,eligible.length);i++)batch.push(eligible[(this.cursor+i)%eligible.length]);
    this.cursor=eligible.length?(this.cursor+batch.length)%eligible.length:0;
    if(!batch.length){this.timer=setTimeout(()=>this.poll(),this.pollMs);this.maybeInstallTip();return}
    const controller=new AbortController();this.controller=controller;this.lastPoll=now;
    const timeout=setTimeout(()=>controller.abort(),7000);
    let hadError=false;
    try{
      const results=await Promise.all(batch.map(entry=>this.fetchSummary(entry,controller.signal)));
      if(controller.signal.aborted||!this.monitor()){hadError=controller.signal.aborted&&this.monitor();return}
      const current=new Map(this.roomList().map(r=>[r.code,r])),records=readUnread(this.storage),fresh=[];
      for(const code of Object.keys(records))if(!current.has(code))delete records[code];
      const push=parse(this.storage,PUSH_KEY,{});
      for(const result of results){
        const {entry,value}=result;if(current.get(entry.code)?.token!==entry.token)continue;
        if(result.inactive){delete records[entry.code];this.backoff.set(entry.code,{token:entry.token,until:this.now()+300000});continue}
        if(result.error){hadError=true;continue}
        this.backoff.delete(entry.code);
        const previous=records[entry.code],next=transitionUnread(previous,value);
        // While a modal is open, retain the older alert watermark so closing
        // the modal can surface the unread message on the next check.
        if(next.fresh&&this.modalOpen()&&!quietNow(push?.[entry.code]?.settings,this.now()))next.record.seen=previous?.playerId===value.playerId?previous.seen:0;
        records[entry.code]=next.record;
        if(next.fresh&&!quietNow(push?.[entry.code]?.settings,this.now()))fresh.push({code:entry.code,...next.record,push:push?.[entry.code]?.enabled===true})
      }
      // Store only counts, a per-member sequence watermark and a room title.
      // Read the shared store just before writing to avoid tab replay.
      this.records=records;put(this.storage,CHAT_UNREAD_KEY,JSON.stringify(records));this.renderBadge();
      if(fresh.length){
        const selected=fresh[0],count=fresh.reduce((sum,r)=>sum+r.unread,0);
        const text=fresh.length===1?(selected.unread===1?"1 unread message":unreadLabel(selected.unread)+" unread messages")+" in "+selected.title:unreadLabel(count)+" unread messages in "+fresh.length+" rooms";
        if(this.showBanner("New Arcade Chat message",text,()=>this.openRoom(selected.code))&&fresh.some(r=>!r.push||globalThis.Notification?.permission!=="granted"))this.chime()
      }else this.maybeInstallTip()
    }finally{
      clearTimeout(timeout);if(this.controller===controller)this.controller=null;
      if(this.monitor()&&this.roomList().length)this.timer=setTimeout(()=>this.poll(),hadError?Math.max(RETRY_MS,this.pollMs):this.pollMs)
    }
  }
  maybeInstallTip(){
    if(this.installTipShown||!iosInstallNeeded()||get(this.storage,INSTALL_KEY)==="1"||this.shell.currentItem||!this.roomList().length||!this.banner.hidden)return;
    if(this.showBanner("Get iPhone alerts","Install Arcade from Safari's Share menu for notifications when it is closed.",()=>{
      this.hideBanner();this.shell.openSettings();const guide=$("#arcadeIOSInstallGuide");if(guide){guide.open=true;guide.scrollIntoView({block:"nearest"})}
    },"How to install","install",11000)){
      this.installTipShown=true;put(this.storage,INSTALL_KEY,"1")
    }
  }
  openRoom(code){
    if(!this.roomList().some(r=>r.code===code)||!this.monitor())return;
    if(this.shell.currentItem&&!confirm("Open Arcade Chat now? This will close the current activity."))return;
    this.hideBanner();this.shell.openGame("chat-room",code,{resumeChat:true})
  }
  unlockAudio(){
    if(!this.soundEnabled()||!this.enabled()||!this.roomList().length)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      if(!this.audio||this.audio.state==="closed")this.audio=new Audio();
      if(this.audio.state!=="running")this.audio.resume().catch(()=>{})
    }catch{}
  }
  chime(){
    if(!this.soundEnabled()||!this.audio||this.audio.state!=="running"||this.now()-this.lastChime<1000)return;
    this.lastChime=this.now();
    try{const ctx=this.audio,now=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="sine";osc.frequency.setValueAtTime(660,now);osc.frequency.exponentialRampToValueAtTime(880,now+.12);
      gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.11,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.20);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+.22);
      osc.onended=()=>{osc.disconnect();gain.disconnect()}
    }catch{}
  }
}
