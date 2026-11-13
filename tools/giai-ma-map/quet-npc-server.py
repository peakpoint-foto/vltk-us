import sys,os,struct,re,json,collections
sys.path.insert(0,os.environ['HOME']+"/scratch")
from ucl import nrv2b
H=os.environ['HOME']; P=H+"/mnt/NEWEST/server clone/server1/pak/"
rows=[l.split("\t") for l in open(P+"maps.pak.txt","rb").read().decode("gbk",errors="replace").splitlines()[2:] if l.strip()]
f=open(P+"maps.pak","rb"); f.seek(0xc83c4c); raw=f.read(87245*16)
idx=[struct.unpack("<IIII",raw[i*16:i*16+16]) for i in range(87245)]
def get(i):
    _id,off,size,fl=idx[i]; f.seek(off); b=f.read(fl&0xffffff); return nrv2b(b,size)[0]
MAPS={"37":"\\maps\\中原北区\\汴京\\汴京\\v_","53":"\\maps\\两湖区\\巴陵县\\v_","1":"\\maps\\西北南区\\凤翔\\v_","11":"\\maps\\西南北区\\成都\\成都\\v_","78":"\\maps\\中原南区\\襄阳\\襄阳\\v_"}
out={}
for mid,pre in MAPS.items():
    lst=[]
    for i,r in enumerate(rows):
        if not (r[3].startswith(pre) and r[3].endswith("_region_s.dat")): continue
        if int(r[4])<=2100: continue
        o=get(i); m=re.search(r"v_(\d+)\\(\d+)_region_s",r[3]); rx,ry=int(m.group(1)),int(m.group(2))
        pos=0
        while True:
            p=o.find(b"\\script\\",2100+pos)
            if p<0: break
            pos=p+8-2100
            st=p-60
            if st<2100: continue
            tpl,x,y=struct.unpack("<III",o[st:st+12]); nm=o[st+16:st+48].split(b"\x00")[0].decode("gbk",errors="replace")
            ln=struct.unpack("<H",o[p-2:p])[0]; sc=o[p:p+ln].split(b"\x00")[0].decode("gbk",errors="replace")
            tail=o[st+48:st+60].hex(" ")
            lst.append(dict(tpl=tpl,x=x,y=y,name=nm,script=sc,rx=rx,ry=ry,tail=tail))
    out[mid]=lst; print(mid,"records with script:",len(lst))
json.dump(out,open(H+"/scratch/pak_npcs.json","w",encoding="utf-8"),ensure_ascii=False)
