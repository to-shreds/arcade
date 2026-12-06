import { validateProject } from './core/model.mjs';
import { plain } from './core/values.mjs';

export const databaseName = 'arcade.automation-lab.v1';
const storeNames = ['library', 'definitions', 'preferences', 'progress'];
const projectStores = ['library', 'definitions'];

export class ProjectStoreError extends Error {
  constructor(code, message, cause) {
    super(message, { cause });
    this.name = 'ProjectStoreError';
    this.code = code;
  }
}

function storageError(error) {
  if (error instanceof ProjectStoreError) return error;
  if (error?.name === 'QuotaExceededError') {
    return new ProjectStoreError('quota', 'Device storage is full. Export your project to keep a copy.', error);
  }
  if (error?.name === 'VersionError') {
    return new ProjectStoreError('version', 'This library was saved by a newer version of Automation Lab.', error);
  }
  return new ProjectStoreError('unavailable', 'Project storage is unavailable. Export your project to keep a copy.', error);
}

function conflict() {
  return new ProjectStoreError('conflict', 'Another window changed or deleted this project. Open the saved version or keep your edits in a new copy.');
}

function badRecord(reason) {
  return new ProjectStoreError('corrupt', 'This saved project could not be opened. ' + reason + ' Other projects are still available.');
}

function checkRevision(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value >= Number.MAX_SAFE_INTEGER) {
    throw new ProjectStoreError('invalid', 'Open this project again to get its current revision.');
  }
}

function checkedHeader(row, id) {
  if (!plain(row) || typeof row.id !== 'string' || row.id !== id || typeof row.name !== 'string' ||
      !Number.isSafeInteger(row.revision) || row.revision <= 0 || !Number.isFinite(row.updatedAt) ||
      !['active', 'trash', 'purged'].includes(row.state) || !plain(row.meta)) {
    throw badRecord('Its library entry is damaged.');
  }
  if (row.state !== 'purged' && (!row.name.trim() || row.name.length > 100)) {
    throw badRecord('Its project name is damaged.');
  }
  try { settingsRecord(row.meta); }
  catch { throw badRecord('Its exercise information is damaged.'); }
  return row;
}

// Preferences and exercise metadata are small JSON records owned by the Lab.
function settingsRecord(record) {
  const invalid = () => new ProjectStoreError('invalid', 'The saved settings contain an unsupported value.');
  if (!plain(record)) throw invalid();
  let count = 0;
  function inspect(value, depth) {
    if (++count > 2048 || depth > 8) throw invalid();
    if (value === null || typeof value === 'boolean' || Number.isFinite(value)) return;
    if (typeof value === 'string' && value.length <= 4096) return;
    if (Array.isArray(value)) {
      for (const item of value) inspect(item, depth + 1);
      return;
    }
    if (!plain(value)) throw invalid();
    for (const [key, child] of Object.entries(value)) {
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(key) || ['__proto__', 'prototype', 'constructor'].includes(key)) throw invalid();
      inspect(child, depth + 1);
    }
  }
  inspect(record, 0);
  if (JSON.stringify(record).length > 32768) throw invalid();
  return structuredClone(record);
}

function summary(row) {
  return { id: row.id, name: row.name, revision: row.revision, updatedAt: row.updatedAt,
    meta: row.meta, trashed: row.state === 'trash' };
}

export class ProjectStore {
  #connection = null;

