import { validateProject } from '../core/model.mjs';

export class EditHistory {
  constructor(project) {
    this.project = validateProject(structuredClone(project));
    this.back = [];
    this.forward = [];
  }
  edit(change) {
    const draft = structuredClone(this.project);
    change(draft);
    validateProject(draft);
    if (JSON.stringify(draft) === JSON.stringify(this.project)) return false;
    this.back.push(this.project);
    if (this.back.length > 32) this.back.shift();
    this.forward.length = 0;
    this.project = draft;
    return true;
  }
  undo() {
    if (!this.back.length) return false;
    this.forward.push(this.project);
    this.project = this.back.pop();
    return true;
  }
  redo() {
    if (!this.forward.length) return false;
    this.back.push(this.project);
    this.project = this.forward.pop();
    return true;
  }
}

export const speeds = [
  { id: 'slow', name: 'Slow · follow blocks', rate: .5, budget: 1, next: 230 },
  { id: 'normal', name: 'Normal', rate: 1, budget: 64, next: 12 },
  { id: 'fast', name: 'Fast · 4× time', rate: 4, budget: 128, next: 8 }
];

/** Pace virtual time from a monotonic clock. Sleep completely while an armed project awaits interaction. */
export class RuntimeDriver {
  constructor(runtime, update, options = {}) {
    this.runtime = runtime;
    this.update = update;
    this.now = options.now ?? (() => performance.now());
    this.schedule = options.schedule ?? ((fn, delay) => setTimeout(fn, delay));
    this.cancel = options.cancel ?? (id => clearTimeout(id));
    this.speed = speeds.find(s => s.id === options.speed) ?? speeds[1];
    this.timeout = null;
    this.disposed = false;
    this.anchor();
  }
  anchor() {
    this.startWall = this.now();
    this.startVirtual = this.runtime.clock.now;
  }
  dropWake() {
    if (this.timeout !== null) this.cancel(this.timeout);
    this.timeout = null;
  }
  target() {
    return Math.max(this.runtime.clock.now, this.startVirtual + Math.floor((this.now() - this.startWall) * this.speed.rate));
  }
  tick() {
    this.dropWake();
    if (this.disposed || this.runtime.status !== 'running') return;
    const caughtUp = this.runtime.pump(this.target(), this.speed.budget);
    this.update();
    if (this.disposed || this.runtime.status !== 'running') return;
    const timerIsVisible = [...this.runtime.timers.values()].some(t => t.state === 'running');
    let delay = Math.max(0, (this.runtime.scheduler.nextTime() - this.target()) / this.speed.rate);
    if (timerIsVisible) delay = Math.min(delay, 100);
    if (!caughtUp || this.runtime.scheduler.ready.length) delay = this.speed.next;
    if (Number.isFinite(delay)) this.timeout = this.schedule(() => this.tick(), Math.max(4, Math.ceil(delay)));
  }
  run() { this.runtime.run(); this.anchor(); this.tick(); }
  resume() { this.runtime.resume(); this.anchor(); this.tick(); }
  pause() {
    if (this.runtime.status !== 'running') return;
    this.dropWake();
    this.runtime.pump(this.target(), this.speed.budget);
    this.runtime.pause();
    this.update();
  }
  input(action) {
    if (this.disposed) return;
    if (this.runtime.status === 'running') this.runtime.pump(this.target(), this.speed.budget);
    action();
    if (this.runtime.status === 'running') this.tick();
    else this.update();
  }
  setSpeed(value) {
    const speed = speeds.find(s => s.id === value);
    if (!speed) return;
    if (this.runtime.status === 'running') this.runtime.pump(this.target(), this.speed.budget);
    this.speed = speed;
    this.anchor();
    this.tick();
  }
  step() { this.dropWake(); this.runtime.step(); this.anchor(); this.update(); }
  stop() { this.dropWake(); this.runtime.stop(); this.update(); }
  reset() { this.dropWake(); this.runtime.reset(); this.update(); }
  dispose() { this.disposed = true; this.dropWake(); this.runtime.stop(); }
}
