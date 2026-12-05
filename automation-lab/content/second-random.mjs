import {challenge,project,flow,b,v,op} from './kit.mjs';
import {scene,button,textDisplay,numberDisplay,onPress,show,assign,ask,branch,answer,seeds} from './second-shared.mjs';

function testDraws(t,buttonRole,displayRole,property,choices) {
  const seen=new Set(),sequences=new Set(),transitions=new Set();
  for(const seed of seeds.slice(0,3)){
    const s=scene(t,{seed}),row=[];
    for(let i=0;i<28;i++){
      s.press(buttonRole);const value=s.read(displayRole,property);
      t.ok(choices.includes(value),'Each result must be one of '+choices.join(', ')+'.');
      if(row.length)transitions.add(JSON.stringify([row.at(-1),value]));
      seen.add(value);row.push(value);
    }
    sequences.add(JSON.stringify(row));
  }
  t.equal(seen.size,choices.length,'Give every possible result a chance to appear.');
  t.ok(choices.some(value=>transitions.has(JSON.stringify([value,value]))),'An independent draw can repeat the previous result.');
  if(choices.length===2)t.equal(transitions.size,4,'Either coin face can follow Heads or Tails.');
  t.ok(sequences.size>1,'Try a random choice so different runs can produce different sequences.');
}
const coin = challenge(36,'Flip a coin',
  'Press Flip for a fresh random choice of Heads or Tails. Show the result on Coin.',
  'Two equally likely whole numbers can stand for the two faces.',
  ()=>project('Coin flip',[],[button('flip','Flip'),textDisplay('coin','Coin')],[
    onPress('flip','Toss coin',[show('coin',op('pick',['Heads','Tails']))])
  ]),[t=>testDraws(t,'flip','coin','text',['Heads','Tails'])]);
const die = challenge(37,'Roll a six-sided die',
  'Press Roll to show a fresh random whole number from 1 through 6 on Die.',
  'A number at either end of the chosen range can appear.',
  ()=>project('Dice roller',[],[button('roll','Roll'),numberDisplay('die','Die')],[
    onPress('roll','Roll die',[show('die',op('random',1,6))])
  ]),[t=>testDraws(t,'roll','die','value',[1,2,3,4,5,6])]);

const dice = challenge(38,'Two dice and their total',
  'Roll two independent six-sided dice when Roll is pressed. Show each die and their sum. Doubles can occur.',
  'Keep the two rolled values so the total uses the numbers you actually showed.',
  ()=>project('Two dice',[['first','First roll','number',0],['second','Second roll','number',0]],[
    button('roll','Roll'),numberDisplay('blue','Blue die'),numberDisplay('amber','Amber die'),numberDisplay('total','Total')
  ],[onPress('roll','Roll both dice',[
    assign('first',op('random',1,6)),assign('second',op('random',1,6)),show('blue',v('first')),show('amber',v('second')),show('total',op('add',v('first'),v('second')))
  ])]),[t=>{
    const sequences=new Set(),blueFaces=new Set(),amberFaces=new Set(),relations=new Set(),pairsSeen=new Set();
    for(const seed of seeds){
      const s=scene(t,{seed}),pairs=[];
      for(let i=0;i<22;i++){
        s.press('roll');const a=s.read('blue','value'),b=s.read('amber','value');
        t.ok([a,b].every(v=>Number.isInteger(v)&&v>=1&&v<=6),'Both dice should show whole numbers between 1 and 6.');
        t.equal(s.read('total','value'),a+b,'Add the two numbers that are showing.');
        blueFaces.add(a);amberFaces.add(b);relations.add(a===b);pairsSeen.add(a+','+b);pairs.push([a,b]);
      }
      sequences.add(JSON.stringify(pairs));
    }
    t.ok(blueFaces.size===6&&amberFaces.size===6,'Give both dice a chance to show all six faces.');
    t.ok(relations.size===2,'Two separate dice can match, or they can show different values.');
    t.ok(pairsSeen.size>6,'Roll the second die independently of the first.');
    t.ok(sequences.size>1,'Use fresh random numbers for the dice.');
  }]);

