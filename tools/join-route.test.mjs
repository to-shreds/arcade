import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testWorker} from './join-fixture.mjs';
import {NearbyRoomService} from '../multiplayer/nearby-room-service.js';
import {targetFolder} from '../multiplayer/join.mjs';
import {SHARED_ACTIVITY_IDS} from '../multiplayer/models/shared-activity-validator.js';
import {readFileSync} from 'node:fs';

const rooms='/api/arcade/rooms', lookup=code=>rooms+'/'+code+'/resolve';
test('every shared activity and standard room resolves to an enabled catalog folder',()=>{
  const all=JSON.parse(readFileSync(new URL('../catalog.json',import.meta.url))).items;
  const shared=all.filter(x=>x.onlineMode==='shared');
  assert.deepEqual(shared.map(x=>x.folder).sort(),[...SHARED_ACTIVITY_IDS].sort());
  for(const item of all.filter(x=>x.onlineMode&&x.folder!=='retro')){
    const route=item.onlineMode==='shared'?{game:'shared-activity',activity:item.folder}:
      {game:item.onlineMode==='chat'?'chat':item.folder};
    assert.equal(targetFolder(route),item.folder);
    assert.equal(item.enabled,true);
  }
  assert.throws(()=>targetFolder({game:'shared-activity',activity:'../tanks'}));
  assert.throws(()=>targetFolder({game:'constructor'}));
});
test('public resolver discloses only the route and seat availability, not tokens or game state',async()=>{
  const {env,request}=testWorker();
  const create=await request(rooms,{game:'guess-who',username:'P1',maxPlayers:2});
  const {code}=create.body;
  assert.equal(create.status,200);
  const object=env.ARCADE_ROOMS.forTest.get(code);
  const before=await object.model.load();
  assert.deepEqual((await request(lookup(code))).body,{ok:true,game:'guess-who',unavailable:null});
  assert.deepEqual(await object.model.load(),before);
  assert.equal((await request(lookup(code),{})).status,405);
  assert.equal((await request(rooms+'/'+code+'/join',{username:'P2'})).status,200);
  assert.equal((await request(lookup(code))).body.unavailable,'full');
  assert.equal((await request(rooms+'/'+code+'/join',{reconnectToken:create.body.token})).status,200);
  assert.equal((await request(lookup('NO'))).status,400);
});
test('no match, chess, duplicates and invalid shared room routes',async()=>{
  const {env,request}=testWorker();
  const code='JKL345';
  assert.equal((await request(lookup(code))).status,404);
  const chess=env.CHESS_ROOMS.forTest.get(code);
  await chess.model.create(code);
  assert.deepEqual((await request(lookup(code))).body,{ok:true,game:'chess',unavailable:null});
  const other=env.ARCADE_ROOMS.forTest.get(code);
  await other.model.create({code,game:'chat',username:'B'});
  assert.equal((await request(lookup(code))).status,409);
  assert.equal((await chess.model.load()).blackHash,null);
  assert.equal((await other.model.load()).members.length,1);
});
test('Nearby lookup uses the connected host without joining or leaking state',async()=>{
  const nearby=new NearbyRoomService();
  for (const user of ['Alice','Bob'])await nearby.registerMember({memberId:'member_'+user,nickname:user});
  const state={schema:1,activity:'balloons',codec:'json',data:'{}',decodedBytes:2,sequence:1};
  const created=await nearby.handleHttp('member_Alice',{method:'POST',url:rooms,body:JSON.stringify({game:'shared-activity',state,maxPlayers:2})});
  assert.equal(created.status,200);
  const query={method:'GET',url:lookup(created.body.code)};
  assert.deepEqual(await nearby.handleHttp('member_Bob',query),{status:200,body:{ok:true,game:'shared-activity',activity:'balloons',unavailable:null}});
  assert.notEqual((await nearby.handleHttp('not_connected',query)).status,200);
  const join={method:'POST',url:rooms+'/'+created.body.code+'/join',body:'{"activity":"balloons"}'};
  assert.equal((await nearby.handleHttp('member_Bob',join)).status,200);
  assert.equal((await nearby.handleHttp('member_Bob',query)).body.unavailable,null);
});
