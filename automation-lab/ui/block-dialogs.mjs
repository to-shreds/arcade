import { blocks, candidates, categories, createBlock, triggers } from '../core/registry.mjs';
import { makeWorkflow, reidentify, validName } from '../core/model.mjs';
import { copy, identifier, initialValue } from '../core/values.mjs';
import { dialog } from './dom.mjs';
import { openPalette } from './palette.mjs';
import { applyDraft, checkDraft, draftRecord, rememberOnLeave } from './block-draft.mjs';
import { action, choice, expressionField, field, formDialog, nameInput, node, referenceControl } from './value-editor.mjs';
import { describeBlock, findBlock, findGroup, formatExpression, insertBlock, moveBlock, projectGroups, referencesTo } from './editor-tree.mjs';
import { blockText, categoryText, directions, kidPopular, kidTriggerSentence, readMove, triggerText, writeMove } from './kid.mjs';

const scopeNames = { 'this workflow':'this script', 'all workflows':'all scripts' };
const kidBooleans = { light:['On','Off'], setSwitch:['On','Off'], visible:['Show','Hide'] };
const blockTitle = (api, type) => api.kid ? blockText[type]?.label ?? blocks[type].label : blocks[type].label;

export function focusBlock(id) {
  queueMicrotask(() => {
    const block=document.querySelector('[data-edit-block="' + id + '"]');
    if(block){block.scrollIntoView({block:'nearest',behavior:'instant'});block.focus({preventScroll:true});}
  });
}
export function commitEdit(api, mutate) {
  if (api.running) throw new Error('Stop the project before editing blocks.');
  if (api.edit(mutate, {throwOnError:true}) === false) throw new Error('This change could not be applied.');
}
function addDraftEntities(draft, staged, original) {
  for (const key of ['variables','objects','workflows']) {
    const earlier = new Set(original[key].map(entity => entity.id));
    for (const item of staged[key]) if (!earlier.has(item.id)) draft[key].push(copy(item));
  }
}
function registerRecent(api, type) {
  const previous = api.ui.recentBlocks || [];
  api.ui.recentBlocks = [type, ...previous.filter(t => t !== type)].slice(0, 8);
}

export function quickDisplay(api, group, before = null) {
  const block = createBlock('display',api.project,identifier('b'));
  if (!block.args.target) { blockDialog(api,'display',{group,before}); return; }
  if (api.project.objects.find(o => o.id === block.args.target)?.type !== 'text') block.args.value = 0;
  registerRecent(api,block.type);
  commitEdit(api,p=>insertBlock(p,group,before,copy(block)));
  focusBlock(block.id);
}

function expectedValue(block, item, project) {
  if (item.key === 'value') {
    if (block.type === 'set') return project.variables.find(v => v.id === block.args.variable)?.type || 'any';
    if (block.type === 'display' && ['counter','number'].includes(project.objects.find(o => o.id === block.args.target)?.type)) return 'number';
  }
  return item.expected;
}
const inputKinds = { number:'A number', text:'Text', boolean:'Yes or no', selection:'Choose an option' };

