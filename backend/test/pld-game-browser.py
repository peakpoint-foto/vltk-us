"""Actual Main ferry boarding/arrival/return with committed response loss."""
import argparse
import hashlib
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
args = parser.parse_args()
errors, lost = [], []


def state(page):
    return page.request.get(args.url + "src/audit-travel-state.js").json()


def aligned(page, saved):
    actual = page.evaluate("() => ({z:VL.world.zone.id,x:VL.world.player.x,y:VL.world.player.y})")
    assert actual == {key: saved["hero"]["viTri"][key] for key in ("z", "x", "y")}
    assert page.evaluate("() => Object.keys(sessionStorage).filter(k=>k.startsWith('jx-travel-v1:')).every(k=>JSON.parse(sessionStorage.getItem(k)).pending===null)")
    return actual


def enter(page, login=False):
    if login:
        page.locator("#lg-name").fill("travelbrowser")
        page.locator("#lg-pass").fill("local-travel-browser")
        page.locator("#lg-ok").click()
    page.locator("#s-select").wait_for(state="visible", timeout=30000)
    page.get_by_role("button", name="Vào trò chơi", exact=True).click()
    page.wait_for_function("() => VL.world && document.querySelector('#hud').classList.contains('on')", timeout=60000)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={"width": 1366, "height": 900})
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(args.url + "play/?test=1", wait_until="domcontentloaded")
        page.locator("#s-login").wait_for(state="visible", timeout=60000)
        page.wait_for_load_state("networkidle", timeout=30000)
        enter(page, login=True)
        initial = state(page)
        assert initial["hero"]["viTri"]["z"] == 336

        def lose_response(route):
            response = route.fetch()
            assert response.status == 200
            lost.append(response.json())
            route.abort("failed")

        page.evaluate("() => VL.world.onTalk(VL.world.npcs.find(n=>n.pld?.bo==='nam' && n.pld.ben===1))")
        page.get_by_text("Lên thuyền bến 1", exact=True).wait_for(timeout=10000)
        page.route("**/api/travel", lose_response)
        page.get_by_text("Lên thuyền bến 1", exact=True).click()
        page.wait_for_function("async () => (await (await fetch('/src/audit-travel-state.js')).json()).hero.viTri.z===337", timeout=30000)
        for _ in range(3):
            page.wait_for_timeout(1000)
            saved = state(page)
            assert saved["hero"]["viTri"] == lost[0]["nv"]["viTri"]
            assert saved["hero"]["srv"]["travelEpoch"] == lost[0]["nv"]["srv"]["travelEpoch"]
            assert page.evaluate("() => VL.world.zone.id") == 336
        trip_a = saved["hero"]["pld"]["id"]
        page.unroute("**/api/travel", lose_response)
        page.reload(wait_until="domcontentloaded")
        enter(page)
        page.wait_for_function("() => VL.world.zone.id===337 && VL.P.hud.thuyenOn", timeout=30000)
        saved = state(page)
        aligned(page, saved)
        assert saved["hero"]["gold"] == initial["hero"]["gold"] - 2000
        assert saved["hero"]["pld"]["id"] == trip_a
        print(json.dumps({"stage": "PASS Main boarding loss/reload and schedule", "trip": trip_a, "gold": saved["hero"]["gold"]}), flush=True)
        assert page.request.post(args.url + "src/audit-ferry-mature.js").status == 200
        page.wait_for_function("() => VL.world.zone.id===3360 && document.querySelector('#hud').classList.contains('on')", timeout=90000)
        saved = state(page)
        aligned(page, saved)
        assert "pld" not in saved["hero"]
        page.reload(wait_until="domcontentloaded")
        enter(page)
        assert page.evaluate("() => VL.world.zone.id") == 3360
        aligned(page, state(page))
        print(json.dumps({"stage": "PASS Main timed arrival and north-bank reload"}), flush=True)
        page.evaluate("() => {const w=VL.world;window.__auditBoatman=w.npcs.find(n=>n.pld?.bo==='bac' && n.pld.ben===1);w.walkTo(__auditBoatman.x,__auditBoatman.y);}")
        page.wait_for_function("() => {const p=VL.world.player,n=window.__auditBoatman;return Math.hypot(p.x-n.x,2*(p.y-n.y))<=70;}", timeout=60000)
        page.evaluate("() => VL.world.onTalk(window.__auditBoatman)")
        page.get_by_text("Về bến 1", exact=True).wait_for(timeout=10000)
        lost.clear()
        page.route("**/api/travel", lose_response)
        page.get_by_text("Về bến 1", exact=True).click()
        page.wait_for_function("async () => (await (await fetch('/src/audit-travel-state.js')).json()).hero.viTri.z===336", timeout=30000)
        for _ in range(3):
            page.wait_for_timeout(1000)
            saved = state(page)
            assert saved["hero"]["viTri"] == lost[0]["nv"]["viTri"]
            assert saved["hero"]["srv"]["travelEpoch"] == lost[0]["nv"]["srv"]["travelEpoch"]
            assert page.evaluate("() => VL.world.zone.id") == 3360
        page.unroute("**/api/travel", lose_response)
        page.reload(wait_until="domcontentloaded")
        enter(page)
        saved = state(page)
        actual = aligned(page, saved)
        assert actual["z"] == 336
        assert saved["hero"]["gold"] == initial["hero"]["gold"] - 4000
        assert saved["hero"]["srv"]["travelEpoch"] == initial["hero"]["srv"]["travelEpoch"] + 3
        assert not errors, errors
        result = {"passed": True, "initial_epoch": initial["hero"]["srv"]["travelEpoch"], "final_epoch": saved["hero"]["srv"]["travelEpoch"], "world": actual, "gold": saved["hero"]["gold"], "errors": errors}
        result["client_sha256"] = {path: hashlib.sha256(page.request.get(args.url + path).body()).hexdigest() for path in ("src/game/main.js", "src/game/net.js", "src/game/travel-queue.js")}
        target = Path(__file__).resolve().parents[3] / ".audit-release/tmp"
        (target / "ferry-browser-result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf8")
        page.screenshot(path=str(target / "ferry-browser-return.png"))
        print(json.dumps({"stage": "PASS Main north return loss/reload", "gold": saved["hero"]["gold"]}), flush=True)
    finally:
        browser.close()
