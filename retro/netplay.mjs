/* Numbered, delay-based lockstep for the pinned emulator. No media or ROM transfer. */
import {EMULATOR_VERSION} from './emulator.mjs';
import {NETPLAY_CORES} from './netplay-driver.mjs';

export const NETPLAY_PROTOCOL = 1;
export const SUPPORTED_SYNC_CORES = NETPLAY_CORES;
const HASH = /^[a-f0-9]{64}$/;
const EPOCH = /^[a-f0-9]{24}$/;
const CHUNK_BYTES = 12 * 1024;
const MAX_STATE_BYTES = 64 * 1024 * 1024;
const MAX_AHEAD = 48;
const CHECK_INTERVAL = 120;
const WAIT_TIMEOUT = 20000;
const zero = () => Array(24).fill(0);
const noInput = () => Array.from({length:4}, zero);
const noop = () => {};
const now = () => performance.now();
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('');
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype,null].includes(Object.getPrototypeOf(value));

export async function sha256(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), x => x.toString(16).padStart(2,'0')).join('');
}

export function createSyncConfiguration({core,legacy=false,coreOptions={},biosHash='',fileName='game.rom'}={}) {
  if (!SUPPORTED_SYNC_CORES.includes(core)) throw Error('Synchronized play is not available for this emulator. Use streaming for this console.');
  if (typeof legacy !== 'boolean' || (biosHash !== '' && !HASH.test(biosHash))) throw Error('Invalid synchronized emulator settings.');
  if (!plain(coreOptions) || Object.keys(coreOptions).length > 160) throw Error('Invalid synchronized console options.');
  const options = {};
  for (const name of Object.keys(coreOptions).sort()) {
    const value = coreOptions[name];
    if (!/^[A-Za-z0-9_.-]{1,120}$/.test(name) || ['__proto__','constructor','prototype'].includes(name) || typeof value !== 'string' || value.length > 160 || /[\x00-\x1f]/.test(value)) throw Error('Invalid synchronized console option.');
    options[name] = value;
  }
  if (typeof fileName !== 'string' || !fileName || fileName.length > 255 || /[\/\\\x00-\x1f]/.test(fileName)) throw Error('Invalid game filename.');
  const config = {core,legacy,coreOptions:options,biosHash,fileName};
  if (new TextEncoder().encode(JSON.stringify(config)).byteLength > 24000) throw Error('Too many console settings for synchronized play.');
  return config;
}

export async function syncManifest(game, configuration) {
  const config = createSyncConfiguration(configuration);
  if (!HASH.test(game?.sha256 || '') || game.core !== config.core) throw Error('Verify the game and emulator before creating synchronized play.');
  return {protocol:NETPLAY_PROTOCOL,runtime:EMULATOR_VERSION,core:config.core,romHash:game.sha256,configurationHash:await sha256(new TextEncoder().encode(JSON.stringify(config)))};
}

export async function verifySyncConfiguration(configuration, manifest) {
  const config = createSyncConfiguration(configuration);
  if (manifest?.protocol !== NETPLAY_PROTOCOL || manifest.runtime !== EMULATOR_VERSION || manifest.core !== config.core || !HASH.test(manifest.romHash || '') || !HASH.test(manifest.configurationHash || '')) throw Error('This room uses a different synchronized-play version. Refresh Arcade on both devices.');
  const digest = await sha256(new TextEncoder().encode(JSON.stringify(config)));
  if (digest !== manifest.configurationHash) throw Error('The host’s emulator settings did not match the room. Rejoin with a fresh invitation.');
  return config;
}

export function validFrameInput(values) {
  return Array.isArray(values) && values.length === 24 && values.every((x,i) => Number.isInteger(x) && x >= 0 && x <= (i < 16 ? 1 : 32767));
}

