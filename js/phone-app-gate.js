/* One-time app consent bound to the official WeChat session. No password copy. */
(function(root){'use strict';
const themes={xingeTide:{title:'信格',english:'LETTERS AT DUSK',note:'借一盏灯，读一封等了很久的信。',accent:'#8b5146',bg:'#efe3cc'},relationship:{title:'关系网',english:'THE PEOPLE WE KEEP',note:'从一个人的视角，看见你们的关系。',accent:'#526848',bg:'#eef0e8'},shili:{title:'拾礼',english:'THE LITTLE GIFT GARDEN',note:'把想送的心意，慢慢收好。',accent:'#a66d80',bg:'#f8ecee'}};
let pending=null,disposeIdentity=null;
function close(){disposeIdentity?.();disposeIdentity=null;pending?.remove();pending=null}
async function verified(){await root.waitForDB?.();const uid=root._wechatUid;if(uid==null||!root.db?.characters)return null;const u=await root.db.characters.get(/^\d+$/.test(String(uid))?Number(uid):uid);return u?.type==='user'&&!u.deleted&&!u.isDeleted?u:null}
async function requireApp(app,open){const theme=themes[app];if(!theme)throw Error('未知应用');const u=await verified();const key='phoneAppGate:'+app;
 if(u&&localStorage.getItem(key)===String(u.id)){close();return open()}
 close();const page=document.createElement('section');pending=page;page.className='phone-app-gate';page.dataset.app=app;page.style.setProperty('--gate-accent',theme.accent);page.style.setProperty('--gate-bg',theme.bg);
 page.innerHTML='<div class="phone-gate-inner"><button type="button" class="phone-gate-back" aria-label="返回手机">‹</button><div class="phone-gate-art" aria-hidden="true"><span class="phone-gate-orbit"></span><span class="phone-gate-seal">'+(app==='shili'?'✦':'◇')+'</span></div><small>'+theme.english+'</small><h1>'+theme.title+'</h1><p>'+theme.note+'</p><div class="phone-gate-account"></div><button type="button" class="phone-gate-continue">'+(u?'以当前微信账号进入':'打开微信登录')+'</button><p class="phone-gate-help">'+(u?'只需确认一次；切换微信账号后会重新核对。':'先在小手机登录微信账号，完成后返回这里。')+'</p></div>';
 document.body.append(page);page.querySelector('.phone-gate-back').onclick=close;
 const account=page.querySelector('.phone-gate-account');account.textContent=u?'当前微信：'+(u.nick||u.name||'用户'):'尚未登录微信';
 page.querySelector('.phone-gate-continue').onclick=async()=>{try{const current=await verified();if(!current){close();await root.showWechatPage?.();return}localStorage.setItem(key,String(current.id));close();await open();}catch(error){root.toast?.('打开应用失败：'+(error?.message||error));}};
 const onIdentity=async()=>{if(!page.isConnected){document.removeEventListener('wanwan-wechat-identity-changed',onIdentity);return}const active=await verified();account.textContent=active?'当前微信：'+(active.nick||active.name||'用户'):'尚未登录微信';page.querySelector('.phone-gate-continue').textContent=active?'以当前微信账号进入':'打开微信登录'};
 document.addEventListener('wanwan-wechat-identity-changed',onIdentity);
 disposeIdentity=()=>document.removeEventListener('wanwan-wechat-identity-changed',onIdentity);
 return false;
}
root.PhoneAppGate={requireApp:requireApp};
})(window);
