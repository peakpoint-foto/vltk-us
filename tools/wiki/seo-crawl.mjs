// Executed in an isolated browser page by the caller. DOMParser does not run scripts.
export function parseSeoDocument({text,mime='text/html'}){
  const doc=new DOMParser().parseFromString(text,mime);
  if(mime==='application/xml')return {valid:!doc.querySelector('parsererror')&&doc.documentElement.localName==='urlset'&&doc.documentElement.namespaceURI==='http://www.sitemaps.org/schemas/sitemap/0.9',urls:[...doc.querySelectorAll('url')].map(node=>({loc:node.querySelector('loc')?.textContent?.trim(),lastmod:node.querySelector('lastmod')?.textContent?.trim()}))};
  return {title:doc.title.trim(),descriptions:[...doc.querySelectorAll('meta[name="description"]')].map(n=>n.content.trim()),canonicals:[...doc.querySelectorAll('link[rel~="canonical"]')].map(n=>n.getAttribute('href')),robots:[...doc.querySelectorAll('meta[name="robots"]')].map(n=>n.content),h1:[...doc.querySelectorAll('h1')].map(n=>n.getAttribute('aria-label')?.trim()||n.textContent.trim()||[...n.querySelectorAll('img[alt]')].map(i=>i.alt.trim()).filter(Boolean).join(' ')),ids:[...doc.querySelectorAll('[id]')].map(n=>n.id),base:doc.querySelector('base[href]')?.getAttribute('href'),links:[...doc.querySelectorAll('a[href]')].map(n=>n.getAttribute('href')),jsonld:[...doc.querySelectorAll('script[type="application/ld+json"]')].map(n=>{try{return {value:JSON.parse(n.textContent)};}catch{return {invalid:true};}})};
}
export function publicPortalUrl(input,origin){
  let url;try{url=new URL(input);}catch{return false;}
  if(url.origin!==origin||url.username||url.password)return false;
  if(!/^\/(?:$|(?:tin-tuc|su-kien|huong-dan)\/(?:[a-z0-9-]+\/)?$|wiki\/(?:[^/?#]+\/)*$|(?:dieu-khoan|chinh-sach)\/$)/.test(url.pathname)||url.pathname.startsWith('/wiki/tim-kiem/'))return false;
  if([...url.searchParams.keys()].some(k=>!['page','q'].includes(k))||url.searchParams.get('q'))return false;
  const p=url.searchParams.get('page');return p===null||Number.isSafeInteger(Number(p))&&Number(p)>=1&&Number(p)<=100000;
}
export function expectedCanonical(input){
  const url=new URL(input),page=Number(url.searchParams.get('page'));url.hash='';url.search='';
  if(page>1&&/^\/(?:tin-tuc|su-kien|huong-dan)\/$|^\/wiki\/[^/]+\/$/.test(url.pathname))url.search='?page='+page;
  return url.href;
}
const temporary=url=>/^\/(dieu-khoan|chinh-sach)\/$/.test(new URL(url).pathname);
const flatLd=records=>records.flatMap(r=>r.value?Array.isArray(r.value)?r.value:r.value['@graph']||[r.value]:[]);
export async function crawlPortal({origin,parse,fetcher=fetch,staging=false,limit=250}){
  if(new URL(origin).origin!==origin||!Number.isSafeInteger(limit)||limit<1||limit>1000)throw Error('Invalid crawl configuration');
  const result={complete:false,ok:false,origin,staging,limit,sitemapUrls:[],pages:[],redirects:[],issues:[],excludedLinks:0};let readFailed=false;
  const issue=(kind,url,extra={})=>result.issues.push({kind,url,...extra});
  async function read(url){
    for(let attempt=0;attempt<3;attempt++)try{const response=await fetcher(url,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000)}),text=await response.text();if(text.length>2*1024*1024)throw Error('Oversized audit response');return {response,text};}catch{if(attempt===2){readFailed=true;issue('fetch-failed',url);return null;}}
  }
  const robots=await read(origin+'/robots.txt'),map=await read(origin+'/sitemap.xml');
  if(!robots||!map)return result;
  if(robots.response.status!==200){issue('robots-status',origin+'/robots.txt',{status:robots.response.status});return result;}
  if(!robots.text.split(/\r?\n/).some(line=>line.trim()==='Sitemap: '+origin+'/sitemap.xml'))issue('robots-sitemap',origin+'/robots.txt');
  if(map.response.status!==200){issue('sitemap-status',origin+'/sitemap.xml',{status:map.response.status});return result;}
  let sitemap;try{sitemap=await parse(map.text,'application/xml');}catch{issue('sitemap-parse',origin+'/sitemap.xml');return result;}
  if(!sitemap.valid||!sitemap.urls.length){issue('sitemap-invalid',origin+'/sitemap.xml');return result;}
  const seeds=new Set(),queue=[];
  for(const {loc,lastmod} of sitemap.urls){
    if(!publicPortalUrl(loc,origin)||temporary(loc)||new URL(loc).hash||expectedCanonical(loc)!==loc){issue('sitemap-url',loc||origin+'/sitemap.xml');continue;}
    if(seeds.has(loc))issue('sitemap-duplicate',loc);else{seeds.add(loc);queue.push(loc);result.sitemapUrls.push(loc);}
    if(lastmod&&(!/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(lastmod)||Number.isNaN(new Date(lastmod).getTime())))issue('sitemap-lastmod',loc);
  }
  // Current portal robots uses literal prefix rules, with no wildcard/Allow directives.
  const disallows=robots.text.split(/\r?\n/).map(line=>line.match(/^\s*Disallow:\s*(\/[^\s]*)\s*$/i)?.[1]).filter(Boolean);
  const seen=new Set(),documents=new Map(),fragments=[];
  while(queue.length&&seen.size<limit){
    const initial=queue.shift();if(seen.has(initial))continue;seen.add(initial);
    let url=initial,record=null;const chain=new Set();
    for(let hops=0;hops<=2;hops++){
      if(chain.has(url)){issue('redirect-loop',initial);break;}chain.add(url);
      record=await read(url);if(!record)break;
      if(record.response.status>=300&&record.response.status<400){
        const location=record.response.headers.get('Location');let next;try{next=new URL(location,url);}catch{issue('redirect-location',url);record=null;break;}
        if(!location||!publicPortalUrl(next.href,origin)){issue('redirect-outside-scope',url);record=null;break;}
        next.hash='';result.redirects.push({from:url,to:next.href,status:record.response.status});
        if(seeds.has(initial))issue('sitemap-redirect',initial);
        if(hops===2){issue('redirect-limit',initial);record=null;break;}url=next.href;record=null;continue;
      }
      break;
    }
    if(!record)continue;
    const status=record.response.status;
    if(status!==200){issue('http-status',url,{status});result.pages.push({url,status});continue;}
    if(!record.response.headers.get('Content-Type')?.toLowerCase().includes('text/html')){issue('html-mime',url);continue;}
    let doc;try{doc=await parse(record.text,'text/html');}catch{readFailed=true;issue('html-parse',url);continue;}
    const headerRobots=record.response.headers.get('X-Robots-Tag')||'',noindex=doc.robots.some(v=>/\bnoindex\b/i.test(v)),indexable=!temporary(url)&&!noindex;
    if(staging&&!/\bnoindex\b/i.test(headerRobots))issue('staging-indexable',url);
    if(!temporary(url)&&(noindex||!staging&&/\bnoindex\b/i.test(headerRobots)))issue('noindex',url);
    if(temporary(url)&&!noindex)issue('temporary-indexable',url);
    if(indexable&&disallows.some(p=>new URL(url).pathname.startsWith(p)))issue('robots-blocked',url);
    const canonical=doc.canonicals[0],expected=expectedCanonical(url);
    if(doc.canonicals.length!==1||canonical!==expected)issue('canonical',url,{actual:canonical||null,expected});
    if(doc.h1.length!==1||!doc.h1[0])issue('heading',url);
    if(!doc.title)issue('title',url);
    if(doc.descriptions.length!==1||!doc.descriptions[0])issue('description',url);
    if(doc.base)issue('base-url',url);
    if(doc.jsonld.some(r=>r.invalid||!r.value||typeof r.value!=='object'||Array.isArray(r.value)&&(!r.value.length||r.value.some(n=>!n||typeof n!=='object'||Array.isArray(n)))))issue('jsonld',url);
    const nodes=flatLd(doc.jsonld);
    if(/^\/(tin-tuc|su-kien|huong-dan)\/[^/]+\/$/.test(new URL(url).pathname)){
      const expectedType=new URL(url).pathname.startsWith('/tin-tuc/')?'NewsArticle':'Article',article=nodes.find(n=>n?.['@type']===expectedType);
      if(!article||article.mainEntityOfPage!==expected||article.headline!==doc.h1[0])issue('article-schema',url);
      for(const key of ['datePublished','dateModified'])if(article?.[key]&&(!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(article[key])||Number.isNaN(new Date(article[key]).getTime())))issue('article-date',url,{field:key});
    }
    const summary={url,status,title:doc.title,description:doc.descriptions[0],canonical,indexable,metaNoindex:noindex,headerNoindex:/\bnoindex\b/i.test(headerRobots),jsonldTypes:nodes.map(n=>n?.['@type']).filter(Boolean)};
    result.pages.push(summary);documents.set(url,{...doc,summary});
    for(const href of doc.links){
      let next;try{next=new URL(href,url);}catch{issue('invalid-link',url);continue;}
      if(!publicPortalUrl(next.href,origin)){result.excludedLinks++;continue;}
      const hash=next.hash;next.hash='';if(hash)fragments.push({from:url,to:next.href,hash});if(!seen.has(next.href))queue.push(next.href);
    }
  }
  if(queue.some(url=>!seen.has(url)))issue('crawl-limit',origin);
  for(const {from,to,hash} of fragments){let id;try{id=decodeURIComponent(hash.slice(1));}catch{issue('fragment',from,{target:to});continue;}if(!documents.get(to)?.ids.includes(id))issue('fragment',from,{target:to,fragment:hash});}
  for(const key of ['title','description']){
    const groups=new Map();for(const p of result.pages.filter(p=>p.indexable)){if(!p[key]||!p.canonical)continue;const group=groups.get(p[key])||new Set();group.add(p.canonical);groups.set(p[key],group);}
    for(const urls of groups.values())if(urls.size>1)issue('duplicate-'+key,origin,{urls:[...urls]});
  }
  result.complete=!readFailed&&!queue.some(url=>!seen.has(url));result.ok=result.complete&&!result.issues.length;return result;
}