const choice = challenge(39,'Draw from a list',
  'Press Choose to show a random item from the Choices list. If Choices is empty, show Empty list. Editing the starting list should change the possible results.',
  'Check the number of items before asking for a random item.',
  ()=>project('Random choice',[['choices','Choices','list',['Draw','Read','Build','Walk']]],[
    button('choose','Choose'),textDisplay('result','Choice')
  ],[onPress('choose','Choose one',[branch(op('empty',v('choices')),
    [show('result','Empty list')],[show('result',op('pick',v('choices')))])])]),[t=>{
    const s=scene(t,{initialVariables:{choices:[]}});s.press('choose');t.equal(s.read('result','text'),'Empty list','Explain when the list has no choices.');
  },t=>{
    const s=scene(t,{initialVariables:{choices:['Compass']}});s.press('choose');t.equal(s.read('result','text'),'Compass','A single-item list always returns its one item.');
  },t=>{
    const values=['Compass','Map','Telescope','Notebook'],seen=new Set(),sequences=new Set();
    for(const seed of seeds.slice(0,3)){
      const s=scene(t,{seed,initialVariables:{choices:values}}),row=[];
      for(let i=0;i<22;i++){s.press('choose');const choice=s.read('result','text');
        t.ok(values.includes(choice),'Choose from the actual Choices list.');seen.add(choice);row.push(choice);}
      sequences.add(JSON.stringify(row));
    }
    t.equal(seen.size,values.length,'Give each item a chance to be chosen.');
    t.ok(sequences.size>1,'Different runs should be able to draw different sequences.');
  }]);

const guess = challenge(40,'Guess the secret number',
  'On Run or New game, choose a secret whole number from 1 to 10. Guess asks for a number. Show Higher, Lower, or Found. After Found, wait for New game.',
  'Keep one secret for the whole round. Compare each guess with that stored number.',
  ()=>project('Number guessing game',[['secret','Secret','number',0],['attempt','Guess','number',0],['playing','Playing','boolean',false]],[
    button('newGame','New game'),button('guess','Guess'),textDisplay('clue','Clue')
  ],[
    flow('start','Begin first round',{type:'start'},[b('call',{workflow:'round'})]),
    onPress('newGame','Begin another round',[b('call',{workflow:'round'})]),
    flow('round','Choose secret',{type:'manual'},[assign('secret',op('random',1,10)),assign('playing',true),show('clue','Pick a number from 1 to 10')]),
    onPress('guess','Check guess',[branch(v('playing'),[
      ask('number','attempt','What is your guess?'),
      b('if',{condition:op('lt',v('attempt'),v('secret'))},[show('clue','Higher')],[show('clue','Found'),assign('playing',false)],
        [{when:op('gt',v('attempt'),v('secret')),body:[show('clue','Lower')]}])
    ])])
  ]),[t=>{
    const secrets=new Set(),sequences=new Set();
    for(const seed of seeds.slice(0,4)){
      const s=scene(t,{seed}),rounds=[];
      const submit=n=>{s.press('guess');answer(t,s,'number',n);return s.read('clue','text');};
      for(let round=0;round<2;round++){
        if(round)s.press('newGame');
        t.equal(submit(0),'Higher','Zero is below every possible secret.');
        t.equal(submit(11),'Lower','Eleven is above every possible secret.');
        let found=false;
        for(let n=1;n<=10;n++){
          const clue=submit(n);
          if(clue==='Found'){found=true;secrets.add(n);rounds.push(n);break;}
          t.equal(clue,'Higher','Keep the same secret during one round and give a consistent hint.');
        }
        t.ok(found,'One of the numbers from 1 through 10 should match.');
        s.press('guess');t.equal(s.runtime.prompts.length,0,'After Found, wait for New game before accepting another guess.');
      }
      sequences.add(JSON.stringify(rounds));
      // Replay the first seed in descending order to exercise high guesses inside the range.
      const high=scene(t,{seed});
      for(let n=10;n>=rounds[0];n--){
        high.press('guess');answer(t,high,'number',n);
        t.equal(high.read('clue','text'),n===rounds[0]?'Found':'Lower','An in-range guess above the secret should say Lower.');
      }
    }
    t.ok(secrets.size>1&&sequences.size>1,'Different games should be able to choose different secret numbers.');
  }]);
export const randomChallenges=[coin,die,dice,choice,guess];
