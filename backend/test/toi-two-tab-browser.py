"""Hai tab cho /api/toi + hồi sinh khi vào nhân vật (nhánh fix/toi-chi-doc-hoi-sinh-khi-vao).

Kịch bản (đều trên loopback fixture, không chạm staging/prod):
  A. đăng nhập ở tab A          -> KHÔNG hồi sinh ai (trước bản sửa: đăng nhập hồi sinh cả 3 ô)
  B. mở tab B, tải trang        -> KHÔNG hồi sinh ai, ver không đổi (trước bản sửa: /toi hồi sinh cả 3 ô)
  C. tab B vào ô 0              -> chỉ ô 0 hồi sinh tại Ba Lăng (z=53); ô 1 (Tống Kim) và ô 2 nguyên byte
  D. tab A tải lại trang        -> vẫn chỉ đọc
  E. tab A vào ô 2              -> chỉ ô 2 hồi sinh; ô 1 vẫn chết trong Tống Kim
"""
import argparse
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('--headful', action='store_true')
args = parser.parse_args()
base = args.url.rstrip('/')
out = Path(__file__).resolve().parents[2] / '.audit-release' / 'tmp'
out.mkdir(parents=True, exist_ok=True)
errors = []
console_errors = []
http_errors = []


def snap(ctx):
    """Đọc trạng thái 3 ô qua endpoint audit chỉ đọc."""
    rows = ctx.request.get(base + '/src/audit-toi-state.js').json()['rows']
    return {row['slot']: row for row in rows}


def stable(rows):
    return {slot: json.dumps(row, sort_keys=True) for slot, row in rows.items()}


def same(rows, before, slots, msg):
    for slot in slots:
        if stable(rows)[slot] == stable(before)[slot]:
            continue
        a, b = before[slot], rows[slot]
        raise AssertionError(
            f"{msg}: ô {slot} ver {a['ver']}->{b['ver']}, "
            f"chet {bool(a['hero'].get('srv', {}).get('chet'))}->{bool(b['hero'].get('srv', {}).get('chet'))}, "
            f"hp {a['hero']['srv']['mau']['hp']}->{b['hero']['srv']['mau']['hp']}")


def login(page):
    page.locator('#lg-name').fill('toibrowser')
    page.locator('#lg-pass').fill('local-toi-browser')
    page.locator('#lg-ok').click()
    page.locator('#s-select').wait_for(state='visible', timeout=60000)


def enter_slot(page, slot):
    page.locator(f'#cs-row .cs-slot[data-i="{slot}"]').click()
    page.get_by_role('button', name='Vào trò chơi', exact=True).click()
    page.wait_for_function(
        "() => VL.world && VL.world.player.hp > 0 && document.querySelector('#hud').classList.contains('on')",
        timeout=120000)


def watch(page):
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: console_errors.append(msg.text) if msg.type == 'error' else None)
    page.on('response', lambda res: http_errors.append({'status': res.status, 'url': res.url})
            if res.status >= 400 else None)


