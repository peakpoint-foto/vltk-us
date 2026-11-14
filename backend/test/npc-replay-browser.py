"""Local Chromium and production Net/Worker: committed lost ACK and reload."""
from urllib.request import urlopen
from pathlib import Path
import json
import os
import socket
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

PORT = int(os.environ.get('AUDIT_NPC_BROWSER_PORT', '8797'))
URL = f'http://127.0.0.1:{PORT}/npc-fixture.html'

def lost_response(route):
    response = route.fetch()
    assert response.status == 200, response.text()
    assert response.json()['npcAck']['replayed'] is False
    route.abort('failed')

with sync_playwright() as playwright:
    browser = None
    try:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page()
        errors = []
        replay_requests = []
        replay_acks = []
        replay_outcomes = []
        page.on('request', lambda request: replay_requests.append(request.post_data_json) if request.url.endswith(('/api/npc-kim-hoang', '/api/sat-thu', '/api/npc-tay-luyen', '/api/npc-vang', '/api/npc-hang', '/api/npc-huyen-tinh', '/api/npc-su-kien', '/api/npc-cong-trang')) else None)
        def capture_ack(response):
            if response.status == 200 and response.url.endswith(('/api/npc-kim-hoang', '/api/sat-thu', '/api/npc-tay-luyen', '/api/npc-vang', '/api/npc-hang', '/api/npc-huyen-tinh', '/api/npc-su-kien', '/api/npc-cong-trang')):
                payload = response.json()
                ack = payload.get('npcAck')
                if ack:
                    replay_acks.append(ack)
                    replay_outcomes.append(payload)
        page.on('response', capture_ack)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(URL, wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        page.evaluate("audit.Net.login('npcbrowser','fixture-password-123')")
        page.evaluate("async()=>{const j=await audit.Net.npcKimHoang(0,{viec:'ds'});audit.operation={viec:'nang',u:1000000,cid:j.npcOp.cid,npcToken:j.npcOp.token};}")
        page.route('**/api/npc-kim-hoang', lost_response, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcKimHoang(0,audit.operation);}catch(e){return e.net;}}") is True
        saved_operation = page.evaluate('audit.operation')
        before = page.evaluate('audit.db()')
        assert any(item['k'] == 'hk:5444' for item in before['bag'])
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        menu = page.evaluate("audit.Net.npcKimHoang(0,{viec:'ds'})")
        assert replay_requests[0] == {'o': 0, **saved_operation}
        assert replay_acks[0]['replayed'] is True
        assert menu['nv'] == before
        assert page.evaluate('audit.db()') == before
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        print('PASS Chromium lost upgrade ACK then reload replays exact saved intent once')

        page.evaluate("async()=>{const j=await audit.Net.npcKimHoang(0,{viec:'ds'});audit.operation={viec:'nang',u:j.trangSuc[0].u,cid:j.npcOp.cid,npcToken:j.npcOp.token};}")
        page.route('**/api/npc-kim-hoang', lambda route: route.abort('failed'), times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcKimHoang(0,audit.operation);}catch(e){return e.net;}}") is True
        assert page.evaluate('audit.db()') == before
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        recovered = page.evaluate("audit.Net.npcKimHoang(0,{viec:'ds'})")['nv']
        assert any(item['k'] == 'hk:5445' for item in recovered['bag'])
        assert page.evaluate('audit.db()') == recovered
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        print('PASS Chromium reload preserves an intent that failed before reaching the Worker')

        page.evaluate("async()=>{const j=await audit.Net.satThu(0,{viec:'mo'});audit.claim={viec:'nhan',cid:j.npcOp.cid,npcToken:j.npcOp.token};}")
        page.route('**/api/sat-thu', lost_response, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.satThu(0,audit.claim);}catch(e){return e.net;}}") is True
        saved_claim = page.evaluate('audit.claim')
        pending_claim = page.evaluate("Object.entries(sessionStorage).filter(([k])=>k.startsWith('vltk:npc-operation:')).map(([,v])=>JSON.parse(v))")
        assert len(pending_claim) == 1
        assert pending_claim[0]['body'] == saved_claim
        completed = page.evaluate('audit.db()')
        assert 'satThu' not in completed
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        menu = page.evaluate("audit.Net.satThu(0,{viec:'mo'})")
        assert replay_requests[0] == {'o': 0, **saved_claim}
        assert replay_acks[0]['replayed'] is True
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        assert menu['nv'] == completed
        assert page.evaluate('audit.db()') == completed
        assert completed['cotCo']['diem'] == 2
        assert not errors, errors
        print('PASS Chromium lost task reward ACK then reload preserves task completion and reward')

        before_refine = page.evaluate('audit.db()')
        fee = page.evaluate("""async()=>{
            const menu=await audit.Net.npcTayLuyen(0,{viec:'ds'});
            audit.refine={viec:'tay',u:2000000,khoa:[1],ht:10,cid:menu.npcOp.cid,npcToken:menu.npcOp.token};
            return menu.phi;
        }""")
        page.route('**/api/npc-tay-luyen', lost_response, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcTayLuyen(0,audit.refine);}catch(e){return e.net;}}") is True
        selected_refine = page.evaluate('audit.refine')
        refined = page.evaluate('audit.db()')
        assert refined['xu'] == before_refine['xu'] - fee
        assert next(item for item in refined['bag'] if item['u'] == 2000000)['d'][0] == ['lifemax_v', 7]
        assert next(item for item in refined['bag'] if item['k'] == 'ms:9119')['n'] == 3
        assert next(item for item in refined['bag'] if item['k'] == 'ms:9120')['n'] == 1
        assert refined['tayLuyen']['tong'] == 1
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        menu = page.evaluate("audit.Net.npcTayLuyen(0,{viec:'ds'})")
        assert replay_requests[0] == {'o': 0, **selected_refine}
        assert replay_acks[0]['replayed'] is True
        assert menu['nv'] == refined
        assert page.evaluate('audit.db()') == refined
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        assert not errors, errors
        print('PASS Chromium lost refinement ACK and reload preserve rolled attributes, coins and materials')

        before_gold = page.evaluate('audit.db()')
        price = page.evaluate("""async()=>{
            const menu=await audit.Net.npcVang(0,{npc:'tien-dong',viec:'ds'});
            const group=menu.bo[0];
            audit.gold={npc:'tien-dong',viec:'mua',bo:group.i,id:group.mon[0].id,cid:menu.npcOp.cid,npcToken:menu.npcOp.token};
            return group.gia;
        }""")
        page.route('**/api/npc-vang', lost_response, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcVang(0,audit.gold);}catch(e){return e.net;}}") is True
        selected_gold = page.evaluate('audit.gold')
        bought = page.evaluate('audit.db()')
        assert bought['xu'] == before_gold['xu'] - price
        key = 'hk:' + str(selected_gold['id'])
        assert sum(item['n'] for item in bought['bag'] if item['k'] == key) == 1
        assert next(item for item in bought['bag'] if item['k'] == key)['d']
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        menu = page.evaluate("audit.Net.npcVang(0,{npc:'tien-dong',viec:'ds'})")
        assert replay_requests[0] == {'o': 0, **selected_gold}
        assert replay_acks[0]['replayed'] is True
        assert menu['nv'] == bought
        assert page.evaluate('audit.db()') == bought
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        assert not errors, errors
        print('PASS Chromium lost gold purchase ACK and reload preserve exact rolled item and one coin debit')

        before_tk = page.evaluate('audit.tk()')
        tk_fee = page.evaluate("""async()=>{
            const menu=await audit.Net.npcHang(0,{npc:'duoc-su',viec:'ds'});
            audit.goods={npc:'duoc-su',viec:'doi',ra:'ms:9007',cid:menu.npcOp.cid,npcToken:menu.npcOp.token};
            return menu.doi.find(item=>item.ra==='ms:9007').diem;
        }""")
        page.route('**/api/npc-hang', lost_response, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcHang(0,audit.goods);}catch(e){return e.net;}}") is True
        selected_goods = page.evaluate('audit.goods')
        exchanged = page.evaluate('audit.db()')
        assert page.evaluate('audit.tk()') == before_tk - tk_fee
        assert sum(item['n'] for item in exchanged['bag'] if item['k'] == 'ms:9007') == 1
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        menu = page.evaluate("audit.Net.npcHang(0,{npc:'duoc-su',viec:'ds'})")
        assert replay_requests[0] == {'o': 0, **selected_goods}
        assert replay_acks[0]['replayed'] is True
        assert menu['nv'] == exchanged
        assert menu['diem'] == before_tk - tk_fee
        assert page.evaluate('audit.db()') == exchanged
        assert page.evaluate('audit.tk()') == before_tk - tk_fee
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        assert not errors, errors
        print('PASS Chromium lost goods ACK and reload preserve one item and one separate Tong Kim point debit')

        before_crystal = page.evaluate('audit.db()')
        page.evaluate("""async()=>{
            const menu=await audit.Net.npcHuyenTinh(0,{viec:'ds'});
            audit.crystal={viec:'cap10',n:3,cid:menu.npcOp.cid,npcToken:menu.npcOp.token};
        }""")
        crystal_commit = {}
        def lose_crystal_ack(route):
            response = route.fetch()
            assert response.status == 200, response.text()
            crystal_commit.update(response.json())
            assert crystal_commit['npcAck']['replayed'] is False
            route.abort('failed')
        page.route('**/api/npc-huyen-tinh', lose_crystal_ack, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcHuyenTinh(0,audit.crystal);}catch(e){return e.net;}}") is True
        selected_crystal = page.evaluate('audit.crystal')
        crafted = page.evaluate('audit.db()')
        result = crystal_commit['dong'][0]
        assert result['ok'] + result['xit'] == 3
        def count_crystal(hero, key):
            return sum(item['n'] for item in hero['bag'] if item['k'] == key)
        assert count_crystal(crafted, 'ms:9118') == count_crystal(before_crystal, 'ms:9118') - result['ok'] * 2 - result['xit']
        assert count_crystal(crafted, 'ms:9119') == count_crystal(before_crystal, 'ms:9119') + result['ok']
        assert crafted['gold'] == before_crystal['gold']
        assert crafted['xu'] == before_crystal['xu']
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        replay_outcomes.clear()
        menu = page.evaluate("audit.Net.npcHuyenTinh(0,{viec:'ds'})")
        assert replay_requests[0] == {'o': 0, **selected_crystal}
        assert replay_acks[0]['replayed'] is True
        assert replay_outcomes[0]['dong'] == crystal_commit['dong']
        assert menu['nv'] == crafted
        assert page.evaluate('audit.db()') == crafted
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        assert not errors, errors
        print('PASS Chromium lost crystal ACK and reload preserve exact success/failure result and one material debit')

        before_event = page.evaluate('audit.db()')
        event_price = page.evaluate("""async()=>{
            const menu=await audit.Net.npcSuKien(0,{npc:'thang11',viec:'ds'});
            audit.seasonal={npc:'thang11',viec:'mua',id:'hc',n:2,cid:menu.npcOp.cid,npcToken:menu.npcOp.token};
            return menu.mua.hc.gia;
        }""")
        page.route('**/api/npc-su-kien', lost_response, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcSuKien(0,audit.seasonal);}catch(e){return e.net;}}") is True
        selected_event = page.evaluate('audit.seasonal')
        seasonal = page.evaluate('audit.db()')
        assert seasonal['xu'] == before_event['xu'] - event_price * 2
        assert seasonal['gold'] == before_event['gold']
        assert sum(item['n'] for item in seasonal['bag'] if item['k'] == 'ms:9202') == 2
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        menu = page.evaluate("audit.Net.npcSuKien(0,{npc:'thang11',viec:'ds'})")
        assert replay_requests[0] == {'o': 0, **selected_event}
        assert replay_acks[0]['replayed'] is True
        assert menu['nv'] == seasonal
        assert page.evaluate('audit.db()') == seasonal
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        assert not errors, errors
        print('PASS Chromium lost seasonal purchase ACK and reload preserve one currency debit and exact inventory')
        before_tin = page.evaluate('audit.db()')
        tin_price = page.evaluate("""async()=>{
            const menu=await audit.Net.npcCongTrang(0,{npc:'tin-su',viec:'ds'});
            audit.tin={npc:'tin-su',viec:'mua',id:'nhatthach',n:1,cid:menu.npcOp.cid,npcToken:menu.npcOp.token};
            return menu.hang.find(item=>item.id==='nhatthach').gia;
        }""")
        page.route('**/api/npc-cong-trang', lost_response, times=1)
        assert page.evaluate("async()=>{try{await audit.Net.npcCongTrang(0,audit.tin);}catch(e){return e.net;}}") is True
        selected_tin = page.evaluate('audit.tin')
        purchased_tin = page.evaluate('audit.db()')
        assert purchased_tin['tinSu'] == before_tin['tinSu'] - tin_price
        assert sum(item['n'] for item in purchased_tin['bag'] if item['k'] == 'ms:9104') == sum(item['n'] for item in before_tin['bag'] if item['k'] == 'ms:9104') + 1
        assert purchased_tin['gold'] == before_tin['gold']
        assert purchased_tin['xu'] == before_tin['xu']
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
        page.reload(wait_until='networkidle')
        page.wait_for_function('() => window.ready')
        replay_requests.clear()
        replay_acks.clear()
        menu = page.evaluate("audit.Net.npcCongTrang(0,{npc:'tin-su',viec:'ds'})")
        assert replay_requests[0] == {'o': 0, **selected_tin}
        assert replay_acks[0]['replayed'] is True
        assert menu['nv'] == purchased_tin
        assert page.evaluate('audit.db()') == purchased_tin
        assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
        assert not errors, errors
        print('PASS Chromium lost Tin Su ACK and reload preserve one point debit and exact inventory')
        before_cot = page.evaluate('audit.db()')
        page.evaluate("""async()=>{
            const menu=await audit.Net.npcCongTrang(0,{npc:'cot-co',viec:'ds'});
            await audit.Net.npcCongTrang(0,{npc:'cot-co',viec:'bat-dau',loai:1,cid:menu.npcOp.cid,npcToken:menu.npcOp.token});
        }""")
        correct_answers = ['cứu quốc', 'mang', 'quân hành ca', 'nhân dân', 'vững bền']
        for question, answer in enumerate(correct_answers, 1):
            shown = page.evaluate("audit.Net.npcCongTrang(0,{npc:'cot-co',viec:'ds'})")
            assert shown['hoi']['n'] == question
            selected = {'npc': 'cot-co', 'viec': 'tra-loi', 'k': shown['hoi']['dsp'].index(answer), 'cid': shown['npcOp']['cid'], 'npcToken': shown['npcOp']['token']}
            if question in (1, 5):
                committed_answer = {}
                def lose_answer_ack(route):
                    response = route.fetch()
                    assert response.status == 200, response.text()
                    committed_answer.update(response.json())
                    assert committed_answer['npcAck']['replayed'] is False
                    route.abort('failed')
                page.route('**/api/npc-cong-trang', lose_answer_ack, times=1)
                assert page.evaluate("async body=>{try{await audit.Net.npcCongTrang(0,body);}catch(e){return e.net;}}", selected) is True
                after_answer = page.evaluate('audit.db()')
                assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 1
                page.reload(wait_until='networkidle')
                page.wait_for_function('() => window.ready')
                replay_requests.clear()
                replay_acks.clear()
                resumed = page.evaluate("audit.Net.npcCongTrang(0,{npc:'cot-co',viec:'ds'})")
                assert replay_requests[0] == {'o': 0, **selected}
                assert replay_acks[0]['replayed'] is True
                assert replay_acks[0]['id'] == committed_answer['npcAck']['id']
                assert resumed['nv'] == after_answer
                assert page.evaluate('audit.db()') == after_answer
                if question == 1:
                    assert resumed['hoi'] == committed_answer['hoi']
                    assert resumed['hoi']['n'] == 2
                else:
                    assert committed_answer['xong'] is True
                    assert resumed['dangHoi'] is False
                assert page.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('vltk:npc-operation:')).length") == 0
            else:
                page.evaluate('body=>audit.Net.npcCongTrang(0,body)', selected)
        finished_cot = page.evaluate('audit.db()')
        exp_table = json.loads((Path(__file__).resolve().parents[1] / 'src' / 'exp-table.json').read_text(encoding='utf-8'))
        def total_exp(hero):
            return sum(exp_table[:hero['lvl'] - 1]) + hero['exp']
        assert total_exp(finished_cot) == total_exp(before_cot) + 200000
        assert finished_cot['cotCo']['diem'] == before_cot.get('cotCo', {}).get('diem', 0) + 20
        assert finished_cot['cotCo']['chao'] == 1
        assert 'quiz' not in finished_cot['cotCo']
        for field in ('gold', 'xu', 'tinSu', 'bag'):
            assert finished_cot[field] == before_cot[field]
        assert not errors, errors
        print('PASS Chromium five-question ritual survives lost intermediate/final ACK and reload with one reward')
    finally:
        try:
            if browser is not None:
                browser.close()
        finally:
            with urlopen(f'http://127.0.0.1:{PORT}/src/npc-fixture-stop.js', timeout=10) as response:
                assert response.status == 200
            deadline = time.monotonic() + 10
            while True:
                if sys.platform == "win32":
                    # Windows can time out a closed localhost port. Query its
                    # listener table without starting a CIM/PowerShell service.
                    result = subprocess.run(
                        ["netstat", "-ano", "-p", "tcp"],
                        capture_output=True, timeout=5,
                        creationflags=subprocess.CREATE_NO_WINDOW,
                    )
                    rows = [line.split() for line in result.stdout.decode(errors="replace").splitlines()]
                    tcp = [row for row in rows if len(row) >= 5 and row[0].upper() == "TCP"]
                    if result.returncode != 0 or not tcp or not any(row[3] == "LISTENING" for row in tcp):
                        raise RuntimeError("Cannot verify NPC fixture listener shutdown")
                    if not any(row[1].rsplit(":", 1)[-1] == str(PORT) and row[3] == "LISTENING" for row in tcp):
                        break
                else:
                    try:
                        with socket.create_connection(("127.0.0.1", PORT), timeout=1):
                            pass
                    except ConnectionRefusedError:
                        break
                    except TimeoutError:
                        pass  # Indeterminate; retry until a definite result.
                if time.monotonic() >= deadline:
                    raise RuntimeError(f"NPC fixture still owns port{PORT} after shutdown")
                time.sleep(0.1)
