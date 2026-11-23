import {requireContent,canPublish} from './cms-policy.js';
import {readEditable,saveRevision,restoreRevision,setEditorRole} from './cms-revisions.js';
import {listPostPage,listRevisionPage} from './cms-list.js';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const HIDE_COLUMNS=['type','title','slug','excerpt','content','image','seo_title','seo_description','og_image','published_at','starts_at','ends_at'];
const error=(status,message)=>Object.assign(new Error(message),{status});
export async function cmsApi(request,env,url,user,{readBody,validatePost}) {
  const name=url.pathname.slice('/api/portal/admin/'.length);
  if(!['posts','revisions','restore','hide','roles'].includes(name))return null;
  if(!user)throw error(401,'Chưa đăng nhập');
  await requireContent(env,user);
  if(name==='posts'&&request.method==='GET'){
    if(url.searchParams.has('id'))return json({data:await readEditable(env,Number(url.searchParams.get('id')))});
    const result=await listPostPage(env,{page:Number(url.searchParams.get('page')??1),q:url.searchParams.get('q')||''});return json({data:result.items,pagination:result.pagination,q:result.q});
  }
  if(name==='revisions'&&request.method==='GET'){
    const result=await listRevisionPage(env,Number(url.searchParams.get('id')),{page:Number(url.searchParams.get('page')??1)});return json({data:result.items,pagination:result.pagination});
  }
  if(request.method!=='POST')return json({loi:'Phương thức chưa hỗ trợ'},405);
  const body=await readBody(request);
  if(name==='roles'){
    if(!canPublish(user))throw error(403,'Chỉ quản trị viên được cấp quyền');
    const target=typeof body.username==='string'?await env.DB.prepare('SELECT id FROM users WHERE ten=?').bind(body.username).first():null;
    if(!target)throw error(404,'Không tìm thấy tài khoản');
    await setEditorRole(env,user,target.id,body.role);return json({ok:true});
  }
  const id=body.id===undefined||body.id===''?null:Number(body.id);
  if(name==='restore'){
    if(body.publish!==undefined&&typeof body.publish!=='boolean')throw error(400,'Thao tác xuất bản chưa hợp lệ');
    return json({ok:true,...await restoreRevision(env,user,{id,revision:body.revision,expectedRevision:body.expectedRevision,publish:body.publish===true})});
  }
  if(name==='hide'){
    if(!canPublish(user))throw error(403,'Chỉ quản trị viên được ẩn bài');
    await readEditable(env,id);
    // Chỉ đổi trạng thái: lấy nội dung từ hàng đang hiển thị, không lấy bản nháp mới nhất chưa duyệt.
    const live=await env.DB.prepare('SELECT * FROM portal_posts WHERE id=?').bind(id).first();
    if(!live)throw error(404,'Không tìm thấy bài');
    // Bài đang đăng: liên kết nằm ở portal_post_entities. Nháp/đã ẩn: bảng đó rỗng, lấy từ snapshot gần nhất cùng trạng thái.
    let keys=[];
    if(live.status==='published')keys=(await env.DB.prepare('SELECT entity_key FROM portal_post_entities WHERE post_id=? ORDER BY entity_key').bind(id).all()).results.map(r=>r.entity_key);
    else{
      const prior=await env.DB.prepare("SELECT snapshot FROM portal_post_revisions WHERE post_id=? AND json_extract(snapshot,'$.status')=? ORDER BY revision DESC LIMIT 1").bind(id,live.status).first();
      const saved=prior?JSON.parse(prior.snapshot).entityKeys:null;
      if(Array.isArray(saved))keys=saved;
    }
    const post=Object.fromEntries(HIDE_COLUMNS.map(key=>[key,live[key]||'']));
    return json({ok:true,...await saveRevision(env,user,{id,expectedRevision:body.expectedRevision,post:{...post,entityKeys:keys,status:'hidden'}})});
  }
  const post=validatePost(body);post.entityKeys=body.entityKeys||[];
  return json({ok:true,...await saveRevision(env,user,{id,expectedRevision:body.expectedRevision??(id===null?0:undefined),post})});
}
