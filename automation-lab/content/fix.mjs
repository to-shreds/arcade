import { b,flow,op,project,prop,v,challenge } from './kit.mjs';
import { checkSequence } from './first-tools.mjs';
import { answer, propertyWrites, scene } from './second-shared.mjs';
const screen=['out','Display','text'],count=['n','Count','number',0],lamp=['lamp','Lamp','light'];
const btn=(id,name)=>[id,name,'button',{text:name}];
const show=value=>b('display',{target:'out',value}),inc=(amount=1)=>b('change',{variable:'n',amount});
const set=value=>b('set',{variable:'n',value});
const press=(id,source,body)=>flow(id,'When '+source+' is pressed',{type:'button',source},body);
const main=blocks=>flow('main','Main',{type:'start'},blocks);
const timer=action=>b('timer',{target:'clock',action});
function exercise(n,title,objective,hint,moreHint,make,breakIt,cases){
  const base=challenge(n,title,objective,hint,make,cases,()=>{const p=make();breakIt(p);return p;});
  return {...base,id:'fix-'+n,moreHint,group:'Debugging'};
}
function counter(title,initial=0){return project(title,[count],[screen,btn('key','Add')],[main([set(initial),show(v('n'))]),press('add','key',[inc(),show(v('n'))])]);}
const counters = [t => {
  const s = scene(t);
  t.equal(s.read('out','text'), '0', 'Starting display');
  for (const [i, gap] of [0, 400, 25, 1800, 0, 300, 100].entries()) {
    s.wait(gap);
    t.equal(s.read('out','text'), String(i), 'Count before pressing Add');
    s.press('key');
    t.equal(s.read('out','text'), String(i + 1), 'After ' + (i + 1) + ' Add presses');
  }
}];
function repeats(title,count,value){return project(title,[],[screen],[main([b('repeat',{count},[show(value)])])]);}
function withInput(title,when,yes,no){
  return project(title,[['n','Number','number',0]],[screen],[main([b('ask',{kind:'number',variable:'n',question:'Choose a number'}),b('if',{condition:when},[show(yes)],[show(no)])])]);
}
const result = (n, expected) => t => {
  const s = scene(t);
  answer(t, s, 'number', n);
  s.wait(30000);
  t.equal(s.read('out','text'), expected, 'Display after entering ' + n);
};

// The same message can be presented several times, including by a text
// property write or by revealing an object. Clearing the display is a gap.
function messages(s) {
  return propertyWrites(s, 'out', 'text').filter(entry => entry.value !== '');
}
function checkMessages(t, s, expected, label) {
  const entries = messages(s);
  const start = s.runtime.project.objects.find(o => (o.role ?? o.id) === 'out').props;
  const writtenAtStart = entries[0]?.time === 0 && entries[0].value === start.text;
  if (start.visible && start.text === expected[0] && !writtenAtStart) {
    entries.unshift({ value: start.text, time: 0 });
  }
  checkSequence(t, entries.map(e => e.value), expected, label);
  return entries;
}
const sequence = (expected, label) => t => {
  const s = scene(t);
  s.wait(30000);
  checkMessages(t, s, expected, label);
};
function switches(title,expression){
  return project(title,[],[lamp,['a','A','switch'],['z','B','switch']],[main([b('call',{workflow:'check'})]),...['a','z'].map(id=>flow('flip-'+id,id.toUpperCase()+' changes',{type:'switch',source:id},[b('call',{workflow:'check'})])),flow('check','Set light',{type:'manual'},[b('light',{target:'lamp',value:expression})])]);
}
function gateCases(rule) {
  return [false,true].flatMap(a => [false,true].map(z => t => {
    const inputs = { a, z };
    const s = scene(t, { initialObjects: { a: { on: a }, z: { on: z } } });
    function check() {
      t.equal(s.read('a','on'), inputs.a, 'Setting of switch A');
      t.equal(s.read('z','on'), inputs.z, 'Setting of switch B');
      const lit = s.read('lamp','visible') && s.read('lamp','on');
      t.equal(lit, rule(inputs.a, inputs.z),
        'Lamp with A ' + (inputs.a ? 'on' : 'off') + ' and B ' + (inputs.z ? 'on' : 'off'));
    }
    check();
    // Each switch changes in both directions from every possible starting row.
    for (const id of ['a', 'a', 'z', 'z']) {
      inputs[id] = !inputs[id];
      s.press(id, inputs[id]);
      check();
    }
  }));
}
function clockProject(){
  return project('Clock controls',[],[['clock','Timer','timer'],btn('begin','Start'),btn('halt','Stop')],[press('startClock','begin',[timer('start')]),press('stopClock','halt',[timer('stop')])]);
}
const clockCases = [[350, 1500, 2000], [1700, 2850, 175]].map(([idle, measure, hold]) => t => {
  const s = scene(t);
  const elapsed = () => Math.round(s.read('clock','elapsed') * 1000);
  s.wait(idle);
  t.equal(elapsed(), 0, 'Milliseconds before Start is pressed');
  s.press('begin').wait(125);
  t.equal(elapsed(), 125, 'Milliseconds just after Start');
  s.wait(measure - 125);
  t.equal(elapsed(), measure, 'Milliseconds while measuring');
  s.press('halt').wait(hold);
  t.equal(elapsed(), measure, 'Milliseconds held after Stop');
  s.press('begin');
  const atRestart = elapsed();
  s.wait(725);
  t.equal(elapsed(), atRestart + 725, 'Elapsed time should advance again after another Start');
  s.press('halt').wait(900);
  t.equal(elapsed(), atRestart + 725, 'The second Stop should hold the new reading');
});

