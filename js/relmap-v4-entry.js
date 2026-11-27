window.showRelationshipV4Page = async function(){try{return await window.PhoneAppGate.requireApp('relationship',openRelationshipV4Page)}catch(error){window.toast?.('关系网无法打开：'+(error?.message||error));}};
window.closeRelationshipV4 = function(){
  document.getElementById('rel-v4-page')?.remove();
  window.removeEventListener('relmap-v4:ready',onRelmapReady);
  window.removeEventListener('relmap-v4:error',onRelmapError);
};
function onRelmapReady(event){
  if(String(event.detail?.uid)!==String(window._wechatUid))return;
  document.querySelector('#rel-v4-page [data-rel-status]')?.remove();
  const bar=document.querySelector('#rel-v4-page [data-rel-back]');if(bar)bar.hidden=true;
}
function onRelmapError(event){
  const status=document.querySelector('#rel-v4-page [data-rel-status]');
  if(status)status.textContent=event.detail?.message||'关系网启动失败';
}
async function openRelationshipV4Page() {
  if(document.getElementById('rel-v4-page'))return;
  await window.RelmapFullAdapter.account(String(window._wechatUid||''));
  const overlay=document.createElement('section');overlay.id='rel-v4-page';
  Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:420,background:'#f3f1e8'});
  const bar=document.createElement('button');bar.dataset.relBack='1';bar.textContent='返回手机';Object.assign(bar.style,{position:'absolute',top:'max(8px,env(safe-area-inset-top))',left:'8px',zIndex:2,minHeight:'44px',padding:'5px 14px',border:'1px solid #9cac95',borderRadius:'4px',background:'#f9f8ef',color:'#38503c'});
  bar.onclick=window.closeRelationshipV4;overlay.append(bar);
  const status=document.createElement('div');status.dataset.relStatus='1';status.setAttribute('role','status');status.textContent='正在连接人物档案和关系记录…';Object.assign(status.style,{position:'absolute',top:'64px',left:'12px',right:'12px',zIndex:2,padding:'8px 14px',fontSize:'12px',color:'#536f59',background:'#f3f1e8'});overlay.append(status);
  const frame=document.createElement('iframe');frame.title='关系网完整页面';frame.src='relmap-v4-full/index.html';Object.assign(frame.style,{border:'0',width:'100%',height:'100%'});overlay.append(frame);
  frame.onerror=()=>{status.textContent='关系网页面资源未能加载，请返回手机后重试。';};
  window.addEventListener('relmap-v4:ready',onRelmapReady);window.addEventListener('relmap-v4:error',onRelmapError);
  document.getElementById('app').append(overlay);
};
document.addEventListener('wanwan-wechat-identity-changed',()=>window.closeRelationshipV4());
window.RelationshipV4Bridge = {
  async enrichOptions(db, opts) {
    opts = Object.assign({}, opts || {});
    // 关系网当前状态没有对应时间快照，历史补回时不注入未来的人际关系。
    if (opts.shiliAtTime != null && Number.isFinite(Number(opts.shiliAtTime))) return opts;
    var uid = String(window._wechatUid || '');
    var owner = String(opts.shiliOwnerUid ?? uid);
    if (!uid || owner !== uid || !opts.charId || !db?.relationships) return opts;
    var u = await db.characters.get(/^\d+$/.test(uid) ? Number(uid) : uid);
    if (!u || u.type !== 'user' || String(window._wechatUid) !== uid) return opts;
    var engine = new RelationshipV4.RelationshipV4Engine(db);
    engine.state.activeOwnerUid = uid;
    var brief = await engine.getSceneRelationshipPrompt(opts.charId, 'chat');
    if (String(window._wechatUid) !== uid) throw Error('账号切换，请重试');
    if (brief) opts.system = String(opts.system || '') + '\n' + brief.slice(0, 1600);
    return opts;
  }
};
