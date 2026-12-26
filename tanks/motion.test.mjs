import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,validateGame} from './engine.js';
import {WEAPONS,damageCard} from './weapons.js';
import {demonstration} from './play-guide.js';
import {terrainAtTick} from './terrain-rules.js';
import {tankImpactAtTick} from './graphics.js';
function verify(before,after){
 validateGame(JSON.parse(JSON.stringify(after)));
 const effects=after.lastShot.effects;
 assert.deepEqual(terrainAtTick(before.terrain,effects,400),after.terrain);
 for(const [i,t] of after.tanks.entries()){
  const pose=tankImpactAtTick(before.tanks[i].x,i,effects,400);
  assert.equal(pose.x,t.x,after.lastShot.weaponId);
  assert.equal(pose.hop,0);
 }
}
test('every preview lands where the simulation finishes and the arsenal moves targets',()=>{
 let moved=0,drop=0,splash=0;
 const styles=new Set();
 for(const w of WEAPONS){
  const {before,after}=demonstration(w);
  verify(before,after);
  const dx=Math.abs(after.tanks[1].x-before.tanks[1].x),dy=after.tanks[1].y-before.tanks[1].y;
  if(dx>=30)moved++;
  if(dy>=20)drop++;
  if(!w.direct)splash++;
  assert.ok(damageCard(w).total>0,w.id);
  styles.add(w.motion);
 }
 console.log({moved,drop,splash,styles:styles.size});
 assert.ok(splash>=WEAPONS.length*.75 && moved>=WEAPONS.length*.60);
});
test('varied shots from either side preserve replay and spacing with mixed clients',()=>{
 for(const w of WEAPONS)for(let i=0;i<100;i++){
  const s=createGame({seed:701+i,terrainType:['flat','hilly','random'][i%3],starter:i%2});
  s.crossing=i%4<2;
  const inv=s.tanks[s.turn].inventory;
  if(!inv.includes(w.id))inv[0]=w.id;
  const a=i*37%91;
  const n=applyAction(s,{type:'fire',weaponId:w.id,angle:i%2?180-a:a,power:1+i*77%100});
  verify(s,n);
  assert.equal(n.crossing,s.crossing);
  if(!s.crossing)assert.ok(n.tanks[0].x<n.tanks[1].x,JSON.stringify([w.id,i,s.tanks.map(t=>t.x),n.tanks.map(t=>t.x),n.crossing]));
 }
});
