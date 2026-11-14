export const cmsEnabled=env=>env.PORTAL_CMS_V2_ENABLED==='1';
export const canPublish=user=>!!user?.admin;
export async function contentRole(env,user) {
  if(!user)return 'guest';
  if(user.admin)return 'admin';
  const row=await env.DB.prepare('SELECT role FROM portal_roles WHERE user_id=?').bind(user.id).first();
  return row?.role==='editor'?'editor':'player';
}
export async function requireContent(env,user) {
  const role=await contentRole(env,user);
  if(!['admin','editor'].includes(role))throw Object.assign(new Error('Bạn chưa có quyền biên tập'),{status:403});
  return role;
}
