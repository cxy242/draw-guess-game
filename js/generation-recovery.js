/* Retain completed responses before parsing or optional post-processing. */
(function(root){
  'use strict';
  const id=()=>root.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const same=(a,b)=>String(a)===String(b);
  const active=context=>context && same(root._wechatUid,context.ownerUid);
  function prepare(metadata){return {...metadata,requestId:id(),keys:[]};}
  async function capture(db,content,context){
    if (!context || !String(content || '').trim() || !active(context)) return;
    const key='generated-response:'+context.ownerUid+':'+context.requestId+':'+id();
    const {keys,...metadata}=context;
    try {
      await db.config.put({key,value:{...metadata,content:String(content),createdAt:Date.now()}});
      context.keys.push(key);
      return key;
    } catch(error){console.warn('[生成原文备份]',error);}
  }
  async function list(db,ownerUid,filter=()=>true){
    if (!same(root._wechatUid,ownerUid) || typeof db.config?.where!=='function') return [];
    const rows=await db.config.where('key').startsWith('generated-response:'+ownerUid+':').toArray();
    if (!same(root._wechatUid,ownerUid)) return [];
    return rows.filter(row=>same(row.value?.ownerUid,ownerUid) && filter(row.value))
      .sort((a,b)=>a.value.createdAt-b.value.createdAt || a.key.localeCompare(b.key));
  }
  async function commit(db,context){
    if (!active(context)) return;
    for (const key of context.keys || []) try {await db.config.delete(key);}
    catch(error){console.warn('[已保存原文备份清理]',error);}
  }
  async function discard(db,ownerUid,filter){
    for (const row of await list(db,ownerUid,filter)) {
      if (!same(root._wechatUid,ownerUid)) throw Error('账号已切换，备份未删除');
      await db.config.delete(row.key);
    }
  }
  async function render(db,log,ownerUid,filter,isCurrent=()=>true,restore){
    let rows;
    try {rows=await list(db,ownerUid,filter);}
    catch(error){console.warn('[生成原文备份读取]',error);return [];}
    if (!same(root._wechatUid,ownerUid) || !isCurrent() || !log?.isConnected) return;
    log.querySelectorAll('.generated-response-backup').forEach(card=>card.remove());
    for (const row of rows) {
      const card=document.createElement('details');
      card.className='ens-returned-draft generated-response-backup';card.open=true;
      card.innerHTML='<summary>生成原文备份（尚未写入消息）</summary><p>完整返回已保留，可阅读或复制。处理失败或离开页面不会覆盖这一份原文。</p><pre></pre><button type="button" data-restore>恢复为消息</button><button type="button" data-copy>复制原文</button><button type="button" data-remove>移除这份备份</button>';
      card.querySelector('pre').textContent=row.value.content;
      const restoreButton=card.querySelector('[data-restore]');
      restoreButton.hidden=!restore;
      restoreButton.onclick=async()=>{
        if (!same(root._wechatUid,ownerUid) || !isCurrent()) return;
        restoreButton.disabled=true;
        try {
          await restore(row.value);
          await db.config.delete(row.key);
          card.remove();root.toast?.('原文已恢复为消息');
        } catch(error){root.toast?.(error.message || '尚未恢复，原文备份仍保留');}
        finally {restoreButton.disabled=false;}
      };
      card.querySelector('[data-copy]').onclick=async()=>{
        if (!same(root._wechatUid,ownerUid) || !isCurrent()) return;
        try {await navigator.clipboard.writeText(row.value.content);root.toast?.('原文已复制');}
        catch(error){root.toast?.('请长按原文选择并复制');}
      };
      card.querySelector('[data-remove]').onclick=async()=>{
        if (!same(root._wechatUid,ownerUid) || !isCurrent()) return;
        try {await db.config.delete(row.key);card.remove();}
        catch(error){root.toast?.('备份未能移除，请稍后重试');}
      };
      log.appendChild(card);
    }
    if (rows.length) log.scrollTop=log.scrollHeight;
    return rows;
  }
  root.GenerationRecovery={prepare,capture,list,commit,discard,render};
})(window);
