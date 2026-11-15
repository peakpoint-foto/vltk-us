import os,glob,re,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pak import Pak,fid
D=os.environ.get("JX_CLIENT_DATA", os.path.expanduser("~/mnt/NEWEST/Client_VLTK/data/")).rstrip("/\\")+"/"
def _order(p):
    n=os.path.basename(p)
    m=re.match(r"updatejx(\d+)",n)
    if n.startswith("updatejx"): return (3,int(m.group(1)) if m else 0,n)
    if n.startswith("update_"): return (4,0,n)
    if n.startswith("update"): return (2,int(re.sub(r"\D","",n) or 0),n)
    return (1,0,n)
paks=[(os.path.basename(p),Pak(p)) for p in sorted(glob.glob(D+"*.pak"),key=_order)]
def find(name):
    k=fid(name); hit=None
    for n,p in paks:
        if k in p.idx: hit=p
    return hit
def read(name):
    p=find(name)
    if p is None: raise KeyError(name)
    return p.read(name)
def exists(name): return find(name) is not None
