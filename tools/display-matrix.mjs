// Opens every game inside Home at several screen sizes and reports text or controls
// cut off by the top, the bottom or a clipping panel.
// Run: node tools/test-screen-edges.mjs [game,game|all] [411x890,890x411] [screenshot folder]
const [only,sz,out='test-results/screen-edges']=process.argv.slice(2);
const {chromium,browserLaunchOptions}=await import('./browser-runtime.mjs');
const {startStaticFixture}=await import('./static-fixture.mjs');
import {readFile,mkdir,writeFile} from 'node:fs/promises';
await mkdir(out,{recursive:true});
const f=await startStaticFixture();
const items=JSON.parse(await readFile(new URL('../catalog.json',import.meta.url))).items.filter(i=>i.enabled&&!i.warning&&(!only||only==='all'||only.split(',').includes(i.folder)));
const src=await readFile(new URL('./audit-browser.mjs',import.meta.url),'utf8');
const launch=new Function('return '+src.match(/const launch = (\{[\s\S]*?\n\});/)[1])();
Object.assign(launch,{trail:'#startBtn',tanks:'[data-mode="solo"], #quickPlay, #startBtn'});
const sizes=sz?sz.split(',').map(s=>s.split('x').map(Number)):[[411,890],[360,740],[890,411],[740,360],[1280,720]];
const check=()=>{
  const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!(r.width>1&&r.height>1)||s.visibility=='hidden'||s.display=='none'||(e.closest('details:not([open])')&&!e.closest('summary'))||e.closest('[hidden],[inert],[aria-hidden=true]'))return false;for(let p=e;p;p=p.parentElement)if(+getComputedStyle(p).opacity<.05)return false;return true;};
  const els=[...document.querySelectorAll('button,input,select,textarea,[role=button],a,h1,h2,h3,p,label,span,div')].filter(e=>e.matches('button,input,select,textarea,[role=button],a')||[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()));
  const res=[],flat=[];
  for(const e of els){ if(!vis(e))continue;
    let r=e.getBoundingClientRect();
    if(e.matches('.shell-sr,.sr-only,.visually-hidden')||getComputedStyle(e).clip=='rect(0px, 0px, 0px, 0px)')continue;
    let top=0,bot=innerHeight,why='screen',scroll=false;
    if(getComputedStyle(e).position!='fixed')for(let p=e.parentElement;p&&p!==document.body&&p!==document.documentElement;p=p.parentElement){const s=getComputedStyle(p),q=p.getBoundingClientRect();
      if(/auto|scroll/.test(s.overflowY)&&p.scrollHeight>p.clientHeight+1){scroll=true;break;}
      if(/hidden|clip/.test(s.overflowY)){if(q.top>top+1){top=q.top;why=p.id||p.className||p.tagName}if(q.bottom<bot-1){bot=q.bottom;why=p.id||p.className||p.tagName}}
      if(s.position=='fixed')break;}
    if(!scroll&&document.scrollingElement.scrollHeight>innerHeight+2&&['auto','scroll','visible'].includes(getComputedStyle(document.body).overflowY)&&getComputedStyle(document.documentElement).overflowY!='hidden')scroll=true;
    const d={t:(e.id?'#'+e.id+' ':'')+(e.innerText||e.getAttribute('aria-label')||e.tagName).trim().replace(/\s+/g,' ').slice(0,40)};
    if(!scroll&&(r.top<top-3||r.bottom>bot+3))res.push({...d,why:String(why).slice(0,40),top:Math.round(r.top-top),over:Math.round(r.bottom-bot)});
    const s=getComputedStyle(e);const bg=(()=>{for(let p=e;p;p=p.parentElement){const c=getComputedStyle(p);if(c.backgroundImage!='none')return null;const b=c.backgroundColor;if(!/, 0\)$|transparent/.test(b))return b}return null})();
    if(bg&&bg===s.color&&(e.innerText||'').trim())flat.push(d.t);
  }
  const c=[...document.querySelectorAll('canvas,#board')].filter(vis).filter(e=>{const r=e.getBoundingClientRect();return r.bottom>innerHeight+3||r.top<-3}).map(e=>'canvas '+e.id+' '+Math.round(e.getBoundingClientRect().bottom-innerHeight));
  return {h:innerHeight,cut:res.slice(0,8),n:res.length,flat:[...new Set(flat)].slice(0,5),c};
};
const b=await chromium.launch(browserLaunchOptions);const all=[];let errors=0;
for(const look of ['original','yellow']) for(const motion of ['reduce','no-preference']) for(const [w,h] of sizes){
  console.log(look,motion,w);
  async function fresh(){const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:w<1000,serviceWorkers:'block',reducedMotion:motion});
  await ctx.route('**/*',r=>r.request().url().startsWith(f.base)?r.continue():r.abort());
  return ctx;}let next=0;
  await Promise.all([0,1].map(async()=>{ while(next<items.length){const it=items[next++];
    const ctx=await fresh(),p=await ctx.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>{errors++;console.log('ERROR',it.folder,e.message.slice(0,120))})
    await p.addInitScript(l=>localStorage.setItem('arcade.look',l),look);
    try{ await p.goto(f.base+'/index.html');await p.waitForFunction(()=>window.ArcadeShell&&document.querySelector('.card'));
      await p.waitForTimeout(150);const tile=p.locator('.card[data-arcade-folder="'+it.folder+'"]');await tile.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await tile.tap();
      await p.waitForFunction(g=>document.querySelector('#shellGameFrame')?.contentDocument?.location.pathname.includes('/'+g+'/'),it.folder);await p.waitForFunction(()=>document.querySelector('#shellGameLoading')?.hidden);await p.waitForTimeout(900);
      const fr=p.frames().find(x=>x!==p.mainFrame()&&x.url().includes('/'+it.folder+'/'));
      for(const stage of ['menu','play']){
        if(stage=='play'){let ok=false;for(const s of [launch[it.folder],'button.arcade-primary-action','#startBtn','#startRound'].filter(Boolean)){for(const c of await fr.locator(s).all()){if(await c.isVisible()&&await c.isEnabled()){await c.click({noWaitAfter:true,timeout:3000}).catch(()=>{});ok=true;break;}}if(ok)break;}if(!ok)continue;await p.waitForTimeout(1300);}
        for(const folded of [false,true]){const fold=p.locator('#nextStep button:last-child');
        if(await fold.isVisible()&&!!await p.locator('#nextStep.folded').count()!==folded){await fold.tap();await p.waitForTimeout(550)}
        if(await fold.isVisible()&&!!await p.locator('#nextStep.folded').count()!==folded)throw Error('fold state mismatch');
        const d=await fr.evaluate(check);all.push({g:it.folder,w,stage,look,motion,folded,shown:await fold.isVisible(),...d});
        if(d.n||d.flat.length||d.c.length)await p.screenshot({path:`${out}/${look}-${motion}-${folded}-${w}-${it.folder}-${stage}.jpg`,type:'jpeg',quality:60});
        if(d.n||d.c.length||d.flat.length)console.log(w+'x'+h,it.folder,stage,'n='+d.n,JSON.stringify(d.cut.slice(0,4)),d.c.join(';'),d.flat.length?'FLAT '+JSON.stringify(d.flat):'');
      }
    }}catch(e){errors++;console.log(w,it.folder,'ERR',e.message.slice(0,790));}
    await ctx.close();}}));
  await writeFile(out+"/progress.json",JSON.stringify(all));
}
await writeFile(out+'/r.json',JSON.stringify(all));await b.close();await f.close();
// The Monopoly board is a map that pans, so its spaces are expected to run past the frame.
const bad=all.filter(r=>r.n&&r.g!=='monopoly'||r.flat.length);if(all.filter(x=>x.stage==='menu').length!==items.length*8)errors++;
console.log(all.length+' screens checked, '+bad.length+' with something cut off, '+errors+' errors');
process.exit(bad.length||errors?1:0);
