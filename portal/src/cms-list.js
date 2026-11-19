const fail=()=>Object.assign(new Error('Trang hoặc từ khóa chưa hợp lệ'),{status:400});
function pageNumber(page){if(!Number.isSafeInteger(page)||page<1||page>100000)throw fail();return page;}
const pagination=(total,page,pageSize)=>({total,page,pageSize,pages:Math.max(1,Math.ceil(total/pageSize))});
export async function listPostPage(env,{page=1,q=''}={}){
  pageNumber(page);if(typeof q!=='string'||q.length>120)throw fail();q=q.trim();
  const size=25;
  const join=" FROM portal_posts p LEFT JOIN portal_post_state s ON s.post_id=p.id LEFT JOIN portal_post_revisions r ON r.post_id=p.id AND r.revision=s.revision";
  const filter=q?" WHERE (COALESCE(json_extract(r.snapshot,'$.title'),p.title) LIKE ? ESCAPE '\\' OR COALESCE(json_extract(r.snapshot,'$.slug'),p.slug) LIKE ? ESCAPE '\\')":'';
  const escape=s=>s.replace(/[\\%_]/g,c=>'\\'+c);
  const normalized=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const bindings=q?['%'+escape(q)+'%',normalized?'%'+escape(normalized)+'%':'']:[];
  const total=await env.DB.prepare('SELECT COUNT(*) AS n'+join+filter).bind(...bindings).first();
  const items=await env.DB.prepare("SELECT p.id,COALESCE(json_extract(r.snapshot,'$.title'),p.title) AS title,p.status,COALESCE(s.revision,0) AS revision"+join+filter+" ORDER BY COALESCE(r.created_at,p.updated_at) DESC,p.id DESC LIMIT ? OFFSET ?").bind(...bindings,size,(page-1)*size).all();
  return {items:items.results,pagination:pagination(total.n,page,size),q};
}
export async function listRevisionPage(env,id,{page=1}={}){
  pageNumber(page);if(!Number.isSafeInteger(id)||id<1)throw fail();
  const size=20;
  const total=await env.DB.prepare('SELECT COUNT(*) AS n FROM portal_post_revisions WHERE post_id=?').bind(id).first();
  const items=await env.DB.prepare("SELECT revision,actor_id,created_at,json_extract(snapshot,'$.title') AS title,json_extract(snapshot,'$.status') AS status FROM portal_post_revisions WHERE post_id=? ORDER BY revision DESC LIMIT ? OFFSET ?").bind(id,size,(page-1)*size).all();
  return {items:items.results,pagination:pagination(total.n,page,size)};
}
