import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
import {entryUrl,groups} from './wiki-view.js';
import {CSS_V,JS_V} from './asset-version.js';
const RENDER_VERSION='2026-11-18-portal-c5';
const wikiPages=new Set(['/wiki/',...Object.values(groups).map(g=>'/wiki/'+g.slug+'/'),...wikiCatalog.entries.map(entryUrl)]);
const publicPage=path=>path!=='/wiki/hoat-dong/'&&(wikiPages.has(path)||/^\/(?:tin-tuc|su-kien|huong-dan)\/(?:[a-z0-9-]+\/)?$/.test(path));
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
export async function htmlCacheKey({origin,path,dataVersion,state,variant}){
  return origin+'/.portal-html-cache/'+await digest(JSON.stringify({path,dataVersion,state,variant,render:RENDER_VERSION,css:CSS_V,js:JS_V}));
}
const stateQuery=`SELECT
  (SELECT COALESCE(MAX(id),0) FROM portal_post_revisions) revision,
  (SELECT value FROM portal_settings WHERE key='site') settings,
  (SELECT json_group_array(json_object('id',id,'type',type,'slug',slug,'published',published_at))
   FROM (SELECT id,type,slug,published_at FROM portal_posts WHERE status='published' AND published_at<=datetime('now') ORDER BY id)) public`;
const html=response=>response?.headers.get('Content-Type')?.includes('text/html');
function output(response,request,label){
  if(!response)return response;
  const headers=new Headers(response.headers);
  if(html(response)){
    headers.set('Cache-Control',request.headers.has('Cookie')||request.headers.has('Authorization')?'private, no-store':'no-store');
    headers.set('Vary',[...new Set((headers.get('Vary')||'').split(',').map(s=>s.trim()).filter(Boolean).concat(['Cookie','Authorization']))].join(', '));
    headers.set('X-Portal-Cache',label);
  }
  return new Response(request.method==='HEAD'?null:response.body,{status:response.status,statusText:response.statusText,headers});
}
function conditional(response,request,label){
  const result=output(response,request,label),etag=result.headers.get('ETag'),condition=request.headers.get('If-None-Match');
  if(etag&&condition&&(condition.trim()==='*'||condition.split(',').some(t=>t.trim()===etag||t.trim()==='W/'+etag))){const headers=new Headers(result.headers);headers.delete('Content-Length');return new Response(null,{status:304,headers});}
  return result;
}
export async function publicHtml(request,env,ctx,render){
  const url=new URL(request.url),personal=request.headers.has('Cookie')||request.headers.has('Authorization');
  const allowed=env.PORTAL_HTML_CACHE_ENABLED==='1'&&env.PORTAL_CMS_V2_ENABLED==='1'&&['GET','HEAD'].includes(request.method)&&!personal&&!url.search&&publicPage(url.pathname)&&(!url.pathname.startsWith('/wiki/')||env.PORTAL_WIKI_ENABLED==='1');
  if(!allowed)return output(await render(request),request,'BYPASS');
  const bypass=/no-cache|no-store|max-age\s*=\s*0/i.test(request.headers.get('Cache-Control')||'')||request.headers.has('Pragma');
  let cache=!bypass&&typeof caches!=='undefined'?caches.default:null,key,label=cache?'MISS':'BYPASS';
  if(cache)try{
    const state=await env.DB.prepare(stateQuery).first();
    if(!Number.isSafeInteger(state?.revision)||typeof state.public!=='string'||state.settings!==null&&typeof state.settings!=='string')throw Error('Invalid public revision state');
    key=new Request(await htmlCacheKey({origin:url.origin,path:url.pathname,dataVersion:wikiCatalog.dataVersion,state,variant:[env.PORTAL_V2_ENABLED,env.PORTAL_WIKI_ENABLED,env.PORTAL_CMS_V2_ENABLED]}));
    const hit=await cache.match(key);
    if(hit&&hit.status===200&&html(hit)&&!hit.headers.has('Set-Cookie'))return conditional(hit,request,'HIT');
  }catch{console.warn('Portal HTML cache unavailable');cache=null;label='BYPASS';}
  // Render GET on a cold HEAD so its validator always describes the complete representation.
  const response=await render(request.method==='HEAD'?new Request(request,{method:'GET'}):request);
  if(!html(response)||response.status!==200||response.headers.has('Set-Cookie')||/private/i.test(response.headers.get('Cache-Control')||'')||response.headers.get('Vary')?.split(',').some(s=>s.trim()==='*')||/noindex/i.test(response.headers.get('X-Robots-Tag')||''))return output(response,request,'BYPASS');
  const text=await response.clone().text();
  if(/<meta\b[^>]*\bcontent=["'][^"']*noindex/i.test(text))return output(response,request,'BYPASS');
  const headers=new Headers(response.headers);headers.set('ETag','"'+await digest(text)+'"');
  const complete=new Response(response.body,{status:200,headers});
  if(cache&&request.method==='GET'){
    const copy=complete.clone(),cacheHeaders=new Headers(copy.headers);cacheHeaders.set('Cache-Control','public, max-age=60');
    const task=Promise.resolve().then(()=>cache.put(key,new Response(copy.body,{status:200,headers:cacheHeaders}))).catch(()=>console.warn('Portal HTML cache write unavailable'));
    if(ctx?.waitUntil)ctx.waitUntil(task);else await task;
  }
  return conditional(complete,request,label);
}
