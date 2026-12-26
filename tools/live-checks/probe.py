"""Public, read-only release checks. No accounts, saves, network battles or live player data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
import os, shutil, json
from urllib.parse import urlsplit
base=Path('baseline')
out=Path('report')
out.mkdir(exist_ok=True)
base.mkdir(exist_ok=True)
records=[]
site='https://arcade.toshreds.com/arcade/'
def screenshot(page,rec,label):
    name=f"{rec['width']}x{rec['height']}-{label}.png"
    path=out/name
    page.screenshot(path=str(path), animations='disabled',timeout=8000)
    if not (base/name).exists():return
    shutil.copy(base/name,out/('previous-'+name))
    old,new=[Image.open(p).convert('RGB') for p in (base/name,path)]
    diff=ImageChops.difference(old,new)
    pct=100*(1-sum(diff.convert('L').histogram()[:26])/(new.width*new.height))
    rec['changes'][label]=round(pct,2)
    diff.save(out/('diff-'+name))
    if label=='setup' and pct>=12:rec['issues'].append('Review setup image change')
def check(browser,w,h):
    rec={'width':w,'height':h,'issues':[],'changes':{},'stage':'open'}
    records.append(rec)
    ctx=browser.new_context(viewport=dict(width=w,height=h),has_touch=w<=844,service_workers='block',reduced_motion='reduce')
    # No player actions leave this temporary context.
    ctx.route('**/*',lambda r:r.continue_() if r.request.method=='GET' and urlsplit(r.request.url).netloc=='arcade.toshreds.com' else r.abort())
    page=ctx.new_page()
    page.set_default_timeout(9000)
    page.on('pageerror',lambda ex:rec['issues'].append('Script error: '+ex.name[:80]))
    try:
        r=page.goto(site+'tanks/',wait_until='domcontentloaded',timeout=20000)
        assert r.ok and page.url.startswith(site+'tanks/'),'Public game unavailable'
        rec['stage']='setup'
        page.wait_for_function('!!window.TanksGame')
        page.locator('#quickPlay').wait_for()
        page.evaluate('document.fonts.ready')
        screenshot(page,rec,'setup')
        rec['stage']='quick games'
        # Check native hit targets even when the small setup panel scrolls.
        for selector in ['#localStart','#setupRange','#setupHome','#onlineModeButton']:
            page.locator(selector).click(trial=True)
        page.locator('[data-quick-game="tanks"]').click()
        practice=page.frame_locator('#quickDialog iframe')
        practice.locator('#fire').click()
        practice.locator('#status').filter(has_text='ridge').wait_for()
        practice.locator('#leave').click()
        page.locator('#quickDialog').wait_for(state='detached')
        rec['stage']='quick play'
        page.locator('#quickPlay').click()
        page.wait_for_function("TanksGame.getDebug().mode==='cpu' && TanksGame.getState()?.turn===0")
        fire=page.locator('#fire')
        fire.wait_for()
        page.locator('#angle').press('ArrowRight')
        page.locator('#power').press('ArrowLeft')
        rec['stage']='controls'
        geom=page.evaluate("""() => {
          const visible=['fire','angle','power','weapon','battlefield'].map(id=>{
            const el=document.getElementById(id),r=el.getBoundingClientRect();
            return {id,x:r.x,y:r.y,w:r.width,h:r.height}
          });
          return {visible,scroll:document.documentElement.scrollWidth}
        }""")
        rec['geometry']=geom
        if geom['scroll']>w+2:rec['issues'].append('Page overflows horizontally')
        for item in geom['visible']:
            if item['x']<-2 or item['x']+item['w']>w+2 or min(item['w'],item['h'])<=0:
                rec['issues'].append('Check '+item['id']+' bounds')
        screenshot(page,rec,'aim')
        rec['stage']='fire'
        fire.click()
        page.wait_for_function('TanksGame.getState().shotsTotal>=1')
        rec['stage']='CPU response'
        page.wait_for_function('TanksGame.getState().shotsTotal>=2 && TanksGame.getState().turn===0 && !TanksGame.getDebug().animating',timeout=28000)
        fire.click(trial=True)
        rec['stage']='settings'
        page.locator('#settings').click()
        page.locator('#modalClose').click()
        rec['stage']='complete'
    except Exception as e:
        rec['issues'].append(type(e).__name__+' at '+rec['stage'])
        try:page.screenshot(path=str(out/f'failure-{w}.png'),timeout=3000)
        except Exception:pass
        print(w,rec['stage'],str(e)[:220])
    finally:
        ctx.close()
        print(w,json.dumps(rec))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    for w,h in [(320,568),(390,844),(844,390),(1280,800)]:check(browser,w,h)
    browser.close()
(out/'report.json').write_text(json.dumps(records,indent=2))
lines=['## Tank Tactics','', 'Viewport | Stage | Setup pixels changed | Findings','---|---|---|---']
for rec in records:
    delta=rec['changes'].get('setup')
    lines.append(f"{rec['width']} × {rec['height']} | {rec['stage']} | "+('First sample' if delta is None else f'{delta}%')+' | '+(', '.join(rec['issues']) or 'Passed'))
lines+=['','The browser-results artifact contains images and measurements. Terrain and weapons vary, so only setup changes of 12% or more trigger visual review.']
with open(os.environ.get('GITHUB_STEP_SUMMARY',out/'summary.md'),'a') as f:print('\n'.join(lines),file=f)
if any(r['issues'] for r in records):raise SystemExit(1)
for path in out.glob('[0-9]*.png'):shutil.copy(path,base/path.name)
