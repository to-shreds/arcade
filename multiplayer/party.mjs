import { renderQrToCanvas } from './qr.mjs';
import { sillyName, MEMBER_COLORS } from './arcade-shell-core.mjs';

const STORAGE='arcade.playTogether.v1';
const CODE=/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const TTL=6*60*60*1000;
// Only map game surfaces that are visible to every participant. Never mirror
// raw screen taps, private hands, setup, notes, messages, or secret boards.
const surfaces={
  balloons:'#c-bal','bug-squish':'#gameCanvas','firefighter-frenzy':'#gameCanvas',
  'monster-dentist':'#gameCanvas','orb-slicer':'#orb-canvas','paint-lab':'#paintCanvas',
  jigsaw:'#boardInner',minesweeper:'[data-team-cell]', 'music-maker':'.pads .pad', dots:'#c'
};
const createControls={
  memory:['#memoryOnlineCreate','#memoryOnlineName','#memoryOnlineLeave'],
  chess:['#onlineCreateBtn',null,null],
  checkers:['#ck-online-create','#ck-online-name','#ck-online-leave'],
  dots:['#dotsOnlineCreate','#dotsOnlineName','#dotsOnlineLeave'],
  'tic-tac-toe':['[onclick*="TicTacToe.createOnline"]','#ttt-online-name','[onclick*="TicTacToe.leaveOnline"]'],
  monopoly:['#createOnlineBtn','#onlineName','#leaveOnlineBtn'],
  sorry:['#createOnlineBtn','#onlineName','#leaveRoomBtn'],
  'guess-who':['#create','#nickname','#leave'],
  upwords:['#create','#nickname','#leave'],
  tanks:['#create','#nickname','#leave']
};
function element(tag,text,cls){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function button(text,fn,cls=''){
  const b=element('button',text,cls);b.type='button';b.onclick=fn;return b;
}
function compatible(item){return item?.onlineMode==='shared'||Object.hasOwn(createControls,item?.folder||'');}
function surfaceRect(doc,folder){
  const selector=surfaces[folder];
  if(!selector)return null;
  const el=doc.querySelector(selector);
  if(!el)return null;
  const area=['minesweeper','music-maker'].includes(folder)?el.parentElement:el;
  const bounds=area.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return null;
  if(area.tagName!=='CANVAS')return bounds;
  const i=[...doc.querySelectorAll('canvas')].indexOf(area);
  const img=doc.querySelectorAll('img[data-shared-canvas]')[i];
  if(!img?.naturalWidth||img.hidden)return bounds;
  const scale=Math.min(bounds.width/img.naturalWidth,bounds.height/img.naturalHeight);
  const width=img.naturalWidth*scale,height=img.naturalHeight*scale;
  return {width,height,left:bounds.left+(bounds.width-width)/2,top:bounds.top+(bounds.height-height)/2};
}
function seat(value,shell){
  return value && CODE.test(value.code) && typeof value.token==='string' && value.token.length>=16 &&
    value.token.length<=256 && ['chess','arcade'].includes(value.kind) &&
    value.expires>Date.now() && compatible(shell._item(value.folder));
}
function initialName(){try{return localStorage.getItem('arcade.partyNickname')||sillyName();}catch{return sillyName();}}
export class PlayTogether {
  constructor(shell){
    this.shell=shell;
    this.channels=new Map();
    this.name=initialName();
    this.tab=button('',()=>this.open(),'partyTab');
    this.tab.id='partyTab';
    this.tab.setAttribute('aria-label','Play Together');
    this.tab.title='Play Together';
    this.tab.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="9" cy="7" r="4"/><circle cx="18" cy="8" r="3"/><path d="M1 20a8 8 0 0 1 16 0Zm17 0q0-5-4-8 9-2 9 8Z"/></svg>';
    this.tab.hidden=true;
    this.tab.append(element('b','Invite group'));
    document.getElementById('shellGameLayer').append(this.tab);
    this.dialog=element('dialog',null,'partySheet');
    this.dialog.setAttribute('aria-label','Play Together');
    document.body.append(this.dialog);
    this.dialog.addEventListener('click',e=>{if(e.target===this.dialog)this.dismiss();});
    this.card=element('section');
    this.dialog.append(this.card);
  }
  start(){
    let resuming=false;
    try{
      const stored=JSON.parse(localStorage.getItem(STORAGE));
      if(seat(stored?.anchor,this.shell)){
        this.anchor=stored.anchor;
        this.latest=seat(stored.latest,this.shell)?stored.latest:stored.anchor;
      }
      this.refreshConnections();
      this.changed();
      const url=new URL(location.href);
      if(this.latest && stored.playing && !this.offline() && !url.searchParams.has('join') &&
         (!url.searchParams.has('room')||url.searchParams.get('room')===this.latest.code) &&
         (!url.searchParams.has('game')||url.searchParams.get('game')===this.latest.folder) && !url.hash){
        resuming=true;
        this.play(this.latest.code);
      }
    }catch{}
    window.addEventListener('pagehide',()=>this.disconnect());
    window.addEventListener('pageshow',()=>this.refreshConnections());
    window.addEventListener('online',()=>this.refreshConnections());
    window.addEventListener('offline',()=>this.disconnect());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.refreshConnections();});
    setInterval(()=>{if(this.anchor||this.latest)this.refreshConnections();},60000);
    return resuming;
  }
  offline(){return this.shell.session.snapshot().active || navigator.onLine===false || window.ArcadeNative?.isOffline?.()===true;}
  changed(){
    try{
      if(this.anchor)localStorage.setItem(STORAGE,JSON.stringify({anchor:this.anchor,latest:this.latest,playing:!!this.current&&!this.current.nearby}));
      else localStorage.removeItem(STORAGE);
    }catch{}
    window.dispatchEvent(new window.CustomEvent('arcade:party',{detail:{active:!!this.anchor}}));
    this.tab.classList.toggle('joined',!!this.current);
    this.updateInvite();
  }
  updateInvite(){
    const item=this.shell.currentItem;
    const canInvite=item&&!this.current&&this.anchor?.created&&this.anchor.folder!==item.folder&&
      !this.shell.currentRoomCode&&!this.offline()&&this.channels.get(this.anchor.code)?.members.length>1;
    this.tab.classList.toggle('offerGroup',!!canInvite);
    this.tab.title=canInvite?'Invite group to '+item.title:'Play Together';
    this.tab.setAttribute('aria-label',this.tab.title);
    for(const b of this.inline || []){
      b.title=this.tab.title;b.setAttribute('aria-label',b.title);
      b.style.color=canInvite||this.current?'#ffda57':'white';
    }
  }
  disconnect(){
    for(const value of this.channels.values()){clearTimeout(value.timer);try{value.ws?.close();}catch{}}
    this.channels.clear();
  }
  refreshConnections(){
    if(this.anchor?.expires<Date.now()){
      this.anchor=this.latest?.expires>Date.now()?this.latest:null;
      this.changed();
    }
    if(this.latest?.expires<Date.now()){this.latest=null;this.changed();}
    if(this.offline()){this.disconnect();this.invite?.remove();this.offerCode=null;this.updateInvite();return;}
    const keep=[this.anchor,this.latest].filter(s=>seat(s,this.shell));
    for(const [code,v] of this.channels){
      if(keep.some(s=>s.code===code))continue;
      this.channels.delete(code);clearTimeout(v.timer);try{v.ws?.close();}catch{}
    }
    for(const room of keep)if(!this.channels.has(room.code)){
      const conn={room,members:[],attempts:0};
      this.channels.set(room.code,conn);
      this.connect(conn);
    }
  }
  connect(conn){
    const {room}=conn;
    if(this.channels.get(room.code)!==conn||this.offline())return;
    const host=window.ArcadeMultiplayer?.workerOrigin;
    if(!host || !window.WebSocket)return;
    const url=new URL('/api/party/'+room.kind+'/'+room.code+'/ws',host);
    url.protocol='wss:';
    url.searchParams.set('token',room.token);
    let ws;
    try{ws=conn.ws=new WebSocket(url.href);}catch{return;}
    ws.onmessage=event=>{
      if(this.channels.get(room.code)!==conn||conn.ws!==ws)return;
      let msg;try{msg=JSON.parse(event.data);}catch{return;}
      if(msg.type==='members'){
        conn.members=msg.members;conn.you=msg.you;conn.attempts=0;
        this.updateInvite();this.paintRoster();
      }else if(msg.type==='invite'&&CODE.test(msg.code)&&msg.code!==this.current?.code){
        this.offer(msg);
      }else if(msg.type==='tap'&&room.code===this.current?.code){
        this.ripple(msg.x,msg.y,conn.members.findIndex(m=>m.id===msg.id));
      }
    };
    ws.onclose=e=>{
      if(this.channels.get(room.code)!==conn||conn.ws!==ws)return;
      conn.members=[];this.paintRoster();
      if(e.code===1008||conn.attempts>=6)return;
      conn.timer=setTimeout(()=>this.connect(conn),Math.min(60000,1000*2**conn.attempts++));
    };
  }
  send(code,data){
    const ws=this.channels.get(code)?.ws;
    if(ws?.readyState!==1)return false;
    try{ws.send(JSON.stringify(data));return true;}catch{return false;}
  }
  async play(code){
    this.dismiss();
    try{
      const { joinByCode }=await import('./join.mjs');
      await joinByCode(code,{name:this.name});
    }catch(e){this.shell.toast(e.message||'Could not open the room.');}
    finally{this.accepting=null;}
  }
  offer(msg){
    const item=this.shell._item(msg.folder);
    if(!compatible(item)||this.offline()||this.offerCode===msg.code||this.accepting===msg.code)return;
    this.offerCode=msg.code;
    this.invite?.remove();
    const bar=this.invite=element('div',null,'partyInvite');
    bar.setAttribute('role','status');
    const hide=()=>{bar.remove();if(this.invite===bar)this.offerCode=null;};
    bar.append(element('b',msg.from+' wants to play '+item.title+'.'),
      button('Play',()=>{this.accepting=msg.code;hide();this.play(msg.code);},'partyStart'),
      button('Stay here',hide));
    document.body.append(bar);
    setTimeout(hide,45000);
  }
  roomEvent(win,d){
    if(win!==document.getElementById('shellGameFrame')?.contentWindow||!CODE.test(d?.code))return;
    const item=this.shell.currentItem;
    if(!compatible(item))return;
    if(d.event==='left'&&this.current?.code===d.code){
      this.current=null;
      if(this.latest?.code===d.code)this.latest=null;
      if(this.anchor?.code===d.code)this.anchor=this.latest;
      this.changed();this.refreshConnections();this.dismiss();return;
    }
    if(d.event==='roster'&&this.current?.code===d.code){
      this.roster=d.members;this.paintRoster();return;
    }
    if(d.event!=='joined')return;
    const room={code:d.code,created:d.created,token:d.token,kind:d.kind,folder:item.folder,expires:Date.now()+TTL,nearby:d.transport==='nearby'};
    if(!seat(room,this.shell))return;
    this.current=room;
    this.roster=null;
    if(!room.nearby){
      if(item.folder!=='chess'&&d.name)this.name=d.name;
      if(!this.anchor || (!d.created && ![this.accepting,this.latest?.code,this.anchor?.code].includes(room.code)))this.anchor=room;
      this.latest=room;
      this.refreshConnections();
      if(d.created && this.anchor.code!==room.code){
        this.send(this.anchor.code,{type:'invite',code:room.code,folder:room.folder});
      }
    }
    this.changed();
    if(this.dialog.open)this.open();
  }
  attached(frame,item){
    if(!frame.isConnected || frame!==document.getElementById('shellGameFrame')||!compatible(item))return;
    this.frame=frame;
    // These two games have their own instructions. Use their existing
    // button rows so a floating tab never intercepts a pawn or a shot.
    const doc=frame.contentDocument;
    const slots=item.folder==='sorry'?['#setupOverlay .panel-title','#topbar .top-actions']:
      item.folder==='tanks'?['#setup h1','.arcade-top .arcade-actions']:[];
    this.inline=[];
    for(const selector of slots){
      const row=doc.querySelector(selector);
      if(!row)continue;
      const b=doc.createElement('button');
      b.type='button';b.dataset.partyEntry='';
      b.style.cssText='display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;flex:none;box-sizing:border-box;width:34px;height:32px;min-height:0;padding:0;border:1px solid #ffffff55;border-radius:9px;background:#1b2b41;touch-action:manipulation';
      b.append(this.tab.querySelector('svg').cloneNode(true));
      b.onclick=e=>{e.stopPropagation();this.open();};
      if(selector===slots[0]){ b.style.marginLeft='8px';row.append(b); }
      else row.prepend(b);
      this.inline.push(b);
    }
    this.tab.hidden=!!this.inline.length;this.updateInvite();
    if(this.inline.length)return;
    this.stripWatcher?.disconnect();
    const strip=document.getElementById('nextStep');
    if(strip){
      this.stripWatcher=new MutationObserver(()=>this.positionTab());
      this.stripWatcher.observe(strip,{attributes:true,attributeFilter:['hidden']});
    }
    this.positionTab();
    this.resize=()=>{clearTimeout(this.layout);this.layout=setTimeout(()=>this.positionTab(),150);};
    window.addEventListener('resize',this.resize);
    this.layout=setTimeout(()=>this.positionTab(),850);
    if(surfaces[item.folder]){
      frame.contentDocument.addEventListener('pointerdown',e=>{
        if(!e.isTrusted||!this.current||!e.target.closest?.(surfaces[item.folder]))return;
        const bounds=surfaceRect(frame.contentDocument,item.folder);
        if(!bounds)return;
        const x=Math.round((e.clientX-bounds.left)*10000/bounds.width);
        const y=Math.round((e.clientY-bounds.top)*10000/bounds.height);
        if(x<0||x>10000||y<0||y>10000)return;
        const conn=this.channels.get(this.current.code);
        this.ripple(x,y,conn?.members.findIndex(m=>m.id===conn.you)??0);
        this.send(this.current.code,{type:'tap',x,y});
      },{capture:true,passive:true});
    }
  }
  positionTab(){
    const doc=this.frame?.contentDocument;if(!doc)return;
    const strip=document.getElementById('nextStep');
    if(strip&&!strip.hidden){
      if(this.tab.parentNode!==strip)strip.insertBefore(this.tab,strip.lastElementChild);
      this.tab.style.cssText='position:static';
      return;
    }
    if(this.tab.parentNode!==this.frame.parentElement)this.frame.parentElement.append(this.tab);
    this.tab.style.cssText='';
    const w=this.frame.clientWidth,h=this.frame.clientHeight;
    const blocked=[...doc.querySelectorAll('button,input,select,a,textarea,[role="button"],[role="status"],h1,h2,label')].map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
    for(const side of ['right','left']){
      for(const pct of [48,37,65,24,74,17,83,9]){
        const top=h*pct/100-21;
        if(top<2||top+44>h)continue;
        if(blocked.some(r=>r.bottom>top && r.top<top+44 && (side==='right'?r.right>w-30:r.left<30)))continue;
        this.tab.style.top=top+'px';this.tab.style.left=side==='right'?'auto':'0';this.tab.style.right=side==='right'?'0':'auto';
        return;
      }
    }
  }
  ripple(x,y,seatIndex){
    if(!this.frame||!this.current)return;
    const r=surfaceRect(this.frame.contentDocument,this.current.folder);
    if(!r)return;
    const ring=element('span',null,'partyRipple');
    ring.style.color=MEMBER_COLORS[Math.max(0,seatIndex)%MEMBER_COLORS.length];
    ring.style.left=(r.left+r.width*x/10000)+'px';ring.style.top=(r.top+r.height*y/10000)+'px';
    ring.style.top=(parseFloat(ring.style.top)+this.frame.offsetTop)+"px";
    this.frame.parentNode.append(ring);setTimeout(()=>ring.remove(),520);
  }
  detached(){
    this.inline=[];
    this.stripWatcher?.disconnect();this.tab.hidden=true;this.frame=null;this.current=null;this.roster=null;
    window.removeEventListener('resize',this.resize);clearTimeout(this.layout);
    this.dismiss();this.changed();
  }
  dismiss(){
    if(!this.dialog.open)return false;
    this.dialog.close();this.list=null;return true;
  }
  paintRoster(){
    if(!this.dialog.open||!this.list)return;
    const s=this.current||this.latest||this.anchor;
    const channel=s&&this.channels.get(s.code);
    const others=channel?.members||[];
    const entries=(this.current?this.roster:[])?.map(m=>({...m,connected:m.connected||others.some(x=>m.id===x.id)}))||others.map(m=>({...m,connected:true}));
    this.list.replaceChildren();
    for(const [i,m] of entries.entries()){
      const row=element('li',m.name+(m.id===channel?.you?' · You':'')+(m.connected?'':' · offline'));
      row.style.setProperty('--dot',m.connected?MEMBER_COLORS[i%MEMBER_COLORS.length]:'#848998');
      this.list.append(row);
    }
    if(!entries.length)this.list.append(element('li',this.name+' · You'));
  }
  open(){
    const item=this.shell.currentItem;
    const s=item?this.current:(this.offline()?null:this.latest||this.anchor);
    const card=this.card;
    card.replaceChildren();
    const head=element('header');
    head.append(element('strong','Play Together'),button('Close',()=>this.dismiss()));
    card.append(head);
    const status=element('p',null,'partyStatus');
    status.setAttribute('role','status');
    if(s){
      const code=element('strong',s.code,'partyCode');
      card.append(element('p',this.shell._item(s.folder)?.title+' · Room code'),code);
      const buttons=element('div',null,'partyRow');
      if(!s.nearby){
        const url='https://toshreds.com/arcade/'+s.code;
        const qr=element('canvas');qr.hidden=true;qr.setAttribute('aria-label','Scan to join this room');
        const field=element('input');field.hidden=true;field.readOnly=true;field.value=url;field.setAttribute('aria-label','Invitation link');
        buttons.append(button('Copy Link',async()=>{
          try{await navigator.clipboard.writeText(url);status.textContent='Link copied.';}
          catch{field.hidden=false;field.focus();field.select();status.textContent='Copy the selected link.';}
        }),button('Show QR Code',async e=>{
          const b=e.currentTarget;
          qr.hidden=!qr.hidden;b.textContent=qr.hidden?'Show QR Code':'Hide QR Code';
          if(!qr.hidden)try{await renderQrToCanvas(url,qr);}catch{qr.hidden=true;status.textContent='Could not draw the code. Use Copy Link.';}
        }));
        card.append(buttons,field,qr);
      }else card.append(element('p','Enter this code on another connected Nearby device.'));
      this.list=element('ul');card.append(this.list);
      if(!item)card.append(button('Return to game',()=>this.play(s.code),'partyStart'));
      if(item&&this.anchor&&this.anchor.code!==s.code&&!s.nearby){
        card.append(button('Invite group',()=>{
          status.textContent=this.send(this.anchor.code,{type:'invite',folder:s.folder,code:s.code})?'Invitation sent.':'Reconnect your group to invite them.';
        }));
      }
      if(item)card.append(button('Leave Room',async()=>{
        const win=this.frame.contentWindow;
        try{
          if(s.folder==='chess'){this.dismiss();await win.leaveArcadeChessRoom();return;}
          if(win.ArcadeSharedActivity){await win.ArcadeSharedActivity.leave();this.dismiss();return;}
          const leave=win.document.querySelector(createControls[s.folder]?.[2]||'#onlineDisconnectBtn');
          if(!leave||leave.disabled){status.textContent='Use the game menu to leave this room.';return;}
          this.dismiss();leave.click();
        }catch{status.textContent='Could not leave. Try again.';}
      }));
      if(this.anchor&&!s.nearby)card.append(button('Leave group',()=>{
        this.anchor=null;this.latest=null;this.disconnect();this.changed();this.dismiss();this.invite?.remove();
        this.shell.toast('Group invitations stopped. Your game seat is still saved.');
      }));
    }else if(compatible(item)&&this.frame){
      const input=element('input');input.maxLength=20;input.autocomplete='nickname';
      input.placeholder='Your name';input.setAttribute('aria-label','Your name');
      const nearby=this.shell.session.snapshot().active;
      input.value=nearby?this.frame.contentWindow.ArcadeMultiplayer?.getIdentity?.()?.nickname||this.name:this.name;
      input.readOnly=nearby;
      const start=button(this.tab.classList.contains('offerGroup')?'Invite group to '+item.title:item.onlineMode==='shared'?'Share this activity':'Create match',async()=>{
        const win=this.frame.contentWindow, name=input.value.trim();
        if(!name&&item.folder!=='chess'){input.focus();return;}
        start.disabled=true;
        try{
          if(name&&!nearby){this.name=name;try{localStorage.setItem('arcade.partyNickname',name);}catch{}}
          if(item.onlineMode==='shared'){
            await win.ArcadeSharedActivity.create({username:name});
            if(this.current&&this.dialog.open)this.open();
          }else{
            const [selector,field]=createControls[item.folder];
            const control=win.document.querySelector(selector);
            if(!control||control.disabled)throw Error('Open multiplayer in the game menu to create a room.');
            if(field)win.document.querySelector(field).value=name;
            win.addEventListener('arcade:join-error',event=>{status.textContent=event.detail.error;},{once:true});
            control.click();
            setTimeout(()=>{if(!this.current)start.disabled=false;},2500);
          }
        }catch(e){status.textContent=e.message;start.disabled=false;}
      },'partyStart');
      card.append(element('p',item.onlineMode==='shared'?'Invite someone to play '+item.title+' with you.':'Start a new online match of '+item.title+'.'));
      if(item.folder!=='chess')card.append(input);
      if(this.anchor&&!nearby)card.append(element('p','Your group will get a Play or Stay here invitation.'));
      card.append(start);
      input.onkeydown=e=>{if(e.key==='Enter')start.click();};
    }else card.append(element('p','Open a multiplayer game to invite someone.'));
    card.append(status);
    if(!this.dialog.open)this.dialog.showModal();
    this.paintRoster();
  }
}
