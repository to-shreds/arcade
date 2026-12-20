import {test} from 'node:test';
import assert from 'node:assert/strict';
import {relayParty} from '../src/party.js';
import {ArcadeRoom,ChessRoom} from '../src/index.js';
import {MemoryStorage} from '../../../multiplayer/models/room-model.js';
function socket(group) {
  return {readyState:1, group, frames:[], send(value){this.frames.push(JSON.parse(value));},
    serializeAttachment(value){this.group=value.group;},deserializeAttachment(){return {group:this.group};}};
}
test('A group channel can offer an invitation but cannot make a move or mirror hidden touches',async()=>{
  const sender=socket({id:'1',name:'Host',activity:'guess-who',opened:1});
  const guest=socket({id:'2',name:'Guest',activity:'guess-who',opened:1});
  const seat=socket(null);
  const state={getWebSockets:()=>[sender,guest,seat]};
  const relay=(value,now=1000)=>relayParty(state,sender,sender.deserializeAttachment(),JSON.stringify(value),now);
  relay({type:'tap',x:42,y:67});
  relay({type:'invite',code:'AAAAA',folder:'test'});
  relay({type:'invite',code:'FFMM44',folder:'../../outside'});
  relay({type:'leave'});
  assert.deepEqual(guest.frames,[]);
  relay({type:'invite',code:'FFMM44',folder:'dots',from:'Imposter',token:'private',hidden:'data'});
  relay({type:'invite',code:'FFMM44',folder:'dots'});
  assert.deepEqual(guest.frames,[{type:'invite',code:'FFMM44',folder:'dots',from:'Host'}]);
  sender.group.activity='dots';
  relay({type:'tap',x:42,y:67,payload:'private'},1400);
  relay({type:'tap',x:42,y:68},1401);
  relay({type:'tap',x:42,y:10001},1600);
  assert.deepEqual(guest.frames[1],{type:'tap',x:42,y:67,id:'1'});
  assert.equal(guest.frames.length,2);
  assert.deepEqual(seat.frames,[]);
});
for (const Type of [ArcadeRoom,ChessRoom])test(Type.name+' party requires membership and receives no private snapshots',async()=>{
  const peer=socket({id:'1',name:'Host',activity:'dots',opened:Date.now()});
  const room=new Type({storage:new MemoryStorage(),getWebSockets:()=>[peer]},{});
  const code='FFMM44';
  await room.model.create(Type===ChessRoom?code:{code,game:'dots',username:'Host',maxPlayers:2});
  const response=await room.fetch(new Request('https://room.internal/party?token=invalid'));
  assert.equal(response.status,401);
  await room.broadcast();
  assert.deepEqual(peer.frames,[]);
  const version=(await room.model.load()).version;
  await room.webSocketMessage(peer,JSON.stringify({type:'leave',expectedVersion:version}));
  assert.equal((await room.model.load()).version,version);
});
