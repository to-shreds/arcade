import { initPlayGuide } from './play-guide.js';
import { nextSeat, createGame, applyAction, validateGame, cpuLevel, moveDestination, groundAt, WIDTH, HEIGHT, TANK_WIDTH } from './engine.js';
import { terrainAtTick } from './terrain-rules.js';
import { WEAPONS, weaponById, damageCard } from './weapons.js';
import { drawBattle, tankSvg, weaponSvg, terrainSummary, terrainPreviewSvg, tankImpactAtTick } from './graphics.js';
import { playbackClock } from './playback.js';
import { groundFrame, flightTrack, playbackFrame } from './camera.js';
import { initBattleView, initBattleHud } from './battle-view.js';
import { openingSuggestion, planSoloTurn } from './solo.js';

const $ = id => document.getElementById(id);
const mp = window.ArcadeMultiplayer, save = window.ArcadeSave;
const ROOT = `${mp?.workerOrigin || 'https://arcade-chess.jonathanjablon.workers.dev'}/api/arcade/rooms`;
const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} _.'-]{0,23}$/u;
const clone = value => JSON.parse(JSON.stringify(value));
const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const initialAims = game => (game?.tanks || [{},{}]).map((t,seat)=>({angle:(t.team??seat)?135:45,power:55,weaponId:game?.tanks[seat].inventory[0]||null,moveLength:5}));
let localGame = null, soloStart = null, saveReady, playMode = 'cpu', difficulty = 'normal', aims = initialAims();
let session = null, room = null, busy = false, joining = false, generation = 0;
let socket = null, reconnectTimer = null, pollTimer = null, cpuTimer = null, retries = 0, refreshing = false, suspended = false;
let cpuWorker = null, cpuRequest = null, lastRoomContact = 0, roomRequestFailed = false;
let openingHint = '', movePreviewDirection = 0;
const playbackQueue = [];
let animation = null, floatingDamage = [], frame = 0, renderedTurn = '', scoreFrom = [0,0], scoreStarted = 0, soundContext = null, canvasDirty = true, lastDraw = 0, localAimsBackup = null;
let preferences = { sound:true, speed:'normal' }, modalKind = '', lobbyDraftKey = '', camera = {height:HEIGHT,top:0,width:WIDTH,left:0}, chosenOwnColor = false, chosenSecondColor = false;
const prefs = read('arcade.tanks.preferences.v1');
if (prefs && typeof prefs === 'object') preferences = {sound:prefs.sound !== false,speed:['normal','fast'].includes(prefs.speed)?prefs.speed:'normal'};

window.ArcadeTurns?.watch(remote=>{
    if(animation)return undefined;
    if(session)return room?.state?.phase==='playing'?remote(room,session.playerId):null;
    if(!$('setup').hidden||!localGame||localGame.finished||playMode!=='hotseat'||computerTurn(localGame))return null;
    const tank=localGame.tanks[localGame.turn];
    return {seat:localGame.turn,name:tank.name,color:tank.color};
  });
function currentGame() { return session ? room?.state?.game || null : localGame; }
function visibleGame() { return animation?.after || currentGame(); }
function roomKey(transport) { return `arcade.tanks.room.${transport}.v1`; }
function transport() { return mp?.getStatus()?.effectiveTransport || 'cloudflare'; }
function savedRoom() {
  const s = read(roomKey(transport()));
  return s && CODE.test(s.code) && typeof s.token === 'string' && s.token.length >= 16 && typeof s.playerId === 'string' && s.transport === transport() ? s : null;
}
function persistRoom() { if(session && !write(roomKey(session.transport), session)) message('Browser storage is unavailable. Keep this page open to preserve your room seat.'); }
function message(value='', setup=false) {
  if(!value&&!setup){
    for(const id of ['message','lobbyFeedback','resultFeedback'])setNote(id,'');
    return;
  }
  const el=$(setup?'setupMessage':room?.status==='lobby'?'lobbyFeedback':!$('result').hidden?'resultFeedback':'message');
  el.textContent=value;
  if(!setup)el.hidden=!value;
}
function node(tag, value, className='') { const el=document.createElement(tag);el.textContent=value;if(className)el.className=className;return el; }
function computerTurn(game) {
  if(!game||game.finished||game.waveCleared)return false;
  return game.rules ? game.tanks[game.turn].cpu : !session && playMode==='cpu' && game.turn===1 && difficulty;
}
function ownTurn() { const game=currentGame();return !!game && !game.finished && !game.waveCleared && !computerTurn(game) && !suspended && (session ? room?.status==='active' && room.state.phase==='playing' && room.turn?.playerId===session.playerId : true); }
function canAct() { return $('setup').hidden && ownTurn() && !busy && !animation && !(session?.transport==='cloudflare'&&navigator.onLine===false); }
function seed() { const n=new Uint32Array(1);try{crypto.getRandomValues(n);}catch{n[0]=Date.now()>>>0;}return n[0]||1; }
function validName(value, fallback) { return String(value||fallback).trim().replace(/\s+/g,' ').slice(0,24)||fallback; }
function ensureAim(game) {
  if(aims.length!==game.tanks.length)aims=initialAims(game);
  for(let i=0;i<game.tanks.length;i++) { const a=aims[i];if(!game.tanks[i].inventory.includes(a.weaponId))a.weaponId=game.tanks[i].inventory[0]||null; }
}
function capture() {
  return localGame ? {schema:1,mode:playMode,difficulty,game:clone(localGame),aims:clone(aims),
    ...(soloStart?{soloStart:clone(soloStart)}:{})} : undefined;
}
function restore(data) {
  if(!data||data.schema!==1||!['cpu','hotseat'].includes(data.mode))throw new Error('Invalid saved battle.');
  const restored=validateGame(data.game);
  stopAnimation();cancelCpu();openingHint='';movePreviewDirection=0;
  localGame=restored;playMode=data.mode;difficulty=cpuLevel(data.difficulty).id;
  $('difficulty').value=difficulty;
  soloStart=null;
  if(playMode==='cpu'){
    try{
      const start=data.soloStart?validateGame(data.soloStart):restored;
      if(start.seed===restored.seed&&!start.shotsTotal&&start.tanks.every(t=>t.movesLeft===4))soloStart=clone(start);
    }catch{}
  }
  aims=initialAims(restored).map((base,i)=>{
    const a=data.aims?.[i];
    return {angle:Number.isFinite(a?.angle)?Math.max(0,Math.min(180,a.angle)):base.angle,
      power:Number.isFinite(a?.power)?Math.max(1,Math.min(100,a.power)):base.power,
      weaponId:restored.tanks[i].inventory.includes(a?.weaponId)?a.weaponId:base.weaponId,
      moveLength:Number.isInteger(a?.moveLength)&&a.moveLength>=1&&a.moveLength<=5?a.moveLength:base.moveLength};
  });
  $('setup').hidden=true;renderedTurn='';scoreFrom=restored.tanks.map(t=>t.score);scoreStarted=0;render();scheduleCpu();return true;
}
function showSetup() { cancelCpu();stopAnimation();closeModal();$('setup').hidden=false;message('');updateSetup();render(); }
async function saveBattle() {
  if(session||!localGame)return true;
  const game=localGame;
  await saveReady;
  if(game!==localGame||session)return false;
  const saved=!!(await save?.saveNow());
  if(game===localGame&&!session){
    $('saveWarning').hidden=saved;
    $('saveWarning').textContent=saved?'':'This battle could not save. Keep this page open to keep playing.';
    resizeCanvas();
  }
  return saved;
}
async function beginLocal(game) {
  hud.resetTime();
  cancelCpu();stopAnimation();localGame=game;aims=initialAims(game);openingHint='';movePreviewDirection=0;
  soloStart=playMode==='cpu'?clone(game):null;
  if(!game.rules&&playMode==='cpu'&&(difficulty==='easy'||difficulty==='casual')&&game.turn===0){
    const {angle,power,weaponId}=openingSuggestion(game);
    Object.assign(aims[0],{angle,power,weaponId});
    openingHint=`Suggested first shot: ${weaponById(weaponId).name} at ${angle}° and ${power}%.`;
  }
  scoreFrom=game.tanks.map(t=>t.score);scoreStarted=0;renderedTurn='';$('setup').hidden=true;
  save?.setExternalSession(false);render();await saveBattle();scheduleCpu();
}
function setupRules(){
  const mode=$('battleMode').value, formation=$('formation').value, wind=$('wind').checked;
  if(mode==='classic' && formation==='1v1' && !wind)return null;
  return {mode,formation,wind,levels:[$('difficulty').value,$('difficulty2').value]};
}
async function startLocal(quick=false) {
  if(session||busy||joining)return;
  playMode=!quick&&$('mode').value==='hotseat'?'hotseat':'cpu';
  difficulty=quick?'normal':$('difficulty').value;
  const rules=quick?null:setupRules();
  const solo=playMode==='cpu';
  const names=[validName($('nameInput0').value,'Player 1'),quick?'Computer':validName($('nameInput1').value,solo?'Computer':'Player 2')];
  if(solo&&rules?.formation==='1v2'&&names[1]==='Computer')names[1]='CPU 1';
  await beginLocal(createGame({seed:seed(),terrainType:quick?'hilly':$('terrain').value,names,colors:[$('color0').value,$('color1').value],starter:0,solo,rules}));
}

