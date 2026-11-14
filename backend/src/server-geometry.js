// Trusted terrain only. A returned route proves feasibility, not an exact
// continuous shortest path. Exhausted search never grants movement.
const decoded=new WeakMap();
export const ROUTE_LIMITS=Object.freeze({maxNodes:2048,maxCells:32768,maxPushes:8192});
const distance=(a,b)=>Math.hypot(b[0]-a[0],2*(b[1]-a[1]));
function terrain(profile){
  if(!profile||typeof profile!=='object')return null;
  if(decoded.has(profile))return decoded.get(profile);
  const b=profile.bounds,g=profile.walkable;
  if(!b||!g||![b.width,b.height,g.gw,g.gh,g.cw,g.ch].every(v=>Number.isSafeInteger(v)&&v>0)
    ||g.gw*g.cw!==b.width||g.gh*g.ch!==b.height
    ||g.gw*g.gh>2000000||typeof g.bits!=='string'||g.bits.length>350000)return null;
  let bits;try{bits=Uint8Array.from(atob(g.bits),c=>c.charCodeAt(0));}catch{return null;}
  if(bits.length!==Math.ceil(g.gw*g.gh/8))return null;
  const result={...g,bits,width:b.width,height:b.height};decoded.set(profile,result);return result;
}
class Heap{
  a=[];
  push(v){const a=this.a;let i=a.length;a.push(v);while(i){const p=(i-1)>>1;if(a[p].f<=v.f)break;a[i]=a[p];i=p;}a[i]=v;}
  pop(){const a=this.a,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].f<a[c].f)c++;if(a[c].f>=last.f)break;a[i]=a[c];i=c;}a[i]=last;}return first;}
}
export function serverRoute(profile,from,to,budget,options={}){
  const g=terrain(profile),bounded=(name)=>Number.isSafeInteger(options[name])&&options[name]>0?Math.min(options[name],ROUTE_LIMITS[name]):ROUTE_LIMITS[name];
  const maxNodes=bounded('maxNodes'),maxCells=bounded('maxCells'),maxPushes=bounded('maxPushes');
  let cells=0,visited=0,pushes=0;
  const result=(status,reason,extra={})=>({status,reason,visited,cells,...extra});
  if(!g)return result('unknown','terrain');
  const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]>=0&&p[0]<g.width&&p[1]<g.height;
  if(!valid(from))return result('blocked','anchor');
  if(!valid(to)||!Number.isFinite(budget)||budget<0)return result('blocked','input');
  const cell=(x,y)=>{
    if(++cells>maxCells){cells=maxCells;return null;}
    if(x<0||y<0||x>=g.gw||y>=g.gh)return false;
    const i=y*g.gw+x;return !!((g.bits[i>>3]>>(i&7))&1);
  };
  const ax=Math.floor(from[0]/g.cw),ay=Math.floor(from[1]/g.ch),bx=Math.floor(to[0]/g.cw),by=Math.floor(to[1]/g.ch);
  const startOk=cell(ax,ay),endOk=cell(bx,by);
  if(startOk===null||endOk===null)return result('unknown','work');
  if(!startOk)return result('blocked','anchor');
  if(!endOk)return result('blocked','endpoint');
  if(distance(from,to)>budget)return result('blocked','distance');
  // Amanatides-Woo, including both orthogonal cells on an exact corner.
  function clear(a,b){
    let x=Math.floor(a[0]/g.cw),y=Math.floor(a[1]/g.ch);
    const x1=Math.floor(b[0]/g.cw),y1=Math.floor(b[1]/g.ch),dx=b[0]-a[0],dy=b[1]-a[1],sx=Math.sign(dx),sy=Math.sign(dy);
    let ok=cell(x,y);if(ok!==true)return ok;
    const tdx=dx?Math.abs(g.cw/dx):Infinity,tdy=dy?Math.abs(g.ch/dy):Infinity;
    let tx=dx?(sx>0?(x+1)*g.cw-a[0]:a[0]-x*g.cw)/Math.abs(dx):Infinity;
    let ty=dy?(sy>0?(y+1)*g.ch-a[1]:a[1]-y*g.ch)/Math.abs(dy):Infinity;
    while(x!==x1||y!==y1){
      if(Math.abs(tx-ty)<1e-9){
        const a=cell(x+sx,y),b=cell(x,y+sy);if(a===null||b===null)return null;if(!a||!b)return false;
        x+=sx;y+=sy;tx+=tdx;ty+=tdy;
      }else if(tx<ty){x+=sx;tx+=tdx;}else{y+=sy;ty+=tdy;}
      ok=cell(x,y);if(ok!==true)return ok;
    }
    return true;
  }
  const direct=clear(from,to);
  if(direct===true)return result('reachable','direct',{distance:distance(from,to),points:[from.slice(),to.slice()]});
  if(direct===null)return result('unknown','work');
  const start=ay*g.gw+ax,target=by*g.gw+bx,center=i=>[(i%g.gw+.5)*g.cw,(Math.floor(i/g.gw)+.5)*g.ch];
  const endCenter=center(target),heap=new Heap(),nodes=new Map([[start,{cost:0,parent:null,closed:false}]]);
  heap.push({id:start,cost:0,f:distance(center(start),endCenter)});pushes++;
  let reached=false;
  while(heap.a.length){
    const current=heap.pop(),node=nodes.get(current.id);if(node.closed||current.cost!==node.cost)continue;
    if(visited>=maxNodes)return result('unknown','nodes');
    visited++;node.closed=true;
    if(current.id===target){reached=true;break;}
    const x=current.id%g.gw,y=Math.floor(current.id/g.gw);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy)continue;
      let ok=cell(x+dx,y+dy);if(ok===null)return result('unknown','work');if(!ok)continue;
      if(dx&&dy){const a=cell(x+dx,y),b=cell(x,y+dy);if(a===null||b===null)return result('unknown','work');if(!a||!b)continue;}
      const id=(y+dy)*g.gw+x+dx,cost=node.cost+Math.hypot(dx*g.cw,dy*g.ch*2),old=nodes.get(id);
      if(old&&(old.closed||old.cost<=cost))continue;
      if(!old&&nodes.size>=maxNodes)return result('unknown','nodes');
      if(pushes>=maxPushes)return result('unknown','heap');
      nodes.set(id,{cost,parent:current.id,closed:false});heap.push({id,cost,f:cost+distance(center(id),endCenter)});pushes++;
    }
  }
  if(!reached)return result('blocked','disconnected');
  const route=[];for(let id=target;id!==null;id=nodes.get(id).parent)route.push(center(id));route.reverse();
  const raw=[from.slice(),...route,to.slice()];
  // Each raw edge lies within open adjacent cells. Greedy visibility reduction
  // may improve the upper bound; if its work expires, keep the proven raw path.
  let points=[raw[0]],anchor=0,last=1,smoothingComplete=true;
  for(let i=2;i<raw.length;i++){
    const ok=clear(raw[anchor],raw[i]);
    if(ok===null){smoothingComplete=false;break;}
    if(ok){last=i;continue;}
    points.push(raw[last]);anchor=last;last=i;
  }
  if(smoothingComplete)points.push(raw.at(-1));else points=raw;
  let length=0;for(let i=1;i<points.length;i++)length+=distance(points[i-1],points[i]);
  if(length>budget)return result('unknown','route-budget');
  return result('reachable','detour',{distance:length,points});
}
