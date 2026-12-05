import {challenge,project,flow,b,v,prop,op,special} from './kit.mjs';
import {scene,button,textDisplay,numberDisplay,onPress,show,assign,change,ask,branch,broadcast,wait,answer,expectPrompt,propertyWrites,seeds} from './second-shared.mjs';

const reaction=challenge(46,'Reaction timer',
  'Press New round. Wait a random 1 to 3 seconds, then turn Signal on. An early Tap shows Too soon and keeps the round going. The first Tap after the light turns on shows the reaction time in whole milliseconds and turns Signal off.',
  'Remember the time when the light turns on. Subtract it from the time of the tap.',
  ()=>project('Reaction timer',[['phase','Phase','text','ready'],['signalTime','Signal time','number',0]],[
    button('newRound','New round'),button('tap','Tap'),['signal','Signal','light',{color:'green'}],
    numberDisplay('elapsed','Milliseconds'),textDisplay('message','Message','Ready')
  ],[
    onPress('newRound','Prepare signal',[branch(op('eq',v('phase'),'ready'),[
      assign('phase','waiting'),b('light',{target:'signal',value:false}),show('message','Wait'),wait(op('random',1,3)),
      assign('signalTime',special('clock')),assign('phase','go'),b('light',{target:'signal',value:true}),show('message','Go')
    ])]),
    onPress('tap','Measure response',[b('if',{condition:op('eq',v('phase'),'waiting')},[show('message','Too soon')],[],
      [{when:op('eq',v('phase'),'go'),body:[
        show('elapsed',op('round',op('mul',1000,op('sub',special('clock'),v('signalTime'))))),
        b('light',{target:'signal',value:false}),show('message','Round complete'),assign('phase','ready')
      ]}])])
  ]),[t=>{
    const delays=new Set();
    for(const seed of seeds.slice(0,4)){
      const s=scene(t,{seed});
      for(const lag of [137,412]){
        const begin=s.runtime.clock.now;s.press('newRound');s.wait(250);s.press('tap');
        t.equal(s.read('message','text'),'Too soon','An early tap should ask the player to wait.');
        t.equal(s.read('signal','on'),false,'Keep the signal off during the waiting period.');
        s.wait(2750);t.equal(s.read('signal','on'),true,'Turn the signal on within three seconds.');
        const on=propertyWrites(s,'signal','on').filter(e=>e.value&&e.changed&&e.time>=begin).at(-1);
        t.ok(Boolean(on),'The signal needs a visible switch from off to on.');
        const delay=on.time-begin;delays.add(delay);t.ok(delay>=1000&&delay<=3000,'Use a signal delay between one and three seconds.');
        s.wait(lag);const expected=s.runtime.clock.now-on.time;s.press('tap');
        t.equal(s.read('elapsed','value'),expected,'Measure milliseconds from the signal to this tap.');
        t.equal(s.read('signal','on'),false,'Turn the signal off after a completed round.');
        s.wait(53);s.press('tap');t.equal(s.read('elapsed','value'),expected,'Keep the first result until the next round.');
      }
    }
    t.ok(delays.size>1,'Use a random delay so the signal does not always appear at the same time.');
  }]);

const teamControls=[['homePlus','Home +','home',1],['homeMinus','Home −','home',-1],['awayPlus','Away +','away',1],['awayMinus','Away −','away',-1]];
const scoreboard=challenge(47,'Two-team scoreboard',
  'Home and Away have separate + and − controls. Change only the chosen score by one, keep scores at zero or above, and reset both teams with Reset.',
  'Keep one value per team. Each button changes just its own team.',
  ()=>project('Scoreboard',[],[
    ['home','Home','counter',{x:0,y:0,color:'blue'}],['away','Away','counter',{x:2,y:0,color:'amber'}],
    ...teamControls.map(([id,label],i)=>button(id,label,{x:i,y:1})),button('reset','Reset',{x:1,y:2})
  ],[...teamControls.map(([id,label,team,delta])=>onPress(id,label,[show(team,op('max',0,op('add',prop(team,'value'),delta)))])),
    onPress('reset','Reset scoreboard',[show('home',0),show('away',0)])]),[t=>{
    const s=scene(t);let home=0,away=0;
    for(const c of ['homeMinus','awayMinus','homePlus','homePlus','awayPlus','homeMinus','awayPlus','awayPlus','reset','awayMinus','awayPlus','homePlus','reset']){
      s.press(c);
      if(c==='reset'){home=0;away=0;}else{
        const [,,team,amount]=teamControls.find(control=>control[0]===c);
        if(team==='home')home=Math.max(0,home+amount);else away=Math.max(0,away+amount);
      }
      t.equal([s.read('home','value'),s.read('away','value')],[home,away],'Check both team scores after '+(teamControls.find(a=>a[0]===c)?.[1]??'Reset')+'.');
    }
  }]);

