import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
import assert from 'node:assert/strict';
const {base,close}=await startStaticFixture();
const browser=await chromium.launch(browserLaunchOptions);
try{
  for(const id of ['sorry','tanks']){
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    p.setDefaultTimeout(15000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+'/');await p.waitForSelector('.app[data-initialized]');
    await p.evaluate(f=>window.ArcadeShell.openGame(f),id);
    const frame=p.frameLocator('#shellGameFrame');
    const group=frame.locator('[data-party-entry]');
    await group.first().waitFor({state:'attached'});
    for(const setup of [true,false]){
      const btn=setup?group.last():group.first();
      if(!setup)await frame.getByRole('button',{name:/^(Start Game|Quick Play)/i}).filter({visible:true}).first().click();
      for(const [width,height] of [[320,568],[740,360],[768,1024],[1024,768],[390,844]]){
        await p.setViewportSize({width,height});
        await p.waitForTimeout(210);
        await btn.scrollIntoViewIfNeeded();
        const hit=await btn.evaluate(el=>{
          const d=el.ownerDocument,r=el.getBoundingClientRect(),point=d.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return {ok:el.contains(point),wrong:point?.id,overflow:d.documentElement.scrollWidth-d.documentElement.clientWidth};
        });
        assert.ok(hit.ok&&hit.overflow<=2,JSON.stringify({id,width,setup,hit}));
        assert.equal(await p.locator('#partyTab').isVisible(),false);
      }
      await btn.click();
      await p.locator('.partySheet[open]').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.partySheet[open]').waitFor({state:'hidden'});
      console.log(id,setup?'setup':'game','Play Together accessible at five sizes');
    }
    await p.close();
  }
}finally{await browser.close();await close();}
