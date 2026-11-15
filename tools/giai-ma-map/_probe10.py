import sys, os, struct, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pak import Pak, fid

SRV = r"E:\ALL JX\NEWEST\server clone\server1\pak\maps.pak"
p = Pak(SRV)
ids = set(p.idx)
print("server maps.pak:", len(ids), "mục")

# thử cả 2 kiểu tên (v_<Y>\<X> và v_<X>\<Y>) cho Tương Dương
x0, y0, x1, y1 = 78, 88, 117, 113
hits = []
for a in range(y0, y1 + 1):
    for b in range(x0, x1 + 1):
        for nm in ("\\maps\\中原南区\\襄阳\\襄阳\\v_%03d\\%03d_region_s.dat" % (a, b),
                   "\\maps\\中原南区\\襄阳\\襄阳\\v_%03d\\%03d_region_s.dat" % (b, a)):
            if fid(nm) in ids:
                hits.append(nm)
print("vùng server tìm thấy:", len(hits))
if hits:
    print(hits[0])
    b = p.read(hits[0])
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)] if n < 32 else []
    print("len", len(b), "n", n, "secs", secs)
    m = re.search(rb"\\[\x20-\x7e\x80-\xff]{0,60}?\.lua", b)
    print(".lua đầu tiên ở", m.start() if m else None)
    # quét cửa sổ 2048 toàn u32 nhỏ
    best = []
    for off in range(0, max(1, len(b) - 2048), 4):
        v = struct.unpack("<512I", b[off:off + 2048])
        best.append((sum(1 for x in v if x < 0x200), off))
    best.sort(reverse=True)
    print("cửa sổ 2048 'nhỏ' nhất:", best[:3])
    v = struct.unpack("<512I", b[best[0][1]:best[0][1] + 2048])
    from collections import Counter
    print("top giá trị:", Counter(v).most_common(6))
