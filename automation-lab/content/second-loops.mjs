import {challenge,project,flow,b,v,prop,op,special} from './kit.mjs';
import {scene,button,textDisplay,numberDisplay,slider,onPress,show,assign,change,sumRange,propertyWrites} from './second-shared.mjs';

const twos = challenge(26,'Count in twos',
  'On Run, use a loop to show 2, 4, 6 and every following even number through 20 on Count.',
  'After each turn, the next even number is two more than the current one.',
  ()=>project('Count in twos',[['current','Current','number',0]],[numberDisplay('count','Count')],[
    flow('start','Count in twos',{type:'start'},[b('repeat',{count:10},[change('current',2),show('count',v('current'))])])
  ]),[t=>{
    const s=scene(t),values=propertyWrites(s,'count','value').map(e=>e.value);
    const start=s.runtime.project.objects.find(o=>(o.role??o.id)==='count').props;
    if(start.visible&&start.value===2&&values[0]!==2)values.unshift(2);
    t.equal(values,[2,4,6,8,10,12,14,16,18,20],'Show each even number from 2 through 20, once and in order.');
    t.ok(s.events('iteration').length>0,'Use a loop that runs while counting.');
  }]);

const total = challenge(27,'Sum a number range',
  'Press Sum to show 1 + 2 + every whole number up to Limit. The starting limit is 10. A limit of 0 has a total of 0.',
  'A running total holds the sum so far. Start it again for each press.',
  ()=>project('Range sum',[['sum','Running total','number',0]],[
    slider('limit','Limit',0,20,10),button('calculate','Sum'),numberDisplay('total','Total')
  ],[onPress('calculate','Add the range',[assign('sum',0),b('repeat',{count:prop('limit','value')},[
    change('sum',special('iteration'))
  ]),show('total',v('sum'))])]),[t=>{
    const s=scene(t);s.press('calculate');t.equal(s.read('total','value'),55,'Adding 1 through 10 should give 55.');
    for(const n of [1,17,0,6,6,20]){
      s.press('limit',n);s.press('calculate');
      t.equal(s.read('total','value'),sumRange(n),'Check the total for a limit of '+n+'.');
    }
  }]);

const climb = challenge(28,'Reach the target',
  'Press Climb. Show 0, then use a loop to show each whole number up to Target. At Target, stop counting. Pressing Climb starts a fresh climb.',
  'Check whether the current value has reached the target before taking another step.',
  ()=>project('Reach the target',[['height','Height','number',0]],[
    slider('target','Target',0,12,5),button('climb','Climb'),numberDisplay('progress','Height')
  ],[onPress('climb','Climb to target',[assign('height',0),show('progress',0),
    b('until',{condition:op('ge',v('height'),prop('target','value'))},[change('height',1),show('progress',v('height'))])
  ])]),[t=>{
    const s=scene(t);
    for(const target of [1,7,0,12,4]){
      s.press('target',target);
      const before=propertyWrites(s,'progress','value').length;
      s.press('climb');
      const actual=propertyWrites(s,'progress','value').slice(before).map(e=>e.value);
      t.equal(actual,Array.from({length:target+1},(_,i)=>i),'For a target of '+target+', show each step from zero to the target.');
    }
    t.ok(s.events('iteration').length>0,'Use a loop that takes the steps.');
  }]);

const table = challenge(29,'Build a multiplication table',
  'Set Factor and press Make table. Display Factor × 1, Factor × 2, and so on through Factor × 5, one result at a time.',
  'The position in the table tells you which number to multiply by the factor.',
  ()=>project('Multiplication table',[],[slider('factor','Factor',0,12,3),button('make','Make table'),numberDisplay('result','Product')],[
    onPress('make','Print five products',[b('repeat',{count:5},[show('result',op('mul',prop('factor','value'),special('iteration')))])])
  ]),[t=>{
    const s=scene(t);
    for(const n of [3,0,11,2,7]){
      s.press('factor',n);const before=propertyWrites(s,'result','value').length;s.press('make');
      t.equal(propertyWrites(s,'result','value').slice(before).map(e=>e.value),[n,2*n,3*n,4*n,5*n],
        'The table for '+n+' should have five products in increasing multiplier order.');
    }
  }]);

const pattern = challenge(30,'Print a rectangle',
  'Set Width and Height, then press Print. Use a loop inside a loop. Display one row of Width stars (*) per turn of the outer loop, until there are Height rows.',
  'One loop can build the characters in a row while another repeats the finished row.',
  ()=>project('Star rectangle',[['row','Row','text','']],[
    slider('width','Width',1,4,3),slider('height','Height',1,4,2),button('print','Print'),textDisplay('paper','Paper')
  ],[onPress('print','Print the rectangle',[b('repeat',{count:prop('height','value')},[
    assign('row',''),b('repeat',{count:prop('width','value')},[assign('row',op('join',v('row'),'*'))]),show('paper',v('row'))
  ])])]),[t=>{
    const s=scene(t);
    for(const [width,height] of [[2,3],[4,1],[1,4],[3,2]]){
      s.press('width',width);s.press('height',height);const before=propertyWrites(s,'paper','text').length;s.press('print');
      const wanted=Array(height).fill('*'.repeat(width));
      t.equal(propertyWrites(s,'paper','text').slice(before).map(e=>e.value),wanted,'Print '+height+' rows of '+width+' stars each.');
    }
    t.ok(s.events('iteration').some(e=>e.loopDepth>=2),'Run the row-building loop inside the row-counting loop.');
  }]);
export const loopChallenges=[twos,total,climb,table,pattern];
