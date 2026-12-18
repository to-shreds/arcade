// These are isolated puzzles. The live board, move log, rack and room are never read or changed.
import {wordMarks} from './word-marks.js';
import {createGame, previewMove} from './engine.js';
import {isWord} from './dictionary.js';

const challenges = {
  five: ['Build five', 'Make a five-letter word with two tiles.'],
  double: ['Double play', 'Change one letter to make two new words.'],
  ladder: ['Word ladder', 'Change one letter at a time. Every step must be a word.'],
  twenty: ['Score 20', 'Earn 20 points in one turn.'],
  sprint: ['Ten turns', 'Score 100 points across ten quick boards.'],
  practice: ['Spelling', 'Fill in the missing letters.']
};
const patterns = {
  'Prefixes': 'UNDO UNTIE REMAKE UNPACK RETURN REPLAY REREAD REWRITE UNHAPPY PREHEAT PREVIEW MISREAD',
  'Suffixes': 'RUNNING HOPPING CLIMBED JUMPED LOOKED BAKING PLAYFUL CAREFUL HELPFUL JOYFUL SLOWLY TEACHER',
  'Vowel pairs': 'BOAT MOON LEAF SEED FRUIT TRAIN SLEEP TREAT CLOUD PAINT TOAST BEACH GREEN COACH',
  'Double letters': 'SHELL PUPPY BUTTER LITTLE RABBIT APPLE HAPPY LADDER SUMMER BALLOON SOCCER DINNER'
};
// Restrict model suggestions to familiar, on-topic entries. Ordering and selection
// can vary, but unreviewed text can never become a puzzle or a prompt.
const themes = {
  space: 'STAR MOON SUN MARS COMET SKY EARTH ORBIT PLANET ROCKET METEOR SOLAR ALIEN ROVER SPACE DUST GALAXY LIGHT LUNAR CRATER SHUTTLE ECLIPSE GRAVITY COSMIC SATURN GLOW CLOUD ASTEROID',
  dinosaurs: 'BONE CLAW EGG TAIL NEST TEETH HORN GIANT FOSSIL ROAR HERD SPIKE ROCK TRACKS SHELL SKULL PLANT JAWS BEAK SCALE STONE DIG LIZARD RAPTOR DINOSAUR EXTINCT MUSEUM HATCH',
  animals: 'CAT DOG COW FISH BEAR FROG HARE DEER BIRD ORCA GOAT PONY LAMB DUCK SEAL LION TIGER PIG HORSE ZEBRA SNAKE EAGLE WHALE SHARK PANDA KOALA SHEEP MOOSE OTTER CAMEL RABBIT MONKEY ELEPHANT',
  ocean: 'SEA RAY COD KELP SALT BLUE SURF WAVE BOAT FISH SHIP TIDE REEF CRAB SAND DEEP BEACH CORAL WHALE SHARK SHELL SQUID SEAL TUNA WATER OCEAN OTTER TURTLE ISLAND DOLPHIN OCTOPUS'
};
const rows = ['ART START','ONE STONE','ACE SPACE','AIL TRAIL','ILL SPILL','ATE SLATE','AIR CHAIR','AMP STAMP','ALL STALL','ACE TRACE','ART CHART','EAR CLEAR','EAT CHEAT','OWN CROWN'];
const fiveWords = [...rows,'CAR SCARF','EAR PEARL','RAN CRANE','ACE LACES','ART PARTY','EAR EARLY','ARM ARMOR','TEN TENSE','PIN PINCH','WIN WINDY','END ENDED'];
const columns = ['SPARK SMILE SNAIL STICK STEAM SWING SCORE SPORT SWORD', 'TRACK', 'CLASS CLASH CLICK CRUSH CHARM'].join(' ').split(' ');
const change = ['BAT BAR C','HAT HEN M','PAT PIN B','CAT CAR F','CAT CAN B','HAT HOT P','BUG BAG R','PAN PIT F','COT CAP N','RAN RAT B','TAP TIP N','HAT HAM R','RAT CAT O 1','HIT PIN A 1','POT HOT A 1','PIT PIN A 1','HAT HAM I 1','TEN PEN I 1','CAT BAT R 2','PAN FAN T 2','PEN MEN T 2','BUG BAG T 2','DOG LOG T 2'];
const ladders = ['COLD WARM','LEAD GOLD','CAT DOG','FALL BELT','LAMP LIME','BARN TORN','LOVE DIVE','FOOL GOAL','FOOT BOAT','HARD COLD','SEAT BOOT'];
const tokens = word => word.match(/QU|./g);
const pick = (items, rand) => items[Math.floor(rand() * items.length)];
function shuffle(items, rand) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}
const deck = text => text.split(' ').filter(isWord);
function usable(word) {
  return typeof word === 'string' && /^[A-Z]{3,11}$/.test(word) &&
    !/Q(?!U)/.test(word) && isWord(word) && tokens(word).length <= 10;
}

