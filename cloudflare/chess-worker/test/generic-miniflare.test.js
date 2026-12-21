import test from "node:test";
import assert from "node:assert/strict";
import { Miniflare } from "miniflare";

const ORIGIN = "http://localhost:8787";

function headers(token = null) {
  const value = { Origin: ORIGIN, "content-type": "application/json" };
  if (token) value.authorization = `Bearer ${token}`;
  return value;
}

function nextMessage(socket, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.removeEventListener("message", onMessage);
      reject(new Error("WebSocket message timed out"));
    }, 2000);
    function onMessage(event) {
      const message = JSON.parse(event.data);
      if (!predicate(message)) return;
      clearTimeout(timeout);
      socket.removeEventListener("message", onMessage);
      resolve(message);
    }
    socket.addEventListener("message", onMessage);
  });
}

function createMiniflare(compatibilityDate = "2026-08-06") {
  const sourceRoot = new URL("../../../", import.meta.url).pathname;
  return new Miniflare({
    modulesRoot: sourceRoot,
    modules: [
      { type: "ESModule", path: new URL("../src/index.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../src/retro-rooms.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../src/chat-push.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../src/party.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/room-model.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/generic-room-model.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/chat-game-bot.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/shared-activity-validator.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/guess-who-authority.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/tanks-authority.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/upwords-authority.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../upwords/engine.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../upwords/dictionary.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../tanks/engine.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../tanks/weapons.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../tanks/fun-weapons.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../tanks/terrain-rules.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/guess-who-data.js", import.meta.url).pathname },
      { type: "ESModule", path: new URL("../../../multiplayer/models/chess-engine.js", import.meta.url).pathname }
    ],
    compatibilityDate,
    compatibilityFlags: ["nodejs_compat"],
    bindings: { ALLOWED_ORIGINS: `${ORIGIN},https://to-shreds.github.io,https://arcade.local` },
    durableObjects: { ARCADE_ROOMS: { className: "ArcadeRoom", useSQLite: true } }
  });
}

for (const compatibilityDate of ["2025-08-06", "2026-08-06"]) {
  test(`generic disconnect broadcasts absent presence without revoking a reconnect seat (${compatibilityDate})`, async (t) => {
    const mf = createMiniflare(compatibilityDate); t.after(() => mf.dispose());
    const host = await (await mf.dispatchFetch("http://worker/api/arcade/rooms", { method:"POST",headers:headers(),body:JSON.stringify({game:"chat",username:"Alice",maxPlayers:2}) })).json();
    const guest = await (await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/join`, { method:"POST",headers:headers(),body:JSON.stringify({username:"Bob"}) })).json();
    const connect = async token => {
      const response = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/ws?token=${token}`, {headers:{Origin:ORIGIN,Upgrade:"websocket"}});
      assert.equal(response.status,101);
      response.webSocket.accept(); await nextMessage(response.webSocket,message => message.type === "state");
      return response.webSocket;
    };
    const first = await connect(host.token), second = await connect(host.token), observer = await connect(guest.token);
    t.after(() => { for (const socket of [first, second, observer]) try { socket.close(); } catch {} });
    first.close(1000,"one tab closed");
    const stillConnected = await (await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/state`, {headers:headers(guest.token)})).json();
    assert.equal(stillConnected.room.presence[host.playerId],true,"another open tab keeps the seat present");
    const absent = nextMessage(observer,message => message.type === "state" && message.room.presence[host.playerId] === false);
    second.close(1000,"last tab closed");
    const disconnected = (await absent).room;
    assert.equal(disconnected.presence[guest.playerId],true);
    assert.equal(disconnected.version,guest.room.version,"socket presence does not change game authority");
    assert.equal(disconnected.members.find(member => member.playerId === host.playerId).connected,false);
    const restoredLive = nextMessage(observer,message => message.type === "state" && message.room.presence[host.playerId] === true);
    const restored = await connect(host.token); t.after(() => { try { restored.close(); } catch {} });
    assert.equal((await restoredLive).room.members.length,2,"the same token reconnects to the same saved seat");
  });
}

test("the Worker forwards activity identity so a mistaken join cannot occupy another activity's seat", async (t) => {
  const mf = createMiniflare(); t.after(() => mf.dispose());
  const data = JSON.stringify({snapshot:{text:"Before"},view:[],frames:[]});
  const checkpoint = {schema:1,activity:"typing",codec:"json",data,decodedBytes:Buffer.byteLength(data),sequence:0};
  const host = await (await mf.dispatchFetch("http://worker/api/arcade/rooms", {method:"POST",headers:headers(),body:JSON.stringify({game:"shared-activity",username:"Alice",maxPlayers:2,state:checkpoint})})).json();
  const wrong = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/join`, {method:"POST",headers:headers(),body:JSON.stringify({username:"Wrong game",activity:"bowling"})});
  assert.equal(wrong.status,409);
  assert.match((await wrong.json()).error,/another activity/);
  const unchanged = await (await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/state`, {headers:headers(host.token)})).json();
  assert.equal(unchanged.room.members.length,1); assert.equal(unchanged.room.version,host.room.version);
  const correct = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/join`, {method:"POST",headers:headers(),body:JSON.stringify({username:"Bob",activity:"typing"})});
  assert.equal(correct.status,200); assert.equal((await correct.json()).seat,1);
});

