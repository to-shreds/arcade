// Kid mode: a smaller, plain-language view of the same project format and engine.
// Nothing here changes how a saved project runs; it only decides what is offered.
import { makeObject, newProject, walk } from '../core/model.mjs';
import { button, el } from './dom.mjs';

/** Free Build in kid mode starts with something to press, something to light and somewhere to write. */
export function kidStarter(name) {
  const project = newProject(name);
  const press = makeObject('Button', 'button', 0);
  press.props.text = 'Press me';
  const light = makeObject('Light', 'light', 1);
  const display = makeObject('Display', 'text', 4);
  project.objects = [press, light, display];
  project.workflows[0].name = 'When Run is pressed';
  return project;
}

export const kidBlocks = new Set(['display','clear','set','change','if','repeat','forever','until','wait','move','position','light','color','visible','sound','speak','ask','timer']);
export const kidPopular = new Set(['display','move','light','wait','repeat','if','set','change','sound']);
export const kidTriggers = new Set(['start','button','switch','slider','touch','timer','interval','custom']);
export const kidOps = new Set(['add','sub','mul','div','random','eq','ne','gt','lt']);
export const kidObjects = ['button','light','text','number','switch','slider','timer','character'];

export const blockText = {
  display:{icon:'💬',label:'Show message',help:'Show words or a number on a display.'},
  append:{icon:'✏️',label:'Add to message',help:'Add more words to the end of a display.'},
  clear:{icon:'🧽',label:'Clear display',help:'Make a display blank.'},
  set:{icon:'📦',label:'Set variable',help:'Put a value in a variable box.'},
  change:{icon:'➕',label:'Change variable',help:'Add to a number variable, or take away from it.'},
  resetVar:{icon:'↩️',label:'Reset variable',help:'Put a variable back to its starting value.'},
  if:{icon:'❓',label:'If',help:'Do something only when something is true.'},
  repeat:{icon:'🔁',label:'Repeat',help:'Do the blocks inside a number of times.'},
  while:{icon:'🔁',label:'Repeat while',help:'Keep doing the blocks inside while something is true.'},
  until:{icon:'🔁',label:'Repeat until',help:'Keep doing the blocks inside until something is true.'},
  forever:{icon:'♾️',label:'Repeat forever',help:'Keep doing the blocks inside until you press Stop. Put a Wait inside!'},
  each:{icon:'📋',label:'For each item',help:'Do the blocks inside once for every item in a list.'},
  break:{icon:'⛔',label:'Stop the loop',help:'Jump out of the repeat this block is in.'},
  continue:{icon:'⏭️',label:'Skip to next turn',help:'Skip the rest of this turn of the repeat.'},
  wait:{icon:'⏳',label:'Wait',help:'Pause for some seconds.'},
  timer:{icon:'⏱️',label:'Start or stop timer',help:'Start, pause, stop or reset a timer.'},
  light:{icon:'💡',label:'Light on or off',help:'Turn a light on or off.'},
  color:{icon:'🎨',label:'Change color',help:'Change the color of an object.'},
  visible:{icon:'👻',label:'Show or hide',help:'Make an object appear or disappear.'},
  move:{icon:'🚀',label:'Move',help:'Move an object some squares left, right, up or down.'},
  position:{icon:'📍',label:'Go to square',help:'Jump an object to a square on the playground.'},
  size:{icon:'📏',label:'Change size',help:'Make an object bigger or smaller.'},
  rotate:{icon:'🔄',label:'Turn',help:'Turn an object to an angle.'},
  label:{icon:'🏷️',label:'Change text',help:'Change the words on a button or display.'},
  setValue:{icon:'🔢',label:'Set number',help:'Set the number on a counter, number display, slider or progress bar.'},
  setSwitch:{icon:'🎚️',label:'Flip switch',help:'Turn a switch on or off.'},
  ask:{icon:'🙋',label:'Ask a question',help:'Ask a question and save the answer in a variable.'},
  speak:{icon:'🗣️',label:'Speak',help:'Say words out loud.'},
  sound:{icon:'🔊',label:'Play sound',help:'Play a beep or a sound effect.'},
  silence:{icon:'🔇',label:'Stop sound',help:'Stop all sounds and speaking.'},
  listAdd:{icon:'📋',label:'Add to list',help:'Put an item at the end of a list.'},
  listClear:{icon:'📋',label:'Empty list',help:'Take every item out of a list.'},
  listRemove:{icon:'📋',label:'Remove from list',help:'Take out the item at a position. The first item is 1.'},
  listReplace:{icon:'📋',label:'Replace in list',help:'Swap the item at a position. The first item is 1.'},
  call:{icon:'📞',label:'Run a script',help:'Run another script, then come back here.'},
  return:{icon:'↩️',label:'Finish this script',help:'Stop this script and go back to the one that ran it.'},
  send:{icon:'📨',label:'Send message',help:'Send a message to every script that is waiting for it.'},
  enable:{icon:'🔌',label:'Turn a script on or off',help:'Choose whether a script listens for its “When”.'},
  stop:{icon:'🛑',label:'Stop',help:'Stop this script, or stop everything.'},
  restart:{icon:'🔂',label:'Start this script again',help:'Go back to the top of this script.'}
};
export const categoryText = {Output:'💬 Show',Variables:'📦 Variables',Decisions:'❓ Decide',Loops:'🔁 Repeat',Timing:'⏳ Time',Playground:'🚀 Playground',Input:'🙋 Ask',Audio:'🔊 Sound',Lists:'📋 Lists',Workflows:'📜 Scripts'};
export const triggerText = {
  start:{icon:'▶️',label:'Run is pressed'},
  button:{icon:'🔘',label:'A button is pressed'},
  switch:{icon:'🎚️',label:'A switch is flipped'},
  slider:{icon:'🎛️',label:'A slider moves'},
  touch:{icon:'👆',label:'An object is tapped'},
  timer:{icon:'⏱️',label:'A timer finishes'},
  interval:{icon:'🔁',label:'Every few seconds'},
  custom:{icon:'📨',label:'A message arrives'},
  anyButton:{icon:'🔘',label:'Any button is pressed'},
  tap:{icon:'👆',label:'The playground is tapped'},
  variable:{icon:'📦',label:'A variable changes'},
  manual:{icon:'📞',label:'Another script runs it'}
};
export const objectText = {
  button:{icon:'🔘',label:'Button'},light:{icon:'💡',label:'Light'},text:{icon:'💬',label:'Message display',short:'Message'},
  number:{icon:'🔢',label:'Number display',short:'Number'},switch:{icon:'🎚️',label:'Switch'},slider:{icon:'🎛️',label:'Slider'},
  timer:{icon:'⏱️',label:'Timer'},character:{icon:'🚀',label:'Character'},counter:{icon:'🧮',label:'Counter'},
  progress:{icon:'📶',label:'Progress bar'},shape:{icon:'🔷',label:'Shape'},image:{icon:'⭐',label:'Image'}
};

