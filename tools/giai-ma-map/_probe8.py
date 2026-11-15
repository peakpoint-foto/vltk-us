import sys, struct
sys.path.insert(0, ".")
import gamefs

for nm in [r"\maps\两湖区\巴陵县.wor", r"\maps\中原南区\襄阳\襄阳.wor"]:
    try:
        b = gamefs.read(nm)
    except KeyError:
        print(nm, "KHÔNG CÓ")
        continue
    t = b.decode("gbk", "replace")
    print("\n===", nm, len(b), "byte ===")
    print(t[:1200])
EOF = None
