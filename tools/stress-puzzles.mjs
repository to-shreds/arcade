// Run from the web checkout. ARCADE_CHROMIUM can point at a local Chromium.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';

const cases = {
  async 'make-10'({ page, press, text }) {
    await page.locator('#nameInputs input').fill('Sky');
    await press('#playerButtons button:nth-child(2)');
    await press('#playerButtons button:first-child');
    assert.equal(await page.locator('#nameInputs input').inputValue(), 'Sky');
    await press('#startBtn');
    for (let round = 0; round < 3; ++round) {
      const cards = await page.locator('#table .card').evaluateAll(nodes => nodes.map(node => Number(node.ariaLabel)));
      const before = Number(await text('.scorechip .score'));
      let indices, sum;
      for (let mask = 1; mask < 2 ** cards.length; ++mask) {
        indices = cards.map((_, i) => i).filter(i => mask & (1 << i));
        sum = indices.reduce((a, i) => a + cards[i], 0);
        if (sum % 10 === 0) break;
      }
      assert.equal(sum % 10, 0);
      for (const i of indices) await press('#table .card', i);
      assert.equal(await text('#currentTotal'), String(sum));
      const earned = indices.length + Number(sum > 40);
      assert.equal(await text('#collectBtn'), 'Collect +'+earned);
      assert.match(await text('#sumGuide'), /^Ready to collect$/i);
      await press('#collectBtn');
      assert.equal(Number(await text('.scorechip .score')), before + earned);
      assert.ok((await text('#message')).includes(earned + ' point'));
      if (!round) {
        await press('#undoBtn');
        assert.equal(Number(await text('.scorechip .score')), before);
        assert.equal(await text('#currentTotal'), String(sum));
        await press('#clearBtn');
      }
    }
  },
  async time({ press, text }) {
    await press('#startRound');
    await press('.kp-btn');
    assert.equal(await text('#clock-display'), '1:__');
    await press('.kp-del');
    assert.equal(await text('#clock-display'), '--:--');
    await press('.kp-act');
    assert.match(await text('#clock-answer-status'), /hour/);
  },
  async hangman({ page, press, text }) {
    await press('[onclick="HangmanGame.startRandom()"]');
    const word = await text('#word-display');
    await press('#risk-btn');
    assert(await page.locator('.risk-guide').isVisible());
    await press('#risk-btn');
    assert(await page.locator('.risk-guide').isHidden());
    await press('#key-A');
    assert.match(await page.locator('#key-A').getAttribute('class'), /wrong|correct/);
    await press('#hm-undo');
    assert.equal(await text('#word-display'), word);
    assert.doesNotMatch(await page.locator('#key-A').getAttribute('class'), /wrong|correct/);
  },
  async insultinator({ press, text }) {
    await press('#pickNice');
    assert.doesNotMatch(await text('#insultText'),/Tap Generate|mode ready/);
    await press('#btnGenerate');
    const message = await text('#insultText');
    assert.ok(message.length > 5 && !message.includes('Tap Generate'));
    await press('#btnStar');
    await press('#btnHistory');
    assert.ok((await text('#historyList')).includes(message));
    await press('#btnCloseHistory');
  },
  async 'build-my-joke'({ press, text }) {
    await press('#random');
    const joke = await text('#joke');
    assert.ok(joke.length > 10);
    await press('#favorite');
    await press('#close');
    await press('#favorites');
    assert.ok((await text('#favList')).includes(joke));
    await press('#favDone');
  },
  async jigsaw({ page, press }) {
    await press('[data-mode="regular"]');
    await press('#startBtn');
    const tile = page.locator('#trayInner .piece').first();
    const rotation = Number(await tile.getAttribute('data-rot'));
    await press('#trayInner .piece');
    assert.equal(Number(await tile.getAttribute('data-rot')), (rotation + 90) % 360);
    await press('#menuBtn');
    await press('#resumeBtn');
    assert.equal(Number(await tile.getAttribute('data-rot')), (rotation + 90) % 360);
  },
  async codebreaking({ page, press, text }) {
    if (page.viewportSize().width === 320) {
      const checked = await page.evaluate(() => {
        // Compare the game with a different algorithm, counting each symbol's overlap.
        const codes = Array.from({ length: 125 }, (_, i) => [...i.toString(5).padStart(3, '0')]);
        for (const code of codes) for (const guess of codes) {
          const clue = CodebreakerDebug.clue(code, guess);
          const exact = code.filter((x, i) => guess[i] === x).length;
          let overlap = 0;
          for (const value of new Set(code)) {
            overlap += Math.min(code.filter(x => x === value).length, guess.filter(x => x === value).length);
          }
          if (clue.exact !== exact || clue.near !== overlap - exact) throw Error('Incorrect clue for ' + [code, guess]);
        }
        return codes.length ** 2;
      });
      assert.equal(checked, 15625);
      console.log('Checked', checked, 'three-symbol clue pairs including repeats');
    }
    await press('#play');
    await press('#current button', 2);
    await press('#palette button', 0);
    assert.equal(await page.locator('#current button.active').getAttribute('data-slot'), '0');
    await press('#palette button', 0);
    await press('#palette button', 0);
    await press('#unlock');
    assert.match(await text('#tries'), /2 \/ 8/);
    const oldCode=await text('.guess-code');
    await press('.guess');
    assert.equal(await text('#current'),oldCode);
    assert.match(await text('#tries'), /2 \/ 8/);
    for (let i=0;i<3;i++) await press('#erase');
    await press('#peek');
    assert.equal(await text('#current button.active'), '');
    const hint = await text('#current');
    await press('#palette button', 1);
    assert.ok((await text('#current')).includes(hint));
    await press('#erase');
    const secret = await page.evaluate(() => CodebreakingAutosave.capture().secret);
    const palette = await page.locator('#palette button').allTextContents();
    for (const [i, v] of secret.entries()) {
      await press('#current button', i);
      await press('#palette button', palette.indexOf(v));
    }
    await press('#unlock');
    assert.equal(await text('#resultTitle'), 'Vault Open!');
    await press('#again');
    assert.equal(await page.locator('.guess').count(), 0);
  },
  async math({ page, press, text }) {
    await press('#startRound');
    const [a, op, b, op2, c] = (await text('#math-prob-text')).split(' ');
    const answer = Number(a) + Number(op + b) + Number(op2 + c);
    for (const digit of String(answer)) await press('.kp-btn', digit === '-' ? 9 : digit === '0' ? 10 : Number(digit) - 1);
    assert.equal(await text('#math-display'), String(answer));
    await press('.kp-ok');
    await page.waitForFunction(() => document.querySelector('#math-display').textContent === '?');
    if (page.viewportSize().width === 320) {
      const tested = await page.evaluate(() => {
        let animals = 0;
        for (let i = 0; i < 1000; ++i) {
          MathGame.start(3);
          const { prompt, answer } = MathGame.autosave.capture();
          if (prompt.includes('legs')) {
            ++animals;
            const match = prompt.match(/has 4 legs\. How many legs do (\d+)/);
            if (!match || answer !== Number(match[1]) * 4) throw Error(prompt);
          }
        }
        return animals;
      });
      assert.ok(tested > 0);
      console.log('Generated 1000 word problems and checked all', tested, 'leg-count problems');
    }
    await page.goto(new URL('./grade2.html', page.url()).href);
    assert.equal(await page.locator('#levels button').count(), 14);
    if (page.viewportSize().width === 320) {
      const count = await page.evaluate(() => {
        let n = 0;
        for (const [id] of LEVELS.slice(0,-1)) for (let i = 0; i < 1000; ++i) {
          let item = question(id);
          if (item.kind === 'number' && i % 2) item = asChoice(item);
          const {kind, options, answer, visual} = item;
          if (kind === 'choice' && (!options.includes(answer) || options.length !== new Set(options).size)) throw Error(JSON.stringify(item));
          if (kind === 'number' && (!Number.isInteger(answer) || answer < 0 || answer > 9999)) throw Error(JSON.stringify(item));
          if (kind === 'shade' && (answer < 1 || answer >= visual.parts)) throw Error(JSON.stringify(item));
          ++n;
        }
        return n;
      });
      assert.equal(count, 13000);
      console.log('Checked input range and option consistency for', count, 'Grade 2 questions');
    }
    for (let i = 0; i < 14; ++i) {
      await press('#levels button', i);
      assert.equal(await text('#count'), '1 / 10');
      if (await page.locator('#numeric').isVisible()) {
        await press('#pad button');
        assert.equal(await text('#entry'), '1');
      } else if (await page.locator('#choices').isVisible()) {
        await press('#choices button');
        await page.waitForFunction(() => document.querySelector('#feedback').textContent || document.querySelector('#count').textContent === '2 / 10');
      } else {
        await press('#visual button');
        assert.equal(await text('#shade-count'), '1 shaded');
      }
      page.once('dialog', dialog => dialog.accept());
      await press('#back');
    }
  },
  async spelling({ page, press, text }) {
    // The longest Tricky answer must leave both hint controls fully usable.
    await page.evaluate(() => SpellingAutosave.restore({
      difficulty: 'hard', entry: ['🦛', 'hippopotamus'], typed: 'hippo', hints: [5]
    }));
    await page.evaluate(()=>{window.ArcadeSpeech.available=()=>true;window.ArcadeSpeech.speak=word=>window.heardWord=word;});
    await press('#picture');
    assert.equal(await page.evaluate(()=>window.heardWord),'hippopotamus');
    await page.evaluate(()=>window.ArcadeSpeech.available=()=>false);
    await press('#picture');
    assert.match(await text('#message'),/Hint/);
    const fits = await page.evaluate(() => {
      const area = document.querySelector('#card').getBoundingClientRect();
      return [...document.querySelectorAll('.slot,#hint,#clear')].every(element => {
        const box = element.getBoundingClientRect();
        return box.top >= area.top && box.bottom <= area.bottom && box.left >= area.left && box.right <= area.right;
      });
    });
    assert.ok(fits, 'All letters and hint controls fit on the card');
    assert.equal(await page.locator('#slots .slot').nth(5).getAttribute('aria-current'), 'step');
    await press('#menu');
    await press('[data-d="hard"]');
    await press('#play');
    await press('#hint');
    const { entry: [, word], hints: [hint] } = await page.evaluate(() => SpellingAutosave.capture());
    const letter = key => press('#keyboard [data-key="' + key + '"]');
    for (const ch of word.slice(0, hint)) await letter(ch);
    await letter(word[hint] === 'a' ? 'b' : 'a');
    assert.equal((await text('#slots .hint')).toLowerCase(), word[hint]);
    assert.equal(await page.locator('#slots .hint').getAttribute('aria-current'), 'step');
    for (const ch of word.slice(hint)) await letter(ch);
    await letter('submit');
    assert.match(await text('#score'), /1/);
    await page.waitForFunction(previous => SpellingAutosave.capture().entry[1] !== previous, word);
    assert.equal(await page.locator('#slots').textContent(), '');
  },
  async 'two-truths'({ page, press }) {
    if (page.viewportSize().width === 320) {
      const reports = await page.evaluate(() => ['easy','regular','hard'].map(d => TruthsDebug.sample(1000,d)));
      for (const report of reports) {
        assert.ok(report.ok);
        assert.equal(report.positions.reduce((a,b) => a+b), 1000);
      }
      console.log('Checked lie placement and topic variety across 3000 rounds');
    }
    await press('#play');
    for (let i = 0; i < 3; ++i) {
      await press('#claims button', i);
      assert.equal(await page.locator('#claims .lie').count(), 1);
      assert.equal(await page.locator('#claims .truth').count(), 2);
      await press('#next');
    }
  },
  async patterns({ page, press }) {
    if (page.viewportSize().width === 320) {
      const count = await page.evaluate(() => {
        const { generateFor, same } = PatternsDebug;
        let n = 0;
        for (const d of ['easy','regular','hard']) for (let i = 0; i < 1000; ++i) {
          const p = generateFor(d);
          if (p.type === 'odd') {
            if (!p.items[p.answerIndex]) throw Error(JSON.stringify(p));
          } else {
            if (p.choices.filter(t => same(t,p.answer)).length !== 1) throw Error(JSON.stringify(p));
            if (p.choices.some((t,i) => p.choices.slice(i+1).some(other => same(t,other)))) throw Error(JSON.stringify(p));
          }
          ++n;
        }
        return n;
      });
      assert.equal(count, 3000);
      console.log('Checked', count, 'visual puzzles for a valid answer and distinct choices');
    }
    await press('#play');
    for (let i = 0; i < 4; ++i) {
      await press('#puzzle button', i);
      assert.equal(await page.locator('#puzzle button.correct').count(), 1);
      await press('#next');
    }
  },
  async 'regex-lab'({ page, press, text }) {
    await press('#startBtn');
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => { throw new DOMException('Denied', 'NotAllowedError'); } }
    }));
    await press('[data-copy]');
    const pattern = await page.evaluate(() => __RegexLabApp.getSession().challenge.pattern);
    assert.equal(await page.locator('.manual-copy input').inputValue(), pattern);
    await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.copied = text; }; });
    await press('[data-copy]');
    assert.equal(await page.evaluate(() => window.copied), pattern);
    assert.equal(await page.locator('.manual-copy').count(), 0);
    await press('[data-pick]');
    assert.equal(await page.locator('[data-pick].selected').count(), 1);
    await press('#checkAction');
    await press('#nextAction');
    assert.match(await text('#round'), /^2\//);
  },
  async trivia({ press, text }) {
    await press('[data-choice=science]');await press('#startRound');
    const question = await text('#q-text');
    await press('#ans-grid button');
    assert.equal(Number(await text('#score-c')) + Number(await text('#score-w')), 1);
    await press('#trivia-undo');
    assert.equal(Number(await text('#score-c')) + Number(await text('#score-w')), 0);
    assert.equal(await text('#q-text'), question);
  },
  async typing({ press, text }) {
    for (const key of ['a', 'b', 'c', 'left', 'backspace']) await press('[data-key="' + key + '"]');
    assert.equal((await text('#editor')).toLowerCase(), 'ac');
    assert.equal(await text('#counter'), '2 characters');
  },
  async 'mad-libs'({ page, press, text }) {
    await press('#randomStoryButton');
    await page.locator('#word_0').fill('Pear');
    await press('#fillEmptyButton');
    await press('#makeStoryButton');
    assert.match(await text('#storyOutput'), /pear/i);
    await press('#editWordsButton');
    assert.equal(await page.locator('#word_0').inputValue(), 'Pear');
  },
  async adventure({ page, press, text }) {
    await page.waitForFunction(() => window.__LOGAN_CYOA_DEBUG__?.engine.isReady());
    for (let i = 0; i < 12 && await page.locator('#choices.waiting').count(); ++i) await press('#nextPageButton');
    const title = await text('#storyText');
    await press('#choices .choice');
    assert.notEqual(await text('#storyText'), title);
    await press('#backButton');
    assert.equal(await text('#storyText'), title);
  }
};

const fixture = await startStaticFixture({ directory: fileURLToPath(new URL('../', import.meta.url)) });
const browser = await chromium.launch(browserLaunchOptions);
let failures = 0, runs = 0;
try {
  for (const [width,height] of [[320,568], [390,844], [844,390], [1280,800]]) {
    const mobile = width < 1000;
    for (const [game, run] of Object.entries(cases)) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(game)) continue;
      ++runs;
      const page = await browser.newPage({ viewport: {width,height}, hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block' });
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      page.setDefaultTimeout(10000);
      const press = (selector, index = 0) => page.locator(selector).nth(index)[mobile ? 'tap' : 'click']();
      const text = async selector => (await page.locator(selector).first().innerText()).trim();
      try {
        await page.route('**/*', route => new URL(route.request().url()).origin === fixture.base ? route.continue() : route.abort());
        await page.goto(fixture.base + '/' + game + '/');
        await run({ page, press, text });
        assert.deepEqual(errors, []);
        console.log('PASS', width, game);
      } catch (err) {
        ++failures;
        console.error('FAIL', width, game, err.message, errors);
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
  await fixture.close();
}
console.log(runs - failures + '/' + runs + ' puzzle and learning flows passed');
if (failures) process.exitCode = 1;
