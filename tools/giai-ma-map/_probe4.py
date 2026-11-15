import sys, struct, re
sys.path.insert(0, ".")
import gamefs

for nm in [r"\maps\两湖区\巴陵县\v_090\082_region_c.dat",
           r"\maps\两湖区\巴陵县\v_090\083_region_c.dat"]:
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    print("\n", nm, "len", len(b))
    print("  sections (a,b):", secs)
    # vị trí chuỗi .spr đầu tiên
    m = re.search(rb"\\[\x20-\x7e\x80-\xff]{0,80}?\.spr", b)
    print("  .spr đầu tiên ở", m.start() if m else None, "->", m.group()[:40] if m else "")
    # thử 2 cách hiểu mục lục
    for lbl, (o, l) in [("(off,len)", (secs[0][0], secs[0][1])), ("(len,off)", (secs[0][1], secs[0][0]))]:
        if 0 < o < len(b):
            seg = b[o:o + min(l, 60)]
            print("  %-9s off=%5d len=%5d  seg=%s" % (lbl, o, l, seg[:40]))
    # 8 byte ngay sau lưới (offset 2100)
    print("  @2100:", b[2100:2140])
    print("  @2048:", b[2048:2088])
EOF = None
