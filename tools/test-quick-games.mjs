import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import assert from 'node:assert/strict';
import { startStaticFixture } from './static-fixture.mjs';
import { pathToFileURL } from 'node:url';
const site = await startStaticFixture();
const browser = await chromium.launch(browserLaunchOptions),
  fail = [];
try {
  for (const [w, h] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [1280, 800],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      isMobile: w < 900,
      offline: !!process.argv[2],
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => {
      console.log(e);
      fail.push(String(e));
    });
    p.setDefaultTimeout(6500);
    const tap = async (sel) => p.locator(sel).first().tap();
    const demo = async (name) => {
      if (await p.locator('#leave').isVisible()) await tap('#leave');
      await tap('[data-k="' + name + '"]');
    };
    const val = async (id) => p.locator('#' + id).textContent();
    async function size(name) {
      const issues = await p.evaluate(() =>
        [...document.querySelectorAll('body,main,section,details,.game,.panel,.mid,button')]
          .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 3)
          .map((e) => [e.id || e.className, e.scrollWidth, e.clientWidth]),
      );
      if (issues.length) {
        console.log(w, name, issues.slice(0, 6));
        fail.push(name);
      }
      if (process.env.ARCADE_IMAGES)
        await p.screenshot({ path: 'test-results/quick/' + w + '-' + name + '.png', fullPage: true });
    }
    await p.goto(process.argv[2] ? pathToFileURL(process.argv[2]).href : site.base + '/quick-games/');
    await size('picker');
    await demo('dots');
    await size('dots');
    for (let [i, actions] of [
      ['0', ['v1']],
      ['1', ['h2']],
      ['2', ['v1', 'v4']],
      ['3', ['h2', 'h3']],
    ]) {
      if (i === '0') {
        await tap('[data-id="v3"]');
        assert.match(await val('status'), /Try a gap/);
        await tap('#again');
      }
      for (let k of actions) await tap('[data-id="' + k + '"]');
      assert(await p.locator('#next').isEnabled());
      await tap('#next');
    }
    assert.equal(await p.locator('[data-id=h3]:enabled').count(), 1);
    await demo('make-10');
    await size('make10');
    for (let i = 0; i < 10; i++) {
      let a = await p.locator('#hand button').allTextContents(),
        b = a.map(Number);
      let mask;
      for (let m = 1; m < 63; m++) {
        if (b.reduce((a, v, n) => a + ((m >> n) & 1) * v, 0) === 10) {
          mask = m;
          break;
        }
      }
      assert(mask);
      for (let part of [1, 0]) {
        for (let j = 0; j < 6; j++)
          if (((mask >> j) & 1) === part) await p.locator('#hand button').nth(j).tap();
        await tap('#collect');
      }
      assert.match(await val('status'), /Excellent/);
      await tap('#collect');
    }
    await demo('time');
    await size('time');
    await tap('#check');
    assert.match(await val('status'), /Keep/);
    await size('hint');
    for (let n of [2, 3, 2, 1]) {
      for (let j = 0; j < n; j++) await tap('#more');
      await tap('#check');
      assert.match(await val('status'), /Yes!/);
      await tap('#check');
    }
    await demo('typing');
    await size('typing');
    await tap('#keyX');
    await tap('#keyC');
    await p.keyboard.type('at');
    assert.match(await val('status'), /typed it/);
    await tap('#redo');
    assert.equal(await p.locator('.lit').count(), 0);
    await tap('#pic');
    assert.equal(await val('keyC'), 'C');
    await tap('#next');
    assert.match(await val('word'), /SUN/);
    await demo('build-my-joke');
    await size('joke');
    await tap('[data-part="0"]');
    await tap('#continue');
    await tap('#continue');
    await tap('[data-part="2"]');
    await tap('#continue');
    let j = await p.locator('.mid').innerText();
    await tap('#newLine');
    assert.notEqual(await p.locator('.mid').innerText(), j);
    await demo('memory');
    await size('memory');
    await tap('#deck button');
    await p.locator('#deck button').nth(1).tap();
    await p.waitForTimeout(1110);
    assert.match(await val('who'), /Orange/);
    if (w === 390) {
      await p.evaluate(() => {
        window.originalRandom = Math.random;
        Math.random = () => 0.9999999;
      });
      await tap('#reset');
      for (let i = 0; i < 4; i++) {
        await p.locator('#deck button').nth(i).tap();
        await p
          .locator('#deck button')
          .nth(i + 4)
          .tap();
        await p.waitForTimeout(720);
      }
      assert.equal(await p.locator('#deck .pair').count(), 8);
      assert.match(await val('best'), /4 tries/);
      await tap('#rematch');
      assert.match(await val('who'), /Orange/);
      await p.evaluate(() => {
        Math.random = window.originalRandom;
        delete window.originalRandom;
      });
    }
    await demo('tanks');
    await size('tanks');
    async function shot(v) {
      await p.locator('#level').fill(String(v));
      await tap('#fire');
      await p.waitForFunction(() => !document.getElementById('fire').disabled);
    }
    await shot(34);
    assert.match(await val('status'), /ridge/);
    await shot(55);
    assert.match(await val('status'), /Long/);
    await shot(42);
    await size('hit');
    assert.match(await val('status'), /Hit!/);
    await tap('#fire');
    await shot(49);
    await tap('#fire');
    await shot(37);
    assert.match(await val('status'), /All three/);
    await tap('#fire');
    await demo('maze');
    await size('maze');
    await tap('[data-n="10"]');
    assert.match(await val('launch'), /10/);
    await tap('[data-n="6"]');
    await tap('#launch');
    await size('path');
    let route = await p.evaluate(() => {
      const ctx = document.getElementById('mazeBoard').getContext('2d');
      let q = [[0, []]],
        seen = new Set();
      while (q.length) {
        let [i, t] = q.shift();
        if (i === 35) return t;
        if (seen.has(i)) continue;
        seen.add(i);
        let x = i % 6,
          y = Math.floor(i / 6);
        for (let [k, [a, b]] of [
          [-1, 0],
          [0, -1],
          [1, 0],
          [0, 1],
        ].entries()) {
          if (x + a < 0 || x + a > 5 || y + b < 0 || y + b > 5) continue;
          if (ctx.getImageData(x * 100 + 50 + a * 50, y * 100 + 50 + b * 50, 1, 1).data[0] < 110)
            q.push([i + a + b * 6, t.concat(k)]);
        }
      }
    });
    assert(route);
    async function travel(arr) {
      for (let d of arr) await p.keyboard.press(['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'][d]);
    }
    await travel([route[0], (route[0] + 2) % 4, ...route]);
    assert.match(await val('status'), /star!/);
    await tap('#launch');
    await travel(route);
    assert.match(await val('status'), /2 steps!/);
    await ctx.close();
    console.log('PASS', w);
  }
  assert.deepEqual(fail, []);
} finally {
  await browser.close();
  await site.close();
}
