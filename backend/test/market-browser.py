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
        seller_acks = []
        def capture_ack(response):
            if response.url.endswith('/api/cho') and response.status == 200:
                payload = response.json()
                if payload.get('npcAck'):
                    seller_acks.append({'body': response.request.post_data_json, 'ack': payload['npcAck']})
        seller.on('response', capture_ack)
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
        assert seller.evaluate('audit.hero().bag.some(item=>item.k==="armor:1")') is False
        seller.evaluate('audit.gw.cho.moSapMinh()')
        seller.wait_for_function('() => audit.W.get("sap").node("ItemBox").querySelectorAll(".jw-it").length===1')
        print('PASS Chromium seller lists selected bag item through rendered price dialog and sees escrow')

        seller.evaluate('audit.W.get("sap").node("ItemBox").querySelector(".jw-it").click()')
        seller.locator('input[name="gia-ban"]').fill('200')
        seller.locator('input[name="gia-ban"]').press('Enter')
        seller.wait_for_function('() => audit.hero().sap.ds[0].gia===200')
        assert seller.evaluate('audit.hero().bag.some(item=>item.k==="armor:1")') is False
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
        lost_purchase = {}
        def lose_committed_response(route):
            if route.request.post_data_json.get('viec') != 'mua':
                route.continue_()
                return
            response = route.fetch()
            assert response.status == 200, response.text()
            assert response.json()['npcAck']['replayed'] is False
            lost_purchase.update(body=route.request.post_data_json, ack=response.json()['npcAck'])
            route.abort('failed')
        seller.route('**/api/cho', lose_committed_response)
        seller.evaluate('audit.W.get("trade").node("OkBtn").click()')
        seller.wait_for_function('() => audit.messages.length>0')
        seller.unroute('**/api/cho', lose_committed_response)
        assert seller.evaluate('Object.keys(sessionStorage).filter(k=>k.endsWith(":cho")).length') == 1
        committed_seller = seller.evaluate('audit.db(2)')
        committed_buyer = buyer.evaluate('audit.db(1)')
        assert committed_seller['gold'] == 10300-selected['gia']
        assert len(committed_seller['bag']) == 2
        assert committed_buyer['gold'] == bought['gold']+400
        assert len(committed_buyer['bag']) == 0
        seller.reload(wait_until='networkidle')
        seller.wait_for_function('() => window.ready')
        seller.evaluate("audit.login('marketseller')")
        purchase_replays = [entry for entry in seller_acks if entry['body'] == lost_purchase['body']]
        assert len(purchase_replays) == 1
        assert purchase_replays[0]['ack'] == {**lost_purchase['ack'], 'replayed': True}
        assert seller.evaluate('Object.keys(sessionStorage).filter(k=>k.endsWith(":cho")).length') == 0
        assert seller.evaluate('(body)=>audit.Net.cho(0,body).then(()=>0,error=>error.status)', selected) == 409
        assert seller.evaluate('audit.db(2)') == committed_seller
        assert buyer.evaluate('audit.db(1)') == committed_buyer
        assert seller.evaluate('audit.hero().bag.find(item=>item.k==="armor:1").m') == 90
        print('PASS Chromium lost committed purchase response and reload preserve assets; replay cannot pay twice')
        listing_requests = []
        seller.on('request', lambda request: listing_requests.append(request.post_data_json) if request.url.endswith('/api/cho') and request.post_data_json.get('viec') == 'dinhGia' else None)
        partial = seller.evaluate('({viec:"dinhGia",u:3000000,n:1,gia:50,selection:JSON.stringify(audit.hero().bag.find(item=>item.u===3000000))})')
        lost_listing = {}
        def lose_listing_response(route):
            if route.request.post_data_json.get('viec') != 'dinhGia':
                route.continue_()
                return
            response = route.fetch()
            assert response.status == 200, response.text()
            assert response.json()['npcAck']['replayed'] is False
            lost_listing.update(body=route.request.post_data_json, ack=response.json()['npcAck'])
            route.abort('failed')
        seller.route('**/api/cho', lose_listing_response)
        assert seller.evaluate('(body)=>audit.Net.cho(0,body).then(()=>false,error=>error.net)', partial) is True
        seller.unroute('**/api/cho', lose_listing_response)
        after_listing = seller.evaluate('audit.db(2)')
        assert next(item for item in after_listing['bag'] if item['u'] == 3000000)['n'] == 4
        assert seller.evaluate('Object.keys(sessionStorage).filter(k=>k.endsWith(":cho")).length') == 1
        seller.reload(wait_until='networkidle')
        seller.wait_for_function('() => window.ready')
        seller.evaluate("audit.login('marketseller')")
        assert seller.evaluate('audit.db(2)') == after_listing
        assert seller.evaluate('audit.hero().sap.ds.length') == 1
        assert listing_requests[-1] == listing_requests[-2]
        listing_replays = [entry for entry in seller_acks if entry['body'] == lost_listing['body']]
        assert len(listing_replays) == 1
        assert listing_replays[0]['ack'] == {**lost_listing['ack'], 'replayed': True}
        assert seller.evaluate('Object.keys(sessionStorage).filter(k=>k.endsWith(":cho")).length') == 0
        print('PASS Chromium lost partial-stack listing ACK replays exact stored intent after reload without consuming a second unit')

        partial = seller.evaluate('({viec:"dinhGia",u:3000000,n:1,gia:50,selection:JSON.stringify(audit.hero().bag.find(item=>item.u===3000000))})')
        def stop_listing_before_commit(route):
            if route.request.post_data_json.get('viec') == 'dinhGia':
                route.abort('failed')
            else:
                route.continue_()
        seller.route('**/api/cho', stop_listing_before_commit)
        assert seller.evaluate('(body)=>audit.Net.cho(0,body).then(()=>false,error=>error.net)', partial) is True
        seller.unroute('**/api/cho', stop_listing_before_commit)
        assert seller.evaluate('audit.db(2)') == after_listing
        before_commit_packet = listing_requests[-1]
        before_commit_id = seller.evaluate('(token)=>JSON.parse(atob(token.split(".")[0].replaceAll("-","+").replaceAll("_","/"))).id', before_commit_packet['npcToken'])
        assert seller.evaluate('Object.keys(sessionStorage).filter(k=>k.endsWith(":cho")).length') == 1
        seller.reload(wait_until='networkidle')
        seller.wait_for_function('() => window.ready')
        seller.evaluate("audit.login('marketseller')")
        assert next(item for item in seller.evaluate('audit.db(2)')['bag'] if item['u'] == 3000000)['n'] == 3
        assert seller.evaluate('audit.hero().sap.ds.length') == 2
        assert listing_requests[-1] == listing_requests[-2]
        first_acks = [entry for entry in seller_acks if entry['body'] == before_commit_packet]
        assert len(first_acks) == 1
        assert first_acks[0]['ack'] == {'v': 1, 'cid': before_commit_packet['cid'], 'id': before_commit_id, 'replayed': False}
        assert seller.evaluate('Object.keys(sessionStorage).filter(k=>k.endsWith(":cho")).length') == 0
        print('PASS Chromium pending partial-stack listing survives failure before commit and commits once after reload')

        seller_requests = []
        seller.on('request', lambda request: seller_requests.append(request.post_data_json) if request.url.endswith('/api/cho') else None)
        for change in ['hero', 'world', 'slot']:
            seller.evaluate('audit.gw.cho.dinhGiaMon(audit.hero().bag.find(item=>item.u===3000000),null,false)')
            if change == 'hero':
                seller.evaluate('audit.replaceHero()')
            elif change == 'world':
                seller.evaluate('audit.replaceWorld()')
            else:
                seller.evaluate('audit.hero().slot=1')
            before_dispatch = len(seller_requests)
            before_api_dispatch = seller.evaluate('audit.dispatches.length')
            seller.locator('input[name="gia-ban"]').fill('50')
            seller.locator('input[name="gia-ban"]').press('Enter')
            assert len(seller_requests) == before_dispatch
            assert seller.evaluate('audit.dispatches.length') == before_api_dispatch
            seller.evaluate('audit.W.get("dinhgia").hide()')
            seller.evaluate("audit.login('marketseller')")
        print('PASS Chromium old price modal cannot dispatch after character, world or slot changes')

        buyer_requests = []
        buyer.on('request', lambda request: buyer_requests.append(request.post_data_json) if request.url.endswith('/api/cho') else None)
        for change in ['hero', 'world', 'slot']:
            buyer.evaluate('audit.gw.cho.moBang();audit.gw.cho.the=4')
            buyer.wait_for_function('() => audit.gw.cho.ds?.length===2')
            buyer.evaluate('audit.gw.cho._veBang();audit.gw.cho.o[0].bi.el.click()')
            buyer.wait_for_function('() => audit.W.get("trade").visible')
            if change == 'hero':
                buyer.evaluate('audit.replaceHero()')
            elif change == 'world':
                buyer.evaluate('audit.replaceWorld()')
            else:
                buyer.evaluate('audit.hero().slot=1')
            before_dispatch = len(buyer_requests)
            before_api_dispatch = buyer.evaluate('audit.dispatches.length')
            buyer.evaluate('audit.W.get("trade").node("OkBtn").click()')
            assert len(buyer_requests) == before_dispatch
            assert buyer.evaluate('audit.dispatches.length') == before_api_dispatch
            buyer.evaluate('audit.W.get("trade").hide();audit.W.get("chotroi").hide()')
            buyer.evaluate("audit.login('marketbuyer')")
        assert buyer.evaluate('audit.db(1)') == committed_buyer
        print('PASS Chromium old purchase confirmation cannot dispatch after character, world or slot changes')
        native_item = {**next(item for item in committed_seller['bag'] if item['k'] == 'armor:1'), 'u': 123, 'gia': 100, 'mua': 110}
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
