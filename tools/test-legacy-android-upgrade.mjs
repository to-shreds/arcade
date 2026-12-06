#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
import { needsLegacyAndroidUpgrade } from '../arcade-shell.js';

const bridge = { openManager(){} };
const ua = version => 'Mozilla/5.0 (Linux; Android 11; Tablet) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 ArcadePlatform/' + version;
for (const version of ['2.3.0','2.4.0','2.4.99','1.9.9']) assert.equal(needsLegacyAndroidUpgrade(ua(version), bridge), true);
for (const version of ['2.5.0','2.5.1','2.10.0','3.0.0','2.4.0bad','2.4','unknown']) assert.equal(needsLegacyAndroidUpgrade(ua(version), bridge), false);
assert.equal(needsLegacyAndroidUpgrade(ua('2.4.0'), null), false);
assert.equal(needsLegacyAndroidUpgrade('Windows ArcadePlatform/2.4.0', bridge), false);
const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const mime = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png' };
const server = createServer(async (request,response)=>{
  try{
    const path = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    const file = resolve(root,'.'+(path.endsWith('/')?path+'index.html':path));
    if(!file.startsWith(root+sep)){response.writeHead(403).end();return;}
    response.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(await readFile(file));
  }catch{if(!response.headersSent)response.writeHead(404);response.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base = 'http://127.0.0.1:'+server.address().port;
const url = 'https://raw.githubusercontent.com/to-shreds/arcade/main/releases/Arcade-v2.5.0.apk';
const filesZip = 'https://codeload.github.com/to-shreds/arcade/zip/refs/heads/main';
const cases = [
  {version:'2.3.0',bridge:true,visible:true,viewport:{width:320,height:568},copy:'legacy'},
  {version:'2.4.0',bridge:true,visible:true,viewport:{width:844,height:390},copy:'clipboard'},
  {version:'2.4.0',bridge:true,visible:true,viewport:{width:390,height:844},copy:'failure'},
  {version:'2.5.0',bridge:true,visible:false},
  {version:'2.10.0',bridge:true,visible:false},
  {version:'2.4.0',bridge:false,visible:false},
  {version:null,bridge:true,visible:false},
  {version:null,bridge:false,visible:false}
];
let browser;
try{
  browser=await chromium.launch(browserLaunchOptions);
  for(const c of cases){
    const context=await browser.newContext({viewport:c.viewport||{width:390,height:844},...(c.version?{userAgent:ua(c.version)}:{})});
    await context.addInitScript(({bridge,copy})=>{
      if(bridge)window.ArcadeNative={openManager(){},arcadeReady(){},setNearbyNetworkPaused(){},hasOfflineArchive(){return false;},setGameOrientation(){}};
      if(copy){
        document.execCommand=command=>{if(command==='copy'&&copy==='legacy'){window.__copied=document.activeElement.value;return true;}return false;};
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{if(copy==='clipboard'){window.__copied=value;return;}throw Error('blocked');}}});
      }
    },{bridge:c.bridge,copy:c.copy||null});
    const page=await context.newPage();
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>requests.push(r.url()));
    await page.goto(base+'/');
    await page.waitForFunction(()=>window.ArcadeShell&&document.querySelector('#grid .card'));
    const banner=page.locator('#legacyAndroidUpgrade');
    assert.equal(await banner.count(),c.visible?1:0);
    if(c.visible){
      assert.equal(await banner.isVisible(),true);
      const bounds=await page.evaluate(()=>({grid:document.getElementById('grid').getBoundingClientRect().height,width:document.documentElement.scrollWidth,viewport:innerWidth}));
      assert.ok(bounds.grid>=95,'game grid stays usable');
      assert.ok(bounds.width<=bounds.viewport+1,'no horizontal overflow');
      await page.locator('#reload').click();
      await banner.click();
      const details=page.locator('#legacyAndroidUpgradeDetails');
      await details.waitFor({state:'visible'});
      assert.equal(await page.locator('#legacyAndroidUpgradeUrl').inputValue(),url);
      await page.locator('#legacyAndroidUpgradeCopy').click();
      if(c.copy==='failure'){
        await page.waitForFunction(()=>document.querySelector('#legacyAndroidUpgradeStatus').textContent.includes('Long-press'));
        assert.equal(await page.locator('#legacyAndroidUpgradeUrl').evaluate(e=>e.selectionEnd-e.selectionStart),url.length);
      }else{
        await page.waitForFunction(()=>window.__copied);
        assert.equal(await page.evaluate(()=>window.__copied),url);
        await page.waitForFunction(()=>document.querySelector('#legacyAndroidUpgradeStatus').textContent.includes('Link copied'));
      }
      assert.equal(await page.locator('#arcadeFilesUrl').inputValue(),filesZip);
      await page.locator('#arcadeFilesCopy').click();
      if(c.copy==='failure'){
        await page.waitForFunction(()=>document.querySelector('#arcadeFilesStatus').textContent.includes('Long-press'));
        assert.equal(await page.locator('#arcadeFilesUrl').evaluate(e=>e.selectionEnd-e.selectionStart),filesZip.length);
      }else{
        await page.waitForFunction(value=>window.__copied===value,filesZip);
      }
      await page.locator('#arcadeSettingsClose').click();
      await page.waitForFunction(()=>document.activeElement.id==='legacyAndroidUpgrade');
      assert.equal(await banner.isVisible(),true);
    }else{
      await page.locator('#manage').click();
      assert.equal(await page.locator('#legacyAndroidUpgradeDetails').count(),0);
      if(c.bridge)assert.equal(await page.locator('#arcadeFilesUrl').inputValue(),filesZip);
      else assert.equal(await page.locator('#arcadeFilesDownload').getAttribute('href'),filesZip);
      await page.locator('#arcadeSettingsClose').click();
    }
    assert.equal(requests.some(x=>x.startsWith('https://raw.githubusercontent.com/to-shreds/arcade/main/releases/')),false,'no automatic APK request');
    assert.equal(page.url(),base+'/','no navigation outside Arcade');
    assert.deepEqual(errors,[]);
    await context.close();
  }
  console.log('Legacy Android upgrade: 13 detection assertions and 8 browser cases passed.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