const pads=[['red','Red'],['blue','Blue'],['green','Green'],['amber','Amber']];
const colors=pads.map(([,label])=>label);
const memory=challenge(48,'Repeat the color sequence',
  'New game starts a color memory game. Show one random color at a time on Cue, then show Your turn. Copy the sequence with the buttons. Each completed round adds one point and a new color to the same sequence. A mistake shows Game over. Complete five rounds to show Won.',
  'Keep the pattern in a list. Use one position for showing the next color and another for checking the player’s presses.',
  ()=>project('Color memory',[
    ['pattern','Pattern','list',[]],['place','Next answer position','number',1]
  ],[...pads.map(([id,label])=>button(id,label,{color:id})),button('newGame','New game'),textDisplay('cue','Cue'),
    textDisplay('status','Status','Ready'),numberDisplay('score','Rounds complete')
  ],[
    onPress('newGame','Begin game',[branch(op('ne',prop('status','text'),'Watch'),[
      b('listClear',{variable:'pattern'}),show('score',0),show('status','Watch'),broadcast('Play pattern')
    ])]),
    flow('play','Show the pattern',{type:'custom',name:'Play pattern'},[
      b('listAdd',{variable:'pattern',value:op('pick',colors)}),
      b('each',{list:v('pattern')},[
        show('cue',special('item')),wait(.5),show('cue',''),wait(.2)
      ]),assign('place',1),show('status','Your turn')
    ]),
    ...pads.map(([id,label])=>onPress(id,'Press '+label,[branch(op('eq',prop('status','text'),'Your turn'),[broadcast('Color pressed',label)])])),
    flow('judge','Check the press',{type:'custom',name:'Color pressed'},[
      branch(op('eq',prop('status','text'),'Your turn'),[
        branch(op('eq',special('event'),op('at',v('pattern'),v('place'))),[
          change('place',1),branch(op('gt',v('place'),op('count',v('pattern'))),[
            show('score',op('add',prop('score','value'),1)),
            branch(op('eq',prop('score','value'),5),[show('status','Won')],[show('status','Watch'),broadcast('Play pattern')])
          ])
        ],[show('status','Game over')])
      ])
    ])
  ]),[t=>{
    const firstRounds=new Set();
    for(const seed of seeds.slice(0,4)){
      const s=scene(t,{seed});s.press('newGame');
      let previous=[],at=0;
      for(let round=1;round<=5;round++){
        if(s.read('status','text')==='Watch')s.press('red');
        s.wait(12000);
        t.equal(s.read('status','text'),'Your turn','Wait for the player after showing the sequence.');
        const writes=propertyWrites(s,'cue','text'),visible=writes.slice(at).filter(e=>colors.includes(e.value));at=writes.length;
        const sequence=visible.map(e=>e.value);
        t.equal(sequence.length,round,'Round '+round+' should show one color per position.');
        t.equal(sequence.slice(0,-1),previous,'Keep the previous sequence in its original order and append one color.');
        if(round===1)firstRounds.add(sequence[0]);
        t.ok(visible.every((e,i)=>!i||e.time>visible[i-1].time),'Leave time between colors so each cue can be seen.');
        for(let i=0;i<sequence.length;i++){
          s.press(sequence[i].toLowerCase());
          t.equal(s.read('score','value'),i+1===sequence.length?round:round-1,'Award one point for a whole correct round.');
        }
        previous=sequence;
      }
      t.equal(s.read('status','text'),'Won','Show Won after five complete rounds.');
      s.press('newGame');s.wait(12000);t.equal(s.read('score','value'),0,'New game should clear the score.');
      const cue=propertyWrites(s,'cue','text').filter(e=>colors.includes(e.value)).at(-1)?.value;
      s.press(pads.find(([,label])=>label!==cue)[0]);
      t.equal(s.read('status','text'),'Game over','End the game on a wrong color.');
      s.press('blue');t.equal(s.read('score','value'),0,'Ignore presses once a game ends.');
    }
    t.ok(firstRounds.size>1,'New games should be able to start with different colors.');
  }]);