export function blockDialog(api,type,{group,before=null,id=null,recovered=null}) {
  const staged = copy(api.project);
  if (recovered) {
    checkDraft(api.project,recovered);
    for(const key of ['variables','objects','workflows'])staged[key].push(...copy(recovered.additions[key]));
  }
  const block = recovered ? copy(recovered.block) : id ? findBlock(staged,id).block : createBlock(type,staged,identifier('b'));
  // A new Move or Go to square block most likely moves the character, not the first object.
  if (!id && !recovered && api.kid && ['move','position'].includes(type)) block.args.target = staged.objects.find(o => o.type === 'character')?.id ?? block.args.target;
  const def = blocks[type];
  const ancestors=findGroup(staged,group).ancestors;
  const loops=ancestors.map(id=>findBlock(staged,id).block.type).filter(t=>blocks[t].group==='Loops');
  const context={iteration:loops.length>0,item:loops.at(-1)==='each',anyButton:staged.workflows.find(w=>w.id===group.workflowId)?.trigger.type==='anyButton',
    kid:api.kid,features:api.features,booleans:api.kid?kidBooleans[type]??['Yes','No']:null};
  // Kid mode edits a simple Move by as a direction and a number of squares; unusual values keep the full editor.
  const arrows=api.kid&&type==='move'?readMove(block.args):null;
  const args = block.args;
  let valueEdited = Boolean(id || recovered);
  function fitTarget() {
    if (valueEdited || !['set','display'].includes(type)) return;
    const param = def.fields.find(f => f.key === 'value');
    const expected = expectedValue(block,param,staged);
    args.value = expected === 'any' ? copy(param.initial) : initialValue(expected);
  }
  fitTarget();
  function paintArrows(fields) {
    const pad=node('div','ed-direction-pad');pad.setAttribute('role','group');pad.setAttribute('aria-label','Which way?');
    for(const [dir,icon,name] of directions){
      const pick=action('',()=>{arrows.direction=dir;Object.assign(args,writeMove(dir,arrows.steps));paint(fields);
        queueMicrotask(()=>fields.querySelector('[data-direction="'+dir+'"]')?.focus({preventScroll:true}));},'ed-direction');
      pick.dataset.direction=dir;pick.setAttribute('aria-pressed',String(arrows.direction===dir));pick.setAttribute('aria-label',name);
      pick.append(node('span','ed-direction-icon',icon),node('span','',name));pad.append(pick);
    }
    fields.append(node('div','ed-field',node('span','ed-field-label','Which way?'),pad));
    fields.append(expressionField(staged,arrows.steps,'number','How many squares?',v=>{arrows.steps=v;Object.assign(args,writeMove(arrows.direction,v));},context));
  }
  function paint(fields) {
    fields.replaceChildren(node('p','ed-note',api.kid?blockText[type]?.help??def.description:def.description));
    for (const item of def.fields) {
      if (arrows && (item.key === 'x' || item.key === 'y')) { if (item.key === 'x') paintArrows(fields); continue; }
      if (item.key === 'choices' && type === 'ask' && args.kind !== 'selection') continue;
      if (item.kind === 'expression') {
        fields.append(expressionField(staged,args[item.key],expectedValue(block,item,staged),item.label,v=>{args[item.key]=v;if(item.key==='value')valueEdited=true;},context));
      } else if (item.kind === 'choice') {
        const options = item.choices.map(v => [v, type === 'ask' && item.key === 'kind' ? inputKinds[v] : type === 'stop' ? scopeNames[v] ?? v : v]);
        fields.append(field(item.label,choice(options,args[item.key],item.label,v=>{
          args[item.key] = v;
          if (type === 'ask') {
            if (v !== 'selection' && staged.variables.find(x=>x.id===args.variable)?.type!==v) {
              args.variable = staged.variables.find(x=>x.type===v)?.id || '';
            }
            if (['Enter a number','Enter some text','Yes or no?','Choose an option'].includes(args.question)) {
              args.question = {number:'Enter a number',text:'Enter some text',boolean:'Yes or no?',selection:'Choose an option'}[v];
            }
            paint(fields);
          }
        })));
      } else if (item.kind === 'name') {
        fields.append(nameInput(item.label,args[item.key],v=>{args[item.key]=v;}));
      } else {
        const types = type==='ask' && item.kind==='variable' && args.kind!=='selection' ? [args.kind] : item.types || [];
        const allowed = candidates({...item,types},staged);
        if (!allowed.some(v => v.id===args[item.key])) args[item.key]=allowed[0]?.id || '';
        const controls = referenceControl(staged,item.kind,types,args[item.key],item.label,v=>{
          args[item.key]=v;
          if (['set','display'].includes(type)) {
            fitTarget(); paint(fields);
            queueMicrotask(()=>fields.querySelector('select[aria-label="'+item.label+'"]')?.focus({preventScroll:true}));
          }
        },{features:api.features});
        fields.append(controls);
      }
    }
    if (block.elseIf) {
      const branches = node('section','ed-branch-list');
      for (const [i,branch] of block.elseIf.entries()) {
        const title = 'Otherwise if ' + (i+1);
        const editor = expressionField(staged,branch.when,'boolean',title,v=>branch.when=v,context);
        const tools = node('div','ed-row');
        const remove = action('Remove branch',()=>{block.elseIf.splice(i,1);paint(fields);});
        remove.disabled = branch.body.length>0;
        if (i>0) tools.append(action('Earlier branch',()=>{block.elseIf.splice(i,1);block.elseIf.splice(i-1,0,branch);paint(fields);}));
        tools.append(remove);
        editor.append(tools);
        if (remove.disabled) editor.append(node('p','ed-note','Move the blocks out of this branch to remove it.'));
        branches.append(editor);
      }
      const add = action('Add Otherwise if',()=>{
        block.elseIf.push({when:true,body:[]});paint(fields);
        fields.querySelector('.ed-branch-list .ed-expression:last-of-type select')?.focus();
      });
      add.disabled=block.elseIf.length>=32;
      branches.append(add);fields.append(branches);
    }
  }
  const record=()=>draftRecord(api.project,staged,block,group,before,id);
  const originalForm=record();
  let applied=false;
  const box=formDialog((id?'Edit ':'Add ')+blockTitle(api,type),'Save block',paint,close=>{
    const change=record();
    registerRecent(api,type);commitEdit(api,p=>applyDraft(p,change));applied=true;close();focusBlock(block.id);
  });
  rememberOnLeave(box,api.project,block.id,record,originalForm);
  if(recovered)box.addEventListener('close',()=>{
    api.refresh();if(applied||id)focusBlock(block.id);
  },{once:true});
}

