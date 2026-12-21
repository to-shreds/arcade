import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { Miniflare } from 'miniflare';
import { RetroRoom } from '../src/retro-rooms.js';
const ORIGIN = 'http://localhost:8787';
const headers = token => ({ Origin: ORIGIN, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) });
const source = buildSync({ entryPoints: [new URL('../src/index.js', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'browser', write: false }).outputFiles[0].text;
const game = { id: 'test-rom', title: 'Controller test', system: 'n64', players: 4 };
const sync = { protocol:1,runtime:'4.2.3',core:'fceumm',romHash:'a'.repeat(64),configurationHash:'b'.repeat(64) };
function next(socket, predicate) { return new Promise((resolve, reject) => { const timeout = setTimeout(() => { socket.removeEventListener('message', listen); reject(new Error('Room event timed out')); }, 2500); const listen = event => { const value = JSON.parse(event.data); if (!predicate(value)) return; clearTimeout(timeout); socket.removeEventListener('message', listen); resolve(value); }; socket.addEventListener('message', listen); }); }

test('Retro private rooms keep authenticated ownership, signals, reconnects and relay limits', async t => {
  const mf = new Miniflare({ modules: true, script: source, compatibilityDate: '2026-08-06', bindings: { ALLOWED_ORIGINS: ORIGIN }, durableObjects: { RETRO_ROOMS: { className: 'RetroRoom', useSQLite: true } } });
  t.after(() => mf.dispose());
  const request = (path, data, token) => mf.dispatchFetch('http://worker/api/retro' + path, { method: data === undefined ? 'GET' : 'POST', headers: headers(token), ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
  let host, guest, hostSocket, guestSocket;
  await t.test('create requires a game; view omits all member credentials', async () => {
    assert.equal((await request('/rooms', {})).status, 400);
    host = await (await request('/rooms', { name: 'Host', game, localPorts: [0, 1] })).json();
    assert(host.ok); assert.match(host.room.code, /^[A-Z2-9]{6}$/); assert.equal(host.token.length, 48);
    assert.equal(host.room.slots[0], host.memberId); assert.equal(host.room.slots[1], host.memberId);
    assert.equal(JSON.stringify(host.room).includes(host.token), false);
    assert.equal((await request(`/rooms/${host.room.code}/state`)).status, 401);
  });
  const roomPath = () => '/rooms/' + host.room.code;
  await t.test('guessing room code cannot join, bad origin rejected, locked room cannot join', async () => {
    assert.equal((await request(roomPath() + '/join', { name: 'Intruder' })).status, 403);
    assert.equal((await mf.dispatchFetch('http://worker/api/retro' + roomPath() + '/state', { headers: { ...headers(host.token), Origin: 'https://example.com' } })).status, 403);
    await request(roomPath() + '/actions', { type: 'lock', value: true }, host.token);
    assert.equal((await request(roomPath() + '/join', { invite: host.room.invite })).status, 403);
    await request(roomPath() + '/actions', { type: 'lock', value: false }, host.token);
    assert.equal((await request(roomPath()+'/join',{name:'Guest',invite:host.room.invite})).status,400);
    guest = await (await request(roomPath() + '/join', { name: 'Jess', invite: host.room.invite, requestedPorts: 2 })).json();
    assert(guest.ok); assert.equal(guest.room.invite, undefined); assert.equal(guest.room.slots.includes(guest.memberId), false);
    assert.equal(JSON.stringify(guest.room).includes(host.token), false);
  });
  await t.test('only host assigns slots; two guest controllers preserve local hybrid slots', async () => {
    assert.equal((await request(roomPath() + '/actions', { type: 'assign', port: 0, memberId: guest.memberId }, guest.token)).status, 403);
    assert.equal((await request(roomPath() + '/actions', { type: 'assign', port: 8, memberId: guest.memberId }, host.token)).status, 400);
    assert.equal((await request(roomPath() + '/actions', { type: 'assign', port: 2, memberId: 'stranger' }, host.token)).status, 400);
    await request(roomPath() + '/actions', { type: 'assign', port: 2, memberId: guest.memberId }, host.token);
    const assigned = await (await request(roomPath() + '/actions', { type: 'assign', port: 3, memberId: guest.memberId }, host.token)).json();
    assert.deepEqual(assigned.room.slots, [host.memberId, host.memberId, guest.memberId, guest.memberId]);
    assert.equal((await request(roomPath() + '/actions', { type: 'lock', value: true, expectedVersion: 1 }, host.token)).status, 409);
  });
  await t.test('real websocket signals bind sender and reject replay/role spoofing', async () => {
    async function connect(session) { const response = await mf.dispatchFetch('http://worker/api/retro' + roomPath() + '/ws?token=' + session.token, { headers: { Origin: ORIGIN, Upgrade: 'websocket' } }); assert.equal(response.status, 101); const socket = response.webSocket; socket.accept(); await next(socket, value => value.type === 'state'); return socket; }
    hostSocket = await connect(host); guestSocket = await connect(guest);
    t.after(() => { try { hostSocket?.close(); guestSocket?.close(); } catch {} });
    const received = next(guestSocket, value => value.type === 'signal');
    hostSocket.send(JSON.stringify({ type: 'signal', sequence: 1, to: guest.memberId, from: 'spoof', signal: { type: 'offer', sdp: 'v=0\r\n' } }));
    const signal = await received; assert.equal(signal.from, host.memberId); assert.equal(signal.signal.type, 'offer');
    const replay = next(hostSocket, value => value.type === 'error');
    hostSocket.send(JSON.stringify({ type: 'signal', sequence: 1, to: guest.memberId, signal: { type: 'offer', sdp: 'v=0' } }));
    assert.equal((await replay).status, 409);
    assert.equal((await request(roomPath() + '/actions', { type: 'signal', to: host.memberId, signal: { type: 'offer', sdp: 'v=0' } }, guest.token)).status, 400);
    assert.equal((await request(roomPath() + '/actions', { type: 'signal', to: guest.memberId, signal: { type: 'answer', sdp: 'v=0' } }, guest.token)).status, 403);
    assert.equal((await request(roomPath() + '/actions', { type: 'signal', to: guest.memberId, signal: { type: 'offer', sdp: 'a'.repeat(33000) } }, host.token)).status, 400);
    assert.equal((await request(roomPath() + '/actions', { type: 'signal', to: guest.memberId, signal: { type: 'candidate', candidate: { candidate: 'a'.repeat(3000) } } }, host.token)).status, 400);
  });
  await t.test('missing TURN keys fail closed to direct connections', async () => {
    const ice = await (await request(roomPath() + '/ice', {}, guest.token)).json();
    assert.equal(ice.relay, false); assert.equal(ice.iceServers.every(server => server.urls.every(url => url.startsWith('stun:'))), true);
    assert.match(ice.reason, /not configured/);
    assert.equal((await request(roomPath() + '/ice', {}, 'f'.repeat(48))).status, 401);
  });
  await t.test('disconnect retains slots and reconnect restores same identity', async () => {
    const changed = next(hostSocket, value => value.type === 'state' && !value.room.members.find(member => member.id === guest.memberId)?.connected);
    guestSocket.close(); await changed;
    const restored = await (await request(roomPath() + '/join', { reconnectToken: guest.token })).json();
    assert.equal(restored.memberId, guest.memberId); assert.equal(restored.room.slots[2], guest.memberId);
    const response = await mf.dispatchFetch('http://worker/api/retro' + roomPath() + '/ws?token=' + guest.token, { headers: { Origin: ORIGIN, Upgrade: 'websocket' } });
    guestSocket = response.webSocket; guestSocket.accept(); await next(guestSocket, value => value.type === 'state');
  });
  await t.test('kick revokes token and previous invite', async () => {
    const kicked = await (await request(roomPath() + '/actions', { type: 'kick', memberId: guest.memberId }, host.token)).json();
    assert.notEqual(kicked.room.invite, host.room.invite);
    assert.equal((await request(roomPath() + '/join', { reconnectToken: guest.token })).status, 401);
    assert.equal((await request(roomPath() + '/join', { invite: host.room.invite })).status, 403);
    assert.deepEqual(kicked.room.slots, [host.memberId, host.memberId, null, null]);
  });
  await t.test('host exit ends room without host migration', async () => {
    assert.equal((await request(roomPath() + '/actions', { type: 'leave' }, host.token)).status, 200);
    assert.equal((await request(roomPath() + '/state', undefined, host.token)).status, 410);
    assert.equal((await request(roomPath() + '/join', { invite: host.room.invite })).status, 410);
  });
  await t.test('game controller count, quality and message size limits enforced', async () => {
    const solo = await (await request('/rooms', { name: 'Solo host', game: { ...game, players: 1 } })).json();
    assert.equal((await request('/rooms/' + solo.room.code + '/actions', { type: 'assign', port: 1, memberId: solo.memberId }, solo.token)).status, 400);
    assert.equal((await request('/rooms/' + solo.room.code + '/actions', { type: 'localPorts', ports: [3] }, solo.token)).status, 400);
    assert.equal((await request('/rooms/' + solo.room.code + '/actions', { type: 'quality', height: 1080, fps: 60, bitrate: 20000000, adaptive: false }, solo.token)).status, 200);
    const view = await (await request('/rooms/' + solo.room.code + '/state', undefined, solo.token)).json();
    assert.equal(view.room.quality.bitrate, 6000000); assert.equal(view.room.quality.adaptive, false);
    assert.equal((await request('/rooms', { name: 'a'.repeat(50000) })).status, 413);
  });
});
function fakeState() { const data = new Map(); return { data, blockConcurrencyWhile: async fn => fn(), getWebSockets: () => [], storage: { get: async key => data.get(key), put: async (key, value) => data.set(key, structuredClone(value)), setAlarm: async () => {}, list: async () => data, delete: async key => data.delete(key) } }; }
test('monthly relay reservations are centralized, bounded, and reset next month', async () => { const state = fakeState(), room = new RetroRoom(state, { RETRO_RELAY_BUDGET_GB: 8 }); await Promise.resolve(); const reserve = () => room.fetch(new Request('https://retro.internal/budget', { method: 'POST' })); assert.equal((await reserve()).status, 200); assert.equal((await reserve()).status, 200); assert.equal((await reserve()).status, 429); state.data.set('budget', { month: '2001-01', reservedBytes: 999e12 }); assert.equal((await reserve()).status, 200); });
test('host loss and room lifetime expire access', async () => { const state = fakeState(), room = new RetroRoom(state, {}); await Promise.resolve(); const response = await room.fetch(new Request('https://retro.internal/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: 'ABCDEF', game }) })); const host = await response.json(); room.room.members[host.memberId].seenAt = Date.now() - 100000; assert.throws(() => room.auth(host.token), /host disconnected/); room.room.members[host.memberId].seenAt = Date.now(); room.room.expiresAt = 1; assert.throws(() => room.auth(host.token), /has ended/); });
test('TURN credentials are short lived, cached per member, and revoked on host exit', async () => {
  const state=fakeState(),calls=[];let reservations=0;
  const env={RETRO_TURN_KEY_ID:'test-key-id',RETRO_TURN_API_TOKEN:'server-only-secret',RETRO_ROOMS:{idFromName:value=>value,get:()=>({fetch:async()=>{reservations++;return new Response(JSON.stringify({ok:true,reservedBytes:4e9,limitBytes:800e9}),{status:200});}})}};
  const room=new RetroRoom(state,env);await Promise.resolve();
  const host=await(await room.fetch(new Request('https://retro.internal/create',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:'ABCDEF',game})}))).json();
  const original=globalThis.fetch;
  globalThis.fetch=async(url,options)=>{calls.push({url,options});if(url.endsWith('/revoke'))return new Response(null,{status:204});return new Response(JSON.stringify({iceServers:[{urls:['turn:turn.cloudflare.com:3478'],username:'short-user',credential:'short-secret'}]}),{status:201});};
  try{
    const request=()=>new Request('https://retro.internal/ice',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${host.token}`},body:'{}'});
    const first=await(await room.fetch(request())).json();assert.equal(first.relay,true);assert(first.expiresAt>Date.now());assert(first.expiresAt<=Date.now()+600000);assert.equal(JSON.stringify(first).includes(env.RETRO_TURN_API_TOKEN),false);
    await room.fetch(request());assert.equal(reservations,1);assert.equal(calls.length,1);assert.equal(JSON.parse(calls[0].options.body).ttl,600);assert.equal(calls[0].options.headers.authorization,'Bearer server-only-secret');
    await room.fetch(new Request('https://retro.internal/actions',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${host.token}`},body:JSON.stringify({type:'leave'})}));assert(calls.some(call=>call.url.endsWith('/short-user/revoke')));
  }finally{globalThis.fetch=original;}
});

test('synchronized rooms validate pinned manifests, require compatible clients, and retain private ownership',async t=>{
  const mf=new Miniflare({modules:true,script:source,compatibilityDate:'2026-08-06',bindings:{ALLOWED_ORIGINS:ORIGIN},durableObjects:{RETRO_ROOMS:{className:'RetroRoom',useSQLite:true}}});t.after(()=>mf.dispose());
  const request=(path,data,token)=>mf.dispatchFetch('http://worker/api/retro'+path,{method:data===undefined?'GET':'POST',headers:headers(token),...(data===undefined?{}:{body:JSON.stringify(data)})});
  const syncGame={...game,system:'nes'};
  const capabilities=await(await request('/capabilities')).json();assert.equal(capabilities.netplayProtocol,1);
  for(const data of [
    {mode:'other',game:syncGame},
    {mode:'sync',game:syncGame},
    ...[{protocol:2},{runtime:'latest'},{core:'snes9x'},{romHash:'a'.repeat(63)},{configurationHash:4}].map(change=>({mode:'sync',game:syncGame,sync:{...sync,...change}})),
    {mode:'sync',game,sync}
  ])assert.equal((await request('/rooms',data)).status,400);
  const host=await(await request('/rooms',{mode:'sync',game:syncGame,sync:{...sync,romHash:'A'.repeat(64),token:'not metadata',romUrl:'https://private.example/rom'},localPorts:[0]})).json();
  assert.equal(host.ok,true);assert.equal(host.room.mode,'sync');assert.equal(host.room.streaming,false);assert.deepEqual(host.room.sync,sync);assert.equal(JSON.stringify(host.room).includes('private.example'),false);assert.equal(JSON.stringify(host.room).includes('not metadata'),false);
  const path='/rooms/'+host.room.code;
  const old=await request(path+'/join',{invite:host.room.invite,name:'Old client'});assert.equal(old.status,409);assert.match((await old.json()).error,/Refresh Arcade/);
  assert.equal((await request(path+'/join',{invite:host.room.invite,netplayProtocol:2})).status,409);
  const guest=await(await request(path+'/join',{invite:host.room.invite,name:'Jess',netplayProtocol:1})).json();assert.equal(guest.ok,true);assert.deepEqual(guest.room.sync,sync);assert.equal(guest.room.invite,undefined);assert.equal(JSON.stringify(guest.room).includes(host.token),false);
  assert.equal((await request(path+'/join',{reconnectToken:guest.token})).status,409);
  const reconnect=await(await request(path+'/join',{reconnectToken:guest.token,netplayProtocol:1})).json();assert.equal(reconnect.memberId,guest.memberId);
  assert.equal((await request(path+'/actions',{type:'assign',port:0,memberId:guest.memberId},guest.token)).status,403);
  assert.equal((await request(path+'/actions',{type:'mode',mode:'stream'},host.token)).status,400);
  assert.equal((await request(path+'/actions',{type:'streaming',value:true},host.token)).status,400);
  assert.equal((await request(path+'/actions',{type:'frame',frame:1,inputs:[]},host.token)).status,400);
  const assigned=await(await request(path+'/actions',{type:'assign',port:1,memberId:guest.memberId},host.token)).json();assert.deepEqual(assigned.room.slots,[host.memberId,guest.memberId,null,null]);assert.deepEqual(assigned.room.sync,sync);
  assert.equal((await request(path+'/actions',{type:'leave'},host.token)).status,200);
  assert.equal((await request(path+'/state',undefined,guest.token)).status,410);
});

test('existing durable room records and old clients retain streaming defaults',async()=>{
  const state=fakeState(),room=new RetroRoom(state,{});await Promise.resolve();
  const host=await(await room.fetch(new Request('https://retro.internal/create',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:'ABCDEF',game})}))).json();
  assert.equal(host.room.mode,'stream');assert.equal(host.room.sync,null);assert.equal(host.room.streaming,true);
  delete room.room.mode;delete room.room.sync;
  const view=room.publicRoom(host.memberId);assert.equal(view.mode,'stream');assert.equal(view.sync,null);
  const guest=await(await room.fetch(new Request('https://retro.internal/join',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({invite:host.room.invite,name:'Jess'})}))).json();assert.equal(guest.ok,true);assert.equal(guest.room.mode,'stream');
});