def expect_dead(rows, slot, label):
    hero = rows[slot]['hero']
    alive = sorted(s for s, row in rows.items() if not row['hero'].get('srv', {}).get('chet'))
    assert hero.get('srv', {}).get('chet'), (
        f"{label}: ô {slot} phải còn chết nhưng đã bị hồi sinh "
        f"(ver {rows[slot]['ver']}, hp {hero['srv']['mau']['hp']}, các ô đang sống {alive})")
    assert hero['srv']['mau']['hp'] == 0, f"{label}: ô {slot} máu phải 0"


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=not args.headful)
    try:
        ctx = browser.new_context(viewport={'width': 1366, 'height': 900})
        page_a = ctx.new_page()
        watch(page_a)
        page_a.goto(base + '/play/?test=1', wait_until='domcontentloaded')
        page_a.locator('#s-login').wait_for(state='visible', timeout=60000)
        page_a.wait_for_load_state('networkidle', timeout=60000)
        login(page_a)
        after_login = snap(ctx)
        assert stable(after_login) == stable(snap(ctx)), 'audit của chính nó cũng phải chỉ đọc'
        for slot in (0, 1, 2):
            expect_dead(after_login, slot, 'sau đăng nhập')
        base_state = stable(after_login)
        print(json.dumps({'stage': 'A PASS đăng nhập không hồi sinh', 'ver': {s: r['ver'] for s, r in after_login.items()}}), flush=True)

        page_b = ctx.new_page()
        watch(page_b)
        page_b.goto(base + '/play/?test=1', wait_until='domcontentloaded')
        page_b.locator('#s-select').wait_for(state='visible', timeout=60000)
        page_b.wait_for_load_state('networkidle', timeout=60000)
        after_tab_b = snap(ctx)
        same(after_tab_b, after_login, (0, 1, 2), 'tab B tải trang (GET /api/toi) không được ghi D1')
        print(json.dumps({'stage': 'B PASS tab B tải trang không hồi sinh', 'ver': {s: r['ver'] for s, r in after_tab_b.items()}}), flush=True)

        enter_slot(page_b, 0)
        world_b = page_b.evaluate('() => ({z:VL.world.zone.id,hp:VL.world.player.hp,chet:VL.hero.srv.chet})')
        assert world_b['z'] == 53, f"ô 0 phải hồi sinh ở Ba Lăng, nhận {world_b}"
        assert not world_b['chet'], f"ô 0 phải hết chết ở client, nhận {world_b}"
        after_b_enter = snap(ctx)
        h0 = after_b_enter[0]['hero']
        assert not h0.get('srv', {}).get('chet') and h0['srv']['mau']['hp'] > 0, 'D1 ô 0 phải hồi sinh'
        assert h0['viTri']['z'] == 53, f"D1 ô 0 phải ở z=53, nhận {h0['viTri']}"
        assert after_b_enter[0]['ver'] > after_tab_b[0]['ver'], 'vào ô 0 phải ghi D1 (ver tăng)'
        for slot in (1, 2):
            same(after_b_enter, after_tab_b, (slot,), f'vào ô 0 không được đụng ô {slot}')
        print(json.dumps({'stage': 'C PASS chỉ ô 0 hồi sinh', 'world': world_b, 'z0': h0['viTri']}), flush=True)

        page_a.reload(wait_until='domcontentloaded')
        page_a.locator('#s-select').wait_for(state='visible', timeout=60000)
        page_a.wait_for_load_state('networkidle', timeout=60000)
        after_reload = snap(ctx)
        same(after_reload, after_tab_b, (1, 2), 'tab A tải lại không được hồi sinh ô khác')
        print(json.dumps({'stage': 'D PASS tab A tải lại vẫn chỉ đọc'}), flush=True)

        enter_slot(page_a, 2)
        world_a = page_a.evaluate('() => ({z:VL.world.zone.id,hp:VL.world.player.hp,chet:VL.hero.srv.chet})')
        assert world_a['z'] == 53, f"ô 2 phải hồi sinh ở Ba Lăng, nhận {world_a}"
        final = snap(ctx)
        h2 = final[2]['hero']
        assert not h2.get('srv', {}).get('chet') and h2['viTri']['z'] == 53, f"ô 2 phải hồi sinh, nhận {h2}"
        same(final, after_tab_b, (1,), 'ô 1 (Tống Kim) phải nguyên vẹn sau khi tab A vào ô 2')
        expect_dead(final, 1, 'cuối kịch bản')
        print(json.dumps({'stage': 'E PASS chỉ ô 2 hồi sinh; ô 1 Tống Kim nguyên vẹn', 'world': world_a}), flush=True)

        assert not errors, errors
        assets = sum('/assets/' in item['url'] for item in http_errors)
        report = {'afterLogin': {s: r['ver'] for s, r in after_login.items()},
                  'afterTabB': {s: r['ver'] for s, r in after_tab_b.items()},
                  'afterEnter0': {s: r['ver'] for s, r in after_b_enter.items()},
                  'final': {s: r['ver'] for s, r in final.items()},
                  'worldB': world_b, 'worldA': world_a, 'pageErrors': errors,
                  'asset404': assets,
                  'httpErrors': [item for item in http_errors if '/assets/' not in item['url']],
                  'consoleErrors': [t for t in console_errors if '404' not in t]}
        (out / 'toi-two-tab.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        page_a.screenshot(path=str(out / 'toi-two-tab.png'))
        print(json.dumps({'stage': 'PASS toàn bộ hai tab /api/toi', 'report': str(out / 'toi-two-tab.json')}, ensure_ascii=True), flush=True)
    finally:
        browser.close()