export function library(api,group,before=null) {
  const loopDepth=findGroup(api.project,group).loopDepth;
  const recent=api.ui.recentBlocks||[],kid=api.kid,offered=api.features?.blocks;
  const common=kid?kidPopular:new Set(['display','set','change','if','repeat','wait','call','send']);
  // Kid mode offers a short list, plus anything this challenge needs or the project already uses.
  const available=Object.values(blocks).filter(d=>(!['break','continue'].includes(d.id)||loopDepth)&&(!offered||offered.has(d.id)));
  const items=available.map(d=>({id:d.id,label:kid?blockText[d.id].icon+' '+blockText[d.id].label:d.label,detail:kid?blockText[d.id].help:d.description,
    search:d.label,group:d.group,color:d.group,block:true,recent:recent.includes(d.id),common:common.has(d.id)}));
  const groupsShown=Object.keys(categories).filter(id=>available.some(d=>d.group===id));
  const cats=[{id:'common',label:kid?'⭐ Popular':'Popular'},...(recent.length&&!kid?[{id:'recent',label:'Recent'}]:[]),
    ...groupsShown.map(id=>({id,label:kid?categoryText[id]:categories[id]+' '+(id==='Workflows'?'Scripts':id)}))];
  openPalette({title:'Add a block',searchLabel:'Search blocks',categories:cats,items,initial:'common',categoryLabel:'Block category',
    onChoose(item){blockDialog(api,item.id,{group,before});},
    extras:api.ui.clipboard&&!kid?(body,close)=>{const error=node('p','ed-error');error.setAttribute('role','alert');body.append(action('Paste block',()=>{
      try{const b=reidentify(api.ui.clipboard);commitEdit(api,p=>insertBlock(p,group,before,b));close();focusBlock(b.id);}
      catch(problem){error.textContent=problem.message;}
    }),error);}:null});
}

export function moveDialog(api,id) {
  const source=findBlock(api.project,id);
  const groups=[...projectGroups(api.project)].filter(e=>!e.ancestors.includes(id));
  let index=groups.findIndex(e=>e.list===source.list);
  let before=source.list[source.index+1]?.id || '';
  formDialog('Move block','Move block',body=>{
    body.append(node('p','ed-note',describeBlock(source.block,api.project)));
    const position=node('div','');
    function paint() {
      const available=groups[index].list.filter(b=>b.id!==id);
      const options=[['','At the end'],...available.map(b=>[b.id,'Before '+describeBlock(b,api.project)])];
      position.replaceChildren(field('Position',choice(options,before,'Position',id=>{before=id;})));
    }
    const targets=groups.map((g,i)=>[String(i),g.label]);
    body.append(field('Destination group',choice(targets,String(index),'Destination group',v=>{index=Number(v);before='';paint();})),position);
    paint();
  },close=>{
    const dest=groups[index].group;
    commitEdit(api,p=>moveBlock(p,id,dest,before||null));close();api.selectWorkflow(dest.workflowId);focusBlock(id);
  });
}

