// The Arcade shell uses a separate, hibernatable channel for named invitations.
// Its attachment intentionally has neither playerId nor side: these sockets
// cannot make game moves, receive game snapshots, or hold the controls.
const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const PUBLIC_SURFACES = new Set(['balloons','paint-lab','jigsaw','bug-squish','orb-slicer','music-maker','minesweeper','monster-dentist','firefighter-frenzy','dots']);
function send(socket, value) {
  try { socket.send(JSON.stringify(value)); } catch {}
}
function channels(state) {
  return state.getWebSockets('group').filter(s=>s.readyState===1 && s.deserializeAttachment()?.group);
}
function broadcastRoster(state, except) {
  const peers=channels(state).filter(s=>s!==except);
  const members=[...new Map(peers.map(s=>{
    const {id,name}=s.deserializeAttachment().group;
    return [id,{id,name}];
  })).values()];
  for (const peer of peers) send(peer,{type:'members',you:peer.deserializeAttachment().group.id,members});
}
export function closeParty(state,socket) {
  if(!socket.deserializeAttachment()?.group)return false;
  try{socket.close(1000,'Group closed');}catch{}
  broadcastRoster(state,socket);
  return true;
}
export function openParty(state,room,id,name,activity) {
  if (!id || !room || room.game==='chat')return new Response(null,{status:403});
  const pair=new WebSocketPair();
  const server=pair[1];
  server.serializeAttachment({group:{id,name,activity,opened:Date.now()}});
  state.acceptWebSocket(server,['group']);
  broadcastRoster(state);
  return new Response(null,{status:101,webSocket:pair[0]});
}
export function relayParty(state,socket,attachment,message,now=Date.now()){
  const group=attachment.group;
  if(!group || typeof message!=='string' || message.length>256)return;
  if(now-group.opened>=6*3600000){try{socket.close(1000,'Group expired');}catch{} return;}
  let data;
  try{data=JSON.parse(message);}catch{return;}
  let outgoing;
  if(data?.type==='invite' && CODE.test(String(data.code)) && typeof data.code==='string' &&
     typeof data.folder==='string' && /^[a-z0-9-]{1,40}$/.test(data.folder)){
    // A fast switch can create two different rooms within three seconds.
    // Suppress repeats per room, and limit the total number of new offers.
    const recent=(group.invites||[]).filter(entry=>now-entry.time<3000);
    if(recent.length>=3 || recent.some(entry=>entry.code===data.code))return;
    group.invites=[...recent,{time:now,code:data.code}];
    outgoing={type:'invite',from:group.name,code:data.code,folder:data.folder};
  }else if(data?.type==='tap' && PUBLIC_SURFACES.has(group.activity) &&
    [data.x,data.y].every(n=>Number.isInteger(n)&&n>=0&&n<=10000)){
    if(group.lastTap && now-group.lastTap<100)return;
    group.lastTap=now;
    outgoing={type:'tap',x:data.x,y:data.y,id:group.id};
  }else return;
  socket.serializeAttachment(attachment);
  for(const peer of channels(state))if(peer.deserializeAttachment().group.id!==group.id)send(peer,outgoing);
}
