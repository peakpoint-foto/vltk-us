"""Real Chromium: response lost after Worker commit, reload, tabs and ACK failure."""
from urllib.request import urlopen
import socket
import time
import subprocess
import sys
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8796/drink-fixture.html"

def db_count(page):
    return page.evaluate("async () => (await audit.db()).bag.filter(b => b.k === 'potion:1').reduce((n,b) => n+b.n,0)")

def state(page):
    return page.evaluate("() => audit.snapshot()")

def lose_response(route):
    response = route.fetch()
    assert response.status == 200, response.text()
    route.abort("failed")

with sync_playwright() as playwright:
    browser = None
    try:
        browser = playwright.chromium.launch(headless=True)
        context = browser.new_context()
        first = context.new_page()
        errors = []
        first.on("pageerror", lambda error: errors.append(str(error)))
        first.goto(URL, wait_until="networkidle")
        first.wait_for_function("() => window.ready")
        assert first.title() == "Local drink replay fixture"
        first.click("#login")
        first.wait_for_function("() => audit.snapshot().stream")
        first.click("#drink")
        first.route("**/api/nhip", lose_response, times=1)
        first.click("#pulse")
        first.wait_for_function("() => audit.snapshot().lastError?.net")
        assert db_count(first) == 19
        assert state(first)["pending"] == 1
        first.click("#sort")
        first.wait_for_function("() => audit.snapshot().pending === 0")
        assert db_count(first) == state(first)["predicted"] == 19
        print("PASS browser lost successful pulse response then sort replays the same intent once")

        first.click("#drink")
        first.route("**/api/nhip", lose_response, times=1)
        first.click("#pulse")
        first.wait_for_function("() => audit.snapshot().lastError?.net")
        assert db_count(first) == 18
        old_stream = state(first)["stream"]
        first.reload(wait_until="networkidle")
        first.wait_for_function("() => window.ready && audit.snapshot().stream")
        assert state(first)["stream"] != old_stream
        assert state(first)["pending"] == 0
        assert state(first)["predicted"] == db_count(first) == 18
        print("PASS browser reload reconciles a persisted intent whose success response was lost")

        first.click("#drink")
        assert state(first)["pending"] == 1
        assert db_count(first) == 18
        first.reload(wait_until="networkidle")
        first.wait_for_function("() => window.ready && audit.snapshot().stream")
        assert state(first)["pending"] == 1
        assert state(first)["predicted"] == 17
        first.click("#pulse")
        first.wait_for_function("() => audit.snapshot().pending === 0")
        assert db_count(first) == 17
        print("PASS browser reload preserves an unsent old-stream intent and delivers it once")

        second = context.new_page()
        second.on("pageerror", lambda error: errors.append(str(error)))
        second.goto(URL, wait_until="networkidle")
        second.wait_for_function("() => window.ready && audit.snapshot().stream")
        first.evaluate("() => audit.enter()")
        assert state(first)["stream"] != state(second)["stream"]
        first.click("#drink")
        second.click("#drink")
        assert state(first)["rows"][0][3] == state(second)["rows"][0][3] == 1
        first.evaluate("() => { window.sent = audit.send('pulse'); }")
        second.evaluate("() => { window.sent = audit.send('pulse'); }")
        first.wait_for_function("() => audit.snapshot().pending === 0")
        second.wait_for_function("() => audit.snapshot().pending === 0")
        assert db_count(first) == 15
        print("PASS two real tabs use independent server streams with sequence1 and both drinks commit")

        first.evaluate("() => audit.enter()")
        first.click("#drink")
        first.evaluate("() => { Storage.prototype.setItem = () => { throw Error('fixture quota'); }; }")
        first.click("#pulse")
        first.wait_for_function("() => audit.snapshot().pending === 0")
        assert state(first)["ready"] is False
        assert state(first)["predicted"] == db_count(first) == 14
        first.reload(wait_until="networkidle")
        first.wait_for_function("() => window.ready && audit.snapshot().stream")
        assert state(first)["pending"] == 0
        assert state(first)["predicted"] == 14
        assert not errors, errors
        print("PASS browser ACK persistence failure never double-subtracts prediction and reload recovers")
    finally:
        try:
            if browser is not None:
                browser.close()
        finally:
            with urlopen("http://127.0.0.1:8796/src/drink-fixture-stop.js", timeout=10) as response:
                assert response.status == 200, response.status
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
                        raise RuntimeError("Cannot verify drink fixture listener shutdown")
                    if not any(row[1].rsplit(":", 1)[-1] == "8796" and row[3] == "LISTENING" for row in tcp):
                        break
                else:
                    try:
                        with socket.create_connection(("127.0.0.1", 8796), timeout=1):
                            pass
                    except ConnectionRefusedError:
                        break
                    except TimeoutError:
                        pass  # Indeterminate; retry until a definite result.
                if time.monotonic() >= deadline:
                    raise RuntimeError("Drink fixture still owns port8796 after shutdown")
                time.sleep(0.1)
