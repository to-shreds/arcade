import {previewMove} from './engine.js';
import {chooseCpuAction} from './opponent.js';
import {isWord} from './dictionary.js';
import {ask} from '../arcade-coach.mjs';
import {renderCard,lookupButton} from '../reference/card.mjs';

const $=id=>document.getElementById(id);
const roles={
  professor:['Professor','Looks for longer words and explains the score.'],
  sneaky:['Sneaky Pete','Looks for ways to score in two directions.'],
  pirate:['The Pirate','Hunts for treasure in sea words.'],
  robot:['The Robot','Tries to get more points out of fewer tiles.'],
  champion:['The Champion','Goes after big scores.']
};
const themes={
  Trees:'BARK ROOT LEAF PINE OAK ELM ASH SAP LOG NUT FIR SEED WOOD BRANCH TRUNK TWIG APPLE ACORN',
  Space:'STAR SKY MOON COMET SUN ORBIT PLANET ROCKET CRATER METEOR LUNAR MARS DUST',
  Music:'BAND NOTE BEAT SONG DRUM SING TUNE PIANO HORN BELL ROCK GUITAR JAZZ FLUTE',
  Ocean:'TIDE FISH WAVE SHIP SEA CRAB BOAT SAIL REEF WHALE SHARK SALT SAND CORAL SURF',
  Kitchen:'PAN POT FORK BOWL EGG CUP COOK BAKE DISH SINK PLATE OVEN SPOON CHEF',
  Winter:'ICE SNOW SLED SKI COLD FROST COAT HAT GLOVE SCARF FREEZE BOOT'
};
const topics=Object.keys(themes);
const safeWord=w=>typeof w==='string' && /^[A-Z]{2,14}$/.test(w) && isWord(w);
const cellName=({row,col})=>String.fromCharCode(col+65)+(row+1);
const line=move=>[...move.words].sort((a,b)=>b.word.length-a.word.length)[0];
const label=m=>m.words.map(w=>w.word).join(' + ') || (m.type==='pass'?'Pass':'Swap');
const cleanWords=xs=>Array.isArray(xs)?xs.filter(safeWord).slice(0,40):[];
const wordList=theme=>(themes[theme]||'').split(' ').filter(safeWord);
const key='arcade.upwords.vocabulary.v1';
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
export function acrossDown(board,row,col){
  const result=[];
  for (const [dr,dc] of [[0,1],[1,0]]) {
    let r=row,c=col,letters=[];
    while(board[r-dr]?.[c-dc]?.length){r-=dr;c-=dc}
    while(board[r]?.[c]?.length){letters.push(board[r][c].at(-1));r+=dr;c+=dc}
    if(letters.length>1)result.push(letters.join(''));
  }
  return [...new Set(result)];
}
function resetSettings(state={}){
  return {personality:Object.hasOwn(roles,state?.personality)?state.personality:'professor',
    topic:topics.includes(state?.topic)?state.topic:null,
    clues:cleanWords(state?.clues).filter(w=>wordList(state.topic).includes(w)).slice(0,6),
    guess:topics.includes(state?.guess)?state.guess:null};
}
function bonus(state){
  return state.topic && state.guess===state.topic ? Math.max(2,14-state.clues.length*2) : 0;
}
function addition(a){return a.placements.some(p=>p.height>1)?'stacking on an existing letter':'using an open square'}
function breakdown(move){
  if(move.words.length===1&&!move.bonus)return move.words[0].word+' for '+move.score+' points';
  return move.words.map(w=>w.word+' ('+w.score+')').join(' + ')+(move.bonus?' + '+move.bonus+' bonus':'')+' = '+move.score;
}
function commentary(personality,m){
  if(m.type!=='play')return m.type==='pass'?'I passed. Your turn.':'I swapped a tile. Your turn.';
  const word=line(m).word;
  return ({
    professor:m.words.length>1?breakdown(m):m.placements.some(p=>p.height>1)?word+' scores '+m.score+'. A raised word counts every tile in its stacks.':word+' scores '+m.score+'. Flat words earn two per tile, plus any bonuses.',
    pirate:'Arrr! '+word+' puts '+m.score+' more coins in me chest!',
    champion:word+' for '+m.score+'. Can you beat that?',
    robot:'Word detected. '+word+'. Score increased by '+m.score+'.',
    sneaky:m.words.length>1?'Two directions, one turn! '+breakdown(m):'Found a spot for '+word+'. That’s '+m.score+' points!'
  })[personality];
}
function miniature(node,before,move){
  const grid=node('div','','review-grid');
  for(let row=0;row<10;row++)for(let col=0;col<10;col++){
    const p=move.placements.find(t=>t.row===row&&t.col===col);
    const token=p?.tile||before[row][col].at(-1)||'';
    grid.append(node('span',token==='QU'?'Qu':token,p?'new':''));
  }
  return grid;
}
// Persist only checked local positions. Neither the bag nor the opposing rack is needed.
function position(game) {
  return {schema:1,dictionaryId:game.dictionaryId,turn:0,players:[{rack:game.players[0].rack.slice()},{}],
    board:game.board,moveNumber:game.moveNumber};
}
function opportunity(before,actual,action,level){
  if(action?.type!=='play')return null;
  const alternative=previewMove(before,action.placements,0,level);
  if(!alternative.valid||alternative.score<=actual.score)return null;
  return {before,actual,action,alternative,gain:alternative.score-actual.score};
}
export function createTutor({node,cpuLevel,modal,close,changed}){
  let state=resetSettings(), reviews=[], current=null, epoch=0, remark='', hintStep=0;
  const profile=read(key)||{};
  const history=Object.fromEntries(['learned','missed','rare','used'].map(k=>[k,cleanWords(profile[k])]));
  function remember(group,w){
    if(!safeWord(w))return;
    history[group]=[w,...history[group].filter(x=>x!==w)].slice(0,40);
    write(key,history);
  }
  function spelling(raw){
    const w=raw.trim().toUpperCase();
    if(!/^[A-Z]{3,11}$/.test(w)||isWord(w))return;
    const candidates=new Set();
    for(let i=0;i<w.length-1;i++){
      const x=w.slice(0,i)+w[i+1]+w[i]+w.slice(i+2);
      if(isWord(x))candidates.add(x);
    }
    if(candidates.size===1)remember('missed',[...candidates][0]);
  }
  function refreshSettings(){
    const name=$('nameInput1');
    if ($('mode').value==='cpu' && (name.value==='Computer'||Object.values(roles).some(r=>r[0]===name.value))) name.value=roles[$('rival').value][0];
    $('rivalTip').textContent=$('secret').checked?'Guess the theme after a clue. Earlier guesses earn more points.':roles[$('rival').value][1];
  }
  $('banter').checked=read('arcade.upwords.banter')!==false;
  $('rival').onchange=$('secret').onchange=refreshSettings;
  $('banter').onchange=()=>write('arcade.upwords.banter',$('banter').checked);
  refreshSettings();
  $('missions').onclick=()=>window.WordMissions?.open({
    history:{learned:history.learned,missed:history.missed,rare:history.rare.filter(w=>!history.used.includes(w))},
    themeWords:async theme=>(await ask('theme',{theme}))?.words||[],
    onPractice:w=>remember('learned',w),onClose:()=>$('missions').focus()
  });
  function reset(data){
    epoch++;current?.cancel();current=null;hintStep=0;remark='';
    state=resetSettings(data);
    reviews=[];
    if(Array.isArray(data?.reviews))for(const {before,actual,action} of data.reviews.slice(0,4).filter(Boolean)){
      try{
        if(!Number.isInteger(before.moveNumber)||!Array.isArray(actual.words)||!actual.words.every(w=>safeWord(w.word))||
           !Number.isInteger(actual.score)||!Array.isArray(actual.placements)||!actual.placements.every(p=>typeof p.tile==='string'))continue;
        const entry=opportunity(before,actual,action,cpuLevel());
        if(entry)reviews.push(entry);
      }catch{}
    }
  }
  function start(){
    reset({personality:$('rival').value,topic:$('secret').checked?topics[Math.floor(Math.random()*topics.length)]:null});
    if($('nameInput1').value==='Computer'||!$('nameInput1').value.trim())return roles[state.personality][0];
    return $('nameInput1').value;
  }
  function options(){
    return {personality:state.personality,themeWords:state.guess?[]:wordList(state.topic).filter(w=>!state.clues.includes(w))};
  }
  // Search at most once per local turn. A hint and the after-game review reuse the result.
  function search(game){
    if(current?.game===game)return current.promise;
    const before=position(game), options={coach:true,cpuLevel:cpuLevel()};
    let cancel=()=>{};
    const promise=new Promise(resolve=>{
      let worker,timer,done=false;
      const finish=action=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();resolve(action)};
      cancel=()=>finish(null);
      try{
        if(typeof Worker!=='function'){finish(chooseCpuAction(before,'hard',options));return}
        worker=new Worker(new URL('./cpu-worker.js',import.meta.url),{type:'module'});
        timer=setTimeout(cancel,12000);
        worker.onmessage=e=>finish(e.data?.action);worker.onerror=cancel;
        worker.postMessage({id:1,game:before,difficulty:'hard',options});
      }catch{cancel()}
    });
    current={game,promise,cancel};return promise;
  }
  function record(game,after){
    hintStep=0;remark='';
    const m=after.lastMove, run=epoch;
    if(m.seat===0){
      for(const {word} of m.words)remember('used',word);
      const level=cpuLevel();
      search(game).then(action=>{
        if(run!==epoch)return;
        const entry=opportunity(position(game),m,action,level);
        if(!entry)return;
        remember('missed',line(entry.alternative).word);
        reviews.push(entry);reviews.sort((a,b)=>b.gain-a.gain);reviews.length=Math.min(4,reviews.length);
        changed();
      });
    }else{
      for(const {word} of m.words)if(!history.used.includes(word))remember('rare',word);
      if(state.topic&&!state.guess&&state.clues.length<6){
        const candidates=options().themeWords;
        const played=m.words.find(w=>candidates.includes(w.word));
        const clue=played?.word||candidates[Math.floor(Math.random()*candidates.length)];
        if(clue)state.clues.push(clue);
      }
      if($('banter').checked&&!after.finished&&(!state.topic||state.guess)){
        remark=commentary(state.personality,m);
        if(m.type==='play'){
          const original=remark;
          ask('banter',{personality:state.personality,word:line(m).word,points:m.score}).then(data=>{
            if(run===epoch&&data?.line&&currentGame===after&&remark===original&&$('banter').checked&&!after.finished){
              remark=data.line;showComment();
            }
          });
        }
      }
    }
  }
  let currentGame=null;
  function showComment(){
    $('comment').textContent=state.topic&&!state.guess&&state.clues.length?'Secret clue · '+state.clues.at(-1)+'   •   Tap Guess to solve.':
      remark||(!currentGame?.moveNumber?'Start on a center star. Tap a tile or drag it onto the board.':'Tap a word to see its meaning.');
  }
  function controls(game,cpu,act,hasDraft){
    currentGame=cpu?game:null;
    const on=cpu&&!!game;
    $('hint').hidden=!on||game.finished;
    $('hint').disabled=!act;
    $('mystery').hidden=!on||!state.topic||game.finished||!!state.guess;
    $('mystery').disabled=!act||!state.clues.length;
    $('mystery').textContent=state.clues.length?'Guess '+state.clues.length:'Guess';
    $('review').hidden=!on||!game.finished;
    $('comment').hidden=hasDraft||!game||game.finished;
    if(!on){$('comment').textContent=act?'Tap a word to see its meaning.':'';return}
    if(game.turn===1)$('comment').textContent=game.players[1].name+' is thinking…';
    else showComment();
    const extra=bonus(state);
    $('points0').textContent=game.players[0].score+extra;
    if(game.finished&&state.topic){
      const diff=game.players[0].score+extra-game.players[1].score;
      $('resultTitle').textContent=diff===0?'A tie!':game.players[diff>0?0:1].name+' wins!';
      $('resultText').textContent+=' Secret theme: '+state.topic+'. Bonus: '+extra+' points.';
    }
  }
  $('mystery').onclick=()=>{
    if(!currentGame||state.guess||!state.clues.length)return;
    const clues=node('div','','clue-chips');for(const word of state.clues)clues.append(node('span',word));
    const worth=Math.max(2,14-2*state.clues.length);
    modal('What connects these words?', [clues,node('p','One guess for '+worth+' points. Close this window to wait for another clue.')],
      topics.map(t=>({label:t,run:()=>{
        state.guess=t;changed();
        modal(bonus(state)?'You got it! +'+worth:'It was '+state.topic,[clues],[{label:'Keep playing',run:close}]);
      }})),'mystery');
  };
  $('hint').onclick=async()=>{
    const game=currentGame;
    if(!game||game.finished||game.turn!==0)return;
    const body=node('p','Checking the board…','coach-copy');
    modal('Hint',[body],[],'hint');
    const action=await search(game);
    if(!body.isConnected||!$('modal').open||game!==currentGame)return;
    const move=action?.type==='play'&&previewMove(game,action.placements,0,cpuLevel());
    if(!move?.valid){body.textContent='I couldn’t find a play. Try swapping a tile or passing.';return}
    const main=line(move), first=main.cells[0], word=main.word, stacked=move.placements.find(p=>p.height>1);
    const hints=[stacked?'Try covering a letter with a different one.':'Try a word that runs '+(main.direction==='vertical'?'down':'across')+' the board.',
      'Look for a '+word.length+'-letter word starting at '+cellName(first)+'. It goes '+(main.direction==='vertical'?'down.':'across.'),
      'It starts with '+word[0]+' and ends with '+word.at(-1)+'. Use '+move.placements.length+' of your tiles.',
      breakdown(move)+'. Place '+move.placements.map(p=>p.tile+' at '+cellName(p)).join(', ')+'.'];
    const extra=node('p');
    function draw(){
      const step=hintStep;
      modal(step===3?'One possible move':'Hint '+(step+1)+' of 3',
        [node('p',hints[step],'coach-copy'),...(step===2?[extra]:[]),...(step>=1?[miniature(node,game.board,step===3?move:{placements:[{...first,tile:'★'}]})]:[]),node('p','Hints consider all your tiles. Your move stays as you left it.')],
        [{label:'Back to board',run:close},...(step===3?[]:[{label:step===2?'Show move':'Another hint',style:'gold',run:()=>{hintStep++;draw()}}])],'hint');
    }
    draw();
    ask('hint',{word}).then(data=>{if(data?.clue)extra.textContent=data.clue});
  };
  $('review').onclick=()=>{
    let i=0;
    function draw(show=false){
      const entry=reviews[i];
      if(!entry){modal('What did I miss?',[node('p','I haven’t found a higher-scoring move to show you.')],[{label:'Done',run:close}]);return}
      const {before,actual,alternative:alt,gain}=entry, extra=node('p');
      modal('Turn '+(before.moveNumber+1)+' · +'+gain+' possible',[
        node('p',show?breakdown(alt):label(actual)+' · '+actual.score+' points','coach-copy'),
        miniature(node,before.board,show?alt:actual),
        node('p',show?'Gold shows the other play. You could score '+gain+' more by '+addition(alt)+'.':'Gold shows your play. Your rack was '+before.players[0].rack.join(' · ')+'.'),extra],
        [{label:show?'Your play':'Show alternative',style:'gold',run:()=>draw(!show)},
        ...(reviews.length>1?[{label:'Next turn',run:()=>{i=(i+1)%reviews.length;draw()}}]:[]),{label:'Done',run:close}],'review');
      if(show&&actual.words.length)ask('review',{word:line(actual).word,points:actual.score,betterWord:line(alt).word,betterPoints:alt.score}).then(data=>{if(data?.explanation)extra.textContent=data.explanation});
    }
    draw();
  };
  async function define(word){
    const box=node('div','','word-card');
    box.textContent='Looking up the word…';
    modal('Word meaning',[box],[],'definition');
    const card=await window.ArcadeReference?.lookup(word,{online:false});
    if(!box.isConnected||!$('modal').open)return;
    if(card){renderCard(box,card);remember('learned',word)}
    else{
      box.textContent='No saved definition for this word.';
      if(window.ArcadeReference?.canGoOnline)box.append(lookupButton(word,'word',{onCard:()=>remember('learned',word)}));
    }
  }
  function inspect(board,row,col){
    const words=acrossDown(board,row,col);
    if(words.length===1)define(words[0]);
    else if(words.length>1)modal('Which word?',[],words.map(word=>({label:word,run:()=>define(word)})),'definition');
  }
  return {bonus:()=>bonus(state),start,reset,record,options,controls,define,inspect,spelling,refreshSettings,
    toggleBanter:()=>{ $('banter').checked=!$('banter').checked;$('banter').onchange();remark='';if(currentGame)showComment() },
    snapshot:()=>({...state,clues:[...state.clues],reviews:reviews.map(({before,actual,action})=>({before,actual,action}))})};
}