for (const activity of ["train-trouble", "robot-workshop"]) {
  test(`the Worker retains ${activity} state over sockets, control passing and reconnect`, async (t) => {
    const mf = createMiniflare(); t.after(() => mf.dispose());
    const checkpoint = sequence => {
      const data = JSON.stringify({ snapshot: { schema: 1, mode: activity === "train-trouble" ? "dispatcher" : "campaign", seed: 8173, paused: true, sequence }, view: [], frames: [] });
      return { schema: 1, activity, codec: "json", data, decodedBytes: Buffer.byteLength(data), sequence };
    };
    const post = (path, body, token) => mf.dispatchFetch("http://worker/api/arcade/rooms" + path, { method: "POST", headers: headers(token), body: JSON.stringify(body) });
    const created = await post("", { game: "shared-activity", username: "Logan", maxPlayers: 2, state: checkpoint(0) });
    assert.equal(created.status, 200);
    const host = await created.json(), path = `/${host.code}`;
    const wrong = await post(path + "/join", { username: "Other game", activity: activity === "train-trouble" ? "robot-workshop" : "train-trouble" });
    assert.equal(wrong.status, 409);
    const joined = await post(path + "/join", { username: "Co-pilot", activity });
    assert.equal(joined.status, 200);
    const guest = await joined.json();
    const started = await post(path + "/actions", { type: "start", state: checkpoint(0), expectedVersion: guest.room.version }, host.token);
    assert.equal(started.status, 200);
    const active = await started.json();
    const response = await mf.dispatchFetch(`http://worker/api/arcade/rooms${path}/ws?token=${guest.token}`, { headers: { Origin: ORIGIN, Upgrade: "websocket" } });
    assert.equal(response.status, 101);
    const socket = response.webSocket; socket.accept(); t.after(() => { try { socket.close(); } catch {} });
    await nextMessage(socket, message => message.type === "state");
    const offTurn = await post(path + "/actions", { type: "state", state: checkpoint(1), expectedVersion: active.room.version }, guest.token);
    assert.equal(offTurn.status, 422);
    const live = nextMessage(socket, message => message.type === "state" && message.room.state.sequence === 1);
    const passed = await post(path + "/actions", { type: "state", state: checkpoint(1), nextSeat: guest.seat, expectedVersion: active.room.version }, host.token);
    assert.equal(passed.status, 200);
    const canonical = (await live).room;
    assert.deepEqual(canonical.state, checkpoint(1));
    assert.equal(canonical.turn.playerId, guest.playerId);
    const updated = await post(path + "/actions", { type: "state", state: checkpoint(2), nextSeat: host.seat, expectedVersion: canonical.version }, guest.token);
    assert.equal(updated.status, 200);
    const resumed = await post(path + "/join", { reconnectToken: guest.token, activity });
    assert.equal(resumed.status, 200);
    const reconnected = await resumed.json();
    assert.equal(reconnected.playerId, guest.playerId);
    assert.deepEqual(reconnected.room.state, checkpoint(2));
    assert.equal(reconnected.room.turn.playerId, host.playerId);
  });
}

