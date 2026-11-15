import sys, os
sys.path.insert(0, ".")
import gamefs

bases = [
    r"\maps\两湖区\巴陵县",
    r"\maps\两湖区\巴陵县\巴陵县",
    r"maps\两湖区\巴陵县",
    r"\maps\中原北区\汴京\汴京",
]
for b in bases:
    print("B", gamefs.exists(b + ".wor"), b)
print("--- region variants ---")
for b in bases:
    for v in [r"\v_089\082_region_c.dat", r"\v_89\082_region_c.dat", r"\v_089\082_region_s.dat", r"\v_089\082_region_c.dat"]:
        p = b + v
        try:
            ok = gamefs.exists(p)
        except Exception as e:
            ok = "ERR " + str(e)
        print(ok, p)