export function practiceWords(category, history = {}, suggestions = []) {
  if (Object.hasOwn(themes, category)) {
    const allowed = deck(themes[category]);
    const proposed = Array.isArray(suggestions) ? suggestions.slice(0,40).filter(w => typeof w === 'string').map(w => w.toUpperCase()) : [];
    const approved = allowed.filter(w => proposed.includes(w));
    return approved.length ? approved : allowed;
  }
  if (Object.hasOwn(patterns, category)) return deck(patterns[category]);
  if (!['learned','missed','rare'].includes(category) || !Array.isArray(history?.[category])) return [];
  const words = [];
  for (const entry of history[category].slice(0,40)) {
    if (typeof entry !== 'string' || !/^[a-z]{3,11}$/i.test(entry)) continue;
    const word = entry.toUpperCase();
    if (usable(word)) words.push(word);
    else if (category === 'missed') {
      // Only infer a correction when exactly one nearby dictionary word fits.
      const options = new Set();
      for (let i = 0; i < word.length; i++) {
        const before = word.slice(0,i), after = word.slice(i+1);
        if (i + 1 < word.length) options.add(before + word[i+1] + word[i] + after.slice(1));
        if (word[i] === word[i+1]) options.add(before + after);
      }
      const valid = [...options].filter(usable);
      if (valid.length === 1) words.push(valid[0]);
    }
  }
  return [...new Set(words)];
}

// A solution needs one move for every differing letter. Search the remaining
// orders, so an alternate legal route works and a dead end costs no turn.
const familiar = new Set('COLD CORD CARD WARD WARM WORM WORD LEAD LOAD GOAD GOLD CAT COT DOT DOG COG FALL BALL BELL BELT FELT FELL LAMP LIMP LIME BARN BORN TORN LOVE DOVE DIVE LIVE FOOL FOAL GOAL FOOT BOOT BOAT HARD SEAT BEAT'.split(' '));
export function ladderPath(word, goal) {
  if (word === goal) return [goal];
  const candidates = [];
  for (let i = 0; i < goal.length; i++) {
    if (word[i] === goal[i]) continue;
    const next = word.slice(0,i) + goal[i] + word.slice(i+1);
    if (isWord(next)) candidates.push(next);
  }
  for (const next of candidates.sort((a,b) => Number(familiar.has(b)) - Number(familiar.has(a)))) {
    const rest = ladderPath(next,goal);
    if (rest) return [word,...rest];
  }
  return null;
}
const steps = ladders.map(pair => pair.split(' ')).filter(([a,b]) => ladderPath(a,b));
const swaps = change.map(s => s.split(' ')).filter(([a,b,c,index=0]) => {
  const replace = word => word.slice(0,Number(index)) + c + word.slice(Number(index)+1);
  return a[index] === b[index] && [a,b,replace(a),replace(b)].every(isWord);
});
const sprint = ['five','double','twenty','five','double','twenty','double','five','twenty','twenty'];

