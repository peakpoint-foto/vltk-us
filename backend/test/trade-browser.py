"""Rendered production direct exchange plus real local auth/Worker/D1."""
from urllib.request import urlopen
import socket
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8798/market-fixture.html'

def portable(item):
    return {key: value for key, value in item.items() if key not in ('u', 'x', 'y')}

with sync_playwright() as p:
    browser = None
    try:
        browser = p.chromium.launch(headless=True)
        a = browser.new_context(viewport={'width': 1600, 'height': 900}).new_page()
        b = browser.new_context(viewport={'width': 1600, 'height': 900}).new_page()
        errors = []
        for page in [a, b]:
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(URL, wait_until='networkidle')
            page.wait_for_function('() => window.ready')
        a.evaluate("audit.login('marketseller')")
        b.evaluate("audit.login('marketbuyer')")
        original = a.evaluate('audit.hero().bag.find(item=>item.k==="armor:1")')

        a.evaluate("audit.gw.api.gd({viec:'xin',ten:'marketbuyer'})")
        b.evaluate("audit.gw.api.gd({viec:'xem'})")
        b.evaluate("audit.gw.api.gd({viec:'nhan'})")
        a.wait_for_function('() => audit.W.get("exchange").visible')
        b.wait_for_function('() => audit.W.get("exchange").visible')
        a.evaluate('audit.W.get("exchange").node("TakewithItemsBox").querySelector(".jw-it").dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true}))')
        a.wait_for_function('() => audit.gw._gd.p.ds.length===1 && !audit.gw._gd.cho')
        assert a.evaluate('audit.hero().bag.some(item=>item.k==="armor:1")') is False
        a.locator('input[name="tien-giao-dich"]').fill('500')
        a.locator('input[name="tien-giao-dich"]').press('Tab')
        a.wait_for_function('() => audit.hero().gold===9500 && audit.gw._gd.p.tien===500 && !audit.gw._gd.cho')
        assert a.evaluate('audit.Net.remove(0).then(()=>0,error=>error.status)') == 409
        assert a.evaluate('audit.db(2)')['gold'] == 9500
        print('PASS Chromium stages exact item and money; bodyless DELETE reaches active escrow protection')

        a.evaluate('audit.W.get("exchange").node("OkBtn").click()')
        a.wait_for_function('() => audit.gw._gd.p.khoa && !audit.gw._gd.cho')
        b.evaluate("audit.gw.api.gd({viec:'xem'})")
        b.evaluate('audit.W.get("exchange").node("OkBtn").click()')
        b.wait_for_function('() => audit.gw._gd.p.khoa && !audit.gw._gd.cho')
        a.evaluate("audit.gw.api.gd({viec:'xem'})")
        a.evaluate('audit.W.get("exchange").node("TradeBtn").click()')
        a.wait_for_function('() => audit.gw._gd.p.xn && !audit.gw._gd.cho')
        b.evaluate("audit.gw.api.gd({viec:'xem'})")
        b.evaluate('audit.W.get("exchange").node("TradeBtn").click()')
        b.wait_for_function('() => !audit.W.get("exchange").visible && audit.hero().bag.length===1')
        final_a, final_b = a.evaluate('audit.db(2)'), b.evaluate('audit.db(1)')
        assert final_a['gold'] == 9500
        assert final_b['gold'] == 10500
        assert portable(final_b['bag'][0]) == portable(original)
        assert sum(item['n'] for item in final_a['bag'] if item['k'] == 'potion:1') == 5
        print('PASS Chromium both players lock and confirm; one exact item and money transfer settles')

        a.evaluate("audit.gw.api.gd({viec:'xin',ten:'marketbuyer'})")
        b.evaluate("audit.gw.api.gd({viec:'xem'})")
        b.evaluate("audit.gw.api.gd({viec:'nhan'})")
        for change in ['hero', 'world', 'slot']:
            a.evaluate("audit.gw.api.gd({viec:'xem'})")
            a.wait_for_function('() => audit.W.get("exchange").visible')
            if change == 'hero':
                a.evaluate('audit.replaceHero()')
            elif change == 'world':
                a.evaluate('audit.replaceWorld()')
            else:
                a.evaluate('audit.hero().slot=1')
            count = a.evaluate('audit.tradeDispatches.length')
            a.locator('input[name="tien-giao-dich"]').fill('100')
            a.locator('input[name="tien-giao-dich"]').press('Tab')
            a.evaluate('audit.W.get("exchange").node("OkBtn").click();audit.W.get("exchange").node("CancelBtn").click()')
            assert a.evaluate('audit.tradeDispatches.length') == count
            assert a.evaluate('audit.db(2)') == final_a
            a.evaluate("audit.login('marketseller')")
        print('PASS Chromium stale exchange money, lock and close callbacks cannot dispatch for changed owner')

        a.evaluate("audit.gw.api.gd({viec:'xem'})")
        a.evaluate('audit.gw._gdHang=new Promise(resolve=>{audit.release=resolve;});audit.W.get("exchange").node("OkBtn").click()')
        count = a.evaluate('audit.tradeDispatches.length')
        a.evaluate('audit.replaceHero();audit.release()')
        a.wait_for_function('() => audit.gw._gd.cho===0')
        assert a.evaluate('audit.tradeDispatches.length') == count
        assert a.evaluate('audit.db(2)') == final_a
        a.evaluate("audit.login('marketseller');")
        a.evaluate("audit.gw.api.gd({viec:'xem'})")
        a.evaluate('audit.W.get("exchange").node("CancelBtn").click()')
        cancellation = a.evaluate('audit.gw._gdHang')
        assert cancellation is not None and cancellation['gd'] is None
        current_trade = a.evaluate('audit.Net.giaoDich(0,{viec:"xem"})')
        assert current_trade['gd']['p'] is None and 'id' not in current_trade['gd']
        assert a.evaluate('audit.db(2)') == final_a
        assert b.evaluate('audit.db(1)') == final_b
        a.wait_for_function('() => !audit.gw._gd && !audit.W.get("exchange").visible')
        print('PASS Chromium queued exchange action is discarded after owner switch and live cancellation remains usable')

        a.evaluate('audit.Net.logout()')
        assert a.evaluate('audit.Net.check()') is False
        assert a.evaluate('fetch("/api/toi").then(response=>response.status)') == 401
        print('PASS Chromium bodyless logout invalidates server session rather than only clearing local state')
        assert not errors, errors
    finally:
        try:
            if browser is not None:
                browser.close()
        finally:
            with urlopen('http://127.0.0.1:8798/src/market-stop.js', timeout=10) as response:
                assert response.status == 200
            deadline = time.monotonic() + 10
            while True:
                if sys.platform == 'win32':
                    result = subprocess.run(['netstat', '-ano', '-p', 'tcp'], capture_output=True, timeout=5, creationflags=subprocess.CREATE_NO_WINDOW)
                    rows = [line.split() for line in result.stdout.decode(errors='replace').splitlines()]
                    tcp = [row for row in rows if len(row) >= 5 and row[0].upper() == 'TCP']
                    if result.returncode != 0 or not tcp or not any(row[3] == 'LISTENING' for row in tcp):
                        raise RuntimeError('Cannot verify trade fixture listener shutdown')
                    if not any(row[1].rsplit(':', 1)[-1] == '8798' and row[3] == 'LISTENING' for row in tcp):
                        break
                else:
                    try:
                        with socket.create_connection(('127.0.0.1', 8798), timeout=1):
                            pass
                    except ConnectionRefusedError:
                        break
                    except TimeoutError:
                        pass
                if time.monotonic() >= deadline:
                    raise RuntimeError('Trade fixture still owns port8798 after shutdown')
                time.sleep(0.1)
