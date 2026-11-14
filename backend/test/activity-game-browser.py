"""Actual VA/VD entry, death dialog and healthy exit with lost committed ACKs."""
import argparse
import hashlib
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_saved_state import wait_saved_state

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('activity', choices=['va', 'vd'])
parser.add_argument('--entry-loss', action='store_true')
args = parser.parse_args()
activity, zone = args.activity, 480 if args.activity == 'va' else 853
output = Path(__file__).resolve().parents[3] / '.audit-release/tmp'
errors, lost = [], []

def state(page):
    return page.request.get(args.url + 'src/audit-travel-state.js').json()

def wait_history(page, count):
    return wait_saved_state(page, args.url, lambda saved:saved['history'][activity] == count)

def enter_game(page, login=False):
    if login:
        page.locator('#lg-name').fill('travelbrowser')
        page.locator('#lg-pass').fill('local-travel-browser')
        page.locator('#lg-ok').click()
    page.locator('#s-select').wait_for(state='visible', timeout=30000)
    page.get_by_role('button', name='Vào trò chơi', exact=True).click()
    page.wait_for_function("() => VL.world && document.querySelector('#hud').classList.contains('on')", timeout=90000)
    page.locator('.zl.on').wait_for(state='hidden', timeout=60000)

def activity_call(page, action):
    page.locator('.zl.on').wait_for(state='hidden', timeout=60000)
    return page.evaluate("b => __vaGoi(b)" if activity == 'va' else "b => VL.vde.goi(b)", {'viec': action, **({'cap': 2} if action == 'vao' and activity == 'va' else {})})

