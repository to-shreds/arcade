import { blocks, candidates, categories, createBlock, triggers } from '../core/registry.mjs';
import { makeWorkflow, reidentify, validName } from '../core/model.mjs';
import { copy, identifier, initialValue } from '../core/values.mjs';
import { dialog } from './dom.mjs';
import { applyDraft, checkDraft, draftRecord, rememberOnLeave } from './block-draft.mjs';
import { action, choice, expressionField, field, formDialog, nameInput, node, referenceControl } from './value-editor.mjs';
import { describeBlock, findBlock, findGroup, formatExpression, insertBlock, moveBlock, projectGroups, referencesTo } from './editor-tree.mjs';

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
  const def = blocks[type];
  const ancestors=findGroup(staged,group).ancestors;
  const loops=ancestors.map(id=>findBlock(staged,id).block.type).filter(t=>blocks[t].group==='Loops');
  const context={iteration:loops.length>0,item:loops.at(-1)==='each'};
  const args = block.args;
  let valueEdited = Boolean(id || recovered);
  function fitTarget() {
    if (valueEdited || !['set','display'].includes(type)) return;
    const param = def.fields.find(f => f.key === 'value');
    const expected = expectedValue(block,param,staged);
    args.value = expected === 'any' ? copy(param.initial) : initialValue(expected);
  }
  fitTarget();
  function paint(fields) {
    fields.replaceChildren(node('p','ed-note',def.description));
    for (const item of def.fields) {
      if (item.key === 'choices' && type === 'ask' && args.kind !== 'selection') continue;
      if (item.kind === 'expression') {
        fields.append(expressionField(staged,args[item.key],expectedValue(block,item,staged),item.label,v=>{args[item.key]=v;if(item.key==='value')valueEdited=true;},context));
      } else if (item.kind === 'choice') {
        const options = item.choices.map(v => [v, type === 'ask' && item.key === 'kind' ? inputKinds[v] : v]);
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
        });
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
  const box=formDialog((id?'Edit ':'Add ')+def.label,'Save block',paint,close=>{
    const change=record();
    registerRecent(api,type);commitEdit(api,p=>applyDraft(p,change));applied=true;close();focusBlock(block.id);
  });
  rememberOnLeave(box,api.project,block.id,record,originalForm);
  if(recovered)box.addEventListener('close',()=>{
    api.refresh();if(applied||id)focusBlock(block.id);
  },{once:true});
}

export function library(api,group,before=null) {
  const loopDepth = findGroup(api.project,group).loopDepth;
  dialog('Add a block',(body,close)=>{
    const search = document.createElement('input');search.type='search';search.placeholder='Search blocks';
    search.autofocus=Boolean(document.activeElement?.matches(':focus-visible'));
    const results = node('div','ed-library');
    const recent=api.ui.recentBlocks || [];
    let selectedGroup='all';
    const filters=[['all','All categories'],...Object.keys(categories).map(g=>[g,g])];
    if(recent.length)filters.splice(1,0,['recent','Recently used']);
    const category=choice(filters,selectedGroup,'Block category',v=>{selectedGroup=v;paint();});
    body.append(node('div','ed-library-filters',field('Search blocks',search),field('Category',category)));
    const error=node('p','ed-error');error.setAttribute('role','alert');body.append(error);
    if(api.ui.clipboard)body.append(action('Paste block',()=>{
      try {const b=reidentify(api.ui.clipboard);commitEdit(api,p=>insertBlock(p,group,before,b));close();focusBlock(b.id);}
      catch (problem){error.textContent=problem.message;}
    }));
    body.append(results);
    const openGroups = new Set(['Output']);
    function paint() {
      results.replaceChildren();
      const query=search.value.trim().toLocaleLowerCase();
      const groups=new Map();
      const defs=selectedGroup==='recent'?recent.map(t=>blocks[t]).filter(Boolean):Object.values(blocks);
      for(const def of defs) {
        if(selectedGroup!=='all'&&selectedGroup!=='recent'&&def.group!==selectedGroup)continue;
        if((def.id==='break'||def.id==='continue')&&!loopDepth)continue;
        if(query&&!(def.label+' '+def.group+' '+def.description).toLocaleLowerCase().includes(query))continue;
        if(!groups.has(def.group))groups.set(def.group,[]);
        groups.get(def.group).push(def);
      }
      if(!groups.size)results.append(node('p','ed-note','No matching blocks. Try a shorter search.'));
      for(const [groupName,defs] of groups) {
        const details=node('details','ed-library-group');
        details.dataset.category=groupName;
        const summary=node('summary','',categories[groupName]+'  '+groupName);
        details.open=Boolean(query)||selectedGroup!=='all'||openGroups.has(groupName);
        details.addEventListener('toggle',()=>{if(!query&&selectedGroup==='all'){if(details.open)openGroups.add(groupName);else openGroups.delete(groupName);}});
        details.append(summary);
        for(const def of defs) {
          const option=action('',()=>{close();blockDialog(api,def.id,{group,before});},'ed-library-option');
          option.setAttribute('aria-label',def.label);option.dataset.libraryBlock=def.id;
          option.append(node('strong','',def.label),node('small','',def.description));
          details.append(option);
        }
        results.append(details);
      }
    }
    search.addEventListener('input',paint);paint();
  });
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
  const w=existing?staged.workflows.find(w=>w.id===existing.id):makeWorkflow('Workflow '+(staged.workflows.length+1));
  formDialog(existing?'Edit workflow':'New workflow','Save workflow',body=>{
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
      if(d.seconds){
        const input=document.createElement('input');input.type='number';input.min='.001';input.max='86400';input.step='.001';input.required=true;input.value=t.seconds;
        input.addEventListener('input',()=>{t.seconds=input.valueAsNumber;});params.append(field('Interval in seconds',input));
      }
    }
    body.append(nameInput('Workflow name',w.name,v=>w.name=v),field('Trigger',triggerSelector),params);fillParams();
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
  dialog('Workflow options',(body,close)=>{
    const menu=node('div','ed-menu');
    menu.append(action('Rename or edit trigger',()=>{close();workflowDialog(api,workflow);}));
    const message=node('p','ed-error');message.setAttribute('role','alert');
    menu.append(action('Duplicate workflow',()=>{try {
      const w=copy(workflow);w.id=identifier('w');w.name=(w.name.slice(0,91)+' copy');w.blocks=w.blocks.map(reidentify);
      const sub={...api.project,workflows:[w]};
      for(const {list} of projectGroups(sub))for(const b of list)if(b.args.workflow===workflow.id)b.args.workflow=w.id;
      commitEdit(api,p=>p.workflows.push(w));close();api.selectWorkflow(w.id);
    }catch(error){message.textContent=error.message;} }));
    const uses=referencesTo(api.project,'workflow',workflow.id);
    const remove=action('Delete workflow',()=>{
      commitEdit(api,p=>p.workflows.splice(p.workflows.findIndex(w=>w.id===workflow.id),1));close();
      api.selectWorkflow(api.project.workflows.find(w=>w.id!==workflow.id)?.id);
    });
    remove.disabled=api.project.workflows.length===1||uses.length>0;
    menu.append(remove);
    if(uses.length)menu.append(node('p','ed-note','Used in '+uses.join(', ')+'. Change these references to delete this workflow.'));
    if(api.project.workflows.length===1)menu.append(node('p','ed-note','A project needs one workflow.'));
    body.append(menu,message);
  });
}