test("independent generic clients create, join, synchronize, chat, and reconnect through Miniflare", async (t) => {
  const mf = createMiniflare();
  t.after(() => mf.dispose());

  const createResponse = await mf.dispatchFetch("http://worker/api/arcade/rooms", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ game: "dots", username: "Alice", maxPlayers: 2, state: { lines: [] } })
  });
  assert.equal(createResponse.status, 200);
  assert.equal(createResponse.headers.get("access-control-allow-origin"), ORIGIN);
  const host = await createResponse.json();
  assert.equal(host.ok, true);
  assert.match(host.code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(host.room.status, "lobby");
  assert.equal(host.room.ready, false);

  const joinResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/join`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ username: "Bob" })
  });
  assert.equal(joinResponse.status, 200);
  const guest = await joinResponse.json();
  assert.equal(guest.seat, 1);
  assert.equal(guest.room.ready, true);

  const hostSocketResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/ws?token=${host.token}`, {
    headers: { Origin: ORIGIN, Upgrade: "websocket" }
  });
  assert.equal(hostSocketResponse.status, 101);
  const hostSocket = hostSocketResponse.webSocket;
  hostSocket.accept();
  const hostInitial = await nextMessage(hostSocket, (message) => message.type === "state");
  assert.equal(hostInitial.room.playerId, host.playerId);

  const guestSocketResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/ws?token=${guest.token}`, {
    headers: { Origin: ORIGIN, Upgrade: "websocket" }
  });
  assert.equal(guestSocketResponse.status, 101);
  const guestSocket = guestSocketResponse.webSocket;
  guestSocket.accept();
  const guestInitial = await nextMessage(guestSocket, (message) => message.type === "state" && message.room.presence[host.playerId] === true);
  assert.equal(guestInitial.room.presence[guest.playerId], true);

  const hostStartedLive = nextMessage(hostSocket, (message) => message.type === "state" && message.room.status === "active");
  const guestStartedLive = nextMessage(guestSocket, (message) => message.type === "state" && message.room.status === "active");
  const startResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/actions`, {
    method: "POST",
    headers: headers(host.token),
    body: JSON.stringify({ type: "start", expectedVersion: guest.room.version, firstSeat: 0 })
  });
  assert.equal(startResponse.status, 200);
  const started = await startResponse.json();
  const [hostStarted, guestStarted] = await Promise.all([hostStartedLive, guestStartedLive]);
  assert.equal(hostStarted.room.turn.playerId, host.playerId);
  assert.equal(guestStarted.room.turn.playerId, host.playerId);

  const theftError = nextMessage(guestSocket, (message) => message.type === "error");
  guestSocket.send(JSON.stringify({
    type: "state",
    expectedVersion: started.room.version,
    state: { lines: ["stolen"] },
    nextSeat: 0
  }));
  const rejected = await theftError;
  assert.equal(rejected.status, 403);
  assert.equal(rejected.error, "It is not your turn");

  const hostMovedLive = nextMessage(hostSocket, (message) => message.type === "state" && message.room.state?.lines?.length === 1);
  const guestMovedLive = nextMessage(guestSocket, (message) => message.type === "state" && message.room.state?.lines?.length === 1);
  hostSocket.send(JSON.stringify({
    type: "state",
    expectedVersion: started.room.version,
    state: { lines: ["0,0-1,0"], scores: [0, 0] },
    nextSeat: 1
  }));
  const [hostMoved, guestMoved] = await Promise.all([hostMovedLive, guestMovedLive]);
  assert.deepEqual(hostMoved.room.state.lines, ["0,0-1,0"]);
  assert.equal(guestMoved.room.turn.playerId, guest.playerId);

  const chatLive = nextMessage(hostSocket, (message) => message.type === "state" && message.room.chat.length === 1);
  const chatResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/actions`, {
    method: "POST",
    headers: headers(guest.token),
    body: JSON.stringify({ type: "chat", text: "Nice move!" })
  });
  assert.equal(chatResponse.status, 200);
  const chat = await chatResponse.json();
  assert.equal(chat.room.chat[0].username, "Bob");
  assert.equal((await chatLive).room.chat[0].text, "Nice move!");

  const stateResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/state`, {
    headers: { Origin: ORIGIN, authorization: `Bearer ${guest.token}` }
  });
  assert.equal(stateResponse.status, 200);
  const state = await stateResponse.json();
  assert.equal(state.room.playerId, guest.playerId);
  assert.deepEqual(state.room.state.lines, ["0,0-1,0"]);

  const reconnectResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/join`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ reconnectToken: guest.token })
  });
  assert.equal(reconnectResponse.status, 200);
  const restored = await reconnectResponse.json();
  assert.equal(restored.playerId, guest.playerId);
  assert.equal(restored.seat, guest.seat);
  assert.equal(restored.token, guest.token);

  const staleResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/actions`, {
    method: "POST",
    headers: headers(guest.token),
    body: JSON.stringify({ type: "state", expectedVersion: started.room.version, state: {}, nextSeat: 0 })
  });
  assert.equal(staleResponse.status, 409);

  const badOrigin = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${host.code}/state`, {
    headers: { Origin: "https://evil.example", authorization: `Bearer ${host.token}` }
  });
  assert.equal(badOrigin.status, 403);

  hostSocket.close(1000, "test complete");
  guestSocket.close(1000, "test complete");
});

test("generic HTTP routes reject invalid games, methods, origins, and room codes", async (t) => {
  const mf = createMiniflare();
  t.after(() => mf.dispose());

  const invalidGame = await mf.dispatchFetch("http://worker/api/arcade/rooms", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ game: "poker", username: "Alice" })
  });
  assert.equal(invalidGame.status, 400);

  const invalidCode = await mf.dispatchFetch("http://worker/api/arcade/rooms/NOPE/state", {
    headers: { Origin: ORIGIN, authorization: "Bearer invalid" }
  });
  assert.equal(invalidCode.status, 400);

  const wrongMethod = await mf.dispatchFetch("http://worker/api/arcade/rooms", { headers: { Origin: ORIGIN } });
  assert.equal(wrongMethod.status, 404);

  const badContentType = await mf.dispatchFetch("http://worker/api/arcade/rooms", {
    method: "POST",
    headers: { Origin: ORIGIN, "content-type": "text/plain" },
    body: "{}"
  });
  assert.equal(badContentType.status, 415);

  const nullBody = await mf.dispatchFetch("http://worker/api/arcade/rooms", {
    method: "POST",
    headers: headers(),
    body: "null"
  });
  assert.equal(nullBody.status, 400);

  const oversizedBody = await mf.dispatchFetch("http://worker/api/arcade/rooms", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ game: "chat", username: "Alice", padding: "x".repeat(400 * 1024) })
  });
  assert.equal(oversizedBody.status, 413);
});

test("chat does not stale gameplay versions and last-member leave is stale-safe and terminal", async (t) => {
  const mf = createMiniflare();
  t.after(() => mf.dispose());

  const createdResponse = await mf.dispatchFetch("http://worker/api/arcade/rooms", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ game: "chat", username: "Alice", maxPlayers: 2 })
  });
  const created = await createdResponse.json();
  const initialVersion = created.room.version;

  const messageResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${created.code}/actions`, {
    method: "POST",
    headers: headers(created.token),
    body: JSON.stringify({ type: "chat", text: "One last message" })
  });
  assert.equal(messageResponse.status, 200);
  const messaged = await messageResponse.json();
  assert.equal(messaged.room.version, initialVersion);
  assert.equal(messaged.room.chatVersion, 1);

  const throttledResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${created.code}/actions`, {
    method: "POST",
    headers: headers(created.token),
    body: JSON.stringify({ type: "chat", text: "Sent too quickly" })
  });
  assert.equal(throttledResponse.status, 429);

  const leaveResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${created.code}/actions`, {
    method: "POST",
    headers: headers(created.token),
    body: JSON.stringify({ type: "leave", expectedVersion: initialVersion - 100 })
  });
  assert.equal(leaveResponse.status, 200);
  const left = await leaveResponse.json();
  assert.equal(left.room.status, "finished");
  assert.equal(left.room.members.length, 0);

  const retryLeaveResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${created.code}/actions`, {
    method: "POST",
    headers: headers(created.token),
    body: JSON.stringify({ type: "leave" })
  });
  assert.equal(retryLeaveResponse.status, 200);

  const lateJoinResponse = await mf.dispatchFetch(`http://worker/api/arcade/rooms/${created.code}/join`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ username: "Bob" })
  });
  assert.equal(lateJoinResponse.status, 410);
});

