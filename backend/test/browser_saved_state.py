"""Poll fresh saved state; do not use async wait_for_function predicates.

This environment accepts an async predicate returning false immediately. The
actual state predicate is evaluated synchronously in Python on each HTTP read.
"""
import time


def wait_saved_state(page, url, predicate, timeout=30):
    deadline = time.monotonic() + timeout
    last = None
    while time.monotonic() < deadline:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        response = page.request.get(url + 'src/audit-travel-state.js', headers={'Cache-Control':'no-cache'}, timeout=max(1, int(remaining * 1000)))
        assert response.status == 200, (response.status, response.text())
        last = response.json()
        if time.monotonic() >= deadline:
            break
        if predicate(last):
            return last
        page.wait_for_timeout(min(100, max(0, (deadline - time.monotonic()) * 1000)))
    raise AssertionError(('saved-state deadline', last))
