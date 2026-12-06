import test from 'node:test';
import assert from 'node:assert/strict';
import { b, flow, op, project, special, v } from '../content/kit.mjs';
import { Runtime } from '../core/runtime.mjs';
import { limits } from '../core/values.mjs';

const start = (id, body) => flow(id, id, { type: 'start' }, body);
const custom = (id, name, body) => flow(id, id, { type: 'custom', name }, body);
const send = (name, value = true) => b('send', { name, value });
const wait = seconds => b('wait', { seconds });
const mark = value => b('listAdd', { variable: 'log', value });
const count = () => b('change', { variable: 'n', amount: 1 });
const call = workflow => b('call', { workflow });
const timer = action => b('timer', { target: 'clock', action });
const finished = body => flow('done', 'Bell', { type: 'timer', source: 'clock' }, body);
const ask = () => b('ask', { kind: 'number', question: 'A number?', variable: 'n' });
function runtime(flows, duration = 1, options = {}) {
  const p = project('Scheduler bench', [['n', 'Count', 'number', 0], ['log', 'Log', 'list', []]],
    [['clock', 'Clock', 'timer', { duration }]], flows);
  return new Runtime(p, options).run();
}

test('equal-time timer finish, waits and variable-change listeners enter the ready queue in order', () => {
  const after = bodies => [
    ...bodies,
    finished([mark('first listener'), count()]),
    flow('otherBell', 'Second bell', { type: 'timer', source: 'clock' }, [mark('second listener')]),
    flow('changed', 'Count changed', { type: 'variable', source: 'n' }, [mark('variable change')])
  ];
  const earlierTimer = runtime(after([start('main', [timer('start'), wait(1), mark('wake')])])).advance(1000);
  assert.deepEqual(earlierTimer.variable('log'), ['first listener', 'second listener', 'wake', 'variable change']);
  const earlierWait = runtime(after([start('sleeper', [wait(1), mark('wake')]), start('starter', [timer('start')])])).advance(1000);
  assert.deepEqual(earlierWait.variable('log'), ['wake', 'first listener', 'second listener', 'variable change']);
});

test('simultaneous explicit input and change notifications preserve enqueue order and captured values', () => {
  const r = runtime([
    start('request', [ask(), mark('after answer')]),
    custom('external', 'ping', [mark(special('event'))]),
    flow('watch', 'Watch', { type: 'variable', source: 'n' }, [mark(special('event'))])
  ]).advance();
  const id = r.prompts[0].id;
  r.emit('custom', 'ping', 'first');
  assert.throws(() => r.answer(id, 'wrong type'));
  assert.equal(r.prompts[0].id, id);
  assert.equal(r.answer(id, 7), true);
  r.emit('custom', 'ping', 'last');
  r.advance();
  // Second ping queues behind the first invocation of the same workflow.
  assert.deepEqual(r.variable('log'), ['first', 7, 'after answer', 'last']);
  assert.equal(r.answer(id, 8), false);
});

test('pausing a finished or stopped countdown keeps the next Start a fresh run', () => {
  for (const state of ['finished', 'stopped']) {
    const controls = state === 'finished' ? [wait(2)] : [wait(0.7), timer('stop'), wait(1.3)];
    const r = runtime([
      start('main', [timer('start'), ...controls, timer('pause'), timer('start')]),
      finished([mark(special('clock'))])
    ]).advance(2000);
    assert.equal(r.property('clock', 'running'), true, state);
    assert.equal(r.property('clock', 'elapsed'), 0, state);
    r.advance(999); assert.deepEqual(r.variable('log'), state === 'finished' ? [1] : []);
    r.advance(1); assert.deepEqual(r.variable('log'), state === 'finished' ? [1, 3] : [3]);
  }
});

test('all positive countdowns allow virtual time to advance, even below one millisecond', () => {
  const r = runtime([start('main', [timer('start')]), finished([count(), timer('start')])], 0.0001);
  assert.equal(r.pump(12, 100), true);
  assert.equal(r.clock.now, 12);
  assert.equal(r.variable('n'), 12);
});

