import struct,os

def _unpack_ucl(data, size):
    from ucl import nrv2b
    result, status = nrv2b(data, size)
    if len(result) != size:
        raise ValueError(f"decomp size {len(result)}!={size} ({status})")
    return result

def _unpack_sprite(data):
    if not data.startswith(b"SPR\0"):
        raise ValueError("Invalid frame-packed SPR header")
    frames, colors = struct.unpack_from("<HH", data, 12)
    header_size = 32 + colors * 3
    cursor = header_size + frames * 8
    offsets, pixels = bytearray(), bytearray()
    for frame in range(frames):
        packed, size = struct.unpack_from("<ii", data, header_size + frame * 8)
        if packed < 0 or cursor + packed > len(data):
            raise ValueError("Invalid frame-packed SPR length")
        chunk = data[cursor:cursor + packed]
        cursor += packed
        raw = _unpack_ucl(chunk, size) if size > 0 else chunk
        if len(raw) != abs(size):
            raise ValueError("Invalid uncompressed SPR frame length")
        offsets.extend(struct.pack("<II", len(pixels), len(raw)))
        pixels.extend(raw)
    return data[:header_size] + offsets + pixels

def fid(name):
    s=name.replace("/","\\")
    i=0;h=0
    for ch in s.encode("gbk"):
        if ch>127: ch-=256
        i+=1
        h=((h+i*ch)%0x8000000b*0xffffffef)&0xffffffff
    return (h^0x12345678)&0xffffffff
class Pak:
    def __init__(s,path):
        s.f=open(path,"rb"); h=s.f.read(16)
        assert h[:4]==b"PACK",h[:8]
        s.count,s.ioff,s.doff=struct.unpack("<III",h[4:16])
        s.f.seek(s.ioff); raw=s.f.read(s.count*16)
        s.idx={}
        for i in range(s.count):
            _id,off,size,fl=struct.unpack("<IIII",raw[i*16:i*16+16]); s.idx[_id]=(off,size,fl)
    def has(s,name): return fid(name) in s.idx
    def read(s,name_or_id):
        k=name_or_id if isinstance(name_or_id,int) else fid(name_or_id)
        off,size,fl=s.idx[k]; csz=fl&0xffffff; typ=fl>>24
        s.f.seek(off); b=s.f.read(csz)
        if typ==0: return b
        if typ & 0x10: return _unpack_sprite(b)
        return _unpack_ucl(b,size)
