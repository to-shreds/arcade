import { blocks } from './registry.mjs';
import { evaluate } from './expressions.mjs';
import { globalType } from './globals.mjs';
import { ensure, copy, display, list, number, truth, limits } from './values.mjs';
import { gridPosition } from './playground.mjs';

const seq = (blocks) => ({ kind: 'sequence', blocks, index: 0 });
function invocation(task, workflow) {
  task.stack.push({ kind: 'call', workflow }, seq(workflow.blocks));
}
export function newTask(workflow, event, cause) {
  const task = { root: workflow.id, event, cause, stack: [], waiting: false, ended: false, blockId: null };
  invocation(task, workflow);
  return task;
}
export function currentCall(task) {
  return task.stack.findLast((f) => f.kind === 'call')?.workflow;
}
function loopFrame(task, type) {
  for (let i = task.stack.length - 1; i >= 0; i--) {
    const frame = task.stack[i];
    if (frame.kind === 'call') break;
    if (frame.kind === 'loop' && (!type || frame.block.type === type)) return frame;
  }
}
function context(run, task) {
  const ctx = {
    v: (id) => run.variable(id),
    initial: (id) => run.vars.get(id).initial,
    get: (id, key) => run.property(id, key),
    set: (id, v) => run.setVar(id, v, task),
    put: (id, key, v) => run.setProperty(id, key, v, task),
    output: (id, v) => run.output(id, v, task),
    move(id, x, y, delta) {
      const props = run.state.objects[id];
      const next = {
        x: gridPosition('x', x + (delta ? props.x : 0)),
        y: gridPosition('y', y + (delta ? props.y : 0))
      };
      Object.assign(props, next);
      run.record('move', 'Moved ' + run.objects.get(id).name + ' to ' + next.x + ', ' + next.y, task, {
        target: id,
        ...next
      });
    },
    e: (expr) =>
      evaluate(expr, {
        random: run.random,
        variable: ctx.v,
        property: ctx.get,
        special(key) {
          if(globalType(key))return run.global(key);
          if (key === 'event') return copy(task.event.value);
          if (key === 'clock') return run.clock.now / 1000;
          if (key === 'iteration') {
            const enclosing = loopFrame(task);
            ensure(enclosing, 'Current iteration needs a surrounding loop.');
            return enclosing.iteration;
          }
          const each = loopFrame(task, 'each');
          ensure(each, 'Current item needs a For each loop.');
          return each.items[each.iteration - 1];
        }
      }),
    branch(b) {
      const options = [{ when: b.args.condition, body: b.body }, ...b.elseIf];
      for (const [index, opt] of options.entries()) {
        const result = truth(ctx.e(opt.when));
        run.record('condition', (index ? 'Otherwise if' : 'If') + ' was ' + result, task, {
          result,
          branch: index
        });
        if (result) {
          task.stack.push(seq(opt.body));
          return;
        }
      }
      task.stack.push(seq(b.otherwise));
    },
    loop(b) {
      const frame = { kind: 'loop', block: b, iteration: 0 };
      if (b.type === 'repeat') {
        frame.total = ctx.e(b.args.count);
        ensure(Number.isSafeInteger(frame.total) && frame.total >= 0, 'Use a whole repeat count of zero or more.');
      }
      if (b.type === 'each') {
        frame.items = copy(list(ctx.e(b.args.list)));
        frame.total = frame.items.length;
      }
      task.stack.push(frame);
    },
    leaveLoop(exit) {
      const f = loopFrame(task);
      ensure(f, 'This instruction needs a surrounding loop.');
      task.stack.length = task.stack.indexOf(f) + (exit ? 0 : 1);
    },
    wait(seconds) {
      number(seconds);
      ensure(seconds >= 0 && seconds <= 86400, 'Wait needs 0 to 86,400 seconds.');
      const ms = seconds === 0 ? 0 : Math.max(1, Math.round(seconds * 1000));
      task.waiting = true;
      run.scheduler.later(run.clock.now + ms, 'wake', task);
      run.record('wait', 'Wait ' + seconds + ' seconds', task, { seconds });
    },
    timer: (id, action) => run.controlTimer(id, action, task),
    ask: (a) => run.ask(task, a, ctx.e),
    audio: (action, value) =>
      run.record(
        'audio',
        action === 'speak' ? 'Speak “' + value + '”' : action === 'silence' ? 'Stopped sound' : 'Played ' + value,
        task,
        { action, value }
      ),
    call(id) {
      ensure(
        task.stack.filter((f) => f.kind === 'call').length < limits.calls,
        'Too many nested calls. Check whether a workflow calls itself.'
      );
      const w = run.flows.get(id);
      run.record('call', 'Called ' + w.name, task, { target: id });
      invocation(task, w);
    },
    endCall() {
      task.stack.length = task.stack.findLastIndex((f) => f.kind === 'call');
    },
    send(name, value) {
      run.enqueue('custom', name, value, task.cause, run.origin(task));
      run.record('broadcast', 'Sent ' + name, task, { name, value });
    },
    enable: (id, on) => run.enable(id, on),
    stop(scope) {
      if (scope === 'all workflows') run.stop();
      else task.stack.length = 0;
    },
    restart() {
      const w = currentCall(task);
      ctx.endCall();
      invocation(task, w);
    }
  };
  return ctx;
}
export function executeOne(run, task) {
  const ctx = context(run, task);
  while (task.stack.length) {
    const frame = task.stack.at(-1);
    if (frame.kind === 'call' || (frame.kind === 'sequence' && frame.index >= frame.blocks.length)) {
      task.stack.pop();
      continue;
    }
    const b = frame.kind === 'loop' ? frame.block : frame.blocks[frame.index++];
    task.blockId = b.id;
    run.location = { workflowId: currentCall(task).id, blockId: b.id };
    // A serial self-trigger can enqueue its next invocation before it waits.
    // Count immediate work across that lineage only while virtual time is stationary.
    if (task.cause.time !== run.clock.now) {
      task.cause.time = run.clock.now;
      task.cause.steps = 0;
    }
    ensure(
      ++task.cause.steps <= limits.immediate,
      'This workflow keeps running without waiting. Check its loops and events.'
    );
    if (frame.kind === 'loop') {
      let again = true;
      if (frame.total !== undefined) again = frame.iteration < frame.total;
      else if (b.type === 'while' || b.type === 'until') {
        const result = truth(ctx.e(b.args.condition));
        again = b.type === 'while' ? result : !result;
        run.record('condition', 'Loop condition was ' + result, task, { result });
      }
      if (!again) {
        task.stack.pop();
        run.record('loopEnd', 'Finished loop', task);
        return true;
      }
      frame.iteration++;
      run.record(
        'iteration',
        'Iteration ' + frame.iteration + (frame.total !== undefined ? ' of ' + frame.total : ''),
        task,
        {
          iteration: frame.iteration,
          loopType: b.type,
          loopDepth: task.stack.filter((f) => f.kind === 'loop').length
        }
      );
      task.stack.push(seq(b.body));
      return true;
    }
    run.record('instruction', blocks[b.type].label, task, { type: b.type });
    blocks[b.type].execute(ctx, b.args, b);
    return true;
  }
  task.ended = true;
  return false;
}
