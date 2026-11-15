import io, json, os
p = r"E:\ALL JX\NEWEST\Client_VLTK\settings\npcs.txt"
raw = open(p, "rb").read()
t = raw.decode("gbk", "replace")
lines = t.split("\n")
hdr = lines[0].split("\t")
print("cột:", hdr[:12])
can = [769, 2535, 714, 2536, 121, 277, 202, 403, 373, 1866, 212, 2445, 201, 389, 387, 950,
       698, 701, 702, 1571, 1456, 1213, 1328, 671, 660, 672, 649, 1393, 2537, 663, 1783,
       1435, 697, 1320, 455, 226, 229, 1]
out = {}
for tpl in can:
    # thử 2 cách: dòng thứ tpl (1-based) và dòng tpl+1
    for off in (0, 1, -1):
        i = tpl + off
        if 0 < i < len(lines):
            f = lines[i].split("\t")
            if len(f) > 6:
                out.setdefault(tpl, []).append((off, f[0][:28], f[11] if len(f) > 11 else "", len(f)))
for k, v in out.items():
    print(k, v)
json.dump({str(k): v for k, v in out.items()}, open(r"E:\ALL JX\NEWEST\WEB VERSION\_giai-ma-map\npcres.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
