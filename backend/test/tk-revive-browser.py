"""Actual Main/World TK signed respawn, including commit then lost ACK/reload."""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser_saved_state import wait_saved_state

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('--phe', type=int, choices=(0, 1), required=True)
parser.add_argument('--actor', action='store_true')
args = parser.parse_args()
output = Path(__file__).resolve().parents[3] / '.audit-release/tmp'
errors, lost, sent = [], [], []

def state(page):
    return page.request.get(args.url + 'src/audit-travel-state.js').json()

def enter(page, login=False):
    if login:
        page.locator('#lg-name').fill('travelbrowser')
        page.locator('#lg-pass').fill('local-travel-browser')
        page.locator('#lg-ok').click()
    page.locator('#s-select').wait_for(state='visible', timeout=30000)
    page.get_by_role('button', name='Vào trò chơi', exact=True).click()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={'width':1366,'height':900})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(args.url + 'play/?test=1', wait_until='domcontentloaded')
        page.locator('#s-login').wait_for(state='visible', timeout=60000)
        page.wait_for_load_state('networkidle', timeout=30000)
        before = state(page)
        assert before['hero']['viTri']['z'] == 380
        assert before['hero']['srv']['mau']['hp'] == 0
        assert before['tk']['phe'] == args.phe

        def lose(route):
            body = route.request.post_data_json
            if body.get('kind') != 'revive':
                route.continue_()
                return
            sent.append(body)
            response = route.fetch()
            assert response.status == 200, response.text()
            lost.append({'request':body,'reply':response.json()})
            route.abort('failed')

        page.route('**/api/travel', lose)
        enter(page, login=True)
        page.wait_for_function('() => VL.world && VL.tk.laTo() && VL.tk.p && VL.world.player.hp===0', timeout=90000)
        assert page.evaluate('() => VL.tk.st.phe') == args.phe
        if args.actor:
            assert page.evaluate('() => VL.tk.p.serverBots===1 && VL.tk.st.serverBots && !VL.tk.st.chu')
        page.locator('.zl.on').wait_for(state='hidden', timeout=30000)
        page.screenshot(path=str(output / f'tk-{args.phe}-corpse.png'))
        committed = wait_saved_state(page, args.url, lambda saved: bool(saved['hero']['srv'].get('tkRevive')))
        page.wait_for_function("() => Object.keys(sessionStorage).some(k=>k.startsWith('jx-travel-v1:')&&JSON.parse(sessionStorage.getItem(k)).pending?.kind==='revive')")
        assert len(lost) == 1 and len(sent) == 1
        assert committed['hero']['srv']['travelEpoch'] == before['hero']['srv'].get('travelEpoch',0) + 1
        assert committed['hero']['viTri'] == before['tk']['reviveAt']
        assert committed['hero']['srv']['mau']['hp'] == lost[0]['reply']['health']['hpMax']
        assert committed['hero']['srv']['mau']['mp'] == lost[0]['reply']['health']['mpMax']
        assert not committed['hero']['srv'].get('chet')
        assert not committed['hero'].get('npcStates',{}).get('441')
        assert page.evaluate('() => VL.world.player.hp') == 0
        old_frame = page.evaluate('() => VL.world.travelFrame')
        assert old_frame['epoch'] == before['hero']['srv'].get('travelEpoch',0)
        page.screenshot(path=str(output / f'tk-{args.phe}-unknown.png'))

        page.unroute('**/api/travel', lose)
        page.reload(wait_until='domcontentloaded')
        enter(page)
        page.wait_for_function('() => VL.world && VL.tk.laTo() && VL.tk.p && VL.world.player.hp>0', timeout=90000)
        page.locator('.zl.on').wait_for(state='hidden', timeout=30000)
        final = state(page)
        assert final['hero']['srv']['travelEpoch'] == committed['hero']['srv']['travelEpoch']
        assert final['tk']['phe'] == args.phe
        assert final['hero']['viTri'] == before['tk']['reviveAt']
        assert final['hero']['srv']['tkRevive'] == committed['hero']['srv']['tkRevive']
        actual = page.evaluate('() => ({z:VL.world.zone.id,x:VL.world.player.x,y:VL.world.player.y,hp:VL.world.player.hp,mp:VL.world.player.mp,frame:VL.world.travelFrame})')
        assert {k:actual[k] for k in ('z','x','y')} == {k:final['hero']['viTri'][k] for k in ('z','x','y')}
        assert actual['hp'] == final['hero']['srv']['mau']['hp']
        assert actual['mp'] == final['hero']['srv']['mau']['mp']
        assert actual['frame'] == {'cid':final['id'],'epoch':final['hero']['srv']['travelEpoch']}
        assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
        assert final['hero']['gold'] == before['hero']['gold']
        assert final['hero']['exp'] == before['hero']['exp']
        stale = page.evaluate("""async frame => {
          const response=await fetch('/api/nhip',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({o:0,s:{z:380,x:1,y:1,hp:0,mp:0},frame})});
          return {status:response.status,body:await response.json()};
        }""", old_frame)
        assert stale['status'] == 409
        assert stale['body']['ma'] == 'tk-life-changed'
        after_stale = state(page)
        assert after_stale['hero']['srv']['tkRevive'] == final['hero']['srv']['tkRevive']
        assert not after_stale['hero']['srv'].get('chet')
        assert after_stale['hero']['srv']['mau']['hp'] > 0
        assert not errors, errors
        if args.actor:
            assert page.evaluate('() => VL.tk.p.serverBots===1 && VL.tk.st.serverBots && !VL.tk.st.chu')
        names = ('main.js','tongkim.js','tkbot.js') if args.actor else ('main.js','tongkim.js')
        sources = {name:hashlib.sha256(page.request.get(args.url+'src/game/'+name).body()).hexdigest() for name in names}
        report = {'phase':'TK signed respawn loss/reload','phe':args.phe,'before':before,'lost':lost,'committed':committed,'final':final,'actual':actual,'stale':stale,'sources':sources,'errors':errors}
        if args.actor:
            report['actor'] = page.evaluate('() => ({serverBots:VL.tk.p.serverBots,clientHost:VL.tk.st.chu,frame:VL.world.travelFrame})')
        (output / f'tk-{args.phe}-revive.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        page.screenshot(path=str(output / f'tk-{args.phe}-revived.png'))
        if args.actor:
            (output / f'tk-{args.phe}-actor.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
            page.screenshot(path=str(output / f'tk-{args.phe}-actor.png'))
        print(json.dumps({'result':'PASS actual Main TK corpse, signed respawn lost ACK/reload, late pulse denied','phe':args.phe,'sources':sources}),flush=True)
    finally:
        browser.close()
