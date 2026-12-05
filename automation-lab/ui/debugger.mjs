import { display } from '../core/values.mjs';
import { walk } from '../core/model.mjs';
import { blocks } from '../core/registry.mjs';
import { button, el } from './dom.mjs';

function humanTime(ms) { return (ms / 1000).toFixed(ms%1000===0?0:2)+' s'; }
const narrative = new Set(['break','continue','return','restart','stop','enable','forever']);
function visibleEntry(entry,next) {
  if(entry.kind==='instruction')return narrative.has(entry.type);
  return !(entry.kind==='property' && next?.kind==='display' && next.blockId===entry.blockId && next.target===entry.target);
}
export function createDebugger(container, jump, clear) {
  const clearButton=button('Clear history',clear);
  const place=el('p',{class:'studio-location','data-debug-location':true});
  const current=button('Show current block',()=>{if(lastLocation)jump(lastLocation);});
  const activity=el('ul',{class:'studio-task-list'});
  const variables=el('dl',{class:'studio-live-variables'});
  const heading=el('div',{class:'studio-panel-heading'},el('h2',{},'Debugger'),current);
  const history=el('ol',{class:'studio-history','data-debug-history':true,'aria-label':'Execution history, most recent first'});
  const empty=el('p',{class:'studio-muted'},'Run or step through a workflow to see its history.');
  container.replaceChildren(heading,place,activity,el('h3',{},'Live variables'),variables,
    el('div',{class:'studio-panel-heading'},el('h3',{},'Execution history'),clearButton),empty,history);
  let project=null,byBlock=new Map(),varNodes=new Map(),rows=new Map(),lastLocation=null,lastActivity='';
  function update(api){
    const {runtime:r}=api;
    if(project!==api.project){
      project=api.project;byBlock=new Map();varNodes=new Map();variables.replaceChildren();
      for(const w of project.workflows)walk(w.blocks,b=>{byBlock.set(b.id,b);});
      for(const v of project.variables){
        const amount=el('dd',{'data-debug-variable':v.id});
        varNodes.set(v.id,amount);
        variables.append(el('div',{},el('dt',{},v.name,el('small',{},v.type)),amount));
      }
      if(!varNodes.size)variables.append(el('div',{class:'studio-muted'},'This project has no variables.'));
    }
    const trace=r?.trace.entries??[];
    const changed=new Set(trace.slice(-8).filter(e=>e.kind==='variable'&&e.changed).map(e=>e.target));
    for(const v of project.variables){
      const node=varNodes.get(v.id),value=display(r?.state.variables[v.id]??v.initial);
      const rendered=v.type==='list'?'['+value+']':value;
      if(node.textContent!==rendered)node.textContent=rendered;
      node.parentNode.classList.toggle('is-changed',changed.has(v.id));
    }
    lastLocation=r?.error?.blockId?r.error:r?.location;
    current.disabled=!lastLocation?.blockId;
    const w=project.workflows.find(w=>w.id===lastLocation?.workflowId);
    const b=byBlock.get(lastLocation?.blockId);
    const status=r?.error?.message??(w&&b?w.name+' · '+blocks[b.type].label:'No instruction selected.');
    if(place.textContent!==status)place.textContent=status;
    const active=[];
    for(const task of r?.active.values()??[]){
      const call=task.stack.findLast(f=>f.kind==='call');
      const parts=[call?.workflow.name??project.workflows.find(w=>w.id===task.root)?.name??'Workflow'];
      for(const f of task.stack)if(f.kind==='loop'&&f.iteration)parts.push('iteration '+f.iteration+(f.total===undefined?'':' of '+f.total));
      if(task.waiting)parts.push(r.prompts.some(p=>p.task===task)?'waiting for an answer':'waiting');
      active.push(parts.join(' · '));
    }
    const summary=JSON.stringify(active);
    if(summary!==lastActivity){lastActivity=summary;activity.replaceChildren(...active.map(line=>el('li',{},line)));}
    activity.hidden=!active.length;
    const entries=trace.filter((e,i)=>visibleEntry(e,trace[i+1]));
    const selected=new Set(entries);
    for(const [entry,row] of rows)if(!selected.has(entry)){row.remove();rows.delete(entry);}
    for(const entry of entries){
      if(rows.has(entry))continue;
      const label=project.workflows.find(w=>w.id===entry.workflowId)?.name??'Playground';
      const title=el('span',{class:'studio-entry-context'},humanTime(entry.time)+' · '+label);
      const message=el('span',{class:'studio-entry-message'},entry.message);
      const hit=entry.blockId?button('',()=>jump(entry),{title:'Show this instruction'}):el('div');
      hit.append(title,message);
      const row=el('li',{'data-trace-kind':entry.kind},hit);
      history.prepend(row);rows.set(entry,row);
    }
    clearButton.disabled=!trace.length;empty.hidden=entries.length>0;
  }
  return {update};
}
