#!/usr/bin/env python3
"""Dựng BẢN ĐỒ TẠM từ client PC theo định dạng assets/web/map/full (để thử NPC/chức năng khi chưa giải xong nền).
  - khung bản đồ: rect trong \\maps\\...\\<tên>.wor ; chỉ dựng vùng có tệp region_c.dat
  - nền: chất liệu chính của vùng (sprite 地表 hay gặp nhất) lát ngẫu nhiên; ô lưới != 0 dùng chất liệu thứ hai (CHƯA chắc đúng, chỉ để có hình)
  - vật thể: đặt đúng công thức đã kiểm chứng với c53 (trái = min x; đáy = y/2 - zmin*0.866; sprite khung 0)
  - KHÔNG có lưới vật cản (jmo)
Dùng: dung-ban-do-tam.py <id> <đường dẫn map trong \\maps\\, vd 中原南区\\襄阳\\襄阳> <tên map> <thư mục ra> [giới hạn số vùng để thử]
Ra: <thư mục ra>/<id>/{x_y.jpg, mini.jpg, objects.json, o/N.png} + <id>/index-entry.json"""
import sys,os,re,json,random,struct,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import gamefs,region_c
from spr import Spr
S=0.75
mid,mpath,mname,out=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4]
only=int(sys.argv[5]) if len(sys.argv)>5 else 0
base="\\maps\\"+mpath+"\\"
wor=gamefs.read(base[:-1]+".wor").decode("gbk","replace")
x0,y0,x1,y1=[int(v) for v in re.search(r"rect=(\d+),(\d+),(\d+),(\d+)",wor).groups()]
nx_r,ny_r=x1-x0+1,y1-y0+1
W,H=int(nx_r*512*S),int(ny_r*512*S)
TS=768; ntx,nty=math.ceil(W/TS),math.ceil(H/TS)
print("rect",x0,y0,x1,y1,"ảnh",W,H,"ô",ntx,nty)
os.makedirs(out+"/"+mid+"/o",exist_ok=True)
sprc={}
def spr(path):
    if path not in sprc:
        try: sprc[path]=Spr(gamefs.read(path))
        except Exception as e: sprc[path]=None
    return sprc[path]
tex={}
def frames(path):
    if path in tex: return tex[path]
    s=spr(path); fr=[]
    if s:
        for i in range(min(s.nframes,32)):
            im,_,_=s.frame(i)
            h0,w0=im.shape[:2]
            if w0>=48 and h0>=32:
                fr.append(np.array(Image.fromarray(im).resize((max(1,round(w0*S)),max(1,round(h0*S))),Image.BILINEAR))[:,:,:3])
    tex[path]=fr; return fr
def material(path,rng):
    fr=frames(path)
    if not fr: return np.full((384,384,3),(90,110,70),np.uint8)
    th,tw=fr[0].shape[:2]
    t=np.zeros((384+th,384+tw,3),np.uint8)
    for j in range(0,384,th):
        for i in range(0,384,tw):
            f=fr[rng.randrange(len(fr))]
            hh,ww=min(f.shape[0],t.shape[0]-j),min(f.shape[1],t.shape[1]-i)
            t[j:j+hh,i:i+ww]=f[:hh,:ww]
    return t[:384,:384]
regs={}
cnt=0
for ry in range(y0,y1+1):
    for rx in range(x0,x1+1):
        nm=base+"v_%03d\\%03d_region_c.dat"%(ry,rx)
        if gamefs.exists(nm):
            regs[(rx,ry)]=nm; cnt+=1
            if only and cnt>=only: break
    if only and cnt>=only: break
print("vùng có dữ liệu:",len(regs),"/",nx_r*ny_r)
# --- vật thể + ảnh nền theo vùng ---
objimgs=[];objidx={};objs=[]
ground=Image.new("RGB",(1,1))  # không dùng
tiles={}
def tile(tx,ty):
    if (tx,ty) not in tiles: tiles[(tx,ty)]=np.full((TS,TS,3),(24,24,28),np.uint8)
    return tiles[(tx,ty)]
