"""Run the home code and direct-link admission flows using a local Worker.
Needs Python Playwright and Node 24. Uses Firefox or $ARCADE_CHROMIUM.
The test blocks real sockets and checks REST admissions, not socket delivery.
"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import json, os, subprocess, threading, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]

class Site(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory=ROOT, **kw)
    def send_head(self):
        if not self.path.startswith('/arcade/'):
            self.send_error(404)
            return
        self.path = self.path[len('/arcade'):]
        return super().send_head()
    def copyfile(self, src, dest):
        try: super().copyfile(src, dest)
        except (BrokenPipeError, ConnectionResetError): pass  # browser navigation
    def log_message(self, *a):
        pass

def check(pw, base, api):
    browser = (pw.chromium.launch(executable_path=os.environ['ARCADE_CHROMIUM'])
               if os.getenv('ARCADE_CHROMIUM') else pw.firefox.launch())
    calls = []
    def rpc(route):
        url = route.request.url.replace('https://arcade-chess.jonathanjablon.workers.dev', api)
        if url.endswith('/join'):
            body=route.request.post_data_json
            if not body.get('reconnectToken'): assert body.get('username')=='Morgan',body.get('username')
            calls.append((url, bool(body.get('reconnectToken'))))
        route.fulfill(response=route.fetch(url=url, timeout=5500))
    def fresh():
        page = browser.new_page(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
        page.route('https://**/*', lambda route:route.abort())
        page.route('https://arcade-chess.jonathanjablon.workers.dev/**',rpc)
        page.route_web_socket('**/*',lambda ws:None)
        page.set_default_timeout(16000)
        return page
    def enter(page, code, direct=False):
        page.goto(base+('?join='+code if direct else ''),wait_until='domcontentloaded')
        if not direct:
            page.locator('#onlineHome').click()
            page.locator('#roomCode').fill(code.lower())
            page.locator('#roomCode').press('Enter')
    def identify(page):
        box=page.locator('#roomJoinName')
        box.wait_for(state='visible')
        count=len(calls)
        assert box.input_value()=='' and page.locator('#roomNamePrompt [type=submit]').is_disabled()
        box.fill('Guest 1234')
        box.press('Enter')
        assert box.is_visible() and len(calls)==count
        box.fill('Morgan')
        box.press('Enter')
    def storage(page,key,code):
        try:
            page.wait_for_function('([key,code]) => JSON.parse(localStorage.getItem(key))?.code === code',arg=[key,code])
        except Exception:
            print('Join failed at',page.url,'notice:',page.locator('#roomNotice').text_content(),flush=True)
            raise
    code=json.load(urllib.request.urlopen(api+'/api/arcade/rooms',json.dumps(
        dict(game='dots',username='Host',maxPlayers=2)).encode()))['room']['code']
    guest=fresh()
    enter(guest,code)
    identify(guest)
    storage(guest,'arcade_dots_online_v1',code)
    assert len(calls)==1 and not calls[0][1]
    print('Dots: Enter joins from the home screen',flush=True)
    guest.goto(base+'?join='+code)
    guest.wait_for_function('document.querySelector("#shellGameFrame")?.src.includes("/dots/")')
    guest.wait_for_function('JSON.parse(localStorage.getItem("arcade.playTogether.v1"))?.playing === true')
    assert len(calls)==2 and calls[-1][1], calls
    print('Direct link to previous game resumes existing seat',flush=True)
    guest.reload()
    guest.wait_for_function('document.querySelector("#shellGameFrame")?.src.includes("/dots/")')
    guest.wait_for_function('JSON.parse(localStorage.getItem("arcade.playTogether.v1"))?.playing === true')
    assert len(calls)==3 and calls[-1][1], calls
    print('Browser reload keeps the same Dots seat',flush=True)
    guest.close()
    other=fresh()
    enter(other,code,True)
    other.wait_for_function('document.querySelector("#roomNotice")?.textContent.includes("full")')
    assert not other.query_selector('#shellGameFrame') and len(calls)==3
    entry=other.locator('#hostNextRound')
    assert entry.is_visible() and 'new code' in other.locator('#roomNotice').text_content()
    entry.click()
    other.locator('dialog[open] input').fill('RoundTwo')
    other.locator('dialog[open] .partyStart').click()
    assert other.locator('dialog[open] .partyCode').text_content() != code and len(calls)==3
    print('Late arrival hosts next round in a separate room',flush=True)
    other.close()
    other=fresh()
    enter(other,'AAAAAA',True)
    other.wait_for_function('document.querySelector("#roomNotice")?.textContent.includes("code")')
    assert not other.query_selector('#shellGameFrame') and len(calls)==3
    assert not other.query_selector('#hostNextRound')
    print('Unknown codes stay home without a new room offer',flush=True)
    # Opening a different game before the resolver returns must never replace it.
    pending=[]
    other.route('**/api/arcade/rooms/*/resolve', lambda route:pending.append(route))
    other.locator('#roomCode').fill(code)
    other.locator('#roomCode').press('Enter')
    for _ in range(50):
        if pending: break
        other.wait_for_timeout(100)
    assert pending
    other.evaluate("ArcadeShell.openGame('make-10')")
    pending[0].fulfill(status=200,json={'ok':True,'game':'dots','unavailable':None},headers={'access-control-allow-origin':'*'})
    other.wait_for_function('!document.querySelector("#enterRoom button").disabled')
    assert '/make-10/' in other.locator('#shellGameFrame').get_attribute('src') and len(calls)==3
    print('Delayed resolution leaves an unrelated game intact',flush=True)
    other.close()
    host=fresh()
    host.goto(base+'balloons/index.html')
    shared=host.evaluate("async()=>{await ArcadeSharedActivity.create({username:'Host'});return ArcadeSharedActivity.getState().room.code}")
    third=fresh()
    enter(third,shared,True)
    identify(third)
    storage(third,'arcade_shared_room_balloons_v1',shared)
    third.wait_for_function('document.querySelector("#shellGameFrame")?.contentDocument?.querySelector("#shared-panel")?.hidden')
    assert 'join=' not in third.url and len(calls)==4 and not calls[-1][1],calls
    print('Cold Balloons link opens the correct live activity and closes the room panel',flush=True)
    # An explicit invitation must win even if another game was previously active.
    nextcode=json.load(urllib.request.urlopen(api+'/api/arcade/rooms',json.dumps(
        dict(game='memory',username='Host',maxPlayers=2)).encode()))['room']['code']
    enter(third,nextcode,True)
    identify(third)
    storage(third,'arcade_memory_online_room_v1',nextcode)
    assert len(calls)==5 and nextcode in calls[-1][0], calls
    print('New link takes priority over previous group auto-resume',flush=True)

    for game in ['guess-who','chess','checkers','tic-tac-toe','upwords','tanks','monopoly','sorry','chat']:
        page=fresh()
        endpoint='chess' if game=='chess' else 'arcade'
        result=json.load(urllib.request.urlopen(api+'/api/'+endpoint+'/rooms',json.dumps(
            dict(game=game,username='Host',maxPlayers=2)).encode()))
        invite=result['room']['code']
        enter(page,invite,True)
        print('Opening',game,flush=True)
        with page.expect_response(lambda r:r.url.endswith('/'+invite+'/join'),timeout=16000) as admission:
            identify(page)
        assert admission.value.ok, (game,admission.value.status)
        assert not page.locator('#roomNotice').inner_text(), (game,page.locator('#roomNotice').inner_text())
        assert invite in calls[-1][0]
        print('Named invitation',game,flush=True)
        page.close()
    browser.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Site) as server, subprocess.Popen(
        ['node', str(ROOT/'tools/join-fixture.mjs'),'0'],stdout=subprocess.PIPE,text=True) as worker:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            port=int(worker.stdout.readline())
            with sync_playwright() as pw:
                check(pw,'http://127.0.0.1:%s/arcade/' % server.server_port,'http://127.0.0.1:%s' % port)
        finally:
            worker.terminate()
            server.shutdown()
