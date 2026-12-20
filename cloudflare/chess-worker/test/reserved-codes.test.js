import test from 'node:test';
import assert from 'node:assert/strict';
import {nextRoomCode} from '../src/retro-rooms.js';
import worker from '../src/index.js';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const bytes=code=>Uint8Array.from(code,c=>alphabet.indexOf(c));
test('reserved names are rejected without changing other valid codes',()=>{
  for(const code of ['ARCADE','REDACT','ZZZZZZ','ABC234','234567']){
    const value=nextRoomCode({getRandomValues:()=>bytes(code)});
    assert.equal(value,['ARCADE','REDACT'].includes(code)?null:code);
  }
});
test('Arcade and Chess retry before binding a reserved room name',async t=>{
  const queue=['ARCADE','ABC234','REDACT','XYZ567'];
  t.mock.method(crypto,'getRandomValues',()=>bytes(queue.shift()));
  const ids=[];
  const rooms={idFromName:name=>{ids.push(name);return name;},get:()=>({fetch:async()=>Response.json({ok:true})})};
  for(const game of ['arcade','chess']){
    const r=await worker.fetch(new Request('https://example.com/api/'+game+'/rooms',{method:'POST',headers:{Origin:'https://arcade.toshreds.com','Content-Type':'application/json'},body:'{}'}),{ALLOWED_ORIGINS:'https://arcade.toshreds.com',ARCADE_ROOMS:rooms,CHESS_ROOMS:rooms});
    assert.equal(r.status,200);
  }
  assert.deepEqual(ids,['ABC234','XYZ567']);
});
