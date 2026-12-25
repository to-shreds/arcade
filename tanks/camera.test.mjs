import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,WIDTH} from './engine.js';
import {WEAPONS} from './weapons.js';
import {groundFrame,flightTrack,playbackFrame} from './camera.js';

test('full-width aiming frame keeps slopes, barrel and labels clear of the controls',()=>{
  for(const [w,h] of [[568,230],[833,295],[1536,572],[915,240],[740,165]]){
    for(const terrain of [[400,400],[300,490],[190,540]]){
      const v=groundFrame({terrain},w,h),scale=w/v.width;
      assert.ok(v.left<=1e-6&&v.left+v.width>=WIDTH-1e-6);
      assert.ok((terrain[0]-v.top)>=74);
      assert.ok((terrain[1]-v.top)*scale+23<=h);
      if(h/w>.34&&terrain[0]!==190)assert.ok(Math.abs(v.width-WIDTH)<.01);
    }
  }
});

test('ordinary flights and large blasts stay still while high volleys pan as one',()=>{
  const v={width:WIDTH,top:130,left:0};
  const shot={duration:100,paths:[{points:[[50,400,0],[500,250,40],[950,400,80]]}],effects:[]};
  const frame=t=>playbackFrame(v,v,track,t,100);
  let track=flightTrack(shot);
  for(let i=0;i<=100;i++)assert.deepEqual(frame(i),v);
  shot.paths.push({points:[[50,400,0],[500,-500,40],[950,400,80]]});
  shot.effects.push({kind:'explosion',x:950,y:400,tick:80,radius:60});
  track=flightTrack(shot);
  assert.deepEqual(frame(0),v);
  assert.ok(frame(40).top<=-530);
  assert.deepEqual(frame(80),v);
  for(let t=80;t<=100;t++)assert.deepEqual(frame(t),v);
  assert.deepEqual(frame(100),v);
});

test('every weapon tracks from the resolved trace without changing the game',()=>{
  const game=createGame({terrainType:'hilly',seed:7});
  for(const weapon of WEAPONS){
    const b=structuredClone(game);
    b.tanks[0].inventory=[weapon.id,...b.tanks[0].inventory.filter(id=>id!==weapon.id)].slice(0,10);
    const a=applyAction(b,{type:'fire',weaponId:weapon.id,angle:85,power:99});
    const saved=JSON.stringify(a),shot=a.lastShot,track=flightTrack(shot);
    const start=groundFrame(b,844,300),end=groundFrame(a,844,300);
    for(let t=0;t<=shot.duration;t++){
      const v=playbackFrame(start,end,track,t,shot.duration);
      assert.ok(Number.isFinite(v.top)&&v.width>900&&Number.isFinite(v.left),weapon.id);
      if(track.ceiling[t]<start.top)assert.ok(v.top<track.ceiling[t],weapon.id);
    }
    assert.deepEqual(playbackFrame(start,end,track,shot.duration,shot.duration),end,weapon.id);
    assert.equal(JSON.stringify(a),saved);
  }
});

test('all 132 arsenal demonstrations hit the dummy on their own field',async()=>{
  const { demonstration }=await import('./play-guide.js');
  const { flightStyle }=await import('./spectacle.js');
  const styles=new Set();
  for (const weapon of WEAPONS){
    assert.ok(flightStyle(weapon.id),weapon.id);
    styles.add(flightStyle(weapon.id));
    const { after }=demonstration(weapon);
    assert.ok(after.lastShot.scoreGain[0]>0,weapon.id);
    assert.deepEqual(after.mines,[]);
  }
  assert.ok(styles.size>=15);
});
