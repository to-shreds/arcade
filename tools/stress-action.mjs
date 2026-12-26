// Standalone, offline Chromium gameplay checks. Optional positional arguments filter folders.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { startStaticFixture } from './static-fixture.mjs';

const site = await startStaticFixture({ directory: fileURLToPath(new URL('../', import.meta.url)) });
const browser = await chromium.launch({
  ...browserLaunchOptions,
  args: [...browserLaunchOptions.args, '--disable-accelerated-2d-canvas', '--disable-gpu-compositing'],
});

async function drag(p, x, y, dx, dy) {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y + dy, { steps: 5 });
  await p.mouse.up();
}

async function rotate(p, state, radius) {
  const { width, height } = p.viewportSize();
  const first = radius(await state());
  assert(first > 0);
  for (const [w, h] of [[height, width], [width, height]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForFunction(wide => {
      const b = ArcadeSave.getAdapter().capture().bounds;
      return (b.w > b.h) === wide;
    }, w > h);
  }
  assert(Math.abs(radius(await state()) - first) < 0.01, 'rotation changed target size');
}

async function cooperative(p, group) {
  await p.tap('#startBtn');
  const state = () => p.evaluate(() => __arcadeDebug.getState());
  const s = await state();
  const target = s[group][0], c = await p.locator('#gameCanvas').boundingBox();
  const x = c.x + target.x * c.width / s.W, y = c.y + target.y * c.height / s.H;
  await p.mouse.move(x, y);
  await p.mouse.down();
  try {
    await p.waitForFunction(([key, health]) => {
      const s = __arcadeDebug.getState();
      return s.activePointers === 1 && s[key].reduce((v,t) => v+t.health, 0) < health;
    }, [group, s[group].reduce((v,t) => v+t.health, 0)]);
  } finally { await p.mouse.up(); }
  assert.equal((await state()).activePointers, 0);
}

const games = {
  async balloons(p) {
    await p.tap('[onclick="BalloonGame.start()"]');
    const state = () => p.evaluate(() => BalloonGame.captureState());
    await p.waitForFunction(() => BalloonGame.captureState().balloons.length > 0);
    await rotate(p, state, s => s.balloons[0].r);
    await p.waitForFunction(() => BalloonGame.captureState().balloons.some(b => b.y < innerHeight-20 && b.y > 100));
    const s = await state(), b = s.balloons.find(b => b.y < s.bounds.h-20 && b.y > 100);
    await p.touchscreen.tap(b.x, b.y);
    const after = await state();
    assert(after.cUnicorn + after.cNorm > 0);
  },
  // The unreleased Baseball entry remains hidden in the catalog.
  async baseball(p) {
    await p.tap('[data-game="derby"]');
    await p.tap('#play');
    await p.tap('#swing');
    assert.equal(await p.locator('#inning').textContent(), '1/10');
  },
  async maze(p) {
    await p.tap('[onclick="MazeGame.start(12,12)"]');
    const state = () => p.evaluate(() => MazeGame.autosave.capture());
    for (let i = 0; i < 4; i++) {
      const s = await state();
      const d = s.grid[s.py][s.px].w.findIndex(wall => !wall);
      await p.tap('[aria-label="Move '+['up','right','down','left'][d]+'"]');
      assert.equal((await state()).steps, i + 1);
    }
  },
  async 'mini-golf'(p) {
    await p.tap('#mg-play-main');
    await p.tap('#mg-power-slider');
    await p.tap('#mg-shoot-btn');
    assert.equal(await p.evaluate(() => MiniGolfAutosave.capture().totalStrokes), 1);
  },
  async 'orb-slicer'(p) {
    await p.tap('#orb-ov-btn');
    const state = () => p.evaluate(() => OrbSlicer.captureState());
    await p.waitForFunction(() => OrbSlicer.captureState().projectiles.some(b => b.y < innerHeight-50), null, {timeout:20000});
    await rotate(p, state, s => s.projectiles[0].radius);
    const b = (await state()).projectiles[0];
    // Sweep upward through the moving target, including launches close to either edge.
    const { width, height } = p.viewportSize();
    const x = Math.max(2,Math.min(width-2,b.x));
    await drag(p, x, Math.min(height-5,b.y+14), 0, -110);
    assert.equal((await state()).score, 10);
  },
  async 'bounce-boxes'(p) {
    const c = await p.locator('#c').boundingBox();
    await drag(p, c.x+c.width/2, c.y+c.height/2, 62, 0);
    const s = await p.evaluate(() => BounceBoxesSaveAdapter.captureState());
    assert(s.grow || s.runWalls || s.lives < 3);
    await p.tap('#pauseBtn');
    const paused = await p.evaluate(() => {
      const a = BounceBoxesSaveAdapter, s = a.captureState();
      s.slowRemainingMs = 5000;
      s.powerSpawnCooldown = 1500;
      a.restoreState(s);
      return a.captureState();
    });
    assert(paused.paused);
    const { width, height } = p.viewportSize();
    await p.setViewportSize({ width: height, height: width });
    await p.waitForFunction(wide => {
      const { bounds } = BounceBoxesSaveAdapter.captureState();
      return (bounds.w > bounds.h) === wide;
    }, height > width);
    await p.waitForFunction(() => {
      const { bounds, arena } = BounceBoxesSaveAdapter.captureState();
      return arena.x >= 0 && arena.y >= 0 && arena.x+arena.w <= bounds.w && arena.y+arena.h <= bounds.h;
    });
    const after = await p.evaluate(() => BounceBoxesSaveAdapter.captureState());
    for (const key of ['runElapsedMs','slowRemainingMs','powerSpawnCooldown'])
      assert.equal(after[key], paused[key], key + ' changed while paused');
    assert.deepEqual(after.grid.data, paused.grid.data);
    await p.tap('[data-tab="settings"]');
    await p.tap('#parOff');
    assert(await p.locator('#parOff').evaluate(el => el.classList.contains('on')));
    await p.tap('#resumeBtn');
    assert(!await p.evaluate(() => BounceBoxesSaveAdapter.captureState().paused));
    await p.tap('#pauseBtn');
    await p.tap('#restartBtn');
    const fresh = await p.evaluate(() => BounceBoxesSaveAdapter.captureState());
    assert(!fresh.grow && !fresh.runWalls && fresh.lives === 3);
  },
  async shuffleboard(p) {
    await p.tap('#btnApply');
    const state = () => p.evaluate(() => ShuffleboardAutosave.capture());
    const b = await p.locator('#board').boundingBox();
    const puck = (await state()).pucks.find(q => q.isCurrent);
    await drag(p, b.x + b.width/2, b.y + b.height/2 + (puck.y-.5)*Math.max(160,b.height-16), 0, 40);
    assert.equal((await state()).shotsFiredInEnd, 1);
  },
  async simon(p) {
    await p.tap('#si-menu [onclick="SimonGame.start()"]');
    await p.waitForFunction(() => SimonAutosave.capture().phase === 'input');
    await p.tap('#si-' + await p.evaluate(() => SimonAutosave.capture().seq[0]));
    await p.waitForFunction(() => SimonAutosave.capture().seq.length === 2);
  },
  async trail(p) {
    const b = await p.locator('#trail-canvas').boundingBox();
    await drag(p, b.x+b.width/3, b.y+b.height/2, 60, 40);
    assert(await p.evaluate(() => TrailGame.captureState().strokes.some(s => s.points.length > 2)));
  },
  async 'bug-squish'(p) {
    await cooperative(p, 'bugs');
    await rotate(p, () => p.evaluate(() => CoopSaveAdapter.capture()), s => s.foods[0].r);
  },
  'firefighter-frenzy': p => cooperative(p, 'targets'),
  'monster-dentist': p => cooperative(p, 'spots'),
  async bowling(p) {
    await p.tap('#start');
    const before = await p.evaluate(() => BowlingGame.getState());
    await p.tap('#roll');
    assert(await p.isDisabled('#aim'));
    await p.waitForFunction(() => !BowlingAutosave.capture().rolling);
    assert.equal(await p.evaluate(() => BowlingAutosave.capture().rollNumber), 1);
    assert.equal(await p.evaluate(() => BowlingGame.getState().players[0].frames[0].rolls.length), 1);
    assert(await p.isEnabled('#aim'));
    await p.tap('#undo');
    assert.deepEqual(await p.evaluate(() => BowlingGame.getState()), before);
    assert.equal(await p.evaluate(() => BowlingAutosave.capture().rollNumber), 0);
    // Bonus rolls after a spare start on a fresh rack, even if the last two rolls total ten.
    for (const [rolls, marks] of [[[4,6,4],'4 / 4'],[[10,6,4],'X 6 /'],[[10,10,10],'X X X']]) {
      await p.evaluate(rolls => {
        const s = BowlingAutosave.capture();
        s.players[0].frames[9].rolls = rolls;
        BowlingAutosave.restore(s);
      }, rolls);
      assert.equal(await p.locator('.frame .marks').last().textContent(), marks);
    }
    // Independently tally bonuses as the pins fall. No lookahead or frame offsets.
    const failedSeed = await p.evaluate(() => {
      for(let i=0;i<2500;i++) {
        let seed=innerWidth*10000+i;
        const knock = remaining => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) % (remaining+1);
        let total=0,pending=[];
        const frames=[];
        for(let j=0;j<10;j++) {
          const rolls=[];
          const roll = available => {
            const n=knock(available);
            total += n*(1+pending.length);
            pending=pending.map(k=>k-1).filter(k=>k>0);
            rolls.push(n);
            return n;
          };
          const a=roll(10);
          if(j<9) {
            if(a===10) pending.push(2);
            else if(a+roll(10-a)===10) pending.push(1);
          } else {
            const b=roll(a===10 ? 10 : 10-a);
            if(a===10) roll(b===10 ? 10 : 10-b);
            else if(a+b===10) roll(10);
          }
          frames.push({rolls});
        }
        if(BowlingGame.scoreFrames(frames).total!==total) return innerWidth*10000+i;
      }
      return null;
    });
    assert.equal(failedSeed, null, 'score mismatch for seed '+failedSeed);
  },
  async 'train-trouble'(p) {
    await p.tap('#startJobBtn');
    await p.tap('#send-t1');
    await p.waitForFunction(() => TrainTrouble.capture().rail.time > 0);
    await p.tap('#pauseBtn');
    assert(await p.evaluate(() => TrainTrouble.capture().paused));
  },
  async 'robot-workshop'(p) {
    for (const id of ['startCampaign','port-A-out-0','port-O0-in-0','runBtn']) await p.tap('#'+id);
    assert(await p.evaluate(() => RobotWorkshop.getState().won));
  },
  async 'monster-forge'(p) {
    await p.tap('#emptyStarter');
    await p.tap('[data-starter="dragon"]');
    const count = () => p.evaluate(() => MonsterForgeAutosave.capture().monster.items.length);
    const n = await count();
    assert(n > 0);
    await p.tap('[data-tool="build"]');
    await p.tap('[data-category="Limbs"]');
    await p.tap('[data-part="claw"]');
    assert.equal(await count(), n+1);
    await p.tap('#undoBtn');
    assert.equal(await count(), n);
  },
  async 'mouse-lab'(p) {
    for (let i = 0; i < 5; i++) await p.locator('.target').click();
    await p.locator('#next').waitFor({state:'visible'});
    await p.tap('#next');
    assert.equal(await p.locator('#lesson-title').textContent(), 'Aim');
  },
};

let passed = 0, failed = 0;
try {
  for (const [width,height] of [[320,568],[844,390],[390,844],[1280,800]]) {
    const entries = Object.entries(games).sort(([a],[b]) => Number(b==='orb-slicer') - Number(a==='orb-slicer'));
    async function runGame([name,test]) {
      if (process.argv.length>2 && !process.argv.slice(2).includes(name)) return;
      const p = await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
      p.setDefaultTimeout(10000);
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      try {
        await p.route('**/*', r => r.request().url().startsWith(site.base+'/') ? r.continue() : r.abort());
        await p.goto(site.base+'/'+name+'/');
        await test(p);
        assert.deepEqual(errors, []);
        console.log('PASS', width, name);
        passed++;
      } catch(e) {
        console.error('FAIL', width, name, errors, e.stack);
        failed++;
      } finally { await p.close(); }
    }
    async function queue(){ while(entries.length) await runGame(entries.shift()); }
    await Promise.all([queue(),queue()]);
  }
} finally { await browser.close(); await site.close(); }
console.log({passed,failed});
assert(passed > 0 && !failed);
