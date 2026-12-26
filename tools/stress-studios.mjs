// Exercise isolated creative tools without sharing projects, playing music or accessing a mic.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';

const site = await startStaticFixture({directory:fileURLToPath(new URL('../', import.meta.url))});
const browser = await chromium.launch({
  ...browserLaunchOptions,
  args: [...browserLaunchOptions.args, '--disable-accelerated-2d-canvas', '--disable-gpu-compositing'],
});

async function rotate(p) {
  const { width, height } = p.viewportSize();
  await p.setViewportSize({width:height, height:width});
  await p.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
}
const tests = {
  async 'paint-lab'(p) {
    const hasInk = () => p.evaluate(() => PaintLabAutosave.meaningful());
    assert(!await hasInk());
    const c = await p.locator('#paintCanvas').boundingBox();
    await p.mouse.move(c.x+c.width*.3, c.y+c.height*.3);
    await p.mouse.down();
    await p.mouse.move(c.x+c.width*.7, c.y+c.height*.7, {steps:8});
    await p.mouse.up();
    assert(await hasInk());
    await rotate(p);
    assert(await hasInk());
    await p.tap('#undoBtn');
    assert(!await hasInk());
  },
  async 'music-maker'(p) {
    const visible = () => p.locator('.player:visible').count();
    assert.equal(await visible(), 1);
    await p.tap('.player-one [data-pitch="high"]');
    await p.tap('#musicLayoutToggle');
    assert.equal(await visible(), 2);
    await p.tap('.player-two [data-pitch="low"]');
    await rotate(p);
    assert.equal(await visible(), 2);
    for (const [side,pitch] of [['one','high'],['two','low']]) {
      assert.equal(await p.locator('.player-'+side+' .pitch .active').getAttribute('data-pitch'), pitch);
      assert.equal(await p.locator('.player-'+side+' .pad:visible').count(),8);
    }
    await p.tap('#musicLayoutToggle');
    assert.equal(await visible(), 1);
    assert.equal(await p.locator('#musicLayoutToggle').getAttribute('aria-pressed'), 'false');
    assert(!await p.evaluate(() => MusicMakerAutosave.capture().backingPlaying));
  },
  async 'silly-face-lab'(p) {
    const state = () => p.evaluate(() => SillyFaceAutosave.capture().state);
    const before = await state();
    await p.tap('[aria-label="Make a surprise face"]');
    const surprise = await state();
    assert.notDeepEqual(surprise, before);
    await rotate(p);
    assert.deepEqual(await state(), surprise);
    await p.tap('[aria-label="Undo"]');
    assert.deepEqual(await state(), before);
  },
  async 'contraption-maker'(p) {
    const state = () => p.evaluate(() => ContraptionAutosave.capture());
    await p.tap('#blank');
    await p.tap('[data-tool="bumper"]');
    await p.tap('#world');
    const placed = await state();
    assert.equal(placed.pieces[0].type, 'bumper');
    await p.tap('#play');
    await p.waitForFunction(() => ContraptionAutosave.capture().balls[0]?.vy > 0);
    await p.tap('#play');
    const first = await state();
    assert(!first.running);
    await rotate(p);
    await rotate(p);
    const after = await state();
    assert(Math.abs(after.pieces[0].radius - placed.pieces[0].radius) < .01, 'bumper shrank on rotation');
    assert(Math.abs(after.balls[0].r - first.balls[0].r) < .01, 'ball shrank on rotation');
    assert(await p.evaluate(() => ContraptionDebug.runPhysicsTests().pass && ContraptionDebug.validatePuzzles().pass));
  },
};

let passed=0, failed=0;
try {
  for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]) {
    for(const [name,test] of Object.entries(tests)) {
      const p = await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
      p.setDefaultTimeout(8000);
      const errors=[];
      p.on('pageerror',e => errors.push(e.message));
      try {
        await p.route('**/*',r => r.request().url().startsWith(site.base+'/') && !/\.(wav|mp3|ogg)$/i.test(r.request().url()) ? r.continue() : r.abort());
        await p.goto(site.base+'/'+name+'/');
        await test(p);
        assert.deepEqual(errors,[]);
        console.log('PASS',width,name);
        passed++;
      } catch(e) {
        console.error('FAIL',width,name,errors,e.stack);
        failed++;
      } finally { await p.close(); }
    }
  }
} finally { await browser.close(); await site.close(); }
console.log({passed, failed});
assert(passed && !failed);