test("public push key is stable and room subscriptions are authenticated in actual Durable Object",async(t)=>{
 const mf=createMiniflare();t.after(()=>mf.dispose());
 const req=(path,body,token)=>mf.dispatchFetch("http://worker"+path,{method:body===undefined?"GET":"POST",headers:headers(token),...(body===undefined?{}:{body:JSON.stringify(body)})});
 const key=await (await req("/api/arcade/push-key")).json(),again=await(await req("/api/arcade/push-key")).json();
 assert.equal(key.ok,true);assert.equal(key.publicKey,again.publicKey);assert.equal(typeof key.publicKey,"string");assert.equal(key.privateJwk,undefined);
 const host=await(await req("/api/arcade/rooms",{game:"chat",username:"Push host",chatProtocol:2})).json();
 const path="/api/arcade/rooms/"+host.code+"/push",sub={endpoint:"https://fcm.googleapis.com/fcm/send/integration-test-only",keys:{p256dh:"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",auth:"BTBZMqHH6r4Tts7J_aSIgg"}};
 const denied=await req(path,{op:"subscribe",subscription:sub},"not-a-member");assert.equal(denied.status,401);
 const registered=await req(path,{op:"subscribe",subscription:sub},host.token);const data=await registered.json();assert.equal(registered.status,200,JSON.stringify(data));assert.equal(data.enabled,true);
 const status=await(await req(path,{op:"status",endpoint:sub.endpoint},host.token)).json();assert.equal(status.enabled,true);
 const removed=await(await req(path,{op:"remove",endpoint:sub.endpoint},host.token)).json();assert.equal(removed.enabled,false);
});

