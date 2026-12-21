import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcadeRoom, ChessRoom} from '../src/index.js';
import {RetroRoom} from '../src/retro-rooms.js';

const grace=1800000, day=86400000;
function setup(t,Type=ArcadeRoom){
  let now=1900000000000, due=null;
  t.mock.method(Date,'now',()=>now);
  const data=new Map(), sockets=[];
  const state={getWebSockets:()=>sockets,blockConcurrencyWhile:fn=>fn(),storage:{
    get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),
    delete:async k=>[k].flat().forEach(key=>data.delete(key)),
    setAlarm:async time=>{due=time;},deleteAlarm:async()=>{due=null;}
  }};
  const obj=new Type(state,{});
  const call=(path,body,token)=>obj.fetch(new Request('https://room.internal/'+path,{
    method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers:token?{Authorization:'Bearer '+token}:{}
  }));
  const create=async()=>{
    const r=await call('create',{code:'ABC234',game:'dots',username:'Blue',maxPlayers:2,state:{lines:[]}});
    assert.equal(r.status,200);
    return r.json();
  };
  return {call,create,data,obj,state,sockets,advance:ms=>{now+=ms;},left:()=>due===null?null:due-now};
}

for(const Type of [ArcadeRoom,ChessRoom]){
  test(Type.name+' stops the timer for a player but not a group connection',async t=>{
    const f=setup(t,Type);
    const host=await f.create();
    assert.equal(f.left(),grace);
    f.advance(grace-1);
    const group={readyState:1,deserializeAttachment:()=>({group:{id:'a'}}),send(){},close(){}};
    const socket={...group,deserializeAttachment:()=>Type===ChessRoom?{side:'w'}:{playerId:host.playerId}};
    f.sockets.push(group,socket);
    await f.obj.broadcast();
    assert.equal(f.left(),null);
    f.advance(day);
    await f.obj.alarm();
    assert.ok(f.data.get('room'));
    socket.readyState=3;
    await f.obj.webSocketClose(socket);
    assert.equal(f.left(),grace);
    f.advance(grace-1);
    assert.equal((await (await f.call('resolve')).json()).route.unavailable,null);
    f.advance(1);
    // A delayed alarm must not grant a late reconnect.
    assert.equal((await f.call('join',{token:host.token,reconnectToken:host.token})).status,410);
    assert.equal((await (await f.call('resolve')).json()).route.unavailable,'closed');
    assert.equal(f.left(),day);
    assert.equal((await f.call('create',{code:'ABC234'})).status,409);
    f.advance(day-1);
    await new Type(f.state,{}).alarm();
    assert.equal(f.left(),1);
    f.advance(1);
    await f.obj.alarm();
    assert.equal(f.data.size,0);
    assert.equal((await (await f.call('resolve')).json()).route,null);
    await f.create();
  });
  test(Type.name+' explicit closure and repeat alarms do not extend retention',async t=>{
    const f=setup(t,Type);
    const host=await f.create();
    const response=await f.call('action',{type:'leave',expectedVersion:host.room.version},host.token);
    assert.equal(response.status,200);
    assert.equal(f.left(),day);
    f.advance(8000);
    await f.obj.alarm();
    assert.equal(f.left(),day-8000);
    f.advance(day);
    await f.obj.alarm();
    assert.equal(f.data.size,0);
  });
}
test('an existing game gets one grace period, even across object restarts',async t=>{
  const f=setup(t);
  await f.create();f.data.delete('gameExpiry');
  f.advance(day);
  await f.call('resolve');
  assert.equal(f.left(),grace);
  f.advance(grace);
  await new ArcadeRoom(f.state,{}).alarm();
  assert.equal(f.left(),day);
  f.advance(day);await f.obj.alarm();
  assert.equal(f.data.size,0);
});
test('chat retains its history and notification alarm',async t=>{
  const f=setup(t);
  f.data.set('room',{game:'chat',code:'ABC234',status:'finished',members:[]});
  let fired=0;f.obj.push.alarm=async()=>{fired++};
  await f.call('resolve');f.advance(10*day);await f.obj.alarm();
  assert.equal(fired,1);assert.equal(f.data.size,1);assert.ok(f.data.has('room'));
});
test('Retro removes only its closed room, never relay budget records',async t=>{
  const f=setup(t,RetroRoom);await Promise.resolve();
  f.data.set('budget',{used:123});
  f.obj.room={closed:true,version:1,members:{}};
  await f.obj.save(false);assert.equal(f.left(),day);
  f.advance(5000);await f.obj.save(false);assert.equal(f.left(),day-5000);
  f.advance(day);await f.obj.alarm();
  assert.equal(f.obj.room,null);assert.deepEqual([...f.data.keys()],['budget']);
});
