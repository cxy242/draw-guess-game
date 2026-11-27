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
  await window.RelationshipGardenHost.session(String(window._wechatUid||''));
  const overlay=document.createElement('section');overlay.id='rel-v4-page';
  Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:420,background:'#f3f1e8'});
  const bar=document.createElement('button');bar.dataset.relBack='1';bar.textContent='返回手机';Object.assign(bar.style,{position:'absolute',top:'max(8px,env(safe-area-inset-top))',left:'8px',zIndex:2,minHeight:'44px',padding:'5px 14px',border:'1px solid #9cac95',borderRadius:'4px',background:'#f9f8ef',color:'#38503c'});
  bar.onclick=window.closeRelationshipV4;overlay.append(bar);
  const status=document.createElement('div');status.dataset.relStatus='1';status.setAttribute('role','status');status.textContent='正在连接人物档案和关系记录…';Object.assign(status.style,{position:'absolute',top:'64px',left:'12px',right:'12px',zIndex:2,padding:'8px 14px',fontSize:'12px',color:'#536f59',background:'#f3f1e8'});overlay.append(status);
  const frame=document.createElement('iframe');frame.title='关系网完整页面';frame.src='relmap-v4-full/index.html?v=20261128-r6';Object.assign(frame.style,{border:'0',width:'100%',height:'100%'});overlay.append(frame);
  frame.onerror=()=>{status.textContent='关系网页面资源未能加载，请返回手机后重试。';};
  window.addEventListener('relmap-v4:ready',onRelmapReady);window.addEventListener('relmap-v4:error',onRelmapError);
  document.getElementById('app').append(overlay);
};
document.addEventListener('wanwan-wechat-identity-changed',()=>window.closeRelationshipV4());
// Single public entry and account-scoped compatibility interfaces.
window.showRelationshipPage=window.showRelationshipV4Page;
window.RelationshipV4Bridge={enrichOptions:(db,opts)=>window.RelationshipGardenHost.enrichOptions(db,opts)};
window.getRelationshipContext=async function(charId,options){
 try{return await window.RelationshipGardenHost.actorContext(charId,{...(options||{}),ownerUid:String(window._wechatUid||'')});}catch(error){return '';}
};
window.getRelationshipContextFormatted=window.getRelationshipContext;
window.getRelationBetween=async function(charId,targetIdOrName){
 try{
  const host=window.RelationshipGardenHost,C=window.RelationshipCore,session=await host.session();
  const state=await host.createStorage(C).get(session.ownerUid);
  const from=state.people.find(p=>p.kind==='character'&&String(p.id)===String(charId));
  const exact=state.people.filter(p=>String(p.id)===String(targetIdOrName));
  const candidates=exact.length?exact:state.people.filter(p=>p.name===targetIdOrName);
  if(!from||candidates.length!==1)return null;
  const e=state.edges.find(e=>C.personKey(e.from)===C.personKey(from)&&C.personKey(e.to)===C.personKey(candidates[0]));
  return e?{charId:e.from.id,targetId:e.to.id,targetName:candidates[0].name,type:e.label,affinity:e.affinity,desc:e.description,ownerUid:session.ownerUid}:null;
 }catch(error){return null;}
};

window.getRelationshipSummary=window.getRelationshipContext;
