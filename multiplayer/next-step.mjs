// The instruction lives OUTSIDE the game viewport. No card, canvas or
// game control can end up under a floating prompt. Read public UI only.
import {brief} from './step-activities.mjs';
const words = el => el?.textContent?.trim().replace(/\s+/g,' ') || '';
const visible = el => el && el.getClientRects().length && el.checkVisibility?.({visibilityProperty:true,opacityProperty:true}) !== false;
const prompts = {
  'memory': ({see,t,q}) => {
    if(see('#turnOverlay'))return 'Pass the device to '+t('.turn-who')+'.';
    if(see('#awardsOverlay'))return 'Round over. Choose what to play next.';
    const status=t('#statusPill');
    if(/retry|disconnected|wait for/i.test(status))return status;
    if(see('#board.online-wait'))return /^Online .*turn/.test(status)?status.split('·')[1].trim()+'.':'Wait for the other player to finish.';
    const who=/^Turn: ([^·]+)/.exec(t('#statusPill'))?.[1]?.trim();
    const n=q('#board')?.querySelectorAll('.revealed:not(.matched)').length||0;
    const size=Number(q('#matchSel')?.value)||2;
    return (who?who+', ':'')+(n>=size?'Check the cards.':n===0?'Turn over a card.':n===2?'Find the third matching card.':'Choose a matching card.');
  },
  'dots':({t})=>{
    const s=t('#statusText'),name=t('#turnText');
    if(/waiting|thinking|cpu|sending|restoring|reconnect/i.test(s))return s;
    if(/tap a dot next/i.test(s))return 'Tap a dot directly above, below or beside it.';
    if(/already drawn/i.test(s))return 'That line is taken. Pick two different dots.';
    return (name?name+(/scored/i.test(s)?', go again! ':': '):'')+'Tap a dot, then one beside it to draw a line.';
  },
  'checkers':({t,enabled,see})=>{
    const sub=t('#ck-sub');
    if(/waiting for|thinking|won|wins|draw!|reconnecting/i.test(sub))return sub;
    if(see('#ck-canvas[data-step=computer]'))return 'Wait for the computer to move.';
    if(enabled('#ck-endturn'))return ['Jump again with this piece or tap End Turn.','#ck-endturn'];
    if(see('#ck-canvas[data-step=destination]'))return 'Tap a glowing square to move the selected piece.';
    return t('#ck-turn')+': tap one of your pieces.';
  },
  'chess':({see,t})=>{
    const s=t('#statePill');
    if(/thinking|mate|waiting|draw|history|finished/i.test(s))return s;
    return t('#turnText')+': '+(see('#board .selected')?'Tap a legal destination to move.':/check/i.test(s)?'Your king is in check. Choose a move that protects it.':'Choose your piece, then its destination.');
  },
  'guess-who':({see,t,enabled})=>{
    if(see('#setup'))return 'Create a room or enter a friend’s code to join.';
    if(see('#modal[open]'))return t('#modalTitle')+' Choose an option below.';
    const h=t('#headline');
    if(/locked in|waiting|answer/i.test(h)&&!enabled('#question'))return h+'. '+t('#subline');
    if(/secret face/i.test(t('#remaining')))return 'Tap a face to choose your secret character.';
    if(see('[data-mode="guess"].selected'))return 'Tap the face you want to guess. A miss passes the turn.';
    if(see('[data-mode="inspect"].selected'))return 'Tap a face to see its features.';
    if(/turn$/.test(h)&&!enabled('#question'))return h+'. Tap a face to flip it down or back up.';
    if(enabled('#ask'))return ['Tap Ask to send your question.','#ask'];
    return enabled('#customText')?['Type a question, pick one, or guess a face.','#customText']:'Tap a face to flip it while you wait.';
  },
  'make-10':({t,enabled})=>{
    const name=t('#turnPanelName'),prefix=name?name+', ':'';
    if(/no scoring/i.test(t('#message')))return ['No combinations left. New Row costs one point.','#newRowBtn'];
    if(enabled('#collectBtn'))return [prefix+'tap Collect to take these cards.','#collectBtn'];
    return prefix+(+t('#currentTotal')?'choose another card or tap a selected card to remove it.':'choose cards that add up to a multiple of 10.');
  },
  'codebreaking':({q,enabled})=>{
    if(enabled('#unlock'))return ['Tap Try Code to check your guess.','#unlock'];
    const slot=q('#current .slot.active')?.dataset.slot;
    return (q('#guesses')?.childElementCount?'Use the last clues. ':'')+'Tap a symbol for '+(slot!=null?'spot '+(+slot+1):'each spot')+'.';
  },
  'monopoly':({t,enabled,see})=>{
    if(see('#handoff'))return 'Pass the device to the next player.';
    if(see('#dynamicPanel'))return 'Choose an option in the open window.';
    if(enabled('[data-act="auction"]'))return enabled('[data-act="buy"]')?'Buy this property or send it to auction.':['Tap Auction It. You cannot afford this property.','[data-act="auction"]'];
    if(enabled('[data-act="payJail"]'))return 'Roll for doubles, pay to leave or use a card if available.';
    if(enabled('[data-act="roll"]'))return [t('#phaseTitle')+'.','[data-act="roll"]'];
    if(enabled('[data-act="end"]'))return ['Manage property or trade, then tap End Turn.','[data-act="end"]'];
    if(enabled('[data-act="showCard"]'))return ['Tap Show Card, then follow the card.','[data-act="showCard"]'];
    if(enabled('[data-act="rollAgain"]'))return ['Doubles! Roll again.','[data-act="rollAgain"]'];
    return t('#phaseDetail')||t('#phaseTitle');
  },
  'upwords':({see,t,enabled})=>{
    if(see('#handoff'))return t('#handoffTitle');
    const turn=t('#turnText');
    if(/thinking|saving|’s turn|'s turn|wins!|tie!/i.test(turn))return turn;
    if(see('#confirmExchange'))return enabled('#confirmExchange')?['Tap Swap to exchange the selected tiles and end your turn.','#confirmExchange']:'Choose the tile to swap.';
    const s=t('#comment');
    if(/waiting|thinking|turn to|pass the|connect|cannot|invalid|must|wrong|not a word/i.test(s))return s;
    if(see('#rack .selected'))return 'Tap a board square to place your selected tile.';
    if(enabled('#play'))return ['Add more letters or tap Play to submit your word.','#play'];
    return /center star/i.test(s)?'Place at least two tiles across a center star.':'Tap a tile, then a square. Connect to a word on the board.';
  },
  'blackjack':({enabled,t})=>{
    if(enabled('#btn-deal'))return ['Tap Deal to start with this bet.','#btn-deal'];
    if(enabled('#btn-hit'))return 'Hit takes another card. Stand keeps your hand.';
    return /place bet/i.test(t('#game-msg'))?'Tap a chip to bet, then tap Deal.':t('#game-msg');
  },
  'tic-tac-toe':({t,see})=>{
    const sub=t('#ttt-sub');
    if(/wait for|waiting|thinking|wins|tie!|disconnect|synchroniz|reconnect/i.test(sub))return sub;
    if(see('#ttt-turn[data-step=computer]'))return 'Wait for the computer to play.';
    if(see('#ttt-piece-picker'))return 'Choose your symbol.';
    if(see('#ttt-online-pill'))return 'Your turn. Tap an empty square.';
    return t('#ttt-turn')+' goes next. Tap an empty square.';
  },
  'train-trouble':({see,enabled,t})=>{
    if(see('#jobsPanel'))return 'Choose a job to play.';
    if(see('#trolleyScreen'))return 'Read the situation, then choose a track.';
    if(!see('#playScreen'))return 'Start the next job or pick one from the list.';
    if(see('#crashOverlay'))return [t('#crashCaption')+' Tap '+t('#skipCrashBtn')+'.','#skipCrashBtn'];
    if(see('#resultOverlay'))return 'Job complete. Choose the next job or play again.';
    if(see('#helpOverlay'))return 'Choose an engine, set the junctions, then tap Send.';
    const status=t('.train-card.selected .train-status');
    if(/moving|braking/i.test(status))return 'Watch the route. Tap Brake to stop at the next junction.';
    if(/repair/i.test(status))return 'Wait for repairs or choose another engine.';
    if(/home/i.test(status))return 'Choose another engine to send.';
    if(enabled('.train-card.selected [data-send]'))return ['Tap a numbered junction, choose a track, then tap Send.','.train-card.selected [data-send]'];
    return t('#jobTip')||'Tap a junction to change its route.';
  },
  'shuffleboard':({t})=>t('#turnBig')+'. Pull the puck back, then release it to shoot.',
  'minesweeper':({see})=>see('#flagMode[aria-pressed=true]')?'Tap a square to flag it. Tap Reveal to start uncovering.':'Tap a covered square. Choose Flag to mark a mine.',
  'time':({see})=>see('#clock-ui-set')?'Change the hands to match the time shown.':see('#clock-ui-hard')?'Choose the time shown on the clock.':'Enter the time shown, then tap Check.',
  'math':({see})=>see('#levels')?'Choose a level.':see('#choices button')?'Tap your answer.':'Enter your answer, then tap Check.',
  'simon':({t})=>/your turn/i.test(t('#si-hint'))?'Your turn. Tap the colors in the same order.':t('#si-hint')||'Watch the colors, then repeat them.',
  'balloons':({t})=>t('#b-goal-text')||'Tap a balloon to pop it.',
  'monster-dentist':({t})=>/scrub/i.test(t('#countPill'))?'Hold and drag the brush over the spots.':t('#countPill'),
  'baseball':({t})=>/swing|pitch/i.test(t('#message'))?t('#message'):'Aim, then tap Swing when the ball reaches the plate.',
  'bowling':({t,enabled})=>enabled('#roll')?[t('#playerName')+', aim at the pins, then tap Roll.','#roll']:'Watch the pins, then wait for the next ball.',
  'contraption-maker':({t})=>t('#status')||'Add a piece or load a starter, then press Play.',
  'solitaire':({t})=>/select|tap|empty|move to/i.test(t('#message'))?t('#message'):t('#variantName')==='Klondike'?'Tap the deck to draw or move a card onto the opposite color one rank higher.':'Tap a card, then choose where to play it.',
  'automation-lab':({see,t})=>see('.studio-intro')?(t('.studio-kid-goal')||'Tap Add block to give the button an action. Then tap Run.'):'Try the next challenge or choose Free Build.',
  'robot-workshop':({t})=>t('#missionStatus')||t('#brief'),
  'monster-forge':({t})=>t('#modeHint'),
  'mouse-lab':({t})=>t('#instructions'),
  'regex-lab':({t})=>t('.instruction'),
  'patterns':({t})=>t('#prompt'),
  'mad-libs':({see})=>see('#resultScreen')?'Tap the speaker to hear your story.':see('#wordsScreen')?'Fill in the missing words, then make your story.':'Choose a story or tap Pick One for Me.',
  'chat-room':({see})=>see('#joinOverlay')?'Enter your name and the six-character room code.':see('#roomView')?'Write a message, then tap Send.':'Choose a name. Create or join a room.',
  'comic-reader':({see})=>see('#shelf')?'Choose files or Drive, or open a book from your shelf.':'',
  'retro':({see})=>see('#loadLocal')?'Choose a game from your library or open a game file.':'',
  'retro-vault':({see})=>see('h1')?'Pick a cabinet to start playing.':'',
  'tv':({t})=>/online Arcade/.test(t('#connection-note'))?'Open TV in the online Arcade.':'Choose a title to watch.'
};

export function stepFor(doc,folder) {
  const q=s=>doc.querySelector(s), see=s=>visible(q(s)), t=s=>see(s)?words(q(s)):'';
  const enabled=s=>see(s)&& !q(s).disabled;
  if (see('#shared-panel:not([hidden])') && see('#shared-join'))return ['Choose Create or enter a room code and tap Join.'];
  const shared=words(q('#shared-notice'));
  if(/has controls\.$|paused while reconnecting\.$/i.test(shared))return [shared];
  if(see('#global-settings-modal'))return ['Choose your settings, then close this menu.'];
  if(folder==='chat-room')return [prompts[folder]({see})];
  if(see('#awardsOverlay')||see('#winOverlay')||see('#endOverlay')||see('#result:not([hidden]) h2'))return ['Round over. Choose what to play next.'];
  const online=doc.querySelector('[data-online-toggle][aria-expanded=true]');
  if (visible(online))return ['Create a room or type a friend’s code and tap Join.'];
  if (see('#lobby')||see('#onlineLobby')){
    const button=doc.querySelector('#lobbyStart,#startOnlineBtn,#start');
    return [visible(button)&&!button.disabled?'Tap Start Game when everyone is here.':'Wait for the other players to join or the host to start.'];
  }
  const start=[...doc.querySelectorAll('button.arcade-primary-action,#startBtn,#play,#startGame,#startCampaign,#localStart,#modeCpu,#btnApply,#startJobBtn,#start,.ck-play-main,.hm-play-main')].find(el=>visible(el)&&/^start game/i.test(words(el)));
  if (start && !see('#custom-overlay') && !see('#global-settings-modal')) {
    const option={dots:'board size',time:'clock activity',maze:'maze size',math:'level',blackjack:'player count',minesweeper:'difficulty',trivia:'category'}[folder];
    return [option?'Tap Start Game or choose another '+option+'.':'Choose how to play, then tap Start Game.'];
  }
  if(see('#menuOverlay')||see('#pauseMenu')||see('#pauseOverlay'))return ['Choose a menu option or return to the game.'];
  const reply=prompts[folder]?.({q,see,t,enabled}) || brief[folder]?.({q,see,t,enabled});
  return Array.isArray(reply)?reply:[reply||''];
}

let dispose=()=>{};
function install(frame,folder) {
  dispose();
  if (!brief[folder]&&!prompts[folder])return; // Tanks and Sorry manage their own live instructions.
  const doc=frame.contentDocument;
  if(!doc?.body)return;
  const strip=document.createElement('aside');
  strip.id='nextStep';
  strip.setAttribute('aria-label','Next step');
  strip.innerHTML='<button type="button" aria-label="Read this instruction aloud" title="Read aloud">🔊</button><span></span><button type="button" aria-label="Hide instructions" title="Hide instructions">⌃</button>';
  const [speaker,label,toggle]=strip.children;
  const style=doc.createElement('style');
  style.textContent='[data-next-control]{outline:3px solid #ffda46!important;outline-offset:-3px!important}';
  doc.head.append(style);
  frame.parentElement.append(strip);
  let last='',cue=null,reading=false,warning=0,collapsed=false,dead=false;
  const silent=()=>{reading=false;};
  const cancel=()=>{if(reading)window.ArcadeSpeech?.cancel();silent();};
  function update(){
    if(dead||!frame.isConnected||document.hidden)return;
    const [raw,selector]=stepFor(doc,folder);
    const text=raw.replace(/\s+/g,' ').trim();
    if(last!==text){
      cancel(); clearTimeout(warning);label.textContent=last=text;
      strip.hidden=!text;
    }
    const target=selector&&doc.querySelector(selector);
    if(cue!==target){cue?.removeAttribute('data-next-control');cue=target;if(cue)cue.setAttribute('data-next-control','');}
  }
  speaker.onclick=()=>{
    update();if(!last)return;
    clearTimeout(warning);label.textContent=last;
    function failed(){
      silent();label.textContent='No voice available. Check the device speech settings.';
      warning=setTimeout(()=>{label.textContent=last;},3200);
    }
    cancel();reading=true;
    if(!window.ArcadeSpeech)failed();
    else window.ArcadeSpeech.speak(last,{onend:silent,oncancel:silent,onerror:failed});
  };
  toggle.onclick=()=>{
    collapsed=!collapsed;
    strip.classList.toggle('folded',collapsed);
    toggle.title=collapsed?'Show instructions':'Hide instructions';
    toggle.setAttribute('aria-label',toggle.title);toggle.textContent=collapsed?'⌄':'⌃';
  };
  let scheduled=0;
  const queue=()=>{if(document.hidden)cancel();if(!scheduled)scheduled=setTimeout(()=>{scheduled=0;update();},85);};
  const observer=new MutationObserver(queue);
  observer.observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden','aria-pressed','class','aria-hidden','open','data-step']});
  doc.addEventListener('click',queue,true);doc.addEventListener('change',queue,true);document.addEventListener('visibilitychange',queue);
  dispose=()=>{
    dead=true;observer.disconnect();clearTimeout(warning);clearTimeout(scheduled);
    doc.removeEventListener('click',queue,true);doc.removeEventListener('change',queue,true);document.removeEventListener('visibilitychange',queue);
    cue?.removeAttribute('data-next-control');strip.remove();style.remove();cancel();
  };
  strip.hidden=true;update();
}
document.addEventListener('load',event=>{
  const frame=event.target;
  if(frame.id!=='shellGameFrame'||!frame.contentDocument)return;
  const folder=new URL(frame.contentWindow.location.href).pathname.split('/').filter(Boolean);
  install(frame,folder.at(-1)?.includes('.')?folder.at(-2):folder.at(-1));
},true);
window.addEventListener('arcade:game-closed',()=>dispose());
