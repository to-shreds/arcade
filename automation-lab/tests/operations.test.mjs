import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expressions } from '../core/expressions.mjs';
import { makeObject, makeVariable, makeWorkflow, newProject } from '../core/model.mjs';
import { blocks, createBlock, triggers } from '../core/registry.mjs';
import { Runtime } from '../core/runtime.mjs';

const executedBlocks = new Set();
const executedExpressions = new Set();
const firedTriggers = new Set();

function bench() {
  const project = newProject('Operation checks', 'project');
  project.variables = [
    makeVariable('Count', 'number', 0, 'count'),
    makeVariable('Text', 'text', '', 'text'),
    makeVariable('Flag', 'boolean', false, 'flag'),
    makeVariable('List', 'list', [], 'list'),
    makeVariable('Answers', 'list', [], 'answers')
  ];
  project.objects = [
    ['Screen','text'], ['Press','button'], ['Toggle','switch'], ['Light','light'],
    ['Clock','timer'], ['ClockTwo','timer'], ['Figure','character'], ['Gauge','slider']
  ].map(([name, type], slot) => makeObject(name, type, slot, 'obj' + name));
  let nextBlock = 0;
  const block = (type, args = {}, body = [], otherwise = []) => {
    const result = createBlock(type, project, 'block' + ++nextBlock);
    Object.assign(result.args, args);
    if ('body' in result) result.body = body;
    if ('otherwise' in result) result.otherwise = otherwise;
    return result;
  };
  const flow = (id, trigger, body) => ({...makeWorkflow(id, trigger, id), blocks: body});
  const events = [];
  function start(workflows, options = {}) {
    project.workflows = workflows;
    const runtime = new Runtime(project, {
      ...options,
      observe(event) {
        events.push(event);
        if (event.kind === 'instruction') executedBlocks.add(event.type);
        if (event.kind === 'start') firedTriggers.add(event.trigger);
        if (event.kind === 'call') firedTriggers.add('manual');
      }
    });
    runtime.run().advance();
    assert.equal(runtime.error, null, runtime.error?.message);
    return runtime;
  }
  return { project, block, flow, events, start };
}

const variable = id => ({var: id});
const op = (name, ...args) => ({op: name, args});

test('every expression runs inside a real list action and produces the expected typed result', () => {
  const {block, flow, start} = bench();
  const cases = [
    ['add', [2.5, -1], 1.5], ['sub', [2, 5], -3], ['mul', [-3, 4], -12],
    ['div', [7, 2], 3.5], ['mod', [11, 3], 2], ['min', [-5, -7], -7], ['max', [0, 19], 19],
    ['round', [2.8], 3], ['abs', [-4.5], 4.5], ['random', [-3, 2], 2],
    ['eq', [[1, '2'], [1, '2']], true], ['ne', [true, 1], true],
    ['gt', [1, 1], false], ['lt', [-1, 0], true], ['ge', [0, 0], true], ['le', [1, 2], true],
    ['between', [0, 0, 2], true], ['contains', ['rabbit', 'bit'], true],
    ['empty', [[]], true], ['true', [false], false], ['false', [false], true],
    ['AND', [true, false], false], ['OR', [false, true], true],
    ['NOT', [false], true], ['XOR', [true, true], false], ['NAND', [true, false], true], ['NOR', [false, false], true],
    ['join', ['Score ', 12], 'Score 12'], ['text', [-3.5], '-3.5'], ['number', [' -2.5e2 '], -250],
    ['length', ['a🍎b'], 3], ['slice', ['a🍎b', 2, 1], '🍎'],
    ['count', [['one', true]], 2], ['at', [['one', true], 2], true], ['pick', [['A', 'B', 'C']], 'C']
  ];
  const instructions = cases.map(([name, args]) => block('listAdd', {variable:'answers', value:op(name,...args)}));
  const run = start([flow('main', {type:'start'}, instructions)], {random:() => 0.99});
  assert.deepEqual(run.variable('answers'), cases.map(([, , result]) => result));
  for (const [name] of cases) executedExpressions.add(name);
});

