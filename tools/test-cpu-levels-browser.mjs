import assert from 'node:assert/strict';
import {chromium, browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const fixture = await startStaticFixture();
const browser = await chromium.launch(browserLaunchOptions);
const errors = [];
try {
  for (const [width, height] of [[320,568],[390,844],[568,320],[844,390],[1280,800]]) {
    const p = await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:width < 1000});
    p.setDefaultTimeout(6000);
    p.on('pageerror', error => errors.push([p.url(), error.message]));
    const visit = game => p.goto(fixture.base + '/' + game + '/');
    async function pressLevels(selector, selected, count=5) {
      const controls = p.locator(selector);
      assert.equal(await controls.count(), count);
      for (let l=1; l<=count; l++) {
        await controls.nth(l-1).tap();
        assert.equal((await p.locator(selector+selected).innerText()).trim(), String(l));
      }
    }
    await visit('dots');
    await p.locator('#dotsModeCpu').tap();
    await pressLevels('#dotsAiWrap .dots-ai-btn','[aria-pressed=true]',10);
    assert.ok(await p.locator('#dotsSkillLabel').innerText());
    await p.locator('#dotsStart').tap();
    const c = await p.locator('#c').boundingBox(), step = c.width/8.4;
    await p.touchscreen.tap(c.x + step*.7, c.y + step*.7);
    await p.touchscreen.tap(c.x + step*1.7, c.y + step*.7);
    await p.waitForFunction(() => ArcadeSave.getAdapter().capture()?.history?.length === 2);
    const saved = await p.evaluate(() => {
      ArcadeSave.saveNow();
      return ArcadeSave.getAdapter().capture();
    });
    assert.equal(saved.cpuLevel,10);
    assert.equal(saved.turn,1);
    await p.goto(fixture.base+'/dots/?resume=1');
    await p.waitForFunction(() => ArcadeSave.getAdapter().capture()?.history?.length === 2);
    const restored = await p.evaluate(() => ArcadeSave.getAdapter().capture());
    assert.equal(restored.cpuLevel,10);
    assert.deepEqual(restored.HO,saved.HO);
    assert.deepEqual(restored.VO,saved.VO);
    console.log('PASS Dots level selection, reply and reload',width,height);

    await visit('checkers');
    await pressLevels('#ck-diff-menu .ck-pillbtn','[aria-pressed=true]');
    await visit('tic-tac-toe');
    await pressLevels('.ttt-diff-btn','[aria-pressed=true]');
    await visit('sorry');
    await pressLevels('#skillChoices .choice','.active');
    await visit('chess');
    const range = p.locator('#diffRange');
    await range.press('Home');
    for (let i=1; i<=10; i++) {
      if (i>1) await range.press('ArrowRight');
      assert.equal(await p.locator('#diffLabel').innerText(),String(i));
    }
    for (const game of ['upwords','tanks']) {
      await visit(game);
      await p.locator('#mode').selectOption('cpu');
      const control = p.locator('#difficulty');
      if (game === 'tanks' && !(await control.isVisible())) await p.locator('#customize > summary').tap();
      assert(await control.isVisible(), game + ' difficulty is reachable');
      assert.equal(await control.locator('option').count(),5);
      for (let index=0; index<5; index++) {
        await control.selectOption({index});
        assert.equal(await control.evaluate(el=>el.selectedIndex),index);
      }
    }
    console.log('PASS six other standalone CPU controls',width,height);

    await visit('retro-vault');
    for (const id of ['pong','tron','connect','reversi']) {
      await p.evaluate(id=>openGame(id,true),id);
      await p.locator('#cpuButton').tap();
      await pressLevels('#cpuChoices button','[aria-pressed=true]');
      await p.locator('#resume').tap();
      assert.match(await p.locator('#cpuButton').innerText(),/CPU 5/);
      await p.locator('#toVault').tap();
    }
    await p.reload();
    await p.evaluate(()=>openGame('pong',true));
    assert.match(await p.locator('#cpuButton').innerText(),/CPU 5/);
    console.log('PASS four Retro Vault controls and saved preference',width,height);
    assert.deepEqual(errors,[]);
    await p.close();
  }
} finally {
  await browser.close();
  await fixture.close();
}
