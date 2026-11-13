import struct
import numpy as np
class Spr:
    def __init__(s,data):
        d=data
        assert d[:4]==b"SPR\x00",d[:4]
        s.w,s.h,s.cx,s.cy,s.nframes,s.ncolors,s.ndir,s.interval=struct.unpack("<8H",d[4:20])
        p=32
        s.pal=np.frombuffer(d[p:p+s.ncolors*3],dtype=np.uint8).reshape(-1,3); p+=s.ncolors*3
        s.table=[struct.unpack("<II",d[p+i*8:p+i*8+8]) for i in range(s.nframes)]
        s.base=p+s.nframes*8; s.d=d
    def frame(s,i):
        """-> (RGBA uint8 array h,w,4, ox, oy)"""
        off,ln=s.table[i]
        b=s.d[s.base+off:s.base+off+ln]
        w,h,ox,oy=struct.unpack("<4H",b[:8])
        img=np.zeros((h,w,4),np.uint8)
        p=8;n=len(b);k=0;total=w*h
        flat=img.reshape(-1,4)
        while p<n and k<total:
            cnt=b[p]; al=b[p+1]; p+=2
            if al==0:
                k+=cnt
            else:
                idx=np.frombuffer(b[p:p+cnt],np.uint8); p+=cnt
                flat[k:k+cnt,:3]=s.pal[idx]; flat[k:k+cnt,3]=al; k+=cnt
        return img,ox,oy
