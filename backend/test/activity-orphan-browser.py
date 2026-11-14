"""Actual startup recovery of a seeded corpse with no active VA/VD run."""
import argparse
import hashlib
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_saved_state import wait_saved_state

parser = argparse.ArgumentParser()
parser.add_argument('url')
args = parser.parse_args()
output = Path(__file__).resolve().parents[3] / '.audit-release/tmp'
errors, lost = [], []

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
        assert before['hero']['viTri']['z'] in (480,853)
        activity = 'va' if before['hero']['viTri']['z'] == 480 else 'vd'
        assert before['hero'][activity]['dang'] is None
        assert before['hero']['srv']['mau']['hp'] == 0

        def lose(route):
            if route.request.post_data_json.get('kind') != 'activity-recover':
                route.continue_()
                return
            response = route.fetch()
            assert response.status == 200, response.text()
            lost.append({'request':route.request.post_data_json,'reply':response.json()})
            route.abort('failed')

        page.route('**/api/travel', lose)
        enter(page, login=True)
        destination = 53 if activity == 'va' else 37
        recovered = wait_saved_state(page, args.url, lambda saved:saved['hero']['viTri']['z'] == destination)
        assert len(lost) == 1
        assert recovered['hero']['srv']['travelEpoch'] == before['hero']['srv'].get('travelEpoch',0) + 1
        assert recovered['hero']['srv']['mau'] == before['hero']['srv']['mau']
        assert recovered['hero']['srv']['chet'] == before['hero']['srv']['chet']
        assert recovered['hero']['npcStates']['441'] == before['hero']['npcStates']['441']
        assert recovered['hero'][activity] == before['hero'][activity]
        assert recovered['history'] == {'va':0,'vd':0}
        page.wait_for_timeout(500)
        assert page.evaluate('() => VL.world===null')
        assert page.evaluate("() => Object.keys(sessionStorage).some(k=>k.startsWith('jx-travel-v1:')&&JSON.parse(sessionStorage.getItem(k)).pending?.kind==='activity-recover')")
        page.unroute('**/api/travel', lose)
        page.reload(wait_until='domcontentloaded')
        enter(page)
        page.wait_for_function("() => VL.world && document.querySelector('#hud').classList.contains('on') && VL.world.player.hp===0", timeout=90000)
        page.locator('.zl.on').wait_for(state='hidden', timeout=30000)
        saved = state(page)
        assert saved['hero']['srv']['travelEpoch'] == recovered['hero']['srv']['travelEpoch']
        assert page.evaluate('() => VL.world.zone.id') == saved['hero']['viTri']['z']
        assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
        assert saved['hero']['npcStates'].get('441')
        page.get_by_text('Về thành dưỡng sức', exact=True).wait_for(state='visible', timeout=30000)
        page.locator('.jw-link[data-n="OK"]:visible').click()
        page.wait_for_function('() => VL.world.player.hp>0 && !VL.hero.srv.chet', timeout=30000)
        page.locator('.zl.on').wait_for(state='hidden', timeout=30000)
        final = state(page)
        assert final['hero']['srv']['mau']['hp'] > 0
        assert not final['hero']['srv'].get('chet')
        actual = page.evaluate('() => ({z:VL.world.zone.id,x:VL.world.player.x,y:VL.world.player.y,hp:VL.world.player.hp,mp:VL.world.player.mp})')
        assert {k:actual[k] for k in ('z','x','y')} == {k:final['hero']['viTri'][k] for k in ('z','x','y')}
        assert actual['hp'] == final['hero']['srv']['mau']['hp']
        assert actual['mp'] == final['hero']['srv']['mau']['mp']
        assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
        assert final['hero']['srv']['travelEpoch'] == recovered['hero']['srv']['travelEpoch'] + 1
        assert final['hero']['gold'] == before['hero']['gold']
        assert final['hero']['exp'] == before['hero']['exp']
        assert final['hero'][activity] == before['hero'][activity]
        assert final['history'] == {'va':0,'vd':0}
        assert not final['hero'].get('npcStates',{}).get('441')
        assert not errors, errors
        sources = {name:hashlib.sha256(page.request.get(args.url+'src/game/'+name).body()).hexdigest() for name in ('main.js','travel-queue.js')}
        (output / ('orphan-'+activity+'.json')).write_text(json.dumps({'before':before,'lost':lost,'final':final,'sources':sources,'errors':errors},ensure_ascii=False,indent=2),encoding='utf-8')
        page.screenshot(path=str(output / ('orphan-'+activity+'.png')))
        print(json.dumps({'stage':'PASS signed orphan startup loss/reload keeps corpse, then distinct public revive heals once','activity':activity,'sources':sources}),flush=True)
    finally:
        browser.close()
