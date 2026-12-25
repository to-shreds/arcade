#!/usr/bin/env node
// Render every live profile and check the range across phone rotations.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'test-results/tanks-effects');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  while(p.startsWith('/'))p=p.slice(1);
  if(!p||p.endsWith('/'))p+='index.html';
  const file=path.resolve(root,p);
  if(!file.startsWith(root)||p.split('/').some(n=>n.startsWith('.')))throw Error('unsafe path');
  const bytes=await readFile(file);
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(bytes);
 }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port,errors=[];
let browser;
try{
 browser=await chromium.launch(browserLaunchOptions);
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'no-preference'});
 await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/tanks/range.html?challenge=1');
 await page.waitForSelector('#practiceModes button');
 await page.fill('#angle','52');
 await page.fill('#power','42');
 const viewports=[[385,833],[833,385],[568,320],[320,568],[480,320],[1536,709],[709,1536],[844,390]];
 for (const [width,height] of viewports){
   await page.setViewportSize({width,height});
   await page.waitForFunction(()=>Math.abs(field.width/field.height-field.clientWidth/field.clientHeight)<.015);
   const metrics=await page.evaluate(()=>{
     const clipped=[...document.querySelectorAll('a, button, input, select, #field')].filter(el=>{
       const b=el.getBoundingClientRect();
       return b.left<-.5||b.top<-.5||b.bottom>innerHeight+.5||b.right>innerWidth+.5||b.height<27||
         !el.contains(document.elementFromPoint(b.left+b.width*.5,b.top+b.height*.5));
     });
     return {clipped:clipped.map(e=>e.id||e.innerText),height:field.clientHeight,
       angle:document.querySelector('#angle').value,power:document.querySelector('#power').value};
   });
   assert.deepEqual(metrics.clipped,[]);
   assert.ok(metrics.height>=height*.45,JSON.stringify(metrics));
   assert.equal(metrics.angle,'52');assert.equal(metrics.power,'42');
   await page.screenshot({path:path.join(out,'range-'+width+'.png')});
 }
 await page.click('#fire');
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('complete'));
 assert.match(await page.innerText('#objective'),/1\/1 hits.*2 shots left/);
 const report=await page.evaluate(async()=>{
   const {WEAPONS}=await import('./weapons.js');
   const {drawBattle}=await import('./graphics.js');
   const {flightStyle}=await import('./spectacle.js');
   const {practiceField,firePractice}=await import('./practice.js');
   const canvas=document.createElement('canvas');
   canvas.width=800;canvas.height=448;
   const styles=new Set();let frames=0, hits=0;
   // Contact sheet for visual review of the single-shot set pieces.
   const featured=['sock-avalanche','confetti-cannon','pillow-puff','tornado-in-a-jar',
     'dragon-breath','pancake-plop','robot-finger','bubble-bath-bombs',
     'ice-cream-mountain','vacuum-trench','bowling-ball-blitz','popcorn-mines',
     'meatball-meteor','burpquake','tennis-ball-barrage','jack-in-the-box'];
   const sheet=document.createElement('canvas');sheet.width=1160;sheet.height=800;
   const sc=sheet.getContext('2d');
   for(const w of WEAPONS){
     const style=flightStyle(w.id);
     if(!style)throw Error('Missing style '+w.id);
     styles.add(style);
     const field=practiceField({target:680});
     let best;
     for(let p=25;p<=97;p++){
       const trial=firePractice(field,{angle:45,power:p,weaponId:w.id},{target:680});
       if(!best||trial.after.lastShot.scoreGain[0]>best.after.lastShot.scoreGain[0])best=trial;
     }
     const {before,after}=best, shot=after.lastShot, saved=JSON.stringify(best);
     if(shot.scoreGain[0])hits++;
     const events=shot.effects.filter(e=>!['miss','bounce','bore'].includes(e.kind));
     const a=events.find(e=>e.damageHits)||events[0]||shot.effects[0];
     const impact=a?.tick||shot.duration-24;
     const draw=t=>{
       drawBattle(canvas,after,{aims:[],animation:{before,shot,tick:t},time:1234,displayScale:.8});
       frames++;
     };
     for(const t of [0,12.5,impact*.45,impact-6,impact,impact+3.5,impact+11,impact+19,shot.duration-1])draw(Math.max(0,t));
     const i=featured.indexOf(w.id);
     if(i>=0){
       const t=impact+(w.id==='ice-cream-mountain'?19:w.id==='confetti-cannon'?10:w.id==='sock-avalanche'?2:7);
       draw(t);const image=canvas.toDataURL();
       draw(0);draw(t);
       if(canvas.toDataURL()!==image)throw Error('Non-deterministic render '+w.id);
       const x=i%4*290,y=Math.floor(i/4)*200;
       const center=['sock-avalanche','robot-finger','pillow-puff','pancake-plop'].includes(w.id)?before.tanks[1].x:a.x;
       sc.drawImage(canvas,center*.8-145,172,290,200,x,y,290,200);
       sc.fillStyle='white';sc.font='bold 14px system-ui';sc.fillText(w.name,x+8,y+19);
     }
     if(saved!==JSON.stringify(best))throw Error('Changed shot '+w.id);
   }
   return {weapons:WEAPONS.length,styles:styles.size,frames,hits,sheet:sheet.toDataURL().split(',')[1]};
 });
 const {sheet,...counts}=report;
 await writeFile(path.join(out,'impacts.png'),Buffer.from(sheet,'base64'));
 assert.equal(counts.weapons,132);
 assert.deepEqual(errors,[]);
 console.log('PASS eight Test Range sizes, mid-shot rotation, deterministic visual playback',counts);
 await page.goto(base+'/tanks/');
 await page.waitForFunction(()=>window.TanksGame && window.ArcadeSave?.getAdapter());
 // Measure actual transformed barrel strokes, not just the slider or engine angle.
 const angles=await page.evaluate(async()=>{
   const {createGame,muzzle}=await import('./engine.js'), {drawBattle}=await import('./graphics.js');
   const g=createGame({seed:4,terrainType:'hilly'}), canvas=document.createElement('canvas');
   canvas.width=1500;canvas.height=840;
   const ctx=canvas.getContext('2d'), oldMove=ctx.moveTo.bind(ctx), oldLine=ctx.lineTo.bind(ctx);
   let from,end;
   const point=(x,y)=>new DOMPoint(x,y).matrixTransform(ctx.getTransform());
   ctx.moveTo=(x,y)=>{if(Math.abs(ctx.lineWidth-3.8)<.001&&ctx.strokeStyle===g.tanks[0].color)from=point(x,y);oldMove(x,y);};
   ctx.lineTo=(x,y)=>{if(Math.abs(ctx.lineWidth-3.8)<.001&&ctx.strokeStyle===g.tanks[0].color)end=point(x,y);oldLine(x,y);};
   return [0,30,45,60,75,90,120,135,180].map(angle=>{
     const m=muzzle(g,0,angle);
     drawBattle(canvas,g,{aims:[{angle,power:55,weaponId:'stitcher'}]});
     const measured=Math.atan2(from.y-end.y,end.x-from.x)*180/Math.PI;
     return {angle,measured,error:Math.hypot(end.x/1.5-m.x,end.y/1.5-m.y)};
   });
 });
 for(const {angle,measured,error} of angles){
   assert.ok(Math.abs(measured-angle)<.001&&error<.001,JSON.stringify({angle,measured,error}));
 }
 await page.evaluate(async()=>{
   const {createGame}=await import('./engine.js');
   window.resetBattle=()=>{
     const game=createGame({seed:4,terrainType:'hilly'});
     game.tanks[0].inventory=['cannonball',...game.tanks[0].inventory.filter(id=>id!=='cannonball')].slice(0,10);
     ArcadeSave.getAdapter().restore({schema:1,mode:'hotseat',difficulty:'normal',game,
       aims:[{angle:8,power:65,weaponId:'cannonball'}]});
   };
   window.fieldBox=()=>{
     const {camera}=TanksGame.getDebug(),r=document.querySelector('#battlefield').getBoundingClientRect();
     return [r.x,r.y,r.width,r.height,camera.left,camera.top,camera.width];
   };
 });
 for(const [width,height] of [[320,568],[390,844],[833,385],[1536,709],[1280,800]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>resetBattle());
   await page.waitForTimeout(180);
   const aiming=await page.evaluate(()=>fieldBox());
   await page.click('#moveToggle');
   assert.deepEqual(await page.evaluate(()=>fieldBox()),aiming);
   assert.ok(await page.evaluate(()=>{
     const [,top,w,,,,span]=fieldBox(), {camera}=TanksGame.getDebug(),game=TanksGame.getState();
     return top+(Math.max(...game.terrain)-camera.top)*w/span+20<=document.querySelector('#controls').getBoundingClientRect().top;
   }),'Move stays clear of both tanks at '+width);
   await page.click('#moveToggle');
   await page.click('#fire');
   await page.waitForFunction(()=>TanksGame.getDebug().playbackTick>6);
   assert.deepEqual(await page.evaluate(()=>fieldBox()),aiming);
   if(width===1280){
     await page.waitForFunction(()=>TanksGame.getDebug().playbackTick>=TanksGame.getState().lastShot.duration);
     assert.ok(await page.isDisabled('#fire'));
     assert.deepEqual(await page.evaluate(()=>fieldBox()),aiming);
     await page.waitForFunction(()=>!TanksGame.getDebug().animating);
     assert.deepEqual(await page.evaluate(()=>fieldBox()),aiming);
     assert.ok(await page.isEnabled('#fire'));
   }
 }
 console.log('PASS nine measured barrel angles, level launch pivot and stationary field through Move, Fire and handoff');
 assert.deepEqual(errors,[]);
}finally{await browser?.close();server.close();}
