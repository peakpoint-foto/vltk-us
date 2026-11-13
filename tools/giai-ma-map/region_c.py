"""Đọc *_region_c.dat (client). Quy ước đã kiểm chứng trên Ba Lăng:
 - đường dẫn là v_<Y>\\<X>_region_c.dat  (thư mục = chỉ số vùng theo Y, tên tệp = chỉ số vùng theo X)
 - vùng = 512 (X) x 1024 (Y) điểm logic; ảnh = x, y/2 (vùng 512x512 ảnh)
 - lớp vật thể: mỗi bản ghi = [loại u32] 4 điểm (x,y,z i32) + [rộng u16][cao u16] + đường dẫn .spr
"""
import struct,re
def parse(b):
    n,=struct.unpack("<I",b[:4]); secs=[struct.unpack("<II",b[4+i*8:12+i*8]) for i in range(n)]
    grid=struct.unpack("<512I",b[:2048])
    t0,tl=secs[4]; s2=b[t0:t0+tl]
    table=[]
    for m in re.finditer(rb"\\[\x20-\x7e\x80-\xff]*?\.[sS][pP][rR]",s2):
        key,mx,ln=struct.unpack("<3H",s2[m.start()-6:m.start()])
        table.append((key,mx,m.group().decode("gbk","replace")))
    o0,ol=secs[5]; s3=b[o0:o0+ol]; objs=[]
    for m in re.finditer(rb"\\[\x20-\x7e\x80-\xff]*?\.[sS][pP][rR]",s3):
        P=m.start()
        if P<56: continue
        pts=[struct.unpack("<3i",s3[P-4-12*(4-i):P-4-12*(3-i)]) for i in range(4)]
        w,h=struct.unpack("<2H",s3[P-4:P])
        typ,=struct.unpack("<I",s3[P-4-48-4:P-4-48])
        objs.append(dict(type=typ,pts=pts,w=w,h=h,path=m.group().decode("gbk","replace")))
    return dict(grid=grid,table=table,objs=objs)
