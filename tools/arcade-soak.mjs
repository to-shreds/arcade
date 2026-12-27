import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
import {readFileSync,appendFileSync} from 'node:fs';
const f=await startStaticFixture(),b=await chromium.launch(browserLaunchOptions);
const catalog=JSON.parse(readFileSync('catalog.json')).items.filter(x=>x.enabled&&!x.warning);
const launch=new Function('return '+readFileSync('tools/audit-browser.mjs','utf8').match(/const launch = (\{[\s\S]*?\n\});/)[1])();
Object.assign(launch,{trail:'#startBtn',tanks:'#quickPlay'});
const sizes=[[411,890],[360,740],[890,411],[740,360],[1280,720]],start=Date.now();
const smoke=process.argv[2]==='smoke',shard=Number(process.env.SHARD||0),stride=Number(process.env.STRIDE||1);
let failures=0,seed=27831000+shard;
const rand=n=>((seed=Math.imul(1664525,seed)+1013904223>>>0)%n);
let p,cdp;
async function setup(){
 p=await b.newPage({hasTouch:true,serviceWorkers:'block'});p.setDefaultTimeout(12000);
 await p.route('**/*',r=>r.request().url().startsWith(f.base+'/')?r.continue():r.abort());
 cdp=await p.context().newCDPSession(p);await cdp.send('Performance.enable');
 await p.goto(f.base+'/');
}
try{
await setup();
for(let round=0;round<(smoke?3:101)||(!smoke&&Date.now()-start<7200000);round++){
 const look=round%2?'original':'yellow',motion=round%4<2?'reduce':'no-preference';
 await p.emulateMedia({reducedMotion:motion});
 await p.evaluate(l=>localStorage.setItem('arcade.look',l),look);
 if(round%20===0)await p.reload();else await p.evaluate(l=>{document.documentElement.dataset.look=l;window.dispatchEvent(new StorageEvent('storage',{key:'arcade.look',newValue:l}))},look);await p.waitForSelector('.card[data-arcade-folder]');
 if(await p.locator('[data-quick-game],#quickDialog').count())throw Error('Quick Games still present');
 const rows=catalog.filter((x,i)=>i%stride===shard);
 for(const [index,{folder:g}] of rows.entries()){
 const [width,height]=sizes[(Math.floor(round/4)+index)%5],row={round,g,width,height,look,motion,hits:0,seed,errors:[]};
 const handler=e=>row.errors.push(e.message.slice(0,800));
 p.on('pageerror',handler);
 try{
 await p.setViewportSize({width,height});
 const card=p.locator('.card[data-arcade-folder="'+g+'"]');
 await card.tap();await p.waitForFunction(g=>{const d=document.querySelector('#shellGameFrame')?.contentDocument;return d?.location.pathname.includes('/'+g+'/')&&d.readyState==='complete'&&document.querySelector('#shellGameLoading')?.hidden},g);
 const fr=await (await p.locator('#shellGameFrame').elementHandle()).contentFrame();
 row.open=true;
 const btn=fr.locator(launch[g]||'#startBtn,#startRound,button.arcade-primary-action').filter({visible:true}).first();
 await p.waitForTimeout(450);
 const resume=fr.locator('.arcade-save-primary,#continueButton').filter({visible:true}).first();
 if(await resume.count()){
   await resume.tap();await resume.waitFor({state:'hidden'});row.resumed=true;
 }else if(await btn.count()&&await btn.isEnabled()){
   await btn.tap({timeout:9000});row.startTap=true
 }
 const fold=p.locator('#nextStep button:last-child');
 if(await fold.isVisible()){if(await p.locator('#nextStep.folded').count()!==Number(!!(Math.floor(round/20)%2)))await fold.tap();row.folded=!!await p.locator('#nextStep.folded').count()}
 await p.setViewportSize({width:height,height:width});await p.waitForTimeout(100);
 row.rotated=await fr.evaluate(()=>!!document.body&&innerWidth>0&&innerHeight>0);
 if(!row.rotated)throw Error('rotation');
 const r=await p.locator('#shellGameFrame').boundingBox();
 for(let k=0;k<100;k++){
 const x=r.x+rand(Math.floor(r.width)),y=r.y+rand(Math.floor(r.height));
 await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
 if(k%10===0){
 const safe=await fr.evaluate(([x,y])=>{const el=document.elementFromPoint(x,y);return !!el&&!el.closest('a,input,button,select,textarea,[role=button],[contenteditable],iframe')},[x-r.x,y-r.y]);
 if(safe){await p.mouse.click(x,y,{clickCount:k===0?2:1});row.clicks=(row.clicks||0)+1}
 }
 row.hits++;
 }
 if(g==='maze'){const fit=await fr.evaluate(()=>document.querySelector('.mz-hint').getBoundingClientRect().bottom<=innerHeight+1);if(!fit)throw Error('Maze hint clipped')}
 await p.evaluate(()=>ArcadeShell.goHome());await p.waitForSelector('#shellGameFrame',{state:'detached'});row.returned=true;
 }catch(e){handler(e);await p.goto(f.base+'/')}
 finally{p.off('pageerror',handler)}
 if(row.errors.length){failures++;if(failures<=15)console.error(JSON.stringify(row))}
 appendFileSync('soak.jsonl',JSON.stringify(row)+'\n');
 if(smoke&&index>=3)break;
 }
 await cdp.send("HeapProfiler.collectGarbage");const m=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter(x=>['Documents','Nodes','JSHeapUsedSize','JSEventListeners'].includes(x.name)).map(x=>[x.name,x.value]));
 console.log({round,minutes:(Date.now()-start)/60000,failures,...m});
 if(failures>rows.length*3)throw Error('Repeated failures, examine evidence');
}
if(failures)process.exitCode=1;
}finally{await b.close();await f.close()}
