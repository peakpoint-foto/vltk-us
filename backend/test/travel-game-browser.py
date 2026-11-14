"""Inspect and exercise the real Main/World client against a loopback Worker."""
import argparse
import hashlib
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_saved_state import wait_saved_state

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--inspect", action="store_true")
parser.add_argument("--lost-response", action="store_true")
args = parser.parse_args()
errors = []


def assert_client_position(page, hero):
    actual = page.evaluate("() => ({z:VL.world.zone.id,x:VL.world.player.x,y:VL.world.player.y,c:!!VL.world.chung})")
    assert {key: actual[key] for key in ("z", "x", "y")} == {key: hero["viTri"][key] for key in ("z", "x", "y")}
    assert actual["c"] == (hero["viTri"].get("c", 0) == 1)
    assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
    return actual


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={"width": 1366, "height": 900})
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(args.url + "play/?test=1", wait_until="domcontentloaded")
        if args.inspect:
            page.wait_for_load_state("networkidle", timeout=30000)
            print(json.dumps({"stage": "boot", "state": page.evaluate("() => ({vl:!!window.VL, text:document.body.innerText.slice(-2500)})"), "errors": errors}, ensure_ascii=True), flush=True)
            page.screenshot(path=str(Path(__file__).resolve().parents[3] / ".audit-release/tmp/travel-browser-boot.png"))
            raise SystemExit(0)
        page.wait_for_function("() => window.VL && getComputedStyle(document.querySelector('#s-login')).display !== 'none'", timeout=120000)
        page.wait_for_load_state("networkidle", timeout=30000)
        page.locator("#lg-name").fill("travelbrowser")
        page.locator("#lg-pass").fill("local-travel-browser")
        page.locator("#lg-ok").click()
        page.locator("#s-select").wait_for(state="visible", timeout=30000)
        print(json.dumps({"stage": "character_select", "buttons": page.locator("#s-select button").all_text_contents(), "cards": page.locator("#cs-row").inner_text(), "errors": errors}, ensure_ascii=True), flush=True)
        page.screenshot(path=str(Path(__file__).resolve().parents[3] / ".audit-release/tmp/travel-browser-select.png"))
        page.get_by_role("button", name="Vào trò chơi", exact=True).click()
        page.wait_for_function("() => window.VL?.world && document.querySelector('#hud').classList.contains('on')", timeout=120000)
        page.wait_for_load_state("networkidle", timeout=30000)
        state = page.evaluate("() => {const w=VL.world; const n=w.npcs.find(n=>n.script?.includes('车夫')); w.onTalk(n); return {z:w.zone.id,x:w.player.x,y:w.player.y,npc:{x:n.x,y:n.y,name:n.name}};}")
        print(json.dumps({"stage": "carriage_menu", "state": state, "buttons": page.get_by_role("button").all_text_contents(), "errors": errors}, ensure_ascii=True), flush=True)
        page.screenshot(path=str(Path(__file__).resolve().parents[3] / ".audit-release/tmp/travel-browser-carriage.png"))
        initial = page.request.get(args.url + "src/audit-travel-state.js").json()
        page.get_by_text("Những nơi đã đi qua", exact=True).click()
        name = page.evaluate("() => VL.P.maps.zones.find(z=>z.id===319).n")
        print(json.dumps({"stage": "farm_choices", "target": name, "option_count": page.locator(".jw-opt").count()}, ensure_ascii=True), flush=True)
        page.locator(".jw-opt").filter(has_text=name).click()
        print(json.dumps({"stage": "farm_variant", "options": page.locator(".jw-opt").all_text_contents()}, ensure_ascii=True), flush=True)
        lost = []
        if args.lost_response:
            def lose_response(route):
                response = route.fetch()
                assert response.status == 200
                lost.append(response.json())
                route.abort("failed")
            page.route("**/api/travel", lose_response)
        page.locator(".jw-opt").filter(has_text="Quái chung").click()
        if args.lost_response:
            wait_saved_state(page, args.url, lambda saved:saved['hero']['viTri']['z'] == 319)
            for _ in range(3):
                page.wait_for_timeout(1000)
                saved = page.request.get(args.url + "src/audit-travel-state.js").json()
                assert saved["hero"]["viTri"] == lost[0]["nv"]["viTri"]
                assert saved["hero"]["srv"]["travelEpoch"] == lost[0]["nv"]["srv"]["travelEpoch"]
                assert page.evaluate("() => VL.world.zone.id") == 53
            assert len(lost) == 1
            print(json.dumps({"stage": "lost_response", "server_zone": 319, "client_zone": 53, "epoch": saved["hero"]["srv"]["travelEpoch"]}), flush=True)
            page.unroute("**/api/travel", lose_response)
            page.reload(wait_until="domcontentloaded")
            page.locator("#s-select").wait_for(state="visible", timeout=30000)
            page.get_by_role("button", name="Vào trò chơi", exact=True).click()
        page.wait_for_function("() => VL.world?.zone.id===319 && document.querySelector('#hud').classList.contains('on')", timeout=60000)
        saved = page.request.get(args.url + "src/audit-travel-state.js").json()
        actual = assert_client_position(page, saved["hero"])
        assert actual["z"] == 319
        assert saved["hero"]["srv"]["travelEpoch"] == initial["hero"]["srv"].get("travelEpoch", 0) + 1
        assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
        assert not errors, errors
        print(json.dumps({"stage": "PASS actual Main carriage transfer and recovery", "world": actual, "version": saved["ver"]}), flush=True)
        page.screenshot(path=str(Path(__file__).resolve().parents[3] / ".audit-release/tmp/travel-browser-farm.png"))
        before_phu = saved
        if args.lost_response:
            lost.clear()
            page.route("**/api/travel", lose_response)
        phu_result = page.evaluate("() => VL.gw.api.dungPhu(VL.hero.bag.find(item=>item.u===1))")
        if args.lost_response:
            assert phu_result is False
            assert len(lost) == 1
            for _ in range(3):
                page.wait_for_timeout(1000)
                saved = page.request.get(args.url + "src/audit-travel-state.js").json()
                assert saved["hero"]["viTri"] == lost[0]["nv"]["viTri"]
                assert saved["hero"]["srv"]["travelEpoch"] == lost[0]["nv"]["srv"]["travelEpoch"]
                assert page.evaluate("() => VL.world.zone.id") == 319
            page.unroute("**/api/travel", lose_response)
            page.reload(wait_until="domcontentloaded")
            page.locator("#s-select").wait_for(state="visible", timeout=30000)
            page.get_by_role("button", name="Vào trò chơi", exact=True).click()
        page.wait_for_function("() => VL.world?.zone.id!==319 && document.querySelector('#hud').classList.contains('on')", timeout=60000)
        saved = page.request.get(args.url + "src/audit-travel-state.js").json()
        assert_client_position(page, saved["hero"])
        assert saved["hero"]["bag"][0]["n"] == before_phu["hero"]["bag"][0]["n"] - 1
        assert saved["hero"]["srv"]["portal"]["z"] == 319
        assert saved["hero"]["srv"]["travelEpoch"] == initial["hero"]["srv"].get("travelEpoch", 0) + 2
        portal = saved["hero"]["srv"]["portal"]
        print(json.dumps({"stage": "PASS actual Main portal item and reload recovery", "town": saved["hero"]["viTri"]["z"], "quantity": saved["hero"]["bag"][0]["n"]}), flush=True)
        page.evaluate("() => {const w=VL.world,p=w.player; const nodes=w.npcs.filter(n=>Object.values(VL.P.npcDlg.scripts[n.script]?.nodes||{}).some(node=>node.opts?.some(opt=>opt[1]==='TownPortalFun'))); nodes.sort((a,b)=>Math.hypot(a.x-p.x,2*(a.y-p.y))-Math.hypot(b.x-p.x,2*(b.y-p.y))); window.__auditCarriage=nodes[0]; w.walkTo(nodes[0].x,nodes[0].y);}")
        page.wait_for_function("() => {const p=VL.world.player,n=window.__auditCarriage;return Math.hypot(p.x-n.x,2*(p.y-n.y))<=70;}", timeout=90000)
        page.evaluate("() => VL.world.onTalk(window.__auditCarriage)")
        page.get_by_text("Trở lại địa điểm cũ", exact=True).click()
        page.wait_for_function("() => VL.world?.zone.id===319 && document.querySelector('#hud').classList.contains('on')", timeout=60000)
        saved = page.request.get(args.url + "src/audit-travel-state.js").json()
        expected = {key: portal[key] for key in ("z", "x", "y", "c") if key in portal}
        assert saved["hero"]["viTri"] == expected
        actual = assert_client_position(page, saved["hero"])
        assert saved["hero"]["bag"][0]["n"] == before_phu["hero"]["bag"][0]["n"] - 1
        assert "portal" not in saved["hero"]["srv"]
        assert saved["hero"]["srv"]["travelEpoch"] == initial["hero"]["srv"].get("travelEpoch", 0) + 3
        assert not errors, errors
        print(json.dumps({"stage": "PASS actual walking and NPC portal return", "epoch": saved["hero"]["srv"]["travelEpoch"]}), flush=True)
        evidence = {"passed": True, "lost_response": args.lost_response, "initial_epoch": initial["hero"]["srv"].get("travelEpoch", 0), "final_epoch": saved["hero"]["srv"]["travelEpoch"], "return_point": expected, "world": actual, "quantity": saved["hero"]["bag"][0]["n"], "errors": errors}
        evidence["client_sha256"] = {path: hashlib.sha256(page.request.get(args.url + path).body()).hexdigest() for path in ("src/game/main.js", "src/game/net.js", "src/game/travel-client.js", "src/game/travel-queue.js", "src/game/character-view.js")}
        target = Path(__file__).resolve().parents[3] / ".audit-release/tmp"
        (target / "travel-browser-result.json").write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf8")
        page.screenshot(path=str(target / "travel-browser-return.png"))
    finally:
        browser.close()
