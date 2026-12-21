import { WEAPONS, weaponById } from './weapons.js';
import { previewFlight } from './engine.js';
import { drawBattle, weaponSvg, terrainSummary } from './graphics.js';
import { CHALLENGES, practiceField, firePractice, challengeHit } from './practice.js';
import { groundFrame, flightTrack, playbackFrame } from './camera.js';

const $ = id => document.getElementById(id);
const canvas = $('field');
const weaponSelect = $('weapon');
const fireButton = $('fire');
const params = new URLSearchParams(location.search);
const from = params.get('from');
if (from === 'local') $('backToBattle').href = 'index.html?resume=1';
if (from === 'room') $('backToBattle').href = 'index.html?online=1&resumeRoom=1';

let challenge = null, field, animation = null, frame = 0;
let attempts = 0, hits = 0, guideOn = false;
let freeWeapon = 'meatball-meteor';

const selected = () => weaponById(weaponSelect.value);
const aim = () => ({ angle:Number($('angle').value), power:Number($('power').value), weaponId:weaponSelect.value });
const completed = () => !!challenge && hits >= challenge.hits;
const finished = () => completed() || (!!challenge && attempts >= challenge.shots);

function info() {
  const w = selected();
  $('weaponInfo').innerHTML = weaponSvg(w);
  const summary = document.createElement('div');
  const heading = document.createElement('strong');
  const desc = document.createElement('p');
  heading.textContent = w.name;
  desc.textContent = `${w.description} ${terrainSummary(w)}`;
  weaponSelect.title = desc.textContent;
  summary.append(heading,desc);
  $('weaponInfo').append(summary);
}

function render(now = performance.now()) {
  cancelAnimationFrame(frame);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if(!width || !height) return;
  const dpr = Math.min(2,window.devicePixelRatio || 1,1920/width);
  if(canvas.width !== Math.round(width*dpr)) canvas.width = Math.round(width*dpr);
  if(canvas.height !== Math.round(height*dpr)) canvas.height = Math.round(height*dpr);
  const camera = game => groundFrame(game,width,height);
  const view = frame => ({viewportTop:frame.top,viewportLeft:frame.left,viewportWidth:frame.width,displayScale:width/frame.width});
  const aims = [aim(),{angle:135,power:55}];
  if (animation) {
    const fraction = Math.min(1,(now-animation.start)/animation.duration);
    const { before, after } = animation;
    if (fraction < 1) {
      const shot=after.lastShot, tick=fraction*shot.duration;
      const cameraFrame=playbackFrame(camera(before),camera(after),animation.track,tick,shot.duration);
      drawBattle(canvas,after,{aims,animation:{before,shot,tick},time:now,...view(cameraFrame)});
      frame = requestAnimationFrame(render);
      return;
    }
    finishShot(animation.after.lastShot);
  }
  // Both the guide and the barrel follow the practice player between shots.
  const preview = {...field, turn:0};
  const guide = guideOn ? previewFlight(preview,0,aims[0]) : null;
  drawBattle(canvas,preview,{aims,guide,time:now,...view(camera(preview))});
}

let readingGoal=false;
$('readGoal').onclick=()=>{
  const onerror=()=>{ $('status').textContent='Voice unavailable'; };
  $('readGoal').textContent='🔊';
  readingGoal=window.ArcadeSpeech?.speak($('objective').textContent,{onerror})||false;
  if(!readingGoal)onerror();
};
function updateControls() {
  if(readingGoal)window.ArcadeSpeech?.cancel();
  readingGoal=false;
  $('readGoal').textContent='🔊';
  fireButton.disabled = !!animation || finished();
  weaponSelect.disabled = !!animation || !!challenge;
  $('angle').disabled = $('power').disabled = !!animation;
  $('reset').textContent = challenge ? 'Retry' : 'Reset';
  $('reset').setAttribute('aria-label',challenge ? 'Retry challenge' : 'Reset terrain');
  if (challenge) {
    const tally=document.createElement('span');
    tally.textContent=hits+'/'+challenge.hits+' hits · '+(challenge.shots-attempts)+' shots left.';
    $('objective').replaceChildren(challenge.description+' ',tally);
  } else {
    $('objective').textContent = 'Choose a weapon, set angle and power, then tap Fire. Try as many shots as you like.';
  }
}

function reset(text = '') {
  cancelAnimationFrame(frame);
  animation = null;
  attempts = hits = 0;
  field = practiceField(challenge);
  $('status').textContent = text;
  updateControls();
  render();
}

function selectChallenge(next) {
  if (!challenge && weaponSelect.value) freeWeapon = weaponSelect.value;
  challenge = next;
  const available = next ? [weaponById(next.weaponId)] : WEAPONS;
  weaponSelect.replaceChildren(...available.map(weapon=>new Option(weapon.name,weapon.id)));
  weaponSelect.value = next?.weaponId || freeWeapon;
  for (const button of $('practiceModes').children) {
    button.setAttribute('aria-pressed',String(button.dataset.mode === (next?.id || 'practice')));
  }
  info();
  reset();
}

function finishShot(shot) {
  animation = null;
  if (challenge) {
    if (challengeHit(challenge,shot)) hits++;
    $('status').textContent = completed() ? 'Challenge complete!' : finished() ? 'Out of shots. Try again.' :
      challengeHit(challenge,shot) ? 'Hit!' : shot.scoreGain[0] ? 'That hit needs a bounce to count.' : 'No points. Adjust and try again.';
  } else {
    $('status').textContent = `${weaponById(shot.weaponId).name} fired. ${shot.scoreGain[0]} practice points on the target.`;
  }
  updateControls();
}

fireButton.addEventListener('click',()=>{
  if (animation || finished()) return;
  try {
    const { before, after } = firePractice(field,aim(),challenge);
    field = after;
    attempts++;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishShot(after.lastShot);
      render();
      return;
    }
    animation = {before,after,track:flightTrack(after.lastShot),start:performance.now(),duration:Math.max(900,Math.min(4200,after.lastShot.duration*1000/30))};
    $('status').textContent = 'Shot in flight…';
    updateControls();
    frame = requestAnimationFrame(render);
  } catch(error) { $('status').textContent = error.message; }
});

for (const mode of [null,...CHALLENGES]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'arcade-btn';
  button.dataset.mode = mode?.id || 'practice';
  button.textContent = mode?.name || 'Free practice';
  button.addEventListener('click',()=>selectChallenge(mode));
  $('practiceModes').append(button);
}
$('reset').addEventListener('click',()=>reset(challenge?'Challenge reset.':'Terrain reset.'));
$('trajectoryGuide').addEventListener('click',()=>{
  guideOn = !guideOn;
  $('trajectoryGuide').setAttribute('aria-pressed',String(guideOn));
  if (!animation) render();
});
weaponSelect.addEventListener('change',()=>{ info(); if (!animation) render(); });
for (const kind of ['angle','power']) $(kind).addEventListener('input',()=>{
  $(kind+'Out').textContent = $(kind).value+(kind==='angle'?'°':'%');
  if (!animation) render();
});
new ResizeObserver(()=>{ if (!animation) render(); }).observe(canvas);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && animation) {
    cancelAnimationFrame(frame);
    finishShot(animation.after.lastShot);
  } else if (!document.hidden) render();
});
selectChallenge(params.get('challenge') === '1' ? CHALLENGES[0] : null);
