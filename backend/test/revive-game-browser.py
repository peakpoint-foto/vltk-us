"""Real Main/World revive UI against isolated loopback Worker and D1."""
import argparse
import hashlib
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_saved_state import wait_saved_state

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('--inspect', action='store_true')
args = parser.parse_args()
errors, lost = [], []
output = Path(__file__).resolve().parents[3] / '.audit-release/tmp'

def state(page):
    return page.request.get(args.url + 'src/audit-travel-state.js').json()

def enter(page, login=False):
    if login:
        page.locator('#lg-name').fill('travelbrowser')
        page.locator('#lg-pass').fill('local-travel-browser')
        page.locator('#lg-ok').click()
    page.locator('#s-select').wait_for(state='visible', timeout=30000)
    page.get_by_role('button', name='Vào trò chơi', exact=True).click()
    page.wait_for_function("() => VL.world && document.querySelector('#hud').classList.contains('on')", timeout=90000)

def corpse_dialog(page):
    page.wait_for_function("() => VL.world.player.hp===0 && !!window.__hoiSinh", timeout=30000)
    page.get_by_text('Về thành dưỡng sức', exact=True).wait_for(state='visible', timeout=30000)

def aligned(page, saved):
    point = saved['hero']['viTri']
    actual = page.evaluate('() => ({z:VL.world.zone.id,x:VL.world.player.x,y:VL.world.player.y,hp:VL.world.player.hp,mp:VL.world.player.mp})')
    assert {k: actual[k] for k in ('z', 'x', 'y')} == {k: point[k] for k in ('z', 'x', 'y')}
    assert actual['hp'] == saved['hero']['srv']['mau']['hp']
    assert actual['mp'] == saved['hero']['srv']['mau']['mp']
    assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
    return actual

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={'width': 1366, 'height': 900})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(args.url + 'play/?test=1', wait_until='domcontentloaded')
        page.locator('#s-login').wait_for(state='visible', timeout=60000)
        page.wait_for_load_state('networkidle', timeout=30000)
        enter(page, login=True)
        initial = state(page)
        base_epoch = initial['hero']['srv'].get('travelEpoch', 0)
        assert page.evaluate('() => VL.world.player.hp') == 0
        if args.inspect:
            page.wait_for_timeout(8000)
            print(json.dumps({'stage':'inspect corpse','text':page.locator('body').inner_text()[-3500:],'errors':errors}, ensure_ascii=True), flush=True)
            page.screenshot(path=str(output / 'revive-browser-inspect.png'))
            raise SystemExit(0)
        corpse_dialog(page)
        assert state(page)['hero']['exp'] == initial['hero']['exp'], 'restoring corpse cannot charge another death penalty'

        def lose_response(route):
            if route.request.post_data_json.get('kind') != 'revive':
                route.continue_()
                return
            response = route.fetch()
            assert response.status == 200, response.text()
            lost.append({'request':route.request.post_data_json,'reply':response.json()})
            route.abort('failed')

        page.route('**/api/travel', lose_response)
        page.locator('.jw-link[data-n="OK"]:visible').click()
        wait_saved_state(page, args.url, lambda saved:not saved['hero']['srv'].get('chet'))
        for _ in range(3):
            page.wait_for_timeout(1000)
            saved = state(page)
            assert len(lost) == 1
            assert saved['hero']['srv']['mau']['hp'] > 0
            assert saved['hero']['srv']['travelEpoch'] == base_epoch + 1
            assert saved['hero']['srv']['mau']['hp'] == lost[0]['reply']['health']['hp']
            assert page.evaluate('() => VL.world.player.hp') == 0
        page.unroute('**/api/travel', lose_response)
        page.reload(wait_until='domcontentloaded')
        enter(page)
        saved = state(page)
        aligned(page, saved)
        assert saved['hero']['srv']['mau']['hp'] > 0
        assert saved['hero']['srv']['travelEpoch'] == base_epoch + 1
        assert saved['hero']['exp'] == initial['hero']['exp']
        assert saved['hero']['gold'] == initial['hero']['gold']
        assert not saved['hero'].get('pld')
        assert not saved['hero'].get('npcStates', {}).get('441')
        print(json.dumps({'stage':'PASS Main lost revive response then reload','z':saved['hero']['viTri']['z'],'hp':saved['hero']['srv']['mau']['hp']}, ensure_ascii=True), flush=True)

        death_b = page.request.post(args.url + 'src/audit-revive-death.js').json()['death']
        old = page.evaluate("async body => {const r=await fetch('/api/travel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};}", lost[0]['request'])
        assert old['status'] == 200, old
        assert old['body']['health']['hp'] == 0
        assert old['body']['death']['id'] == death_b
        assert state(page)['hero']['srv']['chet']['id'] == death_b
        page.reload(wait_until='domcontentloaded')
        enter(page)
        assert page.evaluate('() => VL.world.player.hp') == 0
        corpse_dialog(page)
        page.locator('.jw-link[data-n="OK"]:visible').click()
        page.wait_for_function('() => VL.world.player.hp>0 && !VL.hero.srv.chet', timeout=30000)
        page.wait_for_function("() => document.querySelector('#hud').classList.contains('on') && Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)", timeout=30000)
        final = state(page)
        aligned(page, final)
        assert final['hero']['srv']['travelEpoch'] == base_epoch + 2
        assert final['hero']['exp'] == initial['hero']['exp']
        assert final['hero']['gold'] == initial['hero']['gold']
        assert not final['hero'].get('npcStates', {}).get('441')
        assert not errors, errors
        sources = {name:hashlib.sha256(page.request.get(args.url + 'src/game/' + name).body()).hexdigest() for name in ('main.js','travel-queue.js','canonical-health.js')}
        report = {'mode':initial['hero']['viTri']['z'],'initialDeath':initial['hero']['srv']['chet']['id'],'deathB':death_b,'lost':lost,'final':final,'sources':sources,'pageErrors':errors}
        (output / ('revive-browser-' + str(report['mode']) + '.json')).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        page.screenshot(path=str(output / ('revive-browser-' + str(report['mode']) + '.png')))
        print(json.dumps({'stage':'PASS old receipt/current corpse and second UI revive','epoch':final['hero']['srv']['travelEpoch'],'sources':sources,'pageErrors':errors}), flush=True)
    finally:
        browser.close()
