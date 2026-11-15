import sys, struct
sys.path.insert(0, ".")
import gamefs
from collections import Counter

base = r"\maps\两湖区\巴陵县"
cands = [(90, 82), (90, 83), (90, 90), (95, 100), (100, 105), (105, 110), (89, 86), (108, 114)]
for ry, rx in cands:
    nm = "%s\\v_%03d\\%03d_region_c.dat" % (base, ry, rx)
    if not gamefs.exists(nm):
        print(nm, "KHÔNG CÓ")
        continue
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    # mọi cửa sổ 2048 có nhiều u32 nhỏ nhất
    res = []
    for off in range(52, len(b) - 2048 + 1, 4):
        v = struct.unpack("<512I", b[off:off + 2048])
        small = sum(1 for x in v if x < 0x200)
        res.append((small, off))
    res.sort(reverse=True)
    small, off = res[0]
    v = struct.unpack("<512I", b[off:off + 2048])
    c = Counter(v).most_common(4)
    print("\nv_%03d\\%03d len=%d secs=%s" % (ry, rx, len(b), secs))
    print("   best off=%d (%d/512 nhỏ) | len-2048=%d | top=%s" % (off, small, len(b) - 2048, c))
    print("   giá trị đầu:", ["%x" % x for x in v[:12]])
EOF = None
