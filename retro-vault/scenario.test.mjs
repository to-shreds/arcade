// Seeded game logic sweep. Use tools/stress-boards.mjs for browser input and rendering.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const games = [...html.split('const games=[')[1].split('].map((')[0].matchAll(/\['([^']+)',/g)].map(m => m[1]);
assert.equal(games.length, 26);
const logic = html.split('<script>')[2].split('</script>')[0]
  .replace(/^function buildExtras[^\n]*/m, '')
  .replace(/^document.addEventListener[^\n]*/m, '');
const random = Object.create(Math);
let seed;
random.random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32);

// Use the same inline game code as the cabinets. Stand in for the UI and storage.
const play = Function('Math', `
  const W=640,H=560,init={},actions={},steps={},draws={},clicks={};
  const rnd=n=>Math.floor(Math.random()*n),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  let s,current,cpuLevel,held,paused=false;
  const touchHeld=new Set(),keySet=new Set();
  function saveGame(){} function controlHeld(c){return c===held}
  function buildExtras(){} function end(){s.over=true}
  function level(n){s.level=n}
  function score(n){s.score=Math.max(0,s.score+n)}
  function command(c){if(!s.over)actions[current.id]?.(c)}
  ${html.match(/function cpuSpotsPlay\(\)[^\n]+/)[0]}
  ${logic}
  return (id,i)=>{
    current={id};cpuLevel=i%5+1;s={score:0,level:1,over:false,t:0,d:{}};
    init[id]();
    for(let k=0;k<400&&!s.over;k++){
      if(k%5===0){
        held=['up','down','left','right','a','b'][rnd(6)];
        if(k%15===0&&clicks[id])clicks[id](rnd(W),rnd(H));
        else command(held);
      }
      if(k===100)s=JSON.parse(JSON.stringify(s));
      if(!s.over)steps[id]?.(1/60);
      s.t+=1/60;
    }
    return s;
  }
`)(random);

for (const id of games) {
  test(id + ' handles 500 input sequences and state round trips', () => {
    for (let i=0; i<500; i++) {
      seed = 45210+i;
      try {
        const state = play(id,i);
        assert.ok(state.score>=0 && Number.isFinite(state.score) && state.level>0);
        JSON.stringify(state,(key,value)=>{
          if(typeof value==='number' && !Number.isFinite(value)) throw Error('Nonfinite '+key);
          return value;
        });
      } catch (cause) {
        throw new Error(id + ' seed ' + (45210+i),{cause});
      }
    }
  });
}