export function triggerDescription(t, project) {
  const source=[...project.objects,...project.variables].find(x=>x.id===t.source)?.name || '';
  switch(t.type) {
    case 'button': return source + ' is pressed';
    case 'switch': case 'slider': case 'variable': return source + ' changes';
    case 'touch': return source + ' is touched';
    case 'timer': return source + ' finishes';
    case 'interval': return 'Every '+t.seconds+(t.seconds===1?' second':' seconds');
    case 'custom': return 'Event “'+t.name+'” arrives';
    default: return triggers[t.type].label;
  }
}
export function workflowDialog(api,existing) {
  const staged=copy(api.project);
  const w=existing?staged.workflows.find(w=>w.id===existing.id):makeWorkflow('Script '+(staged.workflows.length+1));
  formDialog(existing?'Edit script':'New script','Save script',body=>{
    const params=node('div','ed-fields');
    const triggerSelector=choice(Object.entries(triggers).map(([id,t])=>[id,t.label]),w.trigger.type,'Trigger',type=>{
      w.trigger={type};
      const spec=triggers[type];
      if(spec.object)w.trigger.source=staged.objects.find(o=>spec.object==='any'||o.type===spec.object)?.id || '';
      if(spec.variable)w.trigger.source=staged.variables[0]?.id || '';
      if(spec.seconds)w.trigger.seconds=1;
      if(spec.name)w.trigger.name='Signal';
      fillParams();
    });
    function fillParams() {
      params.replaceChildren();
      const t=w.trigger, d=triggers[t.type];
      if(d.object)params.append(referenceControl(staged,'object',d.object==='any'?[]:[d.object],t.source,'Trigger object',id=>t.source=id));
      if(d.variable)params.append(referenceControl(staged,'variable',[],t.source,'Trigger variable',id=>t.source=id));
      if(d.name)params.append(nameInput('Event name',t.name,v=>t.name=v));
      if(t.type==='anyButton')params.append(node('p','ed-note','Runs on every button press. Choose Pressed button name (This run) in a block to find out which button was pressed.'));
      if(d.seconds){
        const input=document.createElement('input');input.type='number';input.min='.001';input.max='86400';input.step='.001';input.required=true;input.value=t.seconds;
        input.addEventListener('input',()=>{t.seconds=input.valueAsNumber;});params.append(field('Interval in seconds',input));
      }
    }
    body.append(nameInput('Script name',w.name,v=>w.name=v),field('Trigger',triggerSelector),params);fillParams();
  },close=>{
    w.name=validName(w.name.trim());
    commitEdit(api,p=>{
      addDraftEntities(p,staged,api.project);
      if(existing){const flow=p.workflows.find(f=>f.id===existing.id);flow.name=w.name;flow.trigger=copy(w.trigger);}
      else p.workflows.push(copy(w));
    });
    close();api.selectWorkflow(w.id);
  });
}
export function workflowOptions(api,workflow) {
  dialog('Script options',(body,close)=>{
    const menu=node('div','ed-menu');
    if(api.kid){
      menu.append(action('Rename script',()=>{close();renameScript(api,workflow);}),action('Change when it starts',()=>{close();scriptDialog(api,workflow);}));
    }else menu.append(action('Rename or edit trigger',()=>{close();workflowDialog(api,workflow);}));
    const message=node('p','ed-error');message.setAttribute('role','alert');
    menu.append(action('Duplicate script',()=>{try {
      const w=copy(workflow);w.id=identifier('w');w.name=(w.name.slice(0,91)+' copy');w.blocks=w.blocks.map(reidentify);
      const sub={...api.project,workflows:[w]};
      for(const {list} of projectGroups(sub))for(const b of list)if(b.args.workflow===workflow.id)b.args.workflow=w.id;
      commitEdit(api,p=>p.workflows.push(w));close();api.selectWorkflow(w.id);
    }catch(error){message.textContent=error.message;} }));
    const uses=referencesTo(api.project,'workflow',workflow.id);
    const remove=action('Delete script',()=>{
      commitEdit(api,p=>p.workflows.splice(p.workflows.findIndex(w=>w.id===workflow.id),1));close();
      api.selectWorkflow(api.project.workflows.find(w=>w.id!==workflow.id)?.id);
    });
    remove.disabled=api.project.workflows.length===1||uses.length>0;
    menu.append(remove);
    if(uses.length)menu.append(node('p','ed-note','Used in '+uses.join(', ')+'. Change these first to delete this script.'));
    if(api.project.workflows.length===1)menu.append(node('p','ed-note','A project needs at least one script.'));
    body.append(menu,message);
  });
}

function renameScript(api,workflow) {
  let name=workflow.name;
  formDialog('Rename script','Save name',body=>{body.append(nameInput('Script name',name,v=>name=v));},close=>{
    const next=validName(name.trim());
    commitEdit(api,p=>{p.workflows.find(w=>w.id===workflow.id).name=next;});close();
  });
}

