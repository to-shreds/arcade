import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';

const fixture = await startStaticFixture();
const browser = await chromium.launch(browserLaunchOptions);
const context = await browser.newContext({viewport:{width:450,height:800},serviceWorkers:'block'});
const page = await context.newPage();
const request = 'Scarlett and mom are Girls Rule, against dad and Logan, who are Girls Drool, alternating turns starting with mom, on the biggest board.';
const memory = {
  players:[{name:'Mom',team:1},{name:'Dad',team:2},{name:'Scarlett',team:1},{name:'Logan',team:2}],
  teamNames:['Girls Rule','Girls Drool'],size:'5x9',matchSize:2,turnRule:'always'
};
let proposals = 0;
let mock = memory;
const requests = [];
await page.route('https://jon-apps-ai.vercel.app/api/assist', async route => {
  proposals++;
  requests.push(route.request().postDataJSON());
  await route.fulfill({json:{provider:'Browser fixture',result:mock}});
});
const read = () => page.evaluate(() => window.MemoryGame.autosave.capture());
async function generate(instruction) {
  await page.locator('#personal-ai-instruction').fill(instruction);
  await page.locator('#personal-ai-token').fill('test-session-token-not-a-provider-key');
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
  await page.locator('#memoryAiSetup').click();
  await page.locator('#personal-ai-instruction').fill(request);
  await page.getByRole('button',{name:'Generate',exact:true}).click();
  assert.equal(proposals,0,'No request without adult approval');
  await generate(request);
  await page.getByRole('button',{name:'Start this game'}).click();
  assert.equal(requests[0].instruction,request);
  let state = await read();
  assert.equal(state.turn,1);
  assert.deepEqual(state.names.slice(0,4),['Mom','Dad','Scarlett','Logan']);
  assert.deepEqual(state.teams,[1,2,1,2]);
  assert.deepEqual(state.teamNames.slice(0,2),['Girls Rule','Girls Drool']);
  assert.deepEqual([state.cols,state.rows,state.turnRule],[5,9,'always']);
  assert.equal(state.teamMode,true);
  state = await attempt(true);
  assert.equal(state.turn,2,'Dad follows Mom after a match');
  assert.deepEqual(state.scores.slice(0,4),[1,0,0,0]);
  state = await attempt(false);
  assert.equal(state.turn,3,'Scarlett follows Dad after a miss');
  state = await attempt(true);
  assert.equal(state.turn,4,'Logan follows Scarlett after a match');
  state = await attempt(false);
  assert.equal(state.turn,1,'The rotation returns to Mom');
  await page.evaluate(saved => window.MemoryGame.autosave.restore(saved), state);
  assert.equal((await read()).turnRule,'always','New save preserves its rule');
  delete state.turnRule;
  await page.evaluate(saved => window.MemoryGame.autosave.restore(saved), state);
  assert.equal((await read()).turnRule,'miss','Existing saves keep the original rule');
  state = await attempt(true);
  assert.equal(state.turn,1,'The original rule still awards another turn after a match');
  console.log('PASS Memory family prompt, local turns on matches and misses, scores, and old/new saves');

  await page.goto(fixture.base+'/shuffleboard/');
  const button = page.getByRole('button',{name:'AI setup',exact:true});
  await button.click();
  assert.equal(await page.locator('#personal-ai-token').inputValue(),'','Adult token never persists');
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
  console.log('PASS Shuffleboard specific controls, model validation, consent and offline guard');

  for (const folder of ['chess','jigsaw','make-10','monopoly','regex-lab','robot-workshop','solitaire','tanks','upwords']) {
    await page.goto(`${fixture.base}/${folder}/`);
    assert.equal(await page.locator('.arcade-ai-setup').count(),1,`${folder} mounts its setup adapter`);
  }
  await page.goto(fixture.base+'/silly-face-lab/');
  assert.equal(await page.locator('.arcade-ai-setup').count(),0,'There is no unsupported settings button');
  console.log('PASS All game adapters mount; unsupported activity remains unchanged');
} finally {
  await browser.close();
  await fixture.close();
}
