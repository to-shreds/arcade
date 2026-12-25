// Only the display clock changes. Damage, ballistics and saves use engine ticks.
export function effectDuration(e) {
  return e.duration || ({flame:40,earth:25,beam:14,lightning:17,wave:40,drill:28,tunnel:28,miss:18}[e.kind] || 28);
}

export function playbackTiming(shot, fast=false) {
  if (!shot) return { travel:30, finish:30, travelMs:850, tailMs:0, holdMs:100 };
  // The trace normally includes 24 ticks after the last landing. A few effects
  // outlast that allowance. Never compress the landing to fit a long flight.
  const travel=Math.max(0,shot.duration-24);
  // The longest supported animation lasts 40 ticks. Bound imported traces
  // too, so an oversized legacy effect cannot delay play indefinitely.
  const finish=shot.effects.reduce((end,e)=>Math.max(end,
    e.tick+Math.min(40,Math.max(24,effectDuration(e),e.terrainDuration||0))),shot.duration);
  const step=1000/(fast?48:24);
  return {travel,finish,travelMs:Math.min(fast?2200:5300,travel*step),
    tailMs:(finish-travel)*step,holdMs:fast?175:350};
}

export function playbackClock(shot,fast=false) {
  const {travel,finish,travelMs,tailMs,holdMs}=playbackTiming(shot,fast);
  let last=null,elapsed=0;
  return now=>{
    // A slow frame, especially during a resize, must not skip the whole impact.
    if(last!==null)elapsed+=Math.max(0,Math.min(100,now-last));
    last=now;
    const tick=elapsed<travelMs ? travel*elapsed/travelMs :
      elapsed<travelMs+tailMs ? travel+(finish-travel)*(elapsed-travelMs)/tailMs : finish;
    return {tick,done:elapsed>=travelMs+tailMs+holdMs};
  };
}
