import sys, os, json, base64, struct, itertools
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamefs
from pak import fid

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ids = set()
for n, p in gamefs.paks:
    ids |= set(p.idx)

base = r"\maps\两湖区\巴陵县\v_090\090"
duoi = ["_region_c.dat", "_region_s.dat", "_region_o.dat", "_region_m.dat", "_region_h.dat",
        "_region_b.dat", "_region_e.dat", "_region_t.dat", "_region_a.dat", "_region_c2.dat",
        "_region_jmo.dat", ".jmo", "_jmo.dat", "_block.dat", "_mask.dat", "_wmo.dat", "_region.dat"]
print("thử %d đuôi cho %s" % (len(duoi), base))
for d in duoi:
    nm = base + d
    print("  %-20s %s" % (d, fid(nm) in ids))

# liệt kê vài tên thật đang có trong pak cùng thư mục (dò ngược: thử mọi đuôi 3-4 ký tự)
print("\ndò đuôi kiểu *_region_?.dat:")
for c in "abcdefghijklmnopqrstuvwxyz0123456789":
    nm = base + "_region_%s.dat" % c
    if fid(nm) in ids:
        print("   có:", nm)
