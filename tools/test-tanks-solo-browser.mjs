import assert from 'node:assert/strict';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';

const fixture = await startStaticFixture();
const browser = await chromium.launch(browserLaunchOptions);
const errors = [];
const director = '/tanks/';

async function openBattle(context, url = director) {
  const page = await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(fixture.base + url);
  await page.waitForFunction(()=>window.TanksGame && window.ArcadeSave?.getAdapter());
  return page;
}

async function readyForShot(page, count) {
  // After a navigation the page may not have defined TanksGame yet; keep waiting instead of throwing.
  await page.waitForFunction(expected=>typeof TanksGame!=='undefined' && TanksGame.getState()?.shotsTotal===expected &&
    !TanksGame.getDebug().busy && !TanksGame.getDebug().animating,count);
}

async function rangeAim(page, angle, power) {
  await page.locator('#angle').fill(String(angle));
  await page.locator('#power').fill(String(power));
  await page.locator('#fire').click();
}

try {
  const context = await browser.newContext({ viewport:{width:390,height:844},reducedMotion:'reduce' });
  const page = await openBattle(context);
  const workers = [];
  page.on('worker',worker=>workers.push(worker.url()));
  if(!await page.locator('#difficulty').isVisible())await page.locator('#customize summary').click();
  await page.locator('#difficulty').selectOption('easy');
  await page.locator('#localStart').click();
  await readyForShot(page,0);
  const capture = await page.evaluate(()=>TanksGame.capture());
  assert.deepEqual(capture.soloStart,capture.game);
  assert.match(await page.locator('#shotRecap').innerText(),/Suggested first shot/);
  await page.locator('#weapon').click();
  const search = page.locator('#weaponSearch');
  await search.fill('unfindable artillery string');
  assert.equal(await page.getByText('No weapons found',{exact:true}).isVisible(),true);
  await page.getByRole('button',{name:'Clear search'}).click();
  assert.equal(await page.locator('#weaponGrid [data-weapon]').count(),10);
  await page.locator('#modalClose').click();
  await page.locator('#fire').click();
  await readyForShot(page,2);
  assert.ok((await page.evaluate(()=>TanksGame.getState())).tanks[0].score>0);
  assert.ok(workers.some(url=>url.endsWith('/tanks/solo-worker.js')));
  for(let shot=2;shot<20;shot+=2){
    await page.locator('#fire').click();
    await readyForShot(page,shot+2);
  }
  await page.reload();
  await page.getByRole('button',{name:'Load Saved'}).click();
  const retry = page.getByRole('button',{name:'Retry this battle'});
  await retry.click();
  await readyForShot(page,0);
  assert.deepEqual(await page.evaluate(()=>TanksGame.getState()),capture.game);
  assert.deepEqual((await page.evaluate(()=>TanksGame.capture())).aims,capture.aims);
  await page.locator('#newGame').click();
  await page.getByRole('button',{name:'Game setup',exact:true}).click();
  await page.getByRole('button',{name:'Resume battle',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>TanksGame.getState()),capture.game);
  console.log('PASS Easy opening, weapon search recovery, worker, confirmed save, exact retry and setup resume');
  await context.close();

  const shared = await browser.newContext({ viewport:{width:568,height:320},reducedMotion:'reduce' });
  const shell = await shared.newPage();
  shell.on('pageerror',error=>errors.push(error.message));
  await shell.goto(fixture.base+'/index.html?game=tanks');
  const frame = shell.frameLocator('#shellGameFrame');
  await frame.locator('#mode').selectOption('hotseat');
  await frame.locator('#localStart').click();
  if(!await frame.locator('#moveMinus').isVisible())await frame.locator('#moveToggle').click();
  await frame.locator('#moveMinus').click();
  await frame.locator('#moveMinus').click();
  assert.equal(await frame.locator('#moveAmount').innerText(),'3 tank lengths');
  assert.equal(await frame.locator('#moveAmount').isVisible(),true);
  assert.equal(await frame.locator('#meta0').isVisible(),true);
  await frame.locator('#moveMinus').blur();
  await shell.keyboard.down('Space');
  const local = shell.frames().find(candidate=>candidate.url().includes('/tanks/'));
  await readyForShot(local,1);
  await shell.keyboard.down('Space');
  await shell.keyboard.down('Space');
  await shell.keyboard.up('Space');
  assert.equal((await local.evaluate(()=>TanksGame.getState())).shotsTotal,1);
  if(!await frame.locator('#moveMinus').isVisible())await frame.locator('#moveToggle').click();
  await frame.locator('#moveMinus').click();
  assert.equal(await frame.locator('#moveAmount').innerText(),'4 tank lengths');
  await frame.locator('#fire').click();
  await readyForShot(local,2);
  await frame.locator('#moveToggle').click();
  assert.equal(await frame.locator('#moveAmount').innerText(),'3 tank lengths');
  const beforeRange = await local.evaluate(()=>TanksGame.capture());
  await frame.locator('#settings').click();
  await frame.getByRole('button',{name:'Solo challenges',exact:true}).click();
  await frame.getByRole('button',{name:'Trajectory guide',exact:true}).click();
  assert.equal(await frame.locator('#trajectoryGuide').getAttribute('aria-pressed'),'true');
  await rangeAim(frame,52,42);
  assert.equal(await frame.locator('#status').innerText(),'Challenge complete!');
  await frame.getByRole('button',{name:'Bank shot',exact:true}).click();
  await rangeAim(frame,8,34);
  assert.equal(await frame.locator('#status').innerText(),'Challenge complete!');
  await frame.getByRole('button',{name:'Two hits',exact:true}).click();
  await rangeAim(frame,8,82);
  await rangeAim(frame,8,78);
  assert.equal(await frame.locator('#status').innerText(),'Challenge complete!');
  await frame.getByRole('button',{name:'Retry challenge',exact:true}).click();
  assert.match(await frame.locator('#objective').innerText(),/0\/2 hits.*5 shots left/);
  await frame.getByRole('link',{name:'Back to battle',exact:true}).click();
  await readyForShot(local,2);
  assert.deepEqual(await local.evaluate(()=>TanksGame.capture()),beforeRange);
  await frame.locator('#settings').click();
  await frame.getByRole('button',{name:'Test Range',exact:true}).click();
  await frame.getByRole('link',{name:'Arcade home',exact:false}).click();
  await shell.waitForFunction(()=>!document.querySelector('#shellGameFrame'));
  console.log('PASS Short layout, repeated Space, seat-specific movement, all challenges, saved Range return and Arcade Home');
  await shared.close();

  const denied = await browser.newContext();
  await denied.addInitScript(()=>{
    Object.defineProperty(window,'indexedDB',{value:undefined});
    Storage.prototype.setItem = () => { throw new DOMException('Blocked','QuotaExceededError'); };
  });
  const noSave = await openBattle(denied);
  await noSave.locator('#mode').selectOption('hotseat');
  await noSave.locator('#localStart').click();
  await noSave.locator('#saveWarning').waitFor({state:'visible'});
  assert.equal(await noSave.evaluate(()=>ArcadeSave.hasSave()),false);
  await noSave.locator('#home').click();
  await noSave.getByRole('button',{name:'Keep playing'}).click();
  assert.ok(await noSave.isEnabled('#fire'));
  await noSave.click('#home');
  await noSave.locator('#modalActions button').last().click();
  await noSave.getByRole('heading',{name:'Battle could not save'}).waitFor({state:'visible'});
  await noSave.getByRole('button',{name:'Keep playing'}).click();
  assert.equal(await noSave.locator('#fire').isEnabled(),true);
  console.log('PASS Storage denial stays visible and gives the player a choice before leaving');
  await denied.close();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await fixture.close();
}
