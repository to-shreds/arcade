import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserTransportIsOffline } from './browser-runtime.mjs';
import { serveStaticFile } from './static-response.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const mime = {'.html':'text/html', '.svg':'image/svg+xml', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json', '.png':'image/png', '.webmanifest':'application/manifest+json', '.wasm':'application/wasm', '.mp4':'video/mp4'};
const json = async path => JSON.parse(await readFile(path, 'utf8'));

async function withoutLabManifest(current) {
  const catalog = await json(resolve(root,'catalog.json'));
  catalog.items = catalog.items.filter(item => item.folder !== 'automation-lab');
  const catalogBytes = Buffer.from(JSON.stringify(catalog));
  const files = current.files.filter(file => !file.path.startsWith('automation-lab/')).map(file => {
    if (file.path !== 'catalog.json') return file;
    return {path:file.path,bytes:catalogBytes.length,sha256:createHash('sha256').update(catalogBytes).digest('hex')};
  });
  const prior = {...current, version:current.version+'.prior-fixture', fileCount:files.length, totalBytes:files.reduce((sum,file)=>sum+file.bytes,0), files};
  return {prior, catalogBytes};
}

async function refresh(page, expectedPhase) {
  return page.evaluate(expected => new Promise((done, fail) => {
    const worker = navigator.serviceWorker.controller;
    const channel = new MessageChannel();
    const requestId = crypto.randomUUID();
    const timeout = setTimeout(() => {
      channel.port1.close();
      fail(Error('Timed out waiting for this offline refresh to finish.'));
    }, 120000);
    channel.port1.onmessage = ({ data }) => {
      if (data.requestId !== requestId || data.type !== 'ARCADE_OFFLINE_STATUS') return;
      clearTimeout(timeout);
      channel.port1.close();
      const phase = data.progress?.phase;
      if (phase !== expected) fail(Error(data.progress?.error || 'Unexpected offline phase ' + phase));
      else done({ ...data.progress, ready: data.ready, version: data.version });
    };
    worker.postMessage({ type: 'ARCADE_PREPARE_OFFLINE', requestId }, [channel.port2]);
  }), expectedPhase);
}

