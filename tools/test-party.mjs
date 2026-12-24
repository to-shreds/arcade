import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
const fixture=spawn(process.execPath,['tools/test-new-games-browser.mjs','--serve'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const {base,api}=await new Promise((resolve,reject)=>{
    fixture.stdout.on('data',data=>{const m=String(data).match(/NEW_GAMES_FIXTURE (.*)/);if(m)resolve(JSON.parse(m[1]));});
    fixture.on('exit',()=>reject(Error('Fixture stopped')));
  });
  browser=await chromium.launch(browserLaunchOptions);
  const pages=[];
  for(const viewport of [{width:390,height:844},{width:1024,height:768}]){
    const p=await browser.newPage({viewport,hasTouch:true,serviceWorkers:'block'});
    p.on('pageerror',e=>console.log('pageerror',e.message));
    p.setDefaultTimeout(6500);
    await p.addInitScript(api=>{
      const host='arcade-chess.jonathanjablon.workers.dev';
      const original=window.fetch.bind(window);
      window.fetch=(input,init)=>original(typeof input==='string'?input.replace('https://'+host,api):input,init);
      const Ws=WebSocket;
      window.WebSocket=class extends Ws {constructor(url,...rest){super(String(url).replace('wss://'+host,api.replace('http','ws')),...rest);}};
    },api);
    await p.goto(base+'/');
    await p.waitForSelector('.app[data-initialized]');
    pages.push(p);
  }
  const [host,guest]=pages;
  const launch=async folder=>{
    await host.evaluate(folder=>window.ArcadeShell.openGame(folder),folder);
    await host.waitForSelector('#partyTab');
    await host.waitForTimeout(220);
    const layout=await host.evaluate(()=>{
      const btn=document.querySelector('#partyTab'),strip=document.querySelector('#nextStep');
      return [btn.parentElement.id,strip?.lastElementChild?.id,btn.getBoundingClientRect().bottom<=document.querySelector('iframe').getBoundingClientRect().top];
    });
    console.log(folder,layout);
    assert.equal(layout[0],'nextStep');assert.equal(layout[2],true);assert.notEqual(layout[1],'partyTab');
  };
  await launch('make-10');
  await launch('balloons');
  const hostRoom=async()=>{
    await host.click('#partyTab');
    await host.fill('dialog[open] input','Red');
    await host.click('dialog[open] .partyStart');
    const code=await host.locator('.partyCode').textContent();
    await host.click('text=Show QR Code');
    await host.waitForFunction(()=>document.querySelector('.partySheet canvas')?.width===320);
    const decoded=await host.evaluate(()=>{const canvas=document.querySelector('.partySheet canvas');return jsQR(canvas.getContext('2d').getImageData(0,0,320,320).data,320,320)?.data;});
    assert.equal(decoded,'https://toshreds.com/arcade/'+code);
    await host.click('dialog[open] button:text("Close")');
    return code;
  };
  const code=await hostRoom();
  await guest.click('#onlineHome');
  await guest.fill('#roomCode',code);
  await guest.press('#roomCode','Enter');
  const active=(p,folder)=>p.waitForFunction(folder=>document.querySelector('iframe')?.contentWindow.ArcadeSharedActivity?.getState().activity===folder&&document.querySelector('iframe')?.contentWindow.ArcadeSharedActivity.getState().connected,folder);
  await active(guest,'balloons');
  await host.click('#partyTab');
  await host.waitForFunction(()=>document.querySelectorAll('.partySheet li').length===2);
  console.log('Connected',await host.locator('.partySheet li').allTextContents());
  await host.click('dialog[open] button:text("Close")');
  await launch('paint-lab');
  assert.equal(await host.locator('#partyTab').getAttribute('aria-label'),'Invite group to Paint Lab');
  await hostRoom();
  await guest.click('.partyInvite button:text("Play")');
  await active(guest,'paint-lab');
  console.log('Guest accepted second activity');
  await guest.reload();
  await active(guest,'paint-lab');
  console.log('Reload resumed seat');
  await launch('jigsaw');
  await hostRoom();
  await guest.click('.partyInvite button:text("Stay here")');
  await active(guest,'paint-lab');
  console.log('Guest stayed in prior activity');
  await guest.click('#partyTab');
  await guest.click('button:text("Leave Room")');
  await guest.waitForFunction(()=>!document.querySelector('iframe').contentWindow.ArcadeSharedActivity.getState().active);
  await guest.click('#partyTab');
  assert.equal(await guest.locator('dialog[open] .partyCode').count(),0);
  await guest.click('dialog[open] button:text("Close")');
  await guest.evaluate(()=>ArcadeShell.goHome());
  await guest.click('#partyHome');
  await guest.click('dialog[open] button:text("Leave group")');
  assert.equal(await guest.evaluate(()=>localStorage.getItem('arcade.playTogether.v1')),null);
  console.log('Left activity and cleared group');
}finally{await browser?.close();fixture.kill();}
