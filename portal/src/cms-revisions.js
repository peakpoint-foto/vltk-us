import {requireContent,canPublish} from './cms-policy.js';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
const COLUMNS=['type','title','slug','excerpt','content','image','seo_title','seo_description','og_image','status','published_at','starts_at','ends_at'];
const entityKeys=new Set(wikiCatalog.entries.map(e=>e.key));
const fail=(status,message)=>Object.assign(new Error(message),{status});
const positive=value=>Number.isSafeInteger(value)&&value>0;

export async function readEditable(env,id) {
  if(!positive(id))throw fail(400,'Mã bài chưa hợp lệ');
  const row=await env.DB.prepare('SELECT * FROM portal_posts WHERE id=?').bind(id).first();
  if(!row)throw fail(404,'Không tìm thấy bài');
  const head=await env.DB.prepare('SELECT revision FROM portal_post_state WHERE post_id=?').bind(id).first();
  const latest=head?await env.DB.prepare('SELECT snapshot FROM portal_post_revisions WHERE post_id=? AND revision=?').bind(id,head.revision).first():null;
  return {id,revision:head?.revision||0,post:latest?JSON.parse(latest.snapshot):{...Object.fromEntries(COLUMNS.map(key=>[key,row[key]||''])),entityKeys:[]},publicStatus:row.status};
}
export async function listRevisions(env,id) {
  if(!positive(id))throw fail(400,'Mã bài chưa hợp lệ');
  return (await env.DB.prepare('SELECT revision,actor_id,created_at,json_extract(snapshot,\'$.title\') AS title,json_extract(snapshot,\'$.status\') AS status FROM portal_post_revisions WHERE post_id=? ORDER BY revision DESC LIMIT 100').bind(id).all()).results;
}

