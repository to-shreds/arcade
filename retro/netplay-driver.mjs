/** Frame gate for the pinned, single-threaded EmulatorJS runtime.
 *
 * Hooks must be supplied to EJS_Runtime before its initialization. Emscripten
 * copies them into internal arrays; assigning Module.preMainLoop after boot
 * would leave the game running freely. The player installs forwarding hooks.
 */
export const NETPLAY_CORES = Object.freeze(['fceumm']);
let checkpointSequence = 0;

export function supportsNetplay({core, threads = false} = {}) {
  return !threads && NETPLAY_CORES.includes(core);
}

export function normalizeFrameInputs(inputs) {
  if (!Array.isArray(inputs) || inputs.length !== 4) throw new Error('A synchronized frame needs all four controller ports.');
  return inputs.map(port => {
    if ((!Array.isArray(port) && !ArrayBuffer.isView(port)) || port.length !== 24) throw new Error('A synchronized controller frame is incomplete.');
    return Array.from(port, (value, index) => {
      if (!Number.isInteger(value) || value < 0 || value > (index < 16 ? 1 : 32767)) throw new Error('A synchronized controller value is invalid.');
      return value;
    });
  });
}

function copyStateBytes(bytes) {
  const copy = new Uint8Array(bytes);
  if (!copy.byteLength || copy.byteLength > 128 * 1024 * 1024) throw new Error('The synchronized save state is empty or too large.');
  return copy;
}

export async function stateHash(bytes) {
  const copy = copyStateBytes(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', copy));
  return Array.from(digest, value => value.toString(16).padStart(2, '0')).join('');
}

function equalBytes(left, right) {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++) if (left[index] !== right[index]) return false;
  return true;
}

export class NetplayFrameDriver {
  constructor(manager, {beforeFrame, onFrame, onError} = {}) {
    if (typeof beforeFrame !== 'function' || typeof manager?.getFrameNum !== 'function' || typeof manager?.functions?.simulateInput !== 'function') {
      throw new Error('This emulator cannot synchronize individual frames.');
    }
    this.manager = manager;
    this.beforeFrame = beforeFrame;
    this.onFrame = onFrame;
    this.onError = onError;
    this.frame = 0;
    this.nativeFrame = manager.getFrameNum();
    this.pending = null;
    this.inFlight = false;
    this.failed = false;
    this.stopped = false;
    this.loading = null;
  }

  fail(error) {
    if (this.failed || this.stopped) return false;
    this.failed = true;
    this.inFlight = false;
    this.pending = null;
    if (this.loading) {
      clearTimeout(this.loading.timer);
      this._removeCheckpoint(this.loading);
      this.loading.reject(error);
      this.loading = null;
    }
    try { this.manager.toggleMainLoop(0); } catch {}
    try { this.onError?.(error instanceof Error ? error : new Error(String(error))); } catch {}
    return false;
  }

  before() {
    if (this.failed || this.stopped) return false;
    try {
      if (this.loading) { this.inFlight = true; return true; }
      if (this.manager.getFrameNum() !== this.nativeFrame) return this.fail(new Error('The emulator advanced outside synchronized play. Return to streaming.'));
      if (!this.pending) {
        const inputs = this.beforeFrame({frame:this.frame});
        if (inputs == null) return false;
        this.pending = normalizeFrameInputs(inputs);
      }
      for (let port = 0; port < 4; port++) for (let index = 0; index < 24; index++) {
        this.manager.functions.simulateInput(port, index, this.pending[port][index]);
      }
      this.inFlight = true;
      return true;
    } catch (error) { return this.fail(error); }
  }

  after() {
    if (this.failed || this.stopped || !this.inFlight) return;
    this.inFlight = false;
    try {
      const current = this.manager.getFrameNum();
      if (this.loading) {
        const checkpoint = this.loading;
        // Native load_state queues an asynchronous task. Its task queue runs
        // after the native iteration. Bootstrap iterations before the load are
        // discarded by that load; release no synchronized frame until the exact
        // requested state has been observed at this boundary.
        if (equalBytes(copyStateBytes(this.manager.getState()), checkpoint.bytes)) {
          clearTimeout(checkpoint.timer);
          this._removeCheckpoint(checkpoint);
          this.loading = null;
          this.nativeFrame = current;
          this.frame = checkpoint.frame;
          this.pending = null;
          checkpoint.resolve(true);
        } else if (++checkpoint.attempts > 120) {
          this.fail(new Error('The emulator could not restore the synchronized checkpoint. Return to streaming.'));
        }
        return;
      }
      const advanced = current - this.nativeFrame;
      // Some native loops skip rendering while hidden or after a context loss.
      // Keep this exact input frame pending until one emulated frame runs.
      if (advanced === 0) return;
      if (advanced !== 1) return this.fail(new Error('This emulator did not advance exactly one synchronized frame. Return to streaming.'));
      this.nativeFrame = current;
      this.pending = null;
      this.frame++;
      this.onFrame?.({frame:this.frame});
    } catch (error) { this.fail(error); }
  }

  reset(frame = 0) {
    if (!Number.isSafeInteger(frame) || frame < 0) throw new Error('Invalid synchronized frame number.');
    if (this.inFlight || this.loading || this.failed || this.stopped) throw new Error('The synchronized game is not ready for a checkpoint.');
    this.frame = frame;
    this.nativeFrame = this.manager.getFrameNum();
    this.pending = null;
    return this.frame;
  }

  loadCheckpoint(bytes, frame = 0) {
    this.reset(frame);
    const copy = copyStateBytes(bytes);
    if (equalBytes(copyStateBytes(this.manager.getState()), copy)) return Promise.resolve(true);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.fail(new Error('The synchronized checkpoint took too long to load. Return to streaming.')), 10000);
      const path=`/arcade-netplay-${++checkpointSequence}.state`;
      this.loading = {bytes:copy,frame,attempts:0,timer,path,resolve,reject};
      try {
        // Do not reuse GameManager.loadState's /game.state and five-second
        // unlink timer: an older load could delete a newer checkpoint file.
        this.manager.FS.writeFile(path,copy);
        this.manager.clearEJSResetTimer?.();
        this.manager.functions.loadState(path,0);
        this.manager.toggleMainLoop(1);
      }
      catch (error) { this.fail(error); }
    });
  }

  _removeCheckpoint(checkpoint) {
    try { if(checkpoint.path) this.manager.FS.unlink(checkpoint.path); } catch {}
  }

  stop() {
    if (this.stopped) return;
    if (this.loading) {
      clearTimeout(this.loading.timer);
      this._removeCheckpoint(this.loading);
      this.loading.reject(new DOMException('Synchronized checkpoint cancelled.', 'AbortError'));
      this.loading = null;
    }
    this.stopped = true;
    this.pending = null;
    this.inFlight = false;
    this.manager.toggleMainLoop(0);
  }
}
