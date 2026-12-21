/** Local-only display preference. Never changes a game, room or saved shot. */
export function initBattleView(resize) {
  const button = document.getElementById('landscape');
  const notice = document.getElementById('viewNotice');
  let wide = false, operation = 0, enteredFullscreen = false, active = true, timer;
  try { wide = localStorage.getItem('arcade.tanks.wide.v1') === 'true'; } catch {}
  function draw() {
    document.body.classList.toggle('tanks-wide', wide);
    button.setAttribute('aria-pressed', String(wide));
    button.title = wide ? 'Exit landscape view' : 'Landscape view and fullscreen';
    button.setAttribute('aria-label', button.title);
    button.querySelector('span').textContent = wide ? 'Exit wide' : 'Landscape';
    requestAnimationFrame(resize);
  }
  function say(text) {
    clearTimeout(timer); notice.textContent = text; notice.hidden = !text;
    if (text) timer = setTimeout(() => { notice.hidden = true; }, 6500);
  }
  function remember() { try { localStorage.setItem('arcade.tanks.wide.v1', String(wide)); } catch {} }
  function unlock() { try { screen.orientation?.unlock?.(); } catch {} }
  async function leaveFullscreen() {
    unlock();
    if (enteredFullscreen && document.fullscreenElement === document.documentElement) {
      enteredFullscreen = false;
      try { await document.exitFullscreen(); } catch {}
    }
  }
  button.addEventListener('click', async () => {
    active = true; const token = ++operation; wide = !wide; remember(); draw(); say('');
    if (!wide) { await leaveFullscreen(); return; }
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        enteredFullscreen = document.fullscreenElement === document.documentElement;
      }
    } catch {} // Embedded browsers may reject fullscreen; the layout still works.
    if (token !== operation || !wide) { if (!wide || !active) await leaveFullscreen(); return; }
    let locked = false;
    try {
      if (screen.orientation?.lock) { await screen.orientation.lock('landscape'); locked = true; }
    } catch {}
    if (token !== operation || !wide) { if (!wide || !active) await leaveFullscreen(); return; }
    if (!locked && matchMedia('(orientation: portrait)').matches) {
      say('Wide view is on. Turn your phone sideways for landscape.');
    }
    draw();
  });
  document.addEventListener('fullscreenchange', () => {
    if (enteredFullscreen && !document.fullscreenElement) {
      enteredFullscreen = false; ++operation; wide = false; unlock(); remember(); draw();
    }
  });
  function suspend() { active = false; ++operation; leaveFullscreen(); }
  window.addEventListener('arcadepause', suspend);
  window.addEventListener('arcaderesume', () => { active = true; });
  window.addEventListener('pagehide', suspend);
  document.getElementById('home').addEventListener('click', suspend);
  document.getElementById('setupHome').addEventListener('click', suspend);
  window.visualViewport?.addEventListener('resize', resize);
  draw();
}

// Keep one set of live buttons, scores and room credentials across rotation.
// The shell can add a party shortcut to .arcade-actions at any time.
export function initBattleHud(refresh) {
  const media=matchMedia('(orientation: landscape) and (max-height: 600px), (min-aspect-ratio: 37/20) and (max-height: 800px)');
  const $=id=>document.getElementById(id);
  const bar=document.querySelector('.arcade-top'), actions=bar.querySelector('.arcade-actions');
  const scores=document.querySelector('.scores'), room=$('roomBar');
  const clock=document.createElement('span');
  clock.id='battleTime';
  clock.setAttribute('aria-label','Elapsed play time on this device');
  clock.textContent='00:00';
  $('arena').append(clock);
  function arrange(){
    document.body.classList.toggle('battle-wide',media.matches);
    if(media.matches)actions.before(scores,room);
    else bar.after(room,scores);
  }
  media.addEventListener('change',()=>{arrange();refresh();});
  arrange();
  let match='',elapsed=0,previous=0;
  function updateTime(now,game,playing){
    if(!playing||!game){previous=0;return;}
    if(match!==game.seed){match=game.seed;elapsed=previous=0;}
    const lastSecond=Math.floor(elapsed/1000);
    if(previous)elapsed+=Math.min(now-previous,1000);
    previous=now;
    const seconds=Math.floor(elapsed/1000);
    if(seconds===lastSecond&&elapsed>0)return;
    const label=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
    if(clock.textContent!==label)clock.textContent=label;
  }
  return {get compact(){return media.matches;},updateTime,resetTime(){match='';}};
}