function setScoreAnimation(before,after) { scoreFrom=before?.tanks.map(t=>t.score)||after.tanks.map(t=>t.score);scoreStarted=performance.now(); }
function sound(kind='fire',weaponId=null) {
  if(!preferences.sound)return;
  try { const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;soundContext ||= new Audio();soundContext.resume().catch(()=>{});const now=soundContext.currentTime;
    const osc=soundContext.createOscillator(), gain=soundContext.createGain();
    const w=weaponById(weaponId);const theme=w?.theme;
    const start=theme==='gross'?82:theme==='toy'?360:theme==='food'?270:theme==='school'?290:theme==='sports'?210:theme==='science'?440:kind==='fire'?130:220;
    osc.type=theme==='toy'||theme==='science'?'sine':theme==='gross'?'sawtooth':kind==='fire'?'sawtooth':'triangle';
    osc.frequency.setValueAtTime(start,now);osc.frequency.exponentialRampToValueAtTime(Math.max(35,start*(theme==='toy'?1.7:.32)),now+.18);gain.gain.setValueAtTime(.04,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.22);osc.connect(gain);gain.connect(soundContext.destination);osc.start(now);osc.stop(now+.25);
  }catch{}
}
function stopAnimation() {
  animation=null;playbackQueue.length=0;floatingDamage=[];
  $('damageFloats')?.replaceChildren();
}
function positionDamageNumber(item) {
  const stage=$('arena')?.getBoundingClientRect();
  const field=$('battlefield')?.getBoundingClientRect();
  if(!item.element||!stage||!field?.width||!field?.height)return;
  const x=field.left-stage.left+(item.x-camera.left)/camera.width*field.width+item.offset;
  const y=field.top-stage.top+(item.y-camera.top)/camera.height*field.height;
  item.element.style.left=Math.max(22,Math.min(stage.width-22,x))+'px';
  item.element.hidden=y<0||y>stage.height;
  item.element.style.top=Math.max(16,Math.min(stage.height-16,y))+'px';
  item.element.style.setProperty('--rise',Math.max(44,y-10)+'px');
}
function showDamageNumber(item) {
  const layer=$('damageFloats');
  const span=node('span',(item.hp?'−':'+')+item.amount,'damage-number'+(item.reduced?' reduced':''));
  if(item.hp)span.classList.add('health-loss');
  if(hud.compact&&!item.reduced)span.classList.add('brief');
  item.element=span;
  positionDamageNumber(item);
  layer.append(span);
  while(layer.childElementCount>64)layer.firstElementChild.remove();
  const discard=()=>span.remove();
  if(!item.reduced)span.addEventListener('animationend',discard,{once:true});
  setTimeout(discard,item.reduced?1100:8500);
}
function collectDamageNumbers(playback, now, instant=false) {
  if(!playback?.before)return;
  const trace=playback.shot||playback.move;
  const effects=trace?.effects||[];
  playback.numberSeen ||= new Set();
  for(let i=0;i<effects.length;i++){
    const effect=effects[i];
    if(!effect.damageHits?.length||playback.numberSeen.has(i)||(!instant&&playback.tick<effect.tick))continue;
    playback.numberSeen.add(i);
    const terrain=terrainAtTick(playback.before.terrain,effects,effect.tick);
    for(const [seat,amount] of effect.damageHits){
      if(playback.points && !playback.before.rules)playback.points[1-seat]+=amount;
      const initialX=playback.move && seat===playback.move.actor
        ? (playback.move.intendedTo??playback.move.to)
        : playback.before.tanks[seat].x;
      const impact=tankImpactAtTick(initialX,seat,effects,Math.max(-1,effect.tick-.01));
      const ground=groundAt({terrain},impact.x);
      const item={
        x:effect.pushes?.find(p=>p[0]===seat)?.[1]??impact.x,
        y:Math.min(ground-50,HEIGHT-34),amount,hp:playback.before.tanks[seat].hp!==undefined,
        offset:((i+2)%5-2)*18,born:now,reduced:instant
      };
      floatingDamage.push(item);
      showDamageNumber(item);
    }
  }
  // Only the last few seconds of visible events need Canvas work.
  if(floatingDamage.length>64)floatingDamage=floatingDamage.slice(-64);
}
function animate(before,after,kind='fire') {
  // A second device can finish its replay sooner. Keep accepting room
  // versions immediately but play consecutive actions in order.
  if(animation){playbackQueue.push({before,after,kind});return;}
  // The other player's aim arrives with the shot. Keep the barrel there
  // after playback instead of snapping it back to the initial angle.
  if(session&&kind==='fire'&&after.lastShot){
    const {actor,angle,power}=after.lastShot;
    Object.assign(aims[actor],{angle,power});
  }
  if(kind==='fire'){
    for(const [i,t] of after.tanks.entries()){
      const enemy=g=>g.tanks.filter((other,j)=>other.hp!==0&&(other.team??j)!==(t.team??i))
        .sort((a,b)=>Math.abs(a.x-g.tanks[i].x)-Math.abs(b.x-g.tanks[i].x))[0];
      const old=enemy(before),next=enemy(after);
      if(old&&next&&(old.x-before.tanks[i].x)*(next.x-t.x)<0)aims[i].angle=180-aims[i].angle;
    }
  }
  guide.record(before,after,kind);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduced||document.hidden||suspended){
    stopAnimation();
    if(reduced&&!document.hidden&&!suspended){
      collectDamageNumbers({before,shot:kind==='fire'?after.lastShot:null,
        move:kind==='move'?after.lastMove:null},performance.now(),true);
    }
    setScoreAnimation(before,after);render();scheduleCpu();return;
  }
  const shot=kind==='fire'?after.lastShot:null, move=kind==='move'?after.lastMove:null;
  if(!shot&&!move){render();scheduleCpu();return;}
  const clock=playbackClock(shot,preferences.speed==='fast');
  // Do not carry a prior shot’s damage into a new action.
  floatingDamage=[];
  $('damageFloats')?.replaceChildren();
  animation={before,after,shot,move,clock,track:shot?flightTrack(shot):null,tick:0,impactPlayed:false,numberSeen:new Set(),points:before.tanks.map(t=>t.score)};
  scoreStarted=0;sound(kind,shot?.weaponId);render();
}
async function localAction(intent, cpu=false) {
  if(busy||animation||!localGame||localGame.finished||session||(!cpu&&!canAct())||(cpu&&!computerTurn(localGame)))return;
  busy=true;movePreviewDirection=0;message('');updateButtons();
  try { const before=localGame;localGame=applyAction(localGame,intent,localGame.turn);ensureAim(localGame);renderedTurn='';
    if(intent.type==='fire')openingHint='';
    // Persist the resolved turn and any mirrored aim together.
    animate(before,localGame,intent.type);await saveBattle();
  }catch(error){message(error.message);}finally{busy=false;render();scheduleCpu();}
}
function cpuCanAct() {
  return !session&&computerTurn(localGame)&&
    !busy&&!animation&&!suspended&&!document.hidden&&$('setup').hidden;
}
function cancelCpu() {
  clearTimeout(cpuTimer);cpuTimer=null;
  cpuWorker?.terminate();cpuWorker=null;cpuRequest=null;
}
function scheduleCpu() {
  // Both clients see the same authoritative snapshot. A delayed second
  // request covers a disconnected host, and the version check deduplicates.
  if(session && computerTurn(currentGame()) && room?.status==='active' && !busy && !animation && !suspended && !document.hidden && !cpuTimer){
    const version=room.version;
    cpuTimer=setTimeout(()=>{
      cpuTimer=null;
      if(version===room?.version && !animation && !busy && !suspended && !document.hidden && computerTurn(currentGame())) action('cpu');
      else if(session && version!==room?.version) scheduleCpu();
    },room.hostPlayerId===session.playerId?550:1950);
    return;
  }
  if(cpuTimer||cpuRequest||!cpuCanAct())return;
  cpuTimer=setTimeout(()=>{
    cpuTimer=null;
    if(!cpuCanAct())return;
    const request={game:localGame,difficulty:computerTurn(localGame)}, played=intent=>{
      if(cpuRequest!==request)return;
      cpuRequest=null;
      if(request.game!==localGame||!cpuCanAct())return;
      if(intent.type==='fire')Object.assign(aims[localGame.turn],{angle:intent.angle,power:intent.power,weaponId:intent.weaponId});
      localAction(intent,true);
    };
    const fallback=()=>setTimeout(()=>{
      if(cpuRequest!==request||!cpuCanAct())return;
      try{played(planSoloTurn(request.game,request.difficulty));}
      catch(error){cpuRequest=null;message(error.message);}
    },0);
    cpuRequest=request;
    try{
      cpuWorker ||= new Worker(new URL('./solo-worker.js',import.meta.url),{type:'module'});
      cpuWorker.onmessage=({data})=>{
        if(data.action)played(data.action);
        else if(cpuRequest===request){cpuRequest=null;message(data.error||'The computer could not take its turn.');}
      };
      cpuWorker.onerror=()=>{cpuWorker?.terminate();cpuWorker=null;fallback();};
      cpuWorker.postMessage(request);
    }catch{cpuWorker?.terminate();cpuWorker=null;fallback();}
  },420);
}

