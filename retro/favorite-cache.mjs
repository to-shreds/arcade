export class FavoriteDownloadQueue{
 constructor(task){this.task=task;this.jobs=new Map();this.tail=Promise.resolve();}
 has(id){return [...this.jobs.values()].some(job=>job.game.id===id);}
 enqueue(game,core){
  const key=game.id+'|'+core;
  if(this.jobs.has(key))return this.jobs.get(key).promise;
  const controller=new AbortController(),job={game,core,controller};
  const promise=this.tail.catch(()=>{}).then(async()=>{if(controller.signal.aborted)throw new DOMException('Cancelled','AbortError');return this.task(game,core,controller.signal);}).finally(()=>{if(this.jobs.get(key)===job)this.jobs.delete(key);});
  job.promise=promise;this.jobs.set(key,job);this.tail=promise.catch(()=>{});return promise;
 }
 abort(){for(const job of this.jobs.values())job.controller.abort();}
}
