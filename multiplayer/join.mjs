// The host's code is the only routing identifier. A seat is taken by the
// existing client inside the chosen game, never by a public link preview.
import { SHARED_ACTIVITY_IDS } from './models/shared-activity-validator.js';
import { savedCloudRooms } from './chat-alerts.mjs';

const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const WORKER = 'https://arcade-chess.jonathanjablon.workers.dev';
const NO_ROOM = 'Check the room code or ask for a new one.';
const unavailable = {
  started: 'This round has already started. Ask to join the next round.',
  closed: 'That room has ended. Ask for a new code.',
  locked: 'This room is locked. Ask the host to unlock it.',
  full: 'This room is full. Ask the host for another seat.'
};

// These are the same controls and keys used for manual join and resume.
// Keep stop/resume, game-specific privacy checks and seat assignment in
// their original implementations. A code on an ordinary game page remains
// a prefill. Only a deliberate invitation or Home submission calls this.
const adapters = {
  'chess': ['chessJoinName','onlineJoinCode','onlineJoinBtn','onlineResumeBtn','arcadeChess_onlineSession_v1'],
  'checkers': ['ck-online-name','ck-online-code','ck-online-join','ck-online-resume','arcade_checkers_online_v1'],
  'dots': ['dotsOnlineName','dotsOnlineCode','dotsOnlineJoin','dotsOnlineResume','arcade_dots_online_v1'],
  'memory': ['memoryOnlineName','memoryOnlineCode','memoryOnlineConnect','memoryOnlineResume','arcade_memory_online_room_v1'],
  'sorry': ['onlineName','onlineJoinCode','joinOnlineBtn','resumeOnlineBtn','arcadeSorry_onlineSession_v1'],
  'monopoly': ['onlineName','onlineCode','joinOnlineBtn','resumeOnlineBtn','arcade_monopoly_online_v1'],
  'tic-tac-toe': ['ttt-online-name','ttt-online-code','#ttt-online-join-row button.primary','ttt-online-resume','arcade_tictactoe_online_room_v1'],
  'guess-who': ['nickname','joinCode','join','resume','arcade.guessWho.@.v1'],
  'tanks': ['nickname','joinCode','join','resumeRoom','arcade.tanks.room.@.v1'],
  'upwords': ['nickname','joinCode','join','resumeRoom','arcade.upwords.room.@.v1'],
  'chat': ['joinName','joinCode','joinSubmitBtn','resumeBtn','arcadeChat_session_v1'],
  'shared-activity': ['shared-name','shared-code','shared-join','shared-resume','arcade_shared_room_@activity_v1']
};

export function targetFolder(route) {
  if (!Object.hasOwn(adapters,route?.game)) throw Error('This game needs a newer Arcade. Refresh and try again.');
  if (route.game === 'shared-activity') {
    if (!SHARED_ACTIVITY_IDS.includes(route.activity)) throw Error('That activity is unavailable. Refresh and try again.');
    return route.activity;
  }
  return route.game === 'chat' ? 'chat-room' : route.game;
}