function encode(bytes) {
  let value = '';
  for (let i=0;i<bytes.length;i++) value += String.fromCharCode(bytes[i]);
  return btoa(value);
}
function decode(value) {
  if (typeof value !== 'string' || value.length > CHUNK_BYTES * 4/3 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw Error('Invalid synchronized state chunk.');
  const raw = atob(value);
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/** Both peers run each numbered frame with exactly the same four controller snapshots.
 * All guest packets are checked against the current room slot owner and epoch.
 * A checkpoint barrier detects divergence instead of quietly showing different games.
 */
export class RetroNetplay {
  constructor({room,emulator,configuration,onStatus=noop,delay=3}={}) {
    if (!room?.room || room.room.mode !== 'sync') throw Error('Join a synchronized room first.');
    this.room = room;
    this.emulator = emulator;
    this.configuration = createSyncConfiguration(configuration);
    this.manifest = {...room.room.sync};
    this.host = room.isHost;
    this.memberId = room.memberId;
    this.hostId = room.room.hostId;
    this.onStatus = onStatus;
    this.delay = Math.max(2,Math.min(8,Number.isInteger(delay)?delay:3));
    this.phase = 'new';
    this.epoch = null;
    this.generation = 0;
    this.nextFrame = 0;
    this.receivedFrame = -1;
    this.sentFrame = -1;
    this.inputs = new Map();
    this.frames = new Map();
    this.localInputs = noInput();
    this.ready = new Set();
    this.acks = new Set();
    this.transfers = new Map();
    this.pending = new Map();
    this.checks = new Map();
    this.activePeers = [];
    this.lastProgress = now();
    this.lastStatus = '';
    this.roomSignature = '';
    this.timer = null;
    this.closed = false;
    this.startupMessages = [];
    this._hidden = () => { if (globalThis.document?.hidden) this.localInputs = noInput(); };
  }

  _status(type,message) {
    const key = type + ':' + message;
    if (key === this.lastStatus) return;
    this.lastStatus = key;
    this.onStatus({type,message,frame:this.nextFrame,delay:this.delay});
  }

  async start() {
    const initialRoom=this.room.room, initialBridge=this.emulator.bridge;
    if (this.phase !== 'new' || this.closed) throw Error('This synchronized session has already started or ended.');
    await verifySyncConfiguration(this.configuration,this.manifest);
    if (this.closed || this.room.room?.code !== initialRoom?.code || this.room.room?.mode !== 'sync' || this.emulator.bridge !== initialBridge) { this.closed=true; return; }
    if (!this.emulator.capabilities?.netplay) throw Error('This device cannot synchronize this emulator. Use a streaming room.');
    this.emulator.startNetplay({beforeFrame:info=>this._beforeFrame(info),onFrame:info=>this._afterFrame(info),onError:error=>this._fail(error?.message || 'The emulator could not keep an exact frame count.')});
    this.phase = 'waiting';
    this.timer = setInterval(()=>this._pump(),25);
    globalThis.document?.addEventListener('visibilitychange',this._hidden);
    this.roomSignature = this._roomSignature(this.room.room);
    if (this.host) await this.resynchronize();
    else {
      this._queue(this.hostId,{type:'hello',manifest:this.manifest});
      this._status('waiting','Matching game loaded. Waiting for the host to synchronize.');
    }
    for (const [id,message] of this.startupMessages.splice(0)) this.receive(id,message);
  }

  setInput(port,values) {
    if (!Number.isInteger(port) || port < 0 || port > 3 || !validFrameInput(values) || this.room.room?.slots[port] !== this.memberId) return false;
    this.localInputs[port] = values.slice();
    return true;
  }

  updateRoom(state) {
    if (this.closed) return;
    if (!state || state.mode !== 'sync' || state.hostId !== this.hostId || state.sync?.configurationHash !== this.manifest.configurationHash) { this.destroy(); return; }
    const signature = this._roomSignature(state);
    if (signature === this.roomSignature) return;
    this.roomSignature = signature;
    for (let port=0;port<4;port++) if (state.slots[port] !== this.memberId) this.localInputs[port] = zero();
    for (const id of this.ready) if (!state.members.some(m=>m.id===id&&m.connected)) this.ready.delete(id);
    if (this.host && this.phase !== 'new') this.resynchronize().catch(error=>this._fail(error.message));
    else if (!this.host && this.phase !== 'new') {
      this.phase = 'waiting';
      this._status('waiting','Player assignments changed. Waiting for the host to synchronize.');
    }
  }

  _roomSignature(state) {
    return JSON.stringify([state.slots,state.members.filter(m=>this.ready.has(m.id)).map(m=>[m.id,m.connected]).sort()]);
  }

  peerState(id,state) {
    if (this.closed) return;
    if (this.phase === 'new') return;
    if (state === 'open') {
      if (this.host) this._sendConfiguration(id);
      else if (id === this.hostId) this._queue(id,{type:'hello',manifest:this.manifest});
      return;
    }
    this.pending.delete(id);
    this.transfers.delete(id);
    if (this.host) {
      this.ready.delete(id);
      this.roomSignature = this._roomSignature(this.room.room);
      this.resynchronize().catch(error=>this._fail(error.message));
    } else if (id === this.hostId) {
      this.generation++;
      this.phase = 'waiting';
      this.incoming = null;
      this.frames.clear();
      this._status('waiting','Connection interrupted. Waiting to synchronize with the host again.');
    }
  }

  _sendConfiguration(id) {
    if (!this.host || !this.room.room?.members.some(m=>m.id===id&&m.connected&&id!==this.memberId)) return;
    this._queue(id,{type:'configuration',configuration:this.configuration,manifest:this.manifest});
  }

  receive(id,message) {
    if (this.closed || !plain(message) || !this.room.room?.members.some(m=>m.id===id&&m.connected) || (this.host ? id===this.memberId : id!==this.hostId)) return;
    if (this.phase === 'new') {
      if (this.startupMessages.length < 16) this.startupMessages.push([id,message]);
      return;
    }
    try {
      if (this.host) this._fromGuest(id,message);
      else this._fromHost(message);
    } catch (error) { this._fail(error.message); }
  }

  _fromGuest(id,m) {
    if (m.type === 'describe' && m.protocol === NETPLAY_PROTOCOL) { this._sendConfiguration(id); return; }
    if (m.type === 'hello') {
      if (!plain(m.manifest) || Object.keys(this.manifest).some(key=>m.manifest[key]!==this.manifest[key])) {
        this._queue(id,{type:'reject',reason:'mismatch'});
        return;
      }
      if (!this.ready.has(id)) {
        this.ready.add(id);
        this.roomSignature = this._roomSignature(this.room.room);
        this.resynchronize().catch(error=>this._fail(error.message));
      }
      return;
    }
    if (!this.ready.has(id) || m.epoch !== this.epoch) return;
    if (m.type === 'state-ready' && this.phase === 'transferring' && m.hash === this.stateHash) {
      this.acks.add(id);
      this.lastProgress = now();
      this._maybeStart();
    } else if (m.type === 'input') {
      this._acceptInput(id,m);
    } else if (m.type === 'check' && Number.isSafeInteger(m.frame) && m.frame >= this.nextFrame && m.frame <= this.nextFrame+this.delay+2 && m.frame % CHECK_INTERVAL === 0 && HASH.test(m.hash || '')) {
      let checks = this.checks.get(m.frame);
      if (!checks) this.checks.set(m.frame,checks=new Map());
      if (checks.has(id) && checks.get(id)!==m.hash) throw Error('A device reported conflicting game states. Resynchronize or use streaming.');
      checks.set(id,m.hash);
      this._maybeContinue();
    } else if (m.type === 'problem') {
      this._fail('A guest paused after a synchronization problem. Resynchronize or switch to streaming.');
    }
  }

  _fromHost(m) {
    if (m.type === 'configuration') return;
    if (m.type === 'reject') throw Error('The game or emulator does not match the host. Choose the identical game file.');
    if (m.type === 'state-begin') {
      if (!EPOCH.test(m.epoch || '') || !Number.isInteger(m.size) || m.size < 1 || m.size > MAX_STATE_BYTES || !HASH.test(m.hash || '') || !HASH.test(m.stateHash || '') || m.configurationHash !== this.manifest.configurationHash || !Number.isInteger(m.delay) || m.delay < 2 || m.delay > 8) throw Error('The host sent an invalid synchronization state.');
      this.generation++;
      this.phase = 'receiving';
      this.epoch = m.epoch;
      this.delay = m.delay;
      this.incoming = {bytes:new Uint8Array(m.size),hash:m.hash,stateHash:m.stateHash,index:0,offset:0};
      this._clearFrames();
      this.lastProgress = now();
      this._status('syncing','Receiving the host’s current game state…');
      return;
    }
    if (m.epoch !== this.epoch || !this.epoch) return;
    if (m.type === 'state-chunk' && this.phase === 'receiving' && this.incoming) {
      const incoming = this.incoming;
      if (m.index !== incoming.index) throw Error('A game-state chunk arrived out of order. Resynchronize the room.');
      const bytes = decode(m.data);
      if (bytes.length !== Math.min(CHUNK_BYTES,incoming.bytes.length-incoming.offset)) throw Error('A game-state chunk has the wrong length.');
      incoming.bytes.set(bytes,incoming.offset);
      incoming.offset += bytes.length;
      incoming.index++;
      this.lastProgress = now();
      if (incoming.offset === incoming.bytes.length) {
        const generation=this.generation;
        this._loadIncoming(incoming).catch(error=>{if(!this.closed&&generation===this.generation)this._fail(error.message);});
      }
    } else if (m.type === 'start' && this.phase === 'ready' && m.frame === 0) {
      this.phase = 'running';
      this.lastProgress = now();
      this._fillLocal();
      this._status('playing','Synchronized play connected. Each device runs the game.');
    } else if (m.type === 'frame' && ['running','checkpoint'].includes(this.phase)) {
      if (!Number.isSafeInteger(m.frame) || m.frame < 0 || m.frame > this.nextFrame+MAX_AHEAD || !Array.isArray(m.inputs) || m.inputs.length !== 4 || !m.inputs.every(validFrameInput)) throw Error('The host sent an invalid input frame.');
      if (m.frame <= this.receivedFrame) return;
      if (m.frame !== this.receivedFrame+1) throw Error('A synchronized input frame is missing. Resynchronize the room.');
      this.receivedFrame = m.frame;
      this.frames.set(m.frame,m.inputs.map(values=>values.slice()));
    } else if (m.type === 'continue' && this.phase === 'checkpoint' && m.frame === this.nextFrame) {
      this.phase = 'running';
      this.lastProgress = now();
      this._fillLocal();
    } else if (m.type === 'halt') {
      this._fail('Synchronized play paused. The host can resynchronize or switch to streaming.',false);
    }
  }

  async _loadIncoming(incoming) {
    this.phase = 'loading';
    const generation = this.generation;
    const digest = await sha256(incoming.bytes);
    if (this.closed || generation !== this.generation) return;
    if (digest !== incoming.hash) throw Error('The transferred game state did not pass its checksum.');
    if (!await this._restoreState(incoming.bytes,0,generation)) return;
    if (this.closed || generation !== this.generation) return;
    const actual = await this.emulator.netplayStateHash();
    if (this.closed || generation !== this.generation) return;
    if (actual !== incoming.stateHash) throw Error('This emulator could not restore the host’s exact game state. Use streaming for this game.');
    this.incoming = null;
    this.phase = 'ready';
    this._queue(this.hostId,{type:'state-ready',epoch:this.epoch,hash:actual});
    this.lastProgress = now();
    this._status('waiting','Game state verified. Waiting for the other devices…');
  }

  _clearFrames() {
    this.nextFrame = 0;
    this.receivedFrame = -1;
    this.sentFrame = -1;
    this.inputs.clear();
    this.frames.clear();
    this.checks.clear();
    this.frameSending = null;
    this.resumeSending = null;
    this.checking = false;
  }

  async _restoreState(bytes,frame,generation) {
    // A fresh epoch may arrive while the native engine finishes an older load.
    // Serialize those native tasks; stale completions never start a newer epoch.
    if (this.stateLoad) await this.stateLoad.catch(noop);
    if (this.closed || generation !== this.generation) return false;
    const task=Promise.resolve().then(()=>{
      if(this.closed||generation!==this.generation)return false;
      return this.emulator.loadNetplayState(bytes,frame);
    });
    this.stateLoad=task;
    try {await task;return !this.closed&&generation===this.generation;}
    finally {if(this.stateLoad===task)this.stateLoad=null;}
  }

  async resynchronize() {
    if (!this.host || this.closed || this.phase === 'new') return;
    const generation = ++this.generation;
    this.phase = 'waiting';
    this.transfers.clear();
    this.pending.clear();
    this.incoming = null;
    this.acks.clear();
    this._clearFrames();
    this.epoch = token();
    this.lastProgress = now();
    const state = this.room.room;
    if (!state) return;
    const missing = state.slots.some(id=>id && id!==this.memberId && (!this.ready.has(id) || !this.room.isDataOpen(id)));
    if (missing) {
      this._status('waiting','Waiting for assigned players to load the matching game or reconnect. Reassign an unused slot to continue.');
      return;
    }
    this.activePeers = [...this.ready].filter(id=>state.members.some(m=>m.id===id&&m.connected)&&this.room.isDataOpen(id));
    this.phase = 'preparing';
    this._status('syncing','Synchronizing the current game across devices…');
    const bytes = this.emulator.netplayState();
    if (!bytes?.byteLength || bytes.byteLength > MAX_STATE_BYTES) throw Error('This game state is too large for synchronized play. Use streaming.');
    // Reload the host too: every core begins the epoch from the identical snapshot.
    if (!await this._restoreState(bytes,0,generation)) return;
    if (this.closed || generation !== this.generation) return;
    const canonical = this.emulator.netplayState();
    const hash = await sha256(canonical);
    if (this.closed || generation !== this.generation) return;
    this.stateHash = await this.emulator.netplayStateHash();
    if (this.closed || generation !== this.generation) return;
    this.phase = 'transferring';
    for (const id of this.activePeers) this.transfers.set(id,{bytes:canonical,index:-1,offset:0,generation,hash});
    this._maybeStart();
  }

  _maybeStart() {
    if (this.phase !== 'transferring' || this.activePeers.some(id=>!this.acks.has(id))) return;
    this.resumeSending = {type:'start',epoch:this.epoch,frame:0};
    this.resumeSent = new Set();
    this.phase = 'starting';
    this._sendResume();
  }

  _sendResume() {
    if (!this.resumeSending) return;
    for (const id of this.activePeers) {
      if (this.resumeSent.has(id)) continue;
      if (!this.room.sendData(id,this.resumeSending)) return;
      this.resumeSent.add(id);
    }
    this.resumeSending = null;
    this.phase = 'running';
    this.lastProgress = now();
    this._fillLocal();
    this._status('playing',this.activePeers.length?'Synchronized play connected. Each device runs the game.':'Synchronized room open. Share the invitation to add players.');
  }

  _acceptInput(id,m) {
    if (!Number.isSafeInteger(m.frame) || m.frame < this.nextFrame || m.frame > this.nextFrame+MAX_AHEAD || !Array.isArray(m.ports) || m.ports.length > 4) return;
    const assigned = this.room.room.slots.flatMap((owner,port)=>owner===id?[port]:[]);
    if (assigned.length !== m.ports.length || !m.ports.every((item,index)=>plain(item)&&item.port===assigned[index]&&validFrameInput(item.values))) return;
    let inputs = this.inputs.get(m.frame);
    if (!inputs) this.inputs.set(m.frame,inputs=new Map());
    // Replays cannot change a frame that was already accepted.
    if (inputs.has(id)) return;
    inputs.set(id,m.ports.map(item=>({port:item.port,values:item.values.slice()})));
  }

  _fillLocal() {
    if (this.phase !== 'running' && this.phase !== 'checkpoint') return;
    const ports = this.room.room.slots.flatMap((owner,port)=>owner===this.memberId?[port]:[]);
    if (!ports.length) return;
    for (let frame=this.sentFrame+1;frame<=this.nextFrame+this.delay;frame++) {
      const packet = {type:'input',epoch:this.epoch,frame,ports:ports.map(port=>({port,values:this.localInputs[port].slice()}))};
      if (this.host) this._acceptInput(this.memberId,packet);
      else if (!this.room.sendData(this.hostId,packet)) break;
      this.sentFrame = frame;
    }
  }

  _beforeFrame({frame}={}) {
    if (this.closed || this.phase !== 'running') return null;
    try {
      if (frame !== this.nextFrame) throw Error('The emulator advanced outside the synchronized frame sequence.');
      this._fillLocal();
      if (!this.host) {
        const inputs = this.frames.get(frame);
        if (!inputs) return null;
        this.frames.delete(frame);
        return inputs;
      }
      if (!this.frameSending) {
        const owners = [...new Set(this.room.room.slots.filter(Boolean))];
        const received = this.inputs.get(frame);
        if (owners.some(id=>!received?.has(id))) return null;
        const inputs = noInput();
        for (const id of owners) for (const item of received.get(id)) inputs[item.port] = item.values.slice();
        this.frameSending = {packet:{type:'frame',epoch:this.epoch,frame,inputs},sent:new Set()};
      }
      for (const id of this.activePeers) {
        if (this.frameSending.sent.has(id)) continue;
        if (!this.room.sendData(id,this.frameSending.packet)) return null;
        this.frameSending.sent.add(id);
      }
      const result = this.frameSending.packet.inputs;
      this.frameSending = null;
      this.inputs.delete(frame);
      return result;
    } catch (error) { this._fail(error.message); return null; }
  }

  _afterFrame({frame}={}) {
    if (this.closed) return;
    if (frame !== this.nextFrame+1) { this._fail('The emulator skipped a synchronized frame. Use streaming for this game.'); return; }
    this.nextFrame = frame;
    this.lastProgress = now();
    this._fillLocal();
    if (frame % CHECK_INTERVAL === 0) {
      this.phase = 'checkpoint';
      const generation=this.generation;
      this._checkpoint(frame).catch(error=>{if(!this.closed&&generation===this.generation)this._fail(error.message);});
    }
  }

  async _checkpoint(frame) {
    const generation = this.generation;
    const hash = await this.emulator.netplayStateHash();
    if (this.closed || generation !== this.generation || this.nextFrame !== frame) return;
    if (this.host) {
      let checks = this.checks.get(frame);
      if (!checks) this.checks.set(frame,checks=new Map());
      checks.set(this.memberId,hash);
      this._maybeContinue();
    } else this._queue(this.hostId,{type:'check',epoch:this.epoch,frame,hash});
  }

  _maybeContinue() {
    if (this.phase !== 'checkpoint' || this.resumeSending) return;
    const checks = this.checks.get(this.nextFrame), expected = checks?.get(this.memberId);
    if (!expected || this.activePeers.some(id=>!checks.has(id))) return;
    if (this.activePeers.some(id=>checks.get(id)!==expected)) { this._fail('The game states no longer match. Resynchronize or switch to streaming.'); return; }
    this.checks.delete(this.nextFrame);
    this.resumeSending = {type:'continue',epoch:this.epoch,frame:this.nextFrame};
    this.resumeSent = new Set();
    this._sendResume();
  }

  _queue(id,message) {
    let pending = this.pending.get(id);
    if (!pending) this.pending.set(id,pending=[]);
    if (pending.length >= 16) { this._fail('The synchronized connection could not keep up. Use streaming or reconnect.',false); return; }
    pending.push(message);
    this._flush(id);
  }

  _flush(id) {
    const pending = this.pending.get(id);
    if (!pending) return;
    while (pending.length && this.room.sendData(id,pending[0])) pending.shift();
    if (!pending.length) this.pending.delete(id);
  }

  _pump() {
    if (this.closed) return;
    for (const id of this.pending.keys()) this._flush(id);
    if (this.host) {
      for (const [id,transfer] of this.transfers) {
        if (transfer.generation !== this.generation) { this.transfers.delete(id); continue; }
        // Bounded pacing also keeps the room transport’s packet-rate guard useful.
        for (let sent=0;sent<6;sent++) {
          if (transfer.index === -1) {
            if (!this.room.sendData(id,{type:'state-begin',epoch:this.epoch,size:transfer.bytes.length,hash:transfer.hash,stateHash:this.stateHash,configurationHash:this.manifest.configurationHash,delay:this.delay})) break;
            transfer.index = 0;
          } else {
            const bytes = transfer.bytes.subarray(transfer.offset,transfer.offset+CHUNK_BYTES);
            if (!this.room.sendData(id,{type:'state-chunk',epoch:this.epoch,index:transfer.index,data:encode(bytes)})) break;
            transfer.offset += bytes.length;
            transfer.index++;
            if (transfer.offset === transfer.bytes.length) { this.transfers.delete(id); break; }
          }
          this.lastProgress = now();
        }
      }
      this._sendResume();
    }
    this._fillLocal();
    if (['running','checkpoint','receiving','ready','transferring','starting','loading'].includes(this.phase) && now()-this.lastProgress > WAIT_TIMEOUT) this._fail('Synchronized play stopped waiting for a device. Reconnect, resynchronize, or switch to streaming.');
  }

  _fail(message,notify=true) {
    if (this.closed || this.phase === 'failed') return;
    this.generation++;
    this.phase = 'failed';
    this.transfers.clear();
    this.incoming = null;
    this.frames.clear();
    this.inputs.clear();
    this.resumeSending = null;
    this.frameSending = null;
    this.localInputs = noInput();
    if (notify) {
      if (this.host) for (const id of this.ready) this._queue(id,{type:'halt',epoch:this.epoch});
      else this._queue(this.hostId,{type:'problem',epoch:this.epoch});
    }
    this._status('error',message);
  }

  destroy() {
    if (this.closed) return;
    this.closed = true;
    this.generation++;
    clearInterval(this.timer);
    this.timer = null;
    globalThis.document?.removeEventListener('visibilitychange',this._hidden);
    this.pending.clear();
    this.startupMessages.length = 0;
    this.transfers.clear();
    this.inputs.clear();
    this.frames.clear();
    this.incoming = null;
    this.localInputs = noInput();
    this.phase = 'closed';
    this.emulator.stopNetplay();
  }
}
