import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const fixture = await startStaticFixture();
const browser = await chromium.launch(browserLaunchOptions);
const context = await browser.newContext({viewport:{width:450,height:800},serviceWorkers:'block'});
const page = await context.newPage();
const request = 'Ava and Lee are Red Stars, against Jo and Eli, who are Blue Sky, alternating turns starting with Lee, on the biggest board.';
const memory = {
  players:[{name:'Lee',team:1},{name:'Jo',team:2},{name:'Ava',team:1},{name:'Eli',team:2}],
  teamNames:['Red Stars','Blue Sky'],size:'5x9',matchSize:2,turnRule:'always'
};
let proposals = 0;
let mock = memory;
let serviceUnavailable = false;
let holdReply = null;
const requests = [];
await page.route('https://jon-apps-ai.vercel.app/api/arcade-setup', async route => {
  proposals++;
  requests.push(route.request().postDataJSON());
  assert.equal(requests.at(-1).routingVersion,3,'Fallback-consented client contract');
  if(holdReply)await holdReply;
  assert.equal(route.request().headers().authorization,undefined,'No client credential is sent');
  if(serviceUnavailable){await route.fulfill({status:429,json:{error:'Free game setup has reached its request limit. Use the regular settings or try later.'}});return;}
  await route.fulfill({json:{provider:'OpenAI',result:mock,usage:{total_tokens:999}}});
});
const read = () => page.evaluate(() => window.MemoryGame.autosave.capture());
async function generate(instruction) {
  await page.locator('#personal-ai-instruction').fill(instruction);
  assert.equal(await page.locator('#personal-ai-token').count(),0,'No token input');
  await page.locator('#personal-ai-consent').check();
  await page.getByRole('button',{name:'Generate',exact:true}).click();
}
async function attempt(match) {
  const turn = await read();
  const ready = page.locator('#turnOverlay button').first();
  if (await ready.isVisible()) await ready.click();
  const left = turn.deck.findIndex(card => card && !turn.matchedKeys.includes(card.key));
  const right = turn.deck.findIndex((card,index) => card && index!==left && !turn.matchedKeys.includes(card.key) && (card.key===turn.deck[left].key)===match);
  assert.notEqual(left,-1);
  assert.notEqual(right,-1);
  await page.locator(`#board .card[data-index="${left}"]`).click();
  await page.locator(`#board .card[data-index="${right}"]`).click();
  await page.waitForFunction(() => window.MemoryGame.autosave.capture().revealed.length===0);
  return read();
}
try {
  await page.goto(fixture.base+'/memory/');
  await page.locator('#memoryCustom summary').click();
  await page.locator('#memoryAiSetup').click();
  await page.locator('#personal-ai-instruction').fill(request);
  assert.equal(await page.locator('#personal-ai-token').count(),0,'No token input');
  await page.getByRole('button',{name:'Generate',exact:true}).click();
  assert.equal(proposals,0,'No request without approval');
  serviceUnavailable=true;
  await generate(request);
  await page.getByRole('status').filter({hasText:'request limit'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Start this game'}).isEnabled(),false);
  serviceUnavailable=false;
  let release;holdReply=new Promise(resolve=>release=resolve);
  const before=proposals;
  await generate(request);
  await page.getByRole('status').filter({hasText:'Preparing settings'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Generate',exact:true}).isEnabled(),false);
  assert.equal(await page.getByRole('button',{name:'Start this game'}).isEnabled(),false);
  release();holdReply=null;
  await page.getByRole('status').filter({hasText:'Review the proposal'}).waitFor();
  assert.doesNotMatch(await page.locator('#personal-ai-dialog [role=status]').textContent(),/1min|OpenRouter|tokens|fallback/i);
  assert.equal(proposals,before+1,'One browser request for server fallback');
  await page.getByRole('button',{name:'Start this game'}).click();
  assert.equal(requests[0].instruction,request);
  let state = await read();
  assert.equal(state.turn,1);
  assert.deepEqual(state.names.slice(0,4),['Lee','Jo','Ava','Eli']);
  assert.deepEqual(state.teams,[1,2,1,2]);
  assert.deepEqual(state.teamNames.slice(0,2),['Red Stars','Blue Sky']);
  assert.deepEqual([state.cols,state.rows,state.turnRule],[5,9,'always']);
  assert.equal(state.teamMode,true);
  state = await attempt(true);
  assert.equal(state.turn,2,'Jo follows Lee after a match');
  assert.deepEqual(state.scores.slice(0,4),[1,0,0,0]);
  state = await attempt(false);
  assert.equal(state.turn,3,'Ava follows Jo after a miss');
  state = await attempt(true);
  assert.equal(state.turn,4,'Eli follows Ava after a match');
  state = await attempt(false);
  assert.equal(state.turn,1,'The rotation returns to Lee');
  await page.evaluate(saved => window.MemoryGame.autosave.restore(saved), state);
  assert.equal((await read()).turnRule,'always','New save preserves its rule');
  delete state.turnRule;
  await page.evaluate(saved => window.MemoryGame.autosave.restore(saved), state);
  assert.equal((await read()).turnRule,'miss','Existing saves keep the original rule');
  state = await attempt(true);
  assert.equal(state.turn,1,'The original rule still awards another turn after a match');
  await page.locator('#menuBtn').click();
  await page.locator('#memoryAiMenu').click();
  await generate(request);
  page.once('dialog',dialog=>dialog.dismiss());
  await page.getByRole('button',{name:'Start this game'}).click();
  await page.getByRole('status').filter({hasText:'Current game preserved'}).waitFor();
  assert.deepEqual((await read()).matchedKeys,state.matchedKeys,'Declining a replacement keeps the existing game');
  console.log('PASS Memory family prompt, local turns on matches and misses, scores, and old/new saves');

  await page.goto(fixture.base+'/shuffleboard/');
  const button = page.getByRole('button',{name:'AI setup',exact:true});
  await button.click();
  assert.equal(await page.locator('#personal-ai-token').count(),0,'No token input in other game adapters');
  mock={settings:{playerCount:'4',ends:8,puckSize:'2',difficulty:'hard'},summary:'Prepare a four-player game.'};
  await generate('Four players, eight ends, small pucks, hard.');
  await page.getByRole('button',{name:'Fill game settings'}).click();
  assert.equal(await page.locator('#playerCount').inputValue(),'4');
  assert.equal(await page.locator('#ends').inputValue(),'8');
  assert.equal(await page.locator('#puckSize').inputValue(),'2');
  assert.equal(await page.locator('#difficulty').inputValue(),'hard');
  assert.equal(await page.locator('#modalBack').getAttribute('aria-hidden'),'false','Setup does not start a game');
  await button.click();
  mock={settings:{ends:25},summary:'Invalid board settings.'};
  await generate('25 ends.');
  await page.getByRole('status').filter({hasText:'invalid'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Fill game settings'}).isEnabled(),false);
  await page.getByRole('button',{name:'Close',exact:true}).last().click();
  await page.evaluate(() => {window.ArcadeNative={hasOfflineArchive:()=>true};});
  const onlineAttempts=proposals;
  await button.click();
  await generate('Four players.');
  await page.getByRole('status').filter({hasText:'unavailable in Nearby or offline'}).waitFor();
  assert.equal(proposals,onlineAttempts,'Offline builds do not attempt a provider request');
  await page.locator('#personal-ai-dialog').getByRole('button',{name:'Close',exact:true}).click();
  await page.evaluate(() => {
    delete window.ArcadeNative;
    window.ArcadeShell={getNearbyState:()=>({active:true})};
  });
  await button.click();
  await generate('Four players.');
  await page.getByRole('status').filter({hasText:'unavailable in Nearby or offline'}).waitFor();
  assert.equal(proposals,onlineAttempts,'Nearby mode does not attempt a provider request');
  console.log('PASS Shuffleboard specific controls, model validation, consent, offline, and Nearby guards');

  const gameCases = [
    {folder:'chess', instruction:'Set computer difficulty to eight.', settings:{diffRange:8}, values:{'#diffRange':'8'}, label:['#diffLabel','8']},
    {folder:'jigsaw', instruction:'Use a five by five grid and glow on the pieces.', settings:{diffSel:'4',glowChk:true}, values:{'#diffSel':'4'}, checked:'#glowChk'},
    {folder:'make-10', instruction:'End the game after collecting 15 cards.', settings:{goalSlider:15}, values:{'#goalSlider':'15'}, label:['#goalValue','15 cards']},
    {
      folder:'monopoly', instruction:'Four players, $2,200 each, $250 for GO, and a Free Parking jackpot.',
      settings:{playerCount:4,startingCash:2200,goSalary:250,freeParking:true},
      values:{'#startingCash':'2200','#goSalary':'250'}, checked:'#freeParking',
      selected:['#modeChoice [data-mode="custom"].selected','#playerCount [data-count="4"].selected']
    },
    {
      folder:'regex-lab', instruction:'Give me 20 advanced Repair Shop puzzles.',
      settings:{modeChoices:'repair',difficultyChoices:'4',sessionLength:'20'}, values:{'#sessionLength':'20'},
      selected:['#modeChoices [data-mode="repair"].selected','#difficultyChoices [data-level="4"].selected']
    },
    {folder:'robot-workshop', instruction:'Set Endless Orders to Chief.', settings:{difficulty:'3'}, values:{'#difficulty':'3'}},
    {folder:'solitaire', instruction:'Set up four-suit Spider.', settings:{variantCards:'spider',suitCount:'4'}, values:{'#suitCount':'4'}, selected:['#variantCards [data-variant="spider"].selected']},
    {folder:'tanks', instruction:'Two people here on flat terrain.', settings:{mode:'hotseat',terrain:'flat'}, values:{'#mode':'hotseat','#terrain':'flat'}},
    {folder:'upwords', instruction:'Set the computer to Hard.', settings:{difficulty:'hard'}, values:{'#difficulty':'hard'}}
  ];
  for (const game of gameCases) {
    await page.goto(`${fixture.base}/${game.folder}/`);
    const setup = page.locator('.arcade-ai-setup');
    assert.equal(await setup.count(),1,`${game.folder} mounts one setup adapter`);
    await setup.click();
    mock={settings:game.settings,summary:'Review these game settings.'};
    await generate(game.instruction);
    const apply = page.getByRole('button',{name:'Fill game settings'});
    await page.getByRole('status').filter({hasText:'Review the proposal'}).waitFor();
    if (game.folder==='monopoly') {
      assert.match(await page.locator('#personal-ai-dialog pre').innerText(),/Game style: Custom/);
      assert.equal(await page.locator('#customOptions').isVisible(),false,'Review leaves existing settings intact');
    }
    if (game.folder==='make-10') {
      const context=JSON.parse(requests.at(-1).context);
      assert.equal(context.choices.find(field=>field.id==='goalSlider').label,'Game length (cards collected)');
    }
    await apply.click();
    assert.equal(await setup.isVisible(),true,`${game.folder} still waits for the player to start`);
    for (const [selector,value] of Object.entries(game.values)) assert.equal(await page.locator(selector).inputValue(),value);
    if (game.checked) assert.equal(await page.locator(game.checked).isChecked(),true);
    if (game.label) assert.equal(await page.locator(game.label[0]).innerText(),game.label[1]);
    for (const selector of game.selected || []) assert.equal(await page.locator(selector).count(),1);
    if (game.folder==='monopoly') {
      await page.locator('#startBtn').click();
      const gameState = await page.evaluate(() => window.MonopolyGame.getState());
      assert.equal(gameState.mode,'custom');
      assert.deepEqual(gameState.players.map(player=>player.cash),[2200,2200,2200,2200]);
      assert.equal(gameState.settings.goSalary,250);
      assert.equal(gameState.settings.freeParking,true);
    }
  }
  await page.goto(fixture.base+'/silly-face-lab/');
  assert.equal(await page.locator('.arcade-ai-setup').count(),0,'There is no unsupported settings button');
  console.log('PASS Every game adapter fills its game controls and keeps the manual start gate');
} finally {
  await browser.close();
  await fixture.close();
}
