import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const gameCode=[['Paddle duel','Invaders'],['Light cycles','Meteor dodge'],['Four in a row','Peg Jump']]
  .map(([start,end])=>html.slice(html.indexOf('// '+start),html.indexOf('// '+end))).join('\n');
function cabinet(cpuLevel){
  const math=Object.create(Math);
  let seed=231;
  math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  // Exercise the inline logic without the frame loop, rendering or local scores.
  return Function('Math','cpuLevel',`
    const W=640,H=560,s={},init={},actions={},steps={},draws={},clicks={};
    const rnd=n=>Math.floor(Math.random()*n),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
    const controlHeld=()=>false,score=()=>{},end=()=>{s.over=true};
    ${html.match(/function cpuSpotsPlay\(\)[^\n]+/)[0]}
    ${gameCode}
    return {s,init,steps,actions,tronSteer,tronFree,tronIndex,connectCpu,connectCheck,connectDrop,
      reversiChoice,reversiMoves,reversiPlay,random:Math.random};
  `)(math,cpuLevel);
}
function progression(t,description,measure){
  const stats=[1,2,3,4,5].map(level=>measure(cabinet(level)));
  t.diagnostic(description+' '+stats.map(x=>x.toFixed(2)).join(', '));
  for(let i=1;i<5;i++)assert.ok(stats[i]>stats[i-1],description+' '+stats);
  return stats;
}

test('Pixel Pong returns more of the same incoming shots at each setting',t=>{
  progression(t,'Return percentage',g=>{
    let hits=0;
    for(let n=0;n<1000;n++){
      g.init.pong();
      const d=g.s.d;
      d.bx=52;d.by=45+g.random()*470;d.ey=Math.min(435,Math.max(25,d.by-52));d.serve=false;
      d.vy=(g.random()-.5)*680;d.vx=240+g.random()*240;
      for(let i=0;i<151&&d.vx>0;i++)g.steps.pong(1/60);
      if(d.vx<0)hits++;
    }
    return hits/10;
  });
});

test('Light Cycles waits for the player, then steers into longer clear paths more often',t=>{
  progression(t,'Mean squares before trapping itself',g=>{
    g.init.tron();
    g.steps.tron(1);
    assert.equal(g.s.d.timer,0);
    g.actions.tron('a');
    assert.equal(g.s.d.waiting,false);
    let squares=0;
    for(let n=0;n<500;n++){
      g.init.tron();
      const d=g.s.d;
      for(let j=0;j<d.cells.length;j++){
        g.tronSteer(d);
        if(!g.tronFree(d,d.ax+d.adx,d.ay+d.ady))break;
        d.ax+=d.adx;d.ay+=d.ady;d.cells[g.tronIndex(d.ax,d.ay)]=2;squares++;
      }
    }
    return squares/500;
  });
});

test('Four in a Row gradually notices wins and blocks without playing in full columns',t=>{
  for(const side of [1,2]){
    const rates=progression(t,side===1?'Block percentage':'Win percentage',g=>{
      let found=0;
      for(let i=0;i<1000;i++){
        g.init.connect();
        const d=g.s.d;
        for(let j=0;j<6;j++)g.connectDrop(d,0,1+j%2);
        for(let j=0;j<3;j++)g.connectDrop(d,6,side);
        g.connectCpu(d);
        assert.equal(d.grid.filter(Boolean).length,10);
        if(d.grid[20]===2)found++;
      }
      return found/10;
    });
    assert.equal(rates.at(-1),100);
    for(let i=1;i<rates.length;i++)assert.ok(rates[i]-rates[i-1]<28);
  }
});

test('Reversi improves final tile counts over seeded games with passes',t=>{
  progression(t,'Mean CPU tiles versus random legal play',g=>{
    let total=0;
    for(let n=0;n<180;n++){
      g.init.reversi();
      const d=g.s.d;
      let color=1;
      for(let i=0;i<60;i++){
        let moves=g.reversiMoves(d.grid,color);
        if(!moves.length){
          color=3-color;
          moves=g.reversiMoves(d.grid,color);
          if(!moves.length)break;
        }
        const move=color===2?g.reversiChoice(moves,d.grid):moves[Math.floor(g.random()*moves.length)];
        assert.ok(moves.includes(move));
        g.reversiPlay(d,move,color);color=3-color;
      }
      total+=d.grid.filter(c=>c===2).length;
    }
    return total/180;
  });
});