/** Kid mode: choose when a script starts from pictures, then which object. The name follows the sentence. */
export function scriptDialog(api,existing) {
  const staged=copy(api.project);
  const offered=api.features?.triggers;
  const original=existing?staged.workflows.find(w=>w.id===existing.id):null;
  const autoName=Boolean(original)&&original.name.trim().toLowerCase()===kidTriggerSentence(original.trigger,staged).toLowerCase();
  let trigger=original?copy(original.trigger):null;
  dialog(existing?'Change when this script starts':'New script',(body,close)=>{
    const host=node('div','ed-script-dialog');body.append(host);
    function save() {
      const sentence=kidTriggerSentence(trigger,staged);
      let created=null;
      commitEdit(api,p=>{
        addDraftEntities(p,staged,api.project);
        if(existing){const flow=p.workflows.find(f=>f.id===existing.id);flow.trigger=copy(trigger);if(autoName)flow.name=sentence.slice(0,100);}
        else{created=makeWorkflow(sentence.slice(0,100),copy(trigger));p.workflows.push(created);}
      });
      close();
      const id=existing?.id??created?.id;
      if(id){api.selectWorkflow(id);queueMicrotask(()=>document.querySelector('[data-workflow-track="'+id+'"]')?.scrollIntoView({block:'nearest'}));}
    }
    function choose(type) {
      const spec=triggers[type];
      trigger=existing&&existing.trigger.type===type?copy(existing.trigger):{type};
      if(spec.object&&!trigger.source)trigger.source=staged.objects.find(o=>spec.object==='any'||o.type===spec.object)?.id||'';
      if(spec.variable&&!trigger.source)trigger.source=staged.variables[0]?.id||'';
      if(spec.seconds&&!trigger.seconds)trigger.seconds=1;
      if(spec.name&&!trigger.name)trigger.name='Signal';
      if(!spec.object&&!spec.variable&&!spec.seconds&&!spec.name){save();return;}
      details();
    }
    function tiles() {
      host.replaceChildren(node('p','ed-note','When should this script start?'));
      const grid=node('div','lab-palette-grid ed-trigger-tiles');
      for(const type of Object.keys(triggers)){
        if(offered&&!offered.has(type)&&existing?.trigger.type!==type)continue;
        const tile=action('',()=>choose(type),'lab-palette-tile');
        tile.dataset.trigger=type;tile.setAttribute('aria-label',triggerText[type].label);
        if(trigger?.type===type)tile.setAttribute('aria-current','true');
        tile.append(node('span','lab-palette-name',triggerText[type].icon+' '+triggerText[type].label));
        grid.append(tile);
      }
      host.append(grid);
      queueMicrotask(()=>grid.querySelector('[aria-current]')?.focus({preventScroll:true}));
    }
    function details() {
      const spec=triggers[trigger.type];
      host.replaceChildren(node('p','ed-note',triggerText[trigger.type].icon+' '+triggerText[trigger.type].label));
      const form=node('form','ed-form'),fields=node('div','ed-fields'),error=node('p','ed-error');error.setAttribute('role','alert');
      if(spec.object)fields.append(referenceControl(staged,'object',spec.object==='any'?[]:[spec.object],trigger.source,'Which one?',id=>trigger.source=id));
      if(spec.variable)fields.append(referenceControl(staged,'variable',[],trigger.source,'Which variable?',id=>trigger.source=id));
      if(spec.name)fields.append(nameInput('Message name',trigger.name,v=>trigger.name=v),node('p','ed-note','Use a Send message block with the same name to start this script.'));
      if(spec.seconds){
        const input=document.createElement('input');input.type='number';input.min='.001';input.max='86400';input.step='any';input.required=true;input.value=trigger.seconds;
        input.addEventListener('input',()=>{trigger.seconds=input.valueAsNumber;});fields.append(field('How many seconds?',input));
      }
      const submit=node('button','ed-primary','Save script');submit.type='submit';
      form.append(fields,error,node('div','ed-form-actions',action('Back',tiles),submit));
      form.addEventListener('submit',event=>{
        event.preventDefault();
        try{
          if((spec.object||spec.variable)&&!trigger.source)throw new Error('Choose one first.');
          if(spec.name)trigger.name=validName(trigger.name.trim());
          save();
        }catch(problem){error.textContent=problem.message;}
      });
      host.append(form);
      queueMicrotask(()=>fields.querySelector('select,input')?.focus({preventScroll:true}));
    }
    tiles();
  });
}
