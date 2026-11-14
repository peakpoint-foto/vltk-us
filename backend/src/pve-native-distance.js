// Internal source-reference geometry only; not combat or reward authorization.
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native distance int32 is required');return value|0;};
const regionId=value=>{if(!Number.isInteger(value)||value<0||value>4294967295)throw new RangeError('Owned native region DWORD is required');return value;};
export function nativeNpcDistanceSquare(origin,target,world,maxNpc){
 maxNpc=int32(maxNpc);if(maxNpc<=0)throw new RangeError('Explicit owned runtime MAX_NPC is required');
 const left=int32(origin?.index),right=int32(target?.index);
 if(left<=0||left>=maxNpc||right<=0||right>=maxNpc)return -1;
 const subworld=int32(origin?.subworld);
 if(subworld!==int32(target?.subworld))return -1;
 const first=int32(origin?.regionIndex),second=int32(target?.regionIndex);
 if(first<0||second<0)return -1;
 if(subworld<0||int32(world?.id)!==subworld)throw new TypeError('Owned matching subworld is required');
 let dx=(int32(origin.mapX)-int32(target.mapX))|0,dy=(int32(origin.mapY)-int32(target.mapY))|0;
 if(first!==second){
  const count=int32(world.regionCount);
  if(count<=0||first>=count||second>=count||!Array.isArray(world.regions))throw new TypeError('Owned cross-region geometry is required');
  const a=regionId(world.regions[first]?.regionId),b=regionId(world.regions[second]?.regionId);
  dx=(Math.imul((a&65535)-(b&65535),16)+dx)|0;
  dy=(Math.imul((a>>>16)-(b>>>16),32)+dy)|0;
 }
 dx=(Math.imul(dx,int32(world.cellWidth))+(((int32(origin.offX)-int32(target.offX))|0)>>10))|0;
 dy=(Math.imul(dy,int32(world.cellHeight))+(((int32(origin.offY)-int32(target.offY))|0)>>10))|0;
 const distance=(Math.imul(dx,dx)+Math.imul(dy,dy))|0;
 return first!==second&&distance<0?-1:distance;
}
