import {GH} from './gioihan.js';
import {dat} from './luoi.js';

export const marketTotal=price=>price+Math.floor(price*(Number(GH.choTroi.thue)||0)/100);
export function marketRows(rows){
  return rows.map(row=>({...row,sapK:'user:'+row.user_id,it:{
    ...(row.item?JSON.parse(row.item):{}),u:row.u,n:row.n,k:row.k,
    listingId:row.id,gia:row.gia,mua:marketTotal(row.gia),
  }}));
}
export function marketStall(rows,uid,viewer){
  const grid=[],ds=[];
  for(const row of rows){
    const item={...row.it};delete item.x;delete item.y;
    if(!dat(grid,item)){item.x=null;item.y=null;}
    ds.push(item);
  }
  return{k:'user:'+uid,ten:rows[0]?.ten||'',minh:uid===viewer,thue:Number(GH.choTroi.thue)||0,ds};
}