export function makePuzzle(mode, {rand = Math.random, turn = 0, path, practice} = {}) {
  const game = createGame({seed:1}), rack = game.players[0].rack = [];
  const type = mode === 'sprint' ? sprint[turn] : mode;
  const cells = [], answer = [];
  const cell = (row,col,letter,playable = !letter) => {
    cells.push({row,col,playable});
    if (letter) game.board[row][col].push(letter);
  };
  const solve = (row,col,tile) => answer.push({row,col,tile});
  let prompt = challenges[type][1];
  if (type === 'five') {
    const [stem,word] = pick(fiveWords,rand).split(' ');
    const start = 2 - word.indexOf(stem);
    for (let col = 0; col < 7; col++) {
      cell(0,col,stem[col-2]);
      if (!stem[col-2] && word[col-start]) solve(0,col,word[col-start]);
    }
  } else if (type === 'double') {
    const [a,b,tile,index] = pick(swaps,rand);
    const joint = Number(index || 0);
    for (let i = 0; i < 3; i++) {
      cell(joint,i,a[i],true);
      if (i !== joint) cell(i,joint,b[i],true);
    }
    solve(joint,joint,tile);
  } else if (type === 'twenty') {
    const [stem,word] = pick(rows,rand).split(' ');
    const down = pick(columns.filter(s => s[0] === word[0]),rand);
    const vertical = rand() < .5;
    for (let i = 0; i < 5; i++) {
      cell(vertical ? i : 0,vertical ? 0 : i,stem[i-2]);
      if (i) cell(vertical ? 0 : i,vertical ? i : 0,down[i]);
    }
    solve(0,0,word[0]);
    solve(vertical ? 1 : 0,vertical ? 0 : 1,word[1]);
  } else if (type === 'ladder') {
    if (!path) {
      const [a,b] = pick(steps,rand);
      path = rand() < .5 ? [a,b] : [b,a];
    }
    const [start,goal] = path, next = ladderPath(start,goal);
    const index = [...start].findIndex((c,i) => c !== next[1][i]);
    [...start].forEach((c,i) => cell(0,i,c,true));
    solve(0,index,goal[index]);
    prompt = 'Reach ' + goal + ' in ' + (next.length - 1) + (next.length === 2 ? ' change.' : ' changes.') + ' Make a word at each step.';
  } else if (type === 'practice') {
    if (!usable(practice)) throw Error('Choose a word from the list.');
    const letters = tokens(practice);
    const gaps = shuffle(letters.map((_,i) => i),rand).slice(0,letters.length > 6 ? 3 : letters.length > 3 ? 2 : 1);
    letters.forEach((tile,i) => {
      if (gaps.includes(i)) solve(0,i,tile);
      cell(0,i,gaps.includes(i) ? '' : tile);
    });
  }
  const needed = answer.map(a => a.tile);
  if (type === 'ladder') for (const c of path[1]) if (!needed.includes(c)) needed.push(c);
  const fillers = shuffle([...'AENRSTOLIUCDBPGHMFYWK'].filter(c => !needed.includes(c)),rand);
  rack.push(...shuffle([...needed,...fillers.slice(0,6 - needed.length)],rand));
  const indices = rack.slice();
  const solution = answer.map(({row,col,tile}) => {
    const rackIndex = indices.indexOf(tile);
    indices[rackIndex] = null;
    return {row,col,rackIndex};
  });
  return {game,mode,type,solution,cells,prompt,path,practice};
}

export function evaluate(puzzle, draft) {
  const {game,mode,type,path,practice,cells} = puzzle;
  const failure = error => ({valid:false,error});
  if (!draft.every(d => cells.some(c => c.playable && c.row === d.row && c.col === d.col))) return failure('Use a highlighted square.');
  const result = previewMove(game,draft);
  if (!result.valid || mode === 'sprint') return result;
  const word = result.words[0].word;
  if (type === 'five' && (draft.length !== 2 || word.length !== 5)) return failure('Make five letters using two tiles.');
  if (type === 'double' && (draft.length !== 1 || result.words.length !== 2)) return failure('Change the letter shared by both words.');
  if (type === 'twenty' && result.score < 20) return failure('That earns ' + result.score + '. Try to score both words.');
  if (type === 'practice' && word !== practice) return failure('That word fits a different puzzle. Try another spelling.');
  if (type === 'ladder') {
    const [start,goal] = path;
    const count = (a,b) => [...a].filter((c,i) => c !== b[i]).length;
    if (draft.length !== 1 || count(word,goal) >= count(start,goal) || !ladderPath(word,goal)) return failure('That route runs out of steps. Try a different change.');
  }
  return result;
}

const element = (tag,css,text) => {
  const node = document.createElement(tag);
  node.className = css;
  if (text) node.textContent = text;
  return node;
};
const button = (label,action,css = 'arcade-btn') => {
  const b = element('button',css,label);
  b.type = 'button';
  b.onclick = action;
  return b;
};
const progressKey = 'arcade.upwords.challenges.v1';
function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
  } catch {}
  return {};
}

