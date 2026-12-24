// Keep code entry independent of the local catalog. A failed lookup must
// never prevent offline games from starting.
const row = document.querySelector('#nearbyCallout');
if (row) {
  const form = document.createElement('form');
  form.id = 'enterRoom';
  form.setAttribute('aria-label','Join a room');
  form.innerHTML = `<input type="text" id="roomCode" maxlength="180" enterkeyhint="go" aria-label="Enter room code" placeholder="Enter room code" autocomplete="off" autocapitalize="characters" spellcheck="false" required>
    <button type="submit">Join</button><button type="button" id="partyHome" hidden>Group</button>
    <span id="roomNotice" role="status"></span>`;
  row.prepend(form);
  const online=document.querySelector('#onlineHome');
  function expand(open){
    if(!online)return;
    row.hidden=!open;
    online.setAttribute('aria-expanded',String(open));
  }
  if(online){
    online.hidden=false;
    expand(false);
    online.onclick=()=>{
      expand(row.hidden);
      if(!row.hidden)form.querySelector('input').focus();
    };
    form.onkeydown=event=>{
      if(event.key==='Escape'){expand(false);online.focus();}
    };
  }
  form.addEventListener('click', e => e.stopPropagation());
  const input = form.querySelector('input'), submit = form.querySelector('[type=submit]');
  const notice = form.querySelector('#roomNotice'), party = form.querySelector('#partyHome');
  party.onclick = () => window.ArcadeShell?.openParty?.();
  window.addEventListener('arcade:party', e => { party.hidden = !e.detail?.active; });
  let revision=0;
  input.oninput = () => {revision++;notice.textContent = '';};
  window.addEventListener('arcade:game-opened',()=>{revision++;notice.textContent='';expand(false);});
  function nextRound(folder){
    const item=window.ArcadeCatalogItems?.find(t=>t.folder===folder);
    const button=document.createElement('button');
    button.type='button';button.id='hostNextRound';
    button.textContent='Host next round';
    button.onclick=()=>{
      if(document.querySelector('#shellGameFrame')||!window.ArcadeShell?.openGame(folder))return;
      input.value='';
      const frame=document.querySelector('#shellGameFrame');
      frame?.addEventListener('load',()=>{
        if(frame.isConnected && frame.id==='shellGameFrame')window.ArcadeShell?.openParty?.();
      },{once:true});
    };
    notice.append(' Create a new '+(item?.title||'game')+' room and share its new code. ',button);
  }
  form.onsubmit = async e => {
    e.preventDefault();
    if (submit.disabled) return;
    let code = input.value.trim();
    const link = /^https:\/\/(?:www\.)?toshreds\.com\/arcade\/([a-z0-9]{6})\/?$/i.exec(code);
    if (link) code = link[1];
    if (!code) return;
    const request=revision;
    const stillHere=()=>revision===request&&!document.querySelector('#shellGameFrame');
    let opened;
    submit.disabled = true;
    submit.textContent = 'Joining…';
    notice.textContent = '';
    try {
      if (!document.querySelector(".app[data-initialized]")) await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error("Arcade is still starting. Tap Join again.")),12000);
        window.addEventListener("arcade:shell-ready",()=>{clearTimeout(timer);resolve()},{once:true});
      });
      const {joinByCode} = await import('./join.mjs');
      await joinByCode(code,{stillHere,onOpen:frame=>{opened=frame;}});
      input.value = '';
      input.blur();
    } catch (error) {
      // Only close the frame this form actually opened, never another game.
      if (opened && opened===document.querySelector('#shellGameFrame')) window.ArcadeShell?.goHome();
      else if(!stillHere())return;
      expand(true);
      notice.textContent = error?.message || 'Could not connect. Check your code and try again.';
      if(error?.nextRound)nextRound(error.nextRound);
    } finally {
      submit.textContent = 'Join';
      submit.disabled = false;
    }
  };
  const url = new URL(location.href);
  if (url.searchParams.has('join') && !url.searchParams.has('game')) {
    const code = url.searchParams.get('join');
    url.searchParams.delete('join');
    if (!document.querySelector('.app[data-initialized]')) await new Promise(resolve=>window.addEventListener('arcade:shell-ready',resolve,{once:true}));
    if(!document.querySelector('#shellGameFrame')&&!input.value){
      history.replaceState(history.state, '', url);
      if (/^[a-z0-9]{6}$/i.test(code)) {
        expand(true);
        input.value = code;
        const open = () => {
          if (document.hidden || document.prerendering) return;
          document.removeEventListener('visibilitychange', open);
          document.removeEventListener('prerenderingchange', open);
          if (input.value === code && !document.querySelector('#shellGameFrame')) form.requestSubmit();
        };
        document.addEventListener('visibilitychange', open);
        document.addEventListener('prerenderingchange', open);
        open();
      } else { expand(true); notice.textContent = 'Check the six characters in your room code.'; }
    }
  }
}
