import {readFile,mkdir} from 'node:fs/promises';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
import assert from 'node:assert/strict';
const catalog=JSON.parse(await readFile(new URL('../catalog.json',import.meta.url)));
const out=process.env.REVIEW_DIR;
if(out)await mkdir(out,{recursive:true});
const {base,close}=await startStaticFixture(),browser=await chromium.launch(browserLaunchOptions);
const all=catalog.items.filter(x=>x.enabled&&!x.warning&&(!process.argv[2]||process.argv.slice(2).includes(x.folder))).map(x=>x.folder);
const sizes=[[390,844],[844,390],[768,1024],[1024,768]];
const failures=[];
async function capture(p,id){
 if(out)await p.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:70,timeout:20000});
}
async function check(p,folder){
 await p.evaluate(f=>window.ArcadeShell.openGame(f),folder);
 await p.waitForSelector('#shellGameFrame');
 await p.waitForFunction(()=>document.querySelector('#shellGameLoading')?.hidden!==false);
 const frame=p.frameLocator('#shellGameFrame');
 await frame.locator('body').waitFor({state:'attached'});

 await p.waitForTimeout(400);
 const note=p.locator('#nextStep span');
 const read=async()=>await note.count()?await note.innerText():'';
 if(!['tanks','sorry','adventure'].includes(folder)) await p.locator('#nextStep span').waitFor({state:'visible'});
 const menu=await read();
 let launched=false;
 const start=frame.getByRole('button',{name:/^(Start Game|Quick Play)/i}).filter({visible:true}).first();
 if(await start.count() && await start.isEnabled()) {
   await start.click();launched=true;await p.waitForTimeout(430);
 }
 const line=await read();
 if(!['tanks','sorry','adventure'].includes(folder)){
   assert.ok(line,folder+' has no next step');
   if(launched)assert.doesNotMatch(line,/tap Start Game/i,folder+' prompt did not advance');
   await p.locator('#nextStep button').first().click();
   assert.equal(await p.evaluate(()=>window.speechLog.at(-1)),await read());
 }
 const metrics=[];
 for(const [width,height] of sizes){
   await p.setViewportSize({width,height});await p.waitForTimeout(260);
   const measure=await p.evaluate(()=>{
     const frame=document.querySelector('#shellGameFrame'),d=frame.contentDocument;
     const strip=document.querySelector('#nextStep');
     return {extra:d.documentElement.scrollWidth-d.documentElement.clientWidth,overlap:strip?Math.round(strip.getBoundingClientRect().bottom-frame.getBoundingClientRect().top):0};
   });
   if(measure.extra>2||measure.overlap>1)metrics.push({width,...measure});
   if(width===390 || width===844)await capture(p,folder+width);
 }
 if(metrics.length)failures.push({folder,metrics});
 console.log(JSON.stringify({folder,launched,menu,line,metrics}));
}
try{
 const homeContext=await browser.newContext();const home=await homeContext.newPage();
 await home.addInitScript(folders=>localStorage.setItem('arcade.autosave.registry.v1',JSON.stringify(Object.fromEntries(folders.map(f=>[f,true])))),catalog.items.map(x=>x.folder));
 await home.goto(base+'/');await home.waitForSelector('.app[data-initialized] .card img');
 for(const [width,height] of [[320,568],[360,740],...sizes]){
   await home.setViewportSize({width,height});
   await home.waitForTimeout(150);
   const overlap=await home.evaluate(()=>[...document.querySelectorAll('.card')].filter(card=>{
     const boxes=[...card.children].map(el=>el.getBoundingClientRect());
     return boxes.some((a,i)=>boxes.some((b,j)=>j<i&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom));
   }).map(el=>el.dataset.arcadeFolder));
   await capture(home,'home'+width);
   if(overlap.length)failures.push({width,overlap});
 }
 // A simultaneous save or recent-game update must not swallow a tile press.
 const other=await home.context().newPage();
 await other.goto(base+'/');await other.waitForSelector('.app[data-initialized]');
 const maze=home.locator('.card[data-arcade-folder="maze"]');
 await maze.scrollIntoViewIfNeeded();
 const box=await maze.boundingBox();
 await home.evaluate(()=>window.addEventListener('storage',e=>{
   if(e.key==='arcade.recent.v1')window.receivedRecent=true;
 }));
 await home.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await home.mouse.down();
 await other.evaluate(()=>localStorage.setItem('arcade.recent.v1','["dots"]'));
 await home.waitForFunction(()=>window.receivedRecent);
 // Force a second refresh in the gap before the compatibility click.
 await home.evaluate(()=>{
   window.addEventListener('pointerup',()=>{
     const tile=document.querySelector('.card[data-arcade-folder="maze"]');
     window.dispatchEvent(new StorageEvent('storage',{key:'arcade.recent.v1'}));
     window.samePressedTile=tile.isConnected;
   },{once:true});
 });
 await home.mouse.up();
 assert.equal(await home.evaluate(()=>window.samePressedTile),true);
 await home.waitForFunction(()=>document.querySelector('#shellGameFrame')?.contentDocument?.location.pathname.includes('/maze/'));
 await other.close();
 await homeContext.close();
 await Promise.all(Array.from({length:3},async()=>{
   while(all.length){
     const folder=all.shift(),p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
     p.setDefaultTimeout(20000);
     await p.addInitScript(()=>{window.speechLog=[];window.ArcadeNative={stopSpeech(){},speak(text){window.speechLog.push(text)}};});
     await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
     p.on('pageerror',e=>failures.push({folder,error:e.message.slice(0,130)}));
     try{
       await p.goto(base+'/',{timeout:30000});await p.waitForSelector('.app[data-initialized]');
       await check(p,folder);
     }catch(e){failures.push({folder,error:e.message.slice(0,200)});}
     finally{await p.close();}
   }
 }));
}finally{await browser.close();await close();}
console.log(JSON.stringify({failures}));
if(failures.length)process.exitCode=1;
