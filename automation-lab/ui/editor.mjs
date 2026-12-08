import { blocks, categories } from '../core/registry.mjs';
import { reidentify, walk } from '../core/model.mjs';
import { copy, display, kinds } from '../core/values.mjs';
import { dialog } from './dom.mjs';
import { forgetDraft, localDrafts } from './block-draft.mjs';
import { action, choice, node, variableForm } from './value-editor.mjs';
import { quickNotation } from './quick-value.mjs';
import { globalVariables } from '../core/globals.mjs';
import { childGroups, describeBlock, findBlock, formatExpression, insertBlock, moveBlock, referencesTo, rootGroup } from './editor-tree.mjs';
import { blockDialog, commitEdit, focusBlock, library, moveDialog, quickDisplay, scriptDialog, triggerDescription, workflowDialog, workflowOptions } from './block-dialogs.mjs';
import { blockText, kidTriggerSentence, triggerText } from './kid.mjs';

function actionsDialog(api,id) {
  const found=findBlock(api.project,id),{block,index,list,group}=found;
  const after=list[index+1]?.id || null;
  const kid=api.kid;
  dialog(kid?'Block options':'Block actions',(body,close)=>{
    const menu=node('div','ed-menu');
    body.append(node('p','ed-note',describeBlock(block,api.project,{kid})),menu);
    const error=node('p','ed-error');error.setAttribute('role','alert');body.append(error);
    // Kid mode keeps the few commands a child needs, each with a picture.
    function command(label,run,enabled=true,icon='') {
      const item=action(label,()=>{ try {run();} catch(problem){error.textContent=problem.message;} });
      if(kid&&icon){item.replaceChildren(node('span','ed-menu-icon',icon),node('span','',label));item.setAttribute('aria-label',label);}
      item.disabled=!enabled;menu.append(item);
    }
    function relocate(dest,before) {commitEdit(api,p=>moveBlock(p,id,dest,before));close();focusBlock(id);}
    command('Move up',()=>relocate(group,list[index-1].id),index>0,'⬆️');
    command('Move down',()=>relocate(group,list[index+2]?.id||null),index<list.length-1,'⬇️');
    const previous=list[index-1];
    if(previous?.body)command(kid?'Put inside the block above':'Move inside previous block',()=>relocate({workflowId:group.workflowId,ownerId:previous.id,slot:'body'},null),true,'📥');
    if(group.ownerId)command(kid?'Take out of this group':'Move out of group',()=>{
      const parent=findBlock(api.project,group.ownerId);relocate(parent.group,parent.list[parent.index+1]?.id||null);
    },true,'📤');
    if(!kid){
      command('Move to…',()=>{close();moveDialog(api,id);});
      command('Insert before',()=>{close();library(api,group,id);});
      command('Insert after',()=>{close();library(api,group,after);});
    }
    command('Duplicate block',()=>{
      const clone=reidentify(block);
      commitEdit(api,p=>insertBlock(p,group,after,clone));close();focusBlock(clone.id);
    },true,'📄');
    if(!kid)command('Copy block',()=>{
      api.ui.clipboard=copy(block);close();api.refresh();api.notify('Copied '+blocks[block.type].label+'. Choose an insertion point to paste.');focusBlock(id);
    });
    command('Delete block',()=>{
      commitEdit(api,p=>{const current=findBlock(p,id);current.list.splice(current.index,1);});
      close();
      const next=after||list[index-1]?.id||group.ownerId;
      if(next)focusBlock(next);else queueMicrotask(()=>document.querySelector('[data-add-root]')?.focus({preventScroll:true}));
    },true,'🗑️');
  });
}
function dropTarget(element,api,group,before) {
  element.addEventListener('dragover',event=>{
    if(api.running||!api.ui.draggingBlock||!event.dataTransfer.types.includes('application/x-automation-block'))return;
    event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='move';
    element.classList.add('ed-drop-target');
  });
  element.addEventListener('dragleave',()=>element.classList.remove('ed-drop-target'));
  element.addEventListener('drop',event=>{
    element.classList.remove('ed-drop-target');
    const id=api.ui.draggingBlock;
    if(!id||api.running||event.dataTransfer.getData('application/x-automation-block')!==id)return;
    event.preventDefault();event.stopPropagation();api.ui.draggingBlock=null;
    try {commitEdit(api,p=>moveBlock(p,id,group,before));focusBlock(id);}
    catch(error){api.notify(error.message);}
  });
}

