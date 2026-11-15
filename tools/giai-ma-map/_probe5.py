import sys, struct
sys.path.insert(0, ".")
import gamefs

def quet(nm):
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    print("\n", nm.rsplit("\\", 1)[-1], "len", len(b), "secs", secs)
    tot = len(b) - 2048
    best = []
    for off in range(0, tot + 1, 4):
        v = struct.unpack("<512I", b[off:off + 2048])
        small = sum(1 for x in v if x <= 0x60)
        best.append((small, off, v))
    best.sort(reverse=True)
    for small, off, v in best[:3]:
        from collections import Counter
        c = Counter(v)
        print("  off=%5d  u32<=0x60: %3d/512  top giá trị: %s" % (off, small, c.most_common(5)))
    return b, best[0]

b, (small, off, v) = quet(r"\maps\两湖区\巴陵县\v_090\082_region_c.dat")
print("  32 giá trị đầu (off=%d):" % off, ["%02x" % x for x in v[:32]])
b2, _ = quet(r"\maps\两湖区\巴陵县\v_090\083_region_c.dat")
EOF = None
