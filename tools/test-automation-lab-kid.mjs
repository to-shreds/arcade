// Kid mode (the default): one Build screen, plain words, a short block list and a reward loop.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';

const destination = fileURLToPath(new URL('../test-results/automation-lab/', import.meta.url));
const selected = (process.env.AUTOMATION_LAB_KID_CASE || '').split(',').filter(Boolean);
const button = (root, name) => root.getByRole('button', { name, exact: true });
const modal = page => page.locator('dialog[open]').last();
const report = [];
await mkdir(destination, { recursive: true });

async function fits(page, what) {
  const layout = await page.evaluate(() => ({ view: innerWidth, width: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) }));
  assert(layout.width <= layout.view + 1, what + ' scrolls sideways: ' + JSON.stringify(layout));
}
async function big(control, what) {
  await control.scrollIntoViewIfNeeded();
  const box = await control.boundingBox();
  assert(box && box.width >= 43 && box.height >= 43, what + ' is smaller than 44 px: ' + JSON.stringify(box));
}
async function addBlock(page, type, card = page.locator('.ed-script-card').first()) {
  await button(card, 'Add block').click();
  const palette = modal(page);
  await palette.locator('[data-palette-category="all"]').click();
  await palette.locator('[data-palette-choice="' + type + '"]').click();
  return modal(page);
}

async function home(page) {
  await button(page, 'Free Build').waitFor();
  await fits(page, 'Lab home');
  const next = page.locator('[data-next-challenge]');
  assert.equal(await next.getAttribute('aria-label'), 'Next challenge: First message');
  await big(next, 'Next challenge');
  assert.equal(await button(page, 'Examples').count(), 0, 'Examples are hidden in kid mode');
  assert.equal(await button(page, 'Import project').count(), 0, 'Import lives in More');
  await button(page, 'Bug Hunt').waitFor();
  await button(page, 'More options').click();
  const more = modal(page);
  await button(more, 'Import project').waitFor();
  await button(more, 'Deleted projects').waitFor();
  // A quick tap must not change the setting.
  await more.locator('[data-grown-up-toggle="off"]').click();
  await page.waitForTimeout(300);
  assert.equal(await page.getByText('Grown-up tools are on. Turn them off in More.').count(), 0);
  await button(more, 'Close More').click();
}

