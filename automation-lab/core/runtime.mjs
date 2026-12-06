import { validateProject } from './model.mjs';
import { globalValue, globalType } from './globals.mjs';
import { evaluate } from './expressions.mjs';
import { VirtualClock, Scheduler, Trace } from './scheduler.mjs';
import { newTask, currentCall, executeOne } from './interpreter.mjs';
import { validProps, propertyValue, gridPosition } from './playground.mjs';
import {
  copy,
  display,
  ensure,
  limits,
  number,
  own,
  same,
  string,
  truth,
  valueOf,
  list,
  randomSource,
  initialValue
} from './values.mjs';

export class Runtime {
  constructor(project, { clock = new VirtualClock(), random = randomSource(1), input, observe, wallNow, timeline } = {}) {
    // Keep a private program snapshot for the entire run.
    this.project = copy(validateProject(project));
    this.clock = clock;
    // Tests and challenge simulations use a fixed epoch plus virtual time. Studio injects the device clock.
    this.wallNow = wallNow ?? (() => Date.UTC(2000,0,1)+this.clock.now);
    this.random = random;
    this.input = input;
    this.trace = new Trace(observe);
    this.timeline = timeline;
    this.scheduler = new Scheduler(clock);
    this.epoch = 0;
    this.vars = new Map(this.project.variables.map((x) => [x.id, x]));
    this.objects = new Map(this.project.objects.map((x) => [x.id, x]));
    this.flows = new Map(this.project.workflows.map((x) => [x.id, x]));
    this.reset();
  }
  reset() {
    this.stop();
    this.clock.reset();
    this.trace.clear();
    this.timelineTask = 0;
    this.error = null;
    this.location = null;
    this.status = 'idle';
    this.state = {
      variables: Object.fromEntries([...this.vars].map(([id, v]) => [id, copy(v.initial)])),
      objects: Object.fromEntries([...this.objects].map(([id, o]) => [id, copy(o.props)]))
    };
    this.timers = new Map(
      [...this.objects]
        .filter(([, o]) => o.type === 'timer')
        .map(([id]) => [id, { state: 'stopped', elapsed: 0, since: 0 }])
    );
    this.enabled = new Map([...this.flows.keys()].map((id) => [id, true]));
  }
  run() {
    this.reset();
    this.status = 'running';
    this.enqueue('start', '', true);
    for (const w of this.flows.values()) if (w.trigger.type === 'interval') this.interval(w);
    return this;
  }
  stop() {
    if (this.timers)
      for (const [id, t] of this.timers) {
        t.elapsed = this.elapsed(id);
        t.state = 'stopped';
      }
    this.epoch++;
    this.scheduler.clear();
    this.active = new Map();
    this.pending = new Map();
    this.pendingCount = 0;
    this.prompts = [];
    this.promptNumber = 0;
    this.status = 'stopped';
  }
  pause() {
    if (this.status === 'running') this.status = 'paused';
  }
  resume() {
    if (this.status === 'paused') this.status = 'running';
  }
  clearHistory() {
    this.trace.clear();
  }
  get armed() {
    return this.status === 'running' || this.status === 'paused';
  }
  record(kind, message, task = null, details = {}) {
    const entry = {
      kind,
      time: this.clock.now,
      message,
      workflowId: task ? (currentCall(task)?.id ?? task.root) : null,
      blockId: task?.blockId ?? null,
      ...details
    };
    this.trace.add(entry);
    if(this.timeline)this.timeline({...entry,taskId:task?.timelineId??null,origin:kind==='start'?task?.event.origin:null});
  }
  origin(task) {
    return this.timeline&&task?{time:this.clock.now,workflowId:currentCall(task)?.id??task.root,blockId:task.blockId,taskId:task.timelineId}:undefined;
  }
  fail(error, task, objectId) {
    const info = {
      message: error.message,
      blockId: task?.blockId ?? null,
      workflowId: task ? (currentCall(task)?.id ?? task.root) : null,
      ...(objectId?{objectId}:{})
    };
    // A trace observer can itself report an error. It must never prevent cancellation.
    try {
      this.record('error', info.message, task);
    } catch {}
    this.stop();
    this.status = 'error';
    this.error = info;
  }
  global(key) {return globalValue(key,this.wallNow(),this.clock.now);}
  variable(id) {
    ensure(this.vars.has(id), 'That variable no longer exists.');
    return copy(this.state.variables[id]);
  }
  property(id, key) {
    const o = this.objects.get(id);
    ensure(o, 'That playground object no longer exists.');
    if (o.type === 'timer' && key === 'elapsed') return this.elapsed(id) / 1000;
    if (o.type === 'timer' && key === 'running') return this.timers.get(id).state === 'running';
    ensure(own(this.state.objects[id], key), 'This object has no ' + key + ' property.');
    return this.state.objects[id][key];
  }
  elapsed(id) {
    const t = this.timers.get(id);
    return t.elapsed + (t.state === 'running' ? this.clock.now - t.since : 0);
  }
  setVar(id, value, task) {
    const v = this.vars.get(id);
    ensure(v, 'That variable no longer exists.');
    valueOf(v.type, value);
    const changed = !same(this.state.variables[id], value);
    if (changed) this.enqueue('variable', id, value, task?.cause, this.origin(task));
    this.state.variables[id] = copy(value);
    this.record('variable', v.name + ' is now ' + display(value), task, {
      target: id,
      value: copy(value),
      changed
    });
  }
  setProperty(id, key, value, task) {
    const o = this.objects.get(id),
      props = this.state.objects[id];
    ensure(o && own(props, key), 'That object property no longer exists.');
    const next = { ...props, [key]: propertyValue(key, value) };
    validProps(o.type, next);
    const changed = !same(props[key], value);
    if (changed && ((o.type === 'slider' && key === 'value') || (o.type === 'switch' && key === 'on')))
      this.enqueue(o.type, id, value, task?.cause, this.origin(task));
    this.state.objects[id] = next;
    this.record('property', o.name + ' ' + key + ' = ' + display(value), task, {
      target: id,
      property: key,
      value,
      changed
    });
  }
  moveObject(id,x,y,delta,task){
    const props=this.state.objects[id];
    ensure(props,'That playground object no longer exists.');
    const next={x:gridPosition('x',x+(delta?props.x:0)),y:gridPosition('y',y+(delta?props.y:0))};
    // A new property record also keeps live rendering and change detection consistent.
    this.state.objects[id]={...props,...next};
    this.record('move','Moved '+this.objects.get(id).name+' to '+next.x+', '+next.y,task,{target:id,...next});
  }
  pressAction(o){
    const a=o.onPress;if(!a)return;
    if(a.type==='move'){
      const [x,y]={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[a.direction];
      this.moveObject(a.target,x,y,true,null);return;
    }
    const v=this.vars.get(a.variable);
    const value=a.type==='clear'?initialValue(v.type):evaluate(a.value,{
      random:this.random,variable:id=>this.variable(id),property:(id,key)=>this.property(id,key),
      special:key=>{
        if(globalType(key))return this.global(key);
        if(key==='clock')return this.clock.now/1000;
        throw new Error('This value is available only inside a workflow.');
      }
    });
    this.setVar(v.id,value,null);
  }
  output(id, value, task) {
    const o = this.objects.get(id);
    const key = o.type === 'text' ? 'text' : 'value';
    const rendered = key === 'text' ? string(display(value)) : number(value);
    this.setProperty(id, key, rendered, task);
    this.record('display', 'Displayed ' + display(rendered), task, { target: id, value: rendered });
  }
  controlTimer(id, action, task) {
    const t = this.timers.get(id);
    ensure(t, 'That timer no longer exists.');
    if (action === 'start' && t.state === 'running') return;
    if (action === 'pause' && t.state !== 'running') return;
    this.scheduler.cancel('timer:' + id);
    const elapsed = this.elapsed(id);
    if (action === 'start') {
      const startingElapsed = t.state === 'paused' ? elapsed : 0;
      if(this.timeline)t.timelineOrigin=this.origin(task);
      const seconds = this.property(id, 'duration');
      if (seconds > 0) {
        const length = Math.max(1, Math.round(seconds * 1000));
        this.scheduler.later(this.clock.now + Math.max(0, length - startingElapsed), 'timer', id, 'timer:' + id);
      }
      t.elapsed = startingElapsed;
      t.since = this.clock.now;
      t.state = 'running';
    } else {
      t.elapsed = action === 'reset' ? 0 : elapsed;
      t.state = action === 'pause' ? 'paused' : 'stopped';
    }
    this.record('timer', this.objects.get(id).name + ' · ' + action, task, { target: id, action });
  }
  interval(w) {
    this.scheduler.later(this.clock.now + Math.round(w.trigger.seconds * 1000), 'interval', w, 'interval:' + w.id);
  }
  enable(id, on) {
    if (this.enabled.get(id) === on) return;
    const w = this.flows.get(id);
    if (w.trigger.type === 'interval') {
      this.scheduler.cancel('interval:' + id);
      if (on) this.interval(w);
    }
    this.enabled.set(id, on);
  }
  enqueue(type, source = '', value = true, cause = { steps: 0 }, origin) {
    if (!this.armed) return;
    this.scheduler.later(this.clock.now, 'event', { type, source, value: copy(value), cause, ...(origin?{origin}:{}) });
  }
  emit(type, source = '', value = true) {
    if (this.status !== 'running') return;
    try {
      this.enqueue(type, source, value);
    } catch (e) {
      this.fail(e);
    }
  }
  interact(id, value) {
    if (this.status !== 'running') return;
    try {
      if (id === null) {
        this.emit('tap', '', true);
        return;
      }
      const o = this.objects.get(id);
      ensure(o, 'That object no longer exists.');
      if (!this.property(id, 'visible')) return;
      // Apply the optional shortcut once, before listeners run. Identical writes still obey
      // the original variable-change semantics; the any-button event fires for every press.
      if(o.type==='button')this.pressAction(o);
      this.enqueue('touch', id, true);
      if (o.type === 'button') {
        this.enqueue('button', id, true);
        if([...this.flows.values()].some(w=>w.trigger.type==='anyButton'&&this.enabled.get(w.id)))this.enqueue('anyButton','',o.name);
      }
      if (o.type === 'switch')
        this.setProperty(id, 'on', value === undefined ? !this.property(id, 'on') : truth(value));
      if (o.type === 'slider') this.setProperty(id, 'value', number(value));
    } catch (e) {
      this.fail(e,null,this.objects.has(id)?id:undefined);
    }
  }
  ask(task, args, evaluate) {
    const question = string(evaluate(args.question)),
      choices = args.kind === 'selection' ? list(evaluate(args.choices)) : [];
    ensure(args.kind !== 'selection' || choices.length, 'Add at least one choice.');
    const destination = this.vars.get(args.variable);
    if (args.kind === 'selection') {
      try {
        for (const choice of choices) valueOf(destination.type, choice);
      } catch {
        throw new Error('Every choice must fit ' + destination.name + ', a ' + destination.type + ' variable.');
      }
    } else
      ensure(
        destination.type === args.kind,
        'This question needs a ' + args.kind + ' variable to hold the answer.'
      );
    const id = this.epoch + '-' + ++this.promptNumber;
    const prompt = {
      id,
      workflowId: currentCall(task).id,
      blockId: task.blockId,
      kind: args.kind,
      question,
      choices: copy(choices),
      variable: args.variable,
      task
    };
    task.waiting = true;
    this.prompts.push(prompt);
    this.record('input', question, task, { inputKind: args.kind });
    const answer = this.input?.({ id, kind: args.kind, question, choices: copy(choices) });
    if (answer !== undefined) this.answer(id, answer);
  }
  answer(id, value) {
    const i = this.prompts.findIndex((p) => p.id === id);
    if (i < 0 || !this.armed) return false;
    const p = this.prompts[i];
    if (p.kind === 'selection')
      ensure(
        p.choices.some((x) => same(x, value)),
        'Choose one of the offered answers.'
      );
    else valueOf(p.kind, value);
    valueOf(this.vars.get(p.variable).type, value);
    // Check space for both the variable notification and the wake before consuming the prompt.
    // Invalid user answers remain recoverable. Exhausted scheduler space ends the run.
    const slots = same(this.state.variables[p.variable], value) ? 1 : 2;
    try {
      ensure(
        this.scheduler.events.length + slots <= limits.queue,
        'Too many events are waiting to accept this answer. Check for repeated events.'
      );
      this.prompts.splice(i, 1);
      p.task.cause = { steps: 0 };
      this.setVar(p.variable, value, p.task);
      this.scheduler.later(this.clock.now, 'wake', p.task);
    } catch (error) {
      this.fail(error, p.task);
      return false;
    }
    return true;
  }
  cancelInput(id) {
    const i = this.prompts.findIndex((p) => p.id === id);
    if (i < 0) return;
    const [p] = this.prompts.splice(i, 1);
    p.task.stack.length = 0;
    p.task.waiting = false;
    this.scheduler.ready.push(p.task);
  }
  admit(w, event) {
    if (this.active.has(w.id)) {
      ensure(
        this.pendingCount < limits.queue,
        'Too many triggers are waiting. Check for a workflow sending events to itself.'
      );
      if (!this.pending.has(w.id)) this.pending.set(w.id, []);
      this.pending.get(w.id).push(event);
      this.pendingCount++;
      return;
    }
    const task = newTask(w, event, event.cause);
    if(this.timeline)task.timelineId=++this.timelineTask;
    this.active.set(w.id, task);
    this.scheduler.ready.push(task);
    this.record('start', w.name + ' started', task, { trigger: w.trigger.type });
  }
  deliver(entry) {
    if (entry.kind === 'wake') {
      entry.data.waiting = false;
      this.scheduler.ready.push(entry.data);
      return;
    }
    if (entry.kind === 'interval') {
      const w = entry.data;
      if (this.enabled.get(w.id)) {
        this.admit(w, { value: true, cause: { steps: 0 } });
        this.interval(w);
      }
      return;
    }
    if (entry.kind === 'timer') {
      const id = entry.data,
        t = this.timers.get(id);
      t.elapsed = this.elapsed(id);
      t.state = 'finished';
      this.dispatch({ type: 'timer', source: id, value: t.elapsed / 1000, cause: { steps: 0 }, ...(t.timelineOrigin?{origin:t.timelineOrigin}:{}) });
      return;
    }
    this.dispatch(entry.data);
  }
  dispatch(event) {
    for (const w of this.flows.values()) {
      const t = w.trigger;
      if (!this.enabled.get(w.id) || t.type !== event.type || t.type === 'manual' || t.type === 'interval')
        continue;
      if ((t.source ?? t.name ?? '') === event.source) this.admit(w, event);
    }
  }
  finish(task) {
    if(this.timeline)this.timeline({kind:'finish',time:this.clock.now,workflowId:task.root,taskId:task.timelineId,blockId:null,message:'Finished'});
    this.active.delete(task.root);
    const queue = this.pending.get(task.root);
    if (queue?.length) {
      const event = queue.shift();
      this.pendingCount--;
      if (!queue.length) this.pending.delete(task.root);
      this.admit(this.flows.get(task.root), event);
    }
  }
  tick(target) {
    let task = null,
      transitions = 0;
    try {
      while (this.armed) {
        if (++transitions > 128) return true;
        let entry;
        while ((entry = this.scheduler.due())) this.deliver(entry);
        task = this.scheduler.ready.shift();
        if (task) {
          const acted = executeOne(this, task);
          if (this.armed) {
            if (task.ended) this.finish(task);
            else if (!task.waiting) this.scheduler.ready.push(task);
          }
          if (acted) return true;
          continue;
        }
        const next = this.scheduler.nextTime();
        if (!Number.isFinite(next) || next > target) return false;
        this.clock.advanceTo(next);
      }
    } catch (error) {
      this.fail(error, task);
    }
    return false;
  }
  /** Execute a bounded slice through an absolute virtual time. False means more work is ready. */
  pump(target = this.clock.now, limit = 200) {
    ensure(Number.isFinite(target) && target >= this.clock.now, 'Virtual time must move forward.');
    if (this.status !== 'running') return true;
    for (let i = 0; i < limit; i++)
      if (!this.tick(target)) {
        if (this.status === 'running') this.clock.advanceTo(target);
        return true;
      }
    if (this.status !== 'running') return true;
    if (!this.scheduler.ready.length && this.scheduler.nextTime() > target) {
      this.clock.advanceTo(target);
      return true;
    }
    return false;
  }
  advance(ms = 0, limit = 150000) {
    ensure(Number.isFinite(ms) && ms >= 0, 'Advance by a positive duration.');
    ensure(this.pump(this.clock.now + ms, limit), 'This test reached its instruction budget.');
    return this;
  }
  step() {
    if (this.status === 'idle' || this.status === 'stopped') this.run();
    this.pause();
    if (this.status === 'paused') {
      if (this.tick(this.clock.now)) return;
      const due = this.scheduler.nextTime();
      if (Number.isFinite(due)) this.tick(due);
    }
  }
}
export const createRuntime = (project, options) => new Runtime(project, options);
