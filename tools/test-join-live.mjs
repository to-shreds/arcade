// Cold invitations on two isolated devices, using the local Worker + Durable Objects.
// Measure room updates on the real game sockets, independent of the group socket.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
const fixture = spawn(process.execPath,['tools/test-new-games-browser.mjs','--serve'],{stdio:['ignore','pipe','inherit']});
let browser, base, api;
const errors = [];
const frame = page => page.frameLocator('#shellGameFrame');

async function device(width,height) {
  const page = await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.message));
  await page.addInitScript(api => {
    const host = 'arcade-chess.jonathanjablon.workers.dev';
    const original = window.fetch.bind(window);
    window.fetch = (input,init) => original(typeof input==='string' ? input.replace('https://'+host,api) : input,init);
    window.WebSocket = class extends WebSocket {
      constructor(url,...rest) {
        super(String(url).replace('wss://'+host,api.replace('http','ws')),...rest);
        if (String(url).includes('/api/arcade/rooms/')) this.addEventListener('message',event => {
          const {room} = JSON.parse(event.data);
          if (room) window.__room = room;
        });
      }
    };
  },api);
  return page;
}
async function create(folder) {
  const host = await device(1024,768);
  await host.goto(base+'/');
  await host.waitForSelector('.app[data-initialized]');
  await host.evaluate(folder => ArcadeShell.openGame(folder),folder);
  await host.click('#partyTab');
  await host.fill('dialog[open] input','Red');
  await host.click('dialog[open] .partyStart');
  const code = await host.locator('.partyCode').textContent();
  assert.match(code,/^[A-Z0-9]{6}$/);
  await host.click('dialog[open] button:text("Close")');
  return {host,code};
}
async function openInvite(code) {
  const page = await device(390,844);
  await page.goto(base+'/?join='+code.toLowerCase());
  return page;
}
const game = async (page,folder) => {
  await page.waitForFunction(folder => document.querySelector('#shellGameFrame')?.contentWindow.location.pathname.includes('/'+folder+'/'),folder);
  return page.frames().find(f=>f.url().includes('/'+folder+'/'));
};
async function dots() {
  const {host,code} = await create('dots');
  const guest = await openInvite(code);
  const hostFrame = await game(host,'dots');
  await game(guest,'dots');
  const both = (fn,arg) => Promise.all([host,guest].map(p=>p.waitForFunction(fn,arg)));
  const room = page => page.evaluate(()=>document.querySelector('#shellGameFrame').contentWindow.__room);
  await both(code => {
    const room = document.querySelector('#shellGameFrame').contentWindow.__room;
    return room?.ready && room.code===code;
  },code);
  await hostFrame.evaluate(()=>DotsGame.startGame(3,3));
  await both(()=>document.querySelector('#shellGameFrame').contentWindow.__room?.status==='active');
  console.log('Dots guest joined the waiting room on a cold invitation and received the start');
  for (const [page,points] of [[host,[[0,0],[0,1]]],[guest,[[1,0],[1,1]]],[host,[[0,0],[1,0]]],[guest,[[0,1],[1,1]]]]) {
    const previous = (await room(host)).version;
    const box = await frame(page).locator('#c').boundingBox(), step = box.width/3.4;
    for (const [r,c] of points) await page.mouse.click(box.x+step*(.7+c),box.y+step*(.7+r));
    await both(v => document.querySelector('#shellGameFrame').contentWindow.__room.version>v,previous);
    assert.deepEqual((await room(host)).state,(await room(guest)).state);
  }
  const {state} = await room(host);
  assert.equal(state.claimed,1);
  assert.equal(state.boxOwner[0][0],2);
  console.log('Four alternating Dots edges agreed on both devices, including guest ownership');
  const seat = () => guest.evaluate(()=>JSON.parse(localStorage.getItem('arcade_dots_online_v1')).token);
  const previousSeat = await seat();
  assert.ok(previousSeat);
  await guest.reload();
  await game(guest,'dots');
  await both(()=>document.querySelector('#shellGameFrame').contentWindow.__room?.state?.claimed===1);
  assert.equal(await seat(),previousSeat);
  assert.deepEqual((await room(guest)).state,state);
  const late = await openInvite(code);
  await late.waitForFunction(()=>document.querySelector('#roomNotice')?.textContent);
  assert.match(await late.locator('#roomNotice').innerText(),/full|started|in progress|already/i);
  assert.equal(await late.locator('#shellGameFrame').count(),0);
  assert.deepEqual((await room(host)).state,state);
  console.log('Dots guest reloaded into the same seat and a late arrival could not displace a player');
  await Promise.all([late,guest,host].map(p=>p.close()));
}
async function balloons() {
  const {host,code} = await create('balloons');
  const hostFrame = await game(host,'balloons');
  const connected = p=>p.waitForFunction(code=>{
    const w = document.querySelector('#shellGameFrame')?.contentWindow;
    return w?.__room?.code===code && w.ArcadeSharedActivity?.getState().connected;
  },code);
  await connected(host);
  await hostFrame.evaluate(()=>{
    BalloonGame.start();
    const a = BalloonGame.captureState();
    a.balloons = [.2,.5,.8].map((n,i)=>({id:120+i,x:n*a.bounds.w,y:.5*a.bounds.h,r:38,vy:.001,type:'unicorn',c:'red'}));
    a.spawnRate = 99999;
    BalloonGame.restoreState(a);
  });
  async function tap(page,id) {
    const canvas = frame(page).locator('#c-bal');
    const {x,y,width,height} = await canvas.boundingBox();
    const [u,v] = await canvas.evaluate((el,id)=>{
      const a = BalloonGame.captureState(), b = a.balloons.find(t=>t.id===id);
      return [b.x/a.bounds.w,b.y/a.bounds.h];
    },id);
    await page.touchscreen.tap(x+u*width,y+v*height);
  }
  const pops = (page,count)=>page.waitForFunction(n=>document.querySelector('#shellGameFrame').contentWindow.BalloonGame?.captureState().cUnicorn===n,count);
  await tap(host,120);
  await pops(host,1);
  const guest = await openInvite(code);
  await connected(guest);
  await pops(guest,1);
  console.log('Balloons guest joined a running activity with the first pop already scored');
  await Promise.all([tap(host,121),tap(guest,122)]);
  await Promise.all([pops(host,3),pops(guest,3)]);
  console.log('Concurrent taps on host and guest converged to three pops');
  await guest.click('#partyTab');
  await guest.click('button:text("Leave Room")');
  await guest.waitForFunction(()=>!document.querySelector('#shellGameFrame').contentWindow.ArcadeSharedActivity.getState().active);
  await connected(host);
  await pops(host,3);
  console.log('Guest left the shared activity while the host kept the score');
  await Promise.all([guest.close(),host.close()]);
}
try {
  ({base,api} = await new Promise((resolve,reject)=>{
    fixture.stdout.on('data',data=>{
      const match = String(data).match(/NEW_GAMES_FIXTURE (.*)/);
      if (match) resolve(JSON.parse(match[1]));
    });
    fixture.on('exit',()=>reject(Error('Fixture stopped')));
  }));
  browser = await chromium.launch(browserLaunchOptions);
  await dots();
  await balloons();
  assert.deepEqual(errors,[]);
} catch(error) {
  for (const context of browser?.contexts()??[]) for (const page of context.pages()) {
    console.log(await page.evaluate(()=>{
      const w = document.querySelector('#shellGameFrame')?.contentWindow;
      return {
        path:w?.location.pathname, notice:document.querySelector('#roomNotice')?.textContent,
        status:w?.__room?.status, version:w?.__room?.version, pops:w?.BalloonGame?.captureState().cUnicorn,
        connected:w?.ArcadeSharedActivity?.getState().connected
      };
    }).catch(()=>null));
  }
  if (errors.length) console.log(errors);
  throw error;
} finally {
  await browser?.close();
  fixture.kill();
}
