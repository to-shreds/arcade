import { copy, ensure, limits } from '../core/values.mjs';
import { validateProject } from '../core/model.mjs';
import { findBlock, insertBlock } from './editor-tree.mjs';

const key = id => 'arcade.automation-lab.block-drafts.v1.' + id;
const collections = ['objects','variables','workflows'];
function read(projectId) {
  try {
    const raw=sessionStorage.getItem(key(projectId));
    if (!raw || raw.length > limits.bytes * 4) return [];
    const data=JSON.parse(raw);
    return Array.isArray(data) ? data.filter(r=>r && r.version===1 && typeof r.block?.id==='string' && typeof r.block?.type==='string') : [];
  } catch { return []; }
}
export function localDrafts(projectId) { return read(projectId); }
function write(id, records) {
  try {
    if (records.length) sessionStorage.setItem(key(id),JSON.stringify(records));
    else sessionStorage.removeItem(key(id));
  } catch { /* Project saving and the current form stay available when session storage is denied. */ }
}
export function forgetDraft(projectId, blockId) {
  const records=read(projectId);
  if(records.some(r=>r.block.id===blockId))write(projectId,records.filter(r=>r.block.id!==blockId));
}

export function draftRecord(original, staged, block, group, before, id) {
  const additions = {};
  for(const collection of collections) {
    const existing = new Set(original[collection].map(item=>item.id));
    additions[collection]=staged[collection].filter(item=>!existing.has(item.id));
  }
  return {
    version:1, projectId:original.id, group:copy(group), before, id,
    base:id ? JSON.stringify(findBlock(original,id).block) : null,
    block:copy(block), additions:copy(additions)
  };
}

/** Amend only the block and supporting entities from the form. Other project edits survive. */
export function applyDraft(project, record) {
  ensure(record.projectId===project.id && record.version===1, 'This edit belongs to a different project.');
  for(const collection of collections) {
    const additions=record.additions?.[collection];
    ensure(Array.isArray(additions),'The saved edit is damaged.');
    project[collection].push(...copy(additions));
  }
  if(record.id!==null) {
    const previous=findBlock(project,record.id);
    ensure(previous.block.id===record.block.id && JSON.stringify(previous.block)===record.base, 'This block changed after the form was opened. Close the old edit to keep its newer version.');
    previous.list[previous.index]=copy(record.block);
  }else insertBlock(project,record.group,record.before,copy(record.block));
}

export function checkDraft(project,record) {
  const preview=copy(project);
  applyDraft(preview,record);
  validateProject(preview);
}

/** Unfinished parameter forms belong to the current tab and never replace the durable project. */
export function rememberOnLeave(box, project, blockId, currentRecord, originalForm) {
  const signature = record => JSON.stringify([record.block,record.additions]);
  const original = signature(originalForm);
  function remember() {
    if(!box.open)return;
    try{
      const record=currentRecord();
      if(signature(record)===original)return;
      checkDraft(project,record);
      const records=read(project.id).filter(r=>r.block.id!==blockId);
      write(project.id,[...records,record]);
    }catch{ /* A partially entered or invalid field cannot replace a recoverable valid draft. */ }
  }
  const hide=()=>{if(document.hidden)remember();};
  let leaving=false;
  const leave=()=>{remember();leaving=true;if(box.open)box.close();};
  window.addEventListener('pagehide',leave);
  document.addEventListener('visibilitychange',hide);
  box.addEventListener('close',()=>{
    window.removeEventListener('pagehide',leave);
    document.removeEventListener('visibilitychange',hide);
    if(!leaving)forgetDraft(project.id,blockId);
  },{once:true});
}
