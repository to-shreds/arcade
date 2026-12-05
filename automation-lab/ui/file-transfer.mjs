import { limits } from '../core/values.mjs';
import { button, el } from './dom.mjs';

// This browser adapter is omitted from the Windows child snapshot.
export function fileImportControl(onText, report) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > limits.bytes) throw Error('Choose a project file up to 1 MiB in size.');
      const contents = await file.text();
      if (input.isConnected) await onText(contents);
    } catch (error) {
      if (input.isConnected) report(error.message);
    } finally { input.value = ''; }
  });
  return el('label', { class: 'transfer-file' }, 'Choose a JSON file', input);
}

export function fileExportControl(name, json, report) {
  return button('Download JSON file', () => {
    let url;
    try {
      const clean = name.replace(/[^\p{Letter}\p{Number} _-]/gu, '').trim().slice(0, 75) || 'Project';
      url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const link = el('a', { href: url, download: clean + '.automation-lab.json' });
      document.body.append(link);
      try { link.click(); } finally { link.remove(); }
    } catch { report('The download could not start. Select the project text to copy it.'); }
    finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
  });
}