function renderGroup(api,list,group,depth,expanded,groupLabel) {
  const section=node('div','ed-group');
  if(depth>=4)section.classList.add('ed-deep');
  const folded=api.ui.collapsedBlocks,kid=api.kid;
  if(kid&&depth===0&&!list.length&&!api.running)section.append(node('p','ed-tip','Tap + Add block to tell the computer what to do.'));
  for(const [index,b] of list.entries()){
    const d=blocks[b.type],summary=describeBlock(b,api.project,{kid});
    const item=node('div','ed-block');
    item.dataset.blockId=b.id;item.dataset.blockType=b.type;item.dataset.category=d.group;
    if(api.location?.blockId===b.id){item.classList.add('is-current');item.setAttribute('aria-current','step');}
    const bar=node('div','ed-block-bar');
    const edit=action('',()=>{
      if(api.running) {
        dialog(d.label,(body,close)=>{
          body.append(node('p','',summary),node('p','ed-note',d.description),node('p','ed-note','Stop the project to edit this instruction.'),action('Done',close));
        });
      }else blockDialog(api,b.type,{group,id:b.id});
    },'ed-block-edit');
    edit.dataset.editBlock=b.id;edit.setAttribute('aria-label',summary);
    const sequenceNumber=node('span','ed-sequence-number',String(index+1));
    sequenceNumber.setAttribute('aria-hidden','true');
    const icon=node('span','ed-block-icon',kid?blockText[b.type]?.icon??categories[d.group]:categories[d.group]);icon.setAttribute('aria-hidden','true');
    edit.append(sequenceNumber,icon,node('span','ed-summary',summary));
    bar.append(edit);
    const collapsed=Boolean(b.body&&folded.has(b.id)&&!expanded.has(b.id));
    if(b.body){
      const fold=action(collapsed?'▸':'▾',()=>{
        if(collapsed)folded.delete(b.id);else folded.add(b.id);
        if(api.ui.revealBlock)api.ui.revealBlock=null;
        api.refresh();queueMicrotask(()=>document.querySelector('[data-fold-block="'+b.id+'"]')?.focus({preventScroll:true}));
      },'ed-fold');
      fold.dataset.foldBlock=b.id;fold.setAttribute('aria-label',(collapsed?'Expand ':'Collapse ')+d.label);
      fold.setAttribute('aria-expanded',String(!collapsed));bar.append(fold);
    }
    if(!api.running) {
      const options=action('⋯',()=>actionsDialog(api,b.id),'ed-more');
      options.dataset.blockActions=b.id;options.setAttribute('aria-label','Actions for '+summary);bar.append(options);
      edit.draggable=true;
      edit.addEventListener('dragstart',event=>{api.ui.draggingBlock=b.id;event.dataTransfer.setData('application/x-automation-block',b.id);event.dataTransfer.effectAllowed='move';});
      edit.addEventListener('dragend',()=>{api.ui.draggingBlock=null;});
      dropTarget(bar,api,group,b.id);
    }
    item.append(bar);
    if(api.runtime?.error?.blockId===b.id){
      item.classList.add('ed-block-error');
      item.append(node('p','ed-inline-error','Fix this block: '+api.runtime.error.message));
    }
    if(b.body&&!collapsed){
      for(const child of childGroups(b)) {
        const nest=node('div','ed-nest');
        const childGroup={workflowId:group.workflowId,ownerId:b.id,slot:child.slot};
        if(depth>=4)nest.classList.add('ed-deep');
        if(b.type==='if'){
          let label=child.label;
          if(child.slot.startsWith('elseIf:'))label='Otherwise if '+formatExpression(b.elseIf[Number(child.slot.slice(7))].when,api.project);
          nest.append(node('div','ed-branch-caption',label));
        }
        nest.append(renderGroup(api,child.list,childGroup,depth+1,expanded,groupLabel+' › '+(index+1)+'. '+d.label+' › '+child.label));item.append(nest);
      }
      item.append(node('div','ed-group-end',b.type==='if'?'End If':'End '+d.label));
    }
    section.append(item);
  }
  if(!api.running){
    const tail=node('div',depth===0?'ed-tail ed-root-tail':'ed-tail');
    if(depth===0&&!kid) {
      const quick=action('Add Display',()=>{try{quickDisplay(api,group);}catch(error){api.notify(error.message);}},'ed-quick');
      quick.dataset.addDisplay='';tail.append(quick);
    }
    const add=action(kid?'+ Add block':'Add block',()=>library(api,group),'ed-add-block');
    if(kid)add.setAttribute('aria-label','Add block');
    if(group.ownerId){add.dataset.addTo=group.ownerId;add.dataset.branch=group.slot;}
    else add.dataset.addRoot='';
    if(depth>0)add.setAttribute('aria-label','Add block to '+groupLabel);
    tail.append(add);
    if(api.ui.clipboard&&!kid){
      const paste=action('Paste',()=>{
        try{const clone=reidentify(api.ui.clipboard);commitEdit(api,p=>insertBlock(p,group,null,clone));focusBlock(clone.id);}
        catch(error){api.notify(error.message);}
      });
      paste.setAttribute('aria-label','Paste block at end of group');tail.append(paste);
    }
    dropTarget(tail,api,group,null);section.append(tail);
  }
  return section;
}