function stored(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function membership(route, code, transport) {
  const key = adapters[route.game][4].replace('@activity',route.activity).replace('@',transport);
  const saved = stored(key);
  const seat = saved?.session || saved;
  if (seat?.code === code && (seat.transport || 'cloudflare') === transport && typeof seat.token === 'string' && seat.token.length >= 16) return seat;
  if (route.game === 'chat' && transport === 'cloudflare') {
    try { return savedCloudRooms(localStorage).find(item => item.code === code); } catch {}
  }
  return null;
}

async function resolve(shell, code, nearby) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let response;
  try {
    if (nearby) response = await shell.resolveNearbyCode(code);
    else {
      const origin = window.ArcadeMultiplayer?.workerOrigin || WORKER;
      const reply = await fetch(origin + '/api/arcade/rooms/' + code + '/resolve',
        {signal:controller.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
      response = {status:reply.status,body:await reply.json()};
    }
  } catch {
    throw Error(nearby ? 'Reconnect to Nearby Arcade and try again.' : 'Could not reach the Arcade. Check your connection and try again.');
  } finally { clearTimeout(timer); }
  if (response?.status !== 200 || !response.body?.ok) {
    if (response?.status === 404) throw Error(nearby ? 'No Nearby room matches. For an Internet room, disconnect Nearby first.' : NO_ROOM);
    throw Error(response?.body?.error || NO_ROOM);
  }
  return response.body;
}

const joinedFrames = new WeakSet();
function launch(shell, folder, code, onOpen) {
  const previous = document.getElementById('shellGameFrame');
  if (!shell.openGame(folder,code)) throw Error('This game could not open. Refresh the Arcade and try again.');
  const frame = document.getElementById('shellGameFrame');
  if (!frame) throw Error('The game did not open.');
  if(frame!==previous)onOpen?.(frame);
  // A browser reload restores ?game=...&room=... and starts a prefilled
  // iframe before the group reconnects. Reuse it, but never resubmit a join.
  if (frame === previous) {
    if (joinedFrames.has(frame)) return Promise.resolve(null);
    if (frame.contentDocument?.readyState === 'complete' &&
        frame.contentWindow.location.origin === location.origin) return Promise.resolve(frame);
  }
  return new Promise((accept,reject) => {
    function finish(error) {
      clearTimeout(timer);
      frame.removeEventListener('load',loaded);
      window.removeEventListener('arcade:game-closed',closed);
      if (error) reject(error); else accept(frame);
    }
    function closed(){ finish(Error('Game closed.')); }
    function loaded(){ finish(); }
    const timer = setTimeout(()=>finish(Error('This game took too long to open. Please try again.')),25000);
    frame.addEventListener('load',loaded);
    window.addEventListener('arcade:game-closed',closed);
  });
}

function acceptInvite(frame, code, button) {
  const game = frame.contentWindow;
  return new Promise((accept,reject) => {
    function finish(error) {
      clearTimeout(timer);
      game.removeEventListener('arcade:joined',joined);
      game.removeEventListener('arcade:join-error',failed);
      window.removeEventListener('arcade:game-closed',closed);
      if (error) reject(error); else accept();
    }
    function closed(){ finish(Error('Game closed.')); }
    function failed(event){ if(event.detail?.code === code) finish(Error(event.detail.error || NO_ROOM)); }
    function joined(event){
      if (event.detail?.code !== code) return;
      // Newly joined viewers should see the board, not the room controls.
      joinedFrames.add(frame);
      game.document.getElementById('shared-close')?.click();
      finish();
    }
    const timer = setTimeout(()=>finish(Error('Could not confirm the join. Check the room in the game.')),16000);
    window.addEventListener('arcade:game-closed',closed);
    game.addEventListener('arcade:joined',joined);
    game.addEventListener('arcade:join-error',failed);
    button.click();
  });
}

// Collect a fresh name before opening the game or requesting a seat.
// Resumes use their existing token. Nearby already has a locked identity.
function askJoinName() {
  return new Promise((resolve,reject)=>{
    const dialog=document.createElement('dialog');
    dialog.id='roomNamePrompt';
    dialog.setAttribute('aria-labelledby','roomNameTitle');
    dialog.style.cssText='width:min(92vw,390px);box-sizing:border-box;margin:auto;padding:22px;border:1px solid #21dcff;border-radius:20px;background:#141a33;color:white;box-shadow:0 0 0 100vmax #060a1ddb';
    dialog.innerHTML=`<form style="display:grid;gap:16px">
      <label id="roomNameTitle" for="roomJoinName" style="font-size:24px;font-weight:900;color:#ffce3a">What’s your name?</label>
      <input id="roomJoinName" autofocus required autocomplete="off" enterkeyhint="go" maxlength="18" placeholder="Your name" style="box-sizing:border-box;width:100%;background:#090d1e;color:white;border:1px solid #aab5d9;padding:12px;border-radius:12px;font-size:18px">
      <div style="display:flex;gap:10px">
        <button type="button" style="flex:1;padding:12px;background:#283351;color:white;border:0;border-radius:12px;font-weight:800">Cancel</button>
        <button type="submit" style="flex:2;padding:12px;background:#21dcff;color:#090d1e;border:0;border-radius:12px;font-size:17px;font-weight:900">Join room</button>
      </div></form>`;
    const input=dialog.querySelector('input');
    const submit=dialog.querySelector('[type=submit]');
    const clean=()=>input.value.trim().replace(/\s+/g,' ');
    input.oninput=()=>{
      const name=clean();
      submit.disabled=!name;
      submit.style.opacity=name?'1':'.45';
      input.setCustomValidity(!name || /^(guest|player)([ _-]*\d+)?$/i.test(name) ? 'Enter your own name.' :
        /^[\p{L}\p{N}][\p{L}\p{N} _.'-]*$/u.test(name)?'':'Start with a letter or number and leave out special symbols.');
    };
    input.oninput();
    dialog.querySelector('form').onsubmit=e=>{e.preventDefault();dialog.close(clean());};
    dialog.querySelector('[type=button]').onclick=()=>dialog.close();
    dialog.onclose=()=>{
      dialog.remove();
      if(dialog.returnValue)resolve(dialog.returnValue);
      else reject(Error('Join canceled.'));
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}

async function performJoin(input, {onOpen,stillHere}={}) {
  const initialFrame=document.getElementById('shellGameFrame');
  if(stillHere&&!stillHere())throw Error('Join canceled.');
  const shell = window.ArcadeShell;
  if (!shell) throw Error('The Arcade is still opening. Please try again.');
  const nearby = !!shell.getNearbyState()?.active;
  const transport = nearby ? 'nearby' : 'cloudflare';
  const value = String(input || '').trim();
  // Emulator City requires a separate private invitation. Never put its
  // key in history, route lookup, storage or the iframe URL.
  const retro = /^(?:https:\/\/[^#]+#retro=)?([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}\.[0-9a-f]{48})$/i.exec(value);
  if (retro) {
    if (nearby) throw Error('Disconnect Nearby before joining an Internet room.');
    const name=await askJoinName();
    if (stillHere && !stillHere()) throw Error('Join canceled.');
    const frame = await launch(shell,'retro','',onOpen);
    const doc = (frame || document.getElementById('shellGameFrame')).contentDocument;
    doc.getElementById('joinRoom').click();
    doc.getElementById('joinName').value = name;
    doc.getElementById('joinCode').value = retro[1];
    doc.getElementById('joinForm').requestSubmit();
    return 'retro';
  }
  const code = value.toUpperCase();
  if (!CODE.test(code)) throw Error('Enter the six letters and numbers shown by the host.');
  const route = await resolve(shell,code,nearby);
  if(initialFrame!==document.getElementById('shellGameFrame') || (stillHere&&!stillHere()))throw Error('Join canceled.');
  if (!!shell.getNearbyState()?.active !== nearby) throw Error('Your connection changed. Please try again.');
  const folder = targetFolder(route);
  const prior = membership(route,code,transport);
  if (route.unavailable && !prior) {
    const error=Error(unavailable[route.unavailable] || NO_ROOM);
    if (['full','started'].includes(route.unavailable) && !['shared-activity','chat'].includes(route.game)) {
      error.nextRound = folder;
    }
    throw error;
  }
  const name = !nearby && !prior ? await askJoinName() : null;
  if(initialFrame!==document.getElementById('shellGameFrame') || (stillHere&&!stillHere()))throw Error('Join canceled.');
  if(!!shell.getNearbyState()?.active!==nearby)throw Error('Your connection changed. Please try again.');
  const frame = await launch(shell,folder,code,onOpen);
  if (!frame) return folder;
  const game = frame.contentWindow;
  if (game.location.origin !== location.origin || new URL(game.location.href).searchParams.get('room') !== code) throw Error('The game invitation could not open.');
  // The shell already resumes an existing cloud chat during its own boot.
  if (route.game === 'chat' && new URL(game.location.href).searchParams.get('resumeChat') === code) return folder;
  await game.ArcadeMultiplayer?.ready?.();
  if (!frame.isConnected || game.ArcadeMultiplayer?.getStatus().effectiveTransport !== transport) throw Error('Your connection changed. Please try again.');
  const [nickname,field,join,resume] = adapters[route.game];
  const get = id => game.document.getElementById(id);
  if (nickname && name) {
    const field=get(nickname);
    field.value=name;
    field.dispatchEvent(new game.Event('input',{bubbles:true}));
  }
  const buttonId = prior ? resume : join;
  const button = buttonId.startsWith('#') ? game.document.querySelector(buttonId) : get(buttonId);
  if (!button || button.disabled || !get(field)) throw Error('This game is not ready to join. Please try again.');
  get(field).value = code;
  await acceptInvite(frame,code,button);
  return folder;
}

let joining = null;
export function joinByCode(input, options) {
  if (joining) return Promise.reject(Error('Already joining a room.'));
  joining = performJoin(input,options).finally(()=>{ joining = null; });
  return joining;
}