test("authenticated chat summary counts retained unread messages without joining or exposing content",async(t)=>{
 const mf=createMiniflare();t.after(()=>mf.dispose());
 const request=(path,body,token)=>mf.dispatchFetch("http://worker"+path,{method:body===undefined?"GET":"POST",headers:headers(token),...(body===undefined?{}:{body:JSON.stringify(body)})});
 const host=await(await request("/api/arcade/rooms",{game:"chat",username:"Host",chatProtocol:2})).json();
 const root="/api/arcade/rooms/"+host.code;
 assert.equal((await request(root+"/join",{username:"Guest 1234"})).status,400);
 const guest=await(await request(root+"/join",{username:"Jess"})).json();
 const summary=async user=>(await(await request(root+"/chat-summary",undefined,user.token)).json());
 const denied=await request(root+"/chat-summary",undefined,"invalid-token");assert.equal(denied.status,401);
 const initial=await summary(guest);assert.deepEqual(initial,{ok:true,code:host.code,playerId:guest.playerId,title:"Arcade Chat",unread:0,latestIncoming:0,readThrough:0,revision:guest.room.revision});
 const sent=await(await request(root+"/actions",{type:"chat",text:"private message"},host.token)).json();assert.equal(sent.ok,true,JSON.stringify(sent));
 const after=await summary(guest);assert.equal(after.unread,1);assert.equal(after.latestIncoming,1);assert.equal(JSON.stringify(after).includes("private message"),false);
 assert.equal((await summary(host)).unread,0);
 const read=await request(root+"/actions",{type:"chat-read",messageId:sent.room.chat.at(-1).id},guest.token);assert.equal(read.status,200);
 assert.equal((await summary(guest)).unread,0);assert.equal((await summary(guest)).latestIncoming,1);
 await new Promise(resolve=>setTimeout(resolve,400));
 const second=await(await request(root+"/actions",{type:"chat",text:"another secret"},host.token)).json();assert.equal(second.ok,true,JSON.stringify(second));assert.equal((await summary(guest)).unread,1);
 await new Promise(resolve=>setTimeout(resolve,180));
 const deleted=await request(root+"/actions",{type:"chat-delete",messageId:second.room.chat.at(-1).id},host.token);assert.equal(deleted.status,200);
 assert.equal((await summary(guest)).unread,0);
 const state=await(await request(root+"/state",undefined,host.token)).json();assert.ok(Object.values(state.room.presence).every(v=>!v));
 await new Promise(resolve=>setTimeout(resolve,180));
 const kick=await request(root+"/actions",{type:"chat-kick",playerId:guest.playerId},host.token);assert.equal(kick.status,200);
 assert.equal((await request(root+"/chat-summary",undefined,guest.token)).status,401);
 const legacy=await(await request("/api/arcade/rooms",{game:"chat",username:"Legacy",maxPlayers:2})).json();
 assert.equal((await request("/api/arcade/rooms/"+legacy.code+"/chat-summary",undefined,legacy.token)).status,409);
});
