/* Private WebRTC rooms: host video streaming or synchronized local emulators. */
export const DEFAULT_ROOM_SERVICE = 'https://arcade-chess.jonathanjablon.workers.dev';
export const NETPLAY_PROTOCOL = 1;
export const MAX_NETPLAY_MESSAGE_BYTES = 32768;
export const MAX_NETPLAY_BUFFER_BYTES = 512 * 1024;
const NETPLAY_CHANNEL = 'arcade-netplay-v1';
const SYNC_CORE_SYSTEMS = Object.freeze({ fceumm: 'nes' });
const utf8 = new TextEncoder();
const EMPTY = () => ({ buttons: Array(16).fill(0), axes: Array(4).fill(0) });
const noop = () => {};
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const safeCall = (fn, ...args) => { try { fn(...args); } catch (error) { console.error('Retro room callback failed', error); } };
const uuid = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');


/* Adaptive video ceilings per peer. Never change emulator timing or audio.
 * WebRTC's congestion controller still controls actual sending. */
const finite = value => typeof value === 'number' && Number.isFinite(value);
const qualityKey = q => [q.height,q.fps,q.bitrate,q.adaptive !== false].join(':');
export function streamQualityFeedback(stats, previous) {
  let pair, outbound, remote;
  for (const s of stats.values()) {
    if (s.type === 'transport' && s.selectedCandidatePairId) pair = stats.get(s.selectedCandidatePairId) || pair;
    if (s.type === 'candidate-pair' && s.selected && !pair) pair = s;
    if (s.type === 'outbound-rtp' && (s.kind || s.mediaType) === 'video' && (!outbound || (s.bytesSent || 0) > (outbound.bytesSent || 0))) outbound = s;
  }
  if (outbound) {
    remote = stats.get(outbound.remoteId);
    if (!remote) for (const s of stats.values()) if (s.type === 'remote-inbound-rtp' && s.localId === outbound.id) { remote = s; break; }
  }
  const reportKey = remote && finite(remote.timestamp) ? [remote.id, remote.timestamp].join(':') : null;
  const reportCounter = remote && (finite(remote.reportsReceived) || finite(remote.roundTripTimeMeasurements)) ?
    [remote.id,remote.reportsReceived ?? '',remote.roundTripTimeMeasurements ?? ''].join(':') : reportKey;
  const fresh = reportCounter !== null && reportCounter !== previous?.reportCounter;
  const rtt = finite(pair?.currentRoundTripTime) ? pair.currentRoundTripTime : fresh && finite(remote?.roundTripTime) ? remote.roundTripTime : null;
  const localCandidate = pair && stats.get(pair.localCandidateId), remoteCandidate = pair && stats.get(pair.remoteCandidateId);
  return {
    reportCounter, rtt, loss:fresh && finite(remote?.fractionLost) ? Math.max(0,Math.min(1,remote.fractionLost)) : null,
    capacity:finite(pair?.availableOutgoingBitrate) && pair.availableOutgoingBitrate > 0 ? pair.availableOutgoingBitrate : null,
    cpu:outbound?.qualityLimitationReason === 'cpu',
    relay:localCandidate?.candidateType === 'relay' || remoteCandidate?.candidateType === 'relay',
    bytes:(pair?.bytesSent || 0) + (pair?.bytesReceived || 0)
  };
}
export function nextStreamQuality(quality, previous, feedback = {}) {
  const key = qualityKey(quality);
  const initial = {key, bitrate:quality.bitrate,height:quality.height,fps:quality.fps,clean:0,badCpu:0,baseRtt:null};
  if (quality.adaptive === false) return initial;
  const state = previous?.key === key ? {...previous} : initial;
  const levels = [...new Set([240,360,480,720,1080,quality.height].filter(h=>h<=quality.height))].sort((a,b)=>a-b);
  const lower = levels.filter(h=>h<state.height).at(-1) ?? state.height;
  const higher = levels.find(h=>h>state.height) ?? state.height;
  const floor = Math.min(350000,quality.bitrate);
  const {rtt,loss,capacity,cpu} = feedback;
  if (finite(rtt) && rtt >= 0) state.baseRtt = state.baseRtt === null ? rtt : Math.min(rtt,state.baseRtt + .001);
  const queueing = finite(rtt) && rtt > (state.baseRtt ?? rtt) + .07;
  const congested = (finite(loss) && loss >= .04) || queueing ||
    (finite(capacity) && capacity < state.bitrate * .9 + 64000);
  if (cpu || congested) {
    state.clean=0; state.badCpu=cpu ? state.badCpu+1 : 0;
    if (congested) {
      const ceiling=finite(capacity)?Math.max(floor,Math.floor(capacity*.8-64000)):quality.bitrate;
      state.bitrate=Math.max(floor,Math.min(quality.bitrate,ceiling,Math.round(state.bitrate*.7)));
    }
    const pixelBudget = state.bitrate < 650000 ? 240 : state.bitrate < 1100000 ? 360 : state.bitrate < 2200000 ? 480 : state.bitrate < 4000000 ? 720 : 1080;
    if (cpu || state.height>pixelBudget) state.height=Math.min(lower,pixelBudget);
    if (cpu && state.badCpu>=2 && state.height<=360) state.fps=Math.min(30,quality.fps);
  } else {
    state.badCpu=0;
    const healthy=(finite(rtt) || finite(capacity) || finite(loss)) && (!finite(loss)||loss<.02) &&
      (!finite(rtt)||rtt<=(state.baseRtt ?? rtt)+.04) && (!finite(capacity)||capacity>=state.bitrate*1.2+64000);
    state.clean=healthy?state.clean+1:0;
    if (state.clean>=8) {
      state.clean=0;
      const ceiling=finite(capacity)?Math.max(floor,Math.floor(capacity*.8-64000)):quality.bitrate;
      state.bitrate=Math.min(quality.bitrate,Math.max(state.bitrate,Math.min(ceiling,Math.round(state.bitrate*1.15))));
      const budget=higher<=240?350000:higher<=360?650000:higher<=480?1100000:higher<=720?2200000:4000000;
      if (state.fps<quality.fps && state.bitrate>=Math.min(quality.bitrate,1100000)) state.fps=quality.fps;
      else if (state.bitrate>=Math.min(quality.bitrate,budget)) state.height=higher;
    }
  }
  return state;
}