export function kidTriggerSentence(t, project) {
  const source = [...project.objects, ...project.variables].find(x => x.id === t.source)?.name || 'something';
  switch (t.type) {
    case 'start': return 'When Run is pressed';
    case 'button': return 'When ' + source + ' is pressed';
    case 'switch': return 'When ' + source + ' is flipped';
    case 'slider': return 'When ' + source + ' moves';
    case 'touch': return 'When ' + source + ' is tapped';
    case 'timer': return 'When ' + source + ' finishes';
    case 'interval': return 'Every ' + t.seconds + (t.seconds === 1 ? ' second' : ' seconds');
    case 'custom': return 'When message “' + t.name + '” arrives';
    case 'anyButton': return 'When any button is pressed';
    case 'tap': return 'When the playground is tapped';
    case 'variable': return 'When ' + source + ' changes';
    default: return 'When another script runs it';
  }
}

/** Every instruction, operator, trigger and object type a project already uses. */
export function usedFeatures(project) {
  const f = {blocks:new Set(),ops:new Set(),triggers:new Set(),objects:new Set(),specials:new Set(),lists:false};
  const expr = value => {
    if (Array.isArray(value)) { f.lists = true; return; }
    if (!value || typeof value !== 'object') return;
    if (value.op) { f.ops.add(value.op); value.args?.forEach(expr); }
    if (value.special) f.specials.add(value.special);
  };
  for (const w of project.workflows) {
    f.triggers.add(w.trigger.type);
    walk(w.blocks, b => {
      f.blocks.add(b.type);
      for (const [key, value] of Object.entries(b.args || {})) if (!(b.type === 'ask' && key === 'choices' && b.args.kind !== 'selection')) expr(value);
      for (const branch of b.elseIf || []) expr(branch.when);
    });
  }
  for (const o of project.objects) { f.objects.add(o.type); if (o.onPress && 'value' in o.onPress) expr(o.onPress.value); }
  if (project.variables.some(v => v.type === 'list')) f.lists = true;
  // A message needs both a sender and a listener; a called script needs a caller.
  if (f.triggers.has('custom')) f.blocks.add('send');
  if (f.blocks.has('send')) f.triggers.add('custom');
  if (f.triggers.has('manual')) f.blocks.add('call');
  if (f.blocks.has('call')) f.triggers.add('manual');
  return f;
}
export function mergeFeatures(...items) {
  const out = {blocks:new Set(),ops:new Set(),triggers:new Set(),objects:new Set(),specials:new Set(),lists:false,tools:new Set()};
  for (const item of items.filter(Boolean)) {
    for (const key of ['blocks','ops','triggers','objects','specials','tools']) for (const v of item[key] || []) out[key].add(v);
    out.lists ||= Boolean(item.lists);
  }
  return out;
}
/** What kid mode offers right now, or null for Grown-up tools (everything). */
export function features(api) {
  if (!api.kid) return null;
  return mergeFeatures({blocks:kidBlocks,ops:kidOps,triggers:kidTriggers,objects:kidObjects}, api.needs, usedFeatures(api.project));
}

