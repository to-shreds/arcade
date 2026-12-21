// Read-only battle guidance. The normal controls remain the only way to send
// an action. Demonstrations run on a separate practice field.
import { WIDTH, HEIGHT } from './engine.js';
import { drawBattle } from './graphics.js';
import { practiceField, firePractice } from './practice.js';

const el = id => document.getElementById(id);
function button(id,label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'arcade-btn compact';
  if (id) b.id = id;
  b.textContent = label;
  return b;
}

export function demonstration(weapon) {
  // Leave room for ground travel and bounces before reaching the dummy.
  const field = { target:745 };
  const power = ({bounce:29,roller:37,drill:45,tunnel:43,salvo:45,cluster:48,ballistic:45})[weapon.kind] ??
    (weapon.kind === 'beam' ? Math.max(15,Math.round((248 / Math.min(1.35,Math.sqrt(weapon.reach/650))-60)/4.4)) : 43);
  const aim = { weaponId:weapon.id, angle:40, power };
  return { ...firePractice(practiceField(field),aim,field), aim };
}

function createTheatre() {
  const dialog = document.createElement('dialog');
  dialog.id='weaponDemo';
  dialog.setAttribute('aria-labelledby','demoTitle');
  const title=document.createElement('h3'), canvas=document.createElement('canvas');
  title.id='demoTitle';
  canvas.width=WIDTH; canvas.height=HEIGHT;
  canvas.setAttribute('aria-hidden','true');
  const description=document.createElement('p');
  const back=button('demoBack','Back to weapons'), repeat=button('demoAgain','Watch again');
  back.classList.add('gold');
  const buttons=document.createElement('div');
  buttons.append(repeat,back);
  dialog.append(title,canvas,description,buttons);
  document.body.append(dialog);
  let frame=0, origin;
  const stop=()=>{ cancelAnimationFrame(frame); frame=0; };
  back.onclick=()=>dialog.close();
  dialog.onclose=()=>{ stop(); if(origin?.isConnected) origin.focus({preventScroll:true}); };
  el('modal').addEventListener('close',()=>{if(dialog.open)dialog.close();});
  function openDemo(weapon,trigger) {
    origin=trigger;
    const {before,after,aim}=demonstration(weapon), shot=after.lastShot;
    title.textContent=weapon.name;
    description.textContent=weapon.description;
    dialog.showModal();
    back.focus();
    const duration=Math.min(3400,Math.max(1600,shot.duration*22));
    const run=()=>{
      stop();
      const start=performance.now();
      const draw=now=>{
        if (!dialog.open) return;
        const ratio=Math.min(1,Math.max(0,(now-start)/duration));
        drawBattle(canvas,after,{aims:[aim],animation:ratio<1?{before,shot,tick:ratio*shot.duration}:null,
          time:now, displayScale:Math.max(.2,canvas.clientWidth/WIDTH)});
        if(ratio<1) frame=requestAnimationFrame(draw);
      };
      draw(start);
    };
    repeat.onclick=run;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      drawBattle(canvas,after,{aims:[aim],displayScale:canvas.clientWidth/WIDTH});
      repeat.textContent='Play demo';
    }else run();
  }
  return (row,weapon)=>{
    const trigger=button('', '▶ Preview');
    trigger.classList.add('demoButton');
    trigger.setAttribute('aria-label','Preview '+weapon.name);
    trigger.onclick=()=>openDemo(weapon,trigger);
    row.append(trigger);
  };
}

