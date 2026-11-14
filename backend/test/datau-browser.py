"""Local Chromium: real Net, production callbacks, authenticated Worker and D1."""
from pathlib import Path
import json
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
URL = 'http://127.0.0.1:8804/datau-fixture.html'
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            page = browser.new_page(viewport={"width": 1440, "height": 960})
            errors, packets = [], []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('request', lambda r: packets.append(r.post_data_json) if r.url.endswith('/api/da-tau') and r.method == 'POST' else None)
            page.goto(URL, wait_until='networkidle')
            page.wait_for_function('() => window.ready')
            page.evaluate('audit.login()')
            page.evaluate('audit.accept()')
            before = page.evaluate('audit.db()')
            page.get_by_role('button', name='Nộp vật phẩm', exact=True).click()
            page.locator('#submit').wait_for()
            assert page.evaluate('audit.db()') == before
            print('PASS authenticated production menu opens nonpaying give prompt')

            def lose_reply(route):
                response = route.fetch()
                assert response.status == 200, response.text()
                assert response.json()['npcAck']['replayed'] is False
                route.abort('failed')

            page.route('**/api/da-tau', lose_reply, times=1)
            page.locator('#submit').click()
            page.wait_for_function("() => Object.keys(sessionStorage).some(k=>k.includes(':da-tau'))")
            page.wait_for_function("() => document.querySelector('#message').textContent.length>0")
            committed = page.evaluate('audit.db()')
            assert committed['history'] == 1
            assert not any(b['u'] == 44 for b in committed['hero']['bag'])
            assert committed['hero']['gold'] > 1000000
            print('PASS lost HTTP reply retains outbox after one committed consume and reward')
            page.reload(wait_until='networkidle')
            page.wait_for_function('() => window.ready')
            page.evaluate('audit.open()')
            assert page.evaluate('audit.db()') == committed
            assert not page.evaluate("Object.keys(sessionStorage).some(k=>k.includes(':da-tau'))")
            submitted = [p for p in packets if p['viec'] == 'xong']
            assert len(submitted) == 2 and submitted[0] == submitted[1]
            assert not errors, errors
            print('PASS reload resends exact operation and drains receipt without duplicate payout')
            evidence = {"result": "3 browser checks PASS", "submittedUID": 44, "rewardHistories": 1, "goldGranted": committed['hero']['gold'] - 1000000, "replayEffects": 0, "scope": "Local integration fixture; native producers/team/full gameplay still OPEN"}
            page.locator('#evidence').evaluate('(el,text)=>el.textContent=text', json.dumps(evidence, ensure_ascii=False, indent=2))
            page.screenshot(path=str(ROOT / 'docs/AUDIT-ECONOMY-20261113/E72-BROWSER.png'), full_page=True)
        finally:
            browser.close()
finally:
    try:
        urlopen('http://127.0.0.1:8804/src/datau-stop.json', timeout=5).close()
    except OSError:
        pass
