import { ensure, limits } from './values.mjs';
export class VirtualClock {
  constructor(){this.now=0;}
  reset(){this.now=0;}
  advanceTo(time){ensure(Number.isFinite(time)&&time>=this.now,'Time must move forward.');this.now=time;}
}
export class Scheduler {
  constructor(clock){this.clock=clock;this.clear();}
  clear(){this.events=[];this.ready=[];this.serial=0;}
  later(time,kind,data,key=null){
    ensure(this.events.length<limits.queue,'Too many events are waiting. Check workflows that send events to one another.');
    const event={time,kind,data,key,order:++this.serial};
    let i=this.events.length;
    while(i>0&&this.events[i-1].time>time)i--;
    this.events.splice(i,0,event);
  }
  cancel(key){this.events=this.events.filter(e=>e.key!==key);}
  nextTime(){return this.events[0]?.time??Infinity;}
  due(){return this.events.length&&this.nextTime()<=this.clock.now?this.events.shift():null;}
}
export class Trace {
  constructor(observer){this.observe=observer;this.clear();}
  clear(){this.entries=[];}
  add(entry){if(this.entries.length>=limits.trace)this.entries.shift();this.entries.push(entry);this.observe?.(entry);}
}
