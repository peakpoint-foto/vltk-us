"""Render a measured integration verification table, not a gameplay screenshot."""
import html
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path('E:/ALL JX/NEWEST/.audit-release/tk-integration-audit-620eb97')
integration = json.loads((root/'integration.json').read_text(encoding='utf-8-sig'))
native = json.loads((root/'native-results.json').read_text(encoding='utf-8-sig'))
qa = json.loads((root/'qa-result.json').read_text(encoding='utf-8-sig'))
focused_results = json.loads((root/'focused-results.json').read_text(encoding='utf-8-sig'))
assert len(focused_results)==15 and all(row['exitCode']==0 and Path(row['log']).is_file() for row in focused_results)
valid_native = [row for row in native if 'exitCode' in row] + [qa]
assert {row['test'] for row in valid_native} == {'activity-travel-runtime','tongkim-runtime','revive-runtime','staging-access-runtime'} and len(valid_native)==4
assert len(integration['steps']) == 9 and all(row['status']==0 for row in integration['steps'])
assert integration['activeIndexUnchanged']
assert all(row['exitCode']==0 for row in valid_native)
hashes = {match for row in valid_native for match in re.findall(r'^BUNDLE ([0-9a-f]{64})$',Path(row['log']).read_text(encoding='utf-8-sig'),re.MULTILINE)}
assert len(hashes)==1, hashes
summary = {'base':integration['base'], 'mergedTree':integration['mergedTree'], 'workerSha256':hashes.pop(), 'focused':focused_results, 'native':valid_native, 'notRun':{'activity-orphan-runtime':'No file by this name; orphan restart is covered in activity-travel-runtime, see its PASS lines'}, 'productionChanged':False, 'activeIndexUnchanged':True, 'remoteDeploy':False, 'browserOnMergedTree':False}
(root/'verification.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')
rows = ''.join('<tr><td>'+html.escape(row['test'])+'</td><td>PASS · exit 0</td><td>'+f"{row['elapsedMs']/1000:.2f} s"+'</td></tr>' for row in valid_native)
patches = ' → '.join(row['sha'][:7] for row in integration['steps'])
markup = '''<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#eef1f5;color:#14283e;font:18px Arial,sans-serif}.sheet{padding:44px 50px;max-width:1320px;margin:auto}small{color:#54708b;letter-spacing:2px;font-weight:bold}h1{font-size:36px;margin:13px 0}p{line-height:1.5;color:#506479}.cards{display:flex;gap:16px;margin:28px 0}.card{background:white;border-radius:12px;padding:20px;flex:1;border:1px solid #d7e0e8}.card b{display:block;font-size:36px;color:#087c65;margin-bottom:8px}.card span{font-size:16px}.panel{background:white;border:1px solid #d7e0e8;border-radius:12px;padding:24px;margin-top:20px}h2{font-size:22px;margin:0 0 16px}code{font:15px Consolas,monospace;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%}td{padding:13px 6px;border-top:1px solid #e4eaf0}td:nth-child(2){color:#087c65;font-weight:bold}td:last-child{text-align:right}.note{background:#fff3cf;border:1px solid #ead28d;border-radius:10px;padding:18px 22px;margin-top:23px;color:#704c14;font-size:17px;line-height:1.5}.foot{font-size:14px;color:#64788a;margin-top:18px}</style><div class="sheet"><small>JX1 · BẰNG CHỨNG KIỂM GHÉP LOCAL</small><h1>Chuỗi TK ghép được trên bản final đã ghim</h1><p>Bản sao riêng của commit 620eb97. Không sửa thư mục final đang tích hợp.<br>Đây là bảng kết quả từ log kiểm thử, không phải ảnh game hoặc staging.</p><div class="cards"><div class="card"><b>9 / 9</b><span>patch áp sạch</span></div><div class="card"><b>15 / 15</b><span>bộ focused đạt</span></div><div class="card"><b>4 / 4</b><span>bộ native / QA đạt</span></div><div class="card"><b>0</b><span>lần deploy remote</span></div></div><div class="panel"><h2>Kiểm chứng runtime trên mã ghép</h2><table>'''+rows+'''</table></div><div class="panel"><h2>Đúng bản mã đã kiểm</h2><p>Base: <code>'''+html.escape(integration['base'])+'''</code><br>Tree ghép: <code>'''+html.escape(integration['mergedTree'])+'''</code><br>Worker SHA-256: <code>'''+summary['workerSha256']+'''</code></p><code>'''+html.escape(patches)+'''</code></div><div class="note">Chưa xác minh giao diện trên tree ghép, edge hoặc tải 100 người. Chưa phải toàn quyền combat hay đủ điều kiện phát hành. Bằng chứng ảnh game của checkpoint nguồn được lưu riêng.</div><div class="foot">Nguồn: integration.json · native-results.json · qa-result.json · 15 log focused. Thiếu tên activity-orphan-runtime được ghi rõ; ca orphan/restart nằm trong activity-travel-runtime. Index làm việc hiện hữu không đổi.</div></div>'''
(root/'integration-proof.html').write_text(markup,encoding='utf-8')
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(headless=True)
    try:
        page=browser.new_page(viewport={'width':1320,'height':1100},device_scale_factor=1)
        page.set_content(markup,wait_until='load')
        page.screenshot(path=str(root/'integration-620eb97-aef54413.png'),full_page=True)
    finally:
        browser.close()
print('Rendered measured local integration table; four native suites and fifteen focused suites')
