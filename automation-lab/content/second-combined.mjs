import {challenge,project,flow,b,v,prop,op,special} from './kit.mjs';
import {button,textDisplay,numberDisplay,onPress,show,assign,change,ask,branch,answer,expectPrompt} from './second-shared.mjs';

const lock = challenge(41,'Digital combination lock',
  'Enter digits with the 1, 2, and 3 buttons. Show the digits on Entry, then press Check. Only 213 turns the lock light on. Check clears the entry for the next attempt. Clear erases the entry and relocks the door.',
  'A code is a sequence. The same digits in a different order form a different code.',
  ()=>project('Combination lock',[['digits','Digits entered','text','']],[
    ...['1','2','3'].map(d=>button('digit'+d,d)),button('check','Check'),button('clear','Clear'),
    textDisplay('entry','Entry'),['lockLight','Unlocked','light',{color:'green'}]
  ],[
    ...['1','2','3'].map(d=>onPress('digit'+d,'Enter '+d,[
      assign('digits',op('join',v('digits'),d)),show('entry',v('digits'))
    ])),
    onPress('check','Check combination',[b('light',{target:'lockLight',value:op('eq',v('digits'),'213')}),assign('digits',''),show('entry','')]),
    onPress('clear','Clear lock',[assign('digits',''),show('entry',''),b('light',{target:'lockLight',value:false})])
  ]),[t=>{
    const s=t.run();t.equal(s.read('lockLight','on'),false,'Start with the door locked.');
    for(const digits of ['','21','123','2133','213','321','213']){
      for(const [i,d] of Array.from(digits).entries()){s.press('digit'+d);t.equal(s.read('entry','text'),digits.slice(0,i+1),'Show each entered digit in order.');}
      s.press('check');t.equal(s.read('lockLight','on'),digits==='213','Check the complete entry “'+digits+'”.');
      t.equal(s.read('entry','text'),'','Check should clear the entry display.');
    }
    s.press('clear');t.equal(s.read('lockLight','on'),false,'Clear should relock the door.');
    s.press('digit2');s.press('clear');s.press('digit1');s.press('digit3');s.press('check');
    t.equal(s.read('lockLight','on'),false,'Clear should discard digits from before the clear.');
  }]);

const lockout = challenge(42,'Three tries',
  'Enter PIN asks for a number. A match with the PIN variable shows Open. Each wrong PIN uses one of three tries. At zero show Locked out. After success or lockout, only Reset starts another attempt.',
  'Store the number of tries between presses. Test whether guesses are allowed before asking.',
  ()=>project('Three-try lock',[['pin','PIN','number',314],['guess','Entered PIN','number',0]],[
    button('enter','Enter PIN'),button('reset','Reset'),['tries','Tries left','counter',{value:3}],textDisplay('status','Status','Ready')
  ],[
    onPress('enter','Check PIN',[branch(op('AND',op('gt',prop('tries','value'),0),op('ne',prop('status','text'),'Open')),[
      ask('number','guess','Enter the PIN'),
      branch(op('eq',v('guess'),v('pin')),[show('status','Open')],[
        show('tries',op('sub',prop('tries','value'),1)),branch(op('eq',prop('tries','value'),0),[show('status','Locked out')],[show('status','Try again')])
      ])
    ])]),
    onPress('reset','Reset attempts',[show('tries',3),show('status','Ready')])
  ]),[t=>{
    for(const pin of [314,782]){
      const s=t.run({initialVariables:{pin}});const submit=n=>{s.press('enter');answer(t,s,'number',n);};
      for(let i=0;i<3;i++){submit(pin+1+i);t.equal(s.read('tries','value'),2-i,'Subtract exactly one try per wrong PIN.');}
      t.equal(s.read('status','text'),'Locked out','Show Locked out after the third mistake.');
      s.press('enter');t.equal(s.runtime.prompts.length,0,'A locked-out keypad should wait for Reset.');
      s.press('reset');t.equal(s.read('tries','value'),3,'Restore three tries on Reset.');
      submit(pin-1);submit(pin);t.equal(s.read('status','text'),'Open','The configured PIN should open the door.');
      t.equal(s.read('tries','value'),2,'A successful attempt should keep the remaining tries.');
      s.press('enter');t.equal(s.runtime.prompts.length,0,'Once open, wait for Reset.');
      s.press('reset');submit(pin);t.equal(s.read('status','text'),'Open','Reset should permit a fresh successful attempt.');
    }
  }]);

