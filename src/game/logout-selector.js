// Keep the selector open for retry when the server has not confirmed logout.
export async function runSelectorLogout({net,button,onSuccess,showError}) {
  if(!button||button.disabled)return;
  button.disabled=true;
  try{await net.logout();}
  catch(e){showError('Chưa đăng xuất. '+(e?.message||'Vui lòng thử lại.'));return;}
  finally{button.disabled=false;}
  onSuccess();
}