async function request(path, body, credentials=session) {
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try {
    const response=await fetch(ROOT+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'content-type':'application/json'}),...(credentials?{authorization:`Bearer ${credentials.token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:controller.signal,cache:'no-store'});
    let data;try{data=await response.json();}catch{throw new Error('The room returned an unreadable response. Reconnect to check your battle.');}
    if(!response.ok||data.ok===false)throw Object.assign(new Error(data.error||'The room request failed.'),{status:response.status});return data;
  }catch(error){if(error.name==='AbortError')throw new Error('Connection timed out. Your seat is saved; reconnect to check the latest turn.');if(error instanceof TypeError)throw new Error('Cannot reach the room. Check your connection, then try again.');throw error;}
  finally{clearTimeout(timer);}
}
function networkName() { const value=validName(mp?.preferredUsername($('nickname').value)||$('nickname').value,'');if(!NAME.test(value))throw new Error('Use a name of 1-24 letters or numbers, with spaces, apostrophes, periods, underscores or hyphens.');return value; }
async function enter(kind) {
  if(session||joining||busy)return;joining=true;message('',true);updateButtons();
  try {
    if(!mp)throw new Error('The Arcade connection is missing. Open this game from Arcade.');await mp.ready();
    const selected=transport(),saved=kind==='resume'?savedRoom():null;
    if(kind==='resume'&&!saved)throw new Error('There is no saved room for this connection.');
    const name=saved?.username||networkName(),code=saved?.code||$('joinCode').value.trim().toUpperCase();
    if(kind!=='create'&&!CODE.test(code))throw new Error('Enter the six-character room code.');
    mp.pinRoomTransport(selected);const result=kind==='create'?await request('',{game:'tanks',username:name,maxPlayers:2},null):await request(`/${code}/join`,saved?{reconnectToken:saved.token}:{username:name},null);
    if(result.room?.game!=='tanks'){if(!saved&&result.token)await request(`/${result.code}/actions`,{type:'leave'},{token:result.token}).catch(()=>{});throw new Error('That room belongs to another game. Use a Tank Tactics room code.');}
    generation++;localAimsBackup=clone(aims);aims=initialAims();movePreviewDirection=0;
    session={code:result.code,token:result.token,playerId:result.playerId,username:result.room.members.find(m=>m.playerId===result.playerId)?.username||name,transport:selected};
    room=null;lastRoomContact=0;roomRequestFailed=false;suspended=false;stopAnimation();cancelCpu();
    save?.setExternalSession(true);$('setup').hidden=true;$('roomBar').hidden=false;
    $('lobbyFeedback').hidden=true;$('lobbyFeedback').textContent='';
    accept(result.room);persistRoom();connectSocket();startPolling();
    if(!saved&&room.status==='lobby') { const ownSeat=room.members.find(m=>m.playerId===session.playerId)?.seat??0;const fields={...(room.state.supportsCrossing?{crossing:true}:{}),color:chosenOwnColor?$('color0').value:room.state.colors[ownSeat],...(room.hostPlayerId===session.playerId?{terrainType:$('terrain').value}:{})};$('lobbyColor').value=fields.color;if(fields.terrainType){$('lobbyTerrain').value=fields.terrainType;if(setupRules())fields.rules=setupRules();}await action('configure',fields); }
  }catch(error){message(error.message,!session);if(!session){mp?.resetRoomTransport();save?.setExternalSession(false);}}
  finally{joining=false;updateTransport();updateButtons();}
}
function accept(snapshot) {
  if(!session||!snapshot||snapshot.game!=='tanks'||snapshot.code!==session.code||snapshot.playerId!==session.playerId||!snapshot.state)return false;
  if(room&&(snapshot.version<room.version||(snapshot.version===room.version&&snapshot.revision<room.revision)))return false;
  if(snapshot.state.game){try{snapshot={...snapshot,state:{...snapshot.state,game:validateGame(snapshot.state.game)}};}catch{message('The room sent an invalid battle. Refreshing cannot replace your saved seat.');return false;}}
  lastRoomContact=Date.now();roomRequestFailed=false;
  const before=room?.state?.game,previousRound=room?.state?.round,previousVersion=room?.version;room=snapshot;
  const after=currentGame();
  if(after){
    if(!before||before.seed!==after.seed||previousRound!==room.state.round){stopAnimation();aims=initialAims(after);closeModal();}
    ensureAim(after);
    if(room.state.selectedWeapon&&after.tanks[after.turn].inventory.includes(room.state.selectedWeapon))
      aims[after.turn].weaponId=room.state.selectedWeapon;
    const next=before&&before.seed===after.seed&&previousRound===room.state.round&&snapshot.version===previousVersion+1;
    if(next&&after.shotsTotal===before.shotsTotal+1)animate(before,after,'fire');
    else if(next&&after.lastMove&&(after.lastMove.from!==before.lastMove?.from||after.lastMove.to!==before.lastMove?.to||after.tanks[after.turn].movesLeft!==before.tanks[before.turn].movesLeft))animate(before,after,'move');
    else if(next&&animation&&after.shotsTotal===before.shotsTotal&&room.state.selectedWeapon){
      // Equipment updates from the next seat must not interrupt a slower replay.
    }else if(!before||snapshot.version>previousVersion){stopAnimation();scoreFrom=after.tanks.map(t=>t.score);scoreStarted=0;}
  }
  mp?.observeRoom(room,'tanks');persistRoom();render();scheduleCpu();return true;
}
async function refresh(force=false) {
  if(!session||suspended||(refreshing&&!force))return;const credentials=session,epoch=generation;refreshing=true;renderConnection();
  try{const result=await request(`/${credentials.code}/state`,undefined,credentials);if(epoch===generation)accept(result.room);}
  catch(error){if(epoch===generation){
    roomRequestFailed=true;
    if([401,404,410].includes(error.status))message('This saved room is no longer available. Use Leave to return to setup.');
  }}
  finally{refreshing=false;if(epoch===generation){renderConnection();updateButtons();}}
}
function startPolling() { clearInterval(pollTimer);pollTimer=setInterval(()=>{if(!document.hidden)refresh();},4000); }
function connectSocket() {
  if(!session||suspended||socket?.readyState===0||socket?.readyState===1)return;clearTimeout(reconnectTimer);const epoch=generation;
  try {
    const ws=new WebSocket(ROOT.replace(/^https:/,'wss:')+`/${session.code}/ws?token=${encodeURIComponent(session.token)}`);socket=ws;
    ws.onopen=()=>{if(epoch!==generation||socket!==ws)return ws.close();retries=0;renderConnection();refresh();};
    ws.onmessage=event=>{if(epoch!==generation||socket!==ws)return;try{const result=JSON.parse(event.data);if(result.type==='state')accept(result.room);else if(result.type==='error'){message(result.error||'The room rejected that action.');refresh();}}catch{}};
    ws.onerror=()=>{if(socket===ws){try{ws.close();}catch{}}};
    ws.onclose=()=>{if(epoch!==generation||socket!==ws)return;socket=null;renderConnection();reconnectTimer=setTimeout(connectSocket,Math.min(12000,600*2**Math.min(retries++,5)));};
  }catch{socket=null;reconnectTimer=setTimeout(connectSocket,3000);}renderConnection();
}
function stopNetwork() { clearTimeout(reconnectTimer);clearInterval(pollTimer);reconnectTimer=pollTimer=null;const old=socket;socket=null;if(old){old.onclose=old.onmessage=old.onopen=old.onerror=null;try{old.close();}catch{}} }
async function action(type,fields={}) {
  if(busy||!session||!room)return false;busy=true;message('');updateButtons();const epoch=generation;
  try{const result=await request(`/${session.code}/actions`,{type,...fields,expectedVersion:room.version});if(epoch!==generation)return false;accept(result.room);return true;}
  catch(error){if(epoch!==generation)return false;await refresh(true);if(type==='cpu'&&error.status===409)return false;message(error.status===409?`${error.message}. The battlefield is refreshed; try again.`:error.message);return false;}
  finally{if(epoch===generation){busy=false;render();scheduleCpu();}}
}
async function leaveRoom() {
  if(!session||busy)return;busy=true;updateButtons();
  try {
    try{await request(`/${session.code}/actions`,{type:'leave'});}catch(error){if(![401,404,410].includes(error.status))throw error;}
    try{localStorage.removeItem(roomKey(session.transport));}catch{}generation++;stopNetwork();stopAnimation();cancelCpu();mp?.forgetRoomAlert?.('tanks',session.code);session=room=null;if(localAimsBackup)aims=localAimsBackup;localAimsBackup=null;busy=false;save?.setExternalSession(false);mp?.resetRoomTransport();$('roomBar').hidden=true;showSetup();render();
  }catch(error){message(error.message);}finally{busy=false;updateButtons();}
}
function renderConnection() {
  if(!session)return;
  const nearby=session.transport==='nearby';
  const offline=!nearby&&navigator.onLine===false;
  const live=!offline&&socket?.readyState===1;
  const polling=!offline&&!roomRequestFailed&&Date.now()-lastRoomContact<8500;
  const state=live?'Live':polling?'Syncing':'Disconnected';
  $('connection').textContent=`${nearby?'Nearby':'Internet'} · ${state}`;
  $('connection').title=live?'Live battle updates':polling?'Checking for battle updates every few seconds':'Connection lost. Checking again automatically.';
  $('roomCode').textContent=session.code;
  $('roomCode').dataset.state=state;
  $('roomCode').title=$('connection').textContent+' · Copy room code';
  $('roomCode').setAttribute('aria-label','Copy room code '+session.code+', '+$('connection').textContent);
}
function updateTransport() {
  $('setupTransport').textContent=`Multiplayer · ${transport()==='nearby'?'Nearby Arcade':'Internet'}`;
  const identity=mp?.getIdentity?.();$('nickname').readOnly=!!identity;if(identity)$('nickname').value=identity.nickname;
  const saved=savedRoom();$('resumeRoom').hidden=!saved;$('resumeRoom').textContent=saved?`Resume room ${saved.code}`:'Resume saved room';
  $('invite').hidden=!session||session.transport!=='nearby';renderConnection();
}

function ruleText(mode,formation){
  const description={
    classic:'10 shots each. Highest individual score wins.',
    deathmatch:'500 HP each. Last team standing wins.',
    survival:'Beat waves of computers. Recover 100 HP between waves.'
  }[mode];
  const teams={
    '1v1':'',
    '1v2':'You fire once, then each computer fires.',
    '2v1':'You and a friend against one computer.',
    '2v2':'You and a friend against two computers.'
  };
  return [description,teams[formation]].filter(Boolean).join(' ');
}
function updateSetup() {
  const network=$('mode').value==='network',cpu=$('mode').value==='cpu';$('networkControls').hidden=!network;$('localStart').hidden=network;$('secondPlayer').hidden=network;$('secondNameLabel').textContent=cpu?'Computer':'Second player';
  if(cpu&&$('nameInput1').value==='Player 2')$('nameInput1').value='Computer';if(!cpu&&$('nameInput1').value==='Computer')$('nameInput1').value='Player 2';
  const mode=$('battleMode').value, survival=mode==='survival';
  const formation=$('formation');
  for(const option of formation.options){
    const blocked=cpu?option.value.startsWith('2'):option.value==='1v2'||(survival && option.value==='1v1');
    option.disabled=option.hidden=blocked;
  }
  if(formation.selectedOptions[0].disabled)formation.value=cpu||!survival?'1v1':'2v1';
  $('matchRule').textContent=ruleText(mode,formation.value);
  $('quickRule').hidden=$('quickPlay').hidden=network;
  const allies=formation.value.startsWith('2');
  if(!chosenSecondColor)$('color1').value=allies?'#65eab2':'#ff6b6b';
  $('difficultyField').hidden=!cpu && formation.value==='1v1';
  $('secondSkill').hidden=!formation.value.endsWith('2');
  $('skillLabel').textContent=$('secondSkill').hidden?'Computer skill':'CPU 1 skill';
  $('resumeLocal').hidden=!!session||(!localGame&&!save?.hasSave());
  $('setupArt').innerHTML=tankSvg($('color0').value)+`<span>${allies?'+':'VS'}</span>`+tankSvg($('color1').value,allies?1:-1);updateTransport();
}
function setNote(id,text) {
  const element=$(id);
  if(element.textContent!==text)element.textContent=text;
  element.hidden=!text;
}
function describeShot(game) {
  const shot=game.lastShot;
  if(!shot)return !session?openingHint:'';
  if(game.rules&&game.rules.mode!=='classic'){
    const critical=shot.effects.some(e=>e.critical);
    const fall=shot.effects.some(e=>e.kind==='fall');
    return [weaponById(shot.weaponId).name,critical?'Critical hit':'',fall?'Fall damage':''].filter(Boolean).join(' · ');
  }
  const weapon=weaponById(shot.weaponId);
  const prefix=`${weapon.name} · ${shot.angle}° / ${shot.power}%`;
  const points=shot.scoreGain.flatMap((amount,seat)=>amount?[`P${seat+1} +${amount}`]:[]);
  const selfHit=shot.effects.some(e=>e.weaponId===shot.weaponId&&e.damageHits?.some(([seat])=>seat===shot.actor));
  if(!points.length){
    const noPoints=shot.effects.every(e=>e.kind==='miss')?'Miss':'No points';
    return `${prefix} · ${noPoints}`;
  }
  return [prefix,...points,...(selfHit?['Self-hit']:[])].join(' · ');
}
function render() {
  canvasDirty=true;
  const game=visibleGame();
  $('equipped').hidden=true;
  $('roomBar').hidden=!session;
  $('statusBar').classList.toggle('in-flight',!!animation?.shot);
  $('statusBar').classList.toggle('acting',ownTurn()&&!animation);
  $('saveWarning').hidden=!!session||!$('saveWarning').textContent;
  renderConnection();
  if(game){
    ensureAim(game);
    const playback=animation?.shot||animation?.move;
    const visibleSeat=playback?.actor??game.turn;
    const tank=(animation?.before||game).tanks[visibleSeat];
    const aim=aims[visibleSeat];
    const scores=document.querySelector('.scores'), multi=game.tanks.length>2;
    scores.classList.toggle('team-strip',multi);
    scores.classList.toggle('allies',multi&&game.rules?.formation.startsWith('2'));
    scores.style.setProperty('--seats',game.tanks.length);
    for(let i=2;i<4;i++) $('score'+i).hidden=i>=game.tanks.length;
    const hp=game.rules&&game.rules.mode!=='classic';
    const next=nextSeat(game);
    const divider=multi&&hud.compact&&game.rules?.formation.startsWith('2')?$('score1'):$('score0');
    if(divider.nextElementSibling!==$('matchInfo'))divider.after($('matchInfo'));
    for(let i=0;i<game.tanks.length;i++){
      const t=(animation?.before||game).tanks[i];
      $('name'+i).textContent=multi?t.name:`${i+1} · ${t.name}`;
      $('name'+i).title=t.name;
      $('score'+i).classList.toggle('out',t.hp===0);
      $('score'+i).classList.toggle('up-next',multi&&i===next&&!animation&&!game.finished&&!game.waveCleared);
      $('tankIcon'+i).innerHTML=tankSvg(t.color,(t.team??i)?-1:1);
      $('score'+i).style.setProperty('--tank-color',t.color);
      $('score'+i).classList.toggle('current',(!game.finished||!!animation)&&visibleSeat===i);
      $('meta'+i).textContent=multi?`${t.team?'B':'A'}${i+1} · ${hp?(t.hp?'HP':'Out'):`${t.inventory.length} left`}`:hp?`HP · ${t.movesLeft} moves`:`${t.inventory.length} shots · ${t.movesLeft} moves`;
    }
    $('shotCount').textContent=hp?game.rules.mode==='survival'?`Wave ${game.rules.wave}`:'HP':`${game.shotsTotal} / ${game.tanks.length*10}`;
    $('terrainLabel').textContent=game.terrainType.toUpperCase();
    const turnKey=`${game.seed}:${visibleSeat}:${game.shotsTotal}:${playback?'playing':'ready'}`;
    if(renderedTurn!==turnKey){
      renderedTurn=turnKey;
      $('angle').value=$('angleNumber').value=animation?.shot?.angle??aim.angle;
      $('power').value=$('powerNumber').value=animation?.shot?.power??aim.power;
      $('moveDistance').value=aim.moveLength;
      renderMoveDistance();
    }
    const weapon=weaponById(animation?.shot?.weaponId||aim.weaponId);
    const equipped=$('equipped');
    equipped.hidden=!weapon||(!playback&&(game.finished||game.waveCleared));
    if(!equipped.hidden){
      const info=animation?.shot;
      equipped.innerHTML=weaponSvg(weapon);
      const detail=info?' · '+info.angle+'° / '+info.power+'%':'';
      equipped.append(node('span',weapon.name+detail));
    }
    $('weaponName').textContent=weapon?.name||'Ammunition spent';
    $('weaponIcon').innerHTML=weapon?weaponSvg(weapon):'';
    $('weapon').style.setProperty('--weapon-color',weapon?.color||'#21dcff');
    $('weaponCount').textContent=`${tank.inventory.length} weapon${tank.inventory.length===1?'':'s'} remaining`;
    $('movesLeft').textContent=`${tank.movesLeft} move${tank.movesLeft===1?'':'s'} left`;
    if(playback) $('headline').textContent=animation.shot?`${tank.name} fires`:`${tank.name} is moving`;
    else if(game.finished) $('headline').textContent=game.winner===null?'It is a tie!':`${game.tanks[game.winner].name} wins!`;
    else if(session&&room.status==='finished') $('headline').textContent='This room has ended';
    else if(session||(hud.compact&&playMode==='cpu')) $('headline').textContent=ownTurn()?'Your turn':`${tank.name}’s turn`;
    else $('headline').textContent=computerTurn(game)?`${tank.name} is lining up a shot`:`P${visibleSeat+1} · ${tank.name}’s turn`;
    if(!playback && !game.finished && !game.waveCleared){
      const extras=[];
      if(game.rules?.mode==='survival'&&multi&&!hud.compact)extras.push(`Wave ${game.rules.wave}`);
      if(game.rules?.wind)extras.push(game.wind===0?'Calm':`Wind ${game.wind<0?'←':'→'} ${Math.abs(game.wind)}`);
      if(extras.length)$('headline').textContent=extras.join(' · ')+' · '+$('headline').textContent;
    }
    $('statusDot').style.background=tank.color;
    $('statusDot').style.boxShadow=`0 0 12px ${tank.color}`;
    setNote('shotRecap',playback?'':describeShot(game));
  }else{
    $('headline').textContent=session?'Waiting in the lobby':'Ready to roll?';
    $('shotCount').textContent='0 / 20';
    $('terrainLabel').textContent=(room?.state?.terrainType||$('terrain').value).toUpperCase();
    setNote('shotRecap','');
  }
  renderLobby();renderResult();
  const covered=!$('setup').hidden||!$('lobby').hidden||!$('result').hidden;
  for(const element of [document.querySelector('.arcade-top'),$('roomBar')])element.inert=covered;
  updateButtons();drawScores(performance.now());resizeCanvas();
}
function renderLobby() {
  const active=!!session&&room?.status==='lobby';
  $('lobby').hidden=!active;
  if(!active)return;
  const host=room.hostPlayerId===session.playerId,members=room.members.slice().sort((a,b)=>a.seat-b.seat),me=members.find(m=>m.playerId===session.playerId);
  $('lobbyText').textContent=members.length===2?'Both tanks are here. Choose your colors.':'Waiting for a second player.';
  const r=room.state.rules;
  setNote('lobbyRules',r?ruleText(r.mode,r.formation)+(r.wind?' Wind on.':''):'');
  $('lobbyCode').textContent=`Copy code ${session.code}`;
  $('lobbyMembers').replaceChildren(...[0,1].map(seat=>{
    const member=members.find(m=>m.seat===seat),el=node('div','','lobby-member'),art=node('div','');
    art.innerHTML=tankSvg(room.state.colors?.[seat]||(seat?'#ff6b6b':'#39b9ff'),seat?-1:1);
    el.append(art,node('span',member?.username||'Waiting for player'));return el;
  }));
  const key=`${room.code}:${room.state.round}`;
  if(lobbyDraftKey!==key){lobbyDraftKey=key;$('lobbyColor').value=room.state.colors?.[me?.seat??0]||'#39b9ff';$('lobbyTerrain').value=room.state.terrainType||'hilly';}
  else if(!host)$('lobbyTerrain').value=room.state.terrainType||'hilly';
  $('lobbyTerrain').disabled=!host||busy;
  $('startRoom').hidden=!host;
  $('startRoom').disabled=busy||!room.ready;
  $('lobbyNote').textContent=host?'Start the battle when both players are ready.':'The host chooses the terrain and starts the battle.';
}
function renderResult() {
  const game=currentGame(), ended=!!session&&room?.status==='finished'&&!game?.finished;
  const wave=game?.waveCleared&&!ended;
  const show=$('setup').hidden&&!animation&&(ended||wave||!!game?.finished);
  $('result').hidden=!show;
  if(!show)return;
  $('resultTitle').textContent=ended?'Room ended':game.winner===null?'It is a tie!':`${game.tanks[game.winner].name} wins!`;
  $('resultText').textContent=ended?(room.result?.type==='abandoned'?'A player left the battle.':'This room is no longer active.'):'All 20 shots fired.';
  $('resultTanks').replaceChildren(...(game?.tanks||[]).map((tank,i)=>{
    const el=node('div',''),art=node('div','');
    art.innerHTML=tankSvg(tank.color,i?-1:1);
    el.append(art,node('strong',String(tank.score)),node('span',`P${i+1} · ${tank.name}`));return el;
  }));
  if(!ended && game?.rules){
    const {mode}=game.rules, w=game.winner;
    if(mode==='classic')$('resultText').textContent='Ten shots each. Highest individual score wins.';
    else {
      $('resultTitle').textContent=wave?`Wave ${game.rules.wave} cleared!`:w===null?'It is a tie!':game.tanks.length>2?`Team ${game.tanks[w].team?'B':'A'} wins!`:`${game.tanks[w].name} wins!`;
      $('resultText').textContent=wave?'Recover 100 HP and reload for the next wave.':mode==='survival'?`Waves cleared: ${game.rules.wave-1}`:'Last team standing';
      $('resultTanks').querySelectorAll('strong').forEach((el,i)=>el.textContent=game.tanks[i].hp+' HP');
    }
  }
  const hasOpponent=!session||room.members.length===2;
  const voted=session&&room.state.rematchVotes?.includes(session.playerId);
  $('playAgain').hidden=ended||!hasOpponent;
  $('playAgain').disabled=busy||voted;
  $('playAgain').textContent=session?(voted?'Rematch requested':'Request rematch'):'Play again';
  setNote('rematchNote',ended||!session?'':!hasOpponent?'The other player left the room.':
    voted?'Waiting for the other player to request a rematch.':'Both players must request a rematch.');
  if(wave){
    $('playAgain').textContent='Next wave';
    $('playAgain').disabled=busy;
    setNote('rematchNote','');
  }
  $('retryBattle').hidden=!!session||!soloStart;
}
function moveTarget(game, direction) {
  const tank=game.tanks[game.turn], distance=aims[game.turn].moveLength*TANK_WIDTH*direction;
  const x=moveDestination(game,game.turn,distance);
  return {x,allowed:Math.abs(x-tank.x)>=1,clamped:Math.abs(x-tank.x-distance)>=1};
}
function updateButtons() {
  const game=currentGame(),allowed=canAct();
  const watching=!!game&&(!ownTurn()||!!animation);
  $('controls').classList.toggle('watching',watching);
  $('controls').inert=watching||!$('setup').hidden||!$('lobby').hidden||!$('result').hidden;
  for(const id of ['weapon','angle','angleNumber','power','powerNumber','fire'])$(id).disabled=!allowed;
  const movable=allowed&&game.tanks[game.turn].movesLeft>0;
  const left=movable&&moveTarget(game,-1),right=movable&&moveTarget(game,1);
  $('moveDistance').disabled=!movable;
  $('moveLeft').disabled=!left?.allowed;
  $('moveRight').disabled=!right?.allowed;
  setNote('moveNote',left&&!left.allowed?'Can’t go farther left.':right&&!right.allowed?'Can’t go farther right.':
    movePreviewDirection&&((movePreviewDirection<0?left:right)?.clamped)?'The tank stops short of the full distance.':'');
  updatePrecisionButtons();
  $('create').disabled=$('join').disabled=$('resumeRoom').disabled=joining||busy||!!session;
  $('nickname').disabled=$('joinCode').disabled=joining;
  $('quickPlay').disabled=$('localStart').disabled=$('resumeLocal').disabled=busy||joining||!!session;
  $('leave').disabled=$('lobbyLeave').disabled=$('configureRoom').disabled=$('lobbyColor').disabled=busy;
  $('newGame').disabled=busy||joining;
  if(modalKind==='weapons')for(const button of $('modalBody').querySelectorAll('[data-weapon]'))button.disabled=!allowed;
  guide.update();
}
function drawScores(now) {
  const game=visibleGame();if(!game)return;
  const fraction=scoreStarted?Math.min(1,(now-scoreStarted)/850):1;
  for(let i=0;i<game.tanks.length;i++){
    if(game.tanks[i].hp!==undefined){
      const health=(animation?.before||game).tanks[i].hp;
      if($('points'+i).textContent!==String(health))$('points'+i).textContent=String(health);
      if($('gain'+i).textContent)$('gain'+i).textContent='';
      continue;
    }
    const final=game.tanks[i].score,from=scoreFrom[i]||0;
    const shown=animation?Math.min(animation.points[i],final):Math.floor(from+(final-from)*(1-Math.pow(1-fraction,3)));
    const gain=!animation&&final>from&&fraction>0&&fraction<1?`+${final-from}`:'';
    if($('points'+i).textContent!==String(shown))$('points'+i).textContent=String(shown);
    if($('gain'+i).textContent!==gain)$('gain'+i).textContent=gain;
  }
  if(fraction===1){scoreFrom=game.tanks.map(t=>t.score);scoreStarted=0;}
}
function setCamera(view) {
  const canvas=$('battlefield');
  camera={...view,height:view.width*canvas.height/canvas.width};
  for(const damage of floatingDamage)if(damage.element?.isConnected)positionDamageNumber(damage);
}
function updateCamera(){
  if(!hud.compact||!animation?.startFrame)return;
  const a=animation;
  setCamera(playbackFrame(a.startFrame,a.endFrame,a.track,a.tick,a.shot?.duration||30));
}
function resizeCanvas() {
  const arena=$('arena'),rect=arena.getBoundingClientRect();
  const stageWidth=Math.max(1,rect.width),stageHeight=Math.max(1,rect.height);
  const state=visibleGame(),before=animation?.before;
  const canvas=$('battlefield'), controls=$('controls'), roomDock=$('roomBar');
  const status=$('statusBar').getBoundingClientRect(),statusBottom=status.bottom;
  if(hud.compact){
    roomDock.style.removeProperty('top');
    $('message').style.top=(statusBottom+4)+'px';
    const top=document.querySelector('.arcade-top').getBoundingClientRect().bottom-rect.top;
    const height=Math.max(1,stageHeight-top);
    const clear=Math.max(72,height-controls.offsetHeight);
    // Extend the lower ground behind the dock, preserving the aiming scale.
    const pixels=Math.min(2048,Math.max(WIDTH,Math.round(stageWidth*devicePixelRatio)));
    const rows=Math.round(height*pixels/stageWidth);
    if(canvas.width!==pixels)canvas.width=pixels;
    if(canvas.height!==rows)canvas.height=rows;
    canvas.style.width=stageWidth+'px';canvas.style.height=height+'px';
    canvas.style.left='50%';canvas.style.top=(top+height/2)+'px';
    const end=groundFrame(state,stageWidth,clear);
    if(animation){
      animation.startFrame=groundFrame(before,stageWidth,clear);
      animation.endFrame=end;
      updateCamera();
    }else setCamera(end);
    canvasDirty=true;
    return;
  }
  if(canvas.width!==WIDTH)canvas.width=WIDTH;
  // The 190..540 terrain envelope fits in a fixed window. In particular
  // don't fit the *result* of an upcoming crater as soon as Fire is pressed.
  const viewHeight=stageHeight>stageWidth?HEIGHT:430;
  roomDock.style.top=(statusBottom+5)+'px';
  $('message').style.top=((roomDock.hidden?statusBottom:roomDock.getBoundingClientRect().bottom)+5)+'px';
  // The caption expands over empty sky. Neither its line count nor the extra
  // movement rail is part of the viewport, even when the controls slide away.
  const captionHeight=stageWidth<=680?82:64;
  const roomHeight=roomDock.hidden?0:roomDock.offsetHeight+5;
  const top=Math.max(rect.top+10,status.top+captionHeight+roomHeight+6);
  const rail=$('moveControl');
  const extra=rail.hidden?0:rail.offsetHeight+parseFloat(getComputedStyle(rail).marginTop);
  const dock=controls.offsetHeight-extra;
  const bottom=Math.min(rect.bottom-10,rect.bottom-dock-parseFloat(getComputedStyle(controls).bottom)-7);
  const availableHeight=Math.max(72,bottom-top);
  const width=Math.min(Math.max(1,stageWidth-4),availableHeight*WIDTH/viewHeight);
  const height=width*viewHeight/WIDTH;
  // Let the top of the sky sit behind the caption on short screens so
  // opening Move cannot cover either tank or its label.
  const railSpace=stageWidth<=680?74:54;
  const center=Math.min((top+bottom)/2,bottom-railSpace-height/2);
  const x=stageWidth/2,y=Math.max(0,center-rect.top);
  const viewTop=Math.max(HEIGHT,540+Math.ceil(22*WIDTH/width))-viewHeight;
  if(canvas.height!==viewHeight)canvas.height=viewHeight;
  canvas.style.width=`${width}px`;canvas.style.height=`${height}px`;
  canvas.style.left=`${x}px`;canvas.style.top=`${y}px`;
  setCamera({left:0,top:viewTop,width:WIDTH});
  canvasDirty=true;
}
function tick(now) {
  frame=requestAnimationFrame(tick);let game=visibleGame();if(!game||suspended||document.hidden)return;
  hud.updateTime(now,game,$('setup').hidden&&$('result').hidden);
  if(animation){
    const {tick,done}=animation.clock(now);
    animation.tick=tick;
    collectDamageNumbers(animation,now);
    const effectTick=animation.shot?.effects.find(e=>e.kind==='explosion'||e.kind==='flame')?.tick;
    if(!animation.impactPlayed&&(effectTick===undefined?tick>(animation.shot?.duration||30)*.65:tick>=effectTick)){animation.impactPlayed=true;sound('impact',animation.shot?.weaponId);}
    if(done){
      scoreFrom=animation.points.map((points,seat)=>Math.min(points,game.tanks[seat].score));
      scoreStarted=now;animation=null;
      const next=playbackQueue.shift();
      if(next)animate(next.before,next.after,next.kind);
      else {render();scheduleCpu();}
      game=visibleGame();
    }
  }
  floatingDamage=floatingDamage.filter(item=>now-item.born<(item.reduced?1100:8400));
  if(canvasDirty||(animation&&now-lastDraw>=30)){
    updateCamera();
    const preview=movePreviewDirection&&canAct()&&game.tanks[game.turn].movesLeft?moveTarget(game,movePreviewDirection):null;
    drawBattle($('battlefield'),game,{aims,animation,time:now,viewportTop:camera.top,viewportLeft:camera.left,viewportWidth:camera.width,
      displayScale:Math.max(.2,$('battlefield').clientWidth/camera.width),
      movePreview:preview?.allowed?{seat:game.turn,x:preview.x}:null});
    guide.paint(game);lastDraw=now;canvasDirty=false;
  }drawScores(now);
}

function closeModal() { if($('modal').open)$('modal').close();modalKind=''; }
function modal(title,body,actions=[],kind='') {
  closeModal();modalKind=kind;$('modal').dataset.kind=kind;$('modalTitle').textContent=title;$('modalBody').replaceChildren(...body);$('modalActions').replaceChildren(...actions.map(({label,style='',run})=>{const b=node('button',label,`arcade-btn ${style}`);b.type='button';b.onclick=run;return b;}));$('modal').showModal();updateButtons();
}
function weaponPicker(catalog=false) {
  const game=currentGame();
  if(!catalog&&!canAct())return;
  const available=catalog?WEAPONS:game.tanks[game.turn].inventory.map(weaponById);
  const grid=node('div','','weapon-grid');
  grid.id='weaponGrid';
  const search=document.createElement('input');
  search.id='weaponSearch';
  search.placeholder='Find a weapon';
  search.type='search';
  search.setAttribute('aria-label','Search weapons');
  const feedback=node('div','','weapon-search-feedback');
  const count=node('span','');
  count.setAttribute('role','status');
  const clear=node('button','Clear search','arcade-btn compact');
  clear.type='button';
  feedback.append(count,clear);
  function renderGrid(){
    const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const weapons=available.filter(w=>{
      const label=`${w.name} ${w.description} ${w.kind} ${w.theme||''}`.toLowerCase();
      return words.every(word=>label.includes(word));
    });
    feedback.hidden=!catalog&&!search.value;
    count.textContent=weapons.length?`${weapons.length} weapon${weapons.length===1?'':'s'}`:'No weapons found';
    clear.hidden=!search.value;
    grid.replaceChildren(...weapons.map(weapon=>{
      const row=node('div','','weapon-entry');
      row.style.setProperty('--weapon-color',weapon.color);
      const pick=node(catalog?'div':'button','','weapon-card');
      pick.dataset.weapon=weapon.id;
      const art=node('div','');
      art.innerHTML=weaponSvg(weapon);
      const label=node('div','','details');
      const hp=game?.rules&&game.rules.mode!=='classic';
      const damage=damageCard(weapon,hp);
      const stamp=node('div','','hit-stamp');
      const hit=node('span',damage.branch?'≤'+damage.total:damage.formula,'hit-power');
      hit.setAttribute('aria-label','Centered damage '+damage.formula);
      const zone=node('span',({Direct:'⊙',Splash:'◉',Wide:'◎'})[weapon.zone]+' '+weapon.zone,'zone '+weapon.zone);
      stamp.append(hit,zone);
      label.append(node('strong',weapon.name),stamp);
      if(catalog)label.append(node('small',weapon.description));
      pick.append(art,label);
      if(!catalog){
        pick.type='button';
        const selected=weapon.id===aims[game.turn].weaponId;
        pick.classList.toggle('selected',selected);
        pick.setAttribute('aria-pressed',String(selected));
        pick.onclick=()=>{
          if(!canAct())return;
          aims[game.turn].weaponId=weapon.id;
          openingHint='';
          if(session&&room.state.supportsCrossing)action('select',{weaponId:weapon.id});
          save?.touch(0);
          closeModal();render();
          $('weapon').focus();
        };
      }
      const details=document.createElement('details');
      const summary=node('summary',catalog?'Terrain and damage':weapon.motion);
      summary.setAttribute('aria-label',`Terrain and damage for ${weapon.name}`);
      details.append(summary);
      details.ontoggle=()=>{
        if(!details.open||details.children.length>1)return;
        const stats=node('div','','weapon-stats');
        stats.append(node('span','Full hits '+damage.formula+' · up to '+damage.total));
        stats.append(node('span',weapon.direct?'Direct hit required':weapon.zone+' · nearby hits score less'));
        if(damage.n>1)stats.append(node('span',damage.n+' impacts, each scored separately'));
        if(weapon.bounces)stats.append(node('span',`${weapon.bounces} bounces`));
        const preview=node('div','','terrain-swatch');
        preview.innerHTML=terrainPreviewSvg(weapon);
        details.append(node('p',weapon.description),stats,node('small',terrainSummary(weapon),'terrain-note'),preview);
        if(!catalog){
          for(const d of grid.querySelectorAll('details[open]'))if(d!==details)d.open=false;
          requestAnimationFrame(()=>details.scrollIntoView({block:'nearest'}));
        }
      };
      row.append(pick,details);guide.preview(row,weapon);
      return row;
    }));
  }
  search.oninput=renderGrid;
  clear.onclick=()=>{search.value='';renderGrid();search.focus();};
  renderGrid();
  modal(catalog?`The arsenal · ${WEAPONS.length} weapons`:'Choose your weapon',[search,feedback,grid],[],catalog?'arsenal':'weapons');
}
function rules() {
  const list=document.createElement('ol');
  list.className='help-list';
  for(const value of [
    'Each tank gets ten random, different weapons. Every weapon can be fired once.',
    'Take turns firing. Angle 0° points right, 90° points straight up, and 180° points left. Power controls launch speed.',
    'Classic: ten shots each. Highest individual score wins. Damage to yourself or a teammate gives points to an opponent.',
    'Deathmatch: each tank starts with 500 HP. Keep firing until one team remains. Fresh weapons arrive after every ten shots.',
    'Survival: fight stronger waves. Recover up to 100 HP and reload each wave. Downed teammates return with 100 HP.',
    'In health battles, friendly fire hurts, direct blasts hit 20% harder and big drops cost health. Stay clear of your teammate!',
    'Wind is optional. The arrow shows which way the wind pushes your shot.',
    'Before firing, you may move left or right. Each tank gets four moves for the whole game, each up to five tank lengths. Moving keeps your turn.',
    'Terrain sketches show the solid resulting ground against the dashed original surface. Bedrock limits depth, and tunnels collapse into open trenches.',
    'Every weapon launches in an arc. Energy rounds release their effect on impact. Other weapons roll, bounce, dig, build or spread out. All hits finish before the next turn. Moving is safe.',
    'Your local battle saves after each action when browser storage is available. Multiplayer rooms save your seat so you can reconnect.'
  ])list.append(node('li',value));
  modal('How to play',[list],[{label:`Browse ${WEAPONS.length} weapons`,style:'primary',run:()=>weaponPicker(true)},{label:'Got it',run:closeModal}],'rules');
}
function settings() {
  const switches=node('div','','settings-toggles');const soundLabel=node('label',''),input=document.createElement('input');input.type='checkbox';input.checked=preferences.sound;input.onchange=()=>{preferences.sound=input.checked;write('arcade.tanks.preferences.v1',preferences);};soundLabel.append(input,node('span','Battle sounds'));
  const speedLabel=node('label','Animation speed'),speed=document.createElement('select');speed.innerHTML='<option value="normal">Normal</option><option value="fast">Fast</option>';speed.value=preferences.speed;speed.onchange=()=>{preferences.speed=speed.value;write('arcade.tanks.preferences.v1',preferences);};speedLabel.append(speed);switches.append(soundLabel,speedLabel);
  const alert=mp?.getTurnAlertSettings();
  const actions=[];
  const body=[switches];
  if(!hud.compact)body.push(node('p','A saved shot resumes at the next turn after a reload.'),
    node('p',`Multiplayer turn sound is ${alert?.soundEnabled?'on':'off'}. Desktop turn notifications use your browser notification setting.`));
  if(hud.compact){
    const details=[$('aimStep'),$('previousShot'),$('shotRecap')]
      .filter(el=>!el.hidden).map(el=>el.textContent);
    if(details.length)body.push(node('p',details.join(' · ')));
    actions.push({label:'Read instructions',run:()=>{closeModal();$('aimRead').click();}},
      {label:$('landscape').getAttribute('aria-pressed')==='true'?'Exit wide view':'Full screen',
        run:()=>{closeModal();$('landscape').click();}});
    if(session){
      body.push(node('p',$('connection').textContent+' · '+session.code));
      if(!$('invite').hidden)actions.push({label:'Invite',run:()=>{closeModal();$('invite').click();}});
      actions.push({label:'Leave room',style:'danger',run:askLeave});
    }else actions.push({label:'New game',run:confirmNew});
  }
  actions.push({label:'How to play',run:rules},{label:'Test Range',run:()=>openPractice(false)},
    {label:'Solo challenges',run:()=>openPractice(true)},
    {label:alert?.soundEnabled?'Mute turn sound':'Enable turn sound',run:()=>{mp?.setTurnSoundEnabled(!alert?.soundEnabled);settings();}},
    {label:'Enable notifications',run:async()=>{await mp?.requestTurnNotifications();closeModal();}});
  modal('Settings',body,actions,'settings');
}
function confirmNew() {
  if(session){message('Use the room rematch button after this battle, or Leave to start a different game.');return;}
  if(!localGame||localGame.finished){showSetup();return;}
  modal('Start a new battle?',[node('p','The next battle will replace this saved local battle when you press Start battle.')],[{label:'Keep playing',run:closeModal},{label:'Game setup',style:'gold',run:showSetup}],'new');
}

/** Precise, one-unit touchscreen adjustments for all three sliders. */
function updatePrecisionButtons() {
  const allowed=canAct(),game=currentGame();
  const movable=allowed&&!!game&&game.tanks[game.turn].movesLeft>0;
  for(const [id,low,high,canChange] of [
    ['angle',0,180,allowed],['power',1,100,allowed],['moveDistance',1,5,movable]
  ]) {
    const value=Number($(id).value);
    $((id==='moveDistance'?'move':id)+'Minus').disabled=!canChange||value<=low;
    $((id==='moveDistance'?'move':id)+'Plus').disabled=!canChange||value>=high;
  }
}
function stepSlider(id,delta) {
  if(!canAct())return;
  if(id==='moveDistance'&&currentGame().tanks[currentGame().turn].movesLeft<=0)return;
  const slider=$(id),low=Number(slider.min),high=Number(slider.max);
  const next=Math.max(low,Math.min(high,Number(slider.value)+delta));
  if(next===Number(slider.value))return;
  slider.value=String(next);
  if(id==='moveDistance')updateMoveDistance();
  else aimInput(id,id);
}
function renderMoveDistance() {
  const n=Number($('moveDistance').value);
  $('moveAmount').textContent=n+' tank length'+(n===1?'':'s');
}
function updateMoveDistance() {
  if(!canAct())return;
  const seat=currentGame().turn;
  aims[seat].moveLength=Number($('moveDistance').value);
  movePreviewDirection ||= seat===0?1:-1;
  renderMoveDistance();save?.touch();updateButtons();resizeCanvas();
}
function previewMove(direction) {
  if(!canAct())return;
  movePreviewDirection=direction;
  updateButtons();resizeCanvas();
}

function aimInput(kind, source, commit = true) {
  if(!canAct())return;
  const aim = aims[currentGame().turn];
  const slider = $(kind), number = $(kind+'Number');
  const raw = $(source).value;
  const low = Number(slider.min), high = Number(slider.max);
  const n = raw === '' ? aim[kind] : Number(raw);
  if(!Number.isFinite(n) || (!commit && (raw === '' || n < low || n > high)))return;
  const value = Math.max(low, Math.min(high, Math.round(n)));
  aim[kind] = value;
  slider.value = value;
  if(commit)number.value = value;
  if(openingHint){openingHint='';setNote('shotRecap','');resizeCanvas();}
  canvasDirty = true;
  save?.touch();updatePrecisionButtons();
}
async function fire() {if(!canAct())return;const game=currentGame(),a=aims[game.turn],intent={type:'fire',weaponId:a.weaponId,angle:a.angle,power:a.power};if(session)await action('fire',{weaponId:intent.weaponId,angle:intent.angle,power:intent.power});else await localAction(intent);}
async function move(sign) {
  const game=currentGame();
  if(!canAct()||!game.tanks[game.turn].movesLeft||!moveTarget(game,sign).allowed)return;
  const distance=aims[game.turn].moveLength*TANK_WIDTH*sign;
  movePreviewDirection=0;
  if(session)await action('move',{distance});else await localAction({type:'move',distance});
}
function leaveForArcade() {
  window.dispatchEvent(new Event('tanksleave'));
  persistRoom();cancelCpu();suspended=true;stopNetwork();closeModal();
  if(window.ArcadeSave&&typeof window.ArcadeSave.goHome==='function')return window.ArcadeSave.goHome();
  if(window.ArcadeMultiplayer&&typeof window.ArcadeMultiplayer.goHome==='function')return window.ArcadeMultiplayer.goHome();
  window.location.href='../index.html';
}
async function leaveWithSave(run) {
  if(await saveBattle())return run();
  modal('Battle could not save',[node('p','Browser storage is unavailable. Leaving this page can lose your current battle.')],
    [{label:'Keep playing',run:closeModal},{label:'Leave anyway',style:'danger',run}],'unsaved');
}
function home() {
  const game=currentGame();
  if(!$('setup').hidden||!game||game.finished&&!animation||!$('result').hidden)return leaveWithSave(leaveForArcade);
  const text=session?'Your seat stays available while the room is open.':'Your battle will be saved so you can come back later.';
  modal('Leave the battle?',[node('p',text)],[
    {label:'Keep playing',style:'gold',run:closeModal},
    {label:'Arcade Home',run:()=>{closeModal();leaveWithSave(leaveForArcade);}}
  ],'confirm-home');
  $('modalActions').firstElementChild.focus();
}
function openPractice(challenge) {
  return leaveWithSave(()=>{
    const url=new URL('range.html',location.href);
    if(challenge)url.searchParams.set('challenge','1');
    if(session)url.searchParams.set('from','room');
    else if(localGame)url.searchParams.set('from','local');
    persistRoom();cancelCpu();suspended=true;
    window.location.href=url.href;
  });
}
async function resumeLocal() {
  if(session)return;
  if(localGame){$('setup').hidden=true;render();scheduleCpu();return;}
  if(!await save?.load())message('The saved battle could not load.',true);
}
function askLeave() {
  modal('Leave this room?',[node('p','Leaving closes your seat. Arcade Home keeps it available for reconnecting.')],
    [{label:'Stay',run:closeModal},{label:'Leave room',style:'danger',run:async()=>{await leaveRoom();closeModal();}}],'leave');
}
async function copyRoomCode() {
  if(!session)return;
  try{
    await navigator.clipboard.writeText(session.code);message('Room code copied.');
    setTimeout(()=>{if($('message').textContent==='Room code copied.')setNote('message','');},1500);
  }
  catch{modal('Room code',[node('p',session.code)],[{label:'Done',run:closeModal}],'code');}
}

$('difficulty2').innerHTML=$('difficulty').innerHTML;
$('localStart').onclick=()=>startLocal();
$('quickPlay').onclick=()=>startLocal(true);
for(const id of ['mode','battleMode','formation'])$(id).onchange=updateSetup;
$('resumeLocal').onclick=resumeLocal;
for(const [id,challenge] of [['setupRange',false],['setupChallenge',true]]){
  $(id).onclick=event=>{event.preventDefault();openPractice(challenge);};
}
$('terrain').onchange=updateSetup;for(const id of ['color0','color1'])$(id).oninput=()=>{if(id==='color0')chosenOwnColor=true;else chosenSecondColor=true;updateSetup();};
$('create').onclick=()=>enter('create');$('join').onclick=()=>enter('join');$('resumeRoom').onclick=()=>enter('resume');$('joinCode').oninput=()=>{$('joinCode').value=$('joinCode').value.toUpperCase().replace(/[^A-Z0-9]/g,'');};$('joinCode').onkeydown=e=>{if(e.key==='Enter')enter('join');};
$('configureRoom').onclick=()=>action('configure',{color:$('lobbyColor').value,...(room?.hostPlayerId===session?.playerId?{terrainType:$('lobbyTerrain').value}:{})});$('startRoom').onclick=async()=>{if(await action('configure',{color:$('lobbyColor').value,terrainType:$('lobbyTerrain').value,...(!room?.state?.rules&&setupRules()?{rules:setupRules()}:{})}))await action('start');};
$('weapon').onclick=()=>weaponPicker();$('fire').onclick=fire;$('moveLeft').onclick=()=>move(-1);$('moveRight').onclick=()=>move(1);$('moveDistance').oninput=updateMoveDistance;
for(const [id,direction] of [['moveLeft',-1],['moveRight',1]]){
  $(id).addEventListener('pointerenter',()=>previewMove(direction));
  $(id).addEventListener('focus',()=>previewMove(direction));
  $(id).addEventListener('pointerleave',()=>previewMove(0));
  $(id).addEventListener('blur',()=>previewMove(0));
}
for(const id of ['angle','power','moveDistance'])for(const [suffix,step] of [['Minus',-1],['Plus',1]])$((id==='moveDistance'?'move':id)+suffix).onclick=()=>stepSlider(id,step);
for(const kind of ['angle','power']){
  const numberId = kind+'Number';
  $(kind).oninput = () => aimInput(kind,kind);
  $(numberId).oninput = () => aimInput(kind,numberId,false);
  $(numberId).onblur = () => aimInput(kind,numberId);
}
$('newGame').onclick=confirmNew;$('settings').onclick=settings;$('setupHelp').onclick=rules;$('modalClose').onclick=closeModal;$('modal').addEventListener('close',()=>{modalKind='';});
$('playAgain').onclick=async()=>{
  if(currentGame()?.waveCleared){
    if(session)return action('nextWave');
    if(busy)return;
    localGame=applyAction(localGame,{type:'nextWave'});aims=initialAims(localGame);stopAnimation();render();await saveBattle();scheduleCpu();return;
  }
  if(session)action('rematch');else showSetup();
};
$('retryBattle').onclick=()=>{if(!session&&soloStart&&!busy)beginLocal(clone(soloStart));};
$('resultSetup').onclick=()=>session?askLeave():showSetup();
$('leave').onclick=$('lobbyLeave').onclick=askLeave;
$('roomCode').onclick=$('lobbyCode').onclick=copyRoomCode;
$('invite').onclick=()=>{if(session){mp?.invite('tanks',session.code,'Tank Tactics');message('Invitation sent to Nearby Arcade.');}};
for(const id of ['home','setupHome','lobbyHome','resultHome'])$(id).onclick=home;
window.addEventListener('resize',resizeCanvas);new ResizeObserver(resizeCanvas).observe($('arena'));
window.addEventListener('pagehide',()=>{persistRoom();save?.saveNow();suspended=true;stopNetwork();cancelCpu();});
window.addEventListener('pageshow',()=>{suspended=false;if(session){connectSocket();startPolling();refresh();}scheduleCpu();});
window.addEventListener('arcadepause',()=>{persistRoom();save?.saveNow();suspended=true;stopNetwork();cancelCpu();closeModal();});
window.addEventListener('arcaderesume',()=>{suspended=false;if(session){connectSocket();startPolling();refresh();}scheduleCpu();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){save?.saveNow();cancelCpu();stopAnimation();}else if(!suspended){if(session){connectSocket();refresh();}render();scheduleCpu();}});
window.addEventListener('online',()=>{if(session&&!suspended){connectSocket();refresh(true);}});
window.addEventListener('offline',()=>{if(session){renderConnection();updateButtons();}});
window.addEventListener('keydown',event=>{
  if(!$('setup').hidden||$('modal').open||event.target.closest?.('input,select,textarea,button'))return;
  if(event.key===' '&&canAct()){event.preventDefault();if(!event.repeat)fire();}
  else if(event.key==='ArrowLeft'&&canAct()){event.preventDefault();stepSlider('angle',1);}
  else if(event.key==='ArrowRight'&&canAct()){event.preventDefault();stepSlider('angle',-1);}
});

Object.defineProperty(window,'TanksGame',{value:Object.freeze({getState:()=>currentGame()?clone(currentGame()):null,getDebug:()=>({mode:session?'network':playMode,animating:!!animation,playbackTick:animation?.tick??null,busy,camera:{...camera},damageNumbers:floatingDamage.map(d=>({x:d.x,y:d.y,amount:d.amount,ageMs:Math.max(0,performance.now()-d.born)})),session:session?{code:session.code,playerId:session.playerId,transport:session.transport}:null,room:room?clone(room):null}),getWeapons:()=>clone(WEAPONS),capture:()=>capture()}),writable:false});
const query=new URLSearchParams(location.search),joinCode=(query.get('room')||query.get('join')||query.get('code')||'').toUpperCase().slice(0,6);$('joinCode').value=joinCode;if(joinCode||query.get('online')==='1')$('mode').value='network';
if(joinCode||query.get('online')==='1')save?.setExternalSession(true);
for(const seat of [2,3]){
  const el=$('score0').cloneNode(true);el.hidden=true;el.id='score'+seat;
  for(const child of el.querySelectorAll('[id]'))child.id=child.id.slice(0,-1)+seat;
  document.querySelector('.scores').append(el);
}
const hud=initBattleHud(render);
const guide=initPlayGuide({currentGame,canAct,resizeCanvas,previewMove,getCamera:()=>camera});
initBattleView(resizeCanvas);updateSetup();render();frame=requestAnimationFrame(tick);
mp?.onStatus(updateTransport);
if(mp)mp.ready().then(async()=>{
  updateTransport();
  if(query.get('resumeRoom')==='1'&&savedRoom()){
    await enter('resume');
    if(session){
      const url=new URL(location.href);
      url.searchParams.delete('resumeRoom');
      history.replaceState(history.state,'',url);
    }
  }
}).catch(()=>message('The Arcade connection is not ready. Local play is available.',true));
if(save){
  saveReady=save.register({id:'tanks',title:'Tank Tactics',version:1,capture,restore,meaningful:()=>!!localGame||save.hasSave(),summary:()=>localGame?localGame.tanks.map(t=>t.name+' '+(t.hp===undefined?t.score:t.hp+' HP')).join(' · '):'',startFresh:showSetup});
  saveReady.then(updateSetup);
}