export function normalizeSyncManifest(value, system) {
  if (!value || value.protocol !== NETPLAY_PROTOCOL || value.runtime !== '4.2.3' || SYNC_CORE_SYSTEMS[value.core] !== system ||
      typeof value.romHash !== 'string' || !/^[a-f0-9]{64}$/i.test(value.romHash) ||
      typeof value.configurationHash !== 'string' || !/^[a-f0-9]{64}$/i.test(value.configurationHash)) return null;
  return { protocol: NETPLAY_PROTOCOL, runtime: '4.2.3', core: value.core, romHash: value.romHash.toLowerCase(), configurationHash: value.configurationHash.toLowerCase() };
}

export function normalizeInput(value) {
  if (!value || !Array.isArray(value.buttons) || !Array.isArray(value.axes) || value.buttons.length > 16 || value.axes.length > 4) return null;
  if ([...value.buttons, ...value.axes].some(x => typeof x !== 'number' || !Number.isFinite(x))) return null;
  return { buttons: Array.from({ length: 16 }, (_, i) => clamp(value.buttons[i], 0, 1)), axes: Array.from({ length: 4 }, (_, i) => clamp(value.axes[i], -1, 1)) };
}

export function parseRetroInvite(value) {
  let candidate = String(value || '').trim();
  try { const url = new URL(candidate); candidate = new URLSearchParams(url.hash.slice(1)).get('retro') || ''; } catch { candidate = candidate.replace(/^#?retro=/, ''); }
  const match = /^([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6})\.([a-f0-9]{48})$/i.exec(candidate);
  return match ? { code: match[1].toUpperCase(), invite: match[2].toLowerCase() } : null;
}

export class RetroRoomClient {
  constructor({ baseUrl = DEFAULT_ROOM_SERVICE, onState = noop, onStream = noop, onInput = noop, onStatus = noop, onData = noop, onPeerState = noop, canUseInternet = null } = {}) {
    this.baseUrl = new URL(baseUrl).origin;
    if (new URL(baseUrl).protocol !== 'https:' && !/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(this.baseUrl)) throw new Error('Room service must use HTTPS.');
    this.onState = onState; this.onStream = onStream; this.onInput = onInput; this.onStatus = onStatus;
    this.onData = onData; this.onPeerState = onPeerState;
    this.canUseInternet = canUseInternet;
    this.room = null; this.memberId = null; this.token = null; this.stream = null; this.socket = null;
    this.peers = new Map(); this.localInput = new Map(); this.remoteInput = new Map();
    this.socketSequence = 0; this.inputSequence = 0; this.generation = 0; this.reconnectAttempt = 0;
    this.closed = true; this.ice = null; this.pending = new Map(); this.timers = new Set(); this.requests = new Set();
    this._onGuard = () => { if ((!this.closed || this.requests.size) && !this._internetAllowed()) this._end('Internet rooms close while Nearby or offline mode is active.'); };
    this._onHidden = () => { if (document.hidden) this.releaseInputs(); };
    globalThis.addEventListener?.('arcademultiplayerchange', this._onGuard);
    globalThis.addEventListener?.('message', this._onGuard);
    globalThis.addEventListener?.('arcade:nearby-state', this._onGuard);
    globalThis.addEventListener?.('offline', this._onGuard);
    globalThis.addEventListener?.('pagehide', this._onGuard);
    globalThis.document?.addEventListener?.('visibilitychange', this._onHidden);
  }

  get isHost() { return !!this.room && this.memberId === this.room.hostId; }
  get connected() { return !!this.socket && this.socket.readyState === 1; }

  _internetAllowed() {
    try {
      if (this.canUseInternet && !this.canUseInternet()) return false;
      const status = globalThis.ArcadeMultiplayer?.getStatus?.();
      if (status?.nearby || status?.effectiveNearby || status?.effectiveTransport === 'nearby') return false;
      const params = new URLSearchParams(globalThis.location?.search || '');
      if (params.get('transport') === 'nearby' || params.get('nearby') === '1') return false;
      return globalThis.navigator?.onLine !== false;
    } catch { return false; }
  }

  _guard() { if (!this._internetAllowed()) throw new Error('Disconnect Nearby and connect to the internet to use online rooms.'); }
  _status(type, message, extra = {}) { safeCall(this.onStatus, { type, message, ...extra }); }
  _later(fn, delay) { const timer = setTimeout(() => { this.timers.delete(timer); fn(); }, delay); this.timers.add(timer); return timer; }

  async _request(path, body, token = this.token) {
    this._guard();
    const controller = new AbortController();
    this.requests.add(controller);
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(this.baseUrl + path, {
        method: body === undefined ? 'GET' : 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal,
        headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      const value = await response.json();
      if (!response.ok || value.ok === false) throw Object.assign(new Error(value.error || 'Room request failed.'), { status: response.status });
      return value;
    } catch (error) {
      if (controller.signal.aborted && controller.signal.reason === 'room-cancelled') throw new Error('Room request cancelled.');
      if (error.name === 'AbortError') throw new Error('The room service did not respond. Try again.');
      throw error;
    } finally { clearTimeout(timeout); this.requests.delete(controller); }
  }

  async host({ name, game, stream, localPorts = [0], allowRelay = true, mode = 'stream', sync = null }) {
    this._guard();
    if (!['stream', 'sync'].includes(mode)) throw new Error('Choose streaming or synchronized play.');
    const manifest = mode === 'sync' ? normalizeSyncManifest(sync, game?.system) : null;
    if (mode === 'sync' && !manifest) throw new Error('This game or emulator configuration does not support synchronized play.');
    if (mode === 'stream' && !stream?.getVideoTracks?.().length) throw new Error('Start a game before hosting. A video stream is required.');
    await this.leave();
    this.stream = mode === 'stream' ? stream : null;
    const generation = this.generation;
    const result = await this._request('/api/retro/rooms', { name, game, localPorts, allowRelay, mode, ...(manifest ? { sync: manifest } : {}) }, null);
    if (mode === 'sync' && (result.room?.mode !== 'sync' || JSON.stringify(normalizeSyncManifest(result.room.sync, game.system)) !== JSON.stringify(manifest))) {
      await this._discardMembership(result);
      throw new Error('The room service does not support this synchronized play version yet. Use streaming or try again after it updates.');
    }
    this._guard();
    if (generation !== this.generation) throw new Error('Room request cancelled.');
    this._start(result);
    return this.room;
  }

  async join({ code, invite, name, requestedPorts = 1, reconnectToken = null }) {
    this._guard();
    code = String(code || '').trim().toUpperCase();
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code)) throw new Error('Enter a valid room code or complete invitation link.');
    await this.leave();
    const generation = this.generation;
    const result = await this._request(`/api/retro/rooms/${code}/join`, { invite, name, requestedPorts, reconnectToken, netplayProtocol: NETPLAY_PROTOCOL }, null);
    if (result.room?.mode === 'sync' && !normalizeSyncManifest(result.room.sync, result.room.game?.system)) {
      await this._discardMembership(result);
      throw new Error('This synchronized room needs a different Arcade version. Refresh Arcade before joining.');
    }
    this._guard();
    if (generation !== this.generation) throw new Error('Room request cancelled.');
    this._start(result);
    return this.room;
  }

  async _discardMembership(result) {
    const code = result?.room?.code, token = result?.token;
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code || '') || !/^[a-f0-9]{48}$/i.test(token || '')) return;
    try { await this._request(`/api/retro/rooms/${code}/actions`, { type: 'leave' }, token); } catch {}
  }

  _start(result) {
    this.closed = false; this.generation++; this.token = result.token; this.memberId = result.memberId;
    this.socketSequence = 0; this.inputSequence = 0; this.reconnectAttempt = 0; this.ice = null;
    this._setRoom(result.room); this._connect(); this._tick(); this._monitor();
  }

  _setRoom(room) {
    if (this.closed || !room || (this.room && room.code === this.room.code && room.version < this.room.version)) return;
    const previous = this.room;
    if (room.closed || !room.members.some(member => member.id === this.memberId)) { this._end('This room has ended.'); return; }
    this.room = room;
    if (previous) for (let port = 0; port < 4; port++) {
      if (previous.slots[port] !== room.slots[port]) {
        this.remoteInput.delete(port); this.localInput.delete(port);
        if (room.mode !== 'sync') safeCall(this.onInput, port, EMPTY());
      }
    }
    for (const [id] of this.peers) {
      if (!room.members.some(member => member.id === id && member.connected)) this._closePeer(id);
    }
    safeCall(this.onState, room);
    if (this.isHost && (this.stream || room.mode === 'sync') && this.connected) {
      for (const member of room.members) if (member.id !== this.memberId && member.connected && !this.peers.has(member.id)) this._offer(member.id).catch(error => this._status('error', error.message));
    }
    if (!this.isHost && room.mode !== 'sync' && !room.streaming) this._status('paused', 'The host paused streaming.');
    if (previous?.allowRelay !== room.allowRelay) this.ice = null;
    if (JSON.stringify(previous?.quality) !== JSON.stringify(room.quality)) this._applyQuality().catch(noop);
  }

  _connect() {
    if (this.closed) return;
    try { this._guard(); } catch (error) { this._end(error.message); return; }
    const gen = this.generation;
    const url = new URL(`${this.baseUrl}/api/retro/rooms/${this.room.code}/ws`); url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'; url.searchParams.set('token', this.token);
    const socket = new WebSocket(url);
    this.socket = socket; this.socketSequence = 0;
    socket.onopen = () => {
      if (this.closed || this.generation !== gen || this.socket !== socket) return socket.close();
      this.reconnectAttempt = 0; this._status('connected', this.isHost ? 'Room is open. Share the invitation to invite players.' : 'Connected. The host assigns player slots.');
      if (this.heartbeatTimer) { clearTimeout(this.heartbeatTimer); this.timers.delete(this.heartbeatTimer); }
      this._heartbeat();
    };
    socket.onmessage = event => {
      if (this.closed || this.generation !== gen || this.socket !== socket || typeof event.data !== 'string' || event.data.length > 65536) return;
      let message; try { message = JSON.parse(event.data); } catch { return; }
      if (message.type === 'state') this._setRoom(message.room);
      else if (message.type === 'signal') this._signalReceived(message.from, message.signal).catch(error => this._status('error', error.message));
      else if (message.type === 'error') this._status('error', message.error || 'Room communication failed.');
      else if (message.type === 'ack' && message.room) this._setRoom(message.room);
    };
    socket.onerror = () => {};
    socket.onclose = event => {
      if (this.closed || this.generation !== gen || this.socket !== socket) return;
      this.socket = null; this.releaseInputs();
      for (const [id] of this.peers) this._closePeer(id);
      if (event.code === 1000 && /Removed|ended|another tab|Left/.test(event.reason)) { this._end(event.reason); return; }
      this._status('reconnecting', 'Connection interrupted. Reconnecting to the room.');
      if (this.reconnectAttempt++ >= 8) { this._end('Could not reconnect. Open a current invitation to join again.'); return; }
      this._later(async () => {
        if (this.closed || gen !== this.generation) return;
        try {
          const result = await this._request(`/api/retro/rooms/${this.room.code}/join`, { reconnectToken: this.token, netplayProtocol: NETPLAY_PROTOCOL });
          if (this.closed || gen !== this.generation) return;
          this._setRoom(result.room); this._connect();
        } catch (error) {
          if (error.status === 401 || error.status === 410) this._end(error.message);
          else this._connect();
        }
      }, Math.min(8000, 500 * 2 ** this.reconnectAttempt));
    };
  }

  _send(action) {
    if (!this.connected || this.closed) return false;
    try { this._guard(); this.socket.send(JSON.stringify({ ...action, requestId: uuid(), sequence: ++this.socketSequence })); return true; }
    catch { return false; }
  }

  async _action(action) {
    if (this.closed || !this.room) throw new Error('Join a room first.');
    const gen = this.generation;
    const result = await this._request(`/api/retro/rooms/${this.room.code}/actions`, action);
    if (!this.closed && gen === this.generation && result.room) this._setRoom(result.room);
    return result;
  }
  async assign(port, memberId) { return this._action({ type: 'assign', port, memberId }); }
  async setLocalPorts(ports) { return this._action({ type: 'localPorts', ports }); }
  async lock(value) { return this._action({ type: 'lock', value }); }
  async kick(memberId) { return this._action({ type: 'kick', memberId }); }
  async setRelay(value) { return this.allowRelay(value); }
  async allowRelay(value) { const result = await this._action({ type: 'relay', value }); this.ice = null; await this._renewIce(); return result; }

  _heartbeat() {
    if (this.closed) return;
    this._send({ type: 'heartbeat' });
    this.heartbeatTimer = this._later(() => this._heartbeat(), 15000);
  }

  async _getIce() {
    this._guard();
    if (this.closed) throw new Error('Room has ended.');
    if (this.ice && (!this.ice.expiresAt || this.ice.expiresAt > Date.now() + 60000)) return this.ice.iceServers;
    const gen = this.generation;
    const result = await this._request(`/api/retro/rooms/${this.room.code}/ice`, { relay: this.room.allowRelay });
    if (this.closed || this.generation !== gen) throw new Error('Room has ended.');
    this.ice = result;
    this._status(result.relay ? 'relay-ready' : 'direct-only', result.relay ? 'Direct connection preferred; relay is available when needed.' : result.reason || 'Using direct connections.', { relay: result.relay, reservedBytes: result.reservedBytes, limitBytes: result.limitBytes });
    this._status('relay', result.relay ? 'Relay is available. The monthly allowance uses conservative reservations, not an exact bill or guaranteed spending cap.' : result.reason || 'Direct connections only.', { relay: result.relay });
    return result.iceServers;
  }

  async _makePeer(id) {
    if (this.peers.has(id)) { const existing = this.peers.get(id); await existing.ready; return existing; }
    const entry = { pc: null, data: null, pendingCandidates: [], lastReceived: new Map(), makingOffer: false, inputTimes: [], lastStats: null, bitrate: this.room.quality.bitrate, peerState: null };
    let resolveReady, rejectReady;
    entry.ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
    entry.ready.catch(noop);
    this.peers.set(id, entry);
    const gen = this.generation;
    try {
      const iceServers = await this._getIce();
      if (this.closed || gen !== this.generation || this.peers.get(id) !== entry) throw new Error('Connection cancelled.');
      this._guard();
      const pc = new RTCPeerConnection({ iceServers, bundlePolicy: 'max-bundle' });
      entry.pc = pc;
      entry.connectionTimer = this._later(() => { if (!this.closed && this.peers.get(id) === entry && pc.connectionState !== 'connected') this._status('error', this.ice?.relay ? 'Could not connect the game stream. Check the host connection and try joining again.' : 'Could not connect directly. Relay is unavailable for this room; try another network.', { peerId: id }); }, 35000);
      pc.onicecandidate = event => this._send({ type: 'signal', to: id, signal: { type: 'candidate', candidate: event.candidate?.toJSON() || null } });
      pc.onconnectionstatechange = () => {
        if (this.closed || this.peers.get(id) !== entry) return;
        if (pc.connectionState === 'connected') { clearTimeout(entry.connectionTimer); this.timers.delete(entry.connectionTimer); this._status('playing', this.room.mode === 'sync' ? 'Synchronized game connection established.' : 'Game stream connected.', { peerId: id }); if (this.room.mode === 'sync' && entry.data?.readyState === 'open') this._peerState(id, entry, 'open'); this._applyQuality().catch(noop); }
        else if (pc.connectionState === 'disconnected') { this._releasePeerInputs(id); if (this.room.mode === 'sync') this._peerState(id, entry, 'disconnected'); this._status('reconnecting', 'Game connection interrupted. Reconnecting.', { peerId: id }); }
        else if (pc.connectionState === 'failed') {
          this._releasePeerInputs(id);
          if (this.room.mode === 'sync') this._peerState(id, entry, 'disconnected');
          if (this.isHost) this._offer(id, true).catch(error => this._status('error', error.message));
          else this._send({ type: 'signal', to: this.room.hostId, signal: { type: 'restart' } });
        }
      };
      if (this.isHost) {
        if (this.room.mode === 'sync') this._bindSyncData(id, entry, pc.createDataChannel(NETPLAY_CHANNEL, { ordered: true }));
        else {
          for (const track of this.stream?.getTracks() || []) {
            if (track.kind === 'video') try { track.contentHint = 'motion'; } catch {}
            pc.addTrack(track, this.stream);
          }
          this._bindData(id, entry, pc.createDataChannel('controllers', { ordered: false, maxRetransmits: 0 }));
        }
      } else {
        pc.ondatachannel = event => {
          if (this.closed || gen !== this.generation || this.peers.get(id) !== entry) { event.channel.close(); return; }
          if (this.room.mode === 'sync' && event.channel.label === NETPLAY_CHANNEL && event.channel.ordered && event.channel.maxRetransmits === null && event.channel.maxPacketLifeTime === null) this._bindSyncData(id, entry, event.channel);
          else if (this.room.mode !== 'sync' && event.channel.label === 'controllers') this._bindData(id, entry, event.channel);
          else event.channel.close();
        };
        pc.ontrack = event => {
          if (this.closed || this.peers.get(id) !== entry) return;
          if (this.room.mode === 'sync') { event.track.stop(); return; }
          const firstTrack = !entry.stream;
          entry.stream ||= event.streams[0] || new MediaStream();
          if (!entry.stream.getTracks().some(track => track.id === event.track.id)) entry.stream.addTrack(event.track);
          if (firstTrack) safeCall(this.onStream, entry.stream);
        };
      }
      resolveReady();
      return entry;
    } catch (error) { rejectReady(error); if (this.peers.get(id) === entry) this.peers.delete(id); throw error; }
  }

  _peerState(id, entry, state) {
    if (entry.peerState === state) return;
    entry.peerState = state;
    safeCall(this.onPeerState, id, state);
  }

  _syncPeer(id, entry) {
    return !this.closed && this.room?.mode === 'sync' && this.peers.get(id) === entry &&
      (this.isHost ? id !== this.memberId : id === this.room.hostId) &&
      this.room.members.some(member => member.id === id && member.connected);
  }

  _bindSyncData(id, entry, data) {
    if (entry.data && entry.data !== data) { this._peerState(id, entry, 'closed'); entry.data.close(); }
    entry.data = data;
    entry.syncReceived = []; entry.syncSent = [];
    const gen = this.generation;
    const live = () => gen === this.generation && entry.data === data && this._syncPeer(id, entry);
    data.onopen = () => { if (live()) this._peerState(id, entry, 'open'); };
    data.onclose = () => { if (live()) this._peerState(id, entry, 'closed'); };
    data.onerror = () => { if (live()) this._peerState(id, entry, 'disconnected'); };
    data.onmessage = event => {
      if (!live() || data.readyState !== 'open' || !this._internetAllowed()) return;
      if (typeof event.data !== 'string' || event.data.length > MAX_NETPLAY_MESSAGE_BYTES || utf8.encode(event.data).byteLength > MAX_NETPLAY_MESSAGE_BYTES) { data.close(); this._peerState(id, entry, 'closed'); return; }
      const time = performance.now();
      entry.syncReceived = entry.syncReceived.filter(t => time - t < 1000);
      if (entry.syncReceived.length >= 500) { data.close(); this._peerState(id, entry, 'closed'); return; }
      entry.syncReceived.push(time);
      let value; try { value = JSON.parse(event.data); } catch { return; }
      if (!value || typeof value !== 'object' || Array.isArray(value)) return;
      safeCall(this.onData, id, value);
    };
    if (data.readyState === 'open' && live()) this._peerState(id, entry, 'open');
  }

  isDataOpen(id) {
    const entry = this.peers.get(id);
    return Boolean(entry && this._syncPeer(id, entry) && entry.data?.readyState === 'open' && !['disconnected', 'failed', 'closed'].includes(entry.pc?.connectionState));
  }

  sendData(id, message) {
    if (!this._internetAllowed() || !this.isDataOpen(id) || !message || typeof message !== 'object' || Array.isArray(message)) return false;
    const entry = this.peers.get(id), data = entry.data;
    let encoded; try { encoded = JSON.stringify(message); } catch { return false; }
    if (typeof encoded !== 'string' || encoded.length > MAX_NETPLAY_MESSAGE_BYTES) return false;
    const bytes = utf8.encode(encoded).byteLength;
    if (bytes > MAX_NETPLAY_MESSAGE_BYTES || data.bufferedAmount + bytes > MAX_NETPLAY_BUFFER_BYTES) return false;
    const time = performance.now();
    entry.syncSent = (entry.syncSent || []).filter(t => time - t < 1000);
    if (entry.syncSent.length >= 400) return false;
    try { data.send(encoded); entry.syncSent.push(time); return true; } catch { return false; }
  }

  _bindData(id, entry, data) {
    if (entry.data && entry.data !== data) entry.data.close();
    entry.data = data;
    data.onclose = () => this._releasePeerInputs(id);
    data.onerror = noop;
    data.onmessage = event => {
      if (!this.isHost || this.peers.get(id) !== entry || !this.room.members.some(member => member.id === id && member.connected)) return;
      if (typeof event.data !== 'string' || event.data.length > 2048) return;
      let value; try { value = JSON.parse(event.data); } catch { return; }
      const port = value.port;
      if (value.type !== 'input' || !Number.isInteger(port) || port < 0 || port > 3 || this.room.slots[port] !== id || !Number.isSafeInteger(value.sequence)) return;
      const prior = entry.lastReceived.get(port) ?? -1;
      if (value.sequence <= prior) return;
      const snapshot = normalizeInput(value);
      if (!snapshot) return;
      const time = performance.now();
      entry.inputTimes = entry.inputTimes.filter(t => time - t < 1000);
      if (entry.inputTimes.length >= 500) return;
      entry.inputTimes.push(time); entry.lastReceived.set(port, value.sequence);
      this.remoteInput.set(port, { memberId: id, at: time });
      safeCall(this.onInput, port, snapshot);
    };
  }

  async _offer(id, restart = false) {
    if (!this.isHost || (!this.stream && this.room.mode !== 'sync') || !this.connected) return;
    const entry = await this._makePeer(id), pc = entry.pc;
    if (!pc || entry.makingOffer || pc.signalingState !== 'stable') return;
    entry.makingOffer = true;
    try {
      const offer = await pc.createOffer({ iceRestart: restart });
      await pc.setLocalDescription(offer);
      if (!this._send({ type: 'signal', to: id, signal: { type: offer.type, sdp: offer.sdp } })) throw new Error('Signaling connection was interrupted.');
    } finally { entry.makingOffer = false; }
  }

  async _signalReceived(id, signal) {
    if (this.closed || !this.room.members.some(member => member.id === id) || (this.isHost ? id === this.memberId : id !== this.room.hostId)) return;
    if (signal?.type === 'reset' && !this.isHost) { this._closePeer(id); return; }
    if (signal?.type === 'restart' && this.isHost) { this._send({ type: 'signal', to: id, signal: { type: 'reset' } }); this._closePeer(id); await this._offer(id); return; }
    if ((signal?.type === 'offer' && this.isHost) || (signal?.type === 'answer' && !this.isHost)) return;
    const entry = await this._makePeer(id), pc = entry.pc;
    if (!pc) return;
    // All SDP operations for a peer are serialized; candidates can precede the offer.
    entry.signals = (entry.signals || Promise.resolve()).catch(noop).then(async () => {
      if (this.closed || this.peers.get(id) !== entry) return;
      if (signal.type === 'offer') {
        await pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        for (const candidate of entry.pendingCandidates.splice(0)) await pc.addIceCandidate(candidate).catch(noop);
        const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
        this._send({ type: 'signal', to: id, signal: { type: answer.type, sdp: answer.sdp } });
      } else if (signal.type === 'answer') {
        if (pc.signalingState !== 'have-local-offer') return;
        await pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
        for (const candidate of entry.pendingCandidates.splice(0)) await pc.addIceCandidate(candidate).catch(noop);
      } else if (signal.type === 'candidate') {
        if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate).catch(noop);
        else if (entry.pendingCandidates.length < 100) entry.pendingCandidates.push(signal.candidate);
      }
    });
    return entry.signals;
  }

  sendInput(port, snapshot) {
    if (this.closed || this.room?.mode === 'sync' || !Number.isInteger(port) || port < 0 || port > 3 || this.room.slots[port] !== this.memberId) return false;
    const clean = normalizeInput(snapshot);
    if (!clean) return false;
    if (this.isHost) return false; // Local controls go directly to the emulator.
    this.localInput.set(port, { snapshot: clean, at: performance.now() });
    return this._sendSnapshot(port, clean);
  }

  _sendSnapshot(port, snapshot) {
    if (!this._internetAllowed()) return false;
    const entry = this.peers.get(this.room?.hostId), data = entry?.data;
    if (!data || data.readyState !== 'open' || data.bufferedAmount > 16384) return false;
    try { data.send(JSON.stringify({ type: 'input', port, sequence: ++this.inputSequence, ...snapshot })); return true; } catch { return false; }
  }

  _tick() {
    if (this.closed) return;
    if (!this._internetAllowed()) { this._end('Internet rooms close while Nearby or offline mode is active.'); return; }
    const time = performance.now();
    for (const [port, value] of this.remoteInput) if (time - value.at > 500) { this.remoteInput.delete(port); safeCall(this.onInput, port, EMPTY()); }
    if (!this.isHost) for (const [port, value] of this.localInput) {
      if (this.room.slots[port] !== this.memberId) { this.localInput.delete(port); continue; }
      // Re-send complete snapshots to recover releases dropped by an unreliable channel.
      this._sendSnapshot(port, value.snapshot);
    }
    this._later(() => this._tick(), 50);
  }

  _releasePeerInputs(id) {
    for (const [port, value] of this.remoteInput) if (value.memberId === id) { this.remoteInput.delete(port); safeCall(this.onInput, port, EMPTY()); }
  }

  releaseInputs() {
    for (const [port] of this.localInput) this._sendSnapshot(port, EMPTY());
    this.localInput.clear();
    for (const [port] of this.remoteInput) safeCall(this.onInput, port, EMPTY());
    this.remoteInput.clear();
  }

  _closePeer(id) {
    const entry = this.peers.get(id); if (!entry) return;
    if (this.room?.mode === 'sync') this._peerState(id, entry, 'closed');
    this.peers.delete(id); this._releasePeerInputs(id);
    clearTimeout(entry.connectionTimer); this.timers.delete(entry.connectionTimer);
    try { entry.data?.close(); entry.pc?.close(); } catch {}
  }

  async setStream(stream) {
    if (!this.isHost) throw new Error('Only the host can stream a game.');
    if (this.room.mode === 'sync') throw new Error('End synchronized play before hosting a streaming room.');
    if (stream && !stream.getVideoTracks?.().length) throw new Error('A video stream is required.');
    this.stream = stream;
    for (const [id, entry] of [...this.peers]) {
      let replaced = false;
      if (stream && entry.pc?.connectionState === 'connected') {
        try {
          const senders = entry.pc.getSenders().filter(sender => sender.track);
          const tracks = stream.getTracks();
          if (senders.length === tracks.length && tracks.every(track => senders.some(sender => sender.track.kind === track.kind))) {
            await Promise.all(senders.map(sender => sender.replaceTrack(tracks.find(track => track.kind === sender.track.kind))));
            replaced = true;
          }
        } catch {}
      }
      if (!replaced) {
        this._send({ type: 'signal', to: id, signal: { type: 'reset' } });
        this._closePeer(id);
      }
    }
    await this._action({ type: 'streaming', value: !!stream });
    if (stream) { this._setRoom(this.room); await this._applyQuality(); }
  }

  async setQuality({ height = 480, fps = 60, bitrate = 2500000, adaptive = true } = {}) {
    const result = await this._action({ type: 'quality', height, fps, bitrate, adaptive });
    await this._applyQuality();
    return result;
  }

  async _applyQuality() {
    if (!this.isHost || this.room.mode === 'sync') return;
    const generation=this.generation, tasks=[];
    for (const [id,entry] of this.peers) {
      if (!entry.pc) continue;
      const live=()=>this.isHost && this.room.mode!=='sync' && generation===this.generation && this.peers.get(id)===entry;
      const apply=async()=>{
        if (!live()) return;
        const quality=this.room.quality;
        if (entry.adaptation?.key!==qualityKey(quality) || quality.adaptive===false)
          entry.adaptation=nextStreamQuality(quality,null);
        const target=entry.adaptation;
        entry.bitrate=target.bitrate;
        for (const sender of entry.pc.getSenders()) if (sender.track?.kind==='video' && live()) {
          const params=sender.getParameters(), encoding=params.encodings?.[0];
          if (!encoding) continue;
          const sourceHeight=sender.track.getSettings?.().height || quality.height;
          const scale=Math.max(1,sourceHeight/target.height);
          if (encoding.maxBitrate===target.bitrate && encoding.maxFramerate===target.fps && encoding.scaleResolutionDownBy===scale) continue;
          encoding.maxBitrate=target.bitrate; encoding.maxFramerate=target.fps; encoding.scaleResolutionDownBy=scale;
          params.degradationPreference='maintain-framerate';
          try { await sender.setParameters(params); } catch {
            if (!live()) return;
            try { const retry=sender.getParameters(), enc=retry.encodings?.[0]; if(enc){enc.maxBitrate=target.bitrate;enc.maxFramerate=target.fps;enc.scaleResolutionDownBy=scale;await sender.setParameters(retry);} } catch {}
          }
        }
      };
      entry.qualityTask=(entry.qualityTask||Promise.resolve()).catch(noop).then(apply);
      tasks.push(entry.qualityTask);
    }
    await Promise.all(tasks);
  }

  async _renewIce() {
    if (this.closed) return;
    const servers = await this._getIce();
    for (const [id, entry] of this.peers) if (entry.pc) {
      entry.pc.setConfiguration({ ...entry.pc.getConfiguration(), iceServers: servers });
      if (this.isHost) await this._offer(id, true);
      else this._send({ type: 'signal', to: id, signal: { type: 'restart' } });
    }
  }

  async _monitor() {
    if (this.closed) return;
    const generation=this.generation;
    const live=()=>!this.closed && generation===this.generation;
    try {
      if (this.ice?.expiresAt && this.ice.expiresAt <= Date.now() + 90000) { this.ice = null; await this._renewIce(); }
      if (!live()) return;
      const peerMetrics = [];
      for (const [id, entry] of this.peers) {
        if (!entry.pc || entry.pc.connectionState !== 'connected') continue;
        let stats;
        try { stats=await entry.pc.getStats(); } catch { continue; }
        if (!live()) return;
        if (this.peers.get(id)!==entry) continue;
        const feedback=streamQualityFeedback(stats,entry.lastStats);
        entry.lastStats=feedback;
        if (this.isHost && this.room.mode!=='sync' && this.room.quality) {
          entry.adaptation=nextStreamQuality(this.room.quality,entry.adaptation,feedback);
          entry.bitrate=entry.adaptation.bitrate;
        }
        peerMetrics.push({id,relay:feedback.relay,rtt:feedback.rtt,bytes:feedback.bytes,bitrate:this.room.mode==='sync'?null:entry.adaptation?.bitrate??null,
          loss:feedback.loss,height:entry.adaptation?.height??null,fps:entry.adaptation?.fps??null,cpu:feedback.cpu});
      }
      if (peerMetrics.length) this._status('stats', '', {peers:peerMetrics});
      if (live()) await this._applyQuality();
    } catch (error) { if (live()) this._status('diagnostic', error.message); }
    if (live()) this._later(() => this._monitor(), this.isHost && this.room.mode!=='sync' && this.peers.size ? 1000 : 5000);
  }

  inviteUrl(baseUrl = globalThis.location?.href) {
    if (!this.isHost || !this.room.invite) return '';
    const url = new URL(baseUrl); url.hash = new URLSearchParams({ retro: `${this.room.code}.${this.room.invite}` }).toString();
    return url.href;
  }

  async leave() {
    const path = this.room ? `/api/retro/rooms/${this.room.code}/actions` : null, token = this.token;
    this.releaseInputs(); this._end('Left room.');
    if (path && token && this._internetAllowed()) try { await this._request(path, { type: 'leave' }, token); } catch {}
  }

  _end(message) {
    this.closed = true; this.generation++;
    for (const request of this.requests) request.abort('room-cancelled');
    this.requests.clear();
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear(); this.releaseInputs();
    for (const [id] of this.peers) this._closePeer(id);
    if (this.socket) { const socket = this.socket; this.socket = null; try { socket.close(1000, 'Left room'); } catch {} }
    this.room = null; this.token = null; this.memberId = null; this.ice = null; this.stream = null;
    safeCall(this.onStream, null); safeCall(this.onState, null); this._status('ended', message);
  }

  async destroy() {
    await this.leave();
    globalThis.removeEventListener?.('arcademultiplayerchange', this._onGuard);
    globalThis.removeEventListener?.('message', this._onGuard);
    globalThis.removeEventListener?.('arcade:nearby-state', this._onGuard);
    globalThis.removeEventListener?.('offline', this._onGuard);
    globalThis.removeEventListener?.('pagehide', this._onGuard);
    globalThis.document?.removeEventListener?.('visibilitychange', this._onHidden);
  }
}