test('object actions, labels, audio requests and explicit list mutations retain independent state', () => {
  const {project, block, flow, events, start} = bench();
  const writes = [
    ['display',{target:'objScreen',value:'A'}], ['append',{target:'objScreen',value:'B'}], ['clear',{target:'objScreen'}],
    ['set',{variable:'list',value:['old', 'keep']}], ['listReplace',{variable:'list',index:1,value:'new'}],
    ['listRemove',{variable:'list',index:2}], ['listAdd',{variable:'answers',value:op('at',variable('list'),1)}], ['listClear',{variable:'list'}],
    ['set',{variable:'count',value:7}], ['change',{variable:'count',amount:-2}], ['resetVar',{variable:'count'}],
    ['light',{target:'objLight',value:true}], ['color',{target:'objLight',color:'amber'}],
    ['visible',{target:'objFigure',value:false}], ['position',{target:'objFigure',x:1,y:2}],
    ['move',{target:'objFigure',x:2,y:-1}], ['size',{target:'objFigure',value:125}], ['rotate',{target:'objFigure',value:90}],
    ['label',{target:'objPress',value:'Next'}], ['setValue',{target:'objGauge',value:9}],
    ['setSwitch',{target:'objToggle',value:true}], ['speak',{value:'Hello'}], ['sound',{sound:'bell'}], ['silence',{}]
  ];
  const run = start([flow('main',{type:'start'},writes.map(([type,args])=>block(type,args)))]);
  assert.deepEqual(events.filter(e=>e.kind==='display').map(e=>e.value),['A','AB','']);
  assert.deepEqual(events.filter(e=>e.kind==='audio').map(e=>[e.action,e.value]),[['speak','Hello'],['sound','bell'],['silence','']]);
  assert.deepEqual(run.variable('answers'),['new']);
  assert.deepEqual(run.variable('list'),[]);
  assert.equal(run.variable('count'),0);
  assert.deepEqual(['visible','x','y','size','rotation'].map(key=>run.property('objFigure',key)),[false,3,1,125,90]);
  assert.equal(run.property('objLight','on'),true);
  assert.equal(run.property('objLight','color'),'amber');
  assert.equal(run.property('objPress','text'),'Next');
  assert.equal(run.property('objGauge','value'),9);
  assert.equal(run.property('objToggle','on'),true);
  assert.equal(project.objects.find(o => o.id === 'objLight').props.on,false);
});

test('all triggers and calls share deterministic dispatch, including equal-time timers, toggles and disabled listeners', () => {
  const {project, block, flow, start} = bench();
  for (const timer of project.objects.filter(o => o.type === 'timer')) timer.props.duration = 1;
  const mark = value => block('listAdd',{variable:'answers',value});
  const flows = [
    flow('main',{type:'start'},[
      block('timer',{target:'objClock',action:'start'}), block('timer',{target:'objClockTwo',action:'start'}),
      block('enable',{workflow:'broadcast',value:false}), block('send',{name:'ping',value:1}),
      block('wait',{seconds:0}), block('enable',{workflow:'broadcast',value:true}),
      block('send',{name:'ping',value:2}), block('call',{workflow:'helper'})
    ]),
    flow('broadcast',{type:'custom',name:'ping'},[mark({special:'event'})]),
    flow('helper',{type:'manual'},[mark('returned'),block('return'),mark('bad')]),
    flow('interval',{type:'interval',seconds:1},[mark('tick')]),
    flow('timerOne',{type:'timer',source:'objClock'},[mark('first')]),
    flow('timerTwo',{type:'timer',source:'objClockTwo'},[mark('second')]),
    flow('button',{type:'button',source:'objPress'},[mark('button')]),
    flow('any',{type:'anyButton'},[mark('any button')]),
    flow('tap',{type:'tap'},[mark('tap')]), flow('touch',{type:'touch',source:'objFigure'},[mark('touch')]),
    flow('switched',{type:'switch',source:'objToggle'},[mark({special:'event'})]),
    flow('slide',{type:'slider',source:'objGauge'},[mark({special:'event'})]),
    flow('var',{type:'variable',source:'count'},[mark('changed')]),
    flow('increment',{type:'button',source:'objPress'},[block('change',{variable:'count',amount:1})])
  ];
  const run = start(flows);
  run.interact(null); run.interact('objFigure'); run.interact('objPress'); run.interact('objToggle',true); run.interact('objGauge',4);
  run.advance(1000);
  assert.equal(run.error,null,run.error?.message);
  assert.deepEqual(run.variable('answers'),[2,'returned','tap','touch','button','any button',true,4,'changed','tick','first','second']);
  run.stop();
  run.advance(10000);
  assert.equal(run.property('objClock','elapsed'),1);
});

