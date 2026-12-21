import asyncio, json, os, shutil
from pathlib import Path
from playwright.async_api import async_playwright
BASE='http://127.0.0.1:8787/guess-who/'
OUT=Path(os.environ.get('GUESS_WHO_SCREENSHOTS','test-results/guess-who'));OUT.mkdir(parents=True,exist_ok=True)
MAPPING="""(() => {
 const f=window.fetch.bind(window);window.fetch=(url,opts)=>f(typeof url==='string'?url.replace('https://arcade-chess.jonathanjablon.workers.dev','http://127.0.0.1:8788'):url,opts);
 const WS=window.WebSocket;window.WebSocket=class extends WS{constructor(url,protocols){const mapped=String(url).replace('wss://arcade-chess.jonathanjablon.workers.dev','ws://127.0.0.1:8788');if(protocols===undefined)super(mapped);else super(mapped,protocols);}};
})();"""
async def prepare_capture(page):
 # Browser interactions legitimately scroll these panels. Start each independent
 # viewport capture at the same board position without changing runtime behavior.
 await page.evaluate("""() => {for(const id of ['boardScroll','sidebar']) {const el=document.getElementById(id);el.scrollTop=0;el.scrollLeft=0;}}""")
 await page.evaluate('() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
async def roster(page):
 await page.wait_for_selector('.picking .person')
 return await page.locator('.person').evaluate_all('els=>els.map(e=>[e.innerText,e.querySelector("image").getAttribute("href").slice(-32),e.querySelector("svg svg").getAttribute("viewBox")])')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or (None if os.environ.get('CI') else shutil.which('chromium')),headless=True,args=['--no-sandbox'])
  errors=[]; contexts=[];pages=[]
  for i in range(2):
   c=await browser.new_context(viewport={'width':390,'height':844} if i else {'width':1280,'height':900},device_scale_factor=1)
   await c.add_init_script(MAPPING);page=await c.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   contexts.append(c);pages.append(page);await page.goto(BASE);await page.wait_for_selector('#preview svg')
  a,b=pages
  await a.screenshot(path=str(OUT/'guess-setup.png'))
  await a.locator('#nickname').fill('Detective Alice');await a.locator('#create').click();await a.locator('#setup').wait_for(state='hidden')
  code=await a.locator('#roomCode').inner_text();print('Created',code,flush=True)
  await b.locator('#nickname').fill('Detective Bob');await b.locator('#joinCode').fill(code);await b.locator('#join').click();await b.locator('#setup').wait_for(state='hidden')
  await a.locator('#start').wait_for(state='visible')
  assert not await a.locator('#board').is_visible()
  assert not await b.locator('#start').is_visible()
  await a.screenshot(path=str(OUT/'guess-start.png'))
  await a.wait_for_function('!document.getElementById("start").disabled');await a.locator('#start').click()
  first=await roster(a)
  assert first==await roster(b) and len(set(row[0] for row in first))==24
  assert len(set(row[1] for row in first))>1
  for page,character in [(a,'ada'),(b,'ben')]:
   await page.wait_for_function('document.getElementById("headline").textContent==="Pick your secret character"')
   assert await page.locator('.person:visible').count()==24
   await prepare_capture(page)
   await page.screenshot(path=str(OUT/f'guess-pick-{character}.png'))
   await page.locator(f'[data-character="{character}"]').click();await page.locator('#modalActions button').click();await page.locator('#modal').wait_for(state='hidden')
  await a.wait_for_function('document.getElementById("headline").textContent.includes("turn")')
  await b.wait_for_function('document.getElementById("headline").textContent.includes("turn")')
  print('Started',await a.locator('#headline').text_content(),await b.locator('#headline').text_content(),flush=True)
  await prepare_capture(a);await prepare_capture(b);await a.screenshot(path=str(OUT/'guess-desktop.png'));await b.screenshot(path=str(OUT/'guess-mobile.png'))
  actor=a if await a.locator('#headline').text_content()=='Your turn' else b
  other=b if actor==a else a
  assert first[0][0] in await a.locator('#mySecret').inner_text() and first[1][0] in await b.locator('#mySecret').inner_text()
  assert await b.locator('#zoom,#undo,[data-mode=inspect],[data-mode=flip]').count()==0
  assert await b.locator('[data-answer]').count()==2
  card=b.locator('.person').first
  await card.click(delay=620)
  await b.locator('#modal').wait_for(state='visible')
  await b.locator('#modalClose').click()
  assert await b.locator('.person.down').count()==0
  for i in range(23): await b.locator('.person').nth(i).click()
  await a.wait_for_function('document.querySelector("#remaining").textContent.endsWith("1 card left")')
  assert await a.locator('.person.down').count()==0 and await b.locator('.person:visible').count()==24
  await b.locator('#settings').click()
  await b.get_by_text('Restore all cards').click()
  await a.wait_for_function('document.querySelector("#remaining").textContent.endsWith("24 cards left")')
  await actor.locator('[data-mode=guess]').click()
  assert await actor.locator('[data-mode=guess]').inner_text()=='Cancel guess'
  await actor.locator('[data-mode=guess]').click()
  await actor.locator('#question').select_option('wink');await actor.locator('#ask').click()
  await other.locator('#answerPanel').wait_for(state='visible')
  assert await other.locator('#mySecret').is_visible()
  assert await other.locator('#pendingText').inner_text()=='Are they winking?'
  await other.screenshot(path=str(OUT/'guess-answer.png'))
  await other.set_viewport_size({'width':320,'height':568})
  await prepare_capture(other)
  await other.screenshot(path=str(OUT/'guess-answer-small.png'))
  for selector in ['#mySecret','#pendingText','[data-answer="yes"]','[data-answer="no"]']:
   assert await other.locator(selector).evaluate('el=>{const r=el.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth}')
  await other.set_viewport_size({'width':390,'height':844})
  await other.locator('[data-answer="yes"]').click()
  await other.wait_for_function('document.getElementById("headline").textContent==="Your turn"')
  await actor.wait_for_function('document.querySelectorAll("#clueList .clue").length === 1')
  assert await actor.locator('#lastClue').inner_text()=='Are they winking? YES!'
  await actor.locator('[data-character="cleo"]').click();assert 'down' in (await actor.locator('[data-character="cleo"]').get_attribute('class'))
  await actor.locator('[data-character="cleo"]').click();assert 'down' not in (await actor.locator('[data-character="cleo"]').get_attribute('class'))
  assert await actor.locator('.person.down').count()==0
  assert await other.locator('#customText').is_visible()
  await other.locator('#customText').fill('Do they like <img src=x onerror="window.BAD=1">?');await other.locator('#askCustom').click()
  await actor.locator('#answerPanel').wait_for(state='visible');assert await actor.locator('#pendingText img').count()==0
  await actor.locator('[data-answer="no"]').click();await actor.wait_for_function('document.getElementById("headline").textContent==="Your turn"')
  await actor.set_viewport_size({'width':320,'height':568})
  await prepare_capture(actor)
  await actor.screenshot(path=str(OUT/'questions-small.png'))
  bounds=[await actor.locator(sel).bounding_box() for sel in ['#customText','#question','#randomQuestion']]
  assert bounds[0]['y'] < bounds[1]['y'] < bounds[2]['y'] and bounds[2]['y']+bounds[2]['height']<=568
  await actor.locator('#customText').fill('Keep this draft?')
  for sender,recipient in [(actor,other),(other,actor)]:
   await sender.locator('#randomQuestion').wait_for(state='visible')
   choices=await sender.locator('#question option:enabled').all_text_contents()
   await sender.locator('#randomQuestion').click()
   await recipient.locator('#answerPanel').wait_for(state='visible')
   sent=await recipient.locator('#pendingText').inner_text()
   assert sent in choices and sent!=choices[0]
   if sender==actor: assert sent!='Are they winking?'
   await sender.wait_for_function("text=>document.getElementById('subline').textContent.includes(text)",arg=sent)
   await recipient.locator('[data-answer="no"]').click()
  await actor.locator('#customText').wait_for(state='visible')
  assert await actor.locator('#customText').input_value()=='Keep this draft?'
  for sender,recipient in [(actor,other),(other,actor)]:
   await sender.locator('[data-mode="guess"]').click()
   await sender.locator('[data-character="cleo"]').click()
   await sender.locator('#modalActions button').last.click()
   await recipient.locator('#customText').wait_for(state='visible')
   await sender.wait_for_function('document.querySelector("#lastClue").textContent.endsWith("NO!")')
   assert not await sender.locator('#result').is_visible()
   assert await sender.locator('#mySecret').is_visible()
   assert await sender.locator('#reveals .reveal').count()==0
  await actor.locator('[data-mode="guess"]').click();target='ben' if actor==a else 'ada'
  await actor.locator(f'[data-character="{target}"]').click();await actor.locator('#modalActions button').last.click()
  await a.locator('#result').wait_for(state='visible');await b.locator('#result').wait_for(state='visible')
  assert await actor.locator('#resultTitle').inner_text()=='You win! 🎉'
  assert await a.locator('#reveals .reveal').count()==2
  for row in first[:2]: assert row[0] in await a.locator('#reveals').inner_text()
  await a.locator('#rematch').click();await b.locator('#rematch').click()
  await a.wait_for_function('document.getElementById("headline").textContent==="Pick your secret character"')
  second=await roster(a)
  assert second==await roster(b) and not {row[0] for row in first}.intersection(row[0] for row in second)
  for page,ch in [(a,'cleo'),(b,'dex')]:
   assert await page.locator('.person:visible').count()==24
   await prepare_capture(page)
   await page.screenshot(path=str(OUT/f'guess-pick-{character}.png'))
   await page.locator(f'[data-character="{ch}"]').click();await page.locator('#modalActions button').click();await page.locator('#modal').wait_for(state='hidden')
  await b.wait_for_function('document.getElementById("headline").textContent.includes("turn")')
  await b.locator('[data-character="wren"]').click();assert await b.locator('.person.down').count()==1
  await b.reload();await b.locator('#resume').wait_for(state='visible');await b.locator('#resume').click();await b.locator('#setup').wait_for(state='hidden')
  assert await b.locator('.person.down').count()==1
  await b.locator('#mySecret').click();assert second[3][0] in await b.locator('#modalTitle').inner_text();await b.locator('#modalClose').click()
  assert await b.locator('.person-name').all_text_contents()==[row[0] for row in second]
  print('Identical deals, distinct rematch, stable reconnect:',[row[0] for row in first],[row[0] for row in second],flush=True)
  for width,height in [(320,568),(390,844),(844,390),(768,1024)]:
   await b.set_viewport_size({'width':width,'height':height});await prepare_capture(b);await b.screenshot(path=str(OUT/f'guess-{width}x{height}.png'))
   bounds=await b.evaluate('({width:document.documentElement.scrollWidth,view:innerWidth,board:document.getElementById("boardScroll").clientHeight,sidebar:document.getElementById("sidebar").clientHeight})')
   assert await b.locator('#boardScroll').evaluate('e=>e.scrollHeight<=e.clientHeight && e.scrollWidth<=e.clientWidth')
   assert await b.locator('#mySecret').is_visible()
   assert bounds['width']<=width, bounds
   assert bounds['board']>=100,bounds
  print('BROWSER PASS: create/join/select, turns, built-in/custom questions, XSS text, manual answers, flip/restore, win/reveal, rematch, saved reconnect, four viewports. Errors:',errors,flush=True)
  assert not errors
  await browser.close()
asyncio.run(main())