const operations=[['plus','Add','add'],['minus','Subtract','sub'],['times','Multiply','mul'],['divide','Divide','div']];
const calculator=challenge(43,'Four-operation calculator',
  'Choose Add, Subtract, Multiply, or Divide. Ask for two numbers and show their result. For division by zero, keep the last result and show Cannot divide by zero. Clear that message on the next valid calculation.',
  'The order of the two numbers matters for subtraction and division.',
  ()=>project('Calculator',[['left','First number','number',0],['right','Second number','number',0]],[
    ...operations.map(([id,label])=>button(id,label)),numberDisplay('result','Result'),textDisplay('notice','Notice')
  ],[
    ...operations.map(([id,label,operator])=>onPress(id,'Choose '+label,[b('send',{name:'Calculate',value:operator})])),
    flow('compute','Calculate result',{type:'custom',name:'Calculate'},[
      ask('number','left','First number?'),ask('number','right','Second number?'),
      branch(op('AND',op('eq',special('event'),'div'),op('eq',v('right'),0)),[show('notice','Cannot divide by zero')],[
        show('notice',''),
        b('if',{condition:op('eq',special('event'),'add')},[show('result',op('add',v('left'),v('right')))],
          [show('result',op('div',v('left'),v('right')))],
          [['sub','sub'],['mul','mul']].map(([event,operator])=>({when:op('eq',special('event'),event),body:[show('result',op(operator,v('left'),v('right')))]})))
      ])
    ])
  ]),[t=>{
    const s=t.run();
    for(const [key,a,c,wanted] of [
      ['plus',-3,8,5],['minus',8,11,-3],['times',-2,6,-12],['divide',3,4,.75],
      ['divide',17,0,null],['plus',1.5,.25,1.75],['divide',-16,-2,8],['times',12,0,0],
      ['minus',-2,-7,5],['divide',0,5,0]
    ]){
      const previous=s.read('result','value');s.press(key);answer(t,s,'number',a);answer(t,s,'number',c);
      t.equal(s.read('result','value'),wanted===null?previous:wanted,'Check the result of '+key+' with '+a+' and '+c+'.');
      t.equal(s.read('notice','text'),wanted===null?'Cannot divide by zero':'','Explain an impossible division and clear the message after a valid calculation.');
    }
  }]);

const largest=challenge(44,'Largest of three',
  'Press Compare to ask for three numbers. Display the largest, including when all three are negative or two are tied.',
  'Compare one more number with the largest number seen so far.',
  ()=>project('Largest of three',[
    ['a','First','number',0],['b','Second','number',0],['c','Third','number',0]
  ],[button('compare','Compare'),numberDisplay('largest','Largest')],[
    onPress('compare','Find largest',[
      ask('number','a','First number?'),ask('number','b','Second number?'),ask('number','c','Third number?'),
      show('largest',op('max',v('a'),op('max',v('b'),v('c'))))
    ])
  ]),[t=>{
    const s=t.run();
    for(const values of [[9,3,7],[1,8,4],[0,1,5],[-9,-2,-11],[3.25,3.25,1],[-4,-4,-4],[6,11,11]]){
      s.press('compare');for(const val of values)answer(t,s,'number',val);
      t.equal(s.read('largest','value'),Math.max(...values),'Compare all three entries: '+values.join(', ')+'.');
    }
  }]);

const quizQuestions=['What is 2 + 5?','How many sides does a hexagon have?','What is half of 18?'];
const quizAnswers=[7,6,9];
const quiz=challenge(45,'A quiz with a score',
  'Press Take quiz to ask each question from Questions, in order. Check the matching number in Answers and show the running Score. At the end show Finished. Starting a new quiz resets the score.',
  'Question 1 belongs with answer 1. Advance both lists together.',
  ()=>project('Quiz game',[
    ['questions','Questions','list',quizQuestions],['answers','Answers','list',quizAnswers],['reply','Player answer','number',0]
  ],[button('begin','Take quiz'),numberDisplay('score','Score'),textDisplay('status','Status','Ready')],[
    onPress('begin','Play quiz',[show('score',0),show('status','Questions'),
      b('repeat',{count:op('count',v('questions'))},[
        ask('number','reply',op('at',v('questions'),special('iteration'))),
        branch(op('eq',v('reply'),op('at',v('answers'),special('iteration'))),[show('score',op('add',prop('score','value'),1))])
      ]),show('status','Finished')
    ])
  ]),[t=>{
    for(const [questions,answers] of [[quizQuestions,quizAnswers],[['How many days make a week?','What is 6 doubled?'],[7,12]]]){
      const s=t.run({initialVariables:{questions,answers}});
      for(let round=0;round<2;round++){
        s.press('begin');let score=0;t.equal(s.read('score','value'),0,'Start each quiz with a fresh score.');
        for(const [i,q] of questions.entries()){
          expectPrompt(t,s,'number');
          t.equal(s.runtime.prompts[0].question,q,'Ask the next question from Questions.');
          const correct=(i+round)%2===0;s.answer(answers[i]+(correct?0:1));if(correct)score++;
          t.equal(s.read('score','value'),score,'Count only correct answers, just once each.');
        }
        t.equal(s.read('status','text'),'Finished','Finish after the last question.');
      }
    }
  }]);
export const combinedChallenges=[lock,lockout,calculator,largest,quiz];