export function initPlayGuide({currentGame,canAct,resizeCanvas,previewMove,getCamera}) {
  const readRule=button('readRule','🔊');
  readRule.setAttribute('aria-label','Read battle rules');
  const rule=el('matchRule'),setup=el('setup');
  const row=document.createElement('div');
  row.className='ruleReadout';
  rule.before(row);
  row.append(rule,readRule);
  let readingRules=false;
  readRule.onclick=()=>{
    const onerror=()=>{ readRule.textContent='Voice unavailable'; };
    readRule.textContent='🔊';
    readingRules=window.ArcadeSpeech?.speak(rule.textContent,{onerror})||false;
    if(!readingRules)onerror();
  };
  const stopRules=new MutationObserver(()=>{
    if(readingRules)window.ArcadeSpeech?.cancel();
    readingRules=false;
    readRule.textContent='🔊';
  });
  stopRules.observe(rule,{childList:true});
  stopRules.observe(setup,{attributes:true,attributeFilter:['hidden']});
  const canvas=el('battlefield'), dock=el('controls'), status=el('statusBar');
  const moveToggle=button('moveToggle','Move');
  moveToggle.setAttribute('aria-controls','moveControl');
  moveToggle.setAttribute('aria-expanded','false');
  dock.insertBefore(moveToggle,el('moveControl'));
  el('moveControl').hidden=true;
  const instruction=document.createElement('span'), last=document.createElement('span');
  instruction.id='aimStep';
  last.id='previousShot';
  last.hidden=true;
  const speaker=button('aimRead','🔊');
  speaker.setAttribute('aria-label','Read instructions');
  const speechError=document.createElement('span');
  speechError.className='battle-note';
  speechError.hidden=true;
  el('headline').after(instruction,speaker,last,speechError);
  let speaking=false, drag=null;
  speaker.onclick=()=>{
    const onerror=()=>{
      speechError.textContent='Voice unavailable. Check device speech settings.';
      speechError.hidden=false;
    };
    speechError.hidden=true;
    const words=[el('headline').textContent,instruction.textContent].filter(Boolean).join('. ');
    speaking=window.ArcadeSpeech?.speak(words,{onerror})||false;
    if(!speaking)onerror();
  };
  const saved=new Map();
  const isMoving=()=>!el('moveControl').hidden;
  function showMovement(open){
    el('moveControl').hidden=!open;
    moveToggle.setAttribute('aria-expanded',String(open));
    moveToggle.textContent=open?'Done':'Move';
  }
  moveToggle.onclick=()=>{
    if(!canAct())return;
    showMovement(!isMoving());
    if(!isMoving())previewMove(0);
    update();
    resizeCanvas();
  };
  // React to wrapped labels, edge warnings and changes in team count too.
  const observer=new ResizeObserver(resizeCanvas);
  for (const node of [status,dock,document.querySelector('.scores')]) observer.observe(node);

  function record(before,after,kind){
    if (kind!=='fire'||!after.lastShot) return;
    const shot=after.lastShot, t=before.tanks[shot.actor];
    saved.set(shot.actor,{ seed:before.seed, wave:before.rules?.wave, shots:t.shots+1,
      x:t.x, y:t.y, moves:t.movesLeft, angle:shot.angle, power:shot.power, paths:shot.paths });
  }
  function previous(g) {
    const a=saved.get(g.turn), t=g.tanks[g.turn];
    return a&&a.seed===g.seed&&a.wave===g.rules?.wave&&a.shots===t.shots&&
      a.x===t.x&&a.y===t.y&&a.moves===t.movesLeft?a:null;
  }
  function update() {
    const game=currentGame(), active=canAct();
    const covered=!el('setup').hidden||!el('lobby').hidden||!el('result').hidden;
    const tank=game?.tanks[game.turn];
    if(!active)drag=null;
    if(!game?.shotsTotal)saved.clear();
    moveToggle.disabled=!active||!tank?.movesLeft;
    if(moveToggle.disabled&&isMoving())showMovement(false);
    moveToggle.title=tank?.movesLeft ? tank.movesLeft+' moves left' : 'No moves left';
    const prior=active?previous(game):null;
    last.hidden=!prior;
    if(prior)last.textContent='Your last shot · '+prior.angle+'° / '+prior.power+'%';
    const prompt=!active?'':isMoving()?'Set distance. Tap left or right.':'Drag from your tank to aim. Tap Fire.';
    const text=el('headline').textContent+' '+prompt;
    if(speaker.dataset.prompt!==text||covered){
      if(speaking)window.ArcadeSpeech?.cancel();
      speaking=false;
      speechError.hidden=true;
      speaker.dataset.prompt=text;
    }
    if(instruction.textContent!==prompt)instruction.textContent=prompt;
    instruction.hidden=!prompt;
    speaker.hidden=covered;
  }

  // Use the same range-input events as the precise steppers. A tap or lift
  // never fires the selected weapon. Ignore additional fingers and stale turns.
  canvas.addEventListener('pointerdown',event=>{
    if(!canAct()||!event.isPrimary||event.button!==0||drag||isMoving())return;
    const g=currentGame(), t=g.tanks[g.turn], rect=canvas.getBoundingClientRect();
    const scale=rect.width/getCamera().width;
    const x=rect.left+(t.x-getCamera().left)*scale, y=rect.top+(t.y-15-getCamera().top)*scale;
    if(Math.hypot(event.clientX-x,event.clientY-y)>Math.max(30,35*scale))return;
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x,y,startX:event.clientX,startY:event.clientY,game:g,reach:Math.max(75,Math.min(210,rect.width*.34,rect.height*.55))};
  });
  canvas.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id||!canAct()||currentGame()!==drag.game)return;
    if(Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<5)return;
    const dx=event.clientX-drag.x, dy=Math.max(0,drag.y-event.clientY);
    const angle=Math.round(Math.atan2(dy,dx)*180/Math.PI);
    const power=Math.max(1,Math.min(100,Math.round(100*Math.hypot(dx,dy)/drag.reach)));
    for (const [id,value] of [['angle',angle],['power',power]]) {
      el(id).value=String(value);
      el(id).dispatchEvent(new Event('input',{bubbles:true}));
    }
    if(!drag.moved){
      drag.moved=true;
      canvas.classList.add('tank-drag');
    }
  });
  const endDrag=event=>{
    if(drag&&event.pointerId!==drag.id)return;
    canvas.classList.remove('tank-drag');
    drag=null;
    resizeCanvas();
  };
  for(const type of ['lostpointercapture','pointerup','pointercancel']) canvas.addEventListener(type,endDrag);
  function paint(g) {
    if(!canAct()||isMoving())return;
    const ctx=canvas.getContext('2d'), s=getCamera().width/Math.max(1,canvas.clientWidth), prior=previous(g);
    if(!prior&&!drag?.moved)return;
    ctx.save();
    const view=getCamera(), scale=canvas.width/view.width;
    ctx.setTransform(scale,0,0,scale,-view.left*scale,-view.top*scale);
    if(prior) {
      ctx.lineWidth=1.5*s;
      ctx.lineCap='round';
      ctx.strokeStyle='#f6f4c28c';
      ctx.setLineDash([1*s,6*s]);
      ctx.beginPath();
      for(const {points} of prior.paths) {
        if(!points.length)continue;
        ctx.moveTo(points[0][0],points[0][1]);
        for(const [x,y] of points)ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
    if(drag?.moved){
      const t=g.tanks[g.turn], rad=Number(el('angle').value)*Math.PI/180;
      const len=drag.reach*s*Number(el('power').value)/100;
      ctx.setLineDash([]); ctx.strokeStyle='#ffe178';ctx.lineWidth=2*s;
      ctx.beginPath();ctx.moveTo(t.x,t.y-15);ctx.lineTo(t.x+len*Math.cos(rad),t.y-15-len*Math.sin(rad));ctx.stroke();
    }
    ctx.restore();
  }
  return {paint,record,update,preview:createTheatre()};
}
