import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
import {searchCatalog} from '../../backend/src/wiki/search.js';
import {readSchedule,toPublicSchedule} from '../../backend/src/wiki/public-schedule.js';
import {groups,entryUrl,wikiHome,wikiResults,renderWikiEntry,wikiSchedule,searchForm} from './wiki-view.js';
import {shell,esc} from './view.js';
import {cmsEnabled} from './cms-policy.js';
export const wikiEnabled=env=>env.PORTAL_WIKI_ENABLED==='1';
export const wikiUrls=()=>[...Object.entries(groups).filter(([kind])=>wikiCatalog.entries.some(e=>e.kind===kind)).map(([,g])=>({loc:'/wiki/'+g.slug+'/',lastmod:''})),...wikiCatalog.entries.map(e=>({loc:entryUrl(e),lastmod:e.verifiedAt}))];

export async function wikiRoute(request,env,ctx,render=null) {
  const url=new URL(request.url),path=url.pathname;
  if(!wikiEnabled(env))return new Response('Không tìm thấy',{status:404,headers:{'Cache-Control':'no-store'}});
  const api=path.startsWith('/api/');
  const headers={'Cache-Control':api?'public, max-age=30':'no-store'};
  const respond=(title,body,status=200,meta={})=>render?render(title,body,status,meta.description||'Tra cứu dữ liệu Huyền Thiết Khai Phong',meta):shell({title,body,status,path,origin:url.origin,wikiEnabled:true,...meta});
  let response;
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD','Cache-Control':'no-store'}});
  try {
    // Decode once solely to reject malformed percent escapes before matching routes.
    decodeURIComponent(path);
    if(path==='/api/portal/wiki/search'){
      const options=params(url),result=searchCatalog(wikiCatalog,options);
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({version:wikiCatalog.dataVersion,...options})));
      const etag='"'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')+'"';
      const condition=request.headers.get('If-None-Match');
      // GET/HEAD use weak comparison, including validators rewritten by compression.
      const notModified=condition?.trim()==='*'||condition?.split(',').some(tag=>tag.trim()===etag||tag.trim()==='W/'+etag);
      response=notModified?new Response(null,{status:304,headers:{...headers,ETag:etag}}):Response.json(result,{headers:{...headers,ETag:etag}});
    } else if(path==='/api/portal/activities'){
      const result=toPublicSchedule(await readSchedule(env));
      response=Response.json(result,{status:result.source==='unavailable'?503:200,headers:{'Cache-Control':result.source==='unavailable'?'no-store':headers['Cache-Control']}});
    } else if(path==='/wiki')response=new Response(null,{status:301,headers:{Location:'/wiki/'+url.search,'Cache-Control':'no-store'}});
    else if(path==='/wiki/')response=respond('Wiki',wikiHome(wikiCatalog),200,{description:'Tra cứu dữ liệu Huyền Thiết Khai Phong đã đối chiếu với bản web. Tìm theo tên, xem thông số và đọc cẩm nang liên quan.'});
    else if(path==='/wiki/hoat-dong/')response=respond('Lịch hoạt động',wikiSchedule(await readSchedule(env)),200,{description:'Xem giờ bắt đầu hoạt động theo lịch máy chủ Huyền Thiết Khai Phong, nguồn lịch và thông báo khi dữ liệu chưa khả dụng.'});
    else if(path==='/wiki/tim-kiem/')response=respond('Tìm kiếm wiki',wikiResults(searchCatalog(wikiCatalog,params(url)),params(url)),200,{noindex:true});
    else {
      const parts=path.split('/').filter(Boolean),kind=Object.keys(groups).find(k=>groups[k].slug===parts[1]);
      if(kind&&parts.length===2&&path.endsWith('/')){
        const page=Number(url.searchParams.get('page')??1),result=searchCatalog(wikiCatalog,{kind,page}),status=result.items.length?200:404;
        response=respond(groups[kind].name+(page>1?' · Trang '+page:''),wikiResults(result,{kind,browse:true}),status,{canonicalPath:path+(page>1?'?page='+page:''),description:`Danh sách ${groups[kind].name.toLowerCase()} đã đối chiếu với bản web Huyền Thiết Khai Phong.${page>1?' Trang '+page+'.':''} Xem thông số, ghi chú sử dụng và ngày xác minh.`});
      }
      else {
        const sourceId=parts[2]?decodeURIComponent(parts[2]):'';
        const entry=kind&&parts.length===4?wikiCatalog.entries.find(e=>e.kind===kind&&e.sourceId===sourceId):null;
        if(entry&&path!==entryUrl(entry))response=new Response(null,{status:301,headers:{Location:entryUrl(entry),'Cache-Control':'no-store'}});
        else if(entry){
          const related=entry.relations.map(r=>wikiCatalog.entries.find(e=>e.key===r.targetKey)).filter(Boolean);
          const guides=cmsEnabled(env)?(await env.DB.prepare("SELECT p.type,p.slug,p.title FROM portal_posts p JOIN portal_post_entities e ON e.post_id=p.id WHERE e.entity_key=? AND p.type='guide' AND p.status='published' AND p.published_at<=datetime('now') ORDER BY p.updated_at DESC,p.id DESC LIMIT 6").bind(entry.key).all()).results:[];
          response=respond(entry.name,renderWikiEntry(entry,related,wikiCatalog.dataVersion,guides),200,{description:entry.name+'. '+entry.summary,jsonld:{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Wiki',item:url.origin+'/wiki/'},{'@type':'ListItem',position:2,name:entry.name,item:url.origin+entryUrl(entry)}]}});
        }
        else response=api?Response.json({error:'Không tìm thấy'},{status:404,headers:{'Cache-Control':'no-store'}}):respond('Không tìm thấy',`<section class="wiki-page"><h1>Chưa tìm thấy mục này</h1><a href="/wiki/">Về wiki</a>${searchForm()}</section>`,404);
      }
    }
  } catch(e) {
    const status=e.status===400||e instanceof URIError?400:503;
    const message=status===400?'Tìm kiếm hoặc đường dẫn chưa hợp lệ.':'Tra cứu tạm thời không khả dụng. Vui lòng thử lại.';
    response=api?Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}}):respond('Tra cứu',`<section class="wiki-page"><h1>${esc(message)}</h1>${searchForm()}</section>`,status);
  }
  return request.method==='HEAD'?new Response(null,{status:response.status,headers:response.headers}):response;
}
function params(url){
  const slug=url.searchParams.get('nhom')||'';
  const kind=slug?Object.keys(groups).find(k=>groups[k].slug===slug):'';
  if(slug&&!kind)throw Object.assign(new Error('Tìm kiếm chưa hợp lệ'),{status:400});
  return {q:url.searchParams.get('q')||'',kind,page:Number(url.searchParams.get('page')??'1')};
}
