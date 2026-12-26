// Run with CHROMIUM_PATH set if needed. The local route serves only Arcade files.
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch(browserLaunchOptions);
try{
  const context=await browser.newContext({hasTouch:true,viewport:{width:780,height:390},serviceWorkers:'block'});
  const errors=[];
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='http://localhost')return route.abort();
    const path=fileURLToPath(new URL('..'+url.pathname,import.meta.url));
    try{await route.fulfill({path});}catch{await route.abort();}
  });
  const page=await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost/index.html');
  await page.evaluate(()=>ArcadeShell.openSettings());
  assert.equal(await page.locator('#turnEmphasis').getAttribute('aria-pressed'),'false');
  await page.click('#turnEmphasis');
  await page.selectOption('#turnDuration','0');
  const starts={
    memory:"#memoryCustom summary|#playersChoices [data-value='2']|#startBtn",
    'tic-tac-toe':null,
    checkers:null,
    chess:'#modePvp',
    monopoly:'#startBtn',sorry:'#startBtn',bowling:'#countPicker button:nth-child(2)|#start',
    'make-10':'#playerButtons button:nth-child(2)|#startBtn',
    blackjack:'[data-choice="2"]|#startRound',shuffleboard:'#btnApply',
    upwords:'#localStart',tanks:'#localStart',dots:null
  };
  for(const [game,buttons] of Object.entries(starts)){
    await page.goto('http://localhost/'+game+'/index.html');
    assert.equal(await page.locator('#arcade-turn-cue').count(),0,game);
    await page.evaluate(({game,buttons})=>{
      if(game==='dots'){DotsGame.setMode('pvp');DotsGame.startGame(5,5);return;}
      if(game==='checkers'){CheckersGame.start('pvp');return;}
      if(game==='tic-tac-toe'){TicTacToe.start('pvp');return;}
      if(['shuffleboard','upwords','tanks'].includes(game)){
        const el=document.querySelector(game==='shuffleboard'?'#playerCount':'#mode');
        el.value=game==='shuffleboard'?'2':'hotseat';
        el.dispatchEvent(new Event('change',{bubbles:true}));
      }
      buttons.split('|').forEach(s=>document.querySelector(s).click());
    },{game,buttons});
    const card=page.locator('#arcade-turn-cue section');
    await card.waitFor({state:'visible'});
    const color=await page.locator('#arcade-turn-cue').evaluate(el=>el.style.getPropertyValue('--cue'));
    assert.ok(await page.evaluate(value=>CSS.supports('color',value),color),game);
    await page.touchscreen.tap(390,195);
    await card.waitFor({state:'hidden'});
    assert.ok(await page.locator('#arcade-turn-cue .badge').isVisible());
    console.log('PASS',game);
  }
  await page.goto('http://localhost/tic-tac-toe/index.html');
  await page.evaluate(()=>{
    window.spoken=[];
    speechSynthesis.speak=u=>window.spoken.push(u.text);
    ArcadeTurns.set({enabled:true,speech:true,duration:1000});
    TicTacToe.start('pvp');
  });
  const card=page.locator('#arcade-turn-cue section');
  await card.waitFor({state:'visible'});
  await page.touchscreen.tap(390,195);
  assert.ok(await card.isVisible());
  await card.waitFor({state:'hidden'});
  await page.locator('#ttt-board .ttt-cell').first().click();
  await card.waitFor({state:'visible'});
  assert.deepEqual(await page.evaluate(()=>window.spoken),['X’s turn!','O’s turn!']);
  await page.evaluate(()=>ArcadeTurns.set({enabled:false}));
  assert.equal(await page.locator('#arcade-turn-cue').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('PASS timed turn, speech requests and disabling');
}finally{await browser.close();}
