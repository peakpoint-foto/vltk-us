// Server geometry derived from GameMap's connected-region rules. No guessed free map.
export const PVE_NAV_CELL_LIMIT=2_000_000;
const bitset=(value,size)=>{
  if(typeof value!=='string'||value.length!==4*Math.ceil(Math.ceil(size/8)/3)||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))throw new RangeError('Invalid PvE bitset');
  const decoded=Uint8Array.from(atob(value),c=>c.charCodeAt(0));
  if(decoded.length!==Math.ceil(size/8))throw new RangeError('Truncated or oversized PvE bitset');
  return decoded;
};
export function compilePveNavigation(data){
  if(!data||typeof data!=='object')throw new RangeError('Missing PvE geometry');
  const {w,h,gw,gh,cw,ch}=data,n=gw*gh;
  if(!Number.isSafeInteger(gw)||!Number.isSafeInteger(gh)||gw<1||gh<1||!Number.isSafeInteger(n)||n>PVE_NAV_CELL_LIMIT||![w,h,cw,ch].every(v=>Number.isFinite(v)&&v>0&&v<=1_000_000)||Math.abs(gw*cw-w)>1e-6||Math.abs(gh*ch-h)>1e-6)throw new RangeError('Invalid or excessive PvE geometry');
  const blocked=bitset(data.obs,n),safe=data.an===undefined?null:bitset(data.an,n);
  const free=new Uint8Array(n),comp=new Int32Array(n).fill(-1),queue=new Int32Array(n),sizes=[];
  for(let i=0;i<n;i++)free[i]=(blocked[i>>3]>>(i&7))&1?0:1;
  const ok=(x,y)=>x>=0&&y>=0&&x<gw&&y<gh&&free[y*gw+x];
  for(let start=0;start<n;start++){
    if(!free[start]||comp[start]>=0)continue;
    const component=sizes.length;let head=0,tail=0;queue[tail++]=start;comp[start]=component;
    while(head<tail){
      const i=queue[head++],x=i%gw,y=Math.floor(i/gw);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if((!dx&&!dy)||!ok(x+dx,y+dy)||(dx&&dy&&!(ok(x+dx,y)&&ok(x,y+dy))))continue;
        const next=(y+dy)*gw+x+dx;if(comp[next]<0){comp[next]=component;queue[tail++]=next;}
      }
    }
    sizes.push(tail);
  }
  let largest=-1;for(let i=0;i<sizes.length;i++)if(largest<0||sizes[i]>sizes[largest])largest=i;
  let keep=new Set([largest]);
  if(data.giu!==undefined){
    if(!Array.isArray(data.giu)||data.giu.length>64)throw new RangeError('Invalid PvE retained regions');
    const selected=new Set();
    for(const point of data.giu){
      if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))throw new RangeError('Invalid PvE retained point');
      const cx=Math.floor(point[0]/cw),cy=Math.floor(point[1]/ch);let component=-1,distance=Infinity;
      for(let dy=-24;dy<=24;dy++)for(let dx=-12;dx<=12;dx++){
        const x=cx+dx,y=cy+dy,d=Math.hypot(dx*cw,dy*ch*2);
        if(ok(x,y)&&d<distance){distance=d;component=comp[y*gw+x];}
      }
      if(component>=0)selected.add(component);
    }
    if(selected.size)keep=selected;
  }
  const grid=new Uint8Array(n),cells=[],spawnCells=[];
  for(let i=0;i<n;i++)if(free[i]&&keep.has(comp[i])){grid[i]=1;cells.push(i);if(!safe||!((safe[i>>3]>>(i&7))&1))spawnCells.push(i);}
  const cellOf=(x,y)=>{if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=w||y>=h)return -1;return Math.floor(y/ch)*gw+Math.floor(x/cw);};
  return {grid,cells,spawnCells,center:i=>[(i%gw+0.5)*cw,(Math.floor(i/gw)+0.5)*ch],walkable:(x,y)=>{const i=cellOf(x,y);return i>=0&&grid[i]===1;},spawnable:(x,y)=>{const i=cellOf(x,y);return i>=0&&grid[i]===1&&(!safe||!((safe[i>>3]>>(i&7))&1));}};
}
