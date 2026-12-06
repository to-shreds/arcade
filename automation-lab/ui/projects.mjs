import { exportProject, parseProject } from '../core/model.mjs';
import { identifier } from '../core/values.mjs';
import { button, dialog, el } from './dom.mjs';

function fileControls(holder, build, report) {
  if (globalThis.ArcadeWindowsChild) return;
  import('./file-transfer.mjs').then(adapter => {
    if (holder.isConnected) holder.append(build(adapter));
  }).catch(() => {
    if (holder.isConnected) report('File transfer is unavailable here. You can use the project JSON below.');
  });
}

export function showExport(project, notify) {
  let json;
  try { json = exportProject(project); }
  catch (error) {
    if (notify) { notify(error.message); return; }
    throw error;
  }
  return dialog('Export project', body => {
    const holder = el('div');
    const text = el('textarea', { rows: 7, readonly: true, spellcheck: 'false', value: json });
    const status = el('p', { role: 'status' });
    const report = message => { status.textContent = message; };
    body.append(holder, el('label', {}, 'Project JSON', text), button('Select project text', () => {
      text.focus();
      text.select();
    }), status);
    // Android's native WebView has a file chooser but does not implement browser Blob downloads.
    if (!globalThis.ArcadeNative) fileControls(holder, adapter => adapter.fileExportControl(project.name, json, report), report);
  });
}

export function showImport(onImport, notify) {
  return dialog('Import project', (body, close) => {
    const holder = el('div');
    const text = el('textarea', { rows: 7, spellcheck: 'false' });
    const status = el('p', { role: 'status' });
    const report = message => { status.textContent = message; };
    let opening = false;
    async function open(contents) {
      if (opening) return;
      try {
        const imported = parseProject(contents);
        imported.id = identifier('p');
        opening = true;
        await onImport(imported);
        close();
      } catch (error) {
        report(error.message);
        if (!body.isConnected) notify?.(error.message);
      } finally { opening = false; }
    }
    body.append(holder, el('label', {}, 'Paste project JSON', text),
      button('Import copy', () => open(text.value)), status);
    fileControls(holder, adapter => adapter.fileImportControl(open, report), report);
  });
}