const isNumber = v => typeof v === 'number';
const negated = v => v && typeof v === 'object' && v.op === 'sub' && v.args?.[0] === 0 ? v.args[1] : undefined;
/** Read a Move by block as a direction and a number of squares, when it is that simple. */
export function readMove(args) {
  const {x, y} = args;
  if (isNumber(x) && isNumber(y)) {
    if (x === 0 && y === 0) return {direction:'right', steps:0};
    if (y === 0) return {direction:x < 0 ? 'left' : 'right', steps:Math.abs(x)};
    if (x === 0) return {direction:y < 0 ? 'up' : 'down', steps:Math.abs(y)};
    return null;
  }
  if (x === 0 && !isNumber(y)) { const n = negated(y); return n !== undefined ? {direction:'up', steps:n} : {direction:'down', steps:y}; }
  if (y === 0 && !isNumber(x)) { const n = negated(x); return n !== undefined ? {direction:'left', steps:n} : {direction:'right', steps:x}; }
  return null;
}
export function writeMove(direction, steps) {
  const back = isNumber(steps) ? (steps === 0 ? 0 : -steps) : {op:'sub', args:[0, steps]};
  if (direction === 'left') return {x:back, y:0};
  if (direction === 'up') return {x:0, y:back};
  if (direction === 'down') return {x:0, y:steps};
  return {x:steps, y:0};
}
export const directions = [['left','⬅️','Left'],['right','➡️','Right'],['up','⬆️','Up'],['down','⬇️','Down']];

/** Turn the checker's precise test report into words for a child. */
export function friendlyCheck(result) {
  if (!result || typeof result !== 'object') return result;
  let message = String(result.message ?? '').replace(/\bafter 1 presses\b/g, 'after 1 press');
  if (result.pass) {
    const count = message.match(/All (\d+) behavior checks? passed/);
    message = count ? 'You did it! All ' + count[1] + ' tests passed.' : /^Behavior check passed/.test(message) ? 'You did it! The test passed.' : 'You did it! ' + message;
  } else {
    const parts = message.match(/^([\s\S]*?) \u2014 expected ([\s\S]*), observed ([\s\S]*?)\.?$/);
    const said = value => value === '""' ? 'empty' : value;
    if (parts) message = 'Not yet! ' + parts[1].replace(/[.:]\s*$/, '') + ': it should be ' + said(parts[2]) + ', but it was ' + said(parts[3]) + '.';
    else if (!/^(Check cancelled|The project changed|This check took too long)/.test(message)) message = 'Not yet! ' + message;
  }
  return {...result, message};
}

/** A button that runs only after it is held down, so a quick tap cannot change it. */
export function holdButton(label, ms, onDone, attrs = {}) {
  const fill = el('span', {class:'lab-hold-fill','aria-hidden':'true'});
  const control = button('', undefined, {class:'lab-hold-button', ...attrs});
  control.append(fill, el('span', {class:'lab-hold-label'}, label));
  control.style.setProperty('--hold-ms', ms + 'ms');
  let timer = null;
  const cancel = () => { clearTimeout(timer); timer = null; control.classList.remove('is-holding'); };
  const start = () => {
    if (timer) return;
    control.classList.add('is-holding');
    timer = setTimeout(() => { timer = null; control.classList.remove('is-holding'); onDone(); }, ms);
  };
  control.addEventListener('pointerdown', event => { if (event.button === 0 || event.pointerType !== 'mouse') { event.preventDefault(); start(); } });
  for (const type of ['pointerup','pointerleave','pointercancel','blur']) control.addEventListener(type, cancel);
  control.addEventListener('keydown', event => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); start(); } });
  control.addEventListener('keyup', event => { if (event.key === ' ' || event.key === 'Enter') cancel(); });
  control.addEventListener('contextmenu', event => event.preventDefault());
  return control;
}