export async function offlineJourney(browser, capture) {
  const current = await json(resolve(root,'offline-manifest.json'));
  const icon = current.files.find(file => /^automation-lab\/icon\.(?:svg|png)$/.test(file.path));
  assert.ok(icon, 'catalog icon must be in the shipped offline manifest');
  const bad = Buffer.from(await readFile(resolve(root,icon.path)));
  bad[0] ^= 1; // Alter one byte but preserve its declared length.
  const previousRoot = process.env.AUTOMATION_LAB_PREVIOUS_ROOT;
  const previous = previousRoot ? {prior:await json(resolve(previousRoot,'offline-manifest.json'))} : await withoutLabManifest(current);
  assert(!previous.prior.files.some(file => file.path.startsWith('automation-lab/')), 'prior snapshot predates Automation Lab');
  // Keep the actual preceding worker in control through the failed refresh. The
  // self-contained variant uses distinct worker bytes so it also exercises activation.
  const candidateWorker = await readFile(resolve(root,'sw.js'));
  const priorWorker = previousRoot ? await readFile(resolve(previousRoot,'sw.js'))
    : Buffer.concat([candidateWorker,Buffer.from('\n// Prior catalog fixture.\n')]);
  let installCandidateWorker = false;
  let candidateScriptRequests = 0;
  let release = 'prior';
  let corruptedRequests = 0;
  const server = createServer(async (req,res) => {
    try {
      const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const original = release === 'prior';
      if (path === '/sw.js' && req.headers['service-worker'] === 'script') {
        if (installCandidateWorker) candidateScriptRequests++;
        res.writeHead(200,{'content-type':mime['.js'],'cache-control':'no-store'});
        res.end(installCandidateWorker ? candidateWorker : priorWorker);
        return;
      }
      if (original && !previousRoot && (path === '/offline-manifest.json' || path === '/catalog.json')) {
        const body = path === '/catalog.json' ? previous.catalogBytes : Buffer.from(JSON.stringify(previous.prior));
        res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
        res.end(body);
        return;
      }
      if (release === 'corrupt' && path === '/'+icon.path) {
        corruptedRequests++;
        res.writeHead(200,{'content-type':mime[extname(icon.path)],'cache-control':'no-store'});
        res.end(bad);
        return;
      }
      const directory = resolve(original && previousRoot ? previousRoot : root);
      let file = resolve(directory,'.'+path);
      if (file !== directory && !file.startsWith(directory+sep)) { res.writeHead(403).end(); return; }
      if ((await stat(file)).isDirectory()) file = resolve(file,'index.html');
      await serveStaticFile(req,res,file,mime[extname(file)]||'application/octet-stream');
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  async function closeOrigin() {
    if (!server.listening) return;
    await new Promise((done,fail) => {
      server.close(error => error ? fail(error) : done());
      server.closeAllConnections();
    });
  }
  const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
  const errors = [];
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  try {
    await new Promise((done,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',done);});
    const origin = 'http://127.0.0.1:'+server.address().port;
    let shell = await context.newPage();
    shell.setDefaultTimeout(12000);
    await shell.goto(origin);
    await shell.evaluate(()=>navigator.serviceWorker.register('/sw.js'));
    await shell.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.equal((await refresh(shell,'ready')).version,previous.prior.version);
    await context.setOffline(true);
    await shell.reload();
    await shell.locator('[data-arcade-folder="robot-workshop"]').waitFor();
    assert.equal(await shell.locator('[data-arcade-folder="automation-lab"]').count(),0);
    await context.setOffline(false);
    release = 'corrupt';
    const refused = await refresh(shell,'error');
    assert.equal(refused.ready,true);
    assert.equal(refused.version,previous.prior.version);
    assert(refused.error.includes(icon.path));
    assert(corruptedRequests>0);
    await context.setOffline(true);
    await shell.reload();
    await shell.locator('[data-arcade-folder="regex-lab"]').waitFor();
    assert.equal(await shell.locator('[data-arcade-folder="automation-lab"]').count(),0);
    release = 'candidate';
    await context.setOffline(false);
    await shell.evaluate(() => { window.priorArcadeWorker = navigator.serviceWorker.controller; });
    installCandidateWorker = true;
    await shell.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => true));
    await shell.waitForFunction(() => navigator.serviceWorker.controller &&
      navigator.serviceWorker.controller !== window.priorArcadeWorker, null, {timeout:60000});
    assert.ok(candidateScriptRequests > 0,'the candidate worker script must be installed');
    assert.equal((await refresh(shell,'ready')).version,current.version);
    const savedMarkers = await shell.evaluate(async () => {
      const meta = await caches.open('family-arcade-snapshot-meta');
      return Promise.all(['__arcade_active_snapshot__','__arcade_previous_snapshot__'].map(async path => {
        const response = await meta.match(new URL(path,location.href));
        const marker = response && await response.json();
        return marker && await caches.has(marker.cache) ? marker.version : null;
      }));
    });
    assert.deepEqual(savedMarkers,[current.version,previous.prior.version],'retain both committed snapshots across worker replacement');
    await context.setOffline(true);
    // This probe briefly bypasses the service worker. Use the settled tab so
    // the probe cannot interrupt startup requests from the cold launcher.
    assert.equal(await browserTransportIsOffline(shell),true,'direct network request must fail');
    await closeOrigin();
    await assert.rejects(fetch(origin), 'the cold launcher must have no origin server to fetch from');
    await shell.close();
    shell = await context.newPage();
    shell.setDefaultTimeout(12000);
    await shell.goto(origin);
    await shell.locator('.arcade-shell-ready').waitFor({timeout:30000});
    await shell.locator('#manage').click();
    const archive = shell.getByRole('link',{name:'Download Arcade files as a ZIP'});
    assert.equal(await archive.getAttribute('href'),'https://codeload.github.com/to-shreds/arcade/zip/refs/heads/main');
    await shell.locator('#arcadeSettingsDone').click();
    const tile = shell.locator('[data-arcade-folder="automation-lab"]');
    await tile.click();
    const lab = shell.frameLocator('#shellGameFrame');
    // The default kid-mode workbench: add a Show message block from the palette and run it.
    await lab.getByRole('button',{name:'Free Build',exact:true}).click();
    await lab.getByRole('button',{name:'Add block',exact:true}).click();
    await lab.locator('[data-palette-choice="display"]').click();
    await lab.getByRole('dialog').getByRole('button',{name:'Save block',exact:true}).click();
    await lab.getByRole('button',{name:'Run',exact:true}).click();
    const result = lab.locator('[data-object-type="text"] [data-object-value]');
    await result.filter({hasText:'Hello'}).waitFor();
    await lab.getByRole('button',{name:'Stop',exact:true}).click();
    await lab.locator('[data-saved-state="saved"]').waitFor();
    await capture(shell,'offline-project');
    const link = lab.locator('a.arcade-home-link');
    if (await link.count()) await link.click();
    else await lab.getByRole('button',{name:/Arcade Home|Back to Arcade/i}).click();
    await shell.locator('#shellGameFrame').waitFor({state:'detached'});
    await tile.click();
    const resume = lab.locator('.arcade-save-primary');
    await resume.waitFor();
    await resume.click();
    await lab.locator('[data-block-type="display"]').first().waitFor();
    assert.deepEqual(errors,[],'offline shell and frame have no uncaught errors');
    console.log('PASS offline refresh ('+previous.prior.version+' → '+current.version+'), corrupt update rollback, cold launch, execution, save, Home and resume');
  } finally {
    await context.close();
    await closeOrigin();
  }
}
