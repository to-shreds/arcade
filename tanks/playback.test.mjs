import {test} from 'node:test';
import assert from 'node:assert/strict';
import {playbackClock,playbackTiming,effectDuration} from './playback.js';
import {demonstration} from './play-guide.js';
import {WEAPONS} from './weapons.js';

test('all weapon animations finish their last effect and rest before handoff',()=>{
  for(const weapon of WEAPONS){
    const {after:{lastShot:shot}}=demonstration(weapon);
    const normal=playbackTiming(shot), fast=playbackTiming(shot,true);
    for(const e of shot.effects){
      assert.ok(normal.finish>=e.tick+Math.max(effectDuration(e),e.terrainDuration||0),weapon.id);
    }
    assert.ok(normal.travelMs>=Math.min(5300,normal.travel*1000/24)-1e-8,weapon.id);
    assert.ok(normal.tailMs>=1000 && fast.tailMs>=500,weapon.id);
    assert.equal(normal.finish,fast.finish);
    assert.ok(fast.travelMs<normal.travelMs);
    for(const speed of [false,true]){
      const next=playbackClock(shot,speed);
      let previous=0,rest,done;
      for(let ms=0;ms<=8000;ms+=10){
        const frame=next(ms);
        assert.ok(frame.tick>=previous&&frame.tick<=normal.finish,weapon.id);
        previous=frame.tick;
        if(frame.tick===normal.finish)rest??=ms;
        if(frame.done){done=ms;break;}
      }
      assert.ok(done-rest>=(speed?170:340),weapon.id);
    }
  }
});

test('a stalled frame cannot consume the impact or the entire rest',()=>{
  const next=playbackClock({duration:360,effects:[{kind:'earth',tick:336,duration:28}]});
  for(let t=0;t<=5300;t+=100)next(t);
  assert.ok(next(8000).tick<340);
  for(let t=8100;t<=9200;t+=100)next(t);
  assert.deepEqual(next(12000),{tick:364,done:false});
  assert.equal(next(12100).done,false);
  assert.equal(next(12200).done,true);
});

test('movement comes to a stop before controls return',()=>{
  const next=playbackClock(null);
  for(let ms=0;ms<850;ms+=50)assert.equal(next(ms).done,false);
  assert.deepEqual(next(850),{tick:30,done:false});
  assert.deepEqual(next(950),{tick:30,done:true});
});