export function renderWorkflow(container,api) {
  const project=api.project;
  const flow=project.workflows.find(w=>w.id===api.workflowId)||project.workflows[0];
  if(!(api.ui.collapsedBlocks instanceof Set))api.ui.collapsedBlocks=new Set();
  const editor=node('div','ed-workflow');
  const selector=choice(project.workflows.map(w=>[w.id,w.name]),flow.id,'Script',id=>api.selectWorkflow(id));
  const header=node('div','ed-toolbar',selector);
  if(!api.running){
    const create=action('+ Script',()=>workflowDialog(api,null));create.setAttribute('aria-label','New script');
    const manage=action('Options',()=>workflowOptions(api,flow));manage.setAttribute('aria-label','Script options');
    header.append(create,manage);
  }
  const triggerLine=node('div','ed-trigger');
  const prefix=flow.trigger.type==='interval'||flow.trigger.type==='manual'?'':'When ';
  triggerLine.append(node('span','ed-trigger-text',prefix+triggerDescription(flow.trigger,project)));
  if(!api.running){const triggerEdit=action('Edit',()=>workflowDialog(api,flow));triggerEdit.setAttribute('aria-label','Edit trigger');triggerLine.append(triggerEdit);}
  const expanded=new Set();
  const reveal=api.ui.revealBlock || (api.running?api.location?.blockId:null);
  if(reveal)try {for(const id of findBlock(project,reveal).ancestors)expanded.add(id);}catch{}
  editor.append(header);
  if(!api.running)for(const record of localDrafts(project.id)){
    const title=blocks[record.block.type]?.label || 'block';
    const resume=action('Resume edit',()=>{
      try{
        blockDialog(api,record.block.type,{group:record.group,id:record.id,before:record.before,recovered:record});
      }catch(error){api.notify(error.message);}
    });
    const discard=action('Discard edit',()=>{forgetDraft(project.id,record.block.id);api.refresh();});
    editor.append(node('div','ed-draft',node('span','','Unfinished '+title+' edit'),resume,discard));
  }
  editor.append(triggerLine,renderGroup(api,flow.blocks,rootGroup(flow.id),0,expanded,flow.name));
  container.replaceChildren(editor);
}

