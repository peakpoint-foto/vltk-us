#!/usr/bin/env python3
"""Trích NPC do Lua sinh ra (autoexec.lua của server) -> JSON.
Dùng: python3 trich-npc-lua.py <thư mục server1/script> <file ra.json>
Toạ độ trong bảng là ô (x*32 = điểm ảnh logic của web). cond = công tắc CFG_* đang bọc dòng đó
(đọc giá trị ở script/global/nobitaxd/config/cfg_server.lua; jx_web, shengdan_jieri2008 = 0 => bỏ)."""
import re,json,sys,os
src,out=sys.argv[1],sys.argv[2]
raw=open(os.path.join(src,"global","autoexec.lua"),"rb").read().decode("latin-1").split("\n")
dlg=re.compile(r'\{\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"]*))"')
tsk=re.compile(r'\{\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*"([^"]*)"\s*,\s*\d+\s*,\s*"((?:[^"\\]|\\.)*)"')
cond="";cur="";res=[]
for i,l in enumerate(raw,1):
    m=re.match(r"\s*if\s*\((.*?)\)\s*then",l)
    if m: cond=m.group(1)
    if re.match(r"\s*end\s*$",l): cond=""
    if l.strip().startswith("--"): continue
    mt=re.match(r"\s*(\w+)\s*=\s*\{",l)
    if mt: cur=mt.group(1)
    t=tsk.search(l)
    if t:
        tpl,a,b,mp,x,y,c,nm,sc=t.groups()
        res.append(dict(line=i,src=cur,cond=cond,tpl=int(tpl),map=int(mp),x=int(x),y=int(y),script=sc.replace("\\\\","\\"),name_tcvn3=nm,fmt="task")); continue
    d=dlg.search(l)
    if d:
        tpl,mp,x,y,sc,nm=d.groups()
        res.append(dict(line=i,src=cur or "adddialognpc",cond=cond,tpl=int(tpl),map=int(mp),x=int(x),y=int(y),script=sc.replace("\\\\","\\"),name_tcvn3=nm,fmt="dlg"))
json.dump(res,open(out,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
print(len(res),"mục ->",out)
