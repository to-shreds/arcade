// Run from the repository root with node tools/stress-boards.mjs [folder ...].
// Use --vault-input for just the gamepad, keyboard and touch regressions.
// Every run uses a disposable browser profile. No actions go to a live room.
import assert from 'node:assert/strict';
import {chromium, browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
import {GenericRoomModel} from '../multiplayer/models/generic-room-model.js';
import {MemoryStorage} from '../multiplayer/models/room-model.js';

const fixture=await startStaticFixture();
const browser=await chromium.launch(browserLaunchOptions);
const sizes=[[320,568],[568,320],[390,844],[844,390],[1280,800]];
const snap = page => page.evaluate(()=>ArcadeSave.getAdapter().capture());
const check = async (page, selector) => page.locator(selector).first().waitFor({state:'visible'});
const tap = async (page, ...selectors) => {
  for(const selector of selectors) await page.locator(selector).first().tap();
};
async function pressCanvas(page,selector,x,y) {
  const {width,height}=await page.locator(selector).boundingBox();
  await page.locator(selector).tap({position:{x:width*x,y:height*y}});
}
const cases={
  async blackjack(p) {
    await tap(p,'#startRound','[onclick="BJGame.addBet(10)"]','#btn-deal');
    assert.notEqual((await snap(p)).phase,'betting');
  },
  async checkers(p) {
    await tap(p,'[onclick="CheckersGame.start(\'pvp\')"]');
    await pressCanvas(p,'#ck-canvas',0.5/8,5.5/8);
    await pressCanvas(p,'#ck-canvas',1.5/8,4.5/8);
    const state=await snap(p);
    assert.equal(state.turn,-1);
    assert.equal(state.board[4][1],1);
    assert.equal(state.board[5][0],0);
  },
  async chess(p) {
    await tap(p,'#modePvp');
    for (const square of [12,28,52,36,6,21]) await tap(p,'#board [data-sq="'+square+'"]');
    assert.equal((await snap(p)).moves.length,3);
    await tap(p,'#movesBtn','#prevBtn');
    assert.equal((await snap(p)).currentPly,2);
    await tap(p,'#lastBtn','#movesClose');
    assert.equal((await snap(p)).currentPly,3);
  },
  async dots(p) {
    await tap(p,'#dotsModePvp','#dotsStart');
    const {DC,DR}=await snap(p);
    assert.equal(DC,DR);
    for (const col of [0,1]) await pressCanvas(p,'#c',(col+.7)/(DC+.4),.7/(DR+.4));
    const state=await snap(p);
    assert.equal(state.HO[0][0],1);
    assert.equal(state.turn,2);
  },
  async solitaire(p) {
    await tap(p,'#startBtn','[data-action="draw-klondike"]');
    assert.equal(await p.locator('#moveCount').innerText(),'1');
    await tap(p,'#undoBtn');
    assert.equal(await p.locator('#moveCount').innerText(),'0');
  },
  async tanks(p) {
    await tap(p,'#quickPlay','#fire');
    await p.waitForFunction(()=>TanksGame.getDebug().animating);
    assert(await p.locator('#fire').isDisabled());
  },
  async upwords(p) {
    await p.locator('#mode').selectOption('hotseat');
    await tap(p,'#localStart');
    if(await p.locator('#handoff').isVisible()) await tap(p,'#showRack');
    await tap(p,'#rack [data-rack-index="0"]','#board [data-row="4"][data-col="4"]');
    const placements=await p.evaluate(()=>UpwordsGame.getDebug().placements);
    assert.deepEqual(placements.map(({row,col})=>[row,col]),[[4,4]]);
  },
  async memory(p) {
    await tap(p,'#startBtn','.card[data-index="0"]');
    await check(p,'.card.revealed');
    await tap(p,'.card[data-index="0"]');
    assert.equal(await p.locator('.card.revealed').count(),1);
  },
  async minesweeper(p) {
    await tap(p,'#startRound','#flagMode','#grid .cell');
    assert.equal(await p.locator('.cell.flagged').count(),1);
    await tap(p,'#grid .cell','#revealMode','#grid .cell');
    await check(p,'.cell.revealed');
    assert.equal(await p.locator('.cell.flagged').count(),0);
  },
  async 'tic-tac-toe'(p) {
    await tap(p,'[onclick="TicTacToe.start(\'pvp\')"]');
    for(const i of [0,3,1,4,2]) await tap(p,'.ttt-cell[data-i="'+i+'"]');
    assert.equal(await p.locator('.ttt-cell.ttt-win').count(),3);
  },
  async sorry(p) {
    await tap(p,'#startBtn');
    const before=await snap(p);
    await tap(p,'#cardDisplay');
    await p.waitForFunction(n=>ArcadeSave.getAdapter().capture().deck.length<n,before.deck.length);
  },
  async monopoly(p) {
    await tap(p,'#startBtn');
    if(await p.locator('#handoffReady').isVisible()) await tap(p,'#handoffReady');
    await tap(p,'[data-act="roll"]');
    await check(p,'.die');
    assert.equal(await p.locator('.die').count(),2);
  },
  async 'guess-who'(p) {
    await p.locator('#nickname').fill('Blue');
    await tap(p,'#create','#start','[data-character="ada"]','#modalActions button');
    await check(p,'#mySecret');
    await tap(p,'[data-character="cleo"]');
    assert.equal(await p.locator('.person.down').count(),1);
    await tap(p,'[data-character="cleo"]');
    assert.equal(await p.locator('.person.down').count(),0);
  },
  async 'retro-vault'(p) {
    if(inputOnly)return checkVaultControls(p);
    const games=await p.locator('#cards [data-game]').evaluateAll(list=>list.map(el=>el.dataset.game));
    assert(games.length>=26);
    for (const id of games) {
      await tap(p,'[data-game="'+id+'"]');
      assert.equal(new URL(p.url()).hash,'#'+id);
      await check(p,'#board');
      await tap(p,'#right');
      const unused={a:['snake','frog','merge','slider','sokoban'],b:games.filter(g=>!['asteroids','jetpack','blocks','sokoban','peg','flood','match','sudoku','pipes'].includes(g))};
      for (const key of ['a','b']) {
        const button=p.locator('[data-control='+key+']');
        assert.equal(await button.isVisible(),!unused[key].includes(id),id+' '+key);
        if(await button.isVisible()){
          assert(!['Action','Alt',''].includes(await button.locator('small').textContent()));
          await button.tap();
        }
      }
      await tap(p,'#gameMenu','#resume','#toVault');
      assert.equal(await p.locator('#cards [data-game]').first().getAttribute('data-game'),id);
      await check(p,'#vault');
    }
    console.log('Played '+games.length+' cabinets');
    await checkVaultControls(p);
  }
};

// Keep the real room model and its filtering, replace only HTTP and the second player.
async function guessRoom(p) {
  const model=new GenericRoomModel(new MemoryStorage());
  let a,b;
  await p.route('**/api/arcade/rooms**',async route=>{
    const req=route.request(),body=req.postDataJSON() || {};
    const headers={'access-control-allow-origin':fixture.base,'access-control-allow-headers':'authorization,content-type'};
    if(req.method()==='OPTIONS') return route.fulfill({headers,status:204});
    if(!a) {
      a=await model.create({...body,code:'ABC234'});
      b=await model.join({username:'Green',facePool:1});
    } else if(req.method()==='POST') {
      await model.act(a.token,body);
      if(body.type==='start') await model.act(b.token,{type:'choose',characterId:'ben',expectedVersion:(await model.load()).version});
    }
    await route.fulfill({headers,json:{...a,room:await model.state(a.token)}});
  });
}
async function checkVaultControls(p) {
  // Running inside the page lets the assertions distinguish a single control
  // event from a duplicate one without relying on frame rate or wall time.
  const checks=await p.evaluate(()=>{
    cancelAnimationFrame(raf);
    const results={};
    const pad={id:'Test pad',axes:[0,0],buttons:[]};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    const tiles=Array.from(document.querySelectorAll('button.tile'));
    tiles[0].focus();
    const below=tiles.find(t=>t.offsetTop>tiles[0].offsetTop);
    pad.axes[1]=1;readPad(1000);
    results.gamepad=!!below&&document.activeElement===below;
    pad.axes[1]=0;readPad(1250);pad.axes[1]=-1;readPad(1500);
    results.return=document.activeElement===tiles[0];
    delete navigator.getGamepads;
    const tap=()=>{
      for(const type of ['pointerdown','pointerup']){
        C.dispatchEvent(new PointerEvent(type,{pointerId:1,pointerType:'touch'}));
      }
    };
    openGame('jetpack',true);tap();
    results.singleBoost=s.d.vy===-85;
    s.score=15;s.d.coins=1;s.d.y=10;stepGame(.016);
    results.score=$('resultText').textContent==='1 barrier cleared · 1 power cell';
    const inView=id=>{
      const el=$(id),r=el.getBoundingClientRect();
      return r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    };
    results.result=inView('again')&&inView('resultGames');
    openGame('reversi',true);
    s.d.grid=Array.from({length:64},(_,i)=>i%2+1);
    reversiTurn(s.d);
    results.draw=$('resultTitle').textContent==='DRAW';
    openGame('sudoku',true);
    const r=C.getBoundingClientRect();
    results.board=r.height>=140&&r.width>=160;
    openGame('pipes',true);
    return results;
  });
  for(const [key,value] of Object.entries(checks)) assert(value,'Retro Vault '+key);
  await p.locator('#gameMenu').press('Enter');
  await check(p,'#menu');
  assert.equal(await p.evaluate(()=>s.d.moves),0,'Activating Menu must not rotate a pipe');
  await tap(p,'#resume');
  await p.keyboard.down('Enter');
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await tap(p,'[data-control=a]');
  await p.keyboard.up('Enter');
  assert.equal(await p.evaluate(()=>s.d.moves),2,'Lost key release does not swallow a new tap');
}

const inputOnly=process.argv.includes('--vault-input');
const only=inputOnly?['retro-vault']:process.argv.slice(2);
let passed=0,failed=0;
try {
  for(const [width,height] of sizes) for(const [game,play] of Object.entries(cases)) {
    if(only.length&&!only.includes(game)) continue;
    const p=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    p.setDefaultTimeout(15000);
    p.on('pageerror',e=>errors.push(String(e)));
    await p.route('**/*',r=>new URL(r.request().url()).origin===fixture.base?r.continue():r.abort());
    await p.routeWebSocket('**/*',socket=>socket.close());
    try {
      if(game==='guess-who') await guessRoom(p);
      await p.goto(fixture.base+'/'+game+'/');
      await play(p);
      await p.setViewportSize({width:height,height:width});
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      assert.deepEqual(errors,[]);
      console.log('PASS',width,height,game);
      passed++;
    } catch(e) {
      failed++;
      console.error('FAIL',width,height,game,e.stack,errors,await p.locator('body').innerText().then(t=>t.slice(0,350)).catch(()=>''));
      await p.screenshot({path:'test-results/stress-boards/'+game+'-'+width+'.png'}).catch(()=>{});
    } finally { await p.close(); }
  }
} finally {await browser.close();await fixture.close();}
console.log({passed,failed});
if(failed||!passed)process.exitCode=1;