// Reuse the real block editor for each track; edits share one undo/save history.
export function renderTracks(container,api) {
  const project=api.project;
  if(!(api.ui.collapsedBlocks instanceof Set))api.ui.collapsedBlocks=new Set();
  const prior=container.querySelector('.ed-tracks-scroll')?.scrollLeft??0;
  const root=node('div','ed-tracks'),head=node('div','ed-tracks-header');
  head.append(node('p','','All scripts · edit any column. Swipe sideways for more.'));
  if(!api.running){const create=action('+ Script',()=>workflowDialog(api,null),'ed-primary');create.setAttribute('aria-label','New script');head.append(create);}
  root.append(head);
  const scroll=node('div','ed-tracks-scroll'),grid=node('div','ed-track-grid');
  scroll.tabIndex=0;scroll.setAttribute('aria-label','Script tracks');
  const expanded=new Set();
  const reveal=api.ui.revealBlock||api.location?.blockId;
  if(reveal)try{for(const id of findBlock(project,reveal).ancestors)expanded.add(id);}catch{}
  for(const flow of project.workflows){
    const column=node('section','ed-track-column');column.dataset.workflowTrack=flow.id;
    const header=node('header','',node('h3','',flow.name));
    if(!api.running){const opts=action('⋯',()=>workflowOptions(api,flow));opts.setAttribute('aria-label','Options for '+flow.name);header.append(opts);}
    const prefix=['manual','interval'].includes(flow.trigger.type)?'':'When ';
    const trigger=node('div','ed-trigger',node('span','ed-trigger-text',prefix+triggerDescription(flow.trigger,project)));
    if(!api.running){const edit=action('Edit',()=>workflowDialog(api,flow));edit.setAttribute('aria-label','Edit trigger for '+flow.name);trigger.append(edit);}
    const connections=new Set();
    walk(flow.blocks,b=>{
      const a=b.args;
      if(b.type==='call'){const w=project.workflows.find(w=>w.id===a.workflow);if(w)connections.add('Calls '+w.name);}
      if(b.type==='send')for(const w of project.workflows)if(w.trigger.type==='custom'&&w.trigger.name===a.name)connections.add('Message '+a.name+' → '+w.name);
      if(a.variable&&['set','change','resetVar','ask','listAdd','listClear','listReplace','listRemove'].includes(b.type)){
        const v=project.variables.find(v=>v.id===a.variable);
        if(v)for(const w of project.workflows)if(w.trigger.type==='variable'&&w.trigger.source===v.id)connections.add('%'+v.name+' changes → '+w.name);
      }
    });
    column.append(header,trigger);
    if(connections.size)column.append(node('div','ed-connection','May trigger: '+[...connections].join(' · ')));
    column.append(renderGroup(api,flow.blocks,rootGroup(flow.id),0,expanded,flow.name));grid.append(column);
  }
  scroll.append(grid);root.append(scroll);container.replaceChildren(root);scroll.scrollLeft=prior;
}

// Kid mode: every script as a card that starts with its own “When”, top to bottom.
export function renderScripts(container,api) {
  const project=api.project;
  if(!(api.ui.collapsedBlocks instanceof Set))api.ui.collapsedBlocks=new Set();
  const root=node('div','ed-scripts');
  const expanded=new Set();
  const reveal=api.ui.revealBlock||api.location?.blockId;
  if(reveal)try{for(const id of findBlock(project,reveal).ancestors)expanded.add(id);}catch{}
  if(!api.running)for(const record of localDrafts(project.id)){
    const title=blocks[record.block.type]?.label || 'block';
    const resume=action('Resume edit',()=>{
      try{blockDialog(api,record.block.type,{group:record.group,id:record.id,before:record.before,recovered:record});}
      catch(error){api.notify(error.message);}
    });
    const discard=action('Discard edit',()=>{forgetDraft(project.id,record.block.id);api.refresh();});
    root.append(node('div','ed-draft',node('span','','Unfinished '+title+' edit'),resume,discard));
  }
  for(const flow of project.workflows){
    const card=node('section','ed-script-card');card.dataset.workflowTrack=flow.id;
    const sentence=kidTriggerSentence(flow.trigger,project);
    const hat=action('',()=>{if(!api.running)scriptDialog(api,flow);},'ed-script-hat');
    hat.append(node('span','ed-hat-icon',triggerText[flow.trigger.type]?.icon||'▶️'),node('span','ed-hat-text',sentence));
    hat.setAttribute('aria-label',api.running?sentence:'Change when: '+sentence);hat.disabled=api.running;
    const head=node('header','ed-script-head',hat);
    if(!api.running){const options=action('⋯',()=>workflowOptions(api,flow),'ed-more');options.setAttribute('aria-label','Options for '+flow.name);head.append(options);}
    card.append(head);
    // A custom name helps; “Main”, “Start” or a repeat of the sentence does not.
    if(![sentence.toLowerCase(),'main','start'].includes(flow.name.trim().toLowerCase()))card.append(node('p','ed-script-name',flow.name));
    card.append(renderGroup(api,flow.blocks,rootGroup(flow.id),0,expanded,flow.name));
    root.append(card);
  }
  if(!api.running){const add=action('+ New script',()=>scriptDialog(api,null),'ed-new-script');add.setAttribute('aria-label','New script');root.append(add);}
  container.replaceChildren(root);
}

