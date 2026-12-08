import { copy,identifier } from './core/values.mjs';
import { newProject,validateProject,validName } from './core/model.mjs';
import { ProjectStore } from './storage.mjs';
import { challenges,examples,fixes,lessons } from './content/catalog.mjs';
import { groups } from './content/kit.mjs';
import { el,button,dialog } from './ui/dom.mjs';
import { showImport,showExport } from './ui/projects.mjs';
import { openStudio } from './ui/studio.mjs';
import { checkProject } from './ui/check.mjs';
import { kidText } from './content/kid-text.mjs';
import { friendlyCheck,holdButton,kidStarter,mergeFeatures,usedFeatures } from './ui/kid.mjs';

const host=document.querySelector('#lab'),notice=document.querySelector('#lab-notice'),store=new ProjectStore();
const catalogs={Learn:lessons,Challenges:challenges,'Fix It':fixes,Examples:examples};
const icons={Learn:'🧪',Challenges:'🏆','Fix It':'🐞',Examples:'📂'};
const labels={Learn:'Learn',Challenges:'Challenges','Fix It':'Bug Hunt',Examples:'Examples'};
const descriptions={Learn:'Change a working example and see what happens.',Challenges:'Build scripts and check that they work.','Fix It':'Find the bug and fix it.',Examples:'Open a finished project and make it your own.'};
// Challenge groups go from easier to harder; stars tell a child where they are.
const starsFor=group=>'★'.repeat(groups.indexOf(group)<3?1:groups.indexOf(group)<7?2:3);
const HOLD_MS=2000;
let active=null,studio=null,screen='home',library=[],prefs={},completed=new Set(),durable=null,loadSerial=0,noticeTimer;
const memory=new Map();
const advanced=()=>prefs.advanced===true;
const nextChallenge=(after=0)=>challenges.find(c=>c.number>after&&!completed.has(key({mode:'Challenges',id:c.id})))??challenges.find(c=>!completed.has(key({mode:'Challenges',id:c.id})));
function needsFor(meta,d){
  if(!d)return null;
  const parts=[];
  for(const make of [d.solution,d.starter])if(typeof make==='function'){try{parts.push(usedFeatures(make()));}catch{}}
  // Bug Hunt and the debugging lesson are about watching one block at a time.
  if(meta.mode==='Fix It'||(meta.mode==='Learn'&&d.id==='debug'))parts.push({tools:['step']});
  return mergeFeatures(...parts);
}
function notify(message,sticky=false){
  clearTimeout(noticeTimer);notice.textContent=String(message);notice.hidden=false;
  if(!sticky)noticeTimer=setTimeout(()=>{notice.hidden=true;},4500);
}
const definition=meta=>catalogs[meta?.mode]?.find(d=>d.id===meta.id);
const key=meta=>meta.mode+'-'+meta.id;
async function readLibrary(){
  try{library=await store.list();}catch(error){notify(error.message,true);}
}
async function guarded(fn){try{return await fn();}catch(error){notify(error.message,true);}}
function leaveStudio(){
  active?.checking?.abort();studio?.dispose();studio=null;active=null;document.body.classList.remove('workbench-open');
}
function startSession(project,meta={},revision=0,needsSave=true){
  validateProject(project);leaveStudio();loadSerial++;screen='studio';document.body.classList.add('workbench-open');
  const s={project:copy(project),meta:copy(meta),revision,dirty:needsSave,edits:needsSave?1:0,chain:Promise.resolve(),error:null};
  active=s;showSession(s,needsSave);return s;
}
function save(s,manual=false){
  if(!s)return Promise.resolve(true);
  async function persist(){
    if(!s.dirty&&!s.error){if(manual)notify('Saved “'+s.project.name+'” in this browser. Open My projects to find it.');return true;}
    const snapshot=copy(s.project),edit=s.edits;
    try{
      const row=await store.put(snapshot,s.revision,s.meta);
      s.revision=row.revision;s.error=null;s.dirty=s.edits!==edit;
      if(!s.dirty)memory.delete(snapshot.id);
      if(active===s){durable={id:snapshot.id,name:snapshot.name};if(manual)notify('Saved “'+s.project.name+'” in this browser. Open My projects to find it.');window.ArcadeSave?.touch(150);}
      return true;
    }catch(error){
      s.error=error;s.dirty=true;memory.set(snapshot.id,s);
      if(active===s){notify(error.message,true);if(manual)recovery(s);}
      return false;
    }
  }
  s.chain=s.chain.then(persist,persist);return s.chain;
}
function recovery(s){
  dialog('Keep your edits',(body,close)=>{
    body.append(el('p',{},s.error?.message||'Your latest edits are still in this window.'),
      button('Export project',()=>{close();showExport(s.project,notify);}),
      button('Save as a new copy',()=>{close();duplicate(s.project,s);}),button('Keep editing',close));
  });
}
function availableName(base){
  const names=new Set([...library.map(r=>r.name),...[...memory.values()].map(r=>r.project.name),active?.project.name]);
  let candidate=base,n=2;
  while(names.has(candidate))candidate=base.slice(0,92)+' '+n++;
  return candidate;
}
function duplicate(project,recovering=null){
  const p=copy(project);p.id=identifier('p');p.name=availableName(p.name.slice(0,93)+' copy');
  const fresh=startSession(p,{mode:'Free Build'});
  if(recovering)fresh.chain.then(saved=>{
    if(saved&&memory.get(recovering.project.id)===recovering)memory.delete(recovering.project.id);
  });
}
function showSession(s,needsSave){
  const d=definition(s.meta);
  const judged=['Challenges','Fix It'].includes(s.meta.mode)&&d;
  const actions={
    project:s.project,prefs,notify,kid:!advanced(),needs:needsFor(s.meta,d),
    activity:d?{title:d.title,objective:d.objective,kidText:kidText(s.meta.mode,d.id),hint:d.hint,moreHint:d.moreHint}:null,
    onChange(project){s.project=copy(project);s.dirty=true;s.edits++;memory.set(project.id,s);return save(s);},
    onSave:()=>save(s,true),
    onBack:async()=>{await save(s);if(active===s){leaveStudio();await home(true);}},
    onExport:()=>showExport(s.project,notify),
    onPrefs(patch){Object.assign(prefs,patch);guarded(()=>store.setPrefs(patch));}
  };
  if(d)actions.onCopy=()=>duplicate(s.project);
  if(judged){
    actions.onCheck=async(project)=>{
      s.checking?.abort();const checking=new AbortController();s.checking=checking;const submitted=s.edits;
      const result=friendlyCheck(await checkProject(d,project??s.project,checking.signal));
      if(checking.signal.aborted||s.edits!==submitted)return {pass:false,message:'The project changed. Check the current version.'};
      if(result.pass){
        const id=key(s.meta);completed.add(id);
        try{await store.complete(id);}catch(error){return {...result,message:result.message+' Completion is in memory for this visit. '+error.message};}
      }
      return result;
    };
    actions.onRestart=()=>{const restored=d.starter();restored.id=s.project.id;restored.name=s.project.name;return restored;};
    if(typeof d.solution==='function')actions.onSolution=async()=>{
      await save(s);
      const p=d.solution();p.id=identifier('p');p.name=availableName('Solution: '+d.title.slice(0,80));
      startSession(p,{mode:'Free Build'});
      notify('This is one finished solution. Your own project is still saved.');
    };
    if(s.meta.mode==='Challenges')actions.onNext=async()=>{
      await save(s);
      const next=nextChallenge(d.number);
      if(next&&next.id!==d.id)startActivity('Challenges',next);else{leaveStudio();await home();}
    };
  }
  studio=openStudio(host,actions);window.scrollTo(0,0);if(needsSave)save(s);else if(s.revision>0&&!s.dirty&&!s.error)durable={id:s.project.id,name:s.project.name};
}
async function openSaved(id){
  const pending=memory.get(id);
  if(pending){await pending.chain;if(memory.has(id)){leaveStudio();screen='studio';active=pending;document.body.classList.add('workbench-open');showSession(pending,false);return;}}
  const token=++loadSerial;
  const row=await store.get(id);
  if(token!==loadSerial)return;
  if(!row||row.trashed)throw new Error('This project is in Deleted projects or has been removed.');
  startSession(row.project,row.meta,row.revision,false);
}
function startActivity(mode,d){
  if(mode==='Learn'&&d.id==='gates'){
    screen='gates';const token=++loadSerial;
    guarded(async()=>{
      const {gateLab}=await import('./ui/gates.mjs');
      if(token!==loadSerial||screen!=='gates')return;
      leaveStudio();gateLab(host,()=>browse('Learn'),p=>startSession(p,{mode:'Free Build'}));window.scrollTo(0,0);
    });
    return;
  }
  const existing=[...memory.values()].find(s=>s.meta.mode===mode&&s.meta.id===d.id)?.project.id??library.find(r=>r.meta.mode===mode&&r.meta.id===d.id)?.id;
  if(existing&&(mode==='Challenges'||mode==='Fix It')){guarded(()=>openSaved(existing));return;}
  const project=d.starter();project.name=d.title;startSession(project,{mode,id:d.id});
}
function browse(mode){
  screen=mode;host.replaceChildren();window.scrollTo(0,0);
  const list=el('div',{class:'course-list'}),search=el('input',{type:'search',placeholder:'Find an activity','aria-label':'Search '+labels[mode]});
  const section=el('section',{class:'library-screen'},button('← Back to Lab',home),el('h1',{},labels[mode]),el('p',{},descriptions[mode]));
  const group=el('select',{'aria-label':'Challenge category'},el('option',{value:''},'All categories'),...groups.map(g=>el('option',{value:g},g+' '+starsFor(g))));
  section.append(el('div',{class:'library-filters'},search,...(mode==='Challenges'?[group]:[])),list);host.append(section);
  function draw(){
    list.replaceChildren();let lastGroup;
    const visible=catalogs[mode].filter(d=>(mode!=='Challenges'||!group.value||group.value===d.group)&&
      (d.title+' '+(d.group??'')+' '+d.objective+' '+(kidText(mode,d.id)??'')).toLowerCase().includes(search.value.trim().toLowerCase()));
    for(const d of visible){
      if(mode==='Challenges'&&lastGroup!==d.group){
        list.append(el('h2',{},d.group+' ',el('span',{class:'course-stars','aria-label':starsFor(d.group).length+' star'+(starsFor(d.group).length>1?'s':'')},starsFor(d.group))));lastGroup=d.group;
      }
      const done=completed.has(key({mode,id:d.id}));
      const item=button('',()=>startActivity(mode,d),{class:'course-card','aria-label':d.title,'data-done':done});
      item.append(el('strong',{},d.title),el('span',{},kidText(mode,d.id)??d.objective));
      if(done)item.append(el('small',{},'✓ Completed'));
      list.append(item);
    }
    if(!visible.length)list.append(el('p',{},'No activities match this search.'));
  }
  search.oninput=draw;group.onchange=draw;draw();
}
function projectDialog(row){
  dialog(row.name,(body,close)=>{
    const act=(label,fn)=>button(label,()=>{close();guarded(fn);});
    body.append(act('Open project',()=>openSaved(row.id)),act('Rename',()=>rename(row)),act('Duplicate',async()=>duplicate((await projectData(row)).project)),
      act('Export project',async()=>showExport((await projectData(row)).project,notify)),act('Move to Deleted projects',async()=>{
        let expected=row.revision;
        if(memory.has(row.id)){const s=memory.get(row.id);if(!await save(s))return recovery(s);expected=s.revision;}
        await store.trash(row.id,expected);
        if(durable?.id===row.id){durable=null;await window.ArcadeSave?.clear();}
        notify('Moved to Deleted projects. You can restore it.');await home();
      }));
  });
}
async function projectData(row){const s=memory.get(row.id);if(s)return {project:s.project,meta:s.meta,revision:s.revision};const r=await store.get(row.id);if(!r||r.trashed)throw new Error('This project is no longer available.');return r;}
function rename(row){
  dialog('Rename project',(body,close)=>{
    const input=el('input',{value:row.name,maxlength:100,required:true,'aria-label':'Project name'});
    const form=el('form',{},el('label',{},'Project name',input),el('button',{type:'submit'},'Save name'));body.append(form);
    form.onsubmit=event=>{event.preventDefault();guarded(async()=>{const name=validName(input.value.trim()),r=await projectData(row);if(r.revision!==row.revision)throw new Error('This project changed in another window. Reopen its options to rename it.');r.project=copy(r.project);r.project.name=name;await store.put(r.project,r.revision,r.meta);memory.delete(row.id);close();await home();});};
  });
}
async function trash(){
  const rows=await store.list({trash:true});
  dialog('Deleted projects',(body,close)=>{
    if(!rows.length)body.append(el('p',{},'Deleted projects appear here.'));
    for(const row of rows){
      body.append(el('div',{class:'deleted-row'},el('strong',{},row.name),button('Restore',()=>guarded(async()=>{await store.restore(row.id,row.revision);close();await home();})),
        button('Delete permanently',()=>dialog('Permanently delete '+row.name+'?',(confirm,end)=>{
          confirm.append(el('p',{},'This removes the saved project from this device.'),button('Keep project',end),button('Delete permanently',()=>guarded(async()=>{await store.purge(row.id,row.revision);end();close();await home();})));
        }))));
    }
  });
}
function moreMenu(){
  dialog('More',(body,close)=>{
    const on=advanced();
    body.append(
      button('Import project',()=>{close();showImport(p=>startSession(p,{mode:'Free Build'}),notify);}),
      button('Deleted projects',()=>{close();guarded(trash);}),
      el('h3',{class:'lab-more-heading'},'Grown-up tools'),
      el('p',{class:'lab-more-note'},on?'Grown-up tools are on: every block, the Debugger, the Timeline and layout settings.':'Turn on every block, the Debugger, the Timeline and layout settings.'),
      holdButton(on?'Hold to turn off':'Hold to turn on',HOLD_MS,()=>{
        close();prefs.advanced=!on;
        guarded(()=>store.setPrefs({advanced:!on}));
        home();
      },{'aria-label':on?'Hold to turn off Grown-up tools':'Hold to turn on Grown-up tools','data-grown-up-toggle':on?'on':'off'}));
  });
}
function drawRecent(container){
  const title=el('div',{class:'section-title'},el('h2',{},'My projects'));
  if(advanced())title.append(button('Import project',()=>showImport(p=>startSession(p,{mode:'Free Build'}),notify)));
  title.append(button('More',moreMenu,{'aria-label':'More options',class:'lab-more-button'}));
  container.replaceChildren(title);
  const all=new Map(library.map(row=>[row.id,row]));
  for(const s of memory.values())all.set(s.project.id,{id:s.project.id,name:s.project.name,revision:s.revision,meta:s.meta,updatedAt:Date.now(),unsaved:true});
  for(const row of [...all.values()].sort((a,b)=>b.updatedAt-a.updatedAt)){
    container.append(el('div',{class:'project-row'},button(row.name,()=>guarded(()=>openSaved(row.id)),{'aria-label':'Open '+row.name,class:'project-open'}),
      el('small',{},row.unsaved?'In this window':labels[row.meta.mode]||'Free Build'),button('Options',()=>projectDialog(row),{'aria-label':'Options for '+row.name})));
  }
  if(!all.size)container.append(el('p',{class:'empty-note'},'Your projects save by themselves. Choose Free Build to make one.'));
  if(advanced())container.append(button('Deleted projects',()=>guarded(trash),{class:'quiet'}));
}
async function home(focusProjects=false){
  screen='home';const token=++loadSerial;host.replaceChildren();window.scrollTo(0,0);
  const kid=!advanced(),next=nextChallenge();
  const newButton=button('Free Build',()=>{const name=availableName('My project');startSession(kid?kidStarter(name):newProject(name),{mode:'Free Build'});},{class:next?'secondary-action':'primary-action'});
  const start=el('div',{class:'home-actions'});
  if(next){
    const go=button('',()=>startActivity('Challenges',next),{class:'primary-action next-challenge','aria-label':'Next challenge: '+next.title,'data-next-challenge':next.id});
    go.append(el('span',{class:'next-label'},'▶ Next challenge'),el('span',{class:'next-title'},next.title+' '+starsFor(next.group)));
    start.append(go);
  }else start.append(el('p',{class:'all-done'},'🎉 You finished every challenge!'));
  start.append(newButton);
  const hero=el('section',{class:'home-hero'},el('div',{},el('h1',{},'Automation Lab'),el('p',{},'Build scripts. Run them on your playground.'),start),el('img',{src:'icon.svg',alt:'',width:112,height:112}));
  const menu=el('nav',{class:'home-sections','aria-label':'Explore Automation Lab'});
  for(const mode of Object.keys(catalogs)){
    if(mode==='Examples'&&kid)continue;
    const name=button('',()=>browse(mode),{'aria-label':labels[mode],class:'section-card'});
    name.append(el('span',{class:'section-icon','aria-hidden':true},icons[mode]),el('span',{},el('strong',{},labels[mode]),el('small',{},mode==='Challenges'?challenges.filter(c=>completed.has(key({mode,id:c.id}))).length+' of '+challenges.length+' complete':descriptions[mode])));menu.append(name);
  }
  const recent=el('section',{class:'recent-projects'});host.append(el('div',{class:'home-grid'},hero,recent,menu));drawRecent(recent);
  if(!kid)host.append(el('p',{class:'grown-up-note'},'Grown-up tools are on. Turn them off in More.'));
  await readLibrary();if(token===loadSerial&&screen==='home'){
    drawRecent(recent);
    if(focusProjects===true){const title=recent.querySelector('h2');title.tabIndex=-1;title.focus();title.scrollIntoView({block:'start'});}
  }
}
document.querySelector('#arcadeHome').onclick=async()=>{
  const sessions=new Set(memory.values());
  if(active)sessions.add(active);
  await Promise.all([...sessions].map(s=>save(s)));
  const unsaved=[...sessions].filter(s=>s.dirty||s.error);
  if(unsaved.length){
    dialog('Leave Automation Lab?',(body,close)=>{
      body.append(el('p',{},'These projects have edits saved only in this window.'));
      for(const s of unsaved)body.append(button('Export '+s.project.name,()=>showExport(s.project,notify)));
      body.append(button('Keep editing',close),button('Leave without saving',()=>{close();leaveStudio();window.ArcadeSave.goHome();}));
    });
    return;
  }
  leaveStudio();window.ArcadeSave.goHome();
};
window.addEventListener('pageshow',event=>{if(event.persisted&&active){studio=null;showSession(active,false);}});
window.addEventListener('pagehide',()=>{active?.checking?.abort();if(active?.dirty)save(active);studio?.dispose();});
async function init(){
  const [settings,progress]=await Promise.allSettled([store.getPrefs(),store.getProgress()]);
  if(settings.status==='fulfilled')prefs=settings.value;
  if(progress.status==='fulfilled')completed=new Set(progress.value);
  await home();
  await window.ArcadeSave.register({id:'automation-lab',title:'Automation Lab',version:1,
    meaningful:()=>!!durable,capture:()=>durable&&!active?.dirty&&!active?.error?{projectId:durable.id}:undefined,summary:()=>durable?.name||'',
    async restore(data){if(typeof data?.projectId!=='string')return false;try{await openSaved(data.projectId);return true;}catch(error){notify(error.message,true);return false;}},
    startFresh(){leaveStudio();durable=null;home();}
  });
}
init().catch(error=>notify(error.message,true));
