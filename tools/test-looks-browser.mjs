// Yellow look: every start button is solid green, and buttons that stand for a color keep it.
import assert from 'node:assert/strict';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';
const GREEN = 'rgb(53, 212, 103)';
const games = ['balloons','blackjack','bowling','bug-squish','checkers','chess','codebreaking','contraption-maker','dots','firefighter-frenzy','hangman','jigsaw','make-10','math','maze','memory','minesweeper','mini-golf','monopoly','monster-dentist','orb-slicer','patterns','regex-lab','robot-workshop','shuffleboard','simon','solitaire','sorry','spelling','tanks','tic-tac-toe','time','train-trouble','trivia','two-truths','upwords'];
const fixture = await startStaticFixture(), browser = await chromium.launch(browserLaunchOptions);
const open = async path => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
  await page.route('**/*', route => route.request().url().startsWith(fixture.base) ? route.continue() : route.abort());
  await page.goto(fixture.base + '/' + path + '/index.html'); await page.waitForTimeout(700);
  return page;
};
const colors = (page, selector) => page.locator(selector).evaluateAll(all => all.map(el => getComputedStyle(el).backgroundColor));
try {
  for (const game of games) {
    const page = await open(game);
    const found = await page.evaluate(green => [...document.querySelectorAll('button')].filter(el => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return r.width > 60 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth + 1 && s.visibility !== 'hidden' && s.backgroundColor === green && s.color === 'rgb(0, 0, 0)';
    }).length, GREEN);
    assert.ok(found >= 1 && found <= 2, `${game}: ${found} green start buttons`);
    await page.context().close();
  }
  let page = await open('dots');
  const palette = await colors(page, '.dots-pal');
  assert.equal(palette.length, 28); assert.equal(new Set(palette).size, 28, 'Dots palette shows its colors');
  await page.context().close();
  page = await open('checkers');
  const pieces = await colors(page, '.ck-color-swatchbtn');
  assert.equal(new Set(pieces).size, pieces.length, 'Checkers palette shows its colors');
  await page.context().close();
  page = await open('chess'); await page.click('#sideBlack');
  assert.deepEqual(await colors(page, '#sideWhite,#sideBlack'), ['rgb(0, 0, 0)', 'rgb(255, 225, 77)'], 'Chess shows the chosen side');
  await page.context().close();
  page = await open('retro-vault'); await page.evaluate(() => buildExtras('flood'));
  const flood = await colors(page, '#extra button');
  assert.equal(new Set(flood).size, 6, 'Color Flood buttons show their colors');
  await page.context().close();
  page = await open('sorry');
  assert.equal(await page.evaluate(() => { const b = document.createElement('button'); b.className = 'pawn-choice'; b.style.setProperty('--piece', 'rgb(1, 2, 200)'); document.querySelector('#choices').append(b); return getComputedStyle(b).backgroundColor; }), 'rgb(1, 2, 200)', 'Sorry pawn buttons show their colors');
  console.log('looks: ' + games.length + ' start buttons and 5 color choosers passed');
} finally { await browser.close(); await fixture.close(); }