export function renderVariables(container,api) {
  const project=api.project;
  const panel=node('div','ed-variables');
  const live=api.runtime?.state?.variables;
  const changed=new Set((api.runtime?.trace?.entries||[]).slice(-12).filter(e=>e.kind==='variable'&&e.changed).map(e=>e.target));
  if(!api.running)panel.append(action('Add variable',()=>{
    variableForm(project,null,kinds,variable=>commitEdit(api,p=>p.variables.push(copy(variable))));
  },'ed-primary'));
  panel.append(node('p','ed-note','Variables store values. Type %Name in a block value to use a variable, or %{My score} for a name with spaces. You can still choose a variable from the list.'));
  for(const v of project.variables) {
    const row=node('section','ed-variable');
    row.dataset.variableId=v.id;
    if(changed.has(v.id))row.classList.add('is-changed');
    const title=node('div','ed-variable-title',node('strong','',v.name),node('span','ed-type',v.type),node('small','ed-recent-change','Recently changed'));
    const current=node('output','ed-variable-value',display(live&&Object.hasOwn(live,v.id)?live[v.id]:v.initial));
    current.dataset.variableValue=v.id;current.setAttribute('aria-label',v.name+' current value');
    row.append(title,node('small','ed-shortcut',quickNotation(v.name)),current,node('small','ed-note','Starting value · '+display(v.initial)));
    if(!api.running){
      const actions=node('div','ed-row');
      const edit=action('Edit variable',()=>{
        const uses=referencesTo(project,'variable',v.id);
        variableForm(project,v,kinds,updated=>commitEdit(api,p=>{
          p.variables[p.variables.findIndex(item=>item.id===v.id)]=copy(updated);
        }),uses);
      });
      edit.setAttribute('aria-label','Edit '+v.name);
      const remove=action('Delete',()=>{
        const uses=referencesTo(project,'variable',v.id);
        dialog('Delete '+v.name,(body,close)=>{
          if(uses.length){
            body.append(node('p','','Change these references before deleting '+v.name+'.'),node('ul','',...uses.map(use=>node('li','',use))),action('Done',close));
          }else{
            body.append(node('p','','Remove this variable from the project?'),action('Cancel',close),action('Delete variable',()=>{
              commitEdit(api,p=>p.variables.splice(p.variables.findIndex(item=>item.id===v.id),1));close();
            }));
          }
        });
      });
      remove.setAttribute('aria-label','Delete '+v.name);actions.append(edit,remove);row.append(actions);
    }
    panel.append(row);
  }
  const builtins=node('details','ed-builtins',node('summary','','Built-in variables (read-only)'));
  for(const v of globalVariables)builtins.append(node('div','ed-builtin-row',node('strong','ed-shortcut','%'+v.name),node('span','ed-note',v.label)));
  panel.append(builtins);
  container.replaceChildren(panel);
}
