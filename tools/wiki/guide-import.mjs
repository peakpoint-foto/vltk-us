// Import through the normal editor API: no session forging or direct content SQL.
import {createHash} from 'node:crypto';
const fields=['type','title','slug','excerpt','content','image','seo_title','seo_description','og_image','status','published_at','starts_at','ends_at'];
const fail=message=>new Error(message);
export function verifiedEntityKeys(catalog){return new Set(catalog.entries.filter(e=>e.verification==='verified').map(e=>e.key));}
export async function readPublicState(origin,paths,{fetcher=fetch}={}){
  const result=[];
  for(const path of paths){
    let response;for(let attempt=0;attempt<3;attempt++)try{response=await fetcher(origin+path,{redirect:'manual',signal:AbortSignal.timeout(15000)});break;}catch{if(attempt===2)throw fail('Guest verification failed at '+path);}
    if(response.status!==200&&!(path.startsWith('/huong-dan/')&&response.status===404))throw fail('Guest verification returned HTTP '+response.status+' at '+path);
    result.push({path,status:response.status,sha256:createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex')});
  }
  return result;
}
export function validateGuideBundle(bundle,{entityKeys}={}){
  if(!bundle||bundle.version!==1||bundle.status!=='draft'||typeof bundle.appliesTo!=='string'||!bundle.appliesTo||!Array.isArray(bundle.guides)||bundle.guides.length!==8||Object.keys(bundle).some(k=>!['version','status','appliesTo','guides'].includes(k)))throw fail('Expected the approved eight-guide draft bundle');
  const slugs=new Set();
  for(const g of bundle.guides){
    if(!g||Object.keys(g).some(k=>!['slug','title','excerpt','content','sources','entityKeys'].includes(k))||typeof g.slug!=='string'||g.slug.length>120||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug)||slugs.has(g.slug))throw fail('Invalid or duplicate guide slug');slugs.add(g.slug);
    for(const [key,max] of [['title',180],['excerpt',500],['content',100000]])if(typeof g[key]!=='string'||!g[key].trim()||g[key].length>max)throw fail('Invalid guide '+key);
    if(!Array.isArray(g.sources)||!g.sources.length||g.sources.some(p=>typeof p!=='string'||! /^(src\/game|backend\/src|portal\/(src|public))\/[a-zA-Z0-9/_.,-]+$/.test(p)||p.split('/').includes('..')))throw fail('Invalid guide source');
    if(!Array.isArray(g.entityKeys)||g.entityKeys.some(k=>!entityKeys?.has(k)))throw fail('Unknown wiki entity');
  }
}
function compareValue(post,key){const value=String(post[key]||'');if(key!=='published_at'||!value)return value;const date=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return Number.isNaN(date.getTime())?value:date.toISOString().slice(0,19);}
function samePost(a,b){return fields.every(k=>compareValue(a,k)===compareValue(b,k))&&JSON.stringify([...(a.entityKeys||[])].sort())===JSON.stringify([...(b.entityKeys||[])].sort());}
export async function planGuideImport(bundle,client,options){
  validateGuideBundle(bundle,options);const plan=[];
  for(const guide of bundle.guides){
    const existing=await client.find(guide.slug);
    if(existing&&(existing.post.type!=='guide'||!Number.isSafeInteger(existing.id)||!Number.isSafeInteger(existing.revision)))throw fail('Existing article type or version conflicts with '+guide.slug);
    const post={...Object.fromEntries(fields.map(k=>[k,String(existing?.post[k]||'')])),type:'guide',slug:guide.slug,title:guide.title,excerpt:guide.excerpt,content:guide.content,status:'draft',entityKeys:[...new Set([...(existing?.post.entityKeys||[]),...guide.entityKeys])]};
    if(!post.published_at)post.published_at=options?.now||new Date().toISOString();
    const date=new Date(post.published_at.includes('T')?post.published_at:post.published_at.replace(' ','T')+'Z');
    if(Number.isNaN(date.getTime()))throw fail('Invalid publication time for '+guide.slug);post.published_at=date.toISOString();
    const equal=existing&&samePost(existing.post,post);
    if(existing?.post.status==='draft'&&!equal)throw fail('An existing draft needs manual review: '+guide.slug);
    plan.push({slug:guide.slug,action:equal?'skip':existing?'update':'create',publicStatus:existing?.publicStatus||'draft',body:{...post,...(existing?{id:existing.id}:{}),expectedRevision:existing?.revision||0}});
  }
  return plan;
}
export async function applyGuideImport(plan,client){
  if(!Array.isArray(plan)||plan.some(x=>x.body?.status!=='draft'||!['skip','create','update'].includes(x.action)))throw fail('Only draft imports are permitted');
  const results=[];
  for(const item of plan){
    if(item.action==='skip'){results.push({slug:item.slug,action:'skip',id:item.body.id,revision:item.body.expectedRevision});continue;}
    const saved=await client.write(item.body);
    if(!Number.isSafeInteger(saved.id)||saved.revision!==item.body.expectedRevision+1)throw fail('Unexpected saved revision for '+item.slug);
    const actual=await client.read(saved.id);
    if(actual.revision!==saved.revision||actual.publicStatus!==item.publicStatus||!samePost(actual.post,item.body))throw fail('Draft verification failed for '+item.slug);
    results.push({slug:item.slug,action:item.action,id:saved.id,revision:saved.revision});
  }
  return results;
}
export function createCMSClient(origin,credentials,{fetcher=fetch}={}){
  const url=new URL(origin),local=['127.0.0.1','localhost'].includes(url.hostname);
  if(url.origin!==origin||url.username||url.password||!['http:','https:'].includes(url.protocol)||(!local&&(url.protocol!=='https:'||url.port||!['vltk-web.khoa-vnd92.workers.dev','vltk-web-portal-staging.khoa-vnd92.workers.dev'].includes(url.hostname))))throw fail('Unsupported CMS origin');
  if(!credentials||typeof credentials.username!=='string'||typeof credentials.password!=='string')throw fail('CMS credentials required');
  let cookie='';
  async function request(path,body){
    const write=body!==undefined;let response;
    for(let attempt=0;attempt<(write?1:3);attempt++)try{
      response=await fetcher(origin+path,{method:write?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),headers:{...(cookie?{Cookie:cookie}:{}),...(write?{'Content-Type':'application/json',Origin:origin}:{})},...(write?{body:JSON.stringify(body)}:{})});break;
    }catch{if(write||attempt===2)throw fail('CMS network failure at '+path.split('?')[0]);}
    if(!response.ok)throw fail('CMS HTTP '+response.status+' at '+path.split('?')[0]);
    let data;try{data=await response.json();}catch{throw fail('Invalid CMS JSON at '+path.split('?')[0]);}
    return {data,response};
  }
  const read=async id=>(await request('/api/portal/admin/posts?id='+id)).data.data;
  return {
    login:async()=>{const {response,data}=await request('/api/dang-nhap',{ten:credentials.username,mk:credentials.password});if(data.admin)throw fail('Use a content editor, not a game administrator');const value=response.headers.get('set-cookie')?.split(';')[0];if(!/^phien=[A-Za-z0-9_.-]+$/.test(value||''))throw fail('CMS login did not return a session');cookie=value;},
    logout:async()=>{try{await request('/api/dang-xuat',{});}finally{cookie='';}},
    read,write:async body=>(await request('/api/portal/admin/posts',body)).data,
    find:async slug=>{
      const found=[],seen=new Set();let pages=1;
      for(let page=1;page<=pages;page++){
        const {data:result}=await request('/api/portal/admin/posts?q='+encodeURIComponent(slug)+'&page='+page);
        if(!Array.isArray(result.data)||!Number.isSafeInteger(result.pagination?.pages)||result.pagination.pages<1||result.pagination.pages>100)throw fail('Invalid CMS pagination');pages=result.pagination.pages;
        for(const row of result.data){if(!Number.isSafeInteger(row.id)||seen.has(row.id))throw fail('Invalid CMS article list');seen.add(row.id);const item=await read(row.id);if(item?.post?.slug===slug)found.push(item);}
      }
      if(found.length>1)throw fail('Ambiguous draft slug: '+slug);return found[0]||null;
    }
  };
}