async function build(page, capture) {
  await button(page, 'Free Build').click();
  const studio = page.locator('.automation-studio');
  assert.equal(await studio.getAttribute('data-kid'), 'true');
  assert.equal(await page.locator('body').getAttribute('data-lab-font'), 'medium');
  // One screen: no view tabs, no layout settings, no Step, Reset, Speed, Save or Export.
  for (const name of ['Step', 'Reset', 'Save', 'Export project', 'Layout settings']) assert.equal(await button(page, name).isVisible(), false, name + ' is hidden');
  assert.equal(await page.getByRole('tab').count() === 0 || !(await page.getByRole('tablist').isVisible()), true, 'View tabs are hidden');
  assert.equal(await page.getByLabel('Execution speed').isVisible(), false);
  await page.locator('[data-saved-state="saved"]').waitFor();
  for (const name of ['Button', 'Light', 'Display']) await page.locator('[data-object-name="' + name + '"]').waitFor();
  await page.locator('.ed-script-hat').filter({ hasText: 'When Run is pressed' }).waitFor();
  await page.getByText('Tap + Add block to tell the computer what to do.').waitFor();
  await big(button(page, 'Run'), 'Run');
  await big(button(page, 'Add block'), 'Add block');
  await big(button(page, 'New script'), 'New script');
  await fits(page, 'Build screen');

  // The palette is short and plain; grown-up blocks are not offered in Free Build.
  await button(page, 'Add block').click();
  let palette = modal(page);
  await palette.locator('[data-palette-choice="display"]').getByText('Show message').waitFor();
  await palette.locator('[data-palette-category="all"]').click();
  for (const hidden of ['call', 'send', 'listAdd', 'each', 'append']) assert.equal(await palette.locator('[data-palette-choice="' + hidden + '"]').count(), 0, hidden + ' is hidden');
  assert.equal(await palette.locator('[data-palette-category="Lists"]').count(), 0);
  await palette.locator('[data-palette-choice="display"]').click();
  let form = modal(page);
  await form.getByLabel('Value', { exact: true }).fill('Hi there');
  await button(form, 'Save block').click();
  await page.locator('.ed-block-edit').filter({ hasText: 'Show “Hi there” on Display' }).waitFor();

  // A variable shown live under the playground.
  await button(page, 'New variable').click();
  form = modal(page);
  await form.getByLabel('Variable name', { exact: true }).fill('Score');
  await button(form, 'Create variable').click();
  await page.locator('.studio-monitor').filter({ hasText: 'Score' }).waitFor();
  form = await addBlock(page, 'change');
  await button(form, 'Save block').click();
  await page.locator('.ed-block-edit').filter({ hasText: 'Add 1 to Score' }).waitFor();

  // A character placed by tapping a square, then moved with arrows.
  await button(page, 'Add object').click();
  form = modal(page);
  await button(form, 'Character').click();
  await form.getByLabel('Name', { exact: true }).fill('Rover');
  await form.locator('[data-x="2"][data-y="2"]').click();
  await button(form, 'Add object').click();
  await page.locator('[data-object-name="Rover"]').waitFor();
  form = await addBlock(page, 'move');
  assert.equal(await form.getByLabel('Object', { exact: true }).locator('option:checked').textContent(), 'Rover', 'Move picks the character');
  await button(form, 'Left').click();
  await form.getByLabel('How many squares?', { exact: true }).fill('2');
  await button(form, 'Save block').click();
  await page.locator('.ed-block-edit').filter({ hasText: 'Move Rover 2 squares left' }).waitFor();

  // A second script from picture tiles.
  await button(page, 'New script').click();
  form = modal(page);
  await form.locator('[data-trigger="button"]').click();
  await button(form, 'Save script').click();
  await page.locator('.ed-script-hat').filter({ hasText: 'When Button is pressed' }).waitFor();

  await button(page, 'Run').click();
  await page.locator('[data-object-type="text"] [data-object-value]').filter({ hasText: 'Hi there' }).waitFor();
  await page.locator('[data-monitor-value]').filter({ hasText: /^1$/ }).waitFor();
  const rover = page.locator('[data-object-name="Rover"]');
  await page.waitForFunction(() => document.querySelector('[data-object-name="Rover"]')?.closest('[data-column]')?.dataset.column === '0');
  assert.equal(await rover.locator('xpath=..').getAttribute('data-row'), '2');
  await button(page, 'Stop').click();
  await button(page, 'Run').waitFor();
  await capture(page, 'kid-build-' + page.viewportSize().width);
}

async function layout(page) {
  await button(page, 'Free Build').click();
  const board = await page.locator('.studio-playground').boundingBox();
  const scripts = await page.locator('.ed-scripts').boundingBox();
  if (page.viewportSize().width < 760) assert(board.y < scripts.y, 'Phone: playground above the scripts');
  else assert(board.x > scripts.x && Math.abs(board.y - scripts.y) < 120, 'Wide: scripts and playground side by side');
  await fits(page, 'Build layout');
}

async function challenge(page, capture) {
  await page.locator('[data-next-challenge]').click();
  await page.getByText('Make Message say “Hello, Lab!” when you press Run.').waitFor();
  await page.getByText('Exact rules', { exact: true }).waitFor();
  assert.equal(await button(page, 'Show me a solution').isVisible(), false);
  assert.equal(await button(page, 'Copy to Free Build').count(), 0);
  for (let i = 1; i <= 3; i++) {
    await button(page, 'Check project').click();
    await page.locator('[data-check-result][data-pass="false"]').filter({ hasText: /^Not yet!/ }).waitFor();
    await button(page, 'Check project').waitFor();
  }
  assert.match(await page.locator('[data-check-result]').textContent(), /it should be "Hello, Lab!", but it was empty\./);
  await button(page, 'Show me a solution').waitFor();
  const form = await addBlock(page, 'display');
  await form.getByLabel('Value', { exact: true }).fill('Hello, Lab!');
  await button(form, 'Save block').click();
  await button(page, 'Check project').click();
  const party = page.locator('[data-celebration]');
  await party.getByText('You did it!', { exact: true }).waitFor();
  await capture(page, 'kid-celebration');
  await button(party, 'Next challenge').click();
  await page.getByRole('heading', { name: 'Station announcement', exact: true }).waitFor();
  await button(page, 'My Lab').click();
  assert.equal(await page.locator('[data-next-challenge]').getAttribute('aria-label'), 'Next challenge: Station announcement');
}

