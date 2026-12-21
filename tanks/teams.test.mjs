import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, chooseCpuAction, validateGame, nextSeat } from './engine.js';
import { GenericRoomModel } from '../multiplayer/models/generic-room-model.js';
import { MemoryStorage } from '../multiplayer/models/room-model.js';
import { validateTanksRoomCheckpoint } from '../multiplayer/models/tanks-authority.js';

const options = (mode,formation) => ({mode,formation,wind:false,levels:['easy','hard']});
const battle = (mode,formation) => createGame({seed:42,terrainType:'flat',rules:options(mode,formation)});
const miss = game => ({type:'fire',weaponId:game.tanks[game.turn].inventory[0],angle:game.tanks[game.turn].team?1:179,power:100});
function closeShot(game, target) {
  // A fixed point-blank shot isolates the collision, critical and hull logic.
  const tank=game.tanks[0];
  game.tanks[target].x=tank.x+70;
  if(!tank.inventory.includes('cannonball'))tank.inventory[0]='cannonball';
  return applyAction(game,{type:'fire',weaponId:'cannonball',angle:0,power:50});
}

test('Classic 1v2 rotates through both CPUs and uses individual scores',()=>{
  let game=battle('classic','1v2');
  assert.deepEqual(game.tanks.map(t=>t.cpu),[false,'easy','hard']);
  for(let shot=0;shot<30;shot++){
    assert.equal(game.turn,shot%3);
    assert.equal(nextSeat(game),shot===29?null:(shot+1)%3);
    assert(!game.finished);
    if(shot===29)game.tanks.forEach((t,i)=>{t.score=[5000,4000,3500][i];});
    game=validateGame(applyAction(game,miss(game)));
  }
  assert.equal(game.finished,true);
  assert.equal(game.winner,0);
  assert.deepEqual(game.tanks.map(t=>t.shots),[10,10,10]);
});

test('Deathmatch applies friendly fire, skips eliminated tanks and preserves the other side',()=>{
  const game=battle('deathmatch','2v2');
  game.tanks[1].hp=1;
  const after=validateGame(closeShot(game,1));
  assert.equal(after.tanks[1].hp,0);
  assert.equal(after.turn,2);
  assert.equal(after.finished,false);
  assert.equal(after.tanks[0].score,0);
  assert.ok(after.lastShot.effects.some(e=>e.critical));
  assert.throws(()=>applyAction(after,miss(after),1));
});

test('Deathmatch ends immediately after the last opponent is knocked out',()=>{
  const game=battle('deathmatch','1v1');
  game.tanks[1].hp=1;
  const after=validateGame(closeShot(game,1));
  assert.equal(after.winner,0);
  assert.equal(after.finished,true);
  assert.throws(()=>applyAction(after,miss(after)));
});

test('HP battles replenish empty ammunition without ending the match',()=>{
  let game=battle('deathmatch','1v1');
  for(let shot=0;shot<20;shot++)game=validateGame(applyAction(game,miss(game)));
  assert.deepEqual(game.tanks.map(t=>t.inventory.length),[10,10]);
  assert(!game.finished);
});

test('Survival resets ammunition and terrain, heals allies, and sends a stronger wave',()=>{
  const game=battle('survival','1v1');
  assert.equal(game.tanks[1].hp,180);
  game.tanks[0].hp=319;
  game.tanks[1].hp=1;
  assert.throws(()=>applyAction(game,{type:'nextWave'}));
  const after=validateGame(closeShot(game,1));
  assert(after.waveCleared);
  assert(!after.finished);
  assert.throws(()=>applyAction(after,miss(after)));
  const wave=validateGame(applyAction(after,{type:'nextWave'}));
  assert.equal(wave.rules.wave,2);
  assert.equal(wave.turn,0);
  assert.equal(wave.tanks[0].hp,419);
  assert.equal(wave.tanks[1].hp,220);
  assert.equal(wave.tanks[0].score,after.tanks[0].score);
  assert.equal(wave.tanks[0].inventory.length,10);
  assert.notEqual(wave.seed,game.seed);
});

test('Custom settings reject illegal teams, health, skill and wind',()=>{
  const game=battle('deathmatch','2v1');
  for(const mutate of [
    g=>g.rules.formation='2v8',g=>g.tanks[1].team=1,g=>g.tanks[2].hp=501,
    g=>g.tanks[0].cpu='easy',g=>g.rules.levels[1]='fake',g=>g.wind=0
  ]){
    const copy=structuredClone(game);
    mutate(copy);
    assert.throws(()=>validateGame(copy));
  }
});

test('Two-device co-op reserves human seats and computes both CPU turns on the authority',async()=>{
  const model=new GenericRoomModel(new MemoryStorage());
  const host=await model.create({code:'ABC234',game:'tanks',username:'Alice'});
  const guest=await model.join({username:'Bob'});
  const act=async(who,type,fields={})=>model.act(who.token,{expectedVersion:(await model.load()).version,type,...fields});
  const rules={...options('deathmatch','2v2'),wind:true};
  await assert.rejects(act(guest,'configure',{rules}));
  await assert.rejects(act(host,'configure',{rules:options('deathmatch','1v2')}));
  await act(host,'configure',{rules});
  await act(host,'start');
  await assert.rejects(act(host,'cpu'));
  let room=await model.load();
  while(room.state.game.turn<2){
    const game=room.state.game;
    await act(game.turn?guest:host,'fire',miss(game));
    room=await model.load();
    validateTanksRoomCheckpoint(room);
  }
  for(const actor of [2,3]){
    const game=room.state.game;
    assert.equal(game.turn,actor);
    await assert.rejects(act(host,'fire',miss(game)));
    await assert.rejects(act(guest,'cpu',{angle:12}));
    const expected=applyAction(game,chooseCpuAction(game,game.tanks[actor].cpu,{authority:true}));
    await act(actor===2?host:guest,'cpu');
    room=await model.load();
    assert.deepEqual(room.state.game,expected);
    validateTanksRoomCheckpoint(room);
  }
  assert.equal(room.state.game.turn,0);
  assert.equal(room.turn.seat,0);
});

test('a retired hazard cannot change HP, movement, score or whose turn it is',()=>{
  for(const mode of ['classic','deathmatch','survival']){
    const game=battle(mode,'1v1');
    const mine={id:'1:0',owner:1,weaponId:'popcorn-mines',x:game.tanks[0].x+30,y:397,
      damage:9,radius:12,depth:0,craterScale:1,falloff:1,fuse:2,color:'#a21caf'};
    const old={...game,mines:[mine]};
    assert.deepEqual(validateGame(old),game);
    for(const action of [{type:'move',distance:30},miss(game)]){
      const after=applyAction(old,action);
      assert.deepEqual(after,applyAction(game,action));
      assert.deepEqual(after.mines,[]);
      if(action.type==='move'){
        assert.equal(after.turn,game.turn);
        assert.equal(after.tanks[0].hp,game.tanks[0].hp);
        assert.equal(after.tanks[0].x,mine.x);
        assert.deepEqual(after.lastMove.scoreGain,[0,0]);
      }
    }
  }
});