const shopping=challenge(49,'Shopping list manager',
  'Add asks for an item. Show the list in order on Items and its size on Count. Remove asks for a position starting at 1. Keep the list for an invalid position. Clear empties it.',
  'Two identical names can be in different positions. Removing by position leaves the other one in place.',
  ()=>project('Shopping list',[['items','Shopping list','list',[]],['item','Item','text',''],['index','Position','number',1]],[
    button('add','Add'),button('remove','Remove'),button('clear','Clear'),textDisplay('listDisplay','Items'),numberDisplay('count','Count')
  ],[
    onPress('add','Add an item',[ask('text','item','What should go on the list?'),
      branch(op('ne',v('item'),''),[b('listAdd',{variable:'items',value:v('item')})]),b('call',{workflow:'refresh'})
    ]),
    onPress('remove','Remove an item',[ask('number','index','Which position should be removed?'),
      branch(op('AND',op('eq',v('index'),op('round',v('index'))),op('between',v('index'),1,op('count',v('items')))),
        [b('listRemove',{variable:'items',index:v('index')})]),b('call',{workflow:'refresh'})
    ]),
    onPress('clear','Clear the list',[b('listClear',{variable:'items'}),b('call',{workflow:'refresh'})]),
    flow('refresh','Show current list',{type:'manual'},[show('listDisplay',v('items')),show('count',op('count',v('items')))])
  ]),[t=>{
    for(const names of [['Bread','Brown rice','Bread','Pears'],['Tea','Green tea','Tea','Apples']]){
      const s=scene(t),expected=[];
      const check=()=>{
        const text=s.read('listDisplay','text').trim();
        const entries=text?text.split(/\s*[,;|·\n]\s*/u).map(entry=>entry.replace(/^\s*(?:[•–-]|\d+[.)])\s*/u,'')):[];
        t.equal(entries,expected,'Show all the items in their current order.');
        t.equal(s.read('count','value'),expected.length,'Show the current number of items.');
      };
      for(const item of names){s.press('add');answer(t,s,'text',item);expected.push(item);check();}
      for(const n of [2,0,8,1.5,1,2]){s.press('remove');answer(t,s,'number',n);
        if(Number.isInteger(n)&&n>=1&&n<=expected.length)expected.splice(n-1,1);check();}
      s.press('clear');expected.length=0;check();
      s.press('add');answer(t,s,'text','Soap');expected.push('Soap');check();
    }
  }]);

const arithmetic=challenge(50,'Reusable arithmetic quiz',
  'Play quiz asks three addition questions. Call a reusable workflow for each question. Show two random whole numbers from 1 through 9 and ask for their sum. Correct answers add one point. Show Finished after three, and reset Score on replay.',
  'Put the instructions for one question in a workflow. The quiz can call it several times.',
  ()=>project('Arithmetic quiz',[['reply','Answer','number',0]],[
    button('play','Play quiz'),numberDisplay('left','First addend'),numberDisplay('right','Second addend'),
    numberDisplay('score','Score'),textDisplay('status','Status','Ready')
  ],[
    onPress('play','Play three questions',[show('score',0),show('status','Questions'),b('repeat',{count:3},[b('call',{workflow:'question'})]),show('status','Finished')]),
    flow('question','One addition question',{type:'manual'},[
      show('left',op('random',1,9)),show('right',op('random',1,9)),
      ask('number','reply',op('join',op('join',op('join',prop('left','value'),' + '),prop('right','value')),' = ?')),
      branch(op('eq',v('reply'),op('add',prop('left','value'),prop('right','value'))),[show('score',op('add',prop('score','value'),1))])
    ])
  ]),[t=>{
    const runs=new Set();
    for(const seed of seeds.slice(0,3)){
      const s=scene(t,{seed}),pairs=[];
      for(let round=0;round<2;round++){
        const before=s.events('call').length,firstInput=s.events('input').length;
        const allWrites=()=>['variable','property','input'].flatMap(kind=>s.events(kind));
        const priorWrites=new Set(allWrites());s.press('play');let expected=0;
        t.equal(s.read('score','value'),0,'Reset the score at the beginning of the quiz.');
        for(let i=0;i<3;i++){
          expectPrompt(t,s,'number');
          const a=s.read('left','value'),b=s.read('right','value');pairs.push([a,b]);
          t.ok([a,b].every(n=>Number.isInteger(n)&&n>=1&&n<=9),'Show two whole addends from 1 to 9 for each question.');
          const correct=(i+round)%3!==1;s.answer(a+b+(correct?0:1));if(correct)expected++;
          t.equal(s.read('score','value'),expected,'Compare the answer with the sum of the two displayed addends.');
        }
        t.equal(s.read('status','text'),'Finished','Finish the quiz after three questions.');
        const counts=new Map();for(const call of s.events('call').slice(before))counts.set(call.target,(counts.get(call.target)??0)+1);
        const reused=new Set([...counts].filter(([,n])=>n>=3).map(([id])=>id));
        t.ok(reused.size>0,'Call a reusable workflow for each question.');
        const work=allWrites().filter(e=>!priorWrites.has(e)&&reused.has(e.workflowId));
        t.ok(work.length>=3,'Put part of making or asking the questions inside the reusable workflow.');
        t.equal(s.events('input').length-firstInput,3,'Ask exactly three questions per quiz.');
      }
      runs.add(JSON.stringify(pairs));
    }
    t.ok(runs.size>1,'Let different runs generate different addition questions.');
  }]);
export const appChallenges=[reaction,scoreboard,memory,shopping,arithmetic];