test('paced self-broadcast can queue the next event before waiting indefinitely', () => {
  const r = runtime([
    start('main', [send('pulse')]),
    custom('pulse', 'pulse', [count(), send('pulse'), wait(0.001)])
  ]).advance(13000);
  assert.equal(r.error, null);
  assert.equal(r.variable('n'), 13001);
  assert.equal(r.pendingCount, 1);
  assert.equal(r.scheduler.events.length, 1);
  r.stop();
  assert.equal(r.pendingCount + r.scheduler.events.length + r.scheduler.ready.length + r.active.size, 0);
});

test('two event workflows bouncing without any time or input still stop within budget', () => {
  const r = runtime([start('main', [send('a')]), custom('a', 'a', [send('b')]), custom('b', 'b', [send('a')])]);
  assert.equal(r.pump(0, limits.immediate + 20), true);
  assert.equal(r.status, 'error');
  assert.equal(r.clock.now, 0);
  assert.ok(r.error.blockId);
  assert.equal(r.active.size + r.pendingCount + r.scheduler.events.length, 0);
});

test('an overloaded input reply fails atomically and preserves the failing block', () => {
  const r = runtime([start('main', [ask(), mark('answered')])]).advance();
  const {id, blockId} = r.prompts[0];
  for (let i = 0; i < limits.queue - 1; i++) r.emit('custom', 'burst');
  assert.equal(r.answer(id, 7), false);
  assert.equal(r.status, 'error');
  assert.equal(r.error.blockId, blockId);
  assert.equal(r.variable('n'), 0);
  assert.equal(r.prompts.length + r.active.size + r.scheduler.ready.length + r.scheduler.events.length, 0);
  r.run().advance();
  assert.equal(r.answer(id, 99), false);
  assert.equal(r.answer(r.prompts[0].id, 8), true);
  r.advance();
  assert.deepEqual(r.variable('log'), ['answered']);
});

test('independent ready workflows all progress even with a busy trigger FIFO', () => {
  const r = runtime([
    custom('slow', 'work', [wait(0.001), mark(special('event'))]),
    custom('fast', 'work', [count()]),
    custom('stopper', 'done', [mark('sibling')])
  ]).advance();
  for (let i = 0; i < 80; i++) r.emit('custom', 'work', i);
  r.emit('custom', 'done');
  assert.equal(r.pump(0, 10), false);
  assert.deepEqual(r.variable('log'), ['sibling']);
  assert.ok(r.variable('n') > 0 && r.variable('n') < 80);
  r.advance(80);
  assert.equal(r.variable('n'), 80);
  assert.deepEqual(r.variable('log'), ['sibling', ...Array.from({length:80}, (_,i) => i)]);
});

test('the nearest For each supplies Current item inside nested repeats and restores outer items', () => {
  const r = runtime([start('main', [
    b('each', { list: ['A', 'B'] }, [
      b('repeat', { count: 2 }, [mark(op('join', special('item'), special('iteration')))]),
      b('each', { list: ['x'] }, [b('repeat', { count: 1 }, [mark(special('item'))])]),
      mark(special('item'))
    ])
  ])]).advance();
  assert.equal(r.error, null);
  assert.deepEqual(r.variable('log'), ['A1', 'A2', 'x', 'A', 'B1', 'B2', 'x', 'B']);
});

test('loop bindings, Break, Continue and Return are confined to the current call', () => {
  const r = runtime([
    start('main', [b('each', { list: ['A','B'] }, [call('part'), mark(special('item'))]), mark('end')]),
    flow('part', 'Part', { type:'manual' }, [
      b('repeat', { count:3 }, [
        b('if', {condition:op('eq',special('iteration'),1)}, [b('continue')]),
        mark(special('iteration')), b('break')
      ]),
      b('repeat', {count:2}, [b('return'), mark('after return')]), mark('after callee')
    ])
  ]).advance();
  assert.deepEqual(r.variable('log'), [2,'A',2,'B','end']);
  const innerRead = mark(special('item'));
  const noCapture = runtime([
    start('main', [b('each', { list:['outer'] }, [call('sub')])]),
    flow('sub', 'Sub', {type:'manual'}, [innerRead])
  ]).advance();
  assert.equal(noCapture.status, 'error');
  assert.equal(noCapture.error.workflowId, 'sub');
  assert.equal(noCapture.error.blockId, innerRead.id);
});