export function open({history = {}, onClose, themeWords, onPractice} = {}) {
  const active = document.querySelector('dialog.word-missions[open]');
  if (active) return active;
  const dialog = element('dialog','word-missions');
  dialog.setAttribute('aria-labelledby','wm-title');
  document.body.append(dialog);
  let puzzle, draft, selected, turn, total, route, finish, hint, drag, suppress, lastWord;
  const progress = readProgress(), generated = new Map();
  const groups = {learned:'Recently learned',missed:'Try again',rare:'Less familiar'};
  for (const key of Object.keys(groups)) if (!practiceWords(key,history).length) delete groups[key];
  for (const key of [...Object.keys(patterns), ...Object.keys(themes)]) groups[key] = key[0].toUpperCase() + key.slice(1);
  let category = Object.keys(groups)[0];
  const previousBoards = new Map();

  function frame(title,back) {
    const bar = element('div','wm-bar');
    const h = element('h2','',title);
    h.id = 'wm-title';
    if (back) {
      const previous = button('‹',back,'arcade-btn wm-nav');
      previous.setAttribute('aria-label','All challenges');
      bar.append(previous);
    }
    const close = button('×',() => dialog.close(),'arcade-btn wm-nav');
    close.setAttribute('aria-label','Close challenges');
    bar.append(h,close);
    dialog.replaceChildren(bar);
    dialog.scrollTop = 0;
  }
  function menu() {
    puzzle = null;
    frame('Challenges');
    const list = element('div','wm-list');
    Object.entries(challenges).forEach(([key,[name,description]],i) => {
      const count = Number(progress[key]) || 0;
      const b = button('',() => key === 'practice' ? choosePractice() : start(key),'wm-choice');
      b.append(element('span','wm-index',key === 'practice' ? 'Aa' : String(i+1)),
               element('strong','',name),element('small','',description),
               element('span','wm-count',count ? '✓ ' + count : '›'));
      list.append(b);
    });
    dialog.append(list);
    if (dialog.open) list.firstChild.focus();
  }
  function prepareTheme(key) {
    if (!themeWords || !Object.hasOwn(themes,key) || generated.has(key)) return;
    generated.set(key,[]);
    // Never hold up a round or replace the word that is already on screen.
    Promise.resolve().then(() => themeWords(key)).then(list => {
      if (Array.isArray(list)) generated.set(key,list);
    }).catch(() => {});
  }
  function choosePractice() {
    frame('Spelling',menu);
    const list = element('div','wm-groups');
    for (const [key,label] of Object.entries(groups)) {
      list.append(button(label,() => {
        category = key;
        prepareTheme(key);
        start('practice');
      }));
    }
    dialog.append(list);
    list.firstChild.focus();
  }
  function start(mode) {
    total = turn = 0;
    route = [];
    deal(mode);
  }
  function deal(mode,path) {
    let practice;
    if (mode === 'practice') {
      const words = practiceWords(category,history,generated.get(category));
      const choices = words.filter(w => w !== lastWord);
      const backup = practiceWords(category,history).filter(w => w !== lastWord);
      practice = pick(choices.length ? choices : backup.length ? backup : words,Math.random);
      lastWord = practice;
    }
    for (let i = 0; i < 6; i++) {
      puzzle = makePuzzle(mode,{turn,path,practice});
      const key = JSON.stringify(puzzle.game.board);
      if (path || previousBoards.get(puzzle.type) !== key || i === 5) {
        previousBoards.set(puzzle.type,key);
        break;
      }
    }
    if (puzzle.path) route.push(puzzle.path[0]);
    selected = null;
    finish = hint = '';
    draft = [];
    draw();
    dialog.querySelector('.wm-rack button')?.focus({preventScroll:true});
  }
  function place(row,col,index = selected) {
    if (finish) return;
    const placed = draft.find(d => d.row === row && d.col === col);
    if (index === null && !placed) {
      dialog.querySelector('.wm-note').textContent = 'Pick a letter below first.';
      return;
    }
    if (placed) draft.splice(draft.indexOf(placed),1);
    if (index !== null) {
      if (puzzle.type === 'double' || puzzle.type === 'ladder') draft = [];
      draft.push({row,col,rackIndex:index});
    }
    hint = '';
    selected = null;
    draw();
  }
  function reveal() {
    const {solution,game} = puzzle;
    // Reveal the position first. A second tap adds just one letter.
    const missing = solution.find(d => !draft.some(e => d.row === e.row && d.col === e.col &&
      game.players[0].rack[d.rackIndex] === game.players[0].rack[e.rackIndex]));
    if (!missing) return;
    const tile = game.players[0].rack[missing.rackIndex];
    const where = dialog.querySelector('[data-square="' + missing.row + '-' + missing.col + '"]');
    const again = where.classList.contains('wm-target');
    where.classList.add('wm-target');
    hint = again ? 'Try ' + tile + ' on the marked square.' : 'Try the marked square. Tap Hint again for a letter.';
    dialog.querySelector('.wm-note').textContent = hint;
  }
  function play() {
    if (finish || !puzzle || !draft.length) return;
    const result = evaluate(puzzle,draft);
    if (!result.valid) return;
    const {mode,path} = puzzle, word = result.words[0].word;
    if (mode === 'ladder' && word !== path[1]) return deal(mode,[word,path[1]]);
    total += result.score;
    turn++;
    if (mode === 'sprint' && turn < sprint.length) return deal(mode);
    const win = mode !== 'sprint' || total >= 100;
    finish = mode === 'sprint' ? (win ? 'Goal reached! ' : 'Try for 100. ') + total + ' points in 10 turns.' :
      mode === 'ladder' ? 'Solved! ' + [...route,word].join(' → ') :
      'Solved! ' + result.words.map(w => w.word).join(' + ') + ' · ' + total + ' points';
    if (win) {
      progress[mode] = (Number(progress[mode]) || 0) + 1;
      try { localStorage.setItem(progressKey,JSON.stringify(progress)); } catch {}
    }
    if (mode === 'practice' && onPractice) Promise.resolve().then(() => onPractice(word)).catch(() => {});
    draw();
    dialog.querySelector('.wm-next').focus({preventScroll:true});
  }
  function draw() {
    const {game,cells,mode,type,prompt,path,practice} = puzzle;
    const rack = game.players[0].rack;
    const long = mode === 'sprint';
    const spelling = mode === 'practice';
    const focus = dialog.contains(document.activeElement) ? document.activeElement.dataset.focus : null;
    const top = dialog.scrollTop;
    frame(spelling ? groups[category] : challenges[mode][0],spelling ? choosePractice : menu);
    if (long) dialog.append(element('div','wm-tally','Turn ' + (finish ? turn : turn+1) + ' / 10     ·     ' + total + ' / 100 points'));
    const body = element('div','wm-body');
    const panel = element('div','wm-panel');
    const goal = long ? (type === 'double' ? 'Stack one tile. A shared letter scores twice.' : 'Make a word. Try for ' + (type === 'twenty' ? '20' : '10') + ' points.') : prompt;
    panel.append(element('p','wm-goal',goal));
    if (path && !finish) panel.append(element('div','wm-route',route.join(' → ')));
    // A correctly spelled word may still fall short of a puzzle objective.
    const marks = wordMarks(draft.length ? previewMove(game,draft) : null);
    const board = element('div','wm-board');
    const width = 1 + Math.max(...cells.map(c => c.col));
    board.style.setProperty('--wm-width',width);
    if (cells.some(c => c.row > 0)) board.classList.add('wm-tall');
    for (const {row,col,playable} of cells) {
      const placed = draft.find(d => d.row === row && d.col === col);
      const tile = placed ? rack[placed.rackIndex] : game.board[row][col][0];
      const b = button(tile === 'QU' ? 'Qu' : tile,() => place(row,col),'wm-tile');
      b.style.gridArea = (row+1) + '/' + (col+1);
      b.dataset.square = b.dataset.focus = row + '-' + col;
      b.setAttribute('aria-label',(tile || 'Blank') + ', row ' + (row+1) + ', column ' + (col+1));
      b.disabled = !playable || !!finish;
      const mark = marks.get(row * 10 + col);
      if (mark) b.classList.add(mark);
      if (placed) b.classList.add('wm-placed');
      if (!tile) b.classList.add('wm-gap');
      board.append(b);
    }
    body.append(board,panel);
    dialog.append(body);
    const note = element('p','wm-note');
    note.setAttribute('role','status');
    if (finish) {
      note.textContent = finish;
      note.classList.add('wm-success');
      const actions = element('div','wm-actions');
      actions.append(button('Challenges',menu),button('Play again',() => start(mode),'arcade-btn gold wm-next'));
      panel.append(note,actions);
      return;
    }
    const tray = element('div','wm-rack');
    rack.forEach((tile,index) => {
      const b = button(tile === 'QU' ? 'Qu' : tile,() => {
        hint = '';
        selected = selected === index ? null : index;
        draw();
      },'wm-tile');
      b.dataset.rack = index;
      b.dataset.focus = 'rack' + index;
      b.disabled = draft.some(d => d.rackIndex === index);
      b.setAttribute('aria-pressed',String(selected === index));
      tray.append(b);
    });
    panel.append(tray);
    const result = draft.length && evaluate(puzzle,draft);
    const ready = result && result.valid;
    note.textContent = ready ? result.words.map(w => w.word).join(' + ') + ' · ' + result.score + ' points' :
      selected !== null ? 'Tap a square for ' + rack[selected] + '.' :
      !draft.length ? 'Drag a tile or tap a tile and a square.' :
      draft.length < puzzle.solution.length && !long ? 'Place ' + (puzzle.solution.length - draft.length) + ' more.' :
      result.error;
    if (ready) note.classList.add('wm-success');
    const actions = element('div','wm-actions');
    const undo = button('Undo',() => {draft.pop(); selected = null; draw();});
    undo.disabled = !draft.length;
    undo.dataset.focus = 'undo';
    const help = button('Hint',reveal);
    help.disabled = !!ready && (!long || result.score >= evaluate(puzzle,puzzle.solution).score);
    const submit = button('Play',play,'arcade-btn gold');
    submit.disabled = !ready;
    actions.append(undo,help,submit);
    panel.append(note,actions);
    if (spelling && window.ArcadeReference?.speak) panel.append(button('Hear word',() => {
      if (!window.ArcadeReference.speak(practice)) note.textContent = 'No voice available. Tap Hint to see a clue.';
    },'text-button'));
    if (focus) dialog.querySelector('[data-focus="' + focus + '"]')?.focus({preventScroll:true});
    dialog.scrollTop = top;
  }
  // Keep the drag ghost in the dialog top layer. No document handlers outlive the puzzle.
  function resetDrag() {
    if (!drag) return;
    drag.ghost?.remove();
    drag.target?.classList.remove('drag-over');
    if (dialog.hasPointerCapture(drag.id)) dialog.releasePointerCapture(drag.id);
    drag = null;
  }
  dialog.onpointerdown = e => {
    if (e.button || drag || !e.isPrimary || !e.target.matches('.wm-rack button:enabled')) return;
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,index:Number(e.target.dataset.rack),tile:e.target.textContent};
  };
  function dragTarget(e) {
    return document.elementFromPoint(e.clientX,e.clientY)?.closest('.wm-board button:enabled');
  }
  dialog.onpointermove = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y) < 7) return;
      dialog.setPointerCapture(drag.id);
      drag.ghost = element('span','tile-drag-ghost',drag.tile);
      dialog.append(drag.ghost);
    }
    drag.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`;
    drag.target?.classList.remove('drag-over');
    drag.target = dragTarget(e);
    drag.target?.classList.add('drag-over');
  };
  dialog.onpointerup = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const {index,ghost} = drag;
    const target = ghost && dragTarget(e);
    resetDrag();
    if (!ghost) return;
    suppress = true;
    setTimeout(() => {suppress = false;},0);
    if (target) place(...target.dataset.square.split('-').map(Number),index);
  };
  dialog.addEventListener('click',e => { if (suppress && e.detail) e.stopPropagation(); },true);
  dialog.onpointercancel = e => { if (e.pointerId === drag?.id) resetDrag(); };
  // Moving implicit touch capture from the rack button to the dialog fires a
  // bubbling lostpointercapture on that button. The dialog still owns the drag.
  dialog.onlostpointercapture = e => { if (e.target === dialog && e.pointerId === drag?.id) resetDrag(); };
  dialog.onclose = () => {resetDrag(); dialog.remove(); onClose?.();};
  menu();
  dialog.showModal();
  dialog.querySelector('.wm-choice').focus();
  return dialog;
}
if (typeof window !== 'undefined') window.WordMissions = Object.freeze({open});
