import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';
import { enableGrownUpTools } from './automation-lab-grown-up.mjs';

const fixture = await startStaticFixture();
let browser;
const results = [];

async function pageIn(context, options = {}) {
  const page = await context.newPage();
  await page.route('**/lab-storage-fixture', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html lang="en"><meta charset="utf-8"><title>Project storage tests</title><main></main></html>'
  }));
  if (options.denied) await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('Storage denied', 'SecurityError'); } });
  });
  if (options.locked) await page.addInitScript(() => Object.defineProperty(window, 'ArcadeWindowsChild', { value: true }));
  await page.goto(fixture.base + '/lab-storage-fixture');
  await loadModules(page);
  return page;
}

async function loadModules(page) {
  await page.evaluate(async () => {
    const [{ ProjectStore, databaseName }, model, transfers] = await Promise.all([
      import('/automation-lab/storage.mjs'), import('/automation-lab/core/model.mjs'), import('/automation-lab/ui/projects.mjs')
    ]);
    window.lab = { store: new ProjectStore(), databaseName, ...model, ...transfers };
  });
}

async function closeDialog(page) {
  const box = page.getByRole('dialog');
  await box.getByRole('button', { name: /^Close/ }).click();
  await box.waitFor({ state: 'detached' });
}

async function check(name, work) {
  await work();
  results.push(name);
  console.log('PASS ' + name);
}

