import { createRuntime } from './runtime.mjs';

export const timelineLimit=600;
export const previewLimits=Object.freeze({duration:30000,turns:2000});
const compact=s=>String(s??'').slice(0,240);

// Observational only: the scheduler and project definition are untouched by this log.
// Each execution turn gets a global number, including ties at the same virtual instant.
export class TimelineLog {
  constructor(limit=timelineLimit){this.limit=limit;this.clear();}
  clear(){this.entries=[];this.count=0;this.revision=0;this.lastByTask=new Map();}
  record(event){
    const {kind,time,workflowId,blockId,taskId}=event;
    if(!workflowId)return;
    const last=this.lastByTask.get(taskId);
    const primary=['start','instruction','iteration','loopEnd','error','finish'].includes(kind);
    // Attach effects to the instruction that produced them. Delayed effects (such as
    // answering a question) get their own event, rather than pretending to run earlier.
    if(!primary&&last&&last.time===time&&last.blockId===blockId&&last.workflowId===workflowId){
      if(kind==='display'&&last.effects.at(-1)?.includes(' text = '))last.effects.pop();
      if(last.effects.length<8)last.effects.push(compact(event.message));
      if(kind==='wait')last.wait=Math.max(0,Math.round(event.seconds*1000),event.seconds>0?1:0);
      if(kind==='call')last.call=event.target;
      if(kind==='broadcast')last.broadcast=compact(event.name);
      this.revision++;return;
    }
    if(kind==='property'&&!primary)return;
    const entry={order:++this.count,time,workflowId,blockId:kind==='finish'?null:blockId,taskId,kind,label:compact(event.message),effects:[],origin:event.origin??null,trigger:event.trigger??null};
    if(kind==='wait')entry.wait=Math.max(0,Math.round(event.seconds*1000),event.seconds>0?1:0);
    if(kind==='call')entry.call=event.target;
    this.entries.push(entry);
    if(taskId)this.lastByTask.set(taskId,entry);
    if(kind==='finish')this.lastByTask.delete(taskId);
    if(this.entries.length>this.limit){const removed=this.entries.shift();if(this.lastByTask.get(removed.taskId)===removed)this.lastByTask.delete(removed.taskId);}
    this.revision++;
  }
  snapshot(runtime,clock=runtime.clock.now){
    return {entries:this.entries,omitted:this.count-this.entries.length,clock,status:runtime.status,pendingInput:runtime.prompts.length,revision:this.revision};
  }
}

// Run an isolated, bounded simulation. No observer performs audio, persistence or UI actions.
// External input is not guessed; other ready workflows continue independently.
export function previewTimeline(project,{now=Date.now(),duration=previewLimits.duration,turns=previewLimits.turns}={}){
  const log=new TimelineLog();
  const r=createRuntime(project,{wallNow:()=>now+r.clock.now,timeline:e=>log.record(e)});
  r.run();
  let count=0;
  const end=Math.min(previewLimits.duration,Math.max(0,duration));
  const budget=Math.min(previewLimits.turns,Math.max(1,turns));
  while(r.armed&&count<budget){if(!r.tick(end))break;count++;}
  const horizon=r.armed&&count<budget&&Number.isFinite(r.scheduler.nextTime())&&r.scheduler.nextTime()>end;
  const result=log.snapshot(r,horizon?end:r.clock.now);
  return {...result,limited:count>=budget||horizon,reason:r.error?.message||null,waitingEvents:project.workflows.some(w=>!['start','manual'].includes(w.trigger.type)&&r.enabled.get(w.id)),preview:true};
}
