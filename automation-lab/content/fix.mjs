import { b,flow,op,project,prop,v,challenge } from './kit.mjs';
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
const counters=[t=>{const s=t.run();t.equal(s.read('out','text'),'0','Starting display');for(let n=1;n<=4;n++){s.press('key');t.equal(s.read('out','text'),String(n),'After '+n+' presses');}}];
function repeats(title,count,value){return project(title,[],[screen],[main([b('repeat',{count},[show(value)])])]);}
function withInput(title,when,yes,no){
  return project(title,[['n','Number','number',0]],[screen],[main([b('ask',{kind:'number',variable:'n',question:'Choose a number'}),b('if',{condition:when},[show(yes)],[show(no)])])]);
}
const result=(n,expected)=>t=>t.equal(t.run({inputs:[n]}).read('out','text'),expected,'For '+n);
function switches(title,expression){
  return project(title,[],[lamp,['a','A','switch'],['z','B','switch']],[main([b('call',{workflow:'check'})]),...['a','z'].map(id=>flow('flip-'+id,id.toUpperCase()+' changes',{type:'switch',source:id},[b('call',{workflow:'check'})])),flow('check','Set light',{type:'manual'},[b('light',{target:'lamp',value:expression})])]);
}
function gateCases(fn){return [false,true].flatMap(a=>[false,true].map(z=>t=>{const s=t.run({initialObjects:{a:{on:a},z:{on:z}}});t.equal(s.read('lamp','on'),fn(a,z),'A '+a+', B '+z);}));}
function clockProject(){
  return project('Clock controls',[],[['clock','Timer','timer'],btn('begin','Start'),btn('halt','Stop')],[press('startClock','begin',[timer('start')]),press('stopClock','halt',[timer('stop')])]);
}
const clockCases=[t=>{const s=t.run();s.press('begin').wait(1500);t.equal(s.read('clock','elapsed'),1.5,'Elapsed after Start');s.press('halt').wait(2000);t.equal(s.read('clock','elapsed'),1.5,'Elapsed after Stop');}];
export const fixes=[
 exercise(1,'The starting count','The display should start at 0 and show one more after each Add press.','Check the display before pressing Add.','Step through the Start workflow and watch Count.',()=>counter('The starting count'),p=>p.workflows[0].blocks[0].args.value=5,counters),
 exercise(2,'The double step','Count one point per Add press.','Compare the first two presses.','Watch the amount added in the button workflow.',()=>counter('The double step'),p=>p.workflows[1].blocks[0].args.amount=2,counters),
 exercise(3,'Extra signal','Display Ready exactly three times.','Count the Display entries in Debugger.','Watch the last iteration of Repeat.',()=>repeats('Extra signal',3,'Ready'),p=>p.workflows[0].blocks[0].args.count=4,[t=>t.equal(t.run().outputs('out'),['Ready','Ready','Ready'],'Messages in order')]),
 exercise(4,'A missing step','Display the numbers 1 through 5.','Check which number appears last.','Compare the loop count with the number of required outputs.',()=>repeats('A missing step',5,{special:'iteration'}),p=>p.workflows[0].blocks[0].args.count=4,[t=>t.equal(t.run().outputs('out'),['1','2','3','4','5'],'Count shown')]),
 exercise(5,'At the boundary','Display Pass for 5 or more. Display Below for smaller numbers.','Try 4, 5 and 6.','Check whether the boundary value belongs to the first branch.',()=>withInput('At the boundary',op('ge',v('n'),5),'Pass','Below'),p=>p.workflows[0].blocks[1].args.condition.op='gt',[result(4,'Below'),result(5,'Pass'),result(8,'Pass')]),
 exercise(6,'Either switch','The lamp should light when either switch is on.','Try just one switch.','Look at the gate in Set light.',()=>switches('Either switch',op('OR',prop('a','on'),prop('z','on'))),p=>p.workflows[3].blocks[0].args.value.op='AND',gateCases((a,z)=>a||z)),
 exercise(7,'An inverted signal','The lamp should light when switch A is off. Switch B has no effect.','Try both settings of A.','Look for a way to reverse a true or false value.',()=>switches('An inverted signal',op('NOT',prop('a','on'))),p=>p.workflows[3].blocks[0].args.value=prop('a','on'),gateCases(a=>!a)),
 exercise(8,'A missing answer','Show Positive above zero and Other for zero or a negative number.','Test zero after testing a positive number.','Inspect what happens when the condition is false.',()=>withInput('A missing answer',op('gt',v('n'),0),'Positive','Other'),p=>p.workflows[0].blocks[1].otherwise=[],[result(-2,'Other'),result(0,'Other'),result(2,'Positive')]),
 exercise(9,'Grouping a calculation','Add 2 to the entered number, then multiply the result by 3.','Work out the result for 4 on paper.','Check which calculation sits inside the other one.',()=>project('Grouping a calculation',[count],[screen],[main([b('ask',{variable:'n'}),show(op('mul',op('add',v('n'),2),3))])]),p=>p.workflows[0].blocks[1].args.value=op('add',v('n'),op('mul',2,3)),[-3,0,4,11].map(n=>result(n,String((n+2)*3)))),
 exercise(10,'Two counters','Add should increase Score and show it. Lives stays at 3.','Watch Score and Lives together.','Check the variable read by Display.',()=>project('Two counters',[count,['lives','Lives','number',3]],[screen,btn('key','Add')],[press('add','key',[inc(),show(v('n'))])]),p=>p.workflows[0].blocks[1].args.value=v('lives'),[t=>{const s=t.run();for(let i=1;i<=4;i++){s.press('key');t.equal(s.read('out','text'),String(i),'Score');t.equal(s.variable('lives'),3,'Lives');}}]),
 exercise(11,'Forgetting the score','Show a running total across several Add presses.','Try pressing Add three times.','Find where Count starts over.',()=>counter('Forgetting the score'),p=>p.workflows[1].blocks.unshift(b('set',{variable:'n',value:0})),counters),
 exercise(12,'A stationary clock','Start should measure elapsed time. Stop should hold the reading.','Look at Timer after Start.','Step through the workflow that responds to Start.',clockProject,p=>p.workflows[0].blocks[0].args.action='reset',clockCases),
 exercise(13,'The clock keeps going','Stop should hold the current reading while time passes.','Compare the reading before and after Stop.','Check the action attached to the Stop button.',clockProject,p=>p.workflows[1].blocks[0].args.action='start',clockCases),
 exercise(14,'A loop with no pause','Show Tick immediately and once per second until stopped.','Compare the timestamps in Debugger.','A repeating signal needs to yield time between ticks.',()=>project('A loop with no pause',[],[screen],[main([b('forever',{},[show('Tick'),b('wait',{seconds:1})])])]),p=>p.workflows[0].blocks[0].body.pop(),[t=>{const s=t.run();s.wait(3000);t.equal(s.outputs('out'),['Tick','Tick','Tick','Tick'],'Four ticks');t.equal(s.events('display','out').map(e=>e.time),[0,1000,2000,3000],'Tick times');}]),
 exercise(15,'Echoing events','Start should send Begin. Begin should send Reply once. Reply should display Heard once.','Follow the event names through the history.','Find the point where the conversation should end.',()=>project('Echoing events',[],[screen],[main([b('send',{name:'Begin'})]),flow('begin','Begin',{type:'custom',name:'Begin'},[b('send',{name:'Reply'})]),flow('reply','Reply',{type:'custom',name:'Reply'},[show('Heard')])]),p=>p.workflows[2].blocks.push(b('send',{name:'Begin',value:''})),[t=>{const s=t.run();t.equal(s.outputs('out'),['Heard'],'Replies shown');t.equal(s.events('broadcast').map(e=>e.name),['Begin','Reply'],'Events sent');}])
];