async function reveal(page) {
  // Challenge 35 needs Send message, so kid mode offers it there.
  await button(page, 'Challenges').click();
  await button(page, 'Send a delivery event').click();
  await button(page.locator('.ed-script-card').first(), 'Add block').click();
  await modal(page).locator('[data-palette-category="all"]').click();
  await modal(page).locator('[data-palette-choice="send"]').waitFor();
  await button(modal(page), 'Close Add a block').click();
  await button(page, 'My Lab').click();
  // Bug Hunt is about watching one block at a time, so it shows Step.
  await button(page, 'Bug Hunt').click();
  await button(page, 'The starting count').click();
  await button(page, 'Step').waitFor();
}

async function toggle(page) {
  async function hold() {
    await button(page, 'More options').click();
    const control = modal(page).locator('[data-grown-up-toggle]');
    await control.focus();
    await page.keyboard.down('Space');await page.waitForTimeout(2150);await page.keyboard.up('Space');
  }
  await hold();
  await page.getByText('Grown-up tools are on. Turn them off in More.').waitFor();
  await button(page, 'Examples').waitFor();
  await button(page, 'Free Build').click();
  assert.equal(await page.locator('.automation-studio').getAttribute('data-kid'), 'false');
  await page.getByRole('tab', { name: 'Debugger', exact: true }).waitFor();
  await button(page, 'My Lab').click();
  await hold();
  await page.getByText('Grown-up tools are on. Turn them off in More.').waitFor({ state: 'detached' });
  await page.reload();
  await button(page, 'Free Build').waitFor();
  const resume = page.locator('.arcade-save-fresh');
  await resume.waitFor({ timeout: 3000 }).then(() => resume.click(), () => {});
  await button(page, 'Free Build').click();
  assert.equal(await page.locator('.automation-studio').getAttribute('data-kid'), 'true');
}

const fixture = await startStaticFixture();
const browser = await chromium.launch(browserLaunchOptions);
try {
  const cases = [
    ['home', { width: 390, height: 844 }, home],
    ['build-phone', { width: 390, height: 844 }, build],
    ['build-tablet', { width: 1024, height: 768 }, build],
    ['layout-phone', { width: 360, height: 740 }, layout],
    ['layout-tablet', { width: 800, height: 1280 }, layout],
    ['challenge', { width: 390, height: 844 }, challenge],
    ['reveal', { width: 1280, height: 800 }, reveal],
    ['toggle', { width: 390, height: 844 }, toggle]
  ];
  for (const [name, viewport, test] of cases) {
    if (selected.length && !selected.includes(name)) continue;
    const context = await browser.newContext({ viewport, hasTouch: viewport.width < 1024, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(9000);
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.goto(fixture.base + '/automation-lab/index.html');
      await button(page, 'Free Build').waitFor();
      await test(page, (p, shot) => p.screenshot({ path: destination + shot + '.png', animations: 'disabled' }));
      assert.deepEqual(errors, [], 'Uncaught browser errors');
      report.push({ name, pass: true });
      console.log('PASS kid ' + name);
    } catch (error) {
      await page.screenshot({ path: destination + 'kid-' + name + '-failure.png' }).catch(() => {});
      report.push({ name, pass: false, reason: error.message, errors });
      throw error;
    } finally {
      await context.close();
    }
  }
  assert(report.length, 'No matching kid-mode case.');
} finally {
  await writeFile(destination + 'kid-report.json', JSON.stringify(report, null, 2));
  await browser.close();
  await fixture.close();
}
