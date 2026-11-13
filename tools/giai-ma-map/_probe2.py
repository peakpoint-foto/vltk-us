import sys
sys.path.insert(0, ".")
import gamefs
from pak import fid

# Gom id của mọi pak để tra nhanh
ids = set()
for n, p in gamefs.paks:
    ids |= set(p.idx)

bases = [
    r"\maps\两湖区\巴陵县",
    r"\maps\两湖区\巴陵县\巴陵县",
    r"\maps\两湖区\巴陵\巴陵",
    r"\maps\两湖区\巴陵县\v",
]
hits = []
for b in bases:
    for a in range(0, 200):
        for c in range(60, 130):
            nm = "%s\\v_%03d\\%03d_region_c.dat" % (b, a, c)
            if fid(nm) in ids:
                hits.append(nm)
print("hits", len(hits))
for h in hits[:20]:
    print(h)
