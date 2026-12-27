// Real Chromium desktop/mobile clients and the deployed Worker implementation.
// Run: CHROMIUM_PATH=/path/to/chromium node tools/test-chat-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { chromium, browserLaunchOptions } from './browser-runtime.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const out = fileURLToPath(new URL('../test-results/chat-browser/', import.meta.url));
await mkdir(out, { recursive: true });
const fixture = spawn(process.execPath, ['guess-who/test-server.mjs'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = '';
fixture.stdout.on('data', data => { serverLog += data; });
fixture.stderr.on('data', data => { serverLog += data; });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser;
const report = { passed: false, checks: [], errors: [] };

const mapping = () => {
  window.__room = null; window.__session = null; window.__sockets = [];
  const note = data => { if (data?.room) window.__room = data.room; if (data?.token) window.__session = data; };
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, options) => {
    const mapped = typeof input === 'string' ? input.replace('https://arcade-chess.jonathanjablon.workers.dev', 'http://127.0.0.1:8788') : input;
    const response = await originalFetch(mapped, options);
    if (String(mapped).includes('/api/')) try { note(await response.clone().json()); } catch {}
    return response;
  };
  const NativeWebSocket = window.WebSocket;
  window.WebSocket = class extends NativeWebSocket {
    constructor(url, protocols) {
      const mapped = String(url).replace('wss://arcade-chess.jonathanjablon.workers.dev', 'ws://127.0.0.1:8788');
      if (protocols === undefined) super(mapped); else super(mapped, protocols);
      window.__sockets.push(this);
      this.addEventListener('message', event => { try { note(JSON.parse(event.data)); } catch {} });
    }
  };
};

try {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if ((await fetch('http://127.0.0.1:8787/chat-room/')).ok) break; } catch {}
    if (fixture.exitCode !== null || attempt === 99) throw new Error('Chat fixture failed: ' + serverLog);
    await wait(100);
  }
  browser = await chromium.launch(browserLaunchOptions);
  const contexts = await Promise.all([{ width: 1440, height: 900 }, { width: 390, height: 844 }].map(viewport => browser.newContext({ viewport, deviceScaleFactor: 1 })));
  const pages = [];
  for (const context of contexts) {
    await context.addInitScript(mapping);
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    page.on('pageerror', error => report.errors.push(String(error)));
    await page.goto('http://127.0.0.1:8787/chat-room/'); pages.push(page);
  }
  const [a, b] = pages;
  await a.locator('#startName').fill('Alice'); await a.locator('#createBtn').click();
  await a.waitForFunction(() => window.__session?.token);
  const code = await a.locator('#roomCode').textContent();
  await b.locator('#startName').fill('Bob'); await b.locator('#joinOpenBtn').click(); await b.locator('#joinCode').fill(code); await b.locator('#joinSubmitBtn').click();
  await a.waitForFunction(() => window.__room?.members.length === 2 && Object.values(window.__room.presence).every(Boolean));
  const source = await a.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 1400; canvas.height = 900;
    const context = canvas.getContext('2d'), image = context.createImageData(canvas.width, canvas.height);
    let seed = 1234567;
    for (let index = 0; index < image.data.length; index += 4) { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; image.data[index] = seed & 255; image.data[index+1] = (seed >>> 8) & 255; image.data[index+2] = (seed >>> 16) & 255; image.data[index+3] = 255; }
    context.putImageData(image,0,0); return canvas.toDataURL('image/png').split(',')[1];
  });
  const upload = { name: 'stress-image.png', mimeType: 'image/png', buffer: Buffer.from(source,'base64') };
  await a.locator('#imageInput').setInputFiles(upload);
  await a.waitForFunction(() => !document.querySelector('#imageDraft').hidden && !document.querySelector('#sendBtn').disabled);
  assert.ok(await a.locator('#draftImage').evaluate(image => image.naturalWidth > 0));
  await a.locator('#removeImageBtn').click(); assert.equal(await a.locator('#imageDraft').evaluate(element => element.hidden), true);
  await a.locator('#imageInput').setInputFiles(upload);
  await a.waitForFunction(() => !document.querySelector('#imageDraft').hidden && !document.querySelector('#sendBtn').disabled);
  const caption = '<img src=x onerror="window.hacked=true"> My picture';
  await a.locator('#messageInput').fill(caption); await a.locator('#sendBtn').click();
  await b.waitForFunction(() => window.__room?.chat.length === 1);
  for (const page of pages) {
    await page.waitForFunction(() => document.querySelector('.chatImage')?.complete && document.querySelector('.chatImage')?.naturalWidth > 0);
    assert.equal(await page.locator('.messageText').textContent(), caption);
    assert.equal(await page.locator('.messageText img').count(), 0);
    assert.equal(await page.evaluate(() => window.hacked), undefined);
  }
  const image = await a.evaluate(() => window.__room.chat[0].image);
  assert.ok(image.dataUrl.length <= 24 * 1024); assert.ok(image.width <= 1280 && image.height <= 1280);
  assert.deepEqual(await a.evaluate(() => window.__room.chat), await b.evaluate(() => window.__room.chat));
  report.checks.push('Real file upload, adaptive compression, preview/remove, caption safety, HTTP authority and WebSocket image delivery');

  await b.locator('.chatImageButton').click(); assert.equal(await b.locator('#imageViewer').isVisible(), true);
  assert.equal(await b.locator('#viewerCaption').textContent(), caption);
  await b.keyboard.press('Escape'); assert.equal(await b.locator('#imageViewer').isVisible(), false);
  assert.equal(await b.locator('.chatImageButton').evaluate(element => document.activeElement === element), true);
  await b.reload();
  assert.equal(await b.inputValue('#startName'), '');
  await b.fill('#startName','   ');
  assert(await b.isHidden('#resumeBtn'));
  assert(await b.isHidden('#messageInput'));
  await b.fill('#startName','Alice');
  await b.click('#resumeBtn');
  await b.waitForFunction(()=>document.querySelector('#startStatus').textContent.includes('already in use'));
  assert(await b.isHidden('#messageInput'));
  await b.fill('#startName','Chris');
  await b.click('#resumeBtn');
  await b.waitForFunction(()=>window.__room?.members.some(m=>m.playerId===window.__room.playerId && m.username==='Chris'));
  await b.waitForFunction(() => document.querySelector('.chatImage')?.naturalWidth > 0);
  assert.deepEqual(await a.evaluate(() => window.__room.chat), await b.evaluate(() => window.__room.chat));
  report.checks.push('Full image viewer, Escape/focus restoration, explicit resume and image history after reload');

  await b.locator('#imageInput').setInputFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABQAAAAMCAIAAADtbgqsAAAAGUlEQVR4nGMUOXGHgVzARLbOUc2jmmmuGQALXwHQpdKmfgAAAABJRU5ErkJggg==','base64') });
  await b.waitForFunction(() => !document.querySelector('#imageDraft').hidden && !document.querySelector('#sendBtn').disabled);
  let dropped = false;
  await b.route('http://127.0.0.1:8788/api/arcade/rooms/*/actions', async route => {
    if (!dropped) { dropped = true; await route.fetch(); await route.abort('failed'); } else await route.continue();
  });
  await b.locator('#sendBtn').click(); await a.waitForFunction(() => window.__room?.chat.length === 2);
  await b.waitForFunction(() => !document.querySelector('#sendBtn').disabled);
  assert.equal(await b.locator('#imageDraft').evaluate(element => element.hidden), false, 'dropped response preserves the retry draft');
  await b.locator('#sendBtn').click(); await b.waitForFunction(() => document.querySelector('#imageDraft').hidden);
  assert.equal(await a.evaluate(() => window.__room.chat.length), 2);
  assert.equal(await b.evaluate(() => window.__room.chat[1].text), '');
  assert.deepEqual(await a.evaluate(() => window.__room.chat), await b.evaluate(() => window.__room.chat));
  report.checks.push('Image-only message and a lost HTTP response retry commits exactly one message');

  for (const eventType of ['paste','drop']) {
    await a.evaluate(eventType => {
      const binary=atob('iVBORw0KGgoAAAANSUhEUgAAABQAAAAMCAIAAADtbgqsAAAAGUlEQVR4nGMUOXGHgVzARLbOUc2jmmmuGQALXwHQpdKmfgAAAABJRU5ErkJggg==');
      const file=new File([Uint8Array.from(binary,character=>character.charCodeAt(0))],'pasted.png',{type:'image/png'}),transfer=new DataTransfer(); transfer.items.add(file);
      const event=eventType==='paste'?new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true,cancelable:true}):new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true});
      document.querySelector('#messageInput').dispatchEvent(event);
    },eventType);
    await a.waitForFunction(() => !document.querySelector('#imageDraft').hidden && !document.querySelector('#sendBtn').disabled);
    assert.ok(await a.locator('#draftImage').evaluate(image => image.naturalWidth > 0));
    await a.locator('#removeImageBtn').click();
  }
  report.checks.push('Clipboard paste and drag/drop use the same bounded image preparation');

  await b.locator('#imageInput').setInputFiles({ name: 'unsafe.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>') });
  assert.equal(await b.locator('#imageDraft').evaluate(element => element.hidden), true);
  await b.waitForFunction(() => document.querySelector('#toast').textContent.includes('Choose a JPEG'));
  report.checks.push('Unsupported vector input is rejected before decoding');

  for (const [name, page, viewport] of [['desktop',a,{width:1440,height:900}],['mobile',b,{width:390,height:844}],['narrow',a,{width:320,height:568}],['landscape',b,{width:844,height:390}]]) {
    await page.setViewportSize(viewport); await wait(100);
    const diagnostics = await page.evaluate(() => {
      const outside = [...document.querySelectorAll('header button,#composer button,#messageInput')].filter(element => { const box = element.getBoundingClientRect(); return box.width > 0 && (box.left < -1 || box.right > innerWidth+1 || box.bottom > innerHeight+1 || box.top < -1); }).map(element => element.id);
      return { outside, scroll: document.documentElement.scrollWidth, width: innerWidth };
    });
    assert.deepEqual(diagnostics.outside, [], name + ' controls fit the viewport'); assert.ok(diagnostics.scroll <= diagnostics.width+1);
    await page.screenshot({path:out+'/'+name+'.png'});
  }
  report.checks.push('Desktop, mobile, 320 px narrow mobile and landscape controls fit, with rendered images');
  // Expanded chat controls use the same real Worker and independent clients.
  await a.setViewportSize({width:1100,height:750}); await b.setViewportSize({width:390,height:844});
  await a.waitForFunction(() => window.__room?.chatFeatures===2);
  assert.equal(await a.evaluate(()=>window.__room.maxPlayers),null);
  await a.locator('#emojiBtn').click(); await a.locator('#emojiSearch').fill('dinosaur');
  await a.locator('#emojiGrid button').click(); await a.locator('#emojiGrid button').click();
  assert.equal(await a.locator('#messageInput').inputValue(),'🦖🦖');
  await a.locator('#favoriteEmojiBtn').click();
  await a.locator('#extraClose').click();
  await a.locator('#messageInput').fill('Typing test 🦖');
  await b.waitForFunction(() => document.querySelector('#typingBanner').textContent.includes('Alice'));
  const count=await a.evaluate(()=>window.__room.chat.length);
  await a.locator('#styleBtn').click();
  await a.locator('#extraContent select').nth(0).selectOption('green');
  await a.locator('#extraContent select').nth(1).selectOption('mono');
  await a.locator('#extraContent select').nth(2).selectOption('large');
  await a.locator('#extraContent button').filter({hasText:/^Save$/}).click();
  await a.waitForFunction(()=>document.querySelector('#extraOverlay').classList.contains('hidden'));
  await a.locator('#sendBtn').click();
  await b.waitForFunction(n=>window.__room?.chat.length===n+1,count);
  await b.waitForFunction(()=>!document.querySelector('#typingBanner').textContent);
  assert.equal(await b.locator('.message .bubble[data-color=green][data-font=mono][data-size=large]').count(),1);
  await a.waitForFunction(()=>window.__room?.chat.at(-1)?.text==="Typing test 🦖");
  const newId=await a.evaluate(()=>window.__room.chat.at(-1).id);
  await b.locator('[data-message-key="'+newId+'"] .messageMenu').click();
  await b.locator('#extraContent button').filter({hasText:/^👍$/}).click();
  await a.waitForFunction(id=>window.__room.chat.find(m=>m.id===id)?.reactions?.length===1,newId);
  await wait(200);
  await b.locator('[data-message-key="'+newId+'"] .messageMenu').click();
  await b.locator('#extraContent button').filter({hasText:'Reply'}).click();
  await b.locator('#messageInput').fill('Reply test');await b.locator('#sendBtn').click();
  await a.waitForFunction(id=>window.__room.chat.at(-1)?.replyTo===id,newId);
  assert.match(await a.locator('.messageReply').last().textContent(),/Typing test/);
  await wait(200);
  await a.locator('[data-message-key="'+newId+'"] .messageMenu').click();
  await a.locator('#extraContent button').filter({hasText:/^Edit$/}).click();
  await a.locator('#extraContent textarea').fill('Edited message');
  await a.locator('#extraContent button').filter({hasText:'Save changes'}).click();
  await b.waitForFunction(id=>window.__room.chat.find(m=>m.id===id)?.text==='Edited message',newId);
  assert.equal(await b.locator('[data-message-key="'+newId+'"] .messageText').textContent(),'Edited message');
  report.checks.push('Real expanded chat emoji, typing, style, reaction, reply and edit across two clients');

  await a.locator('#gameBotBtn').click();
  await a.locator('[data-game="madlibs"]').click();
  await a.locator('#botLevel').selectOption('grade2');
  await a.locator('#botMode').selectOption('turns');
  await a.locator('summary').filter({hasText:'Grown-up content settings'}).click();
  await a.locator('summary').filter({hasText:'Generate bonus content with AI'}).click();
  let aiCalls=0,aiUnavailable=true;
  await a.route('https://jon-apps-ai.vercel.app/api/game-bot',async route=>{const req=route.request();if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization, content-type'}});return}aiCalls++;assert.deepEqual(req.postDataJSON(),{type:'madlibs',level:'grade2',topic:'mixed',consent:true,routingVersion:3});assert.equal(req.headers().authorization,undefined);if(aiUnavailable){await route.fulfill({status:502,headers:{'access-control-allow-origin':'*'},json:{error:'Free AI temporarily unavailable. Built-in games still work.'}});return}await route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({provider:'OpenAI',reviewRequired:true,pack:{type:'madlibs',level:'grade2',stories:[{title:'Bonus story',slots:['animal','food','adjective','object'],template:'A {0} ate {1} in a {2} {3}.'}]}})})});
  await a.locator('#botGenerateFree').click();assert.equal(aiCalls,0);
  assert.equal(await a.locator('#botAiToken').count(),0);await a.locator('#botAiConsent').check();await a.locator('#botGenerateFree').click();await a.waitForFunction(()=>document.querySelector('#botAiStatus')?.textContent.includes('temporarily unavailable'));
  assert.equal(await a.evaluate(()=>localStorage.getItem('arcade-chat-reviewed-game-pack-v1')),null);
  aiUnavailable=false;await a.locator('#botAiConsent').check();await a.locator('#botGenerateFree').click();await a.waitForFunction(()=>document.querySelector('#botAiStatus')?.textContent.includes('Pack generated'));
  assert.equal(aiCalls,2);assert.equal(await a.locator('#botAiToken').count(),0);assert.doesNotMatch(await a.locator('#botAiStatus').textContent(),/1min|OpenRouter|OpenAI|tokens|fallback/i);
  assert.equal(await a.evaluate(()=>localStorage.getItem('arcade-chat-reviewed-game-pack-v1')),null);
  await a.locator('#extraContent label').filter({hasText:'I am an adult and have checked all content and answers.'}).locator('input').check();
  await a.locator('#extraContent button').filter({hasText:'Save reviewed pack'}).click();
  assert.ok(await a.evaluate(()=>JSON.parse(localStorage.getItem('arcade-chat-reviewed-game-pack-v1'))['madlibs:grade2']));
  report.checks.push('No credentials, consent, exact nonpersonal free-only request, unavailable-provider recovery, explicit review and cached pack');
  await a.locator('#extraContent button').filter({hasText:/^Start game$/}).click();
  await a.waitForFunction(()=>window.__room?.gameBot?.type==='madlibs');
  await b.waitForFunction(()=>window.__room?.gameBot?.type==='madlibs');
  await b.locator('#gameBotBtn').click();
  await b.waitForFunction(()=>document.querySelector('#extraContent').textContent.includes('Waiting for Alice'));
  // Game start and answer use the same 150 ms per-member action rate limit.
  await wait(220);
  await a.locator('#botCustomAnswer').fill('banana robot');
  await a.locator('#extraContent button').filter({hasText:/^Use$/}).click();
  await b.waitForFunction(()=>window.__room?.gameBot?.number===2&&window.__room?.gameBot?.canAnswer);
  await a.waitForFunction(()=>window.__room?.gameBot?.number===2);
  for(let n=0;n<10;n++){
    if(await a.evaluate(()=>window.__room.gameBot.phase==='finished'))break;
    const active=await a.evaluate(()=>window.__room.gameBot.canAnswer)?a:b;
    const step=await a.evaluate(()=>window.__room.gameBot.step);
    await active.locator('#botAnswers button').first().click();
    await a.waitForFunction(s=>window.__room.gameBot.step>s,step);
    await b.waitForFunction(s=>window.__room.gameBot.step>s,step);
    await wait(200);
  }
  await a.waitForFunction(()=>window.__room.gameBot.phase==='finished');
  assert.match(await a.locator('#extraContent .botQuestion').textContent(),/banana robot/);
  assert.equal(await b.evaluate(()=>window.__room.gameBot.summary),await a.evaluate(()=>window.__room.gameBot.summary));
  await a.locator('#extraClose').click();await b.locator('#extraClose').click();
  await a.locator('#messageInput').fill('Game Bot is fun!');
  await a.locator('#sendBtn').click();
  await b.waitForFunction(()=>window.__room.chat.at(-1)?.text==='Game Bot is fun!');
  report.checks.push('Game Bot synchronized alternating Mad Libs, hidden story, custom word, finished result, normal chat resumes');


  // Real browser UI and Worker registration, with a synthetic browser endpoint.
  // No calls are made to an external push provider. Test the service worker's
  // notification API separately with a synthetic message in the browser.
  // Headless shell reports denied even with Playwright permission grants.
  // Stub only the OS/browser notification boundary; real UI, SW handler and
  // authenticated Durable Object registration still execute end to end.
  await b.evaluate(()=>{
    let permission='default';
    Object.defineProperty(Notification,'permission',{configurable:true,get:()=>permission});
    Object.defineProperty(Notification,'requestPermission',{configurable:true,value:async()=>{permission='granted';return permission}});
    const fixture={endpoint:"https://fcm.googleapis.com/fcm/send/browser-fixture-only",keys:{p256dh:"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",auth:"BTBZMqHH6r4Tts7J_aSIgg"}};
    let active=null;
    Object.defineProperty(PushManager.prototype,'getSubscription',{configurable:true,value:async()=>active});
    Object.defineProperty(PushManager.prototype,'subscribe',{configurable:true,value:async(options)=>{if(!options.userVisibleOnly||options.applicationServerKey.length!==65)throw Error('Invalid push options');active={endpoint:fixture.endpoint,toJSON:()=>fixture,unsubscribe:async()=>{active=null;return true}};return active}});
  });
  await b.locator('#notifyBtn').click();
  await b.waitForFunction(()=>!document.querySelector('#pushEnable')?.disabled);
  assert.equal(await b.locator('#pushPreview').isChecked(),false);
  await b.locator('#pushEnable').click();
  await b.waitForFunction(()=>!document.querySelector('#pushEnable')?.disabled);
  assert.match(await b.locator('#pushStatus').textContent(),/Background notifications enabled\./,'Enable operation result');
  assert.equal(await b.locator('#notifyText').textContent(),'Push on');
  const worker=contexts[1].serviceWorkers()[0];
  assert.ok(worker,'An active service worker handles push notifications');
  const delivery=await worker.evaluate(async(code)=>{
    const payload={kind:'arcade-chat-push-v1',code,id:'browser-test-message',title:'Arcade Chat',body:'You have a new chat message.'};
    const alerts=[];const proto=Object.getPrototypeOf(self.registration);
    const originalShow=proto.showNotification,originalGet=proto.getNotifications;
    try{
      proto.showNotification=async(title,options)=>{alerts.push({title,...options})};
      proto.getNotifications=async({tag}={})=>alerts.filter(n=>!tag||n.tag===tag);
      await handleChatPush({data:{json:()=>payload}});
      await handleChatPush({data:{json:()=>payload}});
      return alerts;
    }finally{proto.showNotification=originalShow;proto.getNotifications=originalGet}
  },code);
  assert.equal(delivery.length,1);assert.equal(delivery[0].body,'You have a new chat message.');assert.equal(delivery[0].data.arcadeChatRoom,code);
  await b.locator('#pushQuiet').check();
  await b.locator('#pushQuietStart').fill('21:00');await b.locator('#pushQuietEnd').fill('07:00');
  await b.locator('#pushEnable').click();
  await b.waitForFunction(()=>document.querySelector('#pushStatus')?.textContent.includes('Background notifications enabled.'));
  await b.locator('#pushDisable').click();
  await b.waitForFunction(()=>!document.querySelector('#pushEnable')?.disabled);
  assert.match(await b.locator('#pushStatus').textContent(),/Background notifications are off/);
  assert.notEqual(await b.locator('#notifyText').textContent(),'Push on');
  await b.locator('#extraClose').click();
  report.checks.push('Real browser notification settings and authenticated Worker subscription, private defaults, quiet hours, service-worker display/deduplication at mocked OS boundary and removal');

  assert.deepEqual(report.errors, []); report.passed = true;
  console.log(JSON.stringify(report,null,2));
} catch(error){
  console.error('Chat browser checks completed:',JSON.stringify(report));
  console.error('Fixture tail:',serverLog.slice(-4000));
  throw error;
} finally {
  await writeFile(out+'/report.json',JSON.stringify(report,null,2));
  await writeFile(out+'/server.log',serverLog);
  if (browser) await browser.close();
  fixture.kill('SIGTERM');
}