try {
  browser = await chromium.launch(browserLaunchOptions);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const a = await pageIn(context), b = await pageIn(context);
  const pageErrors = [];
  for (const page of [a, b]) page.on('pageerror', error => pageErrors.push(error.message));

  await check('first launch, separate projects, latest committed revision across tabs and reload', async () => {
    assert.deepEqual(await a.evaluate(() => lab.store.list()), []);
    const made = await a.evaluate(async () => {
      const one = await lab.store.put(lab.newProject('Traffic light', 'p-one'), 0, { section: 'free' });
      const two = await lab.store.put(lab.newProject('Quiz', 'p-two'));
      return [one.revision, two.revision];
    });
    assert.deepEqual(made, [1, 1]);
    await b.reload();
    await loadModules(b);
    const found = await b.evaluate(async () => {
      const list = await lab.store.list(), record = await lab.store.get('p-one');
      return { names: list.map(p => p.name).sort(), summaryHasBody: 'project' in list[0],
        name: record.project.name, revision: record.revision, meta: record.meta };
    });
    assert.deepEqual(found, { names: ['Quiz','Traffic light'], summaryHasBody: false, name: 'Traffic light', revision: 1, meta: { section: 'free' } });
  });

  await check('two writers at the same revision produce one saved edit and an actionable conflict', async () => {
    const edit = (page, title) => page.evaluate(async name => {
      const record = await lab.store.get('p-one');
      record.project.name = name;
      try { await lab.store.put(record.project, 1, record.meta); return 'ok'; }
      catch (error) { return error.code; }
    }, title);
    assert.deepEqual((await Promise.all([edit(a, 'East signal'), edit(b, 'West signal')])).sort(), ['conflict','ok']);
    const actual = await a.evaluate(() => lab.store.get('p-one'));
    assert.equal(actual.revision, 2);
    assert.match(actual.name, /^(East|West) signal$/);
    assert.equal(actual.name, actual.project.name);
  });

  await check('concurrent preference patches merge, repeated completion survives across different projects', async () => {
    await Promise.all([
      a.evaluate(() => lab.store.setPrefs({ speed: 2 })),
      b.evaluate(() => lab.store.setPrefs({ panel: 'playground' })),
      a.evaluate(() => lab.store.complete('challenge:12')), b.evaluate(() => lab.store.complete('fix:1')),
      a.evaluate(() => lab.store.complete('fix:1'))
    ]);
    assert.deepEqual(await a.evaluate(() => lab.store.getPrefs()), { speed: 2, panel: 'playground' });
    assert.deepEqual(await b.evaluate(() => lab.store.getProgress()), ['challenge:12','fix:1']);
  });

  await check('trash, recovery and permanent deletion resist stale updates and recreation', async () => {
    const result = await a.evaluate(async () => {
      const row = await lab.store.get('p-one'), deleted = await lab.store.trash(row.id, row.revision);
      const inTrash = await lab.store.list({ trash: true }), live = await lab.store.list();
      const errors = [];
      for (const action of [
        () => lab.store.put(row.project, row.revision), () => lab.store.restore(row.id, row.revision)
      ]) try { await action(); } catch (error) { errors.push(error.code); }
      const restored = await lab.store.restore(row.id, deleted.revision);
      const restoredProject = (await lab.store.get(row.id)).project;
      await lab.store.purge(row.id, (await lab.store.trash(row.id, restored.revision)).revision);
      try { await lab.store.put(row.project, 0); } catch (error) { errors.push(error.code); }
      return { inTrash: inTrash.map(x => x.id), live: live.map(x => x.id),
        restoredValid: restoredProject.name === row.name, errors, missing: await lab.store.get(row.id) };
    });
    assert.deepEqual(result, { inTrash: ['p-one'], live: ['p-two'], restoredValid: true,
      errors: ['conflict','conflict','conflict'], missing: null });
  });

  await check('aborted IDB commit preserves both the previous definition and revision', async () => {
    const result = await a.evaluate(async () => {
      const original = IDBObjectStore.prototype.put;
      const row = await lab.store.get('p-two');
      const draft = { ...row.project, name: 'Uncommitted' };
      IDBObjectStore.prototype.put = function(...args) {
        const req = original.apply(this, args);
        if (this.name === 'library') req.addEventListener('success', () => this.transaction.abort(), { once: true });
        return req;
      };
      let errorCode;
      try { await lab.store.put(draft, row.revision); }
      catch (error) { errorCode = error.code; }
      finally { IDBObjectStore.prototype.put = original; }
      const saved = await lab.store.get(row.id);
      return [errorCode, saved.revision, saved.name, saved.project.name, draft.name];
    });
    assert.deepEqual(result, ['unavailable', 1,'Quiz','Quiz','Uncommitted']);
  });

  await check('real Chromium quota failure leaves the last committed save intact', async () => {
    // Apply the quota before this storage bucket opens. Chromium grants existing
    // connections a cached allocation which can outlive a later quota override.
    const quotaContext = await browser.newContext();
    const page = await pageIn(quotaContext);
    const session = await quotaContext.newCDPSession(page);
    try {
      await session.send('Storage.overrideQuotaForOrigin', { origin: fixture.base, quotaSize: 262144 });
      const result = await page.evaluate(async () => {
        const row = await lab.store.put(lab.newProject('Original draft', 'p-quota'));
        const large = row.project;
        large.name = 'Unsaved draft';
        const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
        for (let i = 0; i < 140; i++) {
          const random = crypto.getRandomValues(new Uint8Array(3950));
          const value = Array.from(random, n => alphabet[n % alphabet.length]).join('');
          large.variables.push(lab.makeVariable('Note ' + i, 'text', value, 'v-' + i));
        }
        let result;
        try { await lab.store.put(large, row.revision); result = 'committed'; }
        catch (error) { result = error.code; }
        const reopened = await lab.store.get(row.id);
        return [result, reopened.revision, reopened.project.name, reopened.project.variables.length, large.variables.length];
      });
      assert.deepEqual(result, ['quota', 1, 'Original draft', 0, 140]);
    } finally {
      await session.detach();
      await quotaContext.close();
    }
  });

  await check('unreadable definitions and damaged library entries are isolated', async () => {
    const result = await a.evaluate(async () => {
      await lab.store.put(lab.newProject('Broken', 'p-broken'));
      await new Promise((resolve, reject) => {
        const req = indexedDB.open(lab.databaseName, 1);
        req.onsuccess = () => {
          const db = req.result, tx = db.transaction(['definitions','library'], 'readwrite');
          tx.objectStore('definitions').put({ version: 12 }, 'p-broken');
          tx.objectStore('library').put(null, 'p-lost');
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
      let code;
      try { await lab.store.get('p-broken'); } catch (error) { code = error.code; }
      let replacement;
      try { await lab.store.put(lab.newProject('Replacement', 'p-lost'), 0); }
      catch (error) { replacement = error.code; }
      return { code, replacement, other: (await lab.store.get('p-two')).name, row: (await lab.store.list()).find(x => x.id === 'p-lost')?.name };
    });
    assert.deepEqual(result, { code: 'corrupt', replacement: 'corrupt', other: 'Quiz', row: 'Unreadable project' });
  });

  await check('manual JSON export and file export match; import makes an independent copy', async () => {
    await a.evaluate(async () => lab.showExport((await lab.store.get('p-two')).project));
    const json = await a.getByRole('dialog').getByLabel('Project JSON', { exact: true }).inputValue();
    await a.getByRole('button', { name: 'Select project text' }).click();
    assert.equal(await a.getByRole('dialog').getByLabel('Project JSON', { exact: true }).evaluate(n => n.selectionEnd - n.selectionStart), json.length);
    const pendingDownload = a.waitForEvent('download');
    await a.getByRole('button', { name: 'Download JSON file' }).click();
    const download = await pendingDownload;
    assert.equal(download.suggestedFilename(), 'Quiz.automation-lab.json');
    assert.equal(await readFile(await download.path(), 'utf8'), json);
    await closeDialog(a);
    await a.evaluate(() => { lab.showImport(async p => { window.imported = (await lab.store.put(p, 0)).id; }); });
    await a.getByRole('dialog').getByLabel('Choose a JSON file').setInputFiles({ name: 'Project.json', mimeType: 'application/json', buffer: Buffer.from(json) });
    await a.getByRole('dialog').waitFor({ state: 'detached' });
    const copy = await b.evaluate(async () => (await lab.store.list()).filter(x => x.name === 'Quiz'));
    assert.equal(copy.length, 2);
    assert.ok(copy.some(x => x.id !== 'p-two'));
    assert.equal((await b.evaluate(() => lab.store.get('p-two'))).revision, 1);
  });

  await check('malformed imports keep the dialog and saved library intact; file size checked before reading', async () => {
    await a.evaluate(() => { window.accepted = 0; lab.showImport(() => window.accepted++); });
    const input = a.getByRole('dialog').getByLabel('Paste project JSON');
    for (const invalid of ['{', '{"format":"automation-lab","version":99}', '{"__proto__":{}}']) {
      await input.fill(invalid);
      await a.getByRole('button', { name: 'Import copy' }).click();
      assert.ok(await a.getByRole('dialog').getByRole('status').textContent());
    }
    await a.getByRole('dialog').getByLabel('Choose a JSON file').setInputFiles({ name: 'oversize.json', mimeType: 'application/json', buffer: Buffer.alloc(1048577, ' ') });
    await a.getByRole('dialog').getByText(/1 MiB/).waitFor();
    assert.equal(await a.evaluate(() => window.accepted), 0);
    await closeDialog(a);
  });

  await check('UTF-8 size limit round-trips a near-limit project and rejects over-limit text', async () => {
    const sizes = await a.evaluate(() => {
      const p = lab.newProject('Large project');
      for (let i = 0; i < 130; i++) p.variables.push(lab.makeVariable('V' + i, 'text', '', 'v-' + i));
      const bytes = s => new TextEncoder().encode(s).byteLength;
      const max = 1048576;
      let left = max - 8 - bytes(JSON.stringify(p));
      for (const v of p.variables) {
        const size = Math.min(left, 8192);
        v.initial = 'é'.repeat(Math.floor(size / 2)) + 'a'.repeat(size % 2);
        left -= size;
      }
      const text = lab.exportProject(p);
      let over = false;
      try { lab.parseProject(text + ' '.repeat(20)); } catch { over = true; }
      return { bytes: bytes(text), variables: lab.parseProject(text).variables.length, over };
    });
    assert.deepEqual(sizes, { bytes: 1048568, variables: 130, over: true });
  });

  await check('denied storage allows project export from memory', async () => {
    const deniedContext = await browser.newContext();
    try {
      const denied = await pageIn(deniedContext, { denied: true });
      const outcome = await denied.evaluate(async () => {
        const p = lab.newProject('Keep my draft');
        let code;
        try { await lab.store.put(p); } catch (error) { code = error.code; }
        lab.showExport(p);
        return code;
      });
      assert.equal(outcome, 'unavailable');
      assert.equal(JSON.parse(await denied.getByLabel('Project JSON', { exact: true }).inputValue()).name, 'Keep my draft');
    } finally { await deniedContext.close(); }
  });

  await check('locked child transfer uses manually selected and pasted JSON without loading the file adapter', async () => {
    const lockedContext = await browser.newContext();
    try {
      const locked = await pageIn(lockedContext, { locked: true });
      let adapterLoads = 0;
      locked.on('request', req => { if (new URL(req.url()).pathname.endsWith('/ui/file-transfer.mjs')) adapterLoads++; });
      await locked.evaluate(() => { lab.showExport(lab.newProject('Locked profile')); });
      const json = await locked.getByRole('dialog').getByLabel('Project JSON', { exact: true }).inputValue();
      assert.equal(await locked.getByRole('button', {name: 'Download JSON file'}).count(), 0);
      await closeDialog(locked);
      await locked.evaluate(() => { lab.showImport(async p => { window.imported = (await lab.store.put(p, 0)).id; }); });
      assert.equal(await locked.getByRole('dialog').getByLabel('Choose a JSON file').count(), 0);
      await locked.getByRole('dialog').getByLabel('Paste project JSON').fill(json);
      await locked.getByRole('button', { name: 'Import copy' }).click();
      await locked.getByRole('dialog').waitFor({ state: 'detached' });
      assert.equal(await locked.evaluate(async () => (await lab.store.get(window.imported)).name), 'Locked profile');
      assert.equal(adapterLoads, 0);
    } finally { await lockedContext.close(); }
  });

  await check('a newer IndexedDB format is reported without downgrading its data', async () => {
    const other = await browser.newContext();
    try {
      const page = await pageIn(other);
      const result = await page.evaluate(async () => {
        await new Promise((resolve, reject) => {
          const req = indexedDB.open(lab.databaseName, 2);
          req.onupgradeneeded = () => req.result.createObjectStore('newer').put('preserved', 'key');
          req.onsuccess = () => { req.result.close(); resolve(); }; req.onerror = () => reject(req.error);
        });
        let code;
        try { await lab.store.list(); } catch (e) { code = e.code; }
        return [code, (await indexedDB.databases()).find(db => db.name === lab.databaseName)?.version];
      });
      assert.deepEqual(result, ['version', 2]);
    } finally { await other.close(); }
  });
  await check('an unsaved draft can move to Trash and restore after device storage becomes available', async () => {
    const recoveryContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      await recoveryContext.addInitScript(() => {
        const database = window.indexedDB;
        window.storageUnavailable = true;
        Object.defineProperty(window, 'indexedDB', { get() {
          if (window.storageUnavailable) throw new DOMException('Storage temporarily denied', 'SecurityError');
          return database;
        } });
      });
      const page = await recoveryContext.newPage();
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(fixture.base + '/automation-lab/');
      await enableGrownUpTools(page);
      await page.getByRole('button', { name: 'Free Build', exact: true }).click();
      await page.getByRole('button', { name: 'Add Display', exact: true }).click();
      await page.getByRole('button', { name: 'My Lab' }).click();
      await page.getByText('In this window', { exact: true }).waitFor();
      await page.evaluate(() => { window.storageUnavailable = false; });
      await page.getByRole('button', { name: 'Options for My project' }).click();
      await page.getByRole('button', { name: 'Move to Deleted projects' }).click();
      await page.getByText(/Moved to Deleted projects/).waitFor();
      await page.getByRole('button', { name: 'Deleted projects', exact: true }).click();
      const trash = page.getByRole('dialog', { name: 'Deleted projects' });
      await trash.getByText('My project', { exact: true }).waitFor();
      await trash.getByRole('button', { name: 'Restore', exact: true }).click();
      await page.getByRole('button', { name: 'Open My project' }).click();
      await page.getByRole('heading', { name: 'My project', exact: true }).waitFor();
      await page.locator('[data-block-type="display"]').waitFor();
      assert.equal(await page.locator('[data-block-type="display"]').count(), 1);
    } finally { await recoveryContext.close(); }
  });

  await check('storage-denied editor retains work on Back to Lab and offers export before leaving Arcade', async () => {
    const deniedContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    try {
      await deniedContext.addInitScript(() => {
        Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('Storage denied', 'SecurityError'); } });
        for (const method of ['getItem','setItem','removeItem']) {
          Storage.prototype[method] = function() { throw new DOMException('Storage denied', 'SecurityError'); };
        }
      });
      const page = await deniedContext.newPage();
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(fixture.base + '/automation-lab/');
      await enableGrownUpTools(page);
      await page.getByRole('button', { name: 'Free Build', exact: true }).click();
      await page.getByRole('button', { name: 'Add Display', exact: true }).click();
      await page.getByRole('button', { name: 'My Lab' }).click();
      await page.getByText('In this window', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Back to Arcade' }).click();
      const leave = page.getByRole('dialog', { name: 'Leave Automation Lab?' });
      await leave.getByRole('button', { name: 'Export My project' }).click();
      const exporting = page.getByRole('dialog', { name: 'Export project' });
      const draft = JSON.parse(await exporting.getByLabel('Project JSON', { exact: true }).inputValue());
      assert.equal(draft.workflows[0].blocks[0].type, 'display');
      await exporting.getByRole('button', { name: 'Close Export project' }).click();
      await leave.getByRole('button', { name: 'Keep editing' }).click();
      await page.getByRole('button', { name: 'Open My project' }).click();
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByRole('dialog', { name: 'Keep your edits' }).waitFor();
      assert.doesNotMatch(await page.locator('#lab-notice').textContent(), /saved on this device/i);
    } finally { await deniedContext.close(); }
  });

  assert.deepEqual(pageErrors, []);
  await context.close();
  console.log(results.length + ' production persistence and project transfer browser scenarios passed.');
} finally {
  await browser?.close();
  await fixture.close();
}