test('project Stop freezes elapsed time, removes paused input and wakes, and Reset restores the definition', () => {
  const r = runtime([
    start('sleeper', [timer('start'), wait(3), mark('old wake')]),
    start('request', [ask(), mark('old answer')]), finished([mark('old timer')])
  ]).advance(350);
  const stale = r.prompts[0].id;
  r.pause(); r.advance(2000);
  assert.equal(r.clock.now, 350);
  r.stop(); r.advance(2000);
  assert.equal(r.property('clock', 'elapsed'), 0.35);
  assert.equal(r.answer(stale, 4), false);
  assert.equal(r.scheduler.nextTime(), Infinity);
  r.reset();
  assert.equal(r.clock.now, 0); assert.equal(r.property('clock', 'elapsed'), 0);
  assert.deepEqual(r.variable('log'), []);
  r.run().advance(1000);
  assert.deepEqual(r.variable('log'), ['old timer']);
  assert.equal(r.prompts.length, 1);
});

test('step considers one empty interval wake and stays paused between debugger actions', () => {
  const r = runtime([
    flow('pulse', 'Pulse', {type:'interval',seconds:0.25}, []),
    start('slow', [wait(1), mark('done')])
  ]);
  r.step(); assert.equal(r.clock.now, 0);
  for (let i=1; i<=4; i++) {
    r.step(); assert.equal(r.clock.now,i*250); assert.equal(r.status,'paused');
  }
  assert.deepEqual(r.variable('log'),['done']);
});

test('one unusable selection option is explained before an impossible prompt can open', () => {
  const badQuestion = b('ask', { kind:'selection', variable:'n', question:'Choose a number', choices:[1,'two'] });
  const r = runtime([start('asker', [badQuestion])]).advance();
  assert.equal(r.status, 'error');
  assert.equal(r.error.blockId, badQuestion.id);
  assert.match(r.error.message,/choice.*Count.*number/);
  assert.equal(r.prompts.length + r.active.size, 0);
});

test('a broken trace observer cannot leave pending runtime resources or escape the engine', () => {
  const r = runtime([start('main', [timer('start'), wait(2)])], 1, { observe(entry) {
    if(entry.kind === 'wait' || entry.kind === 'error') throw new Error('Recorder was disconnected.');
  }});
  assert.doesNotThrow(() => r.advance(100));
  assert.equal(r.status,'error'); assert.equal(r.error.message,'Recorder was disconnected.');
  assert.equal(r.scheduler.events.length + r.scheduler.ready.length + r.active.size, 0);
  assert.equal(r.property('clock','running'),false);
});

test('zero-time waits do not reset the immediate budget, while positive sub-millisecond waits do advance time', () => {
  const immediate = runtime([start('main',[b('forever',{},[wait(0)])])]).advance();
  assert.equal(immediate.status,'error'); assert.equal(immediate.clock.now,0);
  const paced = runtime([start('main',[b('forever',{},[count(),wait(0.0001)])])]).advance(20);
  assert.equal(paced.error,null); assert.equal(paced.variable('n'),21);
});

test('a bounded slice that stops or goes to sleep on its last instruction is caught up', () => {
  const stop = runtime([start('main', [b('stop',{scope:'all workflows'})])]);
  assert.equal(stop.pump(500,1),true); assert.equal(stop.status,'stopped'); assert.equal(stop.clock.now,0);
  const sleep = runtime([start('main',[wait(1),mark('later')])]);
  assert.equal(sleep.pump(500,1),true); assert.equal(sleep.clock.now,500);
  assert.deepEqual(sleep.variable('log'),[]); sleep.advance(500); assert.deepEqual(sleep.variable('log'),['later']);
});
