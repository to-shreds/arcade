import { button, el } from './dom.mjs';
import { previewTimeline } from '../core/timeline.mjs';
import { describeBlock, findBlock } from './editor-tree.mjs';

const stamp=ms=>Number((ms/1000).toFixed(3))+'s';
const palette=['#91dfcc','#9ab7eb','#f0c178','#d3b5ee','#efaaa0','#b2d18f'];
const svgNS='http://www.w3.org/2000/svg';
const svg=(tag,attrs)=>{const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};

export function createTimeline(container,jump,api){
  let mode='live',zoom=1,preview=null,previewProject=null,selection=null,follow=true,lastKey='',sourceRef=null,lastPaint=0;
  const liveBtn=button('Live',()=>{mode='live';selection=null;follow=true;render(true);},{'aria-pressed':'true'});
  const previewBtn=button('Preview',()=>{mode='preview';previewProject=api().project;preview=previewTimeline(previewProject);selection=null;follow=false;render(true);},{'aria-pressed':'false'});
  const minus=button('−',()=>{zoom=Math.max(1,zoom/2);render(true);},{'aria-label':'Zoom out'});
  const plus=button('+',()=>{zoom=Math.min(8,zoom*2);render(true);},{'aria-label':'Zoom in'});
  const fit=button('Fit',()=>{zoom=1;render(true);},{'aria-label':'Fit timeline'});
  const followBtn=button('Follow',()=>{follow=true;selection=null;render(true);},{'aria-label':'Follow live'});
  const toolbar=el('div',{class:'timeline-tools'},liveBtn,previewBtn,el('span',{class:'timeline-spacer'}),minus,fit,plus,followBtn);
  const note=el('p',{class:'timeline-note',role:'status'});
  const viewport=el('div',{class:'timeline-scroll',tabIndex:0,'aria-label':'Execution tracks. Scroll horizontally to see more time.'});
  const canvas=el('div',{class:'timeline-canvas'});viewport.append(canvas);
  const position=el('output',{class:'timeline-position','aria-label':'Selected time'});
  const range=el('input',{type:'range',min:0,max:1,value:0,step:1,'aria-label':'Timeline playhead'});
  const rangeRow=el('div',{class:'timeline-range'},range,position);
  const detailsHeading=el('h3',{class:'timeline-order-title'},'Execution order');
  const detail=el('ol',{class:'timeline-order','aria-label':'Execution order','data-timeline-order':true});
  const clearSelection=button('Show recent',()=>{selection=null;follow=mode==='live';render(true);},{class:'timeline-clear'});
  container.replaceChildren(toolbar,note,viewport,rangeRow,el('div',{class:'timeline-order-head'},detailsHeading,clearSelection),detail);
  range.addEventListener('input',()=>{follow=false;selection={time:Number(range.value)};render(true);});
  function getData(){
    const state=api();
    if(mode==='preview'&&previewProject!==state.project){preview=null;mode='live';selection=null;follow=true;}
    return mode==='preview'?preview:state.timeline.snapshot(state.runtime,state.timelineClock);
  }
  function render(force=false){
    const state=api(),data=getData();if(!data)return;
    const project=state.project, entries=data.entries, width=viewport.clientWidth;
    if(!width)return;
    const key=[mode,zoom,data.revision,data.clock,data.status,data.pendingInput,selection?.time??'',selection?.workflowId??'',selection?.orders?.join(',')??'',width].join('/');
    if(!force&&key===lastKey&&sourceRef===state.timeline)return;
    if(!force&&mode==='live'&&data.status==='running'&&performance.now()-lastPaint<100)return;
    lastKey=key;sourceRef=state.timeline;lastPaint=performance.now();
    liveBtn.setAttribute('aria-pressed',String(mode==='live'));previewBtn.setAttribute('aria-pressed',String(mode==='preview'));
    followBtn.hidden=mode!=='live'||!['running','paused'].includes(data.status);minus.disabled=zoom<=1;plus.disabled=zoom>=8;
    const warning=mode==='preview'?'Simulation of Start, timers and internal events. No taps or answers; time-based values and random choices may differ.': 'Real execution. Numbers show the order even when blocks run at the same instant.';
    const notices=[warning];
    if(data.limited)notices.push('Preview limit reached (30 seconds or 2,000 turns).');
    if(data.pendingInput)notices.push('Waiting for '+data.pendingInput+' answer'+(data.pendingInput===1?'':'s')+'.');
    if(data.waitingEvents)notices.push('Some workflows listen for events.');
    if(data.omitted)notices.push(data.omitted+' older entries omitted.');
    if(data.reason)notices.push(data.reason);
    if(!entries.length)notices.push('Press Run or Preview to see the tracks.');
    notices.push('Gold bars = waits. Tap numbered markers for details.');
    const message=notices.join(' ');if(note.textContent!==message)note.textContent=message;
    // Only the timeline surface scrolls horizontally. The complete set of tracks is always present.
    const names=project.workflows.map(w=>w.id), rowIndex=new Map(names.map((id,i)=>[id,i]));
    const labelWidth=width<280?68:width<380?88:112, laneHeight=50, rulerHeight=27;
    const originTime=entries[0]?.time||0;
    const maxTime=Math.max(data.clock,entries.at(-1)?.time||0,originTime+1000);
    const duration=Math.max(1000,maxTime-originTime);
    const available=Math.max(72,width-labelWidth-9);
    const trackWidth=Math.max(available,Math.round(available*zoom));
    const scale=trackWidth/duration;
    const x=t=>Math.max(0,Math.min(trackWidth,(t-originTime)*scale));
    const selectedTime=Math.min(maxTime,Math.max(originTime,selection?.time??data.clock));
    range.min=String(originTime);range.max=String(maxTime);range.value=String(Math.round(selectedTime));position.textContent=stamp(selectedTime);
    const contentWidth=labelWidth+trackWidth+9, height=rulerHeight+names.length*laneHeight;
    const oldLeft=viewport.scrollLeft;
    canvas.style.width=contentWidth+'px';canvas.style.height=height+'px';canvas.style.setProperty('--timeline-label-width',labelWidth+'px');
    canvas.replaceChildren();
    const ruler=el('div',{class:'timeline-ruler',style:{left:labelWidth+'px',width:trackWidth+'px',height:rulerHeight+'px'}});
    const ideal=duration/Math.max(2,Math.floor(trackWidth/70));
    const pow=10**Math.floor(Math.log10(ideal));const tick=[1,2,5,10].map(n=>n*pow).find(n=>n>=ideal)||pow*10;
    for(let t=Math.ceil(originTime/tick)*tick;t<=maxTime;t+=tick){
      ruler.append(el('span',{style:{left:x(t)+'px',transform:x(t)>trackWidth-36?'translateX(-100%)':''}},stamp(t)));
      canvas.append(el('div',{class:'timeline-gridline',style:{left:labelWidth+x(t)+'px',top:rulerHeight+'px',height:(height-rulerHeight)+'px'}}));
    }
    canvas.append(ruler);
    const linkLayer=svg('svg',{class:'timeline-links',width:trackWidth+9,height:height-rulerHeight,viewBox:`0 0 ${trackWidth+9} ${height-rulerHeight}`});
    linkLayer.style.left=labelWidth+'px';linkLayer.style.top=rulerHeight+'px';
    const defs=svg('defs',{}),marker=svg('marker',{id:'lab-timeline-arrow',markerWidth:5,markerHeight:5,refX:4,refY:2.5,orient:'auto'});marker.append(svg('path',{d:'M0,0 L5,2.5 L0,5 z',fill:'#d7bd83'}));defs.append(marker);linkLayer.append(defs);
    const byFlow=new Map(names.map(id=>[id,[]]));for(const entry of entries)byFlow.get(entry.workflowId)?.push(entry);
    for(const [i,w] of project.workflows.entries()){
      const color=palette[i%palette.length],top=rulerHeight+i*laneHeight;
      const lane=el('div',{class:'timeline-lane','data-timeline-lane':w.id,style:{top:top+'px',height:laneHeight+'px',width:contentWidth+'px'}});
      const label=el('div',{class:'timeline-lane-label',title:w.name,style:{borderInlineStartColor:color}},w.name);
      const track=el('div',{class:'timeline-track',style:{left:labelWidth+'px',width:trackWidth+'px'}});
      const laneEntries=byFlow.get(w.id)||[];
      const groups=[];
      for(const entry of laneEntries){
        if(entry.wait!==undefined&&entry.wait>0){const end=Math.min(entry.time+entry.wait,data.clock);if(end>entry.time)track.append(el('div',{class:'timeline-wait',title:'Wait '+stamp(entry.wait),style:{left:x(entry.time)+'px',width:Math.max(2,x(end)-x(entry.time))+'px'}},'Wait '+stamp(entry.wait)));}
        const p=x(entry.time),last=groups.at(-1);
        if(last&&p-last.x<45)last.entries.push(entry);else groups.push({x:p,entries:[entry]});
        if(entry.origin&&rowIndex.has(entry.origin.workflowId)&&entry.origin.workflowId!==w.id&&entry.origin.time>=originTime){
          const sx=x(entry.origin.time),sy=rowIndex.get(entry.origin.workflowId)*laneHeight+23,ex=x(entry.time),ey=i*laneHeight+23;
          linkLayer.append(svg('path',{d:`M${sx},${sy} C${sx+15},${sy} ${Math.max(0,ex-15)},${ey} ${ex},${ey}`,class:'timeline-link','marker-end':'url(#lab-timeline-arrow)'}));
        }
        if(entry.call&&rowIndex.has(entry.call)&&entry.call!==w.id){const sy=i*laneHeight+23,ey=rowIndex.get(entry.call)*laneHeight+23;linkLayer.append(svg('path',{d:`M${p},${sy} Q${p+18},${(sy+ey)/2} ${p},${ey}`,class:'timeline-link call','marker-end':'url(#lab-timeline-arrow)'}));}
      }
      for(const group of groups){
        const first=group.entries[0],last=group.entries.at(-1),orders=group.entries.map(e=>e.order);
        const label=orders.length<=3?'#'+orders.join(','):'#'+first.order+'+'+(orders.length-1);
        const b=button(label,()=>{selection={time:first.time,workflowId:w.id,orders};follow=false;render(true);},{class:'timeline-marker','aria-label':w.name+' '+label+' at '+stamp(first.time)+(last.time!==first.time?' to '+stamp(last.time):''),title:group.entries.map(e=>'#'+e.order+' '+e.label).join('\n').slice(0,500),style:{left:Math.min(Math.max(0,trackWidth-48),group.x)+'px',background:color},'data-timeline-order-number':first.order});
        if(selection?.orders?.some(n=>orders.includes(n)))b.classList.add('selected');track.append(b);
      }
      lane.append(track,label);canvas.append(lane);
    }
    canvas.append(linkLayer,el('div',{class:'timeline-playhead',style:{left:(labelWidth+x(selectedTime))+'px',height:height+'px'}}));
    // The selected cluster can contain several simultaneous instructions. The list is exact.
    const picked=selection?.orders?entries.filter(e=>selection.orders.includes(e.order)):selection?entries.filter(e=>e.time<=selectedTime).slice(-24):entries.slice(-24);
    const flowName=id=>project.workflows.find(w=>w.id===id)?.name||'Workflow';
    detailsHeading.textContent=selection?'Selected execution order':'Recent execution order';
    clearSelection.hidden=!selection;
    detail.replaceChildren();
    if(!picked.length)detail.append(el('li',{class:'ed-note'},'Nothing executed here yet.'));
    for(const e of picked){
      let label=e.label;
      if(e.blockId)try{label=describeBlock(findBlock(project,e.blockId).block,project);}catch{}
      if(e.kind==='iteration'||e.kind==='loopEnd'||e.kind==='error')label=e.label;
      const effects=e.effects.filter(m=>m!==e.label&&m!==label);
      if(e.origin)effects.unshift('From '+flowName(e.origin.workflowId)+' at '+stamp(e.origin.time));
      if(e.call)effects.push('Call '+flowName(e.call)+' (caller waits)');
      const content=el('div',{class:'timeline-order-cell'},el('small',{},'#'+e.order+' · '+stamp(e.time)+' · '+flowName(e.workflowId)),el('span',{},label),effects.length?el('small',{},effects.join(' · ')):null);
      const row=el('li',{'data-timeline-seq':e.order,'data-timeline-time':e.time,'data-timeline-flow':e.workflowId});
      if(e.blockId){const b=button('',()=>jump(e),{'aria-label':'Show instruction '+e.order});b.append(content);row.append(b);}else row.append(content);
      detail.append(row);
    }
    viewport.scrollLeft=follow&&mode==='live'?Math.max(0,labelWidth+x(data.clock)-width+55):oldLeft;
  }
  return {update(force=false){render(force);},isLive(){return mode==='live';},reset(){preview=null;previewProject=null;selection=null;follow=true;mode='live';lastKey='';}};
}