function tickTimes(t) {
  const s = scene(t);
  s.wait(121125);
  const expected = Array(122).fill('Tick');
  const ticks = checkMessages(t, s, expected, 'Ticks while the project runs');
  ticks.forEach((entry, i) => t.equal(entry.time, i * 1000, 'Time in milliseconds of tick ' + (i + 1)));
  t.ok(s.runtime.armed, 'Keep the ticks running until Stop is pressed.');
  s.runtime.stop();
  s.wait(8000);
  checkMessages(t, s, expected, 'Ticks after Stop');
}

function conversation(t) {
  const s = scene(t);
  function checkExchange(firstEntry, previousMessages, expectedEvents, label) {
    s.wait(30000);
    const history = s.events();
    const signals = history.slice(firstEntry).filter(e => e.kind === 'broadcast' && ['Begin','Reply'].includes(e.name));
    t.equal(signals.map(e => e.name), expectedEvents, 'Events after ' + label);
    t.equal(messages(s).slice(previousMessages).map(e => e.value), ['Heard'], 'Messages after ' + label);
    if (signals.length) {
      // Reconstruct the visible display up to the broadcast, even when the
      // broadcast and the following display share the same virtual timestamp.
      const earlier = new Set(history.slice(0, history.indexOf(signals.at(-1))));
      const beforeReply = { ...s, events: (kind,role) => s.events(kind,role).filter(e => earlier.has(e)) };
      t.equal(messages(beforeReply).length, previousMessages, 'Wait for Reply before showing Heard');
    }
  }
  checkExchange(0, 0, ['Begin','Reply'], 'Start');
  // Deliver the two public events independently. Start cannot stand in for
  // either listener, and a Reply must not start another conversation.
  for (const name of ['Reply', 'Begin', 'Begin', 'Reply']) {
    const beforeEvents = s.events().length, beforeMessages = messages(s).length;
    s.runtime.emit('custom', name);
    checkExchange(beforeEvents, beforeMessages, name === 'Begin' ? ['Reply'] : [], 'receiving ' + name);
  }
}

