import { b,flow,op,project,prop,v } from './kit.mjs';
const display=value=>b('display',{target:'screen',value});
const wait=seconds=>b('wait',{seconds});
const run=body=>flow('main','Main',{type:'start'},body);
const count=['count','Count','number',0], screen=['screen','Display','text',{text:'Ready'}], key=['key','Press','button',{text:'Press'}];
const inc=()=>b('change',{variable:'count',amount:1});
const lamp=['lamp','Lamp','light',{color:'amber'}],on=value=>b('light',{target:'lamp',value});
const push=(id,source,body)=>flow(id,'When '+source+' is pressed',{type:'button',source},body);
function lesson(id,title,objective,make){
  return {id,title,objective,hint:'Tap an instruction to change it, then run it again.',starter:make};
}
function sample(title,body,vars=[],objs=[screen]){return project(title,vars,objs,[run(body)]);}
export const lessons=[
 lesson('trigger','Triggers and events','A trigger starts a workflow. Run this project, then press the playground button.',
  ()=>project('Press to display',[],[screen,key],[push('press','key',[display('Pressed')])])),
 lesson('sequence','Sequence','Blocks run from top to bottom. Move one message and watch the order change.',
  ()=>sample('Message sequence',[display('First'),wait(1),display('Second')])),
 lesson('variable','Variables and data','A variable has a name and stores a value. Change the amount added to Count.',
  ()=>sample('A named value',[inc(),display(v('count'))],[count])),
 lesson('math','Calculations','A calculation can go inside Display. Try changing one of its two numbers.',
  ()=>sample('Calculate inside a block',[display(op('mul',3,4))])),
 lesson('compare','Comparisons','A comparison produces true or false. Move the slider below, onto, and above 5.',
  ()=>project('Compare a slider',[],[screen,['level','Level','slider',{value:5}]],[flow('read','Read level',{type:'slider',source:'level'},[display(op('gt',prop('level','value'),5))])])),
 lesson('boolean','Boolean logic','AND combines two conditions. Try every switch setting.',
  ()=>project('Two conditions',[],[lamp,['a','A','switch'],['z','B','switch']],[...['a','z'].map(id=>flow('change-'+id,'Switch '+id,{type:'switch',source:id},[b('call',{workflow:'check'})])),flow('check','Check both',{type:'manual'},[on(op('AND',prop('a','on'),prop('z','on')))])])),
 lesson('gates','Logic gates','Toggle the inputs and follow the signal through a gate.',()=>sample('Reverse a signal',[display(op('NOT',false))])),
 lesson('branch','Conditional branches','If chooses a branch. Change Count to try each outcome.',
  ()=>sample('Choose a message',[b('if',{condition:op('ge',v('count'),5)},[display('At least five')],[display('Below five')])],[count])),
 lesson('loop','Loops','Repeat runs the same instructions several times. Change the repeat count.',
  ()=>sample('Repeat three times',[b('repeat',{count:3},[inc(),display(v('count')),wait(.5)])],[count])),
 lesson('timing','Timing','Wait sets the time between actions. Compare a short wait with a longer one.',
  ()=>sample('A timed light',[on(true),wait(1),on(false)],[],[lamp])),
 lesson('input','User input','Ask pauses this workflow until you answer. The answer becomes a variable.',
  ()=>sample('Ask a name',[b('ask',{kind:'text',variable:'name',question:'What is your name?'}),display(op('join','Hello, ',v('name')))], [['name','Name','text','']])),
 lesson('state','Shared state','Different workflows can read and change the same variable. Press Plus, then Reset.',
  ()=>project('Shared counter',[count],[screen,['plus','Plus','button',{text:'Plus'}],['zero','Reset','button',{text:'Reset'}]],[run([display(0)]),push('add','plus',[inc(),display(v('count'))]),push('reset','zero',[b('resetVar',{variable:'count'}),display(v('count'))])])),
 lesson('reuse','Reusable workflows','A call runs a named set of instructions and comes back. Edit the Flash workflow.',
  ()=>project('Call a flash',[],[lamp],[run([b('call',{workflow:'flash'}),wait(.5),b('call',{workflow:'flash'})]),flow('flash','Flash',{type:'manual'},[on(true),wait(.3),on(false)])])),
 lesson('debug','Debugging','Open Debugger and press Step. Watch the instruction, the variable and the output agree.',
  ()=>sample('Step through a count',[b('set',{variable:'count',value:2}),inc(),display(v('count'))],[count])),
 lesson('parts','Breaking a task into parts','A signal needs a message and a light. Open each named workflow to see its one job.',
  ()=>project('Build a signal',[],[screen,lamp],[run([b('call',{workflow:'message'}),b('call',{workflow:'signal'})]),flow('message','Show instructions',{type:'manual'},[display('Ready to cross')]),flow('signal','Light the signal',{type:'manual'},[b('color',{target:'lamp',color:'green'}),on(true)])]))
];