def align(page, saved):
    actual = page.evaluate('() => ({z:VL.world.zone.id,x:VL.world.player.x,y:VL.world.player.y,hp:VL.world.player.hp,mp:VL.world.player.mp})')
    assert {k:actual[k] for k in ('z','x','y')} == {k:saved['hero']['viTri'][k] for k in ('z','x','y')}
    assert actual['hp'] == saved['hero']['srv']['mau']['hp'] > 0
    assert actual['mp'] == saved['hero']['srv']['mau']['mp']
    assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={'width':1366,'height':900})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(args.url + 'play/?test=1', wait_until='domcontentloaded')
        page.locator('#s-login').wait_for(state='visible', timeout=60000)
        page.wait_for_load_state('networkidle', timeout=30000)
        enter_game(page, login=True)
        entry_lost = []
        if args.entry_loss:
            def lose_entry(route):
                if route.request.post_data_json.get('kind') != 'activity-enter':
                    route.continue_()
                    return
                response = route.fetch()
                assert response.status == 200, response.text()
                entry_lost.append({'request':route.request.post_data_json,'reply':response.json()})
                route.abort('failed')
            page.route('**/api/travel', lose_entry)
        activity_call(page, 'vao')
        if args.entry_loss:
            committed_entry = wait_saved_state(page, args.url, lambda saved:bool(saved['hero'].get(activity, {}).get('dang')))
            assert len(entry_lost) == 1
            for _ in range(3):
                page.wait_for_timeout(1000)
                saved = state(page)
                assert saved['hero']['viTri'] == committed_entry['hero']['viTri']
                assert saved['hero'][activity]['dang']['run'] == committed_entry['hero'][activity]['dang']['run']
                assert saved['hero']['gold'] == committed_entry['hero']['gold']
                assert saved['hero']['srv']['travelEpoch'] == committed_entry['hero']['srv']['travelEpoch']
                assert page.evaluate('() => VL.world.zone.id') == 53
            page.unroute('**/api/travel', lose_entry)
            page.reload(wait_until='domcontentloaded')
            enter_game(page)
        page.wait_for_function('(z) => VL.world.zone.id===z', arg=zone, timeout=60000)
        first = state(page)
        assert first['hero']['viTri']['z'] == zone, first
        run_a = first['hero'][activity]['dang']['run']
        if args.entry_loss:
            assert run_a == committed_entry['hero'][activity]['dang']['run']
            assert first['hero']['gold'] == committed_entry['hero']['gold']
            assert first['hero']['srv']['travelEpoch'] == committed_entry['hero']['srv']['travelEpoch']
            align(page, first)
        epoch = first['hero']['srv']['travelEpoch']
        page.screenshot(path=str(output / ('activity-' + activity + '-entered.png')))
        page.request.post(args.url + 'src/audit-revive-death.js')
        page.reload(wait_until='domcontentloaded')
        enter_game(page)
        page.wait_for_function('(z) => VL.world.zone.id===z && VL.world.player.hp===0 && !!window.__hoiSinh', arg=zone, timeout=30000)
        page.get_by_text('Về thành dưỡng sức', exact=True).wait_for(state='visible', timeout=30000)
        corpse = state(page)
        page.screenshot(path=str(output / ('activity-' + activity + '-corpse.png')))

        def lose_response(route):
            body = route.request.post_data_json
            if body.get('kind') not in ('revive', 'activity-exit'):
                route.continue_()
                return
            response = route.fetch()
            assert response.status == 200, response.text()
            lost.append({'request':body,'reply':response.json()})
            route.abort('failed')

        page.route('**/api/travel', lose_response)
        page.locator('.jw-link[data-n="OK"]:visible').click()
        wait_history(page, 1)
        for _ in range(3):
            page.wait_for_timeout(1000)
            committed = state(page)
            assert len(lost) == 1
            assert committed['hero']['srv']['mau']['hp'] > 0
            assert committed['hero'][activity]['dang'] is None
            assert committed['hero']['srv']['travelEpoch'] == epoch + 1
            assert committed['hero']['gold'] == corpse['hero']['gold']
            assert committed['hero']['exp'] == corpse['hero']['exp']
            assert page.evaluate('() => VL.world.player.hp') == 0
        page.unroute('**/api/travel', lose_response)
        page.reload(wait_until='domcontentloaded')
        enter_game(page)
        after_death = state(page)
        align(page, after_death)
        assert after_death['history'][activity] == 1
        assert not after_death['hero'].get('npcStates', {}).get('441')
        page.screenshot(path=str(output / ('activity-' + activity + '-revived.png')))
        print(json.dumps({'stage':'PASS actual entry and corpse lost-ACK/reload','activity':activity,'run':run_a,'z':after_death['hero']['viTri']['z']}, ensure_ascii=True), flush=True)

        activity_call(page, 'vao')
        page.wait_for_function('(z) => VL.world.zone.id===z', arg=zone, timeout=60000)
        if activity == 'vd':
            page.wait_for_function('() => VL.vdd.p?.v===2 && !!VL.vdd.p.epoch', timeout=15000)
        second = state(page)
        assert second['hero'][activity]['dang']['run'] != run_a
        page.route('**/api/travel', lose_response)
        activity_call(page, 'ra')
        wait_history(page, 2)
        committed = state(page)
        assert len(lost) == 2, lost
        assert committed['hero']['srv']['travelEpoch'] == second['hero']['srv']['travelEpoch'] + 1
        assert committed['hero']['srv']['mau']['hp'] == lost[1]['reply']['health']['hp'] > 0
        assert committed['hero']['srv']['mau']['hp'] <= second['hero']['srv']['mau']['hp'], 'healthy exit cannot grant a heal'
        assert committed['hero']['gold'] == second['hero']['gold']
        assert committed['hero']['exp'] == second['hero']['exp']
        page.unroute('**/api/travel', lose_response)
        page.reload(wait_until='domcontentloaded')
        enter_game(page)
        final = state(page)
        align(page, final)
        assert final['history'][activity] == 2
        assert final['hero'][activity]['dang'] is None
        assert final['hero']['gold'] == committed['hero']['gold']
        assert final['hero']['exp'] == committed['hero']['exp']
        assert not errors, errors
        sources = {name:hashlib.sha256(page.request.get(args.url + 'src/game/' + name).body()).hexdigest() for name in ('main.js','travel-queue.js','viemde.js')}
        report = {'activity':activity,'entryLost':entry_lost,'runA':run_a,'lost':lost,'final':final,'sources':sources,'pageErrors':errors}
        (output / ('activity-' + activity + '-browser.json')).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        page.screenshot(path=str(output / ('activity-' + activity + '-exit.png')))
        print(json.dumps({'stage':'PASS healthy exit lost-ACK/reload without duplicate settlement','activity':activity,'sources':sources,'pageErrors':errors}), flush=True)
    finally:
        browser.close()