function separateCounters(t) {
  const s = scene(t);
  t.equal(s.variable('lives'), 3, 'Starting lives');
  for (let score = 1; score <= 6; score++) {
    s.press('key');
    t.equal(s.variable('n'), score, 'Score after ' + score + ' Add presses');
    t.equal(s.read('out','text'), String(score), 'Score on the display');
    t.equal(s.variable('lives'), 3, 'Lives after pressing Add');
  }
  t.ok(s.events('variable','lives').every(entry => entry.value === 3), 'Lives should stay at 3 throughout play.');
}
export const fixes=[
 exercise(1,'The starting count','The display should start at 0 and show one more after each Add press.','Check the display before pressing Add.','Step through the Start workflow and watch Count.',()=>counter('The starting count'),p=>p.workflows[0].blocks[0].args.value=5,counters),
 exercise(2,'The double step','Count one point per Add press.','Compare the first two presses.','Watch the amount added in the button workflow.',()=>counter('The double step'),p=>p.workflows[1].blocks[0].args.amount=2,counters),
 exercise(3,'Extra signal','Display Ready exactly three times.','Count the messages in Debugger.','Watch the last iteration of Repeat.',()=>repeats('Extra signal',3,'Ready'),p=>p.workflows[0].blocks[0].args.count=4,[sequence(['Ready','Ready','Ready'],'Messages in order')]),
 exercise(4,'A missing step','Display the numbers 1 through 5.','Check which number appears last.','Compare the loop count with the number of required outputs.',()=>repeats('A missing step',5,{special:'iteration'}),p=>p.workflows[0].blocks[0].args.count=4,[sequence(['1','2','3','4','5'],'Count shown')]),
 exercise(5,'At the boundary','Display Pass for 5 or more. Display Below for smaller numbers.','Try 4, 5 and 6.','Check whether the boundary value belongs to the first branch.',()=>withInput('At the boundary',op('ge',v('n'),5),'Pass','Below'),p=>p.workflows[0].blocks[1].args.condition.op='gt',[-3,4,4.99,5,5.01,8].map(n=>result(n,n>=5?'Pass':'Below'))),
 exercise(6,'Either switch','The lamp should light when either switch is on. Check its starting state and what happens when each switch changes.','Try just one switch.','Look at the gate in Set light.',()=>switches('Either switch',op('OR',prop('a','on'),prop('z','on'))),p=>p.workflows[3].blocks[0].args.value.op='AND',gateCases((a,z)=>a||z)),
 exercise(7,'An inverted signal','The lamp should light when switch A is off, both at Run and after A changes. Switch B has no effect.','Try both settings of A.','Look for a way to reverse a true or false value.',()=>switches('An inverted signal',op('NOT',prop('a','on'))),p=>p.workflows[3].blocks[0].args.value=prop('a','on'),gateCases(a=>!a)),
 exercise(8,'A missing answer','Show Positive above zero and Other for zero or a negative number.','Test zero after testing a positive number.','Inspect what happens when the condition is false.',()=>withInput('A missing answer',op('gt',v('n'),0),'Positive','Other'),p=>p.workflows[0].blocks[1].otherwise=[],[-2,-0.1,0,0.1,2].map(n=>result(n,n>0?'Positive':'Other'))),
 exercise(9,'Grouping a calculation','Add 2 to the entered number, then multiply the result by 3.','Work out the result for 4 on paper.','Check which calculation sits inside the other one.',()=>project('Grouping a calculation',[count],[screen],[main([b('ask',{variable:'n'}),show(op('mul',op('add',v('n'),2),3))])]),p=>p.workflows[0].blocks[1].args.value=op('add',v('n'),op('mul',2,3)),[-3,-2.5,0,4,7.25,11].map(n=>result(n,String((n+2)*3)))),
 exercise(10,'Two counters','Add should increase Score and show it. Lives stays at 3.','Watch Score and Lives together.','Check the variable read by Display.',()=>project('Two counters',[['n','Score','number',0],['lives','Lives','number',3]],[screen,btn('key','Add')],[press('add','key',[inc(),show(v('n'))])]),p=>p.workflows[0].blocks[1].args.value=v('lives'),[separateCounters]),
 exercise(11,'Forgetting the score','Show a running total across several Add presses.','Try pressing Add three times.','Find where Count starts over.',()=>counter('Forgetting the score'),p=>p.workflows[1].blocks.unshift(b('set',{variable:'n',value:0})),counters),
 exercise(12,'A stationary clock','Start should measure elapsed time. Stop should hold the reading.','Look at Timer after Start.','Step through the workflow that responds to Start.',clockProject,p=>p.workflows[0].blocks[0].args.action='reset',clockCases),
 exercise(13,'The clock keeps going','Stop should hold the current reading while time passes.','Compare the reading before and after Stop.','Check the action attached to the Stop button.',clockProject,p=>p.workflows[1].blocks[0].args.action='start',clockCases),
 exercise(14,'A loop with no pause','Show Tick immediately and once per second until stopped.','Compare the timestamps in Debugger.','A repeating signal needs to yield time between ticks.',()=>project('A loop with no pause',[],[screen],[main([b('forever',{},[show('Tick'),b('wait',{seconds:1})])])]),p=>p.workflows[0].blocks[0].body.pop(),[tickTimes]),
 exercise(15,'Echoing events','Start should send Begin. Each Begin should send one Reply. Each Reply should display Heard once.','Follow the event names through the history.','Find the point where the conversation should end.',()=>project('Echoing events',[],[screen],[main([b('send',{name:'Begin'})]),flow('begin','Begin',{type:'custom',name:'Begin'},[b('send',{name:'Reply'})]),flow('reply','Reply',{type:'custom',name:'Reply'},[show('Heard')])]),p=>p.workflows[2].blocks.push(b('send',{name:'Begin',value:''})),[conversation])
];