export async function saveRevision(env,user,{id=null,expectedRevision,post}) {
  await requireContent(env,user);
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||id!==null&&!positive(id))throw fail(400,'Cần phiên bản bài đang sửa');
  if(!post||!['draft','published','hidden'].includes(post.status))throw fail(400,'Trạng thái chưa hợp lệ');
  if(post.status!=='draft'&&!canPublish(user))throw fail(403,'Chỉ quản trị viên được xuất bản hoặc ẩn bài');
  const keys=post.entityKeys||[];
  if(!Array.isArray(keys)||keys.length>50||keys.some(key=>!entityKeys.has(key)))throw fail(400,'Mục wiki liên kết chưa hợp lệ');
  const snapshot={...Object.fromEntries(COLUMNS.map(key=>[key,String(post[key]||'')])),entityKeys:[...new Set(keys)]};
  const token=crypto.randomUUID(),queries=[];
  if(id===null){
    if(expectedRevision!==0)throw fail(400,'Bài mới phải bắt đầu từ phiên bản 0');
    queries.push(env.DB.prepare(`INSERT INTO portal_posts (${COLUMNS.join(',')},author_id) VALUES (${COLUMNS.map(()=>'?').join(',')},?)`).bind(...COLUMNS.map(key=>key==='status'?'draft':snapshot[key]),user.id));
    queries.push(env.DB.prepare('INSERT INTO portal_post_state(post_id,revision,token) SELECT id,1,? FROM portal_posts WHERE slug=?').bind(token,snapshot.slug));
  } else {
    if(!(await env.DB.prepare('SELECT id FROM portal_posts WHERE id=?').bind(id).first()))throw fail(404,'Không tìm thấy bài');
    queries.push(env.DB.prepare(`INSERT INTO portal_post_state(post_id,revision,token)
      SELECT id,1,? FROM portal_posts WHERE id=? AND (?=0 OR EXISTS(SELECT 1 FROM portal_post_state s WHERE s.post_id=portal_posts.id))
      ON CONFLICT(post_id) DO UPDATE SET revision=portal_post_state.revision+1,token=excluded.token WHERE portal_post_state.revision=?`).bind(token,id,expectedRevision,expectedRevision));
    // Preserve pre-CMS content inside the same transaction before the first change.
    const baselineFields=COLUMNS.map(key=>`'${key}',p.${key}`).join(',');
    queries.push(env.DB.prepare(`INSERT INTO portal_post_revisions(post_id,revision,snapshot,actor_id,token)
      SELECT p.id,0,json_object(${baselineFields},'entityKeys',json((SELECT json_group_array(entity_key) FROM portal_post_entities WHERE post_id=p.id))),p.author_id,'baseline:'||p.id
      FROM portal_posts p JOIN portal_post_state s ON s.post_id=p.id
      WHERE s.token=? AND s.revision=1 AND NOT EXISTS(SELECT 1 FROM portal_post_revisions r WHERE r.post_id=p.id AND r.revision=0)`).bind(token));
  }
  queries.push(env.DB.prepare('INSERT INTO portal_post_revisions(post_id,revision,snapshot,actor_id,token) SELECT post_id,revision,?,?,token FROM portal_post_state WHERE token=?').bind(JSON.stringify(snapshot),user.id,token));
  queries.push(env.DB.prepare(`UPDATE portal_posts SET ${COLUMNS.map(key=>key+'=?').join(',')},updated_at=CURRENT_TIMESTAMP
    WHERE id=(SELECT post_id FROM portal_post_state WHERE token=?) AND (status='draft' OR ? IN ('published','hidden'))`).bind(...COLUMNS.map(key=>snapshot[key]),token,snapshot.status));
  if(snapshot.status!=='draft'){
    queries.push(env.DB.prepare('DELETE FROM portal_post_entities WHERE post_id=(SELECT post_id FROM portal_post_state WHERE token=?)').bind(token));
    if(snapshot.status==='published')for(const key of snapshot.entityKeys)queries.push(env.DB.prepare('INSERT INTO portal_post_entities(post_id,entity_key) SELECT post_id,? FROM portal_post_state WHERE token=?').bind(key,token));
  }
  queries.push(env.DB.prepare("INSERT INTO portal_audit(user_id,action,target) SELECT ?,'post.revision',CAST(post_id AS TEXT)||':'||revision FROM portal_post_state WHERE token=?").bind(user.id,token));
  try {await env.DB.batch(queries);}
  catch(e){if(/UNIQUE constraint/i.test(e.message))throw fail(409,'Đường dẫn hoặc phiên bản đã tồn tại. Tải lại bài trước khi lưu.');throw e;}
  const saved=await env.DB.prepare('SELECT post_id AS id,revision FROM portal_post_revisions WHERE token=?').bind(token).first();
  if(!saved)throw fail(409,'Bài vừa được sửa. Tải lại phiên bản mới trước khi lưu.');
  return saved;
}

export async function restoreRevision(env,user,{id,revision,expectedRevision,publish=false}) {
  await requireContent(env,user);
  if(typeof publish!=='boolean')throw fail(400,'Thao tác xuất bản chưa hợp lệ');
  if(!positive(id)||!Number.isSafeInteger(revision)||revision<0)throw fail(400,'Phiên bản chưa hợp lệ');
  const target=await env.DB.prepare('SELECT snapshot FROM portal_post_revisions WHERE post_id=? AND revision=?').bind(id,revision).first();
  if(!target)throw fail(404,'Không tìm thấy phiên bản');
  const post={...JSON.parse(target.snapshot),status:publish?'published':'draft'};
  return saveRevision(env,user,{id,expectedRevision,post});
}

export async function setEditorRole(env,user,targetId,role) {
  if(!canPublish(user))throw fail(403,'Chỉ quản trị viên được cấp quyền');
  if(!positive(targetId)||!['editor','none'].includes(role))throw fail(400,'Quyền chưa hợp lệ');
  const target=await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(targetId).first();
  if(!target)throw fail(404,'Không tìm thấy tài khoản');
  const query=role==='editor'?env.DB.prepare("INSERT INTO portal_roles(user_id,role) VALUES (?,'editor') ON CONFLICT(user_id) DO UPDATE SET role=excluded.role").bind(targetId):env.DB.prepare('DELETE FROM portal_roles WHERE user_id=?').bind(targetId);
  await env.DB.batch([query,env.DB.prepare("INSERT INTO portal_audit(user_id,action,target) VALUES (?,'content.role',?)").bind(user.id,`${targetId}:${role}`)]);
}
