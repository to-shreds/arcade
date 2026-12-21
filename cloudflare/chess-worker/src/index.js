import { openParty, closeParty, relayParty } from "./party.js";
import { handleRetroRequest, nextRoomCode } from "./retro-rooms.js";
export { RetroRoom } from "./retro-rooms.js";
import { RoomModel } from "../../../multiplayer/models/room-model.js";
import { teamInput } from "../../../multiplayer/models/shared-activity-validator.js";
import { normalizeUsername, GenericRoomModel, roomRoute, chooseRoute } from "../../../multiplayer/models/generic-room-model.js";
import { ChatPush, PUSH_KEY_OBJECT } from "./chat-push.js";

const CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

function joiningName(value) {
  if (typeof value !== 'string' || !value.trim() || /^(guest|player)([ _-]*\d+)?$/i.test(value.trim())) {
    throw Object.assign(new Error('Enter your name to join.'), {status:400});
  }
  return normalizeUsername(value);
}

function json(value, status = 200, headers = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}

function errorResponse(error, headers = {}) {
  const status = Number(error?.status) || 500;
  const message = status >= 500 ? "Server error" : error.message;
  return json({ ok: false, error: message }, status, headers);
}

async function readJson(request, maxBytes = 384 * 1024) {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().includes("application/json")) {
    const error = new Error("Content-Type must be application/json");
    error.status = 415;
    throw error;
  }
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    const error = new Error("Request body is too large");
    error.status = 413;
    throw error;
  }
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      const error = new Error("Request body is too large");
      error.status = 413;
      throw error;
    }
    return JSON.parse(text);
  }
  catch (cause) {
    if (cause?.status) throw cause;
    const error = new Error("Request body is not valid JSON");
    error.status = 400;
    throw error;
  }
}

function allowedOrigins(env) {
  return new Set(String(env.ALLOWED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean));
}

function corsFor(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin || !allowedOrigins(env).has(origin)) return null;
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "authorization,content-type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}

