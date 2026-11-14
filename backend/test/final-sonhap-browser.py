"""Actual candidate Main/World/HUD against isolated local Worker+D1 fixture."""
import hashlib
import os
from urllib.parse import urlparse
import json
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get('FINAL_GAME_URL','http://127.0.0.1:59937/')
assert urlparse(BASE).scheme=='http' and urlparse(BASE).hostname=='127.0.0.1', 'local fixture only'
OUT = Path('C:/Users/Admin/.codex/visualizations/2026/11/14/01a1da56-27f9-7333-877f-d9dd7fc4dbe3')
ROOT = Path('C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION')
errors = []
results = []
loaded = {}
SOURCE_FILES = ['src/game/main.js','src/game/sonhap-hud.js','src/game/world.js']

def capture(response):
    for name in SOURCE_FILES:
        if response.url == BASE + name:
            loaded[name] = hashlib.sha256(response.body()).hexdigest()

def enter(page, login=False):
    if login:
        page.wait_for_function("() => window.VL && getComputedStyle(document.querySelector('#s-login')).display !== 'none'", timeout=120000)
        page.locator('#lg-name').fill('travelbrowser')
        page.locator('#lg-pass').fill('local-travel-browser')
        page.locator('#lg-ok').click()
    page.locator('#s-select').wait_for(state='visible', timeout=30000)
    page.get_by_role('button', name='Vào trò chơi', exact=True).click()
    page.wait_for_function("() => window.VL?.world && document.querySelector('#hud').classList.contains('on')", timeout=90000)
    page.locator('.zl.on').wait_for(state='hidden', timeout=90000)

def saved(page):
    return page.request.get(BASE + 'src/audit-travel-state.js').json()['hero']

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={'width':1366,'height':900})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', capture)
        page.request.post(BASE+'src/audit-sonhap-state.js',data={'stage':0,'meat':0})
        page.goto(BASE+'play/?test=1',wait_until='domcontentloaded')
        enter(page, True)
        page.locator('[data-k="sonhap:di"]').first.wait_for(state='visible',timeout=30000)
        before = saved(page)
        live_before=page.evaluate('() => ({task:VL.hero.taskPc,gold:VL.hero.gold,exp:VL.hero.exp,bag:VL.hero.bag||[]})')
        page.evaluate('() => {const w=VL.world, original=w.clickNpc.bind(w);w.clickNpc=n=>{original(n);window.__guideClick={name:n.name,goal:w.player.goal,path:w.player.path};};}')
        page.screenshot(path=str(OUT/'phase-1-base-444bf10-sonhap-before.png'))
        assert before['lvl'] == 1 and before['taskPc']['1000'] == 0
        page.locator('[data-k="sonhap:di"]').first.click()
        page.wait_for_function("() => document.body.innerText.includes('Tìm đường tới Long Ngũ')",timeout=10000)
        navigation=page.evaluate('() => window.__guideClick')
        assert navigation['name']=='Long Ngũ' and len(navigation['goal'])==2
        assert page.evaluate('() => ({task:VL.hero.taskPc,gold:VL.hero.gold,exp:VL.hero.exp,bag:VL.hero.bag||[]})') == live_before
        with page.expect_response(lambda response: response.url==BASE+'api/nv/0' and response.request.method=='PUT',timeout=15000) as ack:
            page.evaluate('async () => {VL.gw.api.save();await VL.net.flush();}')
        assert ack.value.ok
        after = saved(page)
        assert after['taskPc'] == before['taskPc']
        assert (after.get('gold'),after.get('exp'),after.get('bag')) == (before.get('gold'),before.get('exp'),before.get('bag'))
        page.screenshot(path=str(OUT/'phase-1-base-444bf10-sonhap-desktop.png'))
        results.append({'case':'new character desktop / guidance no reward','passed':True})
        response=page.request.post(BASE+'src/audit-sonhap-state.js',data={'stage':10,'meat':2})
        assert response.ok
        page.reload(wait_until='domcontentloaded')
        enter(page)
        page.wait_for_function("() => document.body.innerText.includes('Thịt tươi: 2/3') && !document.querySelector('.zl.on')",timeout=30000)
        page.screenshot(path=str(OUT/'phase-1-base-444bf10-sonhap-progress-desktop.png'))
        results.append({'case':'server progress survives reload','passed':True})
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_function("() => innerWidth===390")
        page.locator('[data-a="t0"]').click()
        page.get_by_text('Nhiệm vụ',exact=True).filter(visible=True).first.click()
        page.locator('.nvx-ct').wait_for(state='visible',timeout=10000)
        assert 'Thịt tươi: 2/3' in page.locator('.nvx-ct').inner_text()
        page.screenshot(path=str(OUT/'phase-1-base-444bf10-sonhap-mobile.png'))
        results.append({'case':'mobile actual game rendered / screenshot','passed':True})
        for file in SOURCE_FILES:
            received=page.request.get(BASE+file).body()
            assert received == (ROOT/file).read_bytes(), file
            assert loaded[file] == hashlib.sha256(received).hexdigest(), file
        assert not errors, errors
        commit=subprocess.run(['git','-c','safe.directory='+str(ROOT).replace('\\','/'),'rev-parse','HEAD'],cwd=ROOT,text=True,capture_output=True,check=True).stdout.strip()
        report={'candidateHead':commit,'browserLoadedHashes':loaded,'environment':'isolated local Miniflare Worker+D1, actual Main/World, fresh lvl1 fixture; static missing media from existing asset directory','base':'444bf10','results':results,'sourceHashes':{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in SOURCE_FILES},'pageErrors':errors,'notTested':['full quest rewards/join','desktop/mobile all stages','two realms','network loss/restart','load']}
        (OUT/'phase-1-base-444bf10-sonhap-browser.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        print(json.dumps(report,ensure_ascii=True),flush=True)
    finally:
        browser.close()
