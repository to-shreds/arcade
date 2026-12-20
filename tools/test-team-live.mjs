// Exercise the release candidate against a temporary Internet room.
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'chrome'});
const pages=[];
try{
  for(const width of [1100,870]){
    const page=await browser.newPage({viewport:{width,height:720},hasTouch:true});
    pages.push(page);
    await page.goto('http://127.0.0.1:8787/balloons/index.html');
    page.setDefaultTimeout(12000);
  }
  const [host,guest]=pages;
  const code=await host.evaluate(async()=>{
    await ArcadeSharedActivity.create({username:'TeamRed'});
    return ArcadeSharedActivity.getState().room.code;
  });
  await guest.evaluate(async code=>{await ArcadeSharedActivity.join({username:'TeamBlue',code});},code);
  for(const page of pages)await page.waitForFunction(()=>ArcadeSharedActivity.getState().connected&&ArcadeSharedActivity.getState().room.members.length===2,null,{polling:100});
  await host.evaluate(()=>{
    BalloonGame.start();
    const a=BalloonGame.captureState();
    a.balloons=[.2,.5,.8].map((n,i)=>({id:120+i,x:n*a.bounds.w,y:350,r:38,vy:.001,type:'unicorn',c:'red'}));
    a.spawnRate=99999;
    BalloonGame.restoreState(a);
  });
  await guest.waitForFunction(()=>BalloonGame.captureState().balloons.some(b=>b.id===121),null,{polling:100});
  async function tap(page,i){
    const [x,y]=await page.evaluate(id=>{
      const a=BalloonGame.captureState(),b=a.balloons.find(t=>t.id===id),r=document.querySelector('#c-bal').getBoundingClientRect();
      return [r.left+b.x*r.width/a.bounds.w,r.top+b.y*r.height/a.bounds.h];
    },120+i);
    return ()=>page.touchscreen.tap(x,y);
  }
  for(const [a,b,total] of [[0,1,2],[2,2,3]]){
    const taps=await Promise.all([tap(host,a),tap(guest,b)]);
    await Promise.all(taps.map(fn=>fn()));
    for(const page of pages)await page.waitForFunction(n=>BalloonGame.captureState().cUnicorn===n,total,{polling:100});
    console.log('Both devices agree on',total,'pops');
  }
}finally{
  for(const page of pages.reverse())await page.evaluate(async()=>{if(window.ArcadeSharedActivity?.getState().active)await ArcadeSharedActivity.leave();}).catch(()=>{});
  await browser.close();
}
