import sys, struct
sys.path.insert(0, ".")
import gamefs

nm = r"\maps\两湖区\巴陵县\v_090\082_region_c.dat"
b = gamefs.read(nm)
n, = struct.unpack("<I", b[:4])
secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
print("len", len(b), "n", n)
print("sections:", secs)
print("header hex:", b[:64].hex())
# 13 u32 đầu (52 byte) là mục lục -> xem 2 ô đầu lưới thật ở 52
print("u32@0..16:", struct.unpack("<16I", b[:64]))
print("u32@52..68:", struct.unpack("<4I", b[52:68]))
EOF = None
