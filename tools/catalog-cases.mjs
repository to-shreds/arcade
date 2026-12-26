// Included by build-catalog-stress.mjs with the actual Home, save and score functions.
// Local or device execution uses synthetic records, never a player's actual storage.
import {validateGenericGameAction as checkMove} from './multiplayer/models/resolved-transition-validators.js';
import {gateValue} from './automation-lab/core/expressions.mjs';
import {applyGameBot} from './multiplayer/models/chat-game-bot.js';
import './monster-forge/parts.js';
import catalog from './catalog.json';
import {SHARED_ACTIVITY_IDS,validateSharedActivityAction,teamInput} from './multiplayer/models/shared-activity-validator.js';
import * as chess from './multiplayer/models/chess-engine.js';
import {CHARACTERS,QUESTIONS,matchesQuestion} from './multiplayer/models/guess-who-data.js';
import * as tanks from './tanks/engine.js';
import {WEAPONS} from './tanks/weapons.js';
import {spreadStart,nextPage,previousPage} from './comic-reader/core.mjs';
import {sourceResolution,normalizeQuality} from './tv/core.mjs';
import {normalize,keywords} from './reference/search.mjs';
import {pageRows} from './retro/library-view.mjs';
import E from './regex-lab/engine.js';

const start=Number(process.argv[2]),n=Number(process.argv[3]);
if(!Number.isSafeInteger(start)||start<=0||!Number.isSafeInteger(n)||n<1||n>5000)throw Error('seed range');
const items=catalog.items, active=items.filter(t=>t.enabled&&!t.warning);
const tests=items.map(t=>t.folder), errors={},shared=new Set(SHARED_ACTIVITY_IDS);
const searchIndex=new Map(items.map(item=>[item.folder,searchText([item.title,...item.categories].join(' '))]));
const recentKey='recent',disk=new Map(),location={pathname:''};
let adapter,pins,recent,mode,playerMode,cat,saves,blocked;
const localStorage={
 getItem(k){if(blocked)throw Error('unavailable');return disk.get(k)??null},
 setItem(k,v){if(blocked)throw Error('unavailable');disk.set(k,v)},
 removeItem(k){if(blocked)throw Error('unavailable');disk.delete(k)}
};
const requireTrue=(condition,why)=>{if(!condition)throw Error(why)};
function checkpoint(id,x){
 const a={schema:1,activity:id,codec:'json',sequence:x,data:JSON.stringify({x}),decodedBytes:JSON.stringify({x}).length};
 const room={game:'shared-activity',status:'active',turn:{playerId:'a'},members:[{playerId:'a'},{playerId:'b'}],state:a};
 const send=(who,state)=>validateSharedActivityAction(room,{playerId:who},{type:'state',state});
 send('a',{...a,sequence:x+1});
 const bad=[['b',a],['a',{...a,sequence:x-1}],['a',{...a,activity:'missing'}],['a',{...a,decodedBytes:-1}],['a',{...a,schema:2}]][x%5];
 let rejected=false;
 try{send(...bad)}catch(e){rejected=e.status===422}
 requireTrue(rejected,'invalid checkpoint');
 const action={type:'team-input',owner:'a',seq:x,events:[[x%5,x%10,x%10001,(x*11)%10001,x]]};
 const coOp=['balloons','bug-squish','firefighter-frenzy','monster-dentist','orb-slicer','paint-lab','jigsaw','minesweeper','music-maker'].includes(id);
 requireTrue(!!teamInput(room,'b',action,{})===coOp,'team controls');
 requireTrue(!teamInput(room,'b',{...action,seq:x+1},{}),'future input');
}
const positions=chess.createGame();
function validateMove(id,before,after,nextSeat=1){
 checkMove(room(id,before),member(),action(after,{nextSeat,finish:false}));
}
function expectRejection(id,before,after,extra){
 let failed=false;
 try{checkMove(room(id,before),member(),action(after,{nextSeat:0,...extra}))}catch(e){failed=Number.isInteger(e.status)&&e.status>=400&&e.status<500}
 requireTrue(failed,'invalid transition');
}
function generator(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const cases={
 'tic-tac-toe'(x){
   const a={schema:1,board:Array(9).fill(''),turn:'X',scoreX:0,scoreO:0,symX:'X',symO:'O',roundOver:null};
   const b=clone(a);b.board[x%9]='X';b.turn='O';validateMove('tic-tac-toe',a,b);
   b.board[(x+1)%9]='X';expectRejection('tic-tac-toe',a,b,{nextSeat:1});
 },
 checkers(x){
   const a=checkersState(),b=clone(a),c=(x%4)*2;
   b.board[5][c]=0;b.board[4][c===0||x%8<4?c+1:c-1]=1;b.turn=-1;b.moveCount=1;
   validateMove('checkers',a,b);
 },
 dots(x){
   const a=dotsState(),b=clone(a),r=x%3,c=(x>>>4)%2;
   b.HO[r][c]=1;b.lastMove={type:'H',r,c};b.turn=2;validateMove('dots',a,b);
 },
 memory(x){
   const a=memoryState(),b=clone(a),key=x%2?'a':'b';
   b.matchedKeys=[key];b.owners=b.deck.map(t=>Number(t.key===key));b.scores=[1,0];b.moves=1;
   Object.assign(b.stats[0],{matches:1,attempts:1,flips:2,curStreak:1,longestStreak:1,decisionCount:1});
   validateMove('memory',a,b,0);
 },
 sorry(x){
   const a=sorryState(),b=clone(a);b.pawns[x%3].zone='track';b.pawns[x%3].pos=(x>>>5)%60;b.moveNo=1;
   expectRejection('sorry',a,b);
 },
 monopoly(x){
   const a=monopolyState(),b=clone(a);b.turnCount=2+x%15;
   expectRejection('monopoly',a,b,{intent:{version:1,kind:'roll',d1:(x>>>4)%6+1,d2:(x>>>10)%6+1}});
 },
 'chat-room'(x){
   const r=room('chat',{});r.chatFeatures=2;
   applyGameBot(r,member(),{type:'chat-bot-start',game:['math','words','trivia'][x%3],count:5,mode:'solo'},['p0'],generator(x));
   requireTrue(r.gameBot.questions.length>0&&r.gameBot.questions.every(q=>q.prompt&&q.answer&&(!q.options.length||q.options.includes(q.answer))),'missing answer');
 },
 'mouse-lab'(x){
   const {readProgress,lessons,STORAGE_KEY}=mouseProgress(),id=lessons[x%lessons.length].id;
   blocked=false;disk.set(STORAGE_KEY,JSON.stringify({completed:[id,'invalid',id],active:id,difficulty:'unknown'}));
   const state=readProgress();
   requireTrue(state.completed.size===1&&state.completed.has(id)&&state.active===id&&state.difficulty==='easy','lesson');
 },
 'monster-forge'(x){
   const m=parseMonster({items:[{kind:'stroke',points:[{x:x%2000,y:x%3000},null],size:x%500},null],danger:x%10});
   requireTrue(m.items.length===1&&m.items[0].points.length===1&&m.items[0].size<=90&&m.danger>=1&&m.danger<=5,'drawing');
 },
 'automation-lab'(x){
   const a=!!(x&1),b=!!(x&2),names=['AND','OR','XOR','NOT','NAND','NOR'];
   const i=(x>>>4)%6;requireTrue(gateValue(names[i],a,b)===[a&&b,a||b,a!==b,!a,!(a&&b),!(a||b)][i],'gate');
 },
 upwords(x){
   const g=deal({seed:x,starter:x%2});
   requireTrue(g.bag.length===86&&g.players.every(t=>t.rack.length===7)&&g.turn===x%2,'rack');
 },
 'retro-vault'(x){
   const math=Object.create(Math);math.random=generator(x);
   const s=cabinetPlayer(math)(cabinets[x%cabinets.length],x);
   requireTrue(Number.isFinite(s.score)&&s.score>=0&&s.level>0,'cabinet');
 },
 adventure(x){
   const story=globalThis.__LOGAN_ADVENTURE__,debug=globalThis.__LOGAN_CYOA_DEBUG__;
   let state=story.freshState(story.testStoryPlan(x%50000+1)),node=story.STORY[story.START_NODE];
   const rng=generator(x);
   for(let j=0;j<12&&!node.ending;j++){
     const choices=story.availableChoices(node,state);
     const t=debug.transition(node,choices[Math.floor(rng()*choices.length)],state);
     state=t.state;node=story.STORY[t.nextId];requireTrue(node,'story route');
   }
 },
 chess(x){
   const moves=chess.legalMoves(positions.position), first=chess.applyGameMove(positions,chess.moveToUci(moves[x%moves.length]));
   const replies=chess.legalMoves(first.position),second=chess.applyGameMove(first,chess.moveToUci(replies[(x>>>8)%replies.length]));
   requireTrue(chess.toFen(chess.undoLastMove(second).position)===chess.toFen(first.position),'undo');
 },
 tanks(x){
   const g=tanks.createGame({seed:x,starter:x%2,terrainType:['flat','hilly','random'][x%3]});
   const weapon=WEAPONS[x%WEAPONS.length].id,bag=g.tanks[g.turn].inventory;
   if(!bag.includes(weapon))bag[0]=weapon;
   const shot={type:'fire',weaponId:weapon,angle:(x>>>8)%181,power:1+(x>>>16)%100};
   const result=tanks.applyAction(g,shot);
   requireTrue(g.shotsTotal===0&&result.shotsTotal===1&&result.tanks[g.turn].inventory.length===9,'shot');
   requireTrue(JSON.stringify(tanks.validateGame(clone(result)))===JSON.stringify(result),'battle restore');
 },
 'regex-lab'(x){
   const c=E.makeChallenge({mode:'repair',level:1+x%4,seed:'phone-'+x,recent:[]});
   const valid=c.choices.filter(p=>c.candidates.every(t=>E.safeTest(c.broken.replace('___',()=>p),c.flags,t.text)===t.matches));
   requireTrue(valid.length===1&&valid[0]===c.patch,'repair');
 },
 'guess-who'(x){
   const q=QUESTIONS[x%QUESTIONS.length], c=CHARACTERS[(x>>>8)%CHARACTERS.length];
   requireTrue(matchesQuestion(c,q)===(q.value==='any'?c[q.field]!=='none':c[q.field]===q.value)&&q.field in c,'answer');
 },
 bowling(x){
   const pins=Array.from({length:10},(_,i)=>((x>>>i)%10));
   const frames=pins.map((p,i)=>({rolls:[p,(x>>>(i+3))%(10-p)]}));
   requireTrue(scoreFrames(frames).total===frames.flatMap(f=>f.rolls).reduce((a,b)=>a+b),'score');
   frames[9].rolls=[10,10,10];
   requireTrue(scoreFrames(frames).total===scoreFrames(frames.slice(0,9)).total+30,'tenth frame');
 },
 'comic-reader'(x){
   const count=x%1999+1,page=(x>>>7)%count,two=!!(x%2),p=spreadStart(page,two);
   const next=nextPage(p,count,two),prev=previousPage(p,two);
   requireTrue(p<=page&&page-p<=1&&prev>=0&&prev<=p&&next>=p&&next<count,'page range');
   if(p>0)requireTrue(nextPage(prev,count,two)===p,'spread navigation');
 },
 tv(x){
   const q=['480p','720p','1080p','2160p'][x%4];
   requireTrue(sourceResolution({filename:'video-'+x+'.'+q+'.mp4'})===q&&normalizeQuality(' '+q.toUpperCase())===q,'resolution');
 },
 dictionary(x){requireTrue(normalize('  CAFÉ-'+x)==='cafe '+x,'lookup')},
 encyclopedia(x){requireTrue(keywords('What is Planet '+x+'?').join(' ')==='planet '+x,'keywords')},
 retro(x){
   const count=x%701,rows=Array.from({length:count},(_,i)=>i),s=pageRows(rows,(x>>>12)%12-2);
   requireTrue(s.index>=0&&s.index<s.pages&&s.rows.length<=100&&(!count||s.rows[0]===100*s.index),'pagination');
 }
};
function scenario(item,x){
 const id=item.folder,other=active[x%active.length].folder;
 disk.clear();blocked=false;mode='all';playerMode='any';cat='';
 pins=[other,id];recent=cleanRecent([id,null,other,id,'../bad','absent']);
 const order=homeOrder().map(t=>t.folder);
 requireTrue(order.length===active.length&&new Set(order).size===order.length&&order[0]===other,'home order');
 const words=searchText(item.title).split(' ');
 if(!item.enabled){requireTrue(!visible(item,words)&&!order.includes(id),'disabled');return}
 requireTrue(order.includes(id)&&visible(item,words),'lookup');
 mode=item.type;cat=item.categories[x%item.categories.length]||'';playerMode=x%2?'single':'two';
 const eligible=playerMode==='single'?item.playersMin<=1&&item.playersMax>=1:Math.max(item.playersMax,item.onlinePlayersMax||0)>=2;
 requireTrue(visible(item,words)===eligible,'filter');
 blocked=x%9===0;recordRecent(id);
 requireTrue(availableRecent()[0]===id&&recent.filter(v=>v===id).length===1,'recents');
 location.pathname='/arcade/'+item.launchPath;
 requireTrue(deriveId()===id,'save path');
 location.pathname='/arcade/'+id+'/';
 requireTrue(deriveId()===id,'directory save path');
 const entry={id,title:item.title,schema:1,version:1,updatedAt:x,data:{x,turn:x%8,history:[other,'Δ']}};
 adapter={id};
 const shadow=fallbackWrite(entry);requireTrue(!!shadow===!blocked,'fallback');
 setRegistryEntry(entry);saves=readRegistry();
 requireTrue((savedItems()[0]?.folder===id)===!blocked,'saved list');
 if(!blocked){
   const copy=fallbackRead(id);
   requireTrue(compatible(copy)&&copy.data.x===x&&!compatible({...copy,id:'other'}),'save isolation');
   const later={...entry,updatedAt:x+1,data:{x:x+1}};
   const latest=fallbackWrite(later);
   setRegistryEntry(later);fallbackDelete(id,shadow);setRegistryEntry(entry);
   requireTrue(fallbackRead(id)?.data.x===x+1&&readRegistry()[id].updatedAt===x+1,'late write');
   fallbackDelete(id,latest);setRegistryEntry(null);
   requireTrue(!fallbackRead(id)&&!readRegistry()[id],'remove');
 }
 if(shared.has(id))checkpoint(id,x);
 requireTrue(shared.has(id)||cases[id],'missing coverage');
 cases[id]?.(x);
}
for(let seed=start;seed<start+n;seed++){
 for(const [index,item] of items.entries()){
   const x=(Math.imul(seed+index*9973,2654435761)>>>0)||1;
   try{scenario(item,x)}catch(e){
     if(process.env.ARCADE_DEBUG)console.error(item.folder,seed,e.message);
     const row=errors[item.folder]??={count:0,seeds:[]};row.count++;if(row.count<=4)row.seeds.push(seed);
   }
 }
}
console.log(JSON.stringify({start,n,tests,errors}));
