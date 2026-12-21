// Display coordinates only. The trace is already resolved by the game engine.
import { WIDTH, HEIGHT } from './engine.js';
import { weaponById } from './weapons.js';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const smooth=t=>t*t*(3-2*t);

export function groundFrame(game,width,clearHeight){
  const ground=game?.terrain||[300,480];
  const high=Math.min(...ground), low=Math.max(...ground);
  // Make room for the active arrow and the labels even on a deeply cut map.
  const label=24;
  const scale=Math.min(width/WIDTH,Math.max(1,clearHeight-label)/(low-high+80));
  const span=width/scale, visible=clearHeight/scale;
  const top=clamp(420-visible*.72,low+label/scale-visible,high-75);
  return {left:(WIDTH-span)/2,top,width:span};
}

// Interpolate the upper envelope once per replay. A split or burst follows a
// single path through the sky, even if some shots land before the others.
export function flightTrack(shot){
  const ceiling=new Float32Array(shot.duration+1).fill(HEIGHT);
  for(const {points} of shot.paths){
    for(let i=1;i<points.length;i++){
      const [x0,y0,start]=points[i-1], [x1,y1,end]=points[i];
      for(let t=Math.max(0,Math.ceil(start));t<=Math.min(end,shot.duration);t++){
        const f=(t-start)/Math.max(1,end-start);
        const x=x0+(x1-x0)*f;
        if(x>=0&&x<=WIDTH)ceiling[t]=Math.min(ceiling[t],y0+(y1-y0)*f);
      }
    }
  }
  // Expanded splash is for scoring. Reserve a camera push for a heavy shell.
  const blast=shot.effects.filter(e=>e.kind==='explosion'&&
    ((weaponById(e.weaponId)?.radius??e.radius)>=45||e.critical))
    .sort((a,b)=>b.radius-a.radius)[0];
  return {ceiling,blast};
}

export function playbackFrame(base,end,track,tick,duration){
  if(tick<=0)return base;
  if(tick>=duration)return end;
  // Reframe changed terrain only as it settles. Retracting the controls never
  // changes the zoom or moves the horizon.
  const settle=smooth(clamp(1-(duration-tick)/Math.min(18,duration),0,1));
  let top=base.top+(end.top-base.top)*settle;
  let left=base.left+(end.left-base.left)*settle;
  let width=base.width+(end.width-base.width)*settle;
  if(!track)return {left,top,width};
  const {ceiling,blast}=track;
  // A short look-ahead and release soften the transition at the top edge.
  // Normal arcs never enter this band, so the field stays still.
  const margin=width*.045;
  let lift=0;
  for(let i=Math.max(0,Math.floor(tick)-10);i<=Math.min(duration,Math.ceil(tick)+10);i++){
    const delta=top+margin-ceiling[i];
    if(delta>0)lift=Math.max(lift,delta*smooth(Math.max(0,1-Math.abs(tick-i)/10)));
  }
  lift*=smooth(Math.min(1,tick/5));
  top-=lift;
  if(blast&&lift===0&&tick>blast.tick&&tick<blast.tick+20){
    const phase=clamp((tick-blast.tick)/Math.min(duration-blast.tick,20),0,1);
    const focus=.045*Math.sin(phase*Math.PI)**2;
    // Limit lateral motion to keep a tank at either world edge in frame.
    left+=clamp(blast.x-left,width*.45,width*.55)*focus;
    top+=(blast.y-top)*focus;
    width*=1-focus;
  }
  return {left,top,width};
}
