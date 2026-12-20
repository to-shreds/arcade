// Production check using only rooms created here. Never print a code, URL, name or token.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const local = process.env.ARCADE_CHROMIUM;
const browser = await chromium.launch(local ? {
  executablePath:local, proxy:{server:process.env.HTTPS_PROXY},
  args:['--no-sandbox','--disable-dev-shm-usage']
} : {channel:'chrome'});
const base = 'https://arcade.toshreds.com/arcade/';
const steps = [];
async function device(width,height) {
  const page = await browser.newPage({
    viewport:{width,height},hasTouch:true,serviceWorkers:'block',ignoreHTTPSErrors:!!local
  });
  page.setDefaultTimeout(28000);
  page.setDefaultNavigationTimeout(50000);
  page.on('response', r=>{
    if (r.status()>=400 && r.url().includes('/api/arcade/')) console.log('Room API status',r.status());
  });
  page.on('requestfailed', r=>{
    if (r.url().includes('/api/arcade/')) console.log('Request failed',r.method(),r.failure()?.errorText.split(' ')[0]);
  });
  return page;
}
const go = async (p,url) => {
  const r = await p.goto(url,{waitUntil:'domcontentloaded'});
  assert.equal(r.status(),200);
  await p.waitForSelector('.app[data-initialized]');
};
const game = (p,folder)=>p.waitForFunction(folder=>
  document.querySelector('#shellGameFrame')?.contentWindow.location.pathname.includes('/'+folder+'/'),folder);
async function leave(p,folder){
  try {
    const inRoom=await p.evaluate(folder=>{
      const w=document.querySelector('#shellGameFrame')?.contentWindow;
      if(!w) return false;
      if(folder==='dots')return !!localStorage.getItem('arcade_dots_online_v1');
      return !!w.ArcadeSharedActivity?.getState().active;
    },folder);
    if(inRoom){
      if(!await p.locator('.partySheet[open]').count())await p.click('#partyTab',{timeout:4500});
      await p.click('.partySheet[open] button:text("Leave Room")',{timeout:5000});
      await p.waitForFunction(folder=>folder==='dots' ? !localStorage.getItem('arcade_dots_online_v1') :
        !document.querySelector('#shellGameFrame')?.contentWindow.ArcadeSharedActivity?.getState().active,folder,{timeout:6500});
    }
  }catch{ console.log('Session disconnected on close'); }
  finally {await p.close();}
}
async function check(folder,viaLink){
  const host=await device(1024,768),guest=await device(390,844);
  const step = name=>{steps.push(folder+' '+name);console.log(steps.at(-1));};
  try {
    step('load home');
    await go(host,base);
    await host.click('.card[data-arcade-folder="'+folder+'"]');
    await game(host,folder);
    step('host room');
    await host.click('#partyTab');
    await host.fill('dialog[open] input','Host');
    await host.click('dialog[open] .partyStart');
    const code=(await host.locator('dialog[open] .partyCode').innerText()).trim();
    assert.ok(/^[A-Z0-9]{6}$/.test(code));
    await host.click('dialog[open] button:text("Close")');
    if(viaLink){
      step('open '+viaLink+' on second device');
      await go(guest,viaLink+code.toLowerCase());
    }else{
      step('enter code on phone home screen');
      await go(guest,base);
      const box=await guest.locator('#roomCode').boundingBox();
      assert.ok(box&&box.y<175&&box.width>120);
      await guest.fill('#roomCode',code.toLowerCase());
      await guest.click('#enterRoom button[type=submit]');
    }
    await game(guest,folder);
    step('confirm room and player count');
    if(folder==='dots'){
      await guest.waitForFunction(code=>JSON.parse(localStorage.getItem('arcade_dots_online_v1'))?.code===code,code);
      await host.click('#partyTab');
      await host.waitForFunction(()=>document.querySelectorAll('.partySheet li').length===2);
      await host.click('dialog[open] button:text("Close")');
      const hostFrame=host.frames().find(f=>f.url().includes('/dots/'));
      await hostFrame.evaluate(()=>DotsGame.startGame(3,3));
      await Promise.all([host,guest].map(p=>p.frameLocator('#shellGameFrame').locator('#c').waitFor({state:'visible'})));
    }else{
      await Promise.all([host,guest].map(p=>p.waitForFunction(code=>{
        const s=document.querySelector('#shellGameFrame')?.contentWindow.ArcadeSharedActivity?.getState();
        return s?.connected && s.room?.code===code && s.room?.members.length===2;
      },code)));
    }
    step('two players connected');
  } finally { await leave(guest,folder); await leave(host,folder); }
}
try {
  await check('dots',false);
  await check('balloons','https://arcade.toshreds.com/');
  await check('dots','https://toshreds.com/');
  await check('balloons','https://toshreds.com/arcade/');
} catch (error) {
  console.error('Check failed at',steps.at(-1),error.name,error.stack?.match(/test-production-entry.mjs:\d+:\d+/)?.[0]);
  process.exitCode=1;
} finally {await browser.close();}
