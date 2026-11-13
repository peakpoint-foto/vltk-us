import json, os
p = r"E:\ALL JX\NEWEST\Client_VLTK\settings\npcs.txt"
lines = open(p, "rb").read().decode("gbk", "replace").split("\n")
can = json.load(open(r"E:\ALL JX\NEWEST\WEB VERSION\_giai-ma-map\npc-lua.json", encoding="utf-8"))
tpls = sorted({r["tpl"] for r in can})
out = {}
for tpl in tpls:
    i = tpl + 1                       # ĐÃ KIỂM: tpl = số dòng - 1 (769 -> "Nhiếp Thí Trần", enemy154)
    if 0 < i < len(lines):
        f = lines[i].split("\t")
        if len(f) > 11:
            out[str(tpl)] = {"res": f[11], "ten": f[0].strip()}
json.dump(out, open(r"E:\ALL JX\NEWEST\WEB VERSION\_giai-ma-map\npcres.json", "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print(len(out), "tpl -> res; thiếu:", [t for t in tpls if str(t) not in out])
