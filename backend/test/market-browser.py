"""Rendered production market/trade windows with real local auth/Worker/D1."""
from urllib.request import urlopen
import socket
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8798/market-fixture.html'

with sync_playwright() as p:
    browser = None
    try:
        browser = p.chromium.launch(headless=True)
        seller = browser.new_context(viewport={'width': 1600, 'height': 900}).new_page()
        buyer = browser.new_context(viewport={'width': 1600, 'height': 900}).new_page()
        errors = []
        for page in [seller, buyer]:
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(URL, wait_until='networkidle')
            page.wait_for_function('() => window.ready')
        seller.evaluate("audit.login('marketseller')")
        buyer.evaluate("audit.login('marketbuyer')")
        seller.evaluate("audit.gw.cho.dinhGiaMon(audit.hero().bag[0],null,false)")
        seller.locator('input[name="gia-ban"]').fill('100')
        seller.locator('input[name="gia-ban"]').press('Enter')
        seller.wait_for_function('() => audit.hero().sap.ds.length===1 && !audit.W.get("dinhgia").visible')
        assert seller.evaluate('audit.hero().bag.length') == 0
        seller.evaluate('audit.gw.cho.moSapMinh()')
        seller.wait_for_function('() => audit.W.get("sap").node("ItemBox").querySelectorAll(".jw-it").length===1')
        print('PASS Chromium seller lists selected bag item through rendered price dialog and sees escrow')

        seller.evaluate('audit.W.get("sap").node("ItemBox").querySelector(".jw-it").click()')
        seller.locator('input[name="gia-ban"]').fill('200')
        seller.locator('input[name="gia-ban"]').press('Enter')
        seller.wait_for_function('() => audit.hero().sap.ds[0].gia===200')
        assert seller.evaluate('audit.hero().bag.length') == 0
        print('PASS Chromium owner reprices existing escrow without listing a bag item')

        buyer.evaluate('audit.gw.cho.moBang();audit.gw.cho.the=1')
        buyer.wait_for_function('() => audit.gw.cho.ds?.length===1 && audit.gw.cho._loc().length===1')
        buyer.evaluate('audit.gw.cho._veBang()')
        buyer.wait_for_function('() => audit.gw.cho.o[0].box.textContent!==undefined && audit.gw.cho.o[0].d.style.visibility!=="hidden"')
        buyer.evaluate('audit.gw.cho.o[0].bi.el.click()')
        buyer.wait_for_function('() => audit.W.get("trade").visible')
        expected = buyer.evaluate('audit.gw.trade.it.mua')
        assert expected > 200
        assert buyer.evaluate('audit.gw._tradeInp.readOnly') is True

        seller.evaluate('audit.W.get("sap").node("ItemBox").querySelector(".jw-it").click()')
        seller.locator('input[name="gia-ban"]').fill('300')
        seller.locator('input[name="gia-ban"]').press('Enter')
        seller.wait_for_function('() => audit.hero().sap.ds[0].gia===300')
        buyer.evaluate('audit.W.get("trade").node("OkBtn").click()')
        buyer.wait_for_function('() => audit.messages.length>0')
        assert buyer.evaluate('audit.db(1)')['gold'] == 10000
        assert buyer.evaluate('audit.W.get("trade").visible') is True
        print('PASS Chromium stale displayed price is rejected without charging or closing confirmation')

        buyer.evaluate('audit.W.get("trade").hide();audit.gw.cho._taiBang()')
        buyer.wait_for_function('() => audit.gw.cho.ds[0].it.gia===300')
        buyer.evaluate('audit.gw.cho.o[0].bi.el.click()')
        buyer.wait_for_function('() => audit.W.get("trade").visible')
        cost = buyer.evaluate('audit.gw.trade.it.mua')
        buyer.evaluate('audit.W.get("trade").node("OkBtn").click()')
        buyer.wait_for_function('() => !audit.W.get("trade").visible && audit.hero().bag.length===1')
        bought = buyer.evaluate('audit.db(1)')
        assert bought['gold'] == 10000-cost
        assert bought['bag'][0]['d'] == [['lifemax_v', 50]]
        assert bought['bag'][0]['m'] == 90
        assert buyer.evaluate('audit.db(2)')['gold'] == 10300
        print('PASS Chromium buyer confirms refreshed listing and receives exact item with one seller credit')

        buyer.evaluate('audit.W.get("chotroi").hide();audit.gw.cho.dinhGiaMon(audit.hero().bag[0],null,false)')
        buyer.locator('input[name="gia-ban"]').fill('400')
        buyer.locator('input[name="gia-ban"]').press('Enter')
        buyer.wait_for_function('() => audit.hero().bag.length===0 && audit.hero().sap.ds.length===1')
        seller.evaluate('audit.W.get("sap").hide();audit.gw.cho.moBang();audit.gw.cho.the=1')
        seller.wait_for_function('() => audit.gw.cho.ds?.length===1')
        seller.evaluate('audit.gw.cho._veBang();audit.gw.cho.o[0].bi.el.click()')
        seller.wait_for_function('() => audit.W.get("trade").visible')
        selected = seller.evaluate('({viec:"mua",id:audit.gw.trade.it.listingId,gia:audit.gw.trade.it.mua})')
        def lose_committed_response(route):
            response = route.fetch()
            assert response.status == 200, response.text()
            route.abort('failed')
        seller.route('**/api/cho', lose_committed_response, times=1)
        seller.evaluate('audit.W.get("trade").node("OkBtn").click()')
        seller.wait_for_function('() => audit.messages.length>0')
        committed_seller = seller.evaluate('audit.db(2)')
        committed_buyer = buyer.evaluate('audit.db(1)')
        assert committed_seller['gold'] == 10300-selected['gia']
        assert len(committed_seller['bag']) == 1
        assert committed_buyer['gold'] == bought['gold']+400
        assert len(committed_buyer['bag']) == 0
        seller.reload(wait_until='networkidle')
        seller.wait_for_function('() => window.ready')
        seller.evaluate("audit.login('marketseller')")
        assert seller.evaluate('(body)=>audit.Net.cho(0,body).then(()=>0,error=>error.status)', selected) == 409
        assert seller.evaluate('audit.db(2)') == committed_seller
        assert buyer.evaluate('audit.db(1)') == committed_buyer
        assert seller.evaluate('audit.hero().bag[0].m') == 90
        print('PASS Chromium lost committed purchase response and reload preserve assets; replay cannot pay twice')
        native_item = {**committed_seller['bag'][0], 'u': 123, 'gia': 100, 'mua': 110}
        buyer.evaluate('''item=>{
            audit.nativeCalls=[];audit.nativeItem=item;
            audit.gw.api.cho=async body=>{audit.nativeCalls.push(body);return null;};
            const c=audit.gw.cho;c.ds=[{k:'native-seller',ten:'Native',it:item}];
            c.the=1;audit.W.get('chotroi').show();c._veBang();c.o[0].bi.el.click();
        }''', native_item)
        assert buyer.evaluate('audit.gw.trade.it.sapK') == 'native-seller'
        buyer.evaluate('audit.W.get("trade").node("OkBtn").click()')
        buyer.wait_for_function('() => audit.nativeCalls.length===1')
        assert buyer.evaluate('audit.nativeCalls[0]') == {'viec': 'mua', 'k': 'native-seller', 'u': 123, 'gia': 110}
        buyer.evaluate('audit.W.get("trade").hide();audit.W.get("chotroi").hide();audit.gw.cho.thuHoi(audit.nativeItem);audit.gw.cho.dinhGiaMon(audit.nativeItem,null,true)')
        buyer.locator('input[name="gia-ban"]').fill('200')
        buyer.locator('input[name="gia-ban"]').press('Enter')
        buyer.wait_for_function('() => audit.nativeCalls.length===3')
        assert buyer.evaluate('audit.nativeCalls[1]') == {'viec': 'thuHoi', 'u': 123}
        assert buyer.evaluate('audit.nativeCalls[2]') == {'viec': 'dinhGia', 'u': 123, 'gia': 200}
        assert buyer.evaluate('audit.db(1)') == committed_buyer
        print('PASS Chromium native-shaped rows retain UID/stall packets for board, purchase, withdrawal and reprice')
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
                    result = subprocess.run(
                        ['netstat', '-ano', '-p', 'tcp'], capture_output=True,
                        timeout=5, creationflags=subprocess.CREATE_NO_WINDOW,
                    )
                    rows = [line.split() for line in result.stdout.decode(errors='replace').splitlines()]
                    tcp = [row for row in rows if len(row) >= 5 and row[0].upper() == 'TCP']
                    if result.returncode != 0 or not tcp or not any(row[3] == 'LISTENING' for row in tcp):
                        raise RuntimeError('Cannot verify market fixture listener shutdown')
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
                    raise RuntimeError('Market fixture still owns port8798 after shutdown')
                time.sleep(0.1)
