import zlib
def nrv2b(src, expect=None):
    s=src; ilen=0; olen=0; bb=0; last=1; dst=bytearray(); n=len(s)
    def gb():
        nonlocal bb, ilen
        if bb & 0x7f:
            bb = bb*2
        else:
            if ilen>=n: raise EOFError
            bb = s[ilen]*2+1; ilen+=1
        return (bb>>8)&1
    try:
        while True:
            while gb():
                dst.append(s[ilen]); ilen+=1
            m_off=1
            while True:
                m_off=m_off*2+gb()
                if gb(): break
            if m_off==2: m_off=last
            else:
                m_off=(m_off-3)*256+s[ilen]; ilen+=1
                if m_off==0xffffffff or m_off<0 : break
                m_off+=1; last=m_off
            m_len=gb(); m_len=m_len*2+gb()
            if m_len==0:
                m_len=1
                while True:
                    m_len=m_len*2+gb()
                    if gb(): break
                m_len+=2
            m_len+= (1 if m_off>0xd00 else 0)
            if m_off>len(dst) or m_off<=0: raise ValueError("bad off")
            pos=len(dst)-m_off
            dst.append(dst[pos]); pos+=1
            for _ in range(m_len):
                dst.append(dst[pos]); pos+=1
            if expect and len(dst)>expect+16: raise ValueError("overrun")
    except (EOFError,IndexError,ValueError) as e:
        return bytes(dst), str(e)
    return bytes(dst), "ok"
