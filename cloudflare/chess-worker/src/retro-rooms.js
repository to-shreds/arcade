/* Private signaling and controller ownership for browser-hosted retro games.
 * Media, controller snapshots, and synchronized game data use WebRTC, never this Worker.
 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const MAX_MEMBERS = 8;
const MAX_BODY = 48 * 1024;
const CLOSED_RETENTION = 24 * 60 * 60 * 1000;
const ROOM_LIFETIME = 4 * 60 * 60 * 1000;
const HOST_GRACE = 90 * 1000;
const CREDENTIAL_TTL = 600;
const RELAY_RESERVATION_BYTES = 4_000_000_000; // Covers up to seven outgoing 6 Mbps streams for ten minutes, plus overhead.
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'] }];
const now = () => Date.now();
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const random = (length = 24) => Array.from(crypto.getRandomValues(new Uint8Array(length)), b => b.toString(16).padStart(2, '0')).join('');
// Shared by Arcade, Chess and Retro. Apply only when allocating a new code.
// Keep existing rooms reachable even when a new site name is reserved.
// Family, Sports and Torbox already contain I or O, excluded from the alphabet.
const reservedNames = new Set(['ARCADE', 'REDACT']);
export function nextRoomCode(randomSource = crypto) {
  const bytes = randomSource.getRandomValues(new Uint8Array(6));
  const candidate = Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('');
  return reservedNames.has(candidate) ? null : candidate;
}
const tokenFrom = request => /^Bearer ([a-f0-9]{48})$/i.exec(request.headers.get('authorization') || '')?.[1] || '';
const text = (value, length = 80) => String(value ?? '').trim().replace(/[\x00-\x1f\x7f]/g, '').slice(0, length);
const configured = env => !!(env.RETRO_TURN_KEY_ID && env.RETRO_TURN_API_TOKEN);
const NETPLAY_PROTOCOL = 1;
const SYNC_CORE_SYSTEMS = Object.freeze({ fceumm: 'nes' });

function syncManifest(value, system) {
  if (!value || value.protocol !== NETPLAY_PROTOCOL || value.runtime !== '4.2.3' || SYNC_CORE_SYSTEMS[value.core] !== system ||
      typeof value.romHash !== 'string' || !/^[a-f0-9]{64}$/i.test(value.romHash) ||
      typeof value.configurationHash !== 'string' || !/^[a-f0-9]{64}$/i.test(value.configurationHash)) fail(400, 'This game or emulator configuration does not support synchronized play.');
  return { protocol: NETPLAY_PROTOCOL, runtime: '4.2.3', core: value.core, romHash: value.romHash.toLowerCase(), configurationHash: value.configurationHash.toLowerCase() };
}

async function bodyOf(request) {
  if (!(request.headers.get('content-type') || '').toLowerCase().includes('application/json')) fail(415, 'Content-Type must be application/json.');
  if (Number(request.headers.get('content-length')) > MAX_BODY) fail(413, 'Request is too large.');
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY) fail(413, 'Request is too large.');
  let body;
  try { body = JSON.parse(raw); } catch { fail(400, 'Invalid JSON.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Expected a JSON object.');
  return body;
}

function errorResponse(error, cors = {}) {
  const status = Number(error?.status) || 500;
  return json({ ok: false, error: status < 500 ? error.message : 'Retro room service is temporarily unavailable.' }, status, cors);
}

export async function handleRetroRequest(request, env, cors) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/retro/')) return null;
  try {
    if (!env.RETRO_ROOMS) return json({ ok: false, error: 'Retro rooms are not configured yet.' }, 503, cors);
    if (url.pathname === '/api/retro/capabilities' && request.method === 'GET') return json({ ok: true, relayConfigured: configured(env), netplayProtocol: NETPLAY_PROTOCOL, maxPlayers: 4, maxDevices: MAX_MEMBERS, roomLifetimeMinutes: ROOM_LIFETIME / 60000, relayBudgetGB: Number(env.RETRO_RELAY_BUDGET_GB) || 800 }, 200, cors);
    if (url.pathname === '/api/retro/rooms' && request.method === 'POST') {
      const body = await bodyOf(request);
      const limiter = env.RETRO_ROOMS.get(env.RETRO_ROOMS.idFromName('_create-limits'));
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)))).map(b => b.toString(16).padStart(2, '0')).join('');
      const allowed = await limiter.fetch('https://retro.internal/limit', { method: 'POST', body: JSON.stringify({ key: digest }) });
      if (!allowed.ok) return json({ ok: false, error: 'Too many new rooms. Wait a few minutes and try again.' }, 429, cors);
      for (let attempt = 0; attempt < 5; attempt++) {
        const roomCode = nextRoomCode();
        if (!roomCode) continue;
        const stub = env.RETRO_ROOMS.get(env.RETRO_ROOMS.idFromName(roomCode));
        const response = await stub.fetch('https://retro.internal/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, code: roomCode }) });
        if (response.status === 409) continue;
        return new Response(response.body, { status: response.status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
      }
      fail(503, 'Could not create a room.');
    }
    const match = /^\/api\/retro\/rooms\/([^/]+)\/(join|state|actions|ice|ws)$/.exec(url.pathname);
    if (!match || !CODE.test(match[1])) fail(404, 'Retro room address was not found.');
    const [, roomCode, operation] = match;
    const permitted = operation === 'ws' || operation === 'state' ? 'GET' : 'POST';
    if (request.method !== permitted) fail(405, 'Method is not allowed.');
    const internal = new URL('https://retro.internal/' + operation);
    if (operation === 'ws') internal.searchParams.set('token', url.searchParams.get('token') || '');
    const stub = env.RETRO_ROOMS.get(env.RETRO_ROOMS.idFromName(roomCode));
    const response = await stub.fetch(new Request(internal, request));
    if (response.status === 101) return response;
    return new Response(response.body, { status: response.status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  } catch (error) { return errorResponse(error, cors); }
}

export class RetroRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.room = null;
    this.tail = Promise.resolve();
    this.rates = new Map();
    state.blockConcurrencyWhile(async () => { this.room = await state.storage.get('room') || null;
      if (this.room?.closed && !this.room.deleteAt) await this.save(false); });
  }

  serial(fn) {
    const next = this.tail.then(fn, fn);
    this.tail = next.catch(() => {});
    return next;
  }

  rate(key, max = 120, period = 60000) {
    const time = now();
    let entry = this.rates.get(key);
    if (!entry || time - entry.start > period) entry = { start: time, count: 0 };
    entry.count++;
    this.rates.set(key, entry);
    if (this.rates.size > 256) for (const [k, value] of this.rates) if (time - value.start > period) this.rates.delete(k);
    if (entry.count > max) fail(429, 'Please slow down and try again shortly.');
  }

  ensureRoom() {
    if (!this.room) fail(404, 'Room was not found.');
    if (this.room.closed || now() > this.room.expiresAt) fail(410, 'This room has ended.');
    const host = this.room.members[this.room.hostId];
    if (!host || now() - host.seenAt > HOST_GRACE) fail(410, 'The host disconnected. Start a new room.');
    return this.room;
  }

  auth(token) {
    this.ensureRoom();
    const member = Object.values(this.room.members).find(member => member.token === token && token);
    if (!member) fail(401, 'Room access has expired. Join using a current invitation.');
    return member;
  }

  sockets(memberId) {
    return this.state.getWebSockets().filter(socket => socket.readyState === 1 && socket.deserializeAttachment()?.memberId === memberId);
  }

  publicRoom(memberId) {
    const room = this.room;
    const time = now();
    return {
      code: room.code, version: room.version, hostId: room.hostId, me: memberId,
      game: room.game, slots: room.slots.slice(), locked: room.locked,
      mode: room.mode || 'stream', sync: room.mode === 'sync' ? room.sync : null,
      streaming: room.streaming, closed: room.closed, expiresAt: room.expiresAt,
      quality: room.quality, allowRelay: room.allowRelay,
      relayConfigured: configured(this.env),
      members: Object.values(room.members).map(member => ({ id: member.id, name: member.name, requestedPorts: member.requestedPorts, connected: this.sockets(member.id).length > 0, host: member.id === room.hostId })),
      ...(memberId === room.hostId ? { invite: room.invite } : {})
    };
  }

  result(member, includeToken = false) {
    return { ok: true, memberId: member.id, ...(includeToken ? { token: member.token } : {}), room: this.publicRoom(member.id) };
  }

  send(memberId, message) {
    const data = JSON.stringify(message);
    for (const socket of this.sockets(memberId)) try { socket.send(data); } catch { try { socket.close(1011, 'Delivery failed'); } catch {} }
  }

  broadcast() {
    if (!this.room) return;
    for (const member of Object.values(this.room.members)) this.send(member.id, { type: 'state', room: this.publicRoom(member.id) });
  }

  async save(changed = true) {
    if (changed) this.room.version++;
    if (this.room.closed) this.room.deleteAt ??= now() + CLOSED_RETENTION;
    await this.state.storage.put('room', this.room);
    await this.state.storage.setAlarm(this.room.deleteAt ?? Math.min(this.room.expiresAt, now() + HOST_GRACE + 1000));
  }

  closeSockets(memberId, reason = 'Room ended') {
    for (const socket of this.sockets(memberId)) try { socket.close(1000, reason); } catch {}
  }

  async fetch(request) {
    return this.serial(async () => {
      try {
        const url = new URL(request.url);
        if (url.pathname === '/limit') {
          const { key } = await request.json();
          const hour = Math.floor(now() / 3600000), name = `${hour}:${String(key).slice(0, 64)}`;
          const count = Number(await this.state.storage.get(name)) || 0;
          if (count >= 20) fail(429, 'Room creation rate exceeded.');
          await this.state.storage.put(name, count + 1);
          await this.state.storage.setAlarm(now() + 2 * 3600000);
          return json({ ok: true });
        }
        if (url.pathname === '/budget') {
          const month = new Date().toISOString().slice(0, 7);
          let budget = await this.state.storage.get('budget');
          if (!budget || budget.month !== month) budget = { month, reservedBytes: 0 };
          const max = Math.max(1, Math.min(800, Number(this.env.RETRO_RELAY_BUDGET_GB) || 800)) * 1e9;
          if (budget.reservedBytes + RELAY_RESERVATION_BYTES > max) return json({ ok: false, exhausted: true, reservedBytes: budget.reservedBytes, limitBytes: max }, 429);
          budget.reservedBytes += RELAY_RESERVATION_BYTES;
          await this.state.storage.put('budget', budget);
          return json({ ok: true, reservedBytes: budget.reservedBytes, limitBytes: max });
        }
        if (url.pathname === '/create') {
          if (this.room) fail(409, 'Room code is already used.');
          const body = await bodyOf(request);
          const id = random(12), token = random(), time = now();
          const maxPlayers = Math.max(1, Math.min(4, Number.isInteger(body.game?.players) ? body.game.players : 4));
          const localPorts = Array.isArray(body.localPorts) ? body.localPorts : [0];
          if (localPorts.some(port => !Number.isInteger(port) || port < 0 || port >= maxPlayers)) fail(400, 'Invalid controller slot.');
          if (!body.game || typeof body.game !== 'object' || !text(body.game.title)) fail(400, 'Select a game before hosting.');
          const mode = body.mode === undefined ? 'stream' : body.mode;
          if (mode !== 'stream' && mode !== 'sync') fail(400, 'Choose streaming or synchronized play.');
          const sync = mode === 'sync' ? syncManifest(body.sync, body.game.system) : null;
          this.room = {
            code: body.code, invite: random(), hostId: id, createdAt: time, expiresAt: time + ROOM_LIFETIME,
            version: 0, locked: false, closed: false, mode, sync, streaming: mode === 'stream', allowRelay: body.allowRelay !== false,
            game: { id: text(body.game.id, 160), title: text(body.game.title), system: text(body.game.system, 32), players: maxPlayers },
            quality: { height: 480, fps: 60, bitrate: 2500000, adaptive: true },
            slots: Array.from({ length: 4 }, (_, port) => localPorts.includes(port) ? id : null),
            members: { [id]: { id, token, name: text(body.name, 24) || 'Host', seenAt: time, requestedPorts: localPorts.length, ice: null } }
          };
          await this.save();
          return json(this.result(this.room.members[id], true));
        }
        this.ensureRoom();
        if (url.pathname === '/join') {
          this.rate('join', 30);
          const body = await bodyOf(request);
          if (this.room.mode === 'sync' && body.netplayProtocol !== NETPLAY_PROTOCOL) fail(409, 'Refresh Arcade to join this synchronized play room.');
          if (body.reconnectToken) {
            const member = this.auth(body.reconnectToken);
            member.seenAt = now();
            await this.save(false);
            return json(this.result(member, true));
          }
          if (typeof body.invite !== 'string' || body.invite !== this.room.invite) fail(403, 'Use the complete invitation link or room code and key.');
          if (this.room.locked) fail(403, 'The host has locked this room.');
          if (Object.keys(this.room.members).length >= MAX_MEMBERS) fail(409, 'This room is full.');
          const id = random(12);
          const name = typeof body.name === 'string' ? text(body.name, 24).trim() : '';
          if (!name || /^(guest|player)([ _-]*\d+)?$/i.test(name)) fail(400, 'Enter your name to join.');
          const member = { id, token: random(), name, requestedPorts: Math.max(0, Math.min(this.room.game.players, Number.isInteger(body.requestedPorts) ? body.requestedPorts : 1)), seenAt: now(), ice: null };
          this.room.members[id] = member;
          await this.save();
          this.broadcast();
          return json(this.result(member, true));
        }
        const token = url.pathname === '/ws' ? url.searchParams.get('token') : tokenFrom(request);
        const member = this.auth(token);
        member.seenAt = now();
        if (url.pathname === '/state') return json(this.result(member));
        if (url.pathname === '/ws') {
          if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') fail(426, 'WebSocket upgrade required.');
          for (const existing of this.sockets(member.id)) try { existing.close(1000, 'Reconnected in another tab'); } catch {}
          const pair = new WebSocketPair(), [client, server] = Object.values(pair);
          server.serializeAttachment({ memberId: member.id, sequence: 0 });
          this.state.acceptWebSocket(server);
          await this.save(false);
          this.broadcast();
          return new Response(null, { status: 101, webSocket: client });
        }
        if (url.pathname === '/ice') {
          this.rate('ice:' + member.id, 20);
          const body = await bodyOf(request);
          if (!configured(this.env) || !this.room.allowRelay || body.relay === false) return json({ ok: true, iceServers: STUN, relay: false, reason: !configured(this.env) ? 'Relay is not configured. Direct connections are available.' : 'Direct connections only.' });
          if (member.ice && member.ice.expiresAt > now() + 60000) return json({ ok: true, ...member.ice });
          const budgetStub = this.env.RETRO_ROOMS.get(this.env.RETRO_ROOMS.idFromName('_relay-budget'));
          const reservation = await budgetStub.fetch('https://retro.internal/budget', { method: 'POST' });
          if (!reservation.ok) return json({ ok: true, iceServers: STUN, relay: false, exhausted: true, reason: 'Monthly relay allowance reached. Direct connections remain available.' });
          const budget = await reservation.json();
          const response = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(this.env.RETRO_TURN_KEY_ID)}/credentials/generate-ice-servers`, {
            method: 'POST', headers: { authorization: `Bearer ${this.env.RETRO_TURN_API_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: CREDENTIAL_TTL }), signal: AbortSignal.timeout(8000)
          });
          if (!response.ok) return json({ ok: true, iceServers: STUN, relay: false, reason: 'Relay is temporarily unavailable. Trying a direct connection.' });
          const value = await response.json();
          if (!Array.isArray(value.iceServers) || !value.iceServers.length) fail(502, 'Relay credentials were not valid.');
          member.ice = { iceServers: value.iceServers, relay: true, expiresAt: now() + CREDENTIAL_TTL * 1000, reservedBytes: budget.reservedBytes, limitBytes: budget.limitBytes };
          await this.save(false);
          return json({ ok: true, ...member.ice });
        }
        if (url.pathname === '/actions') {
          const action = await bodyOf(request);
          this.rate('action:' + member.id, 120);
          const result = await this.action(member, action);
          return json(result);
        }
        fail(404, 'Not found.');
      } catch (error) { return errorResponse(error); }
    });
  }

  async revokeIce(member) {
    if (!configured(this.env) || !member?.ice) return;
    const usernames = [...new Set(member.ice.iceServers.map(server => server.username).filter(Boolean))];
    member.ice = null;
    await Promise.allSettled(usernames.map(username => fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(this.env.RETRO_TURN_KEY_ID)}/credentials/${encodeURIComponent(username)}/revoke`, {
      method: 'POST', headers: { authorization: `Bearer ${this.env.RETRO_TURN_API_TOKEN}` }, signal: AbortSignal.timeout(8000)
    })));
  }

  async action(member, action) {
    const host = member.id === this.room.hostId;
    if (action.type === 'heartbeat') { await this.save(false); return this.result(member); }
    if (action.type === 'signal') {
      const target = this.room.members[action.to];
      if (!target || target.id === member.id || (!host && target.id !== this.room.hostId)) fail(403, 'Signal target is not allowed.');
      const signal = action.signal;
      if (!signal || typeof signal !== 'object') fail(400, 'Invalid connection signal.');
      const type = signal.type;
      let clean;
      if (type === 'offer' || type === 'answer') {
        if ((type === 'offer') !== host || typeof signal.sdp !== 'string' || signal.sdp.length > 32000) fail(400, 'Invalid connection description.');
        clean = { type, sdp: signal.sdp };
      } else if (type === 'candidate') {
        if (signal.candidate === null) clean = { type, candidate: null };
        else if (signal.candidate && typeof signal.candidate.candidate === 'string' && signal.candidate.candidate.length <= 2048) clean = { type, candidate: { candidate: signal.candidate.candidate, sdpMid: text(signal.candidate.sdpMid, 16) || null, sdpMLineIndex: Number.isInteger(signal.candidate.sdpMLineIndex) ? signal.candidate.sdpMLineIndex : null, usernameFragment: text(signal.candidate.usernameFragment, 128) || undefined } };
        else fail(400, 'Invalid ICE candidate.');
      } else if ((type === 'restart' && !host) || (type === 'reset' && host)) clean = { type };
      else fail(400, 'Unknown connection signal.');
      this.send(target.id, { type: 'signal', from: member.id, signal: clean });
      return { ok: true };
    }
    if (action.type === 'leave') {
      if (host) { this.room.closed = true; this.room.streaming = false; await Promise.allSettled(Object.values(this.room.members).map(value => this.revokeIce(value))); }
      else { await this.revokeIce(member); delete this.room.members[member.id]; this.room.slots = this.room.slots.map(id => id === member.id ? null : id); }
      await this.save(); this.broadcast();
      this.closeSockets(member.id, 'Left room');
      if (host) for (const id of Object.keys(this.room.members)) this.closeSockets(id);
      return { ok: true };
    }
    if (!host) fail(403, 'Only the host can change this room.');
    if (action.expectedVersion != null && action.expectedVersion !== this.room.version) fail(409, 'The room changed. Try again.');
    if (action.type === 'assign') {
      if (!Number.isInteger(action.port) || action.port < 0 || action.port >= this.room.game.players) fail(400, 'Invalid controller slot.');
      if (action.memberId !== null && !this.room.members[action.memberId]) fail(400, 'Choose a player in this room.');
      this.room.slots[action.port] = action.memberId;
    } else if (action.type === 'localPorts') {
      if (!Array.isArray(action.ports) || action.ports.some(port => !Number.isInteger(port) || port < 0 || port >= this.room.game.players)) fail(400, 'Invalid local controllers.');
      this.room.slots = this.room.slots.map((id, port) => action.ports.includes(port) ? member.id : id === member.id ? null : id);
    } else if (action.type === 'lock') this.room.locked = action.value === true;
    else if (action.type === 'streaming') {
      if (this.room.mode === 'sync') fail(400, 'End synchronized play before hosting a streaming room.');
      this.room.streaming = action.value === true;
    }
    else if (action.type === 'relay') { this.room.allowRelay = action.value === true; if (!this.room.allowRelay) await Promise.allSettled(Object.values(this.room.members).map(value => this.revokeIce(value))); }
    else if (action.type === 'quality') {
      this.room.quality = {
        height: [360, 480, 720, 1080].includes(action.height) ? action.height : 480,
        fps: action.fps === 30 ? 30 : 60,
        bitrate: Math.round(Math.max(250000, Math.min(6000000, Number(action.bitrate) || 2500000))),
        adaptive: action.adaptive !== false
      };
    } else if (action.type === 'kick') {
      if (!this.room.members[action.memberId] || action.memberId === member.id) fail(400, 'Choose a guest to remove.');
      await this.revokeIce(this.room.members[action.memberId]);
      this.closeSockets(action.memberId, 'Removed by host');
      delete this.room.members[action.memberId];
      this.room.slots = this.room.slots.map(id => id === action.memberId ? null : id);
      this.room.invite = random();
    } else fail(400, 'Unknown room action.');
    await this.save(); this.broadcast();
    return this.result(member);
  }

  async webSocketMessage(socket, raw) {
    return this.serial(async () => {
      try {
        this.ensureRoom();
        const id = socket.deserializeAttachment()?.memberId;
        const member = this.room.members[id];
        if (!member || this.sockets(id)[0] !== socket) fail(401, 'Connection is no longer active.');
        if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > MAX_BODY) fail(413, 'Message is too large.');
        const message = JSON.parse(raw);
        if (!message || !Number.isSafeInteger(message.sequence) || message.sequence <= (socket.deserializeAttachment()?.sequence || 0)) fail(409, 'Stale room message.');
        socket.serializeAttachment({ memberId: id, sequence: message.sequence });
        this.rate('socket:' + id, 300, 60000);
        member.seenAt = now();
        const result = await this.action(member, message);
        socket.send(JSON.stringify({ type: 'ack', requestId: text(message.requestId, 64), ...result }));
      } catch (error) {
        try { socket.send(JSON.stringify({ type: 'error', error: Number(error.status) < 500 ? error.message : 'Room message failed.', status: Number(error.status) || 500 })); } catch {}
      }
    });
  }

  async webSocketClose(socket) {
    return this.serial(async () => {
      const id = socket.deserializeAttachment()?.memberId;
      try { socket.close(1000, 'Disconnected'); } catch {}
      if (this.room?.members[id] && !this.sockets(id).length) this.room.members[id].seenAt = now();
      if (this.room) { await this.save(false); this.broadcast(); }
    });
  }
  async webSocketError(socket) { return this.webSocketClose(socket); }

  async alarm() {
    return this.serial(async () => {
      if (!this.room) {
        const keys = await this.state.storage.list();
        const hour = Math.floor(now() / 3600000);
        for (const key of keys.keys()) if (/^\d+:/.test(key) && Number(key.split(':')[0]) < hour - 1) await this.state.storage.delete(key);
        return;
      }
      if (this.room.closed && this.room.deleteAt) {
        if (now() < this.room.deleteAt) return this.state.storage.setAlarm(this.room.deleteAt);
        await this.state.storage.delete('room');
        this.room = null;
        return;
      }
      const host = this.room.members[this.room.hostId];
      if (this.room.closed || now() > this.room.expiresAt || !host || now() - host.seenAt > HOST_GRACE) {
        this.room.closed = true; this.room.streaming = false;
        await Promise.allSettled(Object.values(this.room.members).map(value => this.revokeIce(value)));
        await this.save(false); this.broadcast();
        for (const id of Object.keys(this.room.members)) this.closeSockets(id);
        return;
      }
      await this.state.storage.setAlarm(this.room.deleteAt ?? Math.min(this.room.expiresAt, now() + HOST_GRACE + 1000));
    });
  }
}