test('multi-branch nested loops, restarting a call and input requests use the calling flow context', () => {
  const {block, flow, start} = bench();
  const mark = value => block('listAdd',{variable:'answers',value});
  const change = amount => block('change',{variable:'count',amount});
  const condition = (when, body, otherwise = []) => block('if',{condition:when},body,otherwise);
  const branch = condition(false,[mark('bad')],[mark('bad')]);
  branch.elseIf = [{when:true, body:[mark('second branch')]}];
  const run = start([
    flow('main',{type:'start'},[
      block('call',{workflow:'sub'}),
      block('while',{condition:op('lt',variable('count'),5)},[change(1)]),
      block('until',{condition:op('eq',variable('count'),3)},[change(-1)]),
      block('repeat',{count:2},[block('each',{list:[3,4]},[
        condition(op('eq',{special:'iteration'},1),[block('continue')]),mark({special:'item'})
      ])]),
      block('forever',{},[branch,block('break')]),
      ...[['number','count',8],['text','text','word'],['boolean','flag',true],['selection','text','green']].flatMap(([kind,id])=>[
        block('ask',{kind,variable:id,question:'Choose',choices:['red','green']}),mark(variable(id))
      ]),
      block('stop',{scope:'this workflow'}),mark('bad')
    ]),
    flow('sub',{type:'manual'},[change(1),condition(op('lt',variable('count'),2),[block('restart')]),mark('sub')])
  ], {input:(({kind})=>({number:8,text:'word',boolean:true,selection:'green'})[kind])});
  assert.deepEqual(run.variable('answers'),['sub',4,4,'second branch',8,'word',true,'green']);
  assert.equal(run.prompts.length,0);
  assert.equal(run.active.size,0);
});

test('Between checks both numeric bounds even when the first comparison is false', () => {
  const {project, block, flow} = bench();
  const bad = block('display',{target:'objScreen',value:op('between',0,1,'two')});
  project.workflows = [flow('main',{type:'start'},[bad])];
  assert.throws(() => new Runtime(project), error => error.blockId === bad.id && /needs number/.test(error.message));

  const received = block('display',{target:'objScreen',value:op('between',0,1,{special:'event'})});
  project.workflows = [flow('listener',{type:'custom',name:'range'},[received])];
  const runtime = new Runtime(project).run().advance();
  runtime.emit('custom','range',2);
  runtime.advance();
  assert.equal(runtime.property('objScreen','text'),'false');
  runtime.emit('custom','range','two');
  runtime.advance();
  assert.equal(runtime.status,'error');
  assert.equal(runtime.error.blockId,received.id);
  assert.match(runtime.error.message,/number/);
});

test('stepping through an empty periodic workflow advances only to the next scheduled wake', () => {
  const {project, flow} = bench();
  project.workflows = [flow('periodic',{type:'interval',seconds:2},[])];
  const runtime = new Runtime(project).run();
  runtime.step();
  assert.equal(runtime.status,'paused');
  assert.equal(runtime.clock.now,2000);
  runtime.step();
  assert.equal(runtime.clock.now,4000);
});

test('static operation coverage includes new registry entries in future edits', () => {
  assert.deepEqual([...executedBlocks].sort(),Object.keys(blocks).sort());
  assert.deepEqual([...executedExpressions].sort(),Object.keys(expressions).sort());
  assert.deepEqual([...firedTriggers].sort(),Object.keys(triggers).sort());
});
