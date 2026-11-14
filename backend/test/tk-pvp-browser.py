"""Actual Main victim of real authenticated PvP WS; loopback fixture only."""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser_saved_state import wait_saved_state

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('--mobile', action='store_true', help='Chromium touch/mobile emulation at 390x844; not a physical phone')
parser.add_argument('--output', type=Path)
parser.add_argument('--expected-sources', type=Path, help='Assert exact served game source hashes from a pinned tree')
args = parser.parse_args()
output = args.output.resolve() if args.output else Path(__file__).resolve().parents[3] / '.audit-release/tmp'
output.mkdir(parents=True, exist_ok=True)
errors, lost = [], []
viewport = {'width':390, 'height':844} if args.mobile else {'width':1366, 'height':900}


def saved(page):
    return page.request.get(args.url + 'src/audit-travel-state.js').json()


def replay(page):
    response = page.request.post(args.url+'src/audit-pvp-replay.js')
    assert response.status == 200, response.text()
    acknowledgement = response.json()
    attack = acknowledgement['sent']['attack']
    assert acknowledgement['cursor']['streams'][attack['stream']]['seq'] == attack['seq']
    return acknowledgement


def enter(page, login=False):
    if login:
        page.locator('#lg-name').fill('travelbrowser')
        page.locator('#lg-pass').fill('local-travel-browser')
        page.locator('#lg-ok').click()
    page.locator('#s-select').wait_for(state='visible', timeout=30000)
    page.get_by_role('button', name='Vào trò chơi', exact=True).click()
    page.wait_for_function('() => VL.world && VL.tk.laTo() && VL.tk.p', timeout=90000)
    page.wait_for_function('() => VL.tk.frames?.has("TravelBrowser") && VL.tk.frames?.has("PvPAttacker")', timeout=30000)
    page.locator('.zl.on').wait_for(state='hidden', timeout=30000)
    page.wait_for_function('() => VL.net.wsOk && VL.net.ws?.readyState===1', timeout=30000)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport=viewport,is_mobile=args.mobile,has_touch=args.mobile)
        page.add_init_script("""(()=>{window.__auditWS=[];const Native=window.WebSocket;window.WebSocket=class extends Native{constructor(...args){super(...args);this.addEventListener('open',()=>window.__auditWS.push({type:'open',url:this.url}));this.addEventListener('close',event=>window.__auditWS.push({type:'close',code:event.code,reason:event.reason}));}};})()""")
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(args.url + 'play/?test=1', wait_until='domcontentloaded')
        page.locator('#s-login').wait_for(state='visible', timeout=60000)
        before = saved(page)
        assert before['hero']['srv']['mau']['hp'] > 0
        assert before['hero']['npcStates']['441']
        enter(page, login=True)
        assert page.evaluate('() => VL.tk.p.serverBots===1 && VL.tk.st.serverBots && !VL.tk.st.chu')
        health_before = page.evaluate('() => VL.world.player.hp')
        normal_sent = page.request.post(args.url+'src/audit-pvp-hit.js', data='normal').json()
        assert normal_sent.get('cursor',{}).get('streams',{}).get(normal_sent['sent']['attack']['stream'],{}).get('seq') == normal_sent['sent']['attack']['seq'], normal_sent
        normal = wait_saved_state(page, args.url, lambda row: bool(row['hero']['srv'].get('tkHealth')))
        hp = normal['hero']['srv']['mau']['hp']
        assert 0 < hp < health_before
        assert health_before-hp > normal_sent['sent']['v']
        page.wait_for_function('(hp) => VL.world.player.hp===hp', arg=hp)
        assert page.evaluate('() => VL.world.tkHealthStamp') == normal['hero']['srv']['tkHealth']['stamp']
        page.screenshot(path=str(output/'tk-pvp-hit.png'))
        stale = page.evaluate("""async () => {
          const w=VL.world,p=w.player,r=await fetch('/api/nhip',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({o:0,s:{z:380,x:p.x,y:p.y,hp:100,mp:100},frame:w.travelFrame})});
          return {status:r.status,body:await r.json()};
        }""")
        assert stale['status'] == 200
        assert saved(page)['hero']['srv']['mau']['hp'] == hp

        def lose(route):
            body = route.request.post_data_json
            if body.get('kind') != 'revive':
                route.continue_()
                return
            response = route.fetch()
            assert response.status == 200, response.text()
            lost.append({'request':body, 'reply':response.json()})
            route.abort('failed')

        page.route('**/api/travel', lose)
        lethal_sent = page.request.post(args.url+'src/audit-pvp-hit.js', data='lethal').json()
        assert lethal_sent.get('cursor',{}).get('streams',{}).get(lethal_sent['sent']['attack']['stream'],{}).get('seq') == lethal_sent['sent']['attack']['seq'], lethal_sent
        dead = wait_saved_state(page, args.url, lambda row: bool(row['hero']['srv'].get('chet')))
        page.wait_for_function('() => VL.world.player.hp===0 && VL.world.player.act==="die"')
        assert dead['hero']['srv']['mau']['hp'] == 0
        assert dead['hero']['npcStates']['441']
        assert dead['hero']['gold'] == before['hero']['gold']
        assert dead['hero']['exp'] == before['hero']['exp']
        assert sum(row['ha'] for row in dead['tk']['ranks']) == 1
        assert sum(row['chet'] for row in dead['tk']['ranks']) == 1
        page.screenshot(path=str(output/'tk-pvp-death.png'))
        replay_dead_ack = replay(page)
        replay_dead = saved(page)
        assert replay_dead['hero']['srv']['chet'] == dead['hero']['srv']['chet']
        assert replay_dead['tk']['ranks'] == dead['tk']['ranks']
        committed = wait_saved_state(page, args.url, lambda row: bool(row['hero']['srv'].get('tkRevive')))
        assert len(lost) == 1
        assert committed['hero']['srv']['travelEpoch'] == dead['hero']['srv'].get('travelEpoch',0)+1
        assert not committed['hero']['srv'].get('chet')
        assert not committed['hero'].get('npcStates',{}).get('441')
        assert page.evaluate('() => VL.world.player.hp') == 0
        page.screenshot(path=str(output/'tk-pvp-unknown.png'))
        first_sockets = page.evaluate('() => window.__auditWS')
        page.unroute('**/api/travel', lose)
        page.reload(wait_until='domcontentloaded')
        enter(page)
        page.wait_for_function('() => VL.world.player.hp>0')
        final = saved(page)
        actual = page.evaluate('() => ({hp:VL.world.player.hp,mp:VL.world.player.mp,frame:VL.world.travelFrame,z:VL.world.zone.id,x:VL.world.player.x,y:VL.world.player.y})')
        assert final['hero']['srv']['travelEpoch'] == committed['hero']['srv']['travelEpoch']
        assert final['hero']['viTri'] == before['tk']['reviveAt']
        assert actual['hp'] == lost[0]['reply']['health']['hpMax']
        assert actual['mp'] == lost[0]['reply']['health']['mpMax']
        assert {key:actual[key] for key in ('z','x','y')} == final['hero']['viTri']
        assert actual['hp'] == final['hero']['srv']['mau']['hp'] > 0
        assert actual['mp'] == final['hero']['srv']['mau']['mp']
        assert not final['hero']['srv'].get('chet')
        assert actual['frame'] == {'cid':final['id'], 'epoch':final['hero']['srv']['travelEpoch']}
        assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
        replay_alive_ack = replay(page)
        replay_alive = saved(page)
        assert replay_alive['hero']['srv']['travelEpoch'] == final['hero']['srv']['travelEpoch']
        assert replay_alive['hero']['srv']['tkRevive'] == final['hero']['srv']['tkRevive']
        assert not replay_alive['hero']['srv'].get('chet')
        assert replay_alive['hero']['srv']['mau']['hp'] == actual['hp']
        assert replay_alive['hero']['viTri'] == final['hero']['viTri']
        assert replay_alive['tk']['ranks'] == dead['tk']['ranks']
        assert page.evaluate('() => VL.world.player.hp') == actual['hp']
        assert not errors, errors
        sockets = first_sockets + page.evaluate('() => window.__auditWS')
        assert not any(event.get('code') in (1008,1011) for event in sockets), sockets
        sources = {name:hashlib.sha256(page.request.get(args.url+'src/game/'+name).body()).hexdigest() for name in ('main.js','tongkim.js','tkbot.js','tk-attack.js','canonical-health.js')}
        if args.expected_sources:
            expected_sources = json.loads(args.expected_sources.read_text(encoding='utf-8-sig'))
            assert sources == expected_sources, (sources,expected_sources)
        layout = page.evaluate('() => {const r=document.querySelector("#cv").getBoundingClientRect();return {innerWidth,innerHeight,touch:navigator.maxTouchPoints,canvas:{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom},scrollWidth:document.documentElement.scrollWidth};}')
        assert layout['innerWidth'] == viewport['width']
        assert layout['canvas']['width'] > 0 and layout['canvas']['height'] > 0
        assert layout['canvas']['x'] >= -1 and layout['canvas']['y'] >= -1
        assert layout['canvas']['right'] <= viewport['width']+1 and layout['canvas']['bottom'] <= viewport['height']+1
        report = {'phase':'TK durable PvP base-hit / real Main victim', 'browserMode':'Chromium mobile emulation' if args.mobile else 'Chromium desktop', 'viewport':viewport, 'layout':layout, 'before':before, 'normal':normal, 'normal_sent':normal_sent, 'stale':stale, 'lethal_sent':lethal_sent, 'dead':dead, 'replay_dead':replay_dead, 'replay_dead_ack':replay_dead_ack, 'lost':lost, 'committed':committed, 'final':final, 'replay_alive':replay_alive, 'replay_alive_ack':replay_alive_ack, 'actual':actual, 'sources':sources, 'sockets':sockets, 'errors':errors}
        (output/'tk-pvp-browser.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        page.screenshot(path=str(output/'tk-pvp-revived.png'))
        print(json.dumps({'result':'PASS actual Main PvP hit, death, readonly replay, signed revive lost ACK/reload', 'browserMode':report['browserMode'], 'viewport':viewport, 'sources':sources}),flush=True)
    finally:
        browser.close()
