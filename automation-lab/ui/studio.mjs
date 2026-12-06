import { createRuntime } from '../core/runtime.mjs';
import { display, randomSource } from '../core/values.mjs';
import { validName } from '../core/model.mjs';
import { button, dialog, el } from './dom.mjs';
import { renderWorkflow, renderVariables, renderTracks } from './editor.mjs';
import { TimelineLog } from '../core/timeline.mjs';
import { createTimeline } from './timeline.mjs';
import { describeBlock, findBlock } from './editor-tree.mjs';
import { createPlayground, configureObject } from './playground.mjs';
import { createDebugger } from './debugger.mjs';
import { EditHistory, RuntimeDriver, speeds } from './session.mjs';
import { StudioAudio } from './audio.mjs';

const panelNames=['Workflow','Playground','Variables','Debugger','Tracks','Timeline'];
let nextStudioId=0;
function briefValue(value) {return Array.isArray(value)?'['+display(value)+']':display(value);}
function text(node,value){if(node.textContent!==value)node.textContent=value;}
function action(label,onClick,attrs={}){return button(label,onClick,{'aria-label':label,...attrs});}
function note(error){return error instanceof Error?error.message:String(error);}

export function openStudio(container,options) {
  const history=new EditHistory(options.project);
  const owner='studio-'+(++nextStudioId),prefs=options.prefs??{}, activity=options.activity;
  const viewPrefs={layout:prefs.layout==='top'?'top':'side',density:prefs.density==='comfortable'?'comfortable':'compact',fontSize:['small','medium','large'].includes(prefs.fontSize)?prefs.fontSize:'small'};
  const ui={recentBlocks:Array.isArray(prefs.recentBlocks)?[...prefs.recentBlocks]:[]};
  let flowId=history.project.workflows[0].id,tab='workflow',runtime,driver,board,debuggerView,timelineView;
  let timelineLog=new TimelineLog();
  let disposed=false,wasArmed=false,checkSerial=0,revision=0,activePrompt='',highlight=null,lastDebugPaint=0,lastFollowed=null,lastStepKey=null,recentSignature=JSON.stringify(ui.recentBlocks),shownError=null;
  let currentSpeed=speeds.some(s=>s.id===prefs.speed)?prefs.speed:'normal';
  const root=el('section',{class:'automation-studio','aria-label':'Automation Lab workbench'});
  const title=el('h1',{},history.project.name);
  const stateLabel=el('span',{class:'studio-run-state','data-runtime-status':true,role:'status'},'Ready');
  const feedback=el('p',{class:'studio-status-message',role:'status',hidden:true});
  function notify(message) {
    if(!message||disposed)return;
    feedback.hidden=false;text(feedback,message);
  }
  const audioCaption=el('p',{class:'studio-caption',role:'status',hidden:true,'data-audio-caption':true});
  const audioFeedback=new Map();
  const audio=new StudioAudio(message=>{
    if(disposed)return;
    const channel=/speech/i.test(message)?'speech':'sound';
    audioFeedback.set(channel,message);audioCaption.hidden=false;
    text(audioCaption,[...audioFeedback.values()].join(' · '));
    if(runtime&&/unavailable|No offline speech/i.test(message))
      runtime.record('audioFeedback',message,null,runtime.location??{});
  });
  const back=action('Saved projects',()=>{driver.stop();audio.stop();options.onBack?.();});
  text(back,'Projects');
  const renameButton=action('Rename project',()=>rename(),{class:'studio-rename',title:'Rename project'});
  text(renameButton,'✎');
  const meta=el('div',{class:'studio-intro'},el('div',{class:'studio-project-heading'},back,title,renameButton));
  const undo=action('Undo',()=>restore('undo')),redo=action('Redo',()=>restore('redo'));
  const save=action('Save',async()=>{try{await options.onSave?.();}catch(err){notify(note(err));}});
  const extra=el('div',{class:'studio-project-actions'},undo,redo,save);
  if(options.onExport){const exportButton=action('Export project',()=>options.onExport());text(exportButton,'Export');extra.append(exportButton);}
  const copyButton=options.onCopy?action('Copy to Free Build',()=>options.onCopy(structuredClone(history.project))):null;
  if(copyButton&&!activity)extra.append(copyButton);
  meta.append(extra);
  const brief=el('section',{class:'studio-assignment',hidden:!activity});
  const checkResult=el('p',{class:'studio-check-result','data-check-result':true,role:'status',hidden:true});
  let checkBtn=null;
  if(activity) {
    const objective=activity.objective??activity.goal??'';
    if(activity.title!==history.project.name)brief.append(el('h2',{},activity.title));
    if(objective)brief.append(el('p',{},objective));
    const actions=el('div',{class:'studio-assignment-actions'});
    if(options.onCheck){
      checkBtn=action('Check project',async()=>{
        const run=++checkSerial,oldRevision=revision;checkBtn.disabled=true;text(checkBtn,'Checking…');
        try{
          const result=await options.onCheck(structuredClone(history.project));
          if(disposed||run!==checkSerial||oldRevision!==revision)return;
          const message=typeof result==='string'?result:result?.message;
          if(message){checkResult.hidden=false;text(checkResult,message);checkResult.dataset.pass=String(Boolean(result?.pass));}
        }catch(err){if(!disposed&&run===checkSerial){checkResult.hidden=false;text(checkResult,note(err));}}
        finally{if(!disposed&&run===checkSerial){checkBtn.disabled=false;text(checkBtn,'Check project');}}
      },{class:'studio-primary'});
      actions.append(checkBtn);
    }
    if(copyButton)actions.append(copyButton);
    if(options.onRestart)actions.append(action('Restart exercise',async()=>{
      const originalRevision=revision;
      driver.stop();audio.stop();
      try{
        const fresh=await options.onRestart();
        if(disposed||originalRevision!==revision||!fresh)return;
        if(edit(draft=>Object.assign(draft,structuredClone(fresh),{id:draft.id})))notify('Exercise restarted. Undo restores your edits.');
        selectTab('workflow');
      }catch(err){notify(note(err));}
    }));
    const hints=[activity.hint,activity.moreHint].flat().filter(Boolean);
    if(hints.length){
      const help=el('details',{class:'studio-help'},el('summary',{},'Hint'),el('p',{},String(hints[0])));
      if(hints[1])help.append(el('details',{},el('summary',{},'More help'),el('p',{},String(hints[1]))));
      actions.append(help);
    }
    const starts=el('details',{class:'studio-help'},el('summary',{},'Starting objects and variables'));
    const entries=[...history.project.objects.map(o=>o.name+' · '+o.type),...history.project.variables.map(v=>v.name+' = '+briefValue(v.initial))];
    starts.append(el('p',{},entries.join(', ')||'Start with an empty playground.'));
    actions.append(starts);brief.append(actions,checkResult);
  }

  const controls=el('div',{class:'studio-runbar','aria-label':'Execution controls'});
  const run=action('Run',()=>start(),{class:'studio-primary','data-run':true});
  const pause=action('Pause',()=>{audio.stop();driver.pause();});
  const resume=action('Resume',()=>{audio.prepare();driver.resume();});
  const step=action('Step',()=>{if(runtime.status==='error')driver.reset();if(['idle','stopped'].includes(runtime.status)){timelineLog.clear();timelineView?.reset();}if(runtime.status==='running')audio.stop();audio.prepare();driver.step();});
  const stop=action('Stop',()=>{driver.stop();audio.stop();},{class:'studio-stop','data-stop':true});
  const reset=action('Reset',()=>{timelineLog.clear();timelineView?.reset();driver.reset();audio.stop();audioCaption.hidden=true;});
  const speed=el('select',{'aria-label':'Execution speed'},...speeds.map(s=>el('option',{value:s.id,title:s.name},({slow:'Slow',normal:'Normal',fast:'Fast 4×'})[s.id])));speed.value=currentSpeed;
  speed.addEventListener('change',()=>{currentSpeed=speed.value;driver.setSpeed(currentSpeed);options.onPrefs?.({speed:currentSpeed});});
  const speedField=el('label',{class:'studio-inline-speed'},el('span',{},'Speed'),speed);
  const lastStep=action('Show last executed block',()=>{if(runtime?.location)jump(runtime.location);},{class:'studio-last-step',hidden:true});
  controls.append(run,pause,resume,step,stop,reset,stateLabel,speedField);

  const tabs=el('div',{class:'studio-tabs',role:'tablist','aria-label':'Workbench views'});
  const deck=el('div',{class:'studio-deck'}),panels={},tabButtons={};
  for(const label of panelNames){
    const id=label.toLowerCase();
    const tabButton=action(label,()=>selectTab(id),{role:'tab',id:owner+'-tab-'+id,'aria-controls':owner+'-panel-'+id});
    tabButton.addEventListener('keydown',event=>{
      const order=panelNames.map(n=>n.toLowerCase()),index=order.indexOf(id);
      const previous=order[(index+order.length-1)%order.length],following=order[(index+1)%order.length];
      const next={ArrowLeft:previous,ArrowUp:previous,ArrowRight:following,ArrowDown:following,Home:order[0],End:order.at(-1)}[event.key];
      if(next){event.preventDefault();selectTab(next);tabButtons[next].focus();}
    });
    const panel=el('section',{class:'studio-panel studio-'+id,role:'tabpanel',id:owner+'-panel-'+id,
      'aria-labelledby':tabButton.id,'data-panel':id});
    tabButton.dataset.shortLabel=({workflow:'Blocks',playground:'Play',variables:'Vars',debugger:'Debug',tracks:'Flows',timeline:'Time'})[id];
    tabs.append(tabButton);deck.append(panel);panels[id]=panel;tabButtons[id]=tabButton;
  }
  const promptArea=el('section',{class:'studio-prompt','data-prompt':true,hidden:true});
  const problem=el('section',{class:'studio-problem',role:'alert',hidden:true});
  const layoutButton=action('Layout settings',()=>showLayout(),{class:'studio-layout-button'});text(layoutButton,'Layout');
  const commandBar=el('div',{class:'studio-commandbar'},controls,tabs,layoutButton);
  const content=el('div',{class:'studio-content'},brief,feedback,problem,promptArea,audioCaption,lastStep,deck);
  root.append(meta,commandBar,content);
  container.replaceChildren(root);
  const wide=matchMedia('(min-width: 1000px)');
  function applyLayout(){
    root.dataset.layout=viewPrefs.layout;
    document.body.dataset.labDensity=viewPrefs.density;document.body.dataset.labFont=viewPrefs.fontSize;
    for(const button of Object.values(tabButtons))text(button,viewPrefs.layout==='side'?button.dataset.shortLabel:button.getAttribute('aria-label'));
    tabs.setAttribute('aria-orientation',viewPrefs.layout==='side'?'vertical':'horizontal');
    measureCommands();
  }
  function showLayout(){
    dialog('Layout settings',(body,close)=>{
      const draft={...viewPrefs};
      function setting(key,label,choices){
        const input=el('select',{'aria-label':label},...choices.map(([value,name])=>el('option',{value},name)));input.value=draft[key];
        input.onchange=()=>draft[key]=input.value;
        body.append(el('label',{class:'studio-field'},el('span',{},label),input));
      }
      setting('layout','Controls',[['side','Left rail'],['top','Top toolbar']]);
      setting('density','Spacing',[['compact','Compact'],['comfortable','Comfortable']]);
      setting('fontSize','Text size',[['small','Small'],['medium','Medium'],['large','Large']]);
      body.append(action('Apply layout',()=>{Object.assign(viewPrefs,draft);options.onPrefs?.({...draft});applyLayout();close();},{class:'studio-primary'}));
    });
  }
  function measureCommands(){
    const height=viewPrefs.layout==='top'&&getComputedStyle(commandBar).position==='sticky'?Math.ceil(commandBar.getBoundingClientRect().height):0;
    document.documentElement.style.setProperty('--lab-command-height',(height+8)+'px');
  }
  const commandObserver=typeof ResizeObserver==='function'?new ResizeObserver(measureCommands):null;
  commandObserver?.observe(commandBar);
  applyLayout();
  function visualTimelineClock(){
    if(runtime?.status==='running'&&driver&&!runtime.scheduler.ready.length&&Number.isFinite(runtime.scheduler.nextTime()))
      return Math.max(runtime.clock.now,Math.min(runtime.scheduler.nextTime(),Math.floor(driver.target()/100)*100));
    return runtime?.clock.now??0;
  }
  function api(){
    return {project:history.project,workflowId:flowId,selectWorkflow(id){flowId=id;refreshEditor();},edit,
      ui,running:runtime?.armed??false,location:runtime?.location??null,runtime,timeline:timelineLog,timelineClock:visualTimelineClock(),refresh:refreshEditor,notify};
  }
  function rememberPalette(){
    if(!Array.isArray(ui.recentBlocks))return;
    const sig=JSON.stringify(ui.recentBlocks);
    if(sig!==recentSignature){recentSignature=sig;options.onPrefs?.({recentBlocks:[...ui.recentBlocks]});}
  }
  function replaceRuntime(){
    driver?.dispose();audio.stop();audioFeedback.clear();audioCaption.hidden=true;
    timelineLog=new TimelineLog();timelineView?.reset();
    runtime=createRuntime(history.project,{timeline:e=>timelineLog.record(e),wallNow:()=>Date.now(),random:randomSource(crypto.getRandomValues(new Uint32Array(1))[0]),
      observe(e){if(e.kind==='audio')audio.play(e.action,e.value);}});
    driver=new RuntimeDriver(runtime,update,{speed:currentSpeed});activePrompt='';wasArmed=false;highlight=null;lastFollowed=null;lastStepKey=null;shownError=null;lastStep.hidden=true;
  }
  function start(){
    timelineLog.clear();timelineView?.reset();
    if(!wide.matches && tab==='workflow')selectTab('playground');
    audioFeedback.clear();audioCaption.hidden=true;audio.prepare();feedback.hidden=true;
    driver.run();
    if(!wide.matches){
      if(runtime.prompts.length)revealOnPhone(promptArea);
      else if(deck.getBoundingClientRect().top>innerHeight-140)revealOnPhone(panels[tab],true);
    }
  }
  function refreshEditor(){
    if(disposed)return;
    if(!history.project.workflows.some(w=>w.id===flowId))flowId=history.project.workflows[0].id;
    if(tab==='tracks'){panels.workflow.replaceChildren();renderTracks(panels.tracks,api());}
    else{panels.tracks.replaceChildren();renderWorkflow(panels.workflow,api());}
    renderVariables(panels.variables,api());
    rememberPalette();highlight=null;highlightLocation();
  }
  function definitionChanged(){
    revision++;checkResult.hidden=true;
    replaceRuntime();refreshEditor();update(true);
    try {
      Promise.resolve(options.onChange?.(structuredClone(history.project))).catch(err=>notify(note(err)));
    }catch(err){notify(note(err));}
  }
  function edit(change,{throwOnError=false}={}){
    if(runtime.armed){const message='Stop the project to edit its starting instructions.';if(throwOnError)throw new Error(message);notify(message);return false;}
    try{if(history.edit(change))definitionChanged();return true;}
    catch(err){if(throwOnError)throw err;notify(note(err));return false;}
  }
  function restore(method){
    if(!runtime.armed && history[method]())definitionChanged();
  }
  function rename(){
    dialog('Rename project',(body,close)=>{
      const input=el('input',{type:'text',value:history.project.name,required:true,maxlength:100});
      const form=el('form',{},el('label',{class:'studio-field'},el('span',{},'Project name'),input),el('button',{type:'submit'},'Apply name'));
      form.addEventListener('submit',e=>{e.preventDefault();if(edit(p=>{p.name=validName(input.value.trim());}))close();});body.append(form);
    });
  }
  function visibility(){
    root.dataset.tab=tab;root.dataset.wide=String(wide.matches);
    for(const id of Object.keys(panels)){
      const selected=tab===id;
      const paired=wide.matches&&tab==='workflow'&&id==='playground';
      panels[id].hidden=!(selected||paired);tabButtons[id].setAttribute('aria-selected',String(selected));tabButtons[id].tabIndex=selected?0:-1;
    }
  }
  function selectTab(id,reveal=true){const changed=tab!==id,needsEditor=changed&&(tab==='tracks'||id==='tracks');tab=id;visibility();if(needsEditor)refreshEditor();update(true);if(changed&&reveal&&!wide.matches)revealOnPhone(runtime.prompts.length?promptArea:panels[id],true);}
  function jump(entry){
    if(!entry.blockId)return;
    flowId=entry.workflowId??flowId;ui.revealBlock=entry.blockId;
    selectTab('workflow',false);refreshEditor();
    const node=panels.workflow.querySelector('[data-edit-block="'+CSS.escape(entry.blockId)+'"]')??
      panels.workflow.querySelector('[data-block-id="'+CSS.escape(entry.blockId)+'"]');
    if(node){node.scrollIntoView({block:'nearest',behavior:'instant'});node.focus?.({preventScroll:true});}
  }
  function highlightLocation(){
    const location=runtime?.location;
    if(highlight && highlight.dataset.blockId!==location?.blockId){highlight.classList.remove('is-current');highlight.removeAttribute('aria-current');highlight=null;}
    if(!location||highlight||(tab!=='tracks'&&flowId!==location.workflowId))return;
    highlight=(tab==='tracks'?panels.tracks:panels.workflow).querySelector('[data-block-id="'+CSS.escape(location.blockId)+'"]');
    if(highlight){highlight.classList.add('is-current');highlight.setAttribute('aria-current','step');}
  }
  function revealOnPhone(node,force=false){
    if(wide.matches)return;
    const rect=node.getBoundingClientRect(),toolbar=viewPrefs.layout==='top'&&getComputedStyle(commandBar).position==='sticky'?commandBar.getBoundingClientRect().bottom:0;
    const outside=rect.top<toolbar+2||rect.top>innerHeight-48;
    if(outside||(!force&&rect.height<innerHeight-toolbar&&rect.bottom>innerHeight)){
      measureCommands();node.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function followStep(){
    const location=runtime.location;
    const pane=tab==='tracks'?panels.tracks:panels.workflow;
    if(!runtime.armed||!location||pane.hidden||(runtime.status!=='paused'&&currentSpeed!=='slow'))return;
    const key=location.workflowId+'/'+location.blockId;
    if(lastFollowed===key)return;
    lastFollowed=key;
    const selector='[data-block-id="'+CSS.escape(location.blockId)+'"]';
    if((tab!=='tracks'&&flowId!==location.workflowId)||!pane.querySelector(selector)){
      flowId=location.workflowId;ui.revealBlock=location.blockId;
      if(tab==='tracks')renderTracks(pane,api());else renderWorkflow(pane,api());highlight=null;
    }
    const block=pane.querySelector(selector);
    if(block&&tab==='tracks')block.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    else if(block&&!wide.matches)revealOnPhone(block);
  }
  function showPrompt(){
    const p=runtime.prompts[0];
    if(!p){if(activePrompt||!promptArea.hidden){activePrompt='';promptArea.replaceChildren();promptArea.hidden=true;}return;}
    if(activePrompt===p.id)return;
    activePrompt=p.id;promptArea.hidden=false;promptArea.replaceChildren();
    const workflow=runtime.flows.get(p.workflowId)?.name??'Workflow';
    const title=el('h2',{id:owner+'-ask'},p.question);
    const actions=el('div',{class:'studio-answer-actions'});
    const error=el('p',{class:'studio-form-error',role:'alert',hidden:true});
    function submit(value){
      try{driver.input(()=>runtime.answer(p.id,value));}
      catch(err){text(error,note(err));error.hidden=false;}
    }
    const form=el('form',{'aria-labelledby':title.id});
    if(p.kind==='boolean')actions.append(action('Yes',()=>submit(true)),action('No',()=>submit(false)));
    else{
      let input;
      if(p.kind==='selection'){
        input=el('select',{'aria-label':'Your choice'},...p.choices.map((choice,i)=>el('option',{value:i},display(choice))));
      }else input=el('input',{type:p.kind==='number'?'number':'text',step:p.kind==='number'?'any':null,maxlength:4096,'aria-label':'Your answer',required:p.kind==='number'});
      form.append(input);
      actions.append(el('button',{type:'submit',class:'studio-primary'},'Answer'));
      form.addEventListener('submit',e=>{e.preventDefault();submit(p.kind==='number'?input.valueAsNumber:p.kind==='selection'?p.choices[Number(input.value)]:input.value);});
    }
    actions.append(action('Cancel input',()=>driver.input(()=>runtime.cancelInput(p.id))));
    form.append(actions,error);
    promptArea.append(el('p',{class:'studio-context'},workflow+' asks'),title,form);
    revealOnPhone(promptArea);
  }
  function update(force=false){
    if(disposed||!runtime)return;
    const running=runtime.status==='running',paused=runtime.status==='paused',armed=runtime.armed;
    root.dataset.running=String(armed);
    text(title,history.project.name);run.hidden=armed;pause.hidden=!running;resume.hidden=!paused;
    stop.disabled=!armed;undo.disabled=armed||!history.back.length;redo.disabled=armed||!history.forward.length;
    renameButton.disabled=armed;
    const note=runtime.error?'Error':paused?'Paused':running?(runtime.prompts.length?'Waiting for input':runtime.active.size||runtime.scheduler.events.length?'Running':history.project.workflows.some(w=>!['start','manual'].includes(w.trigger.type)&&runtime.enabled.get(w.id))?'Listening for events':'Finished'):runtime.status==='stopped'?'Stopped':'Ready';
    text(stateLabel,note);stateLabel.dataset.state=runtime.status;
    const loc=runtime.location,stepKey=loc?loc.workflowId+'/'+loc.blockId:null;
    if(stepKey!==lastStepKey){
      lastStepKey=stepKey;lastStep.hidden=!loc;
      if(loc){
        try{
          const flow=history.project.workflows.find(w=>w.id===loc.workflowId);
          const caption='Last: '+(flow?.name||'Workflow')+' · '+describeBlock(findBlock(history.project,loc.blockId).block,history.project);
          text(lastStep,caption);lastStep.title=caption;
        }catch{text(lastStep,'Last executed block');}
      }
    }
    if(armed!==wasArmed){
      wasArmed=armed;refreshEditor();
      if(!armed)audio.stop();
    }
    if(!panels.playground.hidden)board?.update();
    followStep();highlightLocation();showPrompt();
    if(tab==='tracks'){
      const running=new Set([...runtime.active.values()].map(t=>t.stack.findLast(f=>f.kind==='call')?.workflow.id||t.root));
      for(const lane of panels.tracks.querySelectorAll('[data-workflow-track]'))lane.dataset.active=String(running.has(lane.dataset.workflowTrack));
    }
    if(!panels.timeline.hidden)timelineView?.update(force);
    if(runtime.error){
      const err=runtime.error;
      if(shownError!==err){
        shownError=err;
        const object=history.project.objects.find(o=>o.id===err.objectId);
        const block=err.blockId?findBlock(history.project,err.blockId)?.block:null;
        const title=block?'Stopped at: '+describeBlock(block,history.project):object?'Stopped at: '+object.name:'Project stopped';
        problem.replaceChildren(el('div',{class:'studio-error-copy'},el('strong',{},title),el('p',{},err.message)));
        if(err.blockId)problem.append(action('Show block',()=>jump(err)));
        else if(object)problem.append(action('Edit button or object',()=>configureObject(api(),object)));
        problem.hidden=false;
        // Automatically return a child to the editable failed instruction, even when
        // the runtime stopped within its very first execution slice.
        queueMicrotask(()=>{
          if(disposed||runtime.error!==err)return;
          if(err.blockId)jump(err);
          else if(object){
            selectTab('playground',false);board?.update();
            const tile=panels.playground.querySelector('[data-object-id="'+CSS.escape(object.id)+'"]');
            if(tile){tile.scrollIntoView({block:'nearest'});tile.querySelector('[data-object-control]')?.focus({preventScroll:true});}
            else problem.scrollIntoView({block:'nearest'});
          }else problem.scrollIntoView({block:'nearest'});
        });
      }
      problem.hidden=false;
    }else{problem.hidden=true;shownError=null;}
    if(!panels.variables.hidden){
      const changed=new Set(runtime.trace.entries.slice(-8).filter(e=>e.kind==='variable'&&e.changed).map(e=>e.target));
      for(const node of panels.variables.querySelectorAll('[data-variable-value]')){
        const id=node.dataset.variableValue;if(Object.hasOwn(runtime.state.variables,id))text(node,briefValue(runtime.state.variables[id]));
        node.closest('[data-variable-id]')?.classList.toggle('is-changed',changed.has(id));
      }
    }
    if(!panels.debugger.hidden&&(force||paused||!running||(!runtime.scheduler.ready.length&&!Number.isFinite(runtime.scheduler.nextTime()))||performance.now()-lastDebugPaint>90)){
      debuggerView?.update(api());lastDebugPaint=performance.now();
    }
  }
  function onKey(event){
    if(event.defaultPrevented||!(event.ctrlKey||event.metaKey)||event.altKey||document.querySelector('dialog[open]'))return;
    if(event.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
    const key=event.key.toLowerCase();
    if(key==='z'||key==='y'){event.preventDefault();restore(event.shiftKey||key==='y'?'redo':'undo');}
  }
  function onVisibility(){if(document.hidden && runtime.status==='running'){audio.stop();driver.pause();}}
  function onHide(){if(!disposed){driver.stop();audio.dispose();}}
  function onPause(){if(!disposed&&runtime.status==='running'){driver.pause();audio.stop();}}
  function onResize(){visibility();measureCommands();update(true);}
  replaceRuntime();visibility();refreshEditor();
  board=createPlayground(panels.playground,api,(id,value)=>driver.input(()=>runtime.interact(id,value)));
  debuggerView=createDebugger(panels.debugger,jump,()=>{runtime.clearHistory();update(true);});
  timelineView=createTimeline(panels.timeline,jump,api);
  const timelineTicker=setInterval(()=>{if(!disposed&&!panels.timeline.hidden&&runtime.status==='running'&&timelineView.isLive())timelineView.update();},150);
  update(true);
  document.addEventListener('keydown',onKey);document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('pagehide',onHide);window.addEventListener('arcadepause',onPause);
  document.addEventListener('arcadepause',onPause);wide.addEventListener('change',onResize);window.addEventListener('resize',onResize);
  return {
    getProject:()=>structuredClone(history.project),
    dispose(){
      if(disposed)return;
      disposed=true;checkSerial++;clearInterval(timelineTicker);driver.dispose();audio.dispose();
      document.removeEventListener('keydown',onKey);document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pagehide',onHide);window.removeEventListener('arcadepause',onPause);
      document.removeEventListener('arcadepause',onPause);wide.removeEventListener('change',onResize);window.removeEventListener('resize',onResize);
      commandObserver?.disconnect();document.documentElement.style.removeProperty('--lab-command-height');delete document.body.dataset.labDensity;delete document.body.dataset.labFont;root.remove();
    }
  };
}