for (rx,ry),nm in regs.items():
    try: r=region_c.parse(gamefs.read(nm))
    except Exception as e: print("lỗi",nm,e); continue
    rng=random.Random(rx*7919+ry)
    # chất liệu
    gp=[p for k,m,p in r['table'] if "地表" in p and "拼接" not in p]
    if not gp: gp=[p for k,m,p in r['table'] if "地表" in p]
    from collections import Counter
    c=Counter(gp).most_common()
    m1=material(c[0][0],rng) if c else np.full((384,384,3),(90,110,70),np.uint8)
    m2=material(c[1][0],rng) if len(c)>1 else m1
    g=np.array(r['grid'],dtype=np.uint32)
    cell=np.zeros((32,16),bool)
    for x in range(16):
        for y in range(32): cell[31-y,x]= g[x*32+y]!=0
    mask=np.kron(cell,np.ones((12,24),bool))   # 32*12=384, 16*24=384
    reg=np.where(mask[:,:,None],m2,m1)
    # dán vào ô 768
    px,py=int((rx-x0)*384),int((ry-y0)*384)
    tx,ty=px//TS,py//TS; ox,oy=px-tx*TS,py-ty*TS
    tile(tx,ty)[oy:oy+384,ox:ox+384]=reg
    for o in r['objs']:
        pts=[p for p in o['pts'] if p!=(0,0,0)]
        if not pts: continue
        left=min(p[0] for p in pts); zmin=min(p[2] for p in pts)
        pz=[p for p in pts if p[2]==zmin][0]
        bottom=pz[1]/2-zmin*0.866
        s=spr(o['path'])
        if not s: continue
        key=o['path']
        if key not in objidx:
            im,_,_=s.frame(0); im=Image.fromarray(im)
            w2,h2=max(1,round(im.width*S)),max(1,round(im.height*S))
            im=im.resize((w2,h2),Image.LANCZOS); im.save("%s/%s/o/%d.png"%(out,mid,len(objimgs)))
            objidx[key]=len(objimgs); objimgs.append(["o/%d.png"%len(objimgs),w2,h2])
        i=objidx[key]; w2,h2=objimgs[i][1],objimgs[i][2]
        L=(left-x0*512)*S; B=(bottom-y0*512)*S
        top=B-h2
        if len(pts)>=3 and o['type']!=107:
            # đường nền: 2 điểm thấp nhất
            low=sorted(pts,key=lambda p:p[2])[:2]; low.sort(key=lambda p:p[0])
            e=[round(L,1),round(top,1)]
            for p in low: e+= [round((p[0]-x0*512)*S,1),round((p[1]/2-y0*512)*S,1)]
            objs.append([i]+e)
        else:
            objs.append([i,round(L,1),round(top,1),round(L+w2/2,1),round(B,1)])
# --- xuất ô ---
for (tx,ty),a in tiles.items():
    Image.fromarray(a).save("%s/%s/%d_%d.jpg"%(out,mid,tx,ty),quality=82)
json.dump({"imgs":objimgs,"objs":objs},open("%s/%s/objects.json"%(out,mid),"w"),separators=(",",":"))
# mini 32px/vùng: thu nhỏ từ các ô
mini=Image.new("RGB",(nx_r*32,ny_r*32),(24,24,28))
for (tx,ty),a in tiles.items():
    t=Image.fromarray(a).resize((TS*32//384,TS*32//384),Image.BILINEAR); mini.paste(t,(tx*TS*32//384,ty*TS*32//384))
mini.save("%s/%s/mini.jpg"%(out,mid),quality=85)
ent={"name":mname,"w":W,"h":H,"tiles":{"dir":"full/%s/"%mid,"size":TS,"nx":ntx,"ny":nty,"n":len(tiles)},"objects":"full/%s/objects.json"%mid,
 "client":{"id":int(mid),"path":mpath,"rect":[x0,y0,x1,y1],"region":[x0,y0]},"mini":{"file":"full/%s/mini.jpg"%mid,"w":nx_r*32,"h":ny_r*32},"tam":True}
json.dump(ent,open("%s/%s/index-entry.json"%(out,mid),"w"),ensure_ascii=False)
print("xong: ô",len(tiles),"vật thể",len(objs),"ảnh vật thể",len(objimgs))
