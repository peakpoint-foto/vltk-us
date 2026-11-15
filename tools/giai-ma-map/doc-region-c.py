#!/usr/bin/env python3
"""Đọc 1 file *_region_c.dat của client PC (Client_VLTK/data/maps.pak) và in cấu trúc đã giải mã.
Dùng: python3 doc-region-c.py "\\maps\\两湖区\\巴陵县\\v_099\\097_region_c.dat"
Đã biết (kiểm trên Ba Lăng 099/097):
  - tệp sau giải nén = 6 mục lục (offset,len) ở đầu: [0:2048] lưới ô, [2048:+3600] bảng sprite nền, [5648:+1840] lớp vật thể;
    4 mục còn lại rỗng; 52 byte đầu của lưới bị mục lục đè (13 ô góc trái-trên mất).
  - lưới: 32 cột x 16 hàng x 4 byte; giá trị 0x11/0x14 = loại nền, 0x41/0x31/0x21/0x51 = đầu/cuối đoạn pha trộn (chưa giải hết).
  - bảng sprite: mỗi mục [u16 khoá][u16 khung lớn nhất][u16 độ dài][đường dẫn GBK .spr\\0]; khoá = 2*chỉ số.
  - ô nền .spr: 64x64 điểm, nhiều khung (砂土.spr 27 khung); 拼接图素 = ô pha trộn có alpha (砂土_砂稀.spr 60 khung).
"""
import sys,os,re,struct
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import gamefs
name=sys.argv[1]
b=gamefs.read(name)
n,=struct.unpack("<I",b[:4]); secs=[struct.unpack("<II",b[4+i*8:12+i*8]) for i in range(n)]
print("tệp",len(b),"byte; mục lục:",secs)
s2=b[2048:2048+struct.unpack("<I",b[40:44])[0]]
for m in re.finditer(rb"\\[\x20-\x7e\x80-\xff]*?\.spr",s2):
    key,mx,ln=struct.unpack("<3H",s2[m.start()-6:m.start()])
    print("khoá",key,"khung<=",mx,"len",ln,m.group().decode("gbk","replace"))
