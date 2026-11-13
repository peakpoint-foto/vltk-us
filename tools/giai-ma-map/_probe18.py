import sys, os, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
path = r"\maps\两湖区\巴陵县"

def objs(rx, ry):
    nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    if n <= 5 or secs[5][1] == 0:
        return nm, secs, []
    oo, ol = secs[5]
    s = b[52 + oo:52 + oo + ol]
    out, p = [], 0
    while p + 60 < len(s):
        typ, = struct.unpack("<I", s[p:p + 4])
        pts = [struct.unpack("<3i", s[p + 4 + 12 * i:p + 16 + 12 * i]) for i in range(4)]
        w, h = struct.unpack("<2H", s[p + 52:p + 56])
        q = s.find(b"\x00", p + 56)
        if q < 0:
            break
        out.append((typ, pts, w, h, s[p + 56:q].decode("gbk", "replace")))
        p = q + 1
    return nm, secs, out

nm, secs, o = objs(90, 90)
print(nm, "secs", secs, "số vật thể", len(o))
for t in o[:6]:
    print("  type", t[0], "w,h", t[2], t[3], "path", t[4][-40:])
    print("     pts", t[1])

# objects.json của web cho c53: tìm mục gần toạ độ của vật thể đầu
J = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "53", "objects.json"), encoding="utf-8"))
print("\nobjects.json: imgs", len(J["imgs"]), "objs", len(J["objs"]), "| ví dụ", J["objs"][:3])
if o:
    pts = [p for p in o[0][1] if p != (0, 0, 0)]
    print("\nvật thể đầu: pts", pts)
    x0r, y0r = 82, 89      # rect gốc của bản đồ
    S = 0.75
    for p in pts:
        print("   ảnh (x*0.75 - x0*384, y/2*0.75 - y0*384) = (%.1f, %.1f)" % ((p[0] * S) - x0r * 384, (p[1] / 2 * S) - y0r * 384))
