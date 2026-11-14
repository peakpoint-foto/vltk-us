"""Screenshot the measured local TK wire report; this is not a full game UI test."""
import argparse
import html
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('report', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
report = json.loads(args.report.read_text(encoding='utf-8'))
assert report['result'] == 'PASS'
assert len(report['rejectedBeforeBarrier']) == 2
assert len(report['victimHits']) == 1
assert report['victimHits'][0]['v'] == report['expectedDamage']
assert report['victimHits'][0]['st'] is None
body = html.escape(json.dumps(report, ensure_ascii=False, indent=2))
document = '''<!doctype html><meta charset="utf-8"><title>TK local wire evidence</title>
<style>body{margin:0;padding:40px;background:#101923;color:#eaf0f6;font:18px/1.5 Arial}
h1{font-size:30px;margin:0 0 10px}p{color:#b6c7d6}b{color:#8fdda8}
pre{padding:24px;background:#182635;border:1px solid #385166;border-radius:12px;
font:15px/1.6 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}</style>
<h1>Tống Kim · Kiểm tra đường truyền đòn đánh</h1>
<p>Ảnh báo cáo kiểm thử local workerd/D1 với hai kết nối đã đăng nhập.<br>
Đây là bằng chứng gói tin, chưa phải kiểm thử giao diện game hoặc staging.</p>
<b>2 gói bị từ chối · 1 đòn hợp lệ tới nạn nhân · sát thương do máy chủ tính</b>
<pre>''' + body + '</pre>'
args.output.parent.mkdir(parents=True, exist_ok=True)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={'width': 1200, 'height': 1000}, device_scale_factor=1)
        page.set_content(document, wait_until='load')
        page.screenshot(path=str(args.output), full_page=True)
    finally:
        browser.close()
print(args.output)