function normalizeCode(value) {
  const code = String(value || "").trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

function bearer(request) {
  const value = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(value);
  return match ? match[1] : null;
}

function roomStub(env, code) {
  return env.CHESS_ROOMS.get(env.CHESS_ROOMS.idFromName(code));
}

function arcadeRoomStub(env, code) {
  return env.ARCADE_ROOMS.get(env.ARCADE_ROOMS.idFromName(code));
}

function proxiedJson(response, cors) {
  return new Response(response.body, {
    status: response.status,
    headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "arcade-chess" });
    const cors = corsFor(request, env);
    if (!cors) return json({ ok: false, error: "Origin is not allowed" }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      const party = /^\/api\/party\/(chess|arcade)\/([A-Z2-9]{6})\/ws$/.exec(url.pathname);
      if (party && request.method==="GET" && normalizeCode(party[2])) {
        if ((request.headers.get("Upgrade")||"").toLowerCase()!=="websocket") return json({ok:false},426,cors);
        const internal = new URL("https://room.internal/party");
        internal.searchParams.set("token",url.searchParams.get("token")||"");
        const stub = (party[1]==="chess" ? roomStub : arcadeRoomStub)(env,party[2]);
        return stub.fetch(new Request(internal,request));
      }
      const retroResponse = await handleRetroRequest(request, env, cors);
      if (retroResponse) return retroResponse;
      if (url.pathname === "/api/arcade/push-key" && request.method === "GET") {
        const response = await arcadeRoomStub(env, PUSH_KEY_OBJECT).fetch("https://room.internal/push-keypair");
        if (!response.ok) return json({ok:false,error:"Notification service unavailable"},503,cors);
        const {publicKey}=await response.json();
        return json({ok:true,publicKey},200,cors);
      }
      if (url.pathname === "/api/arcade/rooms" && request.method === "POST") {
        const body = await readJson(request);
        if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Request body must be an object" }, 400, cors);
        for (let attempt = 0; attempt < 8; attempt++) {
          const code = nextRoomCode();
          if (!code) continue;
          const response = await arcadeRoomStub(env, code).fetch("https://room.internal/create", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              code,
              game: body.game,
              username: body.username,
              maxPlayers: body.maxPlayers,
              facePool: body.facePool,
              cloudChat: body.game === "chat" && body.chatProtocol === 2,
              state: Object.hasOwn(body, "state") ? body.state : null
            })
          });
          if (response.status === 409) continue;
          return proxiedJson(response, cors);
        }
        return json({ ok: false, error: "Could not allocate a room code" }, 503, cors);
      }
      const arcadeMatch = /^\/api\/arcade\/rooms\/([^/]+)(?:\/(join|state|actions|ws|push|chat-summary|resolve))?$/.exec(url.pathname);
      if (arcadeMatch) {
        const code = normalizeCode(arcadeMatch[1]);
        if (!code) return json({ ok: false, error: "Invalid room code" }, 400, cors);
        const operation = arcadeMatch[2];
        const stub = arcadeRoomStub(env, code);
        if (operation === "resolve" && request.method === "GET") {
          // Chess and Arcade allocate codes independently. Never assume which
          // game a code represents or spend a seat to find out.
          const matches = await Promise.all([stub, roomStub(env, code)].map(async service => {
            const reply = await service.fetch("https://room.internal/resolve");
            if (!reply.ok) throw Object.assign(new Error("Room lookup failed"), {status:503});
            return (await reply.json()).route;
          }));
          return json(chooseRoute(matches), 200, cors);
        }
        if (operation === "join" && request.method === "POST") {
          const body = await readJson(request);
          if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Request body must be an object" }, 400, cors);
          const response = await stub.fetch("https://room.internal/join", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ username: body.reconnectToken ? body.username : joiningName(body.username), facePool: body.facePool, reconnectToken: body.reconnectToken || null, activity: body.activity ?? null })
          });
          return proxiedJson(response, cors);
        }
        if (operation === "state" && request.method === "GET") {
          const response = await stub.fetch("https://room.internal/state", { headers: { authorization: `Bearer ${bearer(request) || ""}` } });
          return proxiedJson(response, cors);
        }
        if (operation === "chat-summary" && request.method === "GET") {
          const response=await stub.fetch("https://room.internal/chat-summary",{headers:{authorization:"Bearer "+(bearer(request)||"")}});
          return proxiedJson(response,cors);
        }
        if (operation === "push" && request.method === "POST") {
          const body = await readJson(request,8192);
          const response = await stub.fetch("https://room.internal/push",{method:"POST",headers:{authorization:"Bearer "+(bearer(request)||""),"content-type":"application/json"},body:JSON.stringify(body)});
          return proxiedJson(response,cors);
        }
        if (operation === "actions" && request.method === "POST") {
          const body = await readJson(request);
          const response = await stub.fetch("https://room.internal/action", {
            method: "POST",
            headers: { authorization: `Bearer ${bearer(request) || ""}`, "content-type": "application/json" },
            body: JSON.stringify(body)
          });
          return proxiedJson(response, cors);
        }
        if (operation === "ws" && request.method === "GET") {
          if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return json({ ok: false, error: "WebSocket upgrade required" }, 426, cors);
          const internal = new URL("https://room.internal/ws");
          internal.searchParams.set("token", url.searchParams.get("token") || "");
          return await stub.fetch(new Request(internal, request));
        }
        return json({ ok: false, error: "Method not allowed" }, 405, cors);
      }
      if (url.pathname === "/api/chess/rooms" && request.method === "POST") {
        for (let attempt = 0; attempt < 8; attempt++) {
          const code = nextRoomCode();
          if (!code) continue;
          const response = await roomStub(env, code).fetch("https://room.internal/create", {
            method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code })
          });
          if (response.status === 409) continue;
          const body = await response.text();
          return new Response(body, { status: response.status, headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
        }
        return json({ ok: false, error: "Could not allocate a room code" }, 503, cors);
      }
      const match = /^\/api\/chess\/rooms\/([^/]+)(?:\/(join|state|actions|ws))?$/.exec(url.pathname);
      if (!match) return json({ ok: false, error: "Not found" }, 404, cors);
      const code = normalizeCode(match[1]);
      if (!code) return json({ ok: false, error: "Invalid room code" }, 400, cors);
      const operation = match[2];
      const stub = roomStub(env, code);
      if (operation === "join" && request.method === "POST") {
        const body = await readJson(request);
        const response = await stub.fetch("https://room.internal/join", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: body.reconnectToken || null, username: body.reconnectToken ? null : joiningName(body.username) })
        });
        return new Response(response.body, { status: response.status, headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
      }
      if (operation === "state" && request.method === "GET") {
        const token = bearer(request);
        const response = await stub.fetch("https://room.internal/state", { headers: { authorization: `Bearer ${token || ""}` } });
        return new Response(response.body, { status: response.status, headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
      }
      if (operation === "actions" && request.method === "POST") {
        const token = bearer(request);
        const body = await readJson(request);
        const response = await stub.fetch("https://room.internal/action", {
          method: "POST", headers: { authorization: `Bearer ${token || ""}`, "content-type": "application/json" }, body: JSON.stringify(body)
        });
        return new Response(response.body, { status: response.status, headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
      }
      if (operation === "ws" && request.method === "GET") {
        if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return json({ ok: false, error: "WebSocket upgrade required" }, 426, cors);
        const token = url.searchParams.get("token") || "";
        const internal = new URL("https://room.internal/ws");
        internal.searchParams.set("token", token);
        return await stub.fetch(new Request(internal, request));
      }
      return json({ ok: false, error: "Method not allowed" }, 405, cors);
    } catch (error) {
      return errorResponse(error, cors);
    }
  }
};

// A game socket holds a seat open. Group invitations and link previews do not.
// The chat notification queue owns the alarm for chat objects exclusively.
const GRACE = 30 * 60 * 1000;
const RETAIN = 24 * 60 * 60 * 1000;
const TIMER = "gameExpiry";
async function reconcile(owner, room, alarm = false) {
  if (!room?.code || room.game === "chat") return;
  const {storage} = owner.state;
  const prior = await storage.get(TIMER);
  const now = Date.now();
  const occupied = [...owner.state.getWebSockets()].some(socket => {
    if (socket.readyState !== WebSocket.OPEN) return false;
    const a = socket.deserializeAttachment();
    return !a?.group && (a?.side || a?.playerId);
  });
  const finished = room.status === "finished" || room.closedAt || room.game?.result?.over;
  let next = prior;
  if (prior?.phase === "idle" && prior.at <= now && !occupied) {
    next = {phase:"expired", at:prior.at + RETAIN};
  } else if (prior?.phase !== "expired") {
    const phase = finished ? "finished" : occupied ? null : "idle";
    if (!phase) {
      if (prior) await Promise.all([storage.delete(TIMER),storage.deleteAlarm()]);
      return;
    }
    if (phase !== prior?.phase) next = {phase,at:now+(finished ? RETAIN : GRACE)};
  }
  if (next.at <= now) {
    for (const socket of owner.state.getWebSockets()) {
      try {socket.close(1000,"Room ended");} catch {}
    }
    await Promise.all([storage.delete(["room",TIMER]),storage.deleteAlarm()]);
    return "deleted";
  }
  if (next !== prior || alarm) {
    await Promise.all([storage.put(TIMER,next),storage.setAlarm(next.at)]);
  }
  return next.phase;
}

// Enforce the deadline even when alarm delivery is delayed. Finished games
// keep normal results/rematches; abandoned rooms cannot be resumed by token.
async function expiryResponse(owner, path, kind) {
  const room = await owner.model.load();
  const phase = await reconcile(owner,room);
  if (phase !== "expired") return;
  if (path === "/resolve") return json({route:{...roomRoute(room,kind),unavailable:"closed"}});
  if (path === "/create") return json({ok:false,error:"Room already exists"},409);
  return json({ok:false,error:"This room has ended"},410);
}

export class ChessRoom {
  async alarm() { await reconcile(this,await this.model.load(),true); }

  constructor(state) {
    this.state = state;
    this.model = new RoomModel(state.storage);
  }

  connections() {
    const presence = { w: false, b: false };
    for (const socket of this.state.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const attachment = socket.deserializeAttachment() || {};
      if (attachment.side === "w" || attachment.side === "b") presence[attachment.side] = true;
    }
    return presence;
  }

  closeSideSockets(side) {
    for (const socket of this.state.getWebSockets()) {
      const attachment = socket.deserializeAttachment() || {};
      if (attachment.side !== side && attachment.group?.id !== side) continue;
      try { socket.close(1000, "Left room"); } catch {}
    }
  }

  async broadcast() {
    const room = await this.model.load();
    if (!room) return;
    const phase = await reconcile(this,room);
    if (phase === "deleted" || phase === "expired") return;
    const presence = this.connections();
    for (const socket of this.state.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const attachment = socket.deserializeAttachment() || {};
      if (attachment.group) continue;
      try { socket.send(JSON.stringify({ type: "state", room: this.model.public(room, attachment.side || null, presence) })); }
      catch { try { socket.close(1011, "Delivery failed"); } catch {} }
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      const expired = await expiryResponse(this, url.pathname, "chess");
      if (expired) return expired;
      if (url.pathname === "/resolve" && request.method === "GET") {
        return json({route: roomRoute(await this.model.load(), "chess")});
      }
      if (url.pathname === "/create" && request.method === "POST") {
        const { code } = await request.json();
        const result = await this.model.create(code);
        await reconcile(this,await this.model.load());
        return json({ ok: true, ...result });
      }
      if (url.pathname === "/join" && request.method === "POST") {
        const { token, username } = await request.json();
        const result = await this.model.join(token, username);
        await this.broadcast();
        return json({ ok: true, ...result });
      }
      if (url.pathname === "/state" && request.method === "GET") {
        return json({ ok: true, room: await this.model.state(bearer(request), this.connections()) });
      }
      if (url.pathname === "/action" && request.method === "POST") {
        const action = await request.json();
        const result = await this.model.act(bearer(request), action, this.connections());
        if (action.type === "leave") this.closeSideSockets(result.side);
        await this.broadcast();
        return json({ ok: true, room: result });
      }
      if (["/ws","/party"].includes(url.pathname) && request.method === "GET") {
        const token = url.searchParams.get("token") || "";
        const room = await this.model.load();
        const side = room ? await this.model.sideForToken(room, token) : null;
        if (!side) return json({ ok: false, error: "Invalid room token" }, 401);
        if (url.pathname==="/party") return openParty(this.state, room, side, side==="w"?"White":room.blackName||"Black", "chess");
        const pair = new WebSocketPair();
        const client = pair[0];
        const server = pair[1];
        server.serializeAttachment({ side });
        this.state.acceptWebSocket(server);
        server.send(JSON.stringify({ type: "state", room: this.model.public(room, side, this.connections()) }));
        await this.broadcast();
        return new Response(null, { status: 101, webSocket: client });
      }
      return json({ ok: false, error: "Not found" }, 404);
    } catch (error) {
      return errorResponse(error);
    }
  }

  async webSocketMessage(socket, message) {
    const attachment = socket.deserializeAttachment() || {};
    if (attachment.group) return relayParty(this.state, socket, attachment, message);
    try {
      const source = typeof message === "string" ? message : new TextDecoder().decode(message);
      if (new TextEncoder().encode(source).byteLength > 384 * 1024) throw Object.assign(new Error("Action is too large"), { status: 413 });
      const action = JSON.parse(source);
      await this.model.actAsSide(attachment.side, action, this.connections());
      if (action.type === "leave") this.closeSideSockets(attachment.side);
      await this.broadcast();
    } catch (error) {
      try { socket.send(JSON.stringify({ type: "error", status: Number(error.status) || 400, error: error.message || "Invalid action" })); } catch {}
    }
  }

  async webSocketClose(socket) {
    if (closeParty(this.state, socket)) return;
    // Older runtimes require a reciprocal Close frame. New runtimes already
    // complete it before this callback, so closing again is harmless.
    try { socket.close(1000, "Peer disconnected"); } catch {}
    await this.broadcast();
  }
  async webSocketError(socket) {
    if (closeParty(this.state, socket)) return;
    try { socket.close(1011, "Connection failed"); } catch {}
    await this.broadcast();
  }
}

export class ArcadeRoom {
  constructor(state,env) {
    this.state = state;
    this.model = new GenericRoomModel(state.storage);
    this.push = new ChatPush(state,env,this.model);
  }

  async afterChatAction(action,room){
    if(room?.chatFeatures!==2)return;
    try{if(action.type==="chat")await this.push.onChat(room);else if(action.type==="leave"||action.type==="chat-kick")await this.push.revoke(room)}catch{console.warn("Arcade chat notification queue unavailable")}
  }
  async alarm(){
    const room = await this.model.load();
    if (room?.game === "chat") return this.push.alarm();
    await reconcile(this,room,true);
  }

  connections() {
    const playerIds = new Set();
    for (const socket of this.state.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const attachment = socket.deserializeAttachment() || {};
      if (attachment.playerId) playerIds.add(attachment.playerId);
    }
    return playerIds;
  }

  closePlayerSockets(playerId) {
    for (const socket of this.state.getWebSockets()) {
      const attachment = socket.deserializeAttachment() || {};
      if (attachment.playerId !== playerId && attachment.group?.id !== playerId) continue;
      try { socket.close(1000, "Left room"); } catch {}
    }
  }

  async broadcast() {
    const room = await this.model.load();
    if (!room) return;
    const phase = await reconcile(this,room);
    if (phase === "deleted" || phase === "expired") return;
    const presence = this.connections();
    for (const socket of this.state.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const attachment = socket.deserializeAttachment() || {};
      if (room.chatFeatures === 2 && !room.members.some(member => member.playerId === attachment.playerId && !member.leftAt)) { try { socket.close(1008, "Membership ended"); } catch {} continue; }
      if (attachment.group) continue;
      try { socket.send(JSON.stringify({ type: "state", room: this.model.public(room, attachment.playerId || null, presence) })); }
      catch { try { socket.close(1011, "Delivery failed"); } catch {} }
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      const expired = await expiryResponse(this, url.pathname, "arcade");
      if (expired) return expired;
      // Internal only; the public Worker returns just the public VAPID key.
      if (url.pathname === "/push-keypair" && request.method === "GET") return json(await this.push.keyPair());
      if (url.pathname === "/push" && request.method === "POST") return json({ok:true,...await this.push.manage(bearer(request),await request.json())});
      // Read-only membership summary. No connection/presence change, message
      // content, other members, subscription details or private game state.
      if (url.pathname === "/chat-summary" && request.method === "GET") {
        const {room,member}=await this.model.loadForToken(bearer(request));
        if(!member)return json({ok:false,error:"Invalid room token"},401);
        if(room.game!=="chat"||room.chatFeatures!==2)return json({ok:false,error:"Unread counts require Internet Chat v2"},409);
        const readThrough=Number(member.readThrough||0);
        const incoming=room.chat.filter(m=>m.playerId!==member.playerId&&!m.deletedAt&&Number.isSafeInteger(m.sequence)&&m.sequence>0);
        const unread=incoming.filter(m=>m.sequence>readThrough).length;
        const latestIncoming=incoming.reduce((seq,m)=>Math.max(seq,m.sequence),0);
        return json({ok:true,code:room.code,playerId:member.playerId,title:room.roomName||"Arcade Chat",unread,latestIncoming,readThrough,revision:room.revision});
      }
      if (url.pathname === "/resolve" && request.method === "GET") {
        return json({route: roomRoute(await this.model.load(), "arcade")});
      }
      if (url.pathname === "/create" && request.method === "POST") {
        const result = await this.model.create(await request.json());
        await reconcile(this,await this.model.load());
        return json({ ok: true, ...result });
      }
      if (url.pathname === "/join" && request.method === "POST") {
        const result = await this.model.join(await request.json());
        await this.broadcast();
        return json({ ok: true, ...result });
      }
      if (url.pathname === "/state" && request.method === "GET") {
        return json({ ok: true, room: await this.model.state(bearer(request), this.connections()) });
      }
      if (url.pathname === "/action" && request.method === "POST") {
        const action = await request.json();
        const room = await this.model.act(bearer(request), action, this.connections());
        if (action.type === "leave") this.closePlayerSockets(room.playerId);
        if (action.type === "chat-kick") this.closePlayerSockets(action.playerId);
        await this.afterChatAction(action,room);
        await this.broadcast();
        return json({ ok: true, room });
      }
      if (["/ws","/party"].includes(url.pathname) && request.method === "GET") {
        const token = url.searchParams.get("token") || "";
        const { room, member } = await this.model.loadForToken(token);
        if (!member) return json({ ok: false, error: "Invalid room token" }, 401);
        if (url.pathname==="/party") return openParty(this.state, room, member.playerId, member.username, room.game==="shared-activity"?room.state?.activity:room.game);
        const pair = new WebSocketPair();
        const client = pair[0];
        const server = pair[1];
        server.serializeAttachment({ playerId: member.playerId });
        this.state.acceptWebSocket(server);
        server.send(JSON.stringify({ type: "state", room: this.model.public(room, member.playerId, this.connections()) }));
        await this.broadcast();
        return new Response(null, { status: 101, webSocket: client });
      }
      return json({ ok: false, error: "Not found" }, 404);
    } catch (error) {
      return errorResponse(error);
    }
  }

  async webSocketMessage(socket, message) {
    const attachment = socket.deserializeAttachment() || {};
    if (attachment.group) return relayParty(this.state, socket, attachment, message);
    try {
      const source = typeof message === "string" ? message : new TextDecoder().decode(message);
      if (new TextEncoder().encode(source).byteLength > 384 * 1024) throw Object.assign(new Error("Action is too large"), { status: 413 });
      const action = JSON.parse(source);
      if (action?.type === "team-input") {
        if (source.length > 1024) return;
        const room = await this.model.load();
        const budget = attachment.teamBudget ||= {};
        const data = teamInput(room, attachment.playerId, action, budget);
        if (!data) return;
        socket.serializeAttachment(attachment);
        for (const peer of this.state.getWebSockets()) {
          if (peer.readyState === WebSocket.OPEN && peer.deserializeAttachment()?.playerId === room.turn.playerId) {
            try { peer.send(data); } catch {}
          }
        }
        return;
      }
      if (action?.type === "chat-typing") {
        if (typeof action.active !== "boolean") throw Object.assign(new Error("Invalid typing status"), {status:400});
        const chat = await this.model.load();
        const member = chat?.chatFeatures === 2 && chat.members.find(m => m.playerId === attachment.playerId && !m.leftAt);
        if (!member) throw Object.assign(new Error("Typing is unavailable"), {status:403});
        const now = Date.now();
        if (action.active && now - Number(attachment.lastTypingAt || 0) < 1200) return;
        if (!action.active && !attachment.typingActive) return;
        socket.serializeAttachment({...attachment, typingActive: action.active, lastTypingAt: action.active ? now : attachment.lastTypingAt});
        const payload = JSON.stringify({type:"chat-typing",playerId:member.playerId,active:action.active});
        for (const peer of this.state.getWebSockets()) {
          if (peer === socket || peer.readyState !== WebSocket.OPEN) continue;
          const other = peer.deserializeAttachment()?.playerId;
          if (other !== member.playerId && chat.members.some(m => m.playerId === other && !m.leftAt)) {
            try { peer.send(payload); } catch {}
          }
        }
        return;
      }
      const room = await this.model.actAsPlayer(attachment.playerId, action, this.connections());
      if (action.type === "leave") this.closePlayerSockets(attachment.playerId);
      if (action.type === "chat-kick") this.closePlayerSockets(action.playerId);
      await this.afterChatAction(action,room);
      await this.broadcast();
      if (action.type !== "leave") {
        try { socket.send(JSON.stringify({ type: "ack", version: room.version })); } catch {}
      }
    } catch (error) {
      try { socket.send(JSON.stringify({ type: "error", status: Number(error.status) || 400, error: error.message || "Invalid action" })); } catch {}
    }
  }

  async webSocketClose(socket) {
    if (closeParty(this.state, socket)) return;
    try { socket.close(1000, "Peer disconnected"); } catch {}
    await this.broadcast();
  }
  async webSocketError(socket) {
    if (closeParty(this.state, socket)) return;
    try { socket.close(1011, "Connection failed"); } catch {}
    await this.broadcast();
  }
}
