// The original site and the new site use separate IndexedDB storage. Keep
// both as top-level documents so browser storage partitioning does not hide
// existing saves. Never send a copy to a URL supplied in the query string.
const original = 'https://to-shreds.github.io';
const target = 'https://arcade.toshreds.com';
const protocol = 'arcade-copy-saves-v1';
const schemas = new Map([
  ['arcade-autosaves', {saves:'id'}],
  ['arcade-retro-v1', {saves:'id', settings:'id', roms:'id', catalog:'id'}],
  ['arcade-monster-forge-v1', {monsters:'uid'}],
  ['arcade.automation-lab.v1', {library:null, definitions:null, preferences:null, progress:null}],
  ['arcade.comics.library.v1', {files:null, meta:'id'}],
]);
const registry = 'arcade.autosave.registry.v1';
const localKeys = new Set([registry, 'arcade.retro.controllers.v1', 'arcade.retro.preferences.v1',
  'arcade.comics.preferences.v1', 'arcade.comics.progress.v1', 'monsterforge.collection.v1', 'monsterforge.draft.v1']);
const allowed = key => typeof key === 'string' && (localKeys.has(key) ||
  /^arcade\.(?:autosave\.data|retro\.cheats)\.v1\.[\w.:-]+$/.test(key));

function open(name, create) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    let absent = false;
    req.onupgradeneeded = () => {
      if (!create) { absent = true; req.transaction.abort(); return; }
      for (const [store,keyPath] of Object.entries(schemas.get(name))) {
        req.result.createObjectStore(store, keyPath ? {keyPath} : {});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => absent ? resolve(null) : reject(req.error);
    req.onblocked = () => reject(Error('Close other Arcade tabs and retry.'));
  });
}
function read(db, store, key) {
  return new Promise((resolve, reject) => {
    const table = db.transaction(store).objectStore(store);
    const req = key === undefined ? table.getAllKeys() : table.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function copyOne(item) {
  const {name,store,key,value} = item;
  if (name === 'local') {
    if (!allowed(key) || typeof value !== 'string') throw Error('Unknown setting');
    const current = localStorage.getItem(key);
    if (current === null) { localStorage.setItem(key,value); return 1; }
    if (key === registry) {
      const combined = {...JSON.parse(value), ...JSON.parse(current)};
      if (Object.keys(combined).length > Object.keys(JSON.parse(current)).length) {
        localStorage.setItem(key,JSON.stringify(combined)); return 1;
      }
    }
    return 0;
  }
  const schema = schemas.get(name);
  if (!schema || !Object.hasOwn(schema,store)) throw Error('Unknown save type');
  const keyPath = schema[store];
  if (keyPath && value?.[keyPath] !== key) throw Error('Record identity changed');
  const db = await open(name,true);
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction(store,'readwrite');
      const table = tx.objectStore(store);
      let added = 0;
      const req = table.getKey(key);
      req.onsuccess = () => {
        if (req.result !== undefined) return;
        if (keyPath) table.add(value); else table.add(value,key);
        added = 1;
      };
      tx.oncomplete = () => resolve(added);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function send(port) {
  // Send one structured clone at a time. Large downloaded games and emulator
  // snapshots never require a single archive to fit in memory.
  const push = item => new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(Error('Copy timed out')), 60000);
    port.onmessage = event => {
      clearTimeout(timer);
      if (event.data === 'ok') resolve();
      else reject(Error('Copy failed'));
    };
    port.postMessage(item);
  });
  for (const [name,schema] of schemas) {
    const db = await open(name,false);
    if (!db) continue;
    try {
      for (const store of Object.keys(schema)) {
        for (const key of await read(db,store)) {
          const value = await read(db,store,key);
          if (value !== undefined) await push({name,store,key,value});
        }
      }
    } finally { db.close(); }
  }
  for (const key of Object.keys(localStorage).filter(allowed)) {
    await push({name:'local',key,value:localStorage.getItem(key)});
  }
  await push({done:true});
}

function sourcePage() {
  const heading = document.createElement('h1');
  heading.textContent = 'Copy to Arcade';
  const result = document.createElement('p');
  result.setAttribute('role','status');
  result.textContent = 'Allow this browser to copy saves, downloaded games, and collections to arcade.toshreds.com? Nothing will be deleted or uploaded.';
  const button = document.createElement('button');
  button.type = 'button';
  button.style.cssText='padding:12px 16px;font:inherit;font-weight:600;border-radius:10px';
  button.textContent = 'Copy saved games';
  button.disabled = true;
  document.querySelector('main').replaceChildren(heading,result,button);
  function connect(event) {
    if (event.origin !== target || event.source !== opener || event.data !== protocol || event.ports.length !== 1) return;
    removeEventListener('message',connect);
    const port = event.ports[0];
    button.disabled = false;
    button.onclick = async () => {
      button.disabled = true;
      result.textContent = 'Copying. Keep both tabs open.';
      try {
        await send(port);
        result.textContent = 'Copy complete. Return to the new Arcade tab to see the result.';
      } catch {
        port.postMessage({failed:true});
        result.textContent = 'Copy stopped. Your original games are safe. Return to the new site to retry.';
      } finally { port.close(); }
    };
  }
  addEventListener('message',connect);
  opener.postMessage(protocol,target);
}

function destinationPage() {
  const button = document.getElementById('copy');
  const result = document.getElementById('result');
  button.disabled = false;
  button.onclick = () => {
    const child = window.open(original + '/arcade/retro/pair.html#copy-saves-v1','_blank');
    if (!child) { result.textContent = 'Allow the original Arcade tab to open and try again.'; return; }
    button.disabled = true;
    result.textContent = 'Confirm the copy in the original Arcade tab.';
    let port, added = 0, skipped = 0;
    const disconnected = setInterval(() => { if (child.closed) stop(false); },1000);
    const timer = setTimeout(() => stop(false),30000);
    function stop(ok) {
      clearTimeout(timer);
      clearInterval(disconnected);
      removeEventListener('message',connected);
      port?.close();
      button.disabled = false;
      result.textContent = ok
        ? 'Copied ' + added + ' records. Kept ' + skipped + ' existing records. You can return to Arcade.'
        : 'Copy stopped. Your original files are safe. Check available storage and make sure the original site still opens, then retry.';
    }
    function connected(event) {
      if (event.origin !== original || event.source !== child || event.data !== protocol) return;
      removeEventListener('message',connected);
      clearTimeout(timer);
      const channel = new MessageChannel();
      port = channel.port1;
      port.onmessage = async ({data}) => {
        if (data.failed) return stop(false);
        if (data.done) { port.postMessage('ok'); stop(true); return; }
        try {
          if (await copyOne(data)) added++; else skipped++;
          result.textContent = 'Copied ' + added + ' records. Kept ' + skipped + ' existing records.';
          port.postMessage('ok');
        } catch { port.postMessage('failed'); stop(false); }
      };
      child.postMessage(protocol,original,[channel.port2]);
    }
    addEventListener('message',connected);
  };
}

if (top === self && location.origin === target && location.pathname === '/transfer.html') destinationPage();
if (top === self && opener && location.origin === original && location.pathname === '/arcade/retro/pair.html' && location.hash === '#copy-saves-v1') sourcePage();
