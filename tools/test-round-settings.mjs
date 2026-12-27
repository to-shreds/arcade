import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';
import assert from 'node:assert/strict';
const fixture = await startStaticFixture(),
  browser = await chromium.launch(browserLaunchOptions);
const games = [
  '',
  'typing',
  'build-my-joke',
  'time',
  'maze',
  'memory',
  'make-10',
  'dots',
  'tanks',
  'math',
  'trivia',
  'minesweeper',
  'blackjack',
];
const errors = [];
try {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [1280, 800],
  ]) {
    const ctx = await browser.newContext({
      hasTouch: true,
      isMobile: width < 900,
      viewport: { width, height },
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
    });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(fixture.base) ? r.continue() : r.abort()));
    const p = await ctx.newPage();
    p.setDefaultTimeout(4200);
    p.on('pageerror', (e) => errors.push([width, p.url(), e.message]));
    for (const id of games) {
      try {
        await p.goto(fixture.base + '/' + (id ? id + '/' : '') + 'index.html');
        await p.waitForTimeout(180);
        if (process.env.ARCADE_IMAGES)
          await p.screenshot({ path: 'test-results/entries/' + width + '-' + (id || 'home') + '.png' });
        if (id === 'typing') {
          await p.locator('[data-key="a"]').first().tap();
          await p.waitForTimeout(900);
        }
        const start = p.locator('#startRound');
        if (await start.count()) {
          const choices = p.locator('[data-choice]');
          assert.equal(await p.locator('[data-choice][aria-pressed=true]').count(), 1);
          const saved = await p.evaluate(() => JSON.stringify(localStorage));
          for (let n = (await choices.count()) - 1; n >= 0; n--) {
            const button = choices.nth(n);
            await button.tap();
            assert(await start.isVisible());
            assert.equal(await button.getAttribute('aria-pressed'), 'true');
            assert.equal(await start.getAttribute('value'), await button.getAttribute('data-choice'));
            assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), saved);
          }
        }
        assert.equal(await p.locator('[data-quick-game]').count(), 0);
        if (await start.count()) {
          const choices = p.locator('[data-choice]');
          assert.equal(await p.locator('[data-choice][aria-pressed=true]').count(), 1);
          const saved = await p.evaluate(() => JSON.stringify(localStorage));
          for (let n = (await choices.count()) - 1; n >= 0; n--) {
            const button = choices.nth(n);
            await button.tap();
            assert(await start.isVisible());
            assert.equal(await button.getAttribute('aria-pressed'), 'true');
            assert.equal(await start.getAttribute('value'), await button.getAttribute('data-choice'));
            assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), saved);
          }
        }
        const open = p.locator('[data-quick-game]');
        if (await open.count()) {
          const saved = await p.evaluate(() => JSON.stringify(localStorage));
          await open.tap();
          const frame = p.frameLocator('#quickDialog iframe');
          if (!id) {
            await frame.locator('[data-k]').first().waitFor();
            assert.equal(await frame.locator('[data-k]').count(), 8);
            await frame.locator('[data-k=typing]').tap();
            await frame.locator('#keyC').tap();
            await frame.locator('#leave').tap();
          } else {
            await frame.locator('#game.' + id).waitFor();
            if (id === 'typing') {
              await p.keyboard.type('cat');
              assert.match(await frame.locator('#status').innerText(), /typed it/);
            }
            await frame.locator('#reset').tap();
          }
          await frame.locator('#leave').tap();
          await p.locator('#quickDialog').waitFor({ state: 'detached' });
          assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), saved);
          if (id === 'typing')
            assert.equal((await p.locator('#editor').innerText()).trim().toLowerCase(), 'a');
          if (!id)
            assert(await p.locator('#manage').evaluate((b) => b.getBoundingClientRect().right <= innerWidth));
        }
        if (await start.count()) {
          const choice = p.locator('[data-choice]').last();
          await choice.tap();
          await start.tap();
          await start.waitFor({ state: 'hidden' });
        }
      } catch (e) {
        errors.push([width, id, e.message.slice(0, 300)]);
        console.log('FAIL', errors.at(-1));
      }
    }
    console.log('Checked', width, games.length, errors.length);
    await ctx.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fixture.close();
}
