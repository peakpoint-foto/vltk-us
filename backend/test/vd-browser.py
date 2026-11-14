"""Two browser sessions use production VD/Net with real local Worker/WS/DO."""
from playwright.sync_api import sync_playwright
from urllib.request import urlopen

URL = "http://127.0.0.1:8794/vd-protocol-fixture.html"

with sync_playwright() as playwright:
    browser = None
    try:
        browser = playwright.chromium.launch(headless=True)
        first = browser.new_context().new_page()
        second = browser.new_context().new_page()
        errors = []
        for page, name in ((first, "browserone"), (second, "browsertwo")):
            page.on("pageerror", lambda error: errors.append(str(error)))
            response = page.goto(URL, wait_until="networkidle")
            assert page.title() == "Local VD protocol fixture", (response.status, page.url, page.title(), page.locator("body").inner_text()[:200])
            page.wait_for_function("() => window.ready === true")
            page.evaluate("name => audit.login(name)", name)
            page.evaluate("() => audit.enter()")
            page.wait_for_function("() => audit.snapshot()?.stream && audit.snapshot()?.ws")
        first.wait_for_function(
            "() => Date.now() >= Math.max(audit.snapshot().bd, audit.snapshot().sinh)",
            timeout=20000,
        )
        initial = first.evaluate("() => audit.snapshot()")
        first.evaluate("() => audit.attack()")
        first.wait_for_function("() => audit.snapshot().ack === 1 && audit.snapshot().pending === 0")
        after_first = first.evaluate("() => audit.snapshot()")
        assert after_first["hp"][0][1] < initial["hp"][0][1]
        second.wait_for_function("() => audit.snapshot().hp[0][1] < " + str(initial["hp"][0][1]))
        assert second.evaluate("() => audit.snapshot().ack") == 0
        barrier = first.evaluate("() => audit.replay()")
        first.wait_for_function("seq => audit.snapshot().ack === seq", arg=barrier)
        assert first.evaluate("() => audit.snapshot().hp[0][1]") == after_first["hp"][0][1]
        second.evaluate("() => audit.attack()")
        second.wait_for_function("() => audit.snapshot().ack === 1 && audit.snapshot().pending === 0")
        second_hit = second.evaluate("() => audit.snapshot()")
        damage = initial["hp"][0][1] - after_first["hp"][0][1]
        assert second_hit["hp"][0][1] == after_first["hp"][0][1] - damage
        assert first.evaluate("() => audit.snapshot().ack") == barrier
        original_stream = second_hit["stream"]
        second.evaluate("() => {audit.disconnect(); return audit.connect();}")
        second.wait_for_function(
            "() => audit.snapshot()?.ws && audit.snapshot().stream === " + repr(original_stream)
        )
        second.evaluate("() => audit.attack()")
        second.wait_for_function("() => audit.snapshot().ack === 2 && audit.snapshot().pending === 0")
        reconnected = second.evaluate("() => audit.snapshot()")
        assert reconnected["hp"][0][1] == second_hit["hp"][0][1] - damage
        first.wait_for_function("hp => audit.snapshot().hp[0][1] === hp", arg=reconnected["hp"][0][1])
        second.reload(wait_until="networkidle")
        second.wait_for_function("() => window.ready === true")
        second.evaluate("() => audit.login('browsertwo')")
        second.evaluate("() => audit.connect()")
        second.wait_for_function("() => audit.snapshot()?.stream && audit.snapshot()?.ws")
        assert second.evaluate("() => audit.snapshot().stream") != original_stream
        reload_before = second.evaluate("() => audit.snapshot().hp[0][1]")
        second.evaluate("() => audit.attack()")
        second.wait_for_function("() => audit.snapshot().ack === 1 && audit.snapshot().pending === 0")
        reload_after = second.evaluate("() => audit.snapshot().hp[0][1]")
        assert reload_after == reload_before - damage
        first.wait_for_function("hp => audit.snapshot().hp[0][1] === hp", arg=reload_after)
        assert not errors, errors
        print("PASS two Chromium sessions: independent ACKs, replay rejection, reconnect and page reload")
        print("LIMIT simplified world and rendering; full game animation/combat is not covered")
    finally:
        try:
            if browser is not None:
                browser.close()
        finally:
            with urlopen("http://127.0.0.1:8794/src/vd-fixture-stop.js", timeout=5) as response:
                assert response.status == 200
