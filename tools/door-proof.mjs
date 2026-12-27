import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const f=await startStaticFixture(),b=await chromium.launch(browserLaunchOptions);
try{
for(let i=0;i<10;i++)for(const look of ['original','yellow'])for(const motion of ['reduce','no-preference']){
 const p=await b.newPage({viewport:{width:411,height:890},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:motion});p.setDefaultTimeout(14000)
 await p.route('**/*',r=>r.request().url().startsWith(f.base+'/')?r.continue():r.abort());
 await p.addInitScript(l=>localStorage.setItem('arcade.look',l),look);await p.goto(f.base+'/');
 const card=p.locator('.card[data-arcade-folder="robot-workshop"]');await card.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await card.tap();
 await p.waitForFunction(()=>document.querySelector('#shellGameFrame')?.contentDocument?.location.pathname.includes('/robot-workshop/')&&document.querySelector('#shellGameLoading')?.hidden)
 const fr=await (await p.locator('#shellGameFrame').elementHandle()).contentFrame();
 const fold=p.locator('#nextStep button:last-child');
 if(!await p.locator('#nextStep.folded').count())await fold.tap();
 await fr.locator('#startCampaign').tap();await fr.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1800);
 const door=fr.locator('.destination'),rail=fr.locator('.rail');
 const d=await door.boundingBox(),r=await rail.boundingBox();
 assert.ok(d&&r&&d.width>10&&d.height>10);assert.equal(await door.innerText(),'▥');
 assert.equal(await rail.evaluate(e=>getComputedStyle(e).overflow),'hidden')
 const clip={x:Math.floor(d.x)-4,y:Math.floor(d.y)-8,width:Math.ceil(d.width)+8,height:Math.ceil(d.height)+16};
 const shot=()=>p.screenshot({clip,animations:'disabled'});
 const before=await shot();const normal=await shot();assert(before.equals(normal),'frame was not stable');
 await rail.evaluate(e=>e.style.overflow='visible');const visible=await shot();const v2=await shot();assert(visible.equals(v2),'unclipped frame was not stable');
 await door.evaluate(e=>e.style.visibility='hidden');const absent=await shot();
 console.log(look,motion,'box above rail',r.y-d.y,normal.equals(visible),normal.equals(absent));
 if(!normal.equals(visible)){writeFileSync('normal.png',normal);writeFileSync('visible.png',visible)}
 assert(normal.equals(visible),'opening the clip changed the rendering');assert(!normal.equals(absent),'missing door');
 await p.close();
}
}finally{await b.close();await f.close()}