  async #open() {
    if (this.#connection) return this.#connection;
    // Accessing the indexedDB property itself can fail in restricted storage contexts.
    let request;
    try { request = globalThis.indexedDB.open(databaseName, 1); }
    catch (error) { throw storageError(error); }
    let blocked = false;
    this.#connection = new Promise((resolve, reject) => {
      request.onupgradeneeded = () => {
        if (blocked) { request.transaction.abort(); return; }
        for (const name of storeNames) request.result.createObjectStore(name);
      };
      request.onblocked = () => {
        blocked = true;
        reject(new ProjectStoreError('unavailable', 'Close other Automation Lab windows, then try saving again.'));
      };
      request.onerror = () => reject(storageError(request.error));
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) { db.close(); return; }
        db.onversionchange = () => { this.#connection = null; db.close(); };
        db.onclose = () => { this.#connection = null; };
        resolve(db);
      };
    });
    try { return await this.#connection; }
    catch (error) { this.#connection = null; throw error; }
  }

  // Only transaction completion confirms that a write has committed. Chained reads
  // and writes are issued in IDB event callbacks while the transaction is active.
  async #transaction(names, mode, operation) {
    const db = await this.#open();
    return new Promise((resolve, reject) => {
      let tx, failure, result;
      function abort(error) {
        failure = storageError(error);
        try { tx.abort(); } catch { reject(failure); }
      }
      try {
        tx = db.transaction(names, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined);
        tx.oncomplete = () => resolve(result);
        tx.onerror = event => { failure ??= storageError(event.target.error); };
        tx.onabort = () => reject(failure ?? storageError(tx.error));
        operation({
          store: name => tx.objectStore(name),
          read(request, receive) {
            request.onsuccess = () => {
              try { receive(request.result); }
              catch (error) { abort(error); }
            };
          },
          finish(value) { result = value; }
        });
      } catch (error) {
        if (tx) abort(error);
        else reject(storageError(error));
      }
    });
  }

  async list({ trash = false } = {}) {
    return this.#transaction(['library'], 'readonly', ({ store, read, finish }) => {
      const records = [];
      read(store('library').openCursor(), cursor => {
        if (!cursor) {
          finish(records.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)));
          return;
        }
        const row = cursor.value;
        try {
          checkedHeader(row, cursor.key);
          if (row.state === (trash ? 'trash' : 'active')) records.push(summary(row));
        } catch (error) {
          if (!trash) records.push({ id: String(cursor.key), name: 'Unreadable project', updatedAt: 0,
            meta: {}, revision: 0, trashed: false, issue: error.message });
        }
        cursor.continue();
      });
    });
  }

  async get(id) {
    return this.#transaction(projectStores, 'readonly', ({ store, read, finish }) => {
      read(store('library').get(id), row => {
        if (row === undefined) { finish(null); return; }
        checkedHeader(row, id);
        if (row.state === 'purged') { finish(null); return; }
        read(store('definitions').get(id), project => {
          try {
            validateProject(project);
            if (project.id !== id || project.name !== row.name) throw Error('Its name or ID does not match its library entry.');
            finish({ ...summary(row), project });
          } catch (error) { throw badRecord(error.message); }
        });
      });
    });
  }

  async put(project, expectedRevision = 0, meta = {}) {
    checkRevision(expectedRevision);
    // Snapshot the submitted edit before opening IDB. A UI can keep editing while a transaction waits.
    const definition = structuredClone(validateProject(project));
    const metadata = settingsRecord(meta);
    return this.#transaction(projectStores, 'readwrite', ({ store, read, finish }) => {
      const library = store('library');
      read(library.get(definition.id), current => {
        if (current !== undefined) checkedHeader(current, definition.id);
        if ((current?.revision ?? 0) !== expectedRevision || (current && current.state !== 'active')) throw conflict();
        const row = { id: definition.id, name: definition.name, updatedAt: Date.now(),
          revision: expectedRevision + 1, state: 'active', meta: metadata };
        store('definitions').put(definition, row.id);
        library.put(row, row.id);
        finish({ ...summary(row), project: definition });
      });
    });
  }

  async #move(id, revision, from, to) {
    checkRevision(revision);
    return this.#transaction(projectStores, 'readwrite', ({ store, read, finish }) => {
      const library = store('library');
      read(library.get(id), row => {
        if (row === undefined || checkedHeader(row, id).revision !== revision || row.state !== from) throw conflict();
        row.state = to;
        row.updatedAt = Date.now();
        row.revision++;
        if (to === 'purged') {
          // A minimal tombstone prevents a stale tab from recreating a permanently deleted project.
          row.name = '';
          row.meta = {};
          store('definitions').delete(id);
        }
        library.put(row, id);
        finish(summary(row));
      });
    });
  }

  trash(id, revision) { return this.#move(id, revision, 'active', 'trash'); }
  restore(id, revision) { return this.#move(id, revision, 'trash', 'active'); }
  purge(id, revision) { return this.#move(id, revision, 'trash', 'purged'); }

  async getPrefs() {
    return this.#transaction(['preferences'], 'readonly', ({ store, read, finish }) => {
      read(store('preferences').get('editor'), prefs => finish(settingsRecord(prefs ?? {})));
    });
  }

  async setPrefs(patch) {
    const change = settingsRecord(patch);
    return this.#transaction(['preferences'], 'readwrite', ({ store, read, finish }) => {
      const prefs = store('preferences');
      read(prefs.get('editor'), old => {
        const next = settingsRecord({ ...settingsRecord(old ?? {}), ...change });
        prefs.put(next, 'editor');
        finish(next);
      });
    });
  }

  async getProgress() {
    return this.#transaction(['progress'], 'readonly', ({ store, read, finish }) => {
      read(store('progress').getAllKeys(), keys => finish(keys.filter(key => typeof key === 'string')));
    });
  }

  async complete(key) {
    if (typeof key !== 'string' || !key || key.length > 120) {
      throw new ProjectStoreError('invalid', 'Unknown exercise.');
    }
    return this.#transaction(['progress'], 'readwrite', ({ store, finish }) => {
      store('progress').put(true, key);
      finish(key);
    });
  }
}
