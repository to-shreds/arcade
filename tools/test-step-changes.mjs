import assert from 'node:assert/strict';
import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
const {base,close}=await startStaticFixture();
const browser=await chromium.launch(browserLaunchOptions);
try {
  for (const mode of ['browser','native-events','none']) {
    const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true});
    page.setDefaultTimeout(12000);
    await page.addInitScript(mode=>{
      window.calls=[];
      const speak=text=>window.calls.push(text);
      const cancel=()=>window.calls.push(null);
      Object.defineProperty(window,'speechSynthesis',{configurable:true,value:mode==='browser'?{speak:u=>speak(u.text),cancel}:undefined});
      window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
      if(mode==='native-events') window.ArcadeNative={speak,stopSpeech:cancel,speakWithId:speak};
    },mode);
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base);await page.waitForSelector('.app[data-initialized]');
    const frame=page.frameLocator('#shellGameFrame'),label=page.locator('#nextStep span');
    const start=async id=>{
      await page.evaluate(id=>window.ArcadeShell.openGame(id),id);
      await frame.getByRole('button',{name:/^start game/i}).filter({visible:true}).first().click();
    };
    const read=()=>page.locator('#nextStep [aria-label="Read this instruction aloud"]').click();
    const wait=async pattern=>label.filter({hasText:pattern}).waitFor({state:'visible'});
    const home=async()=>{await page.evaluate(()=>window.ArcadeShell.goHome());await page.locator('#nextStep').waitFor({state:'detached'});};
    const log=()=>page.evaluate(()=>window.calls);
    await start('memory');await wait(/turn over a card/i);
    assert.equal((await log()).filter(Boolean).length,0);
    const a=await label.innerText();await read();
    if(mode==='none'){
      await wait(/No voice available/);
    }else{
      await read();
      assert.deepEqual((await log()).filter(Boolean),[a,a]);
    }
    await frame.locator('#board .card').first().click();await wait(/choose a matching card/i);
    if(mode!=='none'){
      assert.equal((await log()).at(-1),null);
      await read();assert.equal((await log()).at(-1),await label.innerText());
    }
    await home();
    if(mode!=='none')assert.equal((await log()).at(-1),null);
    console.log('Passed',mode,'speech behavior and Memory transition.');
    if(mode==='browser'){
      await start('minesweeper');await wait(/covered square/i);
      await frame.locator('#flagMode').click();await wait(/to flag it/i);
      await frame.locator('#revealMode').click();await wait(/covered square/i);await home();
      await start('codebreaking');await wait(/spot 1/i);
      for(let i=0;i<3;i++){
        await frame.locator('#palette button').nth(i).click();
        await wait(i===2?/try code/i:new RegExp('spot '+(i+2)));
      }
      await frame.locator('#erase').click();await wait(/spot 3/i);
      await frame.locator('#palette button').first().click();await wait(/try code/i);
      await frame.locator('#unlock[data-next-control]').click();
      await wait(/last clues|round over/i);await home();
      console.log('Passed flag, reveal, code entry, erase, feedback and recovery.');
    }
    await page.close();
  }
} finally {await browser.close();await close();}
