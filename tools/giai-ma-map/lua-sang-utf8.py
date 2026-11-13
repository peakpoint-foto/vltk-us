import sys, os, json, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SRV = r"E:\ALL JX\NEWEST\server clone\server1"
OUT = r"E:\ALL JX\NEWEST\WEB VERSION\_giai-ma-map\lua-utf8"

can = json.load(open(r"E:\ALL JX\NEWEST\WEB VERSION\_giai-ma-map\npc-lua.json", encoding="utf-8"))
maps = {78, 1, 11, 53, 37}
ds = sorted({r["script"] for r in can if r["map"] in maps})
os.makedirs(OUT, exist_ok=True)
n = 0
for sc in ds:
    p = os.path.join(SRV, sc.lstrip("\\").replace("\\", os.sep))
    if not os.path.exists(p):
        # đường dẫn trong autoexec.lua là GBK đọc nhầm thành latin-1 -> chuyển lại
        try:
            sc2 = sc.encode("latin-1").decode("gbk")
            p = os.path.join(SRV, sc2.lstrip("\\").replace("\\", os.sep))
            if not os.path.exists(p):
                print("THIẾU:", sc, "|", sc2)
                continue
            sc = sc2
        except Exception:
            print("THIẾU:", sc)
            continue
    raw = open(p, "rb").read()
    for enc in ("gbk", "gb18030"):
        try:
            t = raw.decode(enc)
            break
        except Exception:
            t = None
    if t is None:
        t = raw.decode("gbk", "replace")
    ten = sc.strip("\\").replace("\\", "__")
    open(os.path.join(OUT, ten), "w", encoding="utf-8").write(t)
    n += 1
print(n, "tệp ->", OUT)
