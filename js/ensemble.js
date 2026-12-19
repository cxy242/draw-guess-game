window.showEnsemblePage = async function() {
  try {
    var old = document.getElementById('ens-page');
    if (old) old.remove();

    var page = document.createElement('div');
    page.id = 'ens-page';
    page.className = 'full-page ens-page';
    page.innerHTML =
      '<div class="ens-header">' +
        '<button class="ens-header-back" id="ens-back" type="button" aria-label="返回"><i class="ens-icon ens-icon--back" aria-hidden="true"></i></button>' +
        '<span class="ens-header-title" id="ens-title">群像</span>' +
      '</div>' +
      '<div class="ens-body" id="ens-body"></div>';

    var backBtn = page.querySelector('#ens-back');
    if (backBtn) backBtn.onclick = function() { handleBack(page); };
    window.openPage(page);

    _state = {};
    await waitForDB();
    if (!page.isConnected || page.classList.contains('is-closing')) return;
    await renderAccounts(page);
  } catch(e) {
    console.error('[ensemble] open error:', e);
    window.toast && window.toast('群像打开失败');
  }
};

// ===== 状态 =====
var _state = {};
document.addEventListener('wanwan-wechat-identity-changed', function() {
  var page = document.getElementById('ens-page');
  if (!page || _state.view === 'accounts' || String(_state.uid) === String(window._wechatUid)) return;
  page.remove();
  _state = {};
});

function setState(page, s) {
  _state = Object.assign({}, _state, s);
}

function setTitle(page, t) {
  var el = page.querySelector('.ens-header-title');
  if (el) el.textContent = t;
}

// ===== 返回 =====

function showExitModal(page) {
  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.35);z-index:1000;';
  var modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:1001;background:#fff;border-radius:12px;padding:24px;width:280px;text-align:center;box-shadow:0 8px 40px rgba(0,0,0,0.15);';
  modal.innerHTML =
    '<div class="ens-exit-title">退出聊天</div>' +
    '<button class="btn-pill" id="exit-save" type="button">总结写入记忆</button>' +
    '<p>逐人总结，保存记忆和过往见面记录。</p>' +
    '<button class="btn-ghost" id="exit-delete" type="button">删除这次对话</button>' +
    '<p>删除本次原文与关联的角色记忆。</p>' +
    '<button class="btn-ghost" id="exit-temp" type="button">退出</button>' +
    '<p>下次选同一身份与角色时，接着聊。</p>' +
    '<button class="btn-ghost" id="exit-cancel" type="button">取消</button>';
  modal.className = 'ens-exit-menu';
  modal.setAttribute('role','dialog');
  modal.setAttribute('aria-label','退出聊天');
  document.body.append(overlay,modal);

  function close() { overlay.remove(); modal.remove(); }
  modal.querySelector('#exit-cancel').onclick = close;
  overlay.onclick = close;

  function ready() {
    if (!page.isConnected || _state.sending || _state.summaryPending) {
      window.toast?.('请等本轮生成和保存完成');
      return false;
    }
    return true;
  }

  modal.querySelector('#exit-temp').onclick = function() {
    if (!ready()) return;
    try {
      rememberEnsembleSession(_state);
      close();
      window.closePage('ens-page');
    } catch (error) { window.toast?.(error.message || '无法保存当前进度'); }
  };

  modal.querySelector('#exit-save').onclick = async function() {
    if (!ready()) return;
    close();
    if (await summarizeAndEnd(page,false)) window.closePage('ens-page');
  };
  modal.querySelector('#exit-delete').onclick = async function() {
    if (!ready() || !confirm('删除这次对话及与它关联的角色记忆？此操作无法撤销。')) return;
    close();
    const state = _state;
    state.summaryPending = true;
    try {
      await Promise.all(state.pendingWrites || []);
      await deleteEnsembleRecords(state.uid,await queryMsgRows(),false);
      if (_state === state) {
        clearSavedEnsembleSession(state.uid);
        window.closePage('ens-page');
      }
    } catch (error) { window.toast?.(error.message || '删除失败'); }
    finally { state.summaryPending = false; }
  };
}

function handleBack(page) {
  if (_state.view === 'chat') {
    // Show exit modal
    showExitModal(page);
    return;
  } else if (_state.view === 'settings') {
    // 设置页返回 → 回到聊天原文段，绝不退出
    renderChat(page);
  } else if (_state.view === 'modes') {
    renderChars(page, _state.uid);
  } else if (_state.view === 'chars') {
    renderAccounts(page);
  } else if (_state.view === 'script-settings' || _state.view === 'script-preview' || _state.view === 'script-history') {
    renderModes(page, _state.uid, _state.chars);
  } else {
    window.closePage('ens-page');
  }
}

// ===== 工具 =====
function esc(s) {
  if (typeof wcEscHtml === 'function') return wcEscHtml(s);
  if (s == null) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function chName(ch) {
  return ch ? (ch.nick || ch.name || '?') : '?';
}

function avatarHtml(src, name) {
  if (src) {
    return '<img src="' + esc(src) + '" alt="' + esc(name || '') + '">';
  }
  return '<span>' + esc((name || '?').charAt(0)) + '</span>';
}

function userAvatarHtml(user) {
  var av = _state.userAvatar || (user && user.avatar) || '';
  if (av) {
    return '<img src="' + esc(av) + '" alt="">';
  }
  return '<span>' + esc((_state.userName || '我').charAt(0)) + '</span>';
}

// ===== 账号选择 =====
async function renderAccounts(page) {
  _state = {view:'accounts'};
  setTitle(page, '群像');
  var body = page.querySelector('#ens-body');
  if (!body) return;
  body.innerHTML = '<div class="miss-loading"><i class="ens-icon ens-icon--busy" aria-hidden="true"></i></div>';

  const view = _state;
  const users = (await db.characters.where('type').equals('user').toArray())
    .filter(user => !user.deleted && !user.isDeleted);
  if (!page.isConnected || view !== _state) return;
  users.sort((a,b) => Number(String(b.id)===String(window._wechatUid)) -
    Number(String(a.id)===String(window._wechatUid)) || (Number(b.id)||0)-(Number(a.id)||0));

  if (!users.length) {
    body.innerHTML =
      '<div class="ens-empty">' +
        '<div class="ens-empty-icon"><i class="ens-icon ens-icon--people" aria-hidden="true"></i></div>' +
        '<div class="ens-empty-title">还没有用户身份</div>' +
        '<div class="ens-empty-desc">在角色档案创建一个 USER 身份后，就可以来这里选择。</div>' +
        '<button class="btn-pill" id="ens-create-profile" type="button">打开角色档案</button>' +
      '</div>';
    body.querySelector('#ens-create-profile').onclick = openEnsembleProfiles;
    return;
  }

  var h =
    '<div class="ens-page-header">' +
      '<div class="ens-page-icon"><i class="ens-icon ens-icon--people" aria-hidden="true"></i></div>' +
      '<div class="ens-page-title">选择身份</div>' +
      '<div class="ens-page-desc">选择你要扮演的用户身份</div>' +
    '</div>' +
    '<div class="miss-list">';
  users.forEach(function(u, index) {
    h +=
      '<button class="miss-row" type="button" data-user-index="' + index + '">' +
        '<div class="miss-avatar">' + avatarHtml(u.avatar, u.name) + '</div>' +
        '<div class="miss-row-main">' +
          '<div class="miss-row-title">' + esc(u.name) + '</div>' +
          '<div class="miss-row-sub">' + esc(u.description || '用户身份') + '</div>' +
        '</div>' +
        '<i class="ens-icon ens-icon--next" aria-hidden="true"></i>' +
      '</button>';
  });
  h += '</div>';
  body.innerHTML = h;

  const buttons = [...body.querySelectorAll('[data-user-index]')];
  for (const button of buttons) {
    button.onclick = async function() {
      buttons.forEach(item => { item.disabled = true; });
      try {
        const user = await window.selectLocalPhoneIdentity(users[Number(button.dataset.userIndex)].id,
          () => page.isConnected && !page.classList.contains('is-closing') && _state === view);
        if (!user) return;
        await renderChars(page,user.id);
      } catch (error) {
        window.toast?.(error.message || '无法选择此身份');
        if (page.isConnected) buttons.forEach(item => { item.disabled = false; });
      }
    };
  }
}

function openEnsembleProfiles() {
  window.closePage('ens-page');
  window.showCharacterPage?.();
}

function ensembleResumeKey(uid,cast) {
  return 'ensemble_resume:'+uid+':'+EnsembleScene.castKey(cast);
}

function savedEnsembleSession(uid,cast) {
  for (const key of [cast && ensembleResumeKey(uid,cast),'ensemble_active_session:'+uid,'ensemble_active_session'].filter(Boolean)) {
    try {
      const saved=JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && String(saved.uid)===String(uid) && (!cast ||
          EnsembleScene.castKey(cast)===EnsembleScene.castKey((saved.chars || []).map(char=>({char}))))) return saved;
    } catch {}
  }
  return null;
}

function ensembleSessionRecordKey(uid,session) {
  return 'ensemble_session:'+uid+':'+session;
}

async function rememberEnsembleSession(state) {
  if (!state.uid || !state.sessionId || String(window._wechatUid)!==String(state.uid)) return;
  const value={uid:state.uid,sessionId:state.sessionId,mode:state.mode || 'meet',scriptData:state.scriptData || null,
    chars:(state.chars || []).map(({char})=>({id:char.id,name:chName(char)})),
    currentIds:(state.current || []).map(({char})=>char.id)};
  if (state===_state) try {
    const saved=JSON.stringify(value);
    localStorage.setItem(ensembleResumeKey(state.uid,state.chars || []),saved);
    localStorage.setItem('ensemble_active_session:'+state.uid,saved);
  } catch(error) {console.warn('[群像继续入口]',error);}
  try {await db.config.put({key:ensembleSessionRecordKey(state.uid,state.sessionId),value});}
  catch(error) {console.warn('[群像会话信息]',error);}
}

async function recoverEnsembleSessions(uid,items) {
  const owners=String(uid)===String(Number(uid))?[String(uid),Number(uid)]:[uid];
  const rows=(await db.offlineChats.where('ownerUid').anyOf(owners).toArray())
    .filter(row=>String(row.ownerUid)===String(uid) && row.mode==='ensemble' && !row.ended && !row.deleted && !row.isDeleted)
    .sort((a,b)=>(Number(a.realCreatedAt)||Number(a.createdAt)||0)-(Number(b.realCreatedAt)||Number(b.createdAt)||0) || a.id-b.id);
  const groups=new Map();
  for (const row of rows) {
    const ids=Array.isArray(row.participantIds) && row.participantIds.length?row.participantIds:
      Array.isArray(row.presentCharIds) && row.presentCharIds.length?row.presentCharIds:[row.charId];
    const cast=ids.filter(id=>id!=null).map(id=>({char:{id}}));
    const key=row.sessionId || uid+'_legacy_ens_'+EnsembleScene.castKey(cast);
    if (!groups.has(key)) groups.set(key,{sessionId:key,rows:[],ids:[]});
    const group=groups.get(key);group.rows.push(row);
    for (const id of ids) if (!group.ids.includes(id)) group.ids.push(id);
  }
  const backups=await window.GenerationRecovery?.list(db,uid,value=>value.kind==='ensemble').catch(error=>{
    console.warn('[群像原文备份入口]',error);return [];
  }) || [];
  for (const {value} of backups) {
    if (!value.sessionId || groups.has(value.sessionId)) continue;
    const ids=(value.chars || []).map(char=>char.id);
    groups.set(value.sessionId,{sessionId:value.sessionId,ids,rows:[{id:0,sessionId:value.sessionId,
      content:value.content,createdAt:value.createdAt,realCreatedAt:value.createdAt,presentCharIds:value.currentIds || ids}]});
  }
  const sessions=[];
  for (const group of groups.values()) {
    const last=group.rows.at(-1);
    const chars=group.ids.map(id=>items.find(item=>item.char.id===id));
    if (!chars.length || !chars.every(Boolean)) continue;
    let metadata=savedEnsembleSession(uid,chars);
    if (metadata?.sessionId!==group.sessionId) metadata=null;
    if (group.sessionId) {
      const stored=await db.config.get(ensembleSessionRecordKey(uid,group.sessionId)).catch(()=>null);
      if (String(stored?.value?.uid)===String(uid) && stored.value.sessionId===group.sessionId) metadata=stored.value;
    }
    sessions.push({...metadata,uid,sessionId:group.sessionId,
      chars:chars.map(({char})=>({id:char.id,name:chName(char)})),
      currentIds:Array.isArray(metadata?.currentIds)?metadata.currentIds:Array.isArray(last.presentCharIds)?last.presentCharIds:group.ids,
      legacyRowIds:group.rows.filter(row=>!row.sessionId).map(row=>row.id),
      preview:String(last.content || '').replace(/\s+/g,' ').slice(0,70),count:group.rows.length,
      lastId:last.id,lastAt:Number(last.realCreatedAt)||Number(last.createdAt)||0});
  }
  return sessions.sort((a,b)=>b.lastAt-a.lastAt || b.lastId-a.lastId);
}

function clearSavedEnsembleSession(uid) {
  const saved = savedEnsembleSession(uid);
  localStorage.removeItem(ensembleResumeKey(uid,_state.chars || []));
  if (saved?.sessionId !== getSessionId()) return;
  localStorage.removeItem('ensemble_active_session:'+uid);
  if (saved) {
    try {
      const legacy = JSON.parse(localStorage.getItem('ensemble_active_session') || 'null');
      if (legacy && String(legacy.uid) === String(uid)) localStorage.removeItem('ensemble_active_session');
    } catch {}
  }
}

// ===== 角色选择 =====
async function renderChars(page, uid) {
  if (!window._wechatUid || String(uid) !== String(window._wechatUid)) throw Error('当前身份已切换');
  setState(page, {view:'chars',uid});
  const view = _state;
  setTitle(page, '选择角色');
  const body = page.querySelector('#ens-body');
  if (!body) return;
  body.innerHTML = '<div class="miss-loading"><i class="ens-icon ens-icon--busy" aria-hidden="true"></i></div>';

  const [user,profiles] = await Promise.all([
    db.characters.get(uid),db.characters.where('type').anyOf(['char','npc']).toArray()
  ]);
  if (!page.isConnected || _state !== view || String(window._wechatUid) !== String(uid)) return;
  Object.assign(_state,{minWords:200,maxWords:600,narrative:'third'});
  try {
    const saved=JSON.parse(localStorage.getItem('ensemble_settings:'+uid) || 'null');
    if (saved) {
      const limits=window.EnsembleScene.wordLimits(saved.minWords,saved.maxWords);
      Object.assign(_state,{minWords:limits.min,maxWords:limits.max,narrative:saved.narrative || 'third'});
    }
  } catch (error) { console.warn('[群像设置]',error.message); }
  _state.userName = user?.nick || user?.name || '我';
  _state.userAvatar = user?.avatar || '';
  const items = profiles
    .filter(ch => !ch.deleted && !ch.isDeleted && (ch.ownerUid == null || ch.ownerUid === '' || String(ch.ownerUid) === String(uid)))
    .sort((a,b) => chName(a).localeCompare(chName(b),'zh-CN'))
    .map(char => ({char}));
  let recoveryError;
  const sessions=await recoverEnsembleSessions(uid,items).catch(error=>{recoveryError=error;console.error('[群像会话读取]',error);return [];});
  if (!page.isConnected || _state!==view || String(window._wechatUid)!==String(uid)) return;
  const saved = sessions[0] || savedEnsembleSession(uid);
  const resumeCast = Array.isArray(saved?.chars) && saved.sessionId
    ? saved.chars.map(record => items.find(item => item.char.id === record.id)) : [];
  const canResume = resumeCast.length > 0 && resumeCast.every(Boolean);
  if (!items.length) {
    body.innerHTML =
      '<div class="ens-empty">' +
        '<div class="ens-empty-icon"><i class="ens-icon ens-icon--people" aria-hidden="true"></i></div>' +
        '<div class="ens-empty-title">还没有角色</div>' +
        '<div class="ens-empty-desc">在角色档案创建角色后，即可直接邀请见面。</div>' +
        '<button class="btn-pill" id="ens-create-character" type="button">打开角色档案</button>' +
      '</div>';
    body.querySelector('#ens-create-character').onclick = openEnsembleProfiles;
    return;
  }

  const selected = new Set();
  var h =
    '<div class="ens-page-header">' +
      '<div class="ens-page-icon"><i class="ens-icon ens-icon--people" aria-hidden="true"></i></div>' +
      '<div class="ens-page-title">选择角色</div>' +
      '<div class="ens-page-desc">以 ' + esc(_state.userName) + ' 的身份见面，可多选</div>' +
    '</div>' +
    (recoveryError ? '<div class="ens-returned-draft"><p>未能读取已有群像，记录未删除。</p><button type="button" id="ens-retry-sessions">重新读取</button></div>' : '')+
    (canResume ? '<div class="ens-confirm-bar"><button class="btn-ghost" type="button" id="ens-resume">继续上次群像</button></div>' : '') +
    (sessions.length ? '<div class="ens-confirm-bar"><div class="ens-section-label">未结束的群像</div>'+
      sessions.map((session,index)=>'<button class="miss-row" type="button" data-session-index="'+index+'">'+
        '<div class="miss-row-main"><div class="miss-row-title">'+esc(session.chars.map(char=>char.name).join('、'))+'</div>'+
        '<div class="miss-row-sub">'+session.count+' 条消息 · '+esc(session.preview)+'</div></div>'+
        '<i class="ens-icon ens-icon--next" aria-hidden="true"></i></button>').join('')+'</div>' : '')+
    '<div class="miss-list">';
  items.forEach(function(it,index) {
    h +=
      '<button class="miss-row ens-char-row" type="button" data-char-index="' + index + '" aria-pressed="false">' +
        '<div class="miss-avatar">' + avatarHtml(it.char.avatar, chName(it.char)) + '</div>' +
        '<div class="miss-row-main">' +
          '<div class="miss-row-title">' + esc(chName(it.char)) + '</div>' +
          '<div class="miss-row-sub">' + esc((it.char.description || '').slice(0, 40)) + '</div>' +
        '</div>' +
        '<div class="ens-check"><i class="ens-icon ens-icon--check" aria-hidden="true" style="display:none"></i></div>' +
      '</button>';
  });
  h +=
    '</div>' +
    '<div class="ens-confirm-bar"><button class="btn-pill" id="ens-confirm" disabled>确认选择</button></div>';
  body.innerHTML = h;

  const confirmBtn = body.querySelector('#ens-confirm');
  const retrySessions=body.querySelector('#ens-retry-sessions');
  if (retrySessions) retrySessions.onclick=()=>{if(_state===view)renderChars(page,uid);};
  body.querySelectorAll('.ens-char-row').forEach(function(row) {
    row.onclick = function() {
      const item = items[Number(row.dataset.charIndex)];
      if (selected.has(item)) selected.delete(item);
      else selected.add(item);
      const checked = selected.has(item);
      row.classList.toggle('selected',checked);
      row.setAttribute('aria-pressed',String(checked));
      const tick = row.querySelector('.ens-check i');
      if (tick) tick.style.display = checked ? 'inline' : 'none';
      confirmBtn.disabled = selected.size === 0;
    };
  });
  confirmBtn.onclick = () => {
    if (!selected.size || _state !== view) return;
    const cast = [...selected];
    const matching = sessions.find(session=>EnsembleScene.castKey(cast)===EnsembleScene.castKey(session.chars.map(char=>({char})))) || savedEnsembleSession(uid,cast);
    const matchingCast = (matching?.chars || []).map(record=>({char:{id:record.id}}));
    if (matching?.sessionId && EnsembleScene.castKey(cast) === EnsembleScene.castKey(matchingCast)) {
      enterMeet(page,uid,cast,matching.sessionId,matching);
    } else renderModes(page,uid,cast);
  };
  const resume = body.querySelector('#ens-resume');
  if (resume) resume.onclick = () => {
    if (_state === view) enterMeet(page,uid,resumeCast,saved.sessionId,saved);
  };
  body.querySelectorAll('[data-session-index]').forEach(button=>{
    button.onclick=()=>{
      if (_state!==view) return;
      const session=sessions[Number(button.dataset.sessionIndex)];
      enterMeet(page,uid,session.chars.map(record=>items.find(item=>item.char.id===record.id)),session.sessionId,session);
    };
  });
}

// ===== 模式选择 =====
async function renderModes(page, uid, chars) {
  setState(page, { view: 'modes', uid: uid, chars: chars });
  setTitle(page, '选择模式');
  var body = page.querySelector('#ens-body');
  if (!body) return;
  var names = chars.map(function(c) { return chName(c.char); }).join('、');

  body.innerHTML =
    '<div class="ens-page-header">' +
      '<div class="ens-page-icon"><i class="ens-icon ens-icon--spark" aria-hidden="true"></i></div>' +
      '<div class="ens-page-title">选择模式</div>' +
      '<div class="ens-page-desc">和 ' + esc(names) + ' 一起开始</div>' +
    '</div>' +
    '<div class="ens-mode-grid">' +
      '<button class="ens-mode-card" data-mode="meet">' +
        '<div class="ens-mode-icon"><i class="ens-icon ens-icon--people" aria-hidden="true"></i></div>' +
        '<div class="ens-mode-title">见面模式</div>' +
        '<div class="ens-mode-desc">多人实时聊天，支持动态增删</div>' +
      '</button>' +
      '<button class="ens-mode-card" data-mode="script">' +
        '<div class="ens-mode-icon"><i class="ens-icon ens-icon--book" aria-hidden="true"></i></div>' +
        '<div class="ens-mode-title">剧本模式</div>' +
        '<div class="ens-mode-desc">AI生成剧本，进入故事世界</div>' +
      '</button>' +
    '</div>' +
    '<div class="ens-mode-grid" style="padding:0 16px 16px">' +
      '<button class="ens-mode-card" data-mode="history">' +
        '<div class="ens-mode-icon"><i class="ens-icon ens-icon--clock" aria-hidden="true"></i></div>' +
        '<div class="ens-mode-title">\u5386\u53f2\u8bb0\u5f55</div>' +
        '<div class="ens-mode-desc">\u67e5\u770b\u4e4b\u524d\u7684\u7ebf\u4e0b\u804a\u5929</div>' +
      '</button>' +
    '</div>';

  body.querySelectorAll('.ens-mode-card').forEach(function(c) {
    c.onclick = function() {
      if (c.dataset.mode === 'meet') enterMeet(page, uid, chars);
      else if (c.dataset.mode === 'history') showHistory(page, uid, chars);
      else openScriptSettings(page, uid, chars);
    };
  });
}

// ===== 见面模式 =====
function enterMeet(page, uid, chars, sessionId, saved, scriptData = saved?.scriptData || null) {
  // sessionId按"参与者组合"稳定生成：同一群人=同一会话，历史不丢
  setState(page, { view:'chat',mode:scriptData ? 'script' : 'meet',scriptData,uid:uid, chars: chars, current: chars.slice(), sessionId: sessionId || uid + '_ens_' + chars.map(function(c){return c.char.id}).sort(function(a,b){return a-b}).join('-'), legacyRowIds:saved?.legacyRowIds || [],participants: chars.map(function(c){return c.char.id}), pendingWrites: [], saveError:null, sending:false });
  if (saved?.sessionId === sessionId && Array.isArray(saved?.currentIds)) {
    const current = chars.filter(({char})=>saved.currentIds.includes(char.id));
    if (current.length) _state.current = current;
  }
  setTitle(page, '群像 · ' + chars.length + '人在线');
  renderChat(page);
  rememberEnsembleSession(_state);
}

// ===== 聊天渲染 =====
function renderChat(page) {
  setState(page, { view: 'chat' });
  var body = page.querySelector('#ens-body');
  if (!body) return;
  var chars = _state.current || [];

  // CAST头像组HTML
  var castAvatars = chars.map(function(c) {
    var ch = c.char;
    return '<div class="ens-header-cast-avatar">' + avatarHtml(ch.avatar, chName(ch)) + '</div>';
  }).join('');

  body.innerHTML =
    '<div class="ens-chat">' +
      '<div class="ens-chat-log" id="ens-log"></div>' +
      (_state.mode !== 'script' ? '<details class="ens-focus" id="ens-focus"><summary>给角色提示</summary>' +
        '<label for="ens-floor">这条消息怎么接？</label><select class="ens-input-field" id="ens-floor">' +
        '<option value="">自然接话</option><option value="speak">先回应我</option>' +
        '<option value="stage">只交代场景</option><option value="listen">我先旁听，直到下次发言</option></select>' +
        '<label for="ens-focus-role">角色</label><select class="ens-input-field" id="ens-focus-role">' +
        '<option value="">请选择</option>' + chars.map(({char}, index) =>
          '<option value="' + index + '">' + esc(chName(char)) + '</option>').join('') + '</select>' +
        '<label for="ens-focus-text">这轮希望推进什么？</label>' +
        '<textarea class="ens-textarea-field" id="ens-focus-text" rows="2" maxlength="400" placeholder="比如：让小北留意小南刚才的举动"></textarea>' +
        '<small>随本条消息发送，仅作为所选角色的剧情提示。</small></details>' : '') +
      '<div class="miss-compose">' +
        '<button class="miss-end-meet" id="ens-phone" type="button" title="\u624b\u673a"><i class="ens-icon ens-icon--phone" aria-hidden="true"></i></button>' +
        '<button class="miss-end-meet" id="ens-cast" type="button" title="\u73b0\u573a\u4eba\u5458"><i class="ens-icon ens-icon--people" aria-hidden="true"></i></button>' +
        '<textarea class="miss-input" id="ens-input" rows="1" placeholder="\u8bf4\u70b9\u4ec0\u4e48..."></textarea>' +
        '<button class="miss-continue" id="ens-ai-gen" type="button" title="推进角色互动" aria-label="推进角色互动"><i class="ens-icon ens-icon--spark" aria-hidden="true"></i></button>' +
        '<button class="miss-send" id="ens-send" type="button" title="\u53d1\u9001"><i class="ens-icon ens-icon--send" aria-hidden="true"></i></button>' +
      '</div>' +
    '</div>';

  // 更新header的CAST头像和更多按钮
  var header = page.querySelector('.ens-header');
  if (header) {
    // 先清掉旧的cast组和设置按钮，防止重复叠加（两个"设置"的病根）
    var oldCast = header.querySelector('.ens-header-cast');
    if (oldCast) oldCast.remove();
    var oldMore = header.querySelector('.ens-header-more');
    if (oldMore) oldMore.remove();
    var titleEl = header.querySelector('.ens-header-title');
    if (titleEl) {
      titleEl.outerHTML =
        '<span class="ens-header-title">' + esc(chars.map(function(c) { return chName(c.char); }).join('、')) + '</span>' +
        '<div class="ens-header-cast">' + castAvatars + '</div>' +
        '<button class="ens-header-more" id="ens-settings-btn" type="button" aria-label="群像设置"><i class="ens-icon ens-icon--more" aria-hidden="true"></i></button>';
    }
    var settingsBtn = header.querySelector('#ens-settings-btn');
    if (settingsBtn) {
      settingsBtn.onclick = function() {
        if (_state.sending || _state.summaryPending) {window.toast?.('请等本轮生成或总结完成后打开设置');return;}
        return openEnsembleSettings(page,_state.uid,chars).catch(error=>{
          console.error('[群像设置]',error);
          window.toast?.('群像设置未能打开，请返回聊天后重试');
        });
      };
    }
  }

  // 加载历史（标记去重）
  _state._historyLoaded = false;
  _state.historyReady = loadChatHistory(page);

  // 事件绑定
  var phone = body.querySelector('#ens-phone');
  if (phone) phone.onclick = function() { if (window.showWechatPage) window.showWechatPage(); };

  var cast = body.querySelector('#ens-cast');
  if (cast) cast.onclick = function() { if (!_state.sending) showCastModal(page); };

  var input = body.querySelector('#ens-input');
  var sendBtn = body.querySelector('#ens-send');
  if (input) {
    input.oninput = function() {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 100) + 'px';
    };
    input.onkeydown = function(e) {
      var isSend = window.isWanWanSendKeyEvent ? window.isWanWanSendKeyEvent(e) : (e.key === 'Enter' && !e.shiftKey && !e.isComposing);
      if (isSend) { e.preventDefault(); doSend(page); }
    };
  }
  if (sendBtn) sendBtn.onclick = function() { doSend(page); };

  var aiGenBtn = body.querySelector('#ens-ai-gen');
  if (aiGenBtn) aiGenBtn.onclick = function() { doAIGenerate(page); };
}

// ===== 开场与续写 =====
async function requestSceneRound({owner,session,cast,preceding,text,replaceRow,interaction,assertScene}) {
  const S = window.EnsembleScene;
  const A = window.ActorStory;
  const recovery=prepareSceneRecovery(owner,session,cast);
  const clock = {
    story:window.TimeWorld?.getNow?.() ?? Date.now(), real:Date.now(),
    timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone, session
  };
  preceding = preceding.filter(row => row.createdAt <= (row.timeMode === 'real' ? clock.real : clock.story));
  const latest = preceding.at(-1);
  const userLine = latest?.role === 'user' && (!replaceRow || !interaction.autonomous) ? latest : null;
  const userText = userLine?.content;
  const audience = userLine?.storyUserAudience;
  const shared = !Array.isArray(audience);
  const floor = shared ? S.floorFor(preceding,userLine,cast) : 'private';
  const requiredReplies = floor === 'speak' ? S.userReplyTargets(userText,cast) : [];
  const focus = cast.some(({char}) => char.id === userLine?.sceneFocus?.actorId) ? userLine.sceneFocus : null;
  const group = shared && cast.length > 1;
  const frame = S.sceneFrame(preceding);
  const openTurn = S.pendingExchange(preceding.findLast(row => row.role !== 'user'),cast);
  const pending = shared && !userLine && openTurn?.cue ? openTurn : null;
  const records = await A.collect(db,owner,cast,preceding,clock);
  assertScene();
  const due = cast.flatMap(({char}) => A.eligible(records.get(char.id))).sort((a,b) =>
    a.day.localeCompare(b.day) || a.minutes-b.minutes || a.recordedAt-b.recordedAt);
  const named = userText ? cast.map(({char}) => ({
    id:char.id, at:Math.min(...[char.nick,char.name,char.wechatName].filter(Boolean).map(n => userText.indexOf(n)).filter(i => i >= 0))
  })).filter(person => Number.isFinite(person.at)).sort((a,b) => a.at-b.at) : [];
  const newRelationshipEvent = S.intimateCue.test(userText) && !/昨天|上次|当时|以前|想起|回忆|听说|如果|假如|[？?]/u.test(userText);
  const userBeat = group && named.length === 2 && newRelationshipEvent ? named.map(person => person.id) : [];
  const playerBeat = group && named.length === 1 && newRelationshipEvent && /我(?!们)/u.test(userText)
    ? [named[0].id,null] : [];
  const prior = preceding.flatMap(row => S.storedTurns(row) || []);
  const lastSeen = new Map(prior.map((turn,index) => [turn.speakerId,index]));
  const idle = cast.reduce((a,b) => (lastSeen.get(a.char.id) ?? -1) <= (lastSeen.get(b.char.id) ?? -1) ? a : b);
  const groupContext = '\n【同一场见面】' + JSON.stringify(frame) +
    '。这轮所有在场角色共享同一地点、时段和连续动作。' +
    (frame.location ? '地点已经确定，在这个地点内行动。' : '地点尚未交代，保持在当前会面现场，使用相对位置，不编造具体地名或突然换场。') +
    (frame.timeOfDay ? '用户给出的时段用于现场描写，系统时钟仍用于计算计划日期。' : '') +
    '。提起某人的旧事只是话题，现场其他角色仍然在场，不能跳到回忆发生的地点。';
  const focusedWitness = focus && userBeat.length && !userBeat.includes(focus.actorId) ? focus.actorId : null;
  // When the player answers without a name, the last person who spoke to them gets first refusal.
  const recentPartner = floor === 'speak' && !named.length && prior.slice(-cast.length).reverse().find(turn =>
    cast.some(({char})=>char.id === turn.speakerId) && turn.lines.some(line=>line.toUser && !line.privateTo));
  let familiar;
  if (group && floor === 'speak' && !named.length && !requiredReplies.length && !focus && !recentPartner) {
    const graph=await window.RelationshipGardenHost?.createStorage(window.RelationshipCore).get(String(owner));
    assertScene();
    familiar=S.familiarVoice(cast,graph?.edges || [],owner,lastSeen);
  }
  const preferred = (focusedWitness == null ? focus?.actorId : null) ?? userBeat[0] ?? pending?.to ??
    (named.length === 1 ? named[0].id : due[0]?.actorId ?? recentPartner?.speakerId ?? familiar ?? idle.char.id);
  const firstId = audience?.[0] ?? (requiredReplies.length && !requiredReplies.includes(preferred) ? requiredReplies[0] : preferred);
  if (floor === 'speak' && !requiredReplies.length) requiredReplies.push(firstId);
  const limits = S.wordLimits(_state.minWords,_state.maxWords);
  const actors = shared ? cast : cast.filter(({char}) => audience.includes(char.id));
  const roster = actors.map(({char}) => ({id:char.id,name:chName(char)}));
  if (!roster.length) throw Error('接收悄悄话的角色已离场');
  const pair = userBeat.length ? userBeat : playerBeat;
  const expected = new Set([firstId,...requiredReplies,...pair.filter(id=>id !== null)]);
  if (focus) expected.add(focus.actorId);
  if (pair.length) {
    const graph = await window.RelationshipGardenHost?.createStorage(window.RelationshipCore).get(String(owner));
    assertScene();
    const witness = S.relationshipWatcher(cast,graph?.edges || [],new Set(pair),pair,()=>true,owner);
    if (witness != null) expected.add(witness);
  }

  const sourcesByActor = new Map();
  const plansByActor = new Map();
  const roleCards = [];
  for (const actor of actors) {
    const id = actor.char.id;
    const record = records.get(id) || {knowledge:[],plans:[]};
    const history = await window.WanWanMemory.getEnsembleEvidence(preceding.slice(-24),id,owner,Infinity,Infinity);
    const query = history.map(row=>({role:row.role,content:row.content,createdAt:row.createdAt}));
    const note = focus?.actorId === id ? focus.note : '';
    if (note) query.push({role:'user',content:note});
    const memorySources = [];
    const card = await buildGroupPrompt([actor],'meet',null,query,session,cast,record,source=>memorySources.push(source),true);
    const plan = shared ? A.eligible(record)[0] : null;
    if (plan) plansByActor.set(id,plan);
    const date = at=>window.MemoryChronology.date(at,clock.timeZone);
    const sources = [
      ...(note ? [{label:'给这位角色的提示',text:note}] : []),
      ...(plan ? [{label:'已到时的安排',text:plan.quote,recordedAt:plan.recordedAt}] : []),
      ...history.slice(-8).reverse().map(row=>({label:'本场 · '+row.speakerName,text:row.content,recordedAt:row.createdAt})),
      ...record.knowledge.slice().reverse().map(row=>({label:row.kind,text:row.quote,recordedAt:row.recordedAt})),
      ...memorySources.filter(source=>Number.isFinite(source.score)).sort((a,b)=>b.score-a.score).slice(0,8)
    ].map((source,index)=>({
      id:'E'+(index+1),label:source.label,text:String(source.text || '').slice(0,420),
      ...(source.recordedAt ? {recordedAt:typeof source.recordedAt === 'number' ? date(source.recordedAt) : source.recordedAt} : {})
    }));
    sourcesByActor.set(id,sources);
    roleCards.push('【仅限角色 '+JSON.stringify(id)+' 使用】\n'+card+'\n'+JSON.stringify({
      note:note || undefined,
      history:history.slice(-24).map(row=>({date:date(row.createdAt),from:row.speakerName,text:row.content.slice(0,600)})),
      carry:S.carryFor(preceding,id,roster,date),
      due:plan ? {id:plan.id,quote:plan.quote,targetId:plan.targetId,day:plan.day,phase:plan.phase} : null,
      waiting:record.plans.filter(item=>item.phase === 'waiting').slice(0,4).map(({quote,day})=>({quote,day})),
      evidence:sources
    }));
  }

  const timing = [
    floor === 'listen' ? '用户暂时旁听，继续角色间对话，不催问。' : '',
    floor === 'stage' ? '用户的场景说明用于定场，不能当成说出口的台词。' : '',
    floor === 'include' ? '上一轮用户未参与，这一轮要自然给用户一个参与机会，并用 toUser 标记。' : '',
    pending ? '先由 '+pending.to+' 接住上一轮待答动作或话语。填写 replyTo:"previous"，对象是 '+pending.from+'。原文为 '+JSON.stringify(pending.cue) : '',
    requiredReplies.length ? '这些角色须先各自对用户给出可见回应，再推进彼此的动作和台词：'+JSON.stringify(requiredReplies)+
      '。每人先放一个公开的 toUser:true 段落，可同意、拒绝或提条件。' : '',
    group ? '用交错短段推进现场。至少两位角色各有可见动作或台词；除纯集体简短问答外，至少一人听到另一人的动作或话语后再接一次。两人时可用 A→B→A 或 A→B→A→B，动作和台词随剧情穿插，不要每轮机械四段。多人接话同样可以回到前面说过话的角色。角色回应另一角色时，写出实际 targetId 和对应的 replyTo。' :
      '只生成名单里的独角回应。悄悄话的回复须保持私密。',
  ].filter(Boolean).join('\n');
  const system = '【群像内置活人感世界书】\n'+window.ENSEMBLE_LIFE_LORE+groupContext+
    '\n【输出要求】整轮正文（含标点，不含空白、姓名、字段与提要）必须为 '+limits.min+'–'+limits.max+' 字。'+
    '\n在场角色 '+JSON.stringify(roster)+'，用户身份 '+JSON.stringify(_state.userName)+
    '。本轮首位 '+JSON.stringify(firstId)+'。这轮至少参与的角色 '+JSON.stringify([...expected])+'。'+
    '\n'+timing+
    '\n同一次输出返回 JSON 对象，先写按实际发生顺序排列的 turns，再写 planOutcomes，最后写 briefs。'+
    '\nbriefs 每个实际出场角色一份，字段 actorId、focus、stance、next、people、evidence。每个字段一两句话即可，不要展开。people 用 {targetId,feeling}，null 是用户。evidence 引用该角色自己的 E 编号，不能跨角色引用。'+
    '\nturns 每段包含 speakerId、lines。互动可写 targetId，并用数字 replyTo 指向刚接续的段落（从 0 起）。仅对用户回应时给对应 line 加 toUser:true。'+
    'lines 每行有 kind（speech、action 或 thought）与 text。私下台词及动作须用 privateTo 数组列出知情人，[] 表示只给用户；心声仅本人知道。'+
    '\n不同角色只能使用自己的资料和他们能看见、听见的前序动作。私聊、私密提示和心声不得传给旁人，禁止复述隐秘资料或让旁人凭空知情。禁止替用户发言。'+
    '\n本轮出场且有到期安排的角色需在 planOutcomes 中填 {actorId,id,status,evidence}，status 为 attempted、deferred 或 cancelled。evidence 必须是其具体行动、改期或放弃决定的原句。尚未到期的安排不得提前兑现。'+
    '\n【用户本轮发言或剧情要求】'+JSON.stringify(userText || text || '继续当前场景。')+
    '\n'+roleCards.join('\n');

  const parse = raw=>{
    assertScene();
    const data = JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));
    const result = S.parse(raw,actors,false,{autonomous:Boolean(group && pending),pending,acceptProse:true});
    const turns = result.sceneTurns;
    const spoken = new Set(turns.filter(turn=>S.cueFor(turn,turn.speakerId)).map(turn=>turn.speakerId));
    if (!shared) for (const turn of turns) for (const line of turn.lines) {
      if (line.kind !== 'thought') line.privateTo = [];
    }
    // Length and conversational direction guide generation without discarding valid prose.
    const briefs = roster.filter(role=>spoken.has(role.id)).map(role=>{
      const brief = Array.isArray(data.briefs)?data.briefs.find(item=>item?.actorId === role.id):null;
      try {
        return {actorId:role.id,name:role.name,...S.readBrief(brief,sourcesByActor.get(role.id)),
          people:S.attitudes(brief?.people,role.id,roster)};
      } catch (error) {
        // Optional planning metadata cannot erase the visible scene.
        console.warn('[群像提要]', error.message);
        return null;
      }
    }).filter(Boolean);
    const updates = [];
    for (const [id,plan] of plansByActor) {
      if (!spoken.has(id)) continue;
      const outcome = Array.isArray(data.planOutcomes)?data.planOutcomes.find(item=>item?.actorId === id):null;
      let update;
      for (const turn of turns.filter(part=>part.speakerId === id)) {
        update = A.ownOutcome(outcome,plan,turn,clock.timeZone,plan.clock === 'real' ? clock.real : clock.story);
        if (update) break;
      }
      if (update) updates.push(update);
    }
    return {...result,content:S.serialize(turns),sceneHandoff:S.openQuestion(turns),
      sceneAutonomous:!userLine && interaction.autonomous,storyPlanUpdates:updates,sceneBriefs:briefs};
  };
  assertScene();
  let validatedRaw=null,validatedResult=null;
  const validate=raw=>{
    try {
      const result=parse(raw);
      validatedRaw=raw;
      validatedResult=result;
      return result;
    } catch (error) {
      validatedRaw=null;
      validatedResult=null;
      error.ensembleValidation=true;
      throw error;
    }
  };
  const ask=[{role:'user',content:'根据本轮现场与各角色能知道的资料，生成一轮完整的见面。'}];
  const options={
    system,narrativeStyle:true,narrativeStyleProfile:window.NarrativeStyle?.snapshot?.() || null,responseRecovery:recovery,responseFormat:'json_object',ensembleTurnOutput:true,validateEnsembleTurn:validate,
    maxTokens:24000,
    noApollo:true,relationshipScene:'ensemble',shiliOwnerUid:owner,shiliActorIds:roster.map(person=>person.id),
    relationshipPeerIds:[{kind:'user',id:owner},...roster.map(person=>person.id)],
    shiliPublicOnly:true,noRelationshipUpdates:true,
    memoryJournalSessionId:session,memoryJournalUserRowId:userLine?.id
  };
  let lastError=null,returnedText='',lastBackupKey;
  for (let attempt=0;attempt<2;attempt++) {
    assertScene();
    try {
      const raw=await window.callAI(ask,options);
      assertScene();
      return {...((validatedRaw===raw && validatedResult) ? validatedResult : parse(raw)),responseRecovery:recovery};
    } catch (error) {
      if (error.generatedText) returnedText=error.generatedText;
      else if (returnedText) error.generatedText=returnedText;
      if (error.responseBackupKey) lastBackupKey=error.responseBackupKey;
      else if (lastBackupKey) error.responseBackupKey=lastBackupKey;
      lastError=error;
      if (!error?.ensembleValidation || String(error?.message || error).includes('已切换') || error?.name === 'AbortError') throw error;
      ask.push({role:'user',content:'上一次输出不合格：'+String(error?.message || error)+
        '。请重新输出完整 JSON 对象：先写 turns，再写 planOutcomes，最后写 briefs，注意所有必填字段、发言归属和字数范围。'});
    }
  }
  throw lastError;
}

async function requestEnsembleTurn(page, text, replaceRow) {
  const state = _state;
  const owner = state.uid;
  const session = getSessionId();
  const cast = (replaceRow ? castForRow(replaceRow) : state.current || []).slice();
  const activeCast = window.EnsembleScene.castKey(state.current || []);
  const assertScene = () => {
    if (!page.isConnected || state !== _state || String(window._wechatUid) !== String(owner) ||
        getSessionId() !== session || window.EnsembleScene.castKey(state.current || []) !== activeCast) {
      throw Error('账号、会话或在场角色已切换');
    }
  };
  if (!cast.length) throw Error('请先选择在场角色');
  if (state.pendingWrites?.length) await Promise.all(state.pendingWrites);
  assertScene();
  const rows = await queryMsgRows();
  const replaceIndex = replaceRow ? rows.findIndex(row => row.id === replaceRow.id) : -1;
  if (replaceRow && replaceIndex < 0) throw Error('这条回复已移除');
  const preceding = replaceRow ? rows.slice(0, replaceIndex) : rows;
  if (state.mode !== 'script') {
    if (!window.ActorStory) throw Error('角色记忆模块没有加载，已停止生成以保护私聊内容');
    return requestSceneRound({owner,session,cast,preceding,text,replaceRow,
      interaction:{autonomous:replaceRow ? replaceRow.sceneAutonomous === true : !text},assertScene});
  }
  const history = preceding.filter(row => row.role === 'user' || row.role === 'assistant' || row.role === 'ai')
    .slice(-20).map(row => ({role:row.role === 'user' ? 'user' : 'assistant', content:row.content, createdAt:row.createdAt}));
  const query = text || '继续当前场景，推进在场角色彼此的互动。';
  const recent = text && !replaceRow ? history : [...history,{role:'user',content:query}];
  const system = await buildGroupPrompt(cast, state.mode, state.scriptData, recent, session) +
    '\n\n' + window.EnsembleScene.prompt(cast, false);
  assertScene();
  if (!text || replaceRow) history.push({role:'user',content:query});
  const limits=window.EnsembleScene.wordLimits(state.minWords,state.maxWords);
  const parseTurn = raw => {
    return window.EnsembleScene.parse(raw,cast,false);
  };
  const options = {
    system, narrativeStyle:true,narrativeStyleProfile:window.NarrativeStyle?.snapshot?.() || null,responseRecovery:prepareSceneRecovery(owner,session,cast),responseFormat:'json_object', ensembleTurnOutput:true, validateEnsembleTurn:parseTurn, maxTokens:Math.min(24000,Math.ceil(limits.max*2.5)+1800),
    charAntiDrift:true, relationshipScene:'ensemble', shiliOwnerUid:owner,
    shiliActorIds:cast.map(c => c.char.id), shiliPublicOnly:cast.length > 1,
    noRelationshipUpdates:true,noMemoryJournal:true
  };
  const raw = await window.callAI(history,options);
  assertScene();
  return {...parseTurn(raw),responseRecovery:options.responseRecovery};
}

function prepareSceneRecovery(owner,session,cast) {
  return window.GenerationRecovery?.prepare({kind:'ensemble',ownerUid:owner,sessionId:session,
    chars:(_state.chars || cast).map(({char})=>({id:char.id,name:chName(char)})),
    currentIds:cast.map(({char})=>char.id)});
}

async function runEnsembleTurn(page, input) {
  const state = _state;
  if (state.sending || state.summaryPending) return;
  const text = input?.value.trim();
  let returnedText='',returnedRecovery;
  if (input && !text) return;
  state.sending = true;
  showTyping(page);
  try {
    await state.historyReady;
    if (state !== _state || !page.isConnected || String(window._wechatUid) !== String(state.uid)) return;
    if (input) {
      const audience = state.mode !== 'script' && state.current?.length > 1
        ? window.EnsembleScene.userAudience(text,state.current) : null;
      const note = page.querySelector('#ens-focus-text')?.value.trim();
      const selection = page.querySelector('#ens-focus-role')?.value;
      const actor = selection ? state.current[Number(selection)] : null;
      if (note && !actor) throw Error('请先选择接收提示的角色');
      if (note && Array.isArray(audience) && !audience.includes(actor.char.id)) throw Error('悄悄话和角色提示需选同一位角色');
      await addMsg(page,'user',text,{storyUserAudience:audience,sceneFloor:audience ? null : page.querySelector('#ens-floor')?.value,
        sceneFocus:note ? {actorId:actor.char.id,name:chName(actor.char),note:note.slice(0,400)} : null});
      input.value = '';
      input.style.height = 'auto';
      const focusPanel = page.querySelector('#ens-focus');
      if (focusPanel) {
        focusPanel.open = false;
        focusPanel.querySelector('#ens-floor').value = '';
        focusPanel.querySelector('#ens-focus-role').value = '';
        focusPanel.querySelector('#ens-focus-text').value = '';
      }
    }
    const result = await requestEnsembleTurn(page, text);
    returnedText=result.content;
    returnedRecovery=result.responseRecovery;
    await addMsg(page, 'assistant', result.content, result);
    await window.GenerationRecovery?.commit(db,result.responseRecovery);
  } catch (error) {
    if (returnedText && !error.generatedText) error.generatedText=returnedText;
    if (returnedRecovery?.keys?.length) error.responseBackupKey=returnedRecovery.keys.at(-1);
    await preserveSceneDraft(page,state,error);
    console.error('[ensemble] generation:', error);
    window.toast?.((error.message || '群像生成失败') + '。可点「推进角色互动」再试。');
  } finally {
    state.sending = false;
    if (state === _state) hideTyping(page);
  }
}

function sceneDraftKey(state) {
  return 'ensemble-returned-draft:' + state.uid + ':' + (state.sessionId || getSessionId());
}

function renderSceneResponses(page,state) {
  return window.GenerationRecovery?.render(db,page.querySelector('#ens-log'),state.uid,
    value=>value.kind==='ensemble' && value.sessionId===state.sessionId,()=>state===_state,async value=>{
      if (state!==_state || String(window._wechatUid)!==String(state.uid) || state.sending || state.summaryPending) throw Error('请等当前操作完成后再恢复');
      const cast=(state.chars || []).filter(({char})=>(value.currentIds || []).includes(char.id));
      let result;
      try {result=window.EnsembleScene.parse(value.content,cast,false);}
      catch(error){throw Error('原文格式尚未解析成功，完整内容仍保留，可先复制');}
      state.sending=true;
      try {
        const rows=await queryMsgRows(state);
        if (state!==_state || !page.isConnected || String(window._wechatUid)!==String(state.uid)) throw Error('账号或会话已切换，原文备份仍保留');
        if (!rows.some(row=>row.role!=='user' && row.content===result.content)) await addMsg(page,'assistant',result.content,result);
      } finally {state.sending=false;}
    });
}

async function preserveSceneDraft(page, state, error) {
  if (!error.generatedText || state !== _state || String(window._wechatUid) !== String(state.uid)) return;
  const key = sceneDraftKey(state);
  if (error.responseBackupKey && window.GenerationRecovery) {
    const shown=await renderSceneResponses(page,state);
    if (shown?.length) return;
  }
  renderSceneDraft(page,key,error.generatedText);
  try {
    await db.config.put({key,value:{content:error.generatedText,createdAt:Date.now()}});
  } catch (saveError) {
    console.warn('[群像原文暂存]',saveError);
    if (state === _state && String(window._wechatUid) === String(state.uid)) window.toast?.('生成原文已显示，存储暂不可用，请先复制保存');
  }
}

function renderSceneDraft(page, key, content) {
  const log=page.querySelector('#ens-log');
  if (!log) return;
  log.querySelector('.ens-returned-draft')?.remove();
  const card=document.createElement('details');
  card.className='ens-returned-draft';card.open=true;
  card.innerHTML='<summary>已保留的生成原文</summary><p>本轮未能完成格式处理或保存，你可以先阅读或复制原文。</p><pre></pre><button type="button">移除这份原文</button>';
  card.querySelector('pre').textContent=content;
  card.querySelector('button').onclick=async()=>{await db.config.delete(key);card.remove();};
  log.appendChild(card);log.scrollTop=log.scrollHeight;
}

function doAIGenerate(page) { return runEnsembleTurn(page); }
function doSend(page) {
  const input = page.querySelector('#ens-input');
  if (input) return runEnsembleTurn(page, input);
}

// ===== 构建群聊提示词（参考SillyTavern） =====
async function buildGroupPrompt(chars, mode, scriptData, recentMessages, session, fullCast = chars, actorRecord, onEnsembleEvidence, actorCard = false) {
  var p = '';
  var narrative = _state.narrative || 'third';

  if (mode === 'script' && scriptData) {
    p += '你是剧本演绎引擎。当前剧本：「' + (scriptData.title || '') + '」\n';
    p += '前提：' + (scriptData.premise || '') + '\n';
    if (scriptData.theme) p += '主题：' + scriptData.theme + '\n';
    p += '\n';
  } else {
    p += '你是多人场景的故事叙述者和角色扮演者。\n\n';
  }

  // Narrative perspective
  var narrText = { first: '第一人称（以"我"的视角叙述）', second: '第二人称（以"你"的视角叙述）', third: '第三人称' };
  p += '## 叙述视角：' + (narrText[narrative] || '第三人称') + '\n\n';

  // 时间感知+记忆注入——剧本模式跳过
  if (mode !== 'script') {
    try {
      if (window.WanWanMemory && window.WanWanMemory.buildTimeAwarenessContext) {
        var firstCharId = chars && chars.length > 0 ? chars[0].char.id : 0
        var timeCtx = await window.WanWanMemory.buildTimeAwarenessContext(firstCharId)
        if (timeCtx) p += '## 时间感知\n' + timeCtx + '\n\n'
      }
    } catch(e) { /* ignore */ }

    // Load memories
    var memCtx = '';
    memCtx = await loadMemoriesForChars(chars, _state.uid, recentMessages || [], session, fullCast, actorRecord,onEnsembleEvidence);
    if (memCtx) {
      p += '## 角色记忆（线上+线下历史）\n' + memCtx + '\n\n';
    }
  }

  // SillyTavern风格：收集所有角色信息
  p += '## 当前在场角色\n\n';
  chars.forEach(function(c, i) {
    var ch = c.char;
    p += '### 角色' + (i+1) + '：' + chName(ch) + '\n';
    if (ch.description) p += '人设：' + ch.description.slice(0, 16000) + '\n';
    if (ch.personality) p += '性格：' + ch.personality.slice(0, 6000) + '\n';
    if (ch.speakingStyle) p += '你的说话方式：' + String(ch.speakingStyle).slice(0,1200) + '\n';
    if (ch.mes_example) p += '语气示例（不当成经历）：' + String(ch.mes_example).slice(0,900) + '\n';
    if (ch.first_mes) p += '第一句话风格参考：' + ch.first_mes.slice(0, 100) + '\n';
    p += '\n';
    // Add relationships with other characters
    if (ch.relations && ch.relations.length) {
      p += '\u4e0e\u5176\u4ed6\u89d2\u8272\u7684\u5173\u7cfb\uff1a';
      ch.relations.forEach(function(r) {
        var relName = r.charName || r.name || '';
        var relDesc = r.desc || r.type || '';
        if (relName) p += relName + '\uff08' + relDesc + '\uff09\u3001';
      });
      p += '\n';
    }
  });

  if (actorCard) return p;
  p += '在场用户是' + JSON.stringify(_state.userName) + '。按你与此人的关系相处，禁止代替用户发言或行动。\n';
  p += '全场这一轮正文合计必须为 ' + (_state.minWords || 200) + '–' + (_state.maxWords || 600) + ' 字。含标点，不含空白、角色名、类型标记和brief。有人主讲，有人只接一句话或一个动作，不平分字数。\n';
  p += '\n## 群像内置活人感世界书\n' + window.ENSEMBLE_LIFE_LORE + '\n';

  // 已离场角色清单——请离后彻底退场（M/N病根）
  try {
    var removedNames = (_state.chars || []).map(function(c) { return chName(c.char); })
      .filter(function(n) { return !(fullCast || []).some(function(c) { return chName(c.char) === n; }); });
    if (removedNames.length) {
      p += '\n\u8b66\u544a\uff1a' + removedNames.join('\u3001') + ' \u5df2\u7ecf\u79bb\u5f00\u573a\u666f\uff01\u4ed6\u4eec\u7edd\u5bf9\u4e0d\u80fd\u518d\u51fa\u73b0\uff0c\u4e0d\u80fd\u6709\u4efb\u4f55\u63cf\u5199\u3001\u52a8\u4f5c\u6216\u53f0\u8bcd\u3002\n';
    }
  } catch(e) {}

  if (mode === 'script' && window._BUILTIN_PLOT_FIRST_LORE) p += '\n\n' + window._BUILTIN_PLOT_FIRST_LORE;
  return p;
}

// ===== 消息渲染 =====


function addMsg(page, role, text, scene) {
  var log = page.querySelector('#ens-log');
  if (!log) return saveChatMsg(role,text,scene);
  var div = document.createElement('div');
  var chars = _state.current || [];
  var idx = log.querySelectorAll('.miss-entry').length;
  var time = formatTime((window.TimeWorld ? window.TimeWorld.getNow() : Date.now()));

  if (role === 'user') {
    // 用户消息 - miss-entry is-user结构（与历史加载完全一致）
    var userName = _state.userName || '我';
    div.className = 'miss-entry is-user';
    div.setAttribute('data-msg-idx', idx);
    div.innerHTML =
      '<button class="miss-entry-head" type="button">' +
        '<div class="miss-entry-person">' +
          '<div class="miss-msg-avatar">' + userAvatarHtml(null) + '</div>' +
          '<div class="miss-entry-nameblock">' +
            '<div class="miss-msg-name">' + esc(userName) + '</div>' +
          '</div>' +
        '</div>' +
      '</button>' +
      '<div class="miss-entry-card">' +
        '<div class="miss-msg-text">' + esc(text) + '</div>' + renderEnsembleFocus(scene) +
        '<div class="miss-entry-footer">' +
          '<span>' + esc(time) + '</span>' +
          '<button type="button" class="miss-entry-more" data-idx="' + idx + '" title="更多"><i class="ens-icon ens-icon--more" aria-hidden="true"></i></button>' +
          '<button type="button" class="miss-entry-delete" data-idx="' + idx + '" title="删除"><i class="ens-icon ens-icon--delete" aria-hidden="true"></i></button>' +
        '</div>' +
      '</div>';
  } else {
    // AI叙事 - miss-entry is-char结构（与历史加载完全一致）
    div.className = 'miss-entry is-char';
    div.setAttribute('data-msg-idx', idx);

    var charsHTML = renderEnsembleTurns(text, chars, scene);
    div.innerHTML =
      '<div class="miss-entry-card">' +
        '<div class="ens-narr-body">' + charsHTML + '</div>' + renderEnsembleBriefs(scene) +
        '<div class="miss-entry-footer">' +
          '<span>' + esc(time) + '</span>' +
          '<button type="button" class="miss-entry-more" data-idx="' + idx + '" title="更多"><i class="ens-icon ens-icon--more" aria-hidden="true"></i></button>' +
          '<button type="button" class="miss-entry-delete" data-idx="' + idx + '" title="删除"><i class="ens-icon ens-icon--delete" aria-hidden="true"></i></button>' +
        '</div>' +
      '</div>';
  }

  return saveChatMsg(role, text, scene).then(function(id) {
    if (!log.isConnected) return id;
    div.setAttribute('data-mid', id);
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    bindMsgActions(page);
    return id;
  });
}

function addSysMsg(page, text) {
  var log = page.querySelector('#ens-log');
  if (!log) return;
  var div = document.createElement('div');
  div.className = 'ens-system-msg';
  div.textContent = text;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function castForRow(row) {
  const present = row.presentCharIds || row.participantIds;
  const roster = _state.chars || _state.current || [];
  return Array.isArray(present) ? roster.filter(c => present.includes(c.char.id)) : roster;
}

function renderEnsembleFocus(row) {
  const focus = row?.sceneFocus;
  const mode = {speak:'先回应我',stage:'只交代场景',listen:'我先旁听'}[row?.sceneFloor];
  const label = mode ? '<small>' + esc(mode) + '</small>' : '';
  if (!focus?.note) return label;
  return label + '<details class="ens-round-details"><summary>给' + esc(focus.name) + '的提示</summary><p>' +
    esc(focus.note) + '</p></details>';
}

function renderEnsembleBriefs(row) {
  if (!Array.isArray(row?.sceneBriefs) || !row.sceneBriefs.length) return '';
  return '<details class="ens-round-details ens-round-briefs"><summary>本轮角色思路</summary>' +
    row.sceneBriefs.filter(brief=>brief && typeof brief==='object').map(brief => '<section><strong>' + esc(brief.name) + '</strong>' +
      '<dl><dt>重点</dt><dd>' + esc(brief.focus) + '</dd><dt>态度</dt><dd>' + esc(brief.stance) +
      '</dd><dt>打算</dt><dd>' + esc(brief.next) + '</dd></dl>' +
      (Array.isArray(brief.people) && brief.people.length ? '<ul>' + brief.people.filter(Boolean).map(person => '<li><span>对' +
        esc(person.targetId === null ? '你' : person.name) + '</span><p>' + esc(person.feeling) + '</p></li>').join('') + '</ul>' : '') +
      (Array.isArray(brief.evidence) && brief.evidence.length ? '<ul>' + brief.evidence.filter(Boolean).map(source => '<li><span>' + esc(source.label) +
        (source.recordedAt ? ' · 记录于 ' + esc(source.recordedAt) : '') + '</span><p>' + esc(source.text) + '</p></li>').join('') +
        '</ul>' : '') + '</section>').join('') + '</details>';
}

function renderEnsembleTurns(text, cast, row) {
  const turns = window.EnsembleScene?.storedTurns(row);
  const segments = turns ? turns.map(turn => {
    const char = cast.find(c => c.char.id === turn.speakerId)?.char;
    const name = char ? chName(char) : turn.name;
    return {
      name,
      avatarHtml: turn.speakerId === null ? '' : avatarHtml(char?.avatar, name),
      bodyHtml: turn.speakerId === null
        ? '<div class="ens-text-env">' + esc(turn.lines.map(l => l.text).join('\n')) + '</div>'
        : renderNarrLines(turn.lines.map(l => '（' + window.EnsembleScene.labels[l.kind] + '）' + l.text))
    };
  }) : parseNarrationSegments(text, cast);
  return segments.map(seg =>
    '<div class="ens-char-unit">' +
    (seg.avatarHtml ? '<div class="ens-char-head"><div class="ens-char-avatar">' + seg.avatarHtml +
      '</div><div class="ens-char-name">' + esc(seg.name) + '</div></div>' : '') +
    seg.bodyHtml + '</div>'
  ).join('') || '<div class="ens-text-env">' + esc(text) + '</div>';
}

// ===== 叙事文本解析 =====
// ===== 叙事文本解析（格式固化版） =====
// 固化格式：角色名单独一行；每行以（心）（动）（言）标记开头
// （心）心理/环境 → 浅灰 #999  （动）动作 → #333  （言）台词 → #111加粗
// 无标记的旧文本走启发式回退；行首不是角色名的行绝不再乱切段
function parseNarrationSegments(text, chars) {
  if (!text) return [];
  var lines = String(text).split('\n').map(function(l) { return l.trim(); }).filter(function(l) { return l; });

  const nameMap = new Map();
  for (const {char} of chars || []) {
    for (const name of new Set([char.nick, char.name, char.wechatName].filter(Boolean))) {
      const prior = nameMap.get(name);
      nameMap.set(name, nameMap.has(name) && prior?.id !== char.id ? null : char);
    }
  }
  const known = [...nameMap.keys()].sort((a, b) => b.length - a.length);
  function matchLineStart(line) {
    const t = line.replace(/^\*\*(.+?)\*\*/, '$1').trim();
    const name = known.find(n => t === n || t.startsWith(n + '：') || t.startsWith(n + ':'));
    if (!name) return null;
    return { name, rest: t.slice(name.length).replace(/^[：:]\s*/, '') };
  }

  var segments = [];
  var cur = null;

  function flush() {
    if (!cur) return;
    if (cur.lines.length) {
      segments.push({
        name: cur.char ? chName(cur.char) : '未归属叙述',
        avatarHtml: cur.char ? avatarHtml(cur.char.avatar, chName(cur.char)) : '',
        bodyHtml: renderNarrLines(cur.lines)
      });
    }
    cur = null;
  }

  lines.forEach(function(line) {
    var hit = matchLineStart(line);
    if (hit) {
      flush();
      var ch = nameMap.get(hit.name) || null;
      cur = { char: ch, lines: [] };
      if (hit.rest) cur.lines.push(hit.rest);
    } else {
      if (cur?.char && cur.lines.length && !/^[（(](心|动|言)[）)]/.test(line)) flush();
      if (!cur) cur = { char: null, lines: [] };
      cur.lines.push(line);
    }
  });
  flush();
  return segments;
}

// 逐行渲染：（心）（动）（言）标记优先，无标记按引号+关键词回退
function renderNarrLines(linesArr) {
  return linesArr.map(function(line) {
    return renderNarrLine(line);
  }).join('');
}

function renderNarrLine(line) {
  var t = (line || '').trim();
  if (!t) return '';

  // 固化标记：（心）（动）（言）
  var m = t.match(/^[（(]\s*([心动言])\s*[）)]\s*/);
  if (m) {
    var tag = m[1];
    var rest = t.substring(m[0].length).trim();
    if (!rest) return '';
    if (tag === '\u8a00') return '<div class="ens-text-dialogue">' + esc(rest) + '</div>';
    if (tag === '\u52a8') return '<div class="ens-text-action">' + esc(rest) + '</div>';
    return '<div class="ens-text-env">' + esc(rest) + '</div>';
  }

  // 无标记回退：引号内=台词，引号外按动作/心理分色
  var out = '';
  var re = /([“「"][^”」"]*[”」"])/g;
  var last = 0;
  var mm;
  while ((mm = re.exec(t)) !== null) {
    if (mm.index > last) out += renderPlainPart(t.substring(last, mm.index));
    out += '<div class="ens-text-dialogue">' + esc(mm[1]) + '</div>';
    last = mm.index + mm[1].length;
  }
  if (last < t.length) out += renderPlainPart(t.substring(last));
  return out || '<div class="ens-text-env">' + esc(t) + '</div>';
}

function renderPlainPart(part) {
  var t = (part || '').trim();
  if (!t) return '';
  if (isAction(t)) return '<div class="ens-text-action">' + esc(t) + '</div>';
  return '<div class="ens-text-env">' + esc(t) + '</div>';
}

function isDialogue(line) {
  if (line.indexOf('\u201c') !== -1 && line.indexOf('\u201d') !== -1) return true;
  if (line.indexOf('\u300c') !== -1 && line.indexOf('\u300d') !== -1) return true;
  if (line.indexOf('\u2018') !== -1 && line.indexOf('\u2019') !== -1) return true;
  return false;
}

function isAction(line) {
  var kw = ['轻轻','缓缓','看向','站起','坐下','转身','微笑','皱眉','点头','摇头','叹了口气','叹气','伸出手','低下头','抬起头','走来','离开','说道','开口','沉默','注视','走到','靠','握','拉','推','端','拿','放','抱','拍','摸','揉','挥','扬','垂','蹲','躺','倚','凑','挡','拦','递','接','掏','翻','关上','打开','起身','回头','抬眼','眯眼','眨眼','咬','抿','撇','笑','哭','哼','耸肩','挑眉','歪头'];
  for (var i = 0; i < kw.length; i++) {
    if (line.indexOf(kw[i]) !== -1) return true;
  }
  // 「了/着/过」结尾的行为叙述也归动作
  if (/[了着过][。！？…]*$/.test(line) && !/想|觉得|心|脑|念|忆|盼|愿|怕|惊|疑/.test(line)) return true;
  return false;
}

function formatTime(ts) {
  var d = new Date(ts);
  var h = d.getHours().toString().padStart(2, '0');
  var m = d.getMinutes().toString().padStart(2, '0');
  return h + ':' + m;
}

function showTyping(page) {
  var log = page.querySelector('#ens-log');
  if (!log) return;
  var el = document.createElement('div');
  el.className = 'ens-typing';
  el.id = 'ens-typing';
  el.innerHTML = '<span></span><span></span><span></span>';
  log.appendChild(el);
  log.scrollTop = log.scrollHeight;
}

function hideTyping(page) {
  var el = page.querySelector('#ens-typing');
  if (el) el.remove();
}

// ===== 人员管理 =====
function showCastModal(page) {
  var all = _state.chars || [];
  var cur = _state.current || [];

  // 请离/加入后同步刷新header头像组
  function refreshHeaderCast() {
    var header = page.querySelector('.ens-header');
    if (!header) return;
    var oldCast = header.querySelector('.ens-header-cast');
    if (oldCast) oldCast.remove();
    var titleEl = header.querySelector('.ens-header-title');
    var chars = _state.current || [];
    var castAvatars = chars.map(function(c) {
      return '<div class="ens-header-cast-avatar">' + avatarHtml(c.char.avatar, chName(c.char)) + '</div>';
    }).join('');
    if (titleEl) {
      titleEl.outerHTML =
        '<span class="ens-header-title">' + esc(chars.map(function(c) { return chName(c.char); }).join('、')) + '</span>' +
        '<div class="ens-header-cast">' + castAvatars + '</div>';
    }
  }

  var overlay = document.createElement('div');
  overlay.className = 'sheet-overlay';
  var modal = document.createElement('div');
  modal.className = 'center-modal ens-personnel-modal';

  var h =
    '<div class="sheet-title">现场人员</div>' +
    '<div class="ens-personnel-list">' +
    '<div class="ens-section-label">在场</div>';
  cur.forEach(function(c) {
    h +=
      '<div class="ens-person-row">' +
        '<div class="miss-avatar">' + avatarHtml(c.char.avatar, chName(c.char)) + '</div>' +
        '<div class="ens-person-name">' + esc(chName(c.char)) + '</div>' +
        '<button class="ens-remove-btn" data-index="' + cur.indexOf(c) + '">移除</button>' +
      '</div>';
  });
  h += '<div class="ens-section-label">不在场</div>';
  all.filter(function(c) {
    return !cur.find(function(x) { return x.char.id === c.char.id; });
  }).forEach(function(c) {
    h +=
      '<div class="ens-person-row">' +
        '<div class="miss-avatar">' + avatarHtml(c.char.avatar, chName(c.char)) + '</div>' +
        '<div class="ens-person-name">' + esc(chName(c.char)) + '</div>' +
        '<button class="ens-add-btn" data-index="' + all.indexOf(c) + '">加入</button>' +
      '</div>';
  });
  h +=
    '</div>' +
    '<div class="sheet-actions"><button class="btn-pill btn-full" id="ens-cast-close">关闭</button></div>';
  modal.innerHTML = h;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
  requestAnimationFrame(function() {
    overlay.classList.add('show');
    modal.classList.add('show');
  });

  function close() {
    overlay.classList.remove('show');
    modal.classList.remove('show');
    setTimeout(function() { overlay.remove(); modal.remove(); }, 300);
  }

  modal.querySelectorAll('.ens-remove-btn').forEach(function(b) {
    b.onclick = function() {
      const ch = cur[Number(b.dataset.index)];
      _state.current = (_state.current || []).filter(item => item !== ch);
      if (ch) addSysMsg(page, chName(ch.char) + ' 离开了聊天');
      rememberEnsembleSession(_state);
      close();
      refreshHeaderCast();
      setTitle(page, '群像 · ' + _state.current.length + '人在线');
    };
  });

  modal.querySelectorAll('.ens-add-btn').forEach(function(b) {
    b.onclick = function() {
      const ch = all[Number(b.dataset.index)];
      if (ch && !(_state.current || []).includes(ch)) {
        _state.current.push(ch);
        addSysMsg(page, chName(ch.char) + ' 加入了聊天');
        rememberEnsembleSession(_state);
      }
      close();
      refreshHeaderCast();
      setTitle(page, '群像 · ' + _state.current.length + '人在线');
    };
  });

  var closeBtn = modal.querySelector('#ens-cast-close');
  if (closeBtn) closeBtn.onclick = close;
  overlay.onclick = close;
}

// ===== 剧本设置 =====
var SCRIPT_CFG = 'ens_script_cfg';
var SCRIPT_HIST = 'ens_script_hist';

async function getScriptCfg(uid) {
  try { var r = await db.config.get(SCRIPT_CFG + '_' + uid); return r ? r.value : null; }
  catch(e) { return null; }
}
async function saveScriptCfg(uid, c) {
  try { await db.config.put({ key: SCRIPT_CFG + '_' + uid, value: c }); }
  catch(e) { /* ignore */ }
}
async function getScriptHist(uid) {
  try { var r = await db.config.get(SCRIPT_HIST + '_' + uid); return r ? r.value : []; }
  catch(e) { return []; }
}
async function saveScriptHist(uid, d) {
  try {
    var h = await getScriptHist(uid);
    h.unshift(Object.assign({}, d, { savedAt: Date.now() }));
    if (h.length > 20) h.length = 20;
    await db.config.put({ key: SCRIPT_HIST + '_' + uid, value: h });
  } catch(e) { /* ignore */ }
}

function openScriptSettings(page, uid, chars) {
  setState(page, { view: 'script-settings', uid: uid, chars: chars });
  setTitle(page, '剧本设置');
  var body = page.querySelector('#ens-body');
  if (!body) return;

  body.innerHTML =
    '<div class="ens-page-header">' +
      '<div class="ens-page-icon"><i class="ens-icon ens-icon--book" aria-hidden="true"></i></div>' +
      '<div class="ens-page-title">剧本设置</div>' +
      '<div class="ens-page-desc">设置参数，AI生成剧本</div>' +
    '</div>' +
    '<div class="ens-script-settings">' +
      '<div class="miss-section-title">叙事视角</div>' +
      '<div class="ens-radio-group">' +
        '<label class="ens-radio-item"><input type="radio" name="ens-p" value="first"><span>第一人称</span></label>' +
        '<label class="ens-radio-item"><input type="radio" name="ens-p" value="third" checked><span>第三人称</span></label>' +
      '</div>' +
      '<div class="miss-section-title">写作风格</div>' +
      '<div class="ens-radio-group">' +
        '<label class="ens-radio-item"><input type="radio" name="ens-s" value="daily" checked><span>轻松日常</span></label>' +
        '<label class="ens-radio-item"><input type="radio" name="ens-s" value="mystery"><span>悬疑推理</span></label>' +
        '<label class="ens-radio-item"><input type="radio" name="ens-s" value="fantasy"><span>奇幻冒险</span></label>' +
        '<label class="ens-radio-item"><input type="radio" name="ens-s" value="romance"><span>虐心言情</span></label>' +
      '</div>' +
      '<div class="miss-section-title">世界书</div>' +
      '<div class="ens-toggle-row">' +
        '<span>Apollo Protocol</span>' +
        '<label class="ens-toggle"><input type="checkbox" id="ens-wb"><span class="ens-toggle-slider"></span></label>' +
      '</div>' +
      '<div class="miss-section-title">故事主题</div>' +
      '<input type="text" class="ens-input-field" id="ens-theme" placeholder="如：校园恋爱">' +
      '<div class="miss-section-title">额外设定</div>' +
      '<textarea class="ens-textarea-field" id="ens-extra" placeholder="额外要求"></textarea>' +
      '<div class="ens-settings-actions">' +
        '<button class="btn-pill" id="ens-gen">生成剧本</button>' +
        '<button class="btn-ghost" id="ens-hist">历史剧本</button>' +
      '</div>' +
    '</div>';

  var genBtn = body.querySelector('#ens-gen');
  if (genBtn) genBtn.onclick = function() { generateScript(page, uid, chars); };
  var histBtn = body.querySelector('#ens-hist');
  if (histBtn) histBtn.onclick = function() { showHistory(page, uid, chars); };
}

async function generateScript(page, uid, chars) {
  var body = page.querySelector('#ens-body');
  if (!body) return;
  var p = body.querySelector('input[name="ens-p"]:checked');
  var s = body.querySelector('input[name="ens-s"]:checked');
  var wb = body.querySelector('#ens-wb');
  var th = body.querySelector('#ens-theme');
  var ex = body.querySelector('#ens-extra');
  var cfg = {
    p: p ? p.value : 'third',
    s: s ? s.value : 'daily',
    wb: wb ? wb.checked : false,
    theme: th ? th.value.trim() : '',
    extra: ex ? ex.value.trim() : ''
  };
  await saveScriptCfg(uid, cfg);

  body.innerHTML =
    '<div class="miss-loading"><i class="ens-icon ens-icon--busy" aria-hidden="true"></i></div>' +
    '<div style="text-align:center;color:#8a8a8a;margin-top:12px;">AI生成剧本中...</div>';

  try {
    var descs = chars.map(function(c) { return c.char.name + '：' + (c.char.description || '无'); }).join('\n');
    var sn = { daily:'轻松日常', mystery:'悬疑推理', fantasy:'奇幻冒险', romance:'虐心言情' };
    var prompt = '为以下角色生成剧本框架：\n\n角色：\n' + descs + '\n\n视角：' + (cfg.p==='first'?'第一人称':'第三人称') + '\n风格：' + (sn[cfg.s]||cfg.s) + '\n';
    if (cfg.theme) prompt += '主题：' + cfg.theme + '\n';
    if (cfg.extra) prompt += '额外：' + cfg.extra + '\n';
    prompt += '\n返回JSON：{"title":"","premise":"","characters":[{"name":"","role":"","setting":""}],"preview":"","keywords":[""]}';

    var sys = '你是剧本创作AI，严格返回JSON。';
    sys += '\n\n## 群像内置活人感世界书\n' + window.ENSEMBLE_LIFE_LORE;
    try { if (window._BUILTIN_PLOT_FIRST_LORE) sys += '\n\n' + window._BUILTIN_PLOT_FIRST_LORE; } catch(e) { /* ignore */ }
    if (cfg.wb && window._APOLLO_PROTOCOL) sys += '\n\n' + window._APOLLO_PROTOCOL;

    var reply = await window.callAI([{ role:'system', content:sys }, { role:'user', content:prompt }], { narrativeStyle:true,responseFormat:'json_object', charAntiDrift:true, shiliOwnerUid:uid, shiliActorIds:chars.map(c=>(c.char||c).id), relationshipScene:'ensemble', noMemoryJournal:true });
    var data = JSON.parse(reply.replace(/```json\n?/g,'').replace(/```\n?/g,'').trim());
    await saveScriptHist(uid, data);
    showScriptPreview(page, uid, chars, cfg, data);
  } catch(e) {
    console.error('[ensemble] generate error:', e);
    window.toast && window.toast('生成失败');
    openScriptSettings(page, uid, chars);
  }
}

function showScriptPreview(page, uid, chars, cfg, data) {
  setState(page, { view: 'script-preview', uid: uid, chars: chars, cfg: cfg, scriptData: data });
  setTitle(page, '剧本预览');
  var body = page.querySelector('#ens-body');
  if (!body) return;

  var h =
    '<div class="ens-script-preview">' +
    '<div class="ens-script-title">' + esc(data.title || '未命名') + '</div>';

  h += '<div class="ens-script-section"><div class="ens-script-label">前提</div><div class="ens-script-text">' + esc(data.premise || '') + '</div></div>';

  h += '<div class="ens-script-section"><div class="ens-script-label">角色</div>';
  (data.characters || []).forEach(function(c) {
    h += '<div class="ens-script-char"><strong>' + esc(c.name) + '</strong> - ' + esc(c.role || '') +
      '<div class="ens-script-char-desc">' + esc(c.setting || '') + '</div></div>';
  });
  h += '</div>';

  h += '<div class="ens-script-section"><div class="ens-script-label">预览</div><div class="ens-script-text">' + esc(data.preview || '') + '</div></div>';

  h += '<div class="ens-script-section"><div class="ens-script-label">关键词</div><div class="ens-keywords">';
  (data.keywords || []).forEach(function(k) { h += '<span class="ens-keyword">#' + esc(k) + '</span>'; });
  h += '</div></div>';

  h += '<div class="ens-script-actions">' +
    '<button class="btn-pill" id="ens-start">开始剧本</button>' +
    '<button class="btn-ghost" id="ens-retry">重新生成</button>' +
  '</div></div>';
  body.innerHTML = h;

  var startBtn = body.querySelector('#ens-start');
  if (startBtn) {
    startBtn.onclick = function() {
      enterMeet(page,uid,chars,undefined,null,data);
    };
  }
  var retryBtn = body.querySelector('#ens-retry');
  if (retryBtn) retryBtn.onclick = function() { openScriptSettings(page, uid, chars); };
}

async function showHistory(page, uid, chars) {
  setState(page, { view: 'script-history', uid: uid, chars: chars });
  setTitle(page, '历史剧本');
  var body = page.querySelector('#ens-body');
  if (!body) return;
  var list = await getScriptHist(uid);

  if (!list.length) {
    body.innerHTML =
      '<div class="ens-empty">' +
        '<div class="ens-empty-icon"><i class="ens-icon ens-icon--clock" aria-hidden="true"></i></div>' +
        '<div class="ens-empty-title">暂无历史剧本</div>' +
      '</div>';
    return;
  }

  var h = '<div class="miss-section-title">历史剧本</div><div class="miss-list">';
  list.forEach(function(s, i) {
    var d = s.savedAt ? new Date(s.savedAt).toLocaleDateString() : '';
    h +=
      '<button class="miss-row" data-i="' + i + '">' +
        '<div class="miss-row-main">' +
          '<div class="miss-row-title">' + esc(s.title || '未命名') + '</div>' +
          '<div class="miss-row-sub">' + esc(s.preview || '').slice(0, 50) + '</div>' +
        '</div>' +
        '<div class="ens-history-date">' + esc(d) + '</div>' +
      '</button>';
  });
  h += '</div>';
  body.innerHTML = h;

  body.querySelectorAll('.miss-row').forEach(function(r) {
    r.onclick = function() {
      var i = parseInt(r.dataset.i);
      if (list[i]) showScriptPreview(page, uid, chars, {}, list[i]);
    };
  });
}

// ===== 聊天保存/加载 =====
// ===== 消息存取（统一过滤器，修"文案丢失"） =====
function getSessionId() {
  // 按"参与者组合"稳定生成会话ID：同一群人=同一会话，重进历史不丢
  // （全选角池 _state.chars 参与生成，请离/加入不改ID，历史归属稳定——Codex审查意见已考虑）
  if (_state.sessionId) return _state.sessionId;
  var list = _state.chars || _state.current || [];
  var ids = list.map(function(c) { return c.char.id; }).sort(function(a, b) { return a - b; });
  return (_state.uid || 0) + '_ens_' + ids.join('-');
}

function queryMsgRows(state=_state) {
  // 恢复出的旧记录按具体ID读取，避免同一个角色的不同场次混入。
  var sid = state.sessionId || state.uid+'_ens_'+(state.chars || state.current || []).map(({char})=>char.id).sort((a,b)=>a-b).join('-');
  var sessCharIds = (state.chars || state.current || []).map(function(c) { return c.char.id; });
  const legacyRowIds=state.legacyRowIds;
  const uid = state.uid;
  const owners = String(uid) === String(Number(uid)) ? [String(uid),Number(uid)] : [uid];
  return db.offlineChats.where('ownerUid').anyOf(owners).toArray().then(function(all) {
    return all.filter(function(m) {
      if (String(m.ownerUid) !== String(uid) || m.mode !== 'ensemble' || m.ended || m.deleted || m.isDeleted) return false;
      if (m.sessionId) return m.sessionId === sid;
      if (Array.isArray(legacyRowIds)) return legacyRowIds.includes(m.id);
      return sessCharIds.indexOf(m.charId) !== -1;
    }).sort(function(a, b) { return (a.createdAt||0) - (b.createdAt||0) || a.id-b.id; });
  });
}

function saveChatMsg(role,text,scene){
  const state=_state;
  const task=saveChatMsgInternal(role,text,scene);
  state.pendingWrites=state.pendingWrites||[];
  state.pendingWrites.push(task);
  const removePending=()=>{state.pendingWrites=state.pendingWrites.filter(pending=>pending!==task);};
  task.then(()=>{
    removePending();
    state.saveError=null;
  },error=>{
    removePending();
    state.saveError=error;
    if(state===_state && String(window._wechatUid)===String(state.uid)) window.toast?.('群像记录保存失败，可重试保存');
  });
  return task;
}
async function persistOfflineEdit(id,patch){var result=await db.offlineChats.update(id,patch);var row=await db.offlineChats.get(id);if(row&&!row.ensembleDraft&&window.ShiliBridge)try{await window.ShiliBridge.markForRescan(db,row.ownerUid,'offline',id);}catch(e){console.warn('[拾礼] 线下消息已保存，礼物待补扫',e.message||e);}return result;}
async function saveChatMsgInternal(role, text, scene) {
  try {
    if (!_state.uid || String(window._wechatUid) !== String(_state.uid) || !db.offlineChats || _state._loading) throw new Error('微信账号已切换，记录未保存');
    const state=_state,ownerUid = state.uid;
    var id = await db.offlineChats.add({
      ownerUid,
      chatId: 0,
      charId: _state.current && _state.current[0] ? _state.current[0].char.id : 0,
      sessionId: getSessionId(),
      participantIds: (_state.chars || []).map(function(c){return c.char.id}),
      presentCharIds: (_state.current || []).map(function(c){return c.char.id}),
      speakerName: role === 'user' ? (_state.userName || '用户') : '群像记录（各角色分段标注）',
      mode: 'ensemble',
      memoryJournalScene: state.mode === 'script' ? 'script' : 'meet',
      ensembleDraft: true,
      role: role,
      content: text,
      ...(role === 'user' ? {storyUserAudience:scene?.storyUserAudience || null,sceneFloor:scene?.sceneFloor || null,sceneFocus:scene?.sceneFocus || null} : {}),
      ...(role !== 'user' && scene ? {sceneTurns:scene.sceneTurns, scenePremise:scene.scenePremise, sceneHandoff:scene.sceneHandoff, sceneAutonomous:scene.sceneAutonomous, storyPlanUpdates:scene.storyPlanUpdates,sceneBriefs:scene.sceneBriefs} : {}),
      createdAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
      realCreatedAt: Date.now(),
      timeMode: window.TimeWorld?.isEnabled?.()?'virtual':'real',
    });
    await rememberEnsembleSession(state);
    return id;
  } catch(e) { console.error('[ensemble] save:', e); throw e; }
}

async function loadChatHistory(page) {
  const state=_state;
  try {
    if (!_state.uid || !db.offlineChats) return;
    if (_state._historyLoaded) return;
    _state._loading = true;

    var log = page.querySelector('#ens-log');
    if (!log) { _state._loading = false; return; }

    const draftState=_state;
    const draftKey=sceneDraftKey(draftState);
    const draft=await db.config.get(draftKey).catch(error=>{console.warn('[群像原文读取]',error);return null;});
    var rows = await queryMsgRows(state);
    if (draftState !== _state || String(window._wechatUid)!==String(draftState.uid)) return;

    if (!rows.length && draft?.value?.content) renderSceneDraft(page,draftKey,draft.value.content);
    if (!rows.length) {
      await renderSceneResponses(page,state);
      state._historyLoaded = true; return;
    }

    var userName = _state.userName || '\u6211';
    log.innerHTML = rows.map(function(m, i) {
      var isUser = m.role === 'user';
      var name = userName;
      var avHtml = isUser ? userAvatarHtml(null) : '';
      var time = formatTime(m.createdAt || 0);
      var rank = '#' + (i + 1);

      if (!isUser) {
        var charsHTML;
        try {charsHTML=renderEnsembleTurns(m.content || '', castForRow(m), m);}
        catch(error) {console.warn('[群像旧消息格式]',error);charsHTML='<div class="ens-text-env">'+esc(m.content || '')+'</div>';}
        return '<article class="miss-entry is-char" data-msg-idx="' + i + '" data-mid="' + (m.id || '') + '">' +
          '<div class="miss-entry-card">' +
            '<div class="ens-narr-body">' + charsHTML + '</div>' + renderEnsembleBriefs(m) +
            '<div class="miss-entry-footer">' +
              '<span>' + esc(time) + '</span>' +
              '<button type="button" class="miss-entry-more" data-idx="' + i + '" title="\u66f4\u591a"><i class="ens-icon ens-icon--more" aria-hidden="true"></i></button>' +
              '<button type="button" class="miss-entry-delete" data-idx="' + i + '" title="\u5220\u9664"><i class="ens-icon ens-icon--delete" aria-hidden="true"></i></button>' +
            '</div>' +
          '</div>' +
        '</article>';
      }

      return '<article class="miss-entry is-user" data-msg-idx="' + i + '" data-mid="' + (m.id || '') + '">' +
        '<button class="miss-entry-head" type="button">' +
          '<div class="miss-entry-person">' +
            '<div class="miss-msg-avatar">' + avHtml + '</div>' +
            '<div class="miss-entry-nameblock">' +
              '<div class="miss-msg-name">' + esc(name) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="miss-entry-floor">' + esc(rank) + '</div>' +
        '</button>' +
        '<div class="miss-entry-card">' +
          '<div class="miss-msg-text">' + esc(m.content || '') + '</div>' + renderEnsembleFocus(m) +
          '<div class="miss-entry-footer">' +
            '<span>' + esc(time) + '</span>' +
              '<button type="button" class="miss-entry-more" data-idx="' + i + '" title="\u66f4\u591a"><i class="ens-icon ens-icon--more" aria-hidden="true"></i></button>' +
              '<button type="button" class="miss-entry-delete" data-idx="' + i + '" title="\u5220\u9664"><i class="ens-icon ens-icon--delete" aria-hidden="true"></i></button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    log.scrollTop = log.scrollHeight;

    if (draft?.value?.content) renderSceneDraft(page,draftKey,draft.value.content);
    await renderSceneResponses(page,state);
    // Bind three-dot menu actions
    bindMsgActions(page);

    state._historyLoaded = true;
  } catch(e) {
    console.error('[ensemble] load:', e);
    if (state===_state && String(window._wechatUid)===String(state.uid)) {
      state._historyLoaded=false;
      const log=page.querySelector('#ens-log');
      if (log) {
        log.innerHTML='<div class="ens-returned-draft"><p>历史消息暂时读取失败，记录未删除。</p><button type="button" data-history-retry>重新读取</button></div>';
        log.querySelector('[data-history-retry]').onclick=()=>{if(state===_state)state.historyReady=loadChatHistory(page);};
      }
      window.toast?.('群像历史读取失败，请点重新读取');
    }
  } finally {
    state._loading=false;
  }
}

function bindMsgActions(page) {
  var log = page.querySelector('#ens-log');
  if (!log) return;

  // 按数据库ID精确定位（行号在删除后会错位，Codex审查意见）
  function rowIdOf(btn) {
    var a = btn.closest('.miss-entry');
    return a ? (parseInt(a.getAttribute('data-mid')) || 0) : 0;
  }

  // Delete button
  log.querySelectorAll('.miss-entry-delete').forEach(function(btn) {
    btn.onclick = function(e) {
      e.stopPropagation();
      var article = btn.closest('.miss-entry');
      if (!article) return;
      var idx = parseInt(btn.dataset.idx);
      var mid = rowIdOf(btn);
      // Show confirm
      if (confirm('\u786e\u5b9a\u5220\u9664\u8fd9\u6761\u6d88\u606f\uff1f')) {
        article.remove();
        // Remove from db
        try {
          if (mid) { db.offlineChats.delete(mid); }
          else {
            queryMsgRows().then(function(rows) {
              if (rows[idx]) db.offlineChats.delete(rows[idx].id);
            });
          }
        } catch(e) {}
      }
    };
  });

  // More button - show edit/regenerate popup
  log.querySelectorAll('.miss-entry-more').forEach(function(btn) {
    btn.onclick = function(e) {
      e.stopPropagation();
      var article = btn.closest('.miss-entry');
      if (!article) return;
      var idx = parseInt(btn.dataset.idx);
      var isUser = article.classList.contains('is-user');

      // Remove any existing popup
      var oldPopup = document.getElementById('ens-msg-popup');
      if (oldPopup) oldPopup.remove();

      var popup = document.createElement('div');
      popup.id = 'ens-msg-popup';
      popup.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:1001;background:#fff;border-radius:12px;padding:16px;width:240px;box-shadow:0 8px 40px rgba(0,0,0,0.15);';
      popup.innerHTML =
        '<button style="width:100%;height:40px;border:none;background:none;text-align:left;font-size:14px;cursor:pointer;border-bottom:1px solid #eee" id="popup-edit"><i class="ens-icon ens-icon--edit" aria-hidden="true" style="margin-right:8px"></i>\u7f16\u8f91</button>' +
        (isUser ? '' : '<button style="width:100%;height:40px;border:none;background:none;text-align:left;font-size:14px;cursor:pointer;border-bottom:1px solid #eee" id="popup-regen"><i class="ens-icon ens-icon--retry" aria-hidden="true" style="margin-right:8px"></i>\u91cd\u65b0\u751f\u6210</button>') +
        '<button style="width:100%;height:40px;border:none;background:none;text-align:left;font-size:14px;cursor:pointer;color:#c41c1c" id="popup-delete"><i class="ens-icon ens-icon--delete" aria-hidden="true" style="margin-right:8px"></i>\u5220\u9664</button>';
      document.body.appendChild(popup);

      var overlay2 = document.createElement('div');
      overlay2.style.cssText = 'position:fixed;inset:0;z-index:1000;';
      document.body.appendChild(overlay2);

      function closePopup() { popup.remove(); overlay2.remove(); }
      overlay2.onclick = closePopup;

      // Edit
      var editBtn = popup.querySelector('#popup-edit');
      if (editBtn) editBtn.onclick = async function() {
        closePopup();
        try {
          const row = await db.offlineChats.get(rowIdOf(btn));
          if (!row || String(row.ownerUid) !== String(window._wechatUid)) return;
          const text = prompt('编辑消息', row.content);
          if (!text?.trim() || text === row.content) return;
          await persistOfflineEdit(row.id, {
            content:text, sceneTurns:null, scenePremise:null, sceneHandoff:null, storyPlanUpdates:null,sceneBriefs:null,
            ...(isUser ? {storyUserAudience:_state.mode !== 'script'
              ? window.EnsembleScene.userAudience(text,castForRow(row)) : null} : {})
          });
          const body = article.querySelector('.miss-msg-text, .ens-narr-body');
          article.querySelector('.ens-round-briefs')?.remove();
          if (!body) return;
          if (isUser) body.textContent = text;
          else body.innerHTML = renderEnsembleTurns(text, castForRow(row));
        } catch (error) { window.toast?.(error.message || '编辑未保存'); }
      };

      // Regenerate
      var regenBtn = popup.querySelector('#popup-regen');
      if (regenBtn) regenBtn.onclick = async function() {
        closePopup();
        const state = _state;
        if (state.sending) return;
        let returnedText='',returnedRecovery;
        state.sending = true;
        showTyping(page);
        try {
          await state.historyReady;
          const row = await db.offlineChats.get(rowIdOf(btn));
          if (!row || row.role === 'user' || String(row.ownerUid) !== String(state.uid) ||
              (row.sessionId && row.sessionId !== getSessionId())) throw Error('找不到这条群像回复');
          const result = await requestEnsembleTurn(page, '重新演出选中的这轮，承接它之前的剧情。', row);
          returnedText=result.content;
          returnedRecovery=result.responseRecovery;
          const current = await db.offlineChats.get(row.id);
          if (state !== _state || String(window._wechatUid) !== String(state.uid) || current?.content !== row.content) {
            throw Error('原记录已变更，请重新打开后再试');
          }
          const {responseRecovery,...savedResult}=result;
          await persistOfflineEdit(row.id, savedResult);
          await window.GenerationRecovery?.commit(db,result.responseRecovery);
          const body = article.querySelector('.ens-narr-body');
          if (body) body.innerHTML = renderEnsembleTurns(result.content, castForRow(row), result);
          article.querySelector('.ens-round-briefs')?.remove();
          body?.insertAdjacentHTML('afterend',renderEnsembleBriefs(result));
        } catch (error) {
          if (returnedText && !error.generatedText) error.generatedText=returnedText;
          if (returnedRecovery?.keys?.length) error.responseBackupKey=returnedRecovery.keys.at(-1);
          await preserveSceneDraft(page,state,error);
          window.toast?.(error.message || '重新生成失败');
        } finally {
          state.sending = false;
          if (state === _state) hideTyping(page);
        }
      };

      // Delete
      var delBtn = popup.querySelector('#popup-delete');
      if (delBtn) delBtn.onclick = function() {
        closePopup();
        if (confirm('\u786e\u5b9a\u5220\u9664\u8fd9\u6761\u6d88\u606f\uff1f')) {
          article.remove();
          try {
            var mid = rowIdOf(btn);
            if (mid) { db.offlineChats.delete(mid); }
            else {
              queryMsgRows().then(function(rows) {
                if (rows[idx]) db.offlineChats.delete(rows[idx].id);
              });
            }
          } catch(e) {}
        }
      };
    };
  });
}

async function archiveEnsembleRecords(owner,rows) {
  if (!rows.length) return;
  const archiveId = 'ensemble:'+rows[0].id+'-'+rows.at(-1).id;
  await db.transaction('rw',db.offlineChats,async()=>{
    if (String(window._wechatUid) !== String(owner)) throw Error('群像账号已切换');
    for (const row of rows) {
      const current = await db.offlineChats.get(row.id);
      if (!current || String(current.ownerUid) !== String(owner) || current.content !== row.content || current.ended) {
        throw Error('总结期间原文已变更，请重新打开会话');
      }
      await db.offlineChats.update(row.id,{ended:true,ensembleDraft:false,ensembleArchiveId:archiveId});
    }
  });
  const letterActors = rows.flatMap(row=>row.presentCharIds || row.participantIds || []);
  window.XingePost?.observe('ensemble',owner,letterActors,rows.at(-1).id);
  for (const row of rows.filter(row=>row.role !== 'user')) {
    try { await window.ShiliBridge?.markForRescan(db,owner,'offline',row.id); }
    catch (error) { console.warn('[拾礼] 归档后待补扫',error.message); }
  }
}

async function deleteEnsembleRecords(owner,rows,archived) {
  const ids = new Set(rows.map(row=>row.id));
  const session=_state.sessionId;
  await db.transaction('rw',db.offlineChats,db.memories,db.memoryRuns,db.config,async()=>{
    if (String(window._wechatUid) !== String(owner)) throw Error('群像账号已切换');
    const current = await db.offlineChats.bulkGet([...ids]);
    if (current.some(row=>!row || row.mode !== 'ensemble' || String(row.ownerUid) !== String(owner) ||
      Boolean(row.ended) !== archived)) throw Error('该段记录已变更，请重新打开');
    const removedRuns = (await db.memoryRuns.toArray()).filter(run=>String(run.ownerUid) === String(owner) &&
      run.sourceType === 'ensemble' && ((run.sourceRecords || []).some(row=>ids.has(row.id)) ||
        ids.has(run.fromMsgId) || ids.has(run.toMsgId)));
    const runIds = new Set(removedRuns.map(run=>run.id));
    const sourceKeys = new Set(removedRuns.map(run=>run.sourceKey).filter(Boolean));
    const memoryIds = new Set(removedRuns.flatMap(run=>run.memoryIds || []));
    const memories = (await db.memories.toArray()).filter(memory=>String(memory.ownerUid) === String(owner) &&
      (memoryIds.has(memory.id) || runIds.has(memory.sourceRunId) || sourceKeys.has(memory.sourceKey)));
    await db.memories.bulkDelete(memories.map(memory=>memory.id));
    await db.memoryRuns.bulkDelete([...runIds]);
    await window.MemoryJournal?.removeEnsembleSources(owner,ids,runIds,new Set(memories.map(memory=>memory.id)));
    await db.offlineChats.bulkDelete([...ids]);
    if (!archived && session) await window.GenerationRecovery?.discard(db,owner,value=>value.kind==='ensemble' && value.sessionId===session);
  });
}

function ensembleArchives(rows) {
  const groups = new Map();
  let legacyKey = '';
  let previousLegacyGroup = null;
  for (const row of rows) {
    const date = new Date(row.createdAt).toLocaleDateString();
    if (row.ensembleArchiveId) {
      if (!groups.has(row.ensembleArchiveId)) groups.set(row.ensembleArchiveId,{date,rows:[]});
      groups.get(row.ensembleArchiveId).rows.push(row);
      previousLegacyGroup = null;
    } else {
      const key = date+':'+String(row.sessionId || row.charId);
      if (key !== legacyKey || !previousLegacyGroup) {
        legacyKey = key;
        previousLegacyGroup = {date,rows:[]};
        groups.set('legacy:'+row.id,previousLegacyGroup);
      }
      previousLegacyGroup.rows.push(row);
    }
  }
  return [...groups.values()];
}

// ===== 设置页 =====
async function openEnsembleSettings(page, uid, chars) {
  var body = page.querySelector('#ens-body');
  if (!body || !page.isConnected || String(window._wechatUid)!==String(uid)) return;

  setState(page, {view:'settings',uid});
  const view = _state;

  const active=()=>page.isConnected && !page.classList.contains('is-closing') && _state===view && String(window._wechatUid)===String(uid);
  setTitle(page,'群像设置');
  const settingsButton=page.querySelector('#ens-settings-btn');
  if (settingsButton) settingsButton.disabled=true;
  var charNames = (chars || []).map(function(c) { return chName(c.char); }).join('\u3001');
  var firstChar = chars && chars.length > 0 ? chars[0].char : null;

  var h =
    '<div class="ens-settings-page">' +

    // 目标角色
    '<div class="ens-settings-target">' +
      '<div class="miss-avatar">' + (firstChar ? avatarHtml(firstChar.avatar, chName(firstChar)) : '<span>?</span>') + '</div>' +
      '<div>' +
        '<div class="ens-settings-target-name">' + esc(charNames) + '</div>' +
        '<div class="ens-settings-target-sub">' + (_state.mode === 'script' ? '剧本模式' : '见面模式') + '</div>' +
      '</div>' +
    '</div>' +

    // 回复字数
    '<div class="ens-settings-section">' +
      '<div class="ens-settings-label">每轮全部角色的正文总字数</div>' +
      '<p>50–6000 字。含标点，不含空白、角色名和角色思路。每轮只请求一次。未达范围时可手动重试。</p>' +
      '<div class="ens-word-grid">' +
        '<label class="ens-field-label"><span>最少</span><input class="input-field" id="ens-min-words" type="number" min="50" max="6000" step="1" value="' + (_state.minWords || 200) + '"></label>' +
        '<label class="ens-field-label"><span>最多</span><input class="input-field" id="ens-max-words" type="number" min="50" max="6000" step="1" value="' + (_state.maxWords || 600) + '"></label>' +
      '</div>' +
    '</div>' +

    // 叙述人称
    '<div class="ens-settings-section">' +
      '<div class="ens-settings-label">叙述人称</div>' +
      '<select class="input-field" id="ens-narrative">' +
        '<option value="first"' + ((_state.narrative || 'third') === 'first' ? ' selected' : '') + '>第一人称</option>' +
        '<option value="second"' + ((_state.narrative || 'third') === 'second' ? ' selected' : '') + '>第二人称</option>' +
        '<option value="third"' + ((_state.narrative || 'third') === 'third' ? ' selected' : '') + '>第三人称</option>' +
      '</select>' +
    '</div>' +

    // 会话管理
    '<div class="ens-settings-section">' +
      '<div class="ens-settings-label">会话管理</div>' +
      '<button class="btn-ghost" id="ens-summary" style="width:100%;margin:8px 0 0;">总结并结束此次见面</button>' +
      '<button class="btn-ghost" id="ens-clear" style="width:100%;margin:8px 0 0;">删除这次对话</button>' +
    '</div>' +

    // 过往见面记录
    '<div class="ens-settings-section">' +
      '<div class="ens-settings-label">过往见面记录</div>'+
      '<div id="ens-archive-list" aria-live="polite"><p>正在读取过往记录…</p></div></div>'+
    '<button class="btn-pill" id="ens-settings-save" style="width:100%;margin-top:16px;">保存设置</button>' +
    '</div>';

  body.innerHTML = h;
  body.scrollTop=0;
  try {
    if (window.NarrativeStyle) body.querySelector('.ens-settings-page').insertAdjacentHTML('afterbegin',window.NarrativeStyle.row());
  } catch(error) {console.warn('[群像文风入口]',error);}

  var saveBtn = body.querySelector('#ens-settings-save');
  if (saveBtn) {
    saveBtn.onclick = function() {
      if (!active()) return;
      var minEl = body.querySelector('#ens-min-words');
      var maxEl = body.querySelector('#ens-max-words');
      var narrEl = body.querySelector('#ens-narrative');
      try {
        const limits=window.EnsembleScene.wordLimits(minEl?.value,maxEl?.value);
        const value={minWords:limits.min,maxWords:limits.max,narrative:narrEl?.value || 'third'};
        localStorage.setItem('ensemble_settings:'+_state.uid,JSON.stringify(value));
        Object.assign(_state,value);
      } catch (error) {
        window.toast?.(error.message);
        return;
      }
      window.toast && window.toast('设置已保存');
      renderChat(page);
    };
  }

  function bindArchives(archives) {
    body.querySelectorAll('.ens-history-clickable').forEach(button=>{
      const archive = archives[Number(button.dataset.archive)];
      const open = showDelete=>{if(active())_ensShowHistoryDay(page,archive.date,archive.rows,uid,chars,showDelete);};
      let timer;
      let start;
      let held = false;
      function cancelPress() { clearTimeout(timer); start = null; }
      button.onpointerdown = event=>{
        if (event.button !== 0) return;
        held = false;
        start = {x:event.clientX,y:event.clientY};
        timer = setTimeout(()=>{ held=true; open(true); },550);
      };
      button.onpointermove = event=>{
        if (start && Math.hypot(event.clientX-start.x,event.clientY-start.y)>10) cancelPress();
      };
      button.onpointerup = button.onpointercancel = button.onpointerleave = cancelPress;
      button.oncontextmenu = event=>{
        event.preventDefault();
        cancelPress();
        if (!held) { held=true; open(true); }
      };
      button.onclick = event=>{
        if (held && event.detail) { held=false; return; }
        open(false);
      };
    });
  }

  body.querySelector('#ens-clear').onclick = async function() {
    if (!active()) return;
    const state = _state;
    if (state.summaryPending || !confirm('删除这次对话及关联记忆？')) return;
    state.summaryPending = true;
    try {
      await Promise.all(state.pendingWrites || []);
      await deleteEnsembleRecords(uid,await queryMsgRows(),false);
      clearSavedEnsembleSession(uid);
      if (_state === state) renderChat(page);
    } catch (error) { window.toast?.(error.message || '删除失败'); }
    finally { state.summaryPending = false; if (String(_state.uid) === String(uid)) _state.summaryPending = false; }
  };

  var summaryBtn = body.querySelector('#ens-summary');
  if (summaryBtn) {
    summaryBtn.onclick = function() { if(active())summarizeAndEnd(page); };
  }

  async function refreshArchives() {
    const list=body.querySelector('#ens-archive-list');
    if (!active() || !list) return;
    list.innerHTML='<p>正在读取过往记录…</p>';
    try {
      const archives=await loadEnsembleArchives(uid);
      if (!active() || !list.isConnected) return;
      list.innerHTML=archives.length?'<p>点按查看，长按可删除。</p>'+archives.map(({date,rows},index)=>{
        const time=new Date(rows[0].createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
        return '<button type="button" class="ens-history-item ens-history-clickable" data-archive="'+index+'"><span>'+esc(date+' '+time)+
          '</span><span class="ens-history-count">'+rows.length+'条</span></button>';
      }).join(''):'<p>暂无记录</p>';
      bindArchives(archives);
    } catch(error) {
      console.warn('[群像过往记录]',error);
      if (!active() || !list.isConnected) return;
      list.innerHTML='<p>过往记录暂未读取成功，其他设置仍可使用。</p><button type="button" class="btn-ghost" data-retry-archives>重新读取</button>';
      list.querySelector('[data-retry-archives]').onclick=refreshArchives;
    }
  }
  await refreshArchives();
}

async function loadEnsembleArchives(uid) {
  const owners=String(uid)===String(Number(uid))?[String(uid),Number(uid)]:[uid];
  const history=(await db.offlineChats.where('ownerUid').anyOf(owners).filter(row=>
    String(row.ownerUid)===String(uid) && row.mode==='ensemble' && row.ended && !row.deleted && !row.isDeleted
  ).toArray()).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0) || b.id-a.id);
  return ensembleArchives(history);
}

// ===== [v6.5.6] 过往见面记录：按日查看 + 重新总结 =====
function _ensShowHistoryDay(page,dateStr,rows,owner,chars,showDelete) {
  const dayMsgs = rows.slice().sort((a,b)=>a.createdAt-b.createdAt || a.id-b.id);
  var overlay = document.createElement('div');
  overlay.className = 'ens-history-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(30,32,36,0.45);z-index:600;display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;transition:opacity 200ms ease-out';
  var box = document.createElement('div');
  box.style.cssText = 'background:#fff;border-radius:18px;width:100%;max-width:520px;max-height:82vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(40,50,64,0.18);transform:scale(0.96);transition:transform 220ms cubic-bezier(0.23,1,0.32,1)';
  var rowsHtml = dayMsgs.length ? dayMsgs.map(function(m) {
    var isU = m.role === 'user';
    return '<div style="margin:10px 0;padding:10px 14px;border-radius:12px;background:' + (isU ? 'rgba(107,125,141,0.08)' : '#f6f7f9') + '">' +
      '<div style="font-size:11px;color:#9aabab;margin-bottom:4px">' + (isU ? '用户' : '角色') + (m.createdAt ? ' · ' + esc(new Date(m.createdAt).toLocaleString()) : '') + '</div>' +
      '<div style="font-size:14px;line-height:1.65;color:#2d2b2e;white-space:pre-wrap;word-break:break-word">' + (isU ? esc(m.content || '') : renderEnsembleTurns(m.content || '', castForRow(m), m)) + '</div></div>';
  }).join('') : '<div style="padding:24px;text-align:center;color:#9aabab;font-size:13px">当天没有可显示的消息</div>';
  box.innerHTML =
    '<div style="padding:16px 20px;border-bottom:1px solid rgba(107,125,141,0.1);display:flex;align-items:center;justify-content:space-between;flex-shrink:0">' +
      '<div><div style="font-size:16px;font-weight:600;color:#2d2b2e">' + esc(showDelete ? '管理见面记录 · '+dateStr : dateStr) + '</div>' +
      '<div style="font-size:11px;color:#9aabab;margin-top:2px">' + dayMsgs.length + '条记录</div></div>' +
      '<button class="ens-history-close" type="button" aria-label="关闭记录" style="width:36px;height:36px;border-radius:50%;border:1px solid rgba(107,125,141,0.15);background:#fff;cursor:pointer;color:#6b7d8d;font-size:15px"><i class="ens-icon ens-icon--close" aria-hidden="true"></i></button>' +
    '</div>' +
    '<div style="flex:1;overflow-y:auto;padding:6px 20px 12px;-webkit-overflow-scrolling:touch">' + rowsHtml + '</div>' +
    '<div style="padding:14px 20px;border-top:1px solid rgba(107,125,141,0.1);flex-shrink:0">' +
      '<button class="ens-history-resum" style="width:100%;padding:13px;border-radius:12px;border:none;background:#6b7d8d;color:#fff;font-size:14px;font-weight:600;cursor:pointer;transition:transform 160ms ease-out"><i class="ens-icon ens-icon--retry" aria-hidden="true" style="margin-right:8px"></i>重新总结这次见面</button>' +
      '<button class="btn-ghost ens-history-delete" type="button">删除这次见面记录</button>' +
    '</div>';
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  requestAnimationFrame(function() {
    overlay.style.opacity = '1';
    box.style.transform = 'scale(1)';
  });
  function close() {
    overlay.style.opacity = '0';
    box.style.transform = 'scale(0.96)';
    setTimeout(function() { overlay.remove(); }, 220);
  }
  overlay.addEventListener('click', function(e) { if (e.target === overlay) close(); });
  box.querySelector('.ens-history-close').addEventListener('click', close);

  const deleteButton = box.querySelector('.ens-history-delete');
  const summarizeButton = box.querySelector('.ens-history-resum');
  if (showDelete) deleteButton.focus();
  deleteButton.onclick = async ()=>{
    if (!confirm('删除这次见面记录和关联记忆？此操作无法撤销。')) return;
    deleteButton.disabled = summarizeButton.disabled = true;
    try {
      await deleteEnsembleRecords(owner,dayMsgs,true);
      close();
      if (page.isConnected && _state.view === 'settings' && String(_state.uid) === String(owner)) {
        await openEnsembleSettings(page,owner,chars);
      }
    } catch (error) {
      window.toast?.(error.message || '删除失败');
      deleteButton.disabled = summarizeButton.disabled = false;
    }
  };
  summarizeButton.addEventListener('click', async function() {
    if (!dayMsgs.length) { window.toast && window.toast('这一天没有可总结的内容'); return; }
    var btn = this;
    btn.disabled = deleteButton.disabled = true;
    btn.innerHTML = '<i class="ens-icon ens-icon--busy" aria-hidden="true" style="margin-right:8px"></i>正在重新总结...';
    try {
      if (!window.WanWanMemory || !window.WanWanMemory.summarizeMeeting) throw new Error('记忆系统未加载');
      var uid = owner;
      if (String(window._wechatUid) !== String(uid)) throw Error('群像账号已切换');
      var groups = new Map();
      dayMsgs.filter(function(m) { return String(m.ownerUid) === String(uid) && m.mode === 'ensemble'; }).forEach(function(m) {
        (m.presentCharIds || m.participantIds || []).forEach(function(id) {
          var key = String(id) + ':' + String(m.sessionId || 'legacy');
          if (!groups.has(key)) groups.set(key, { charId: id, sessionId: m.sessionId || 'legacy', rows: [] });
          groups.get(key).rows.push(m);
        });
      });
      if (!groups.size) throw new Error('当天记录缺少在场角色，无法安全重新总结');
      for (var group of groups.values()) {
        var ch = await db.characters.get(group.charId);
        if (!ch || ch.type === 'user') continue;
        var chat = await db.chats.where('[ownerUid+charId]').equals([uid, ch.id]).first();
        var chatId = chat && chat.id || await db.chats.add({ownerUid:uid,charId:ch.id,createdAt:WanWanRuntime.now(),realCreatedAt:Date.now(),unread:0});
        var records = group.rows.sort(function(a,b){return Number(a.createdAt)-Number(b.createdAt)});
        if (!(await WanWanMemory.getEnsembleEvidence(records,ch.id,uid,Infinity)).length) continue;
        var sourceId = group.sessionId + ':' + dayMsgs[0].id + '-' + dayMsgs[dayMsgs.length-1].id;
        var result = await window.WanWanMemory.summarizeMeeting(chatId, ch.id, uid, sourceId, records, records[records.length-1].createdAt, {sourceType:'ensemble',participants:records[0].presentCharIds || [],force:true,sourceSnapshot:records,originalEnsembleSession:group.sessionId});
        if (!result || !result.ok) throw new Error((ch.name || '角色') + '总结失败，原文已保留');
      }
      btn.innerHTML = '<i class="ens-icon ens-icon--check" aria-hidden="true" style="margin-right:8px"></i>总结完成';
      window.toast && window.toast('已重新总结这次见面'); // 日期不进toast，防二次解析
      setTimeout(close, 900);
    } catch(e) {
      console.error('[ensemble] resummarize error:', e);
      btn.disabled = deleteButton.disabled = false;
      btn.innerHTML = '<i class="ens-icon ens-icon--retry" aria-hidden="true" style="margin-right:8px"></i>重新总结这次见面';
      window.toast && window.toast('总结失败：' + (e.message || '未知错误'));
    }
  });
}

// ===== 见面总结 =====
async function summarizeAndEnd(page,stay = true) {
  const state = _state;
  if(_state.summaryPending || _state.sending)return;_state.summaryPending=true;
  try{
    await Promise.all(_state.pendingWrites||[]);
    if(_state.saveError)throw _state.saveError;
    var rows=await queryMsgRows();
    if(!rows.length)throw new Error('没有可总结的聊天记录');
    var participants=new Set();
    rows.forEach(function(m){(m.presentCharIds||m.participantIds||(_state.chars||[]).map(function(c){return c.char.id})).forEach(function(id){participants.add(id)})});
    var failures=[];
    let summarized=0;
    for(var id of participants){
      var ch=await db.characters.get(id);if(!ch||ch.type==='user')continue;
      var source=rows.filter(function(m){return (m.presentCharIds || m.participantIds || []).includes(id)});
      if (!(await WanWanMemory.getEnsembleEvidence(source,id,state.uid,Infinity)).length) continue;
      var chat=await db.chats.where('[ownerUid+charId]').equals([_state.uid,ch.id]).first();
      var chatId=chat&&chat.id||await db.chats.add({ownerUid:_state.uid,charId:ch.id,createdAt:WanWanRuntime.now(),realCreatedAt:Date.now(),unread:0});
      var sourceId=getSessionId()+':'+rows[0].id+'-'+rows[rows.length-1].id;
      try{
        var result=await WanWanMemory.summarizeMeeting(chatId,ch.id,_state.uid,sourceId,source,WanWanRuntime.now(),{sourceType:'ensemble',participants:Array.from(participants),sourceSnapshot:source,originalEnsembleSession:source[0].sessionId || 'legacy'});
        if(!result||!result.ok)failures.push(ch.name);
        else summarized++;
      }catch(e){failures.push(ch.name);console.error('[ensemble] 总结待重试',e)}
    }
    if(failures.length)throw new Error(failures.join('、')+'总结失败，原文已保留，可重试');
    if (!summarized) throw Error('没有角色能够总结这段对话，原文已保留');
    await archiveEnsembleRecords(state.uid,rows);
    if (state !== _state) return false;
    clearSavedEnsembleSession(state.uid);
    window.toast?.('各角色的独立记忆已保存，原文已归档');
    state.summaryPending = false;
    if (stay) renderChat(page);
    return true;
  }catch(e){window.toast&&toast(e.message||'总结失败，原文已保留');}
  finally{state.summaryPending=false;}
}

// ===== 记忆读取 =====
async function loadMemoriesForChars(chars, uid, recentMessages, session, fullCast = chars, actorRecord, onEnsembleEvidence) {
  const countAliases = new Map();
  const people = fullCast.map(({char}) => {
    const aliases = [...new Set([char.nick, char.name, char.wechatName].map(x => String(x || '').trim()).filter(x => x.length > 1))];
    for (const alias of aliases) countAliases.set(alias, (countAliases.get(alias) || 0) + 1);
    return { id:char.id, aliases };
  });
  if (!(await window.WanWanMemory.getSettings(null)).enabled) return '';
  const parts = [];
  for (const {char} of chars) {
    const peers = people.filter(p => p.id !== char.id).map(p => ({
      ...p, aliases:p.aliases.filter(alias => countAliases.get(alias) === 1)
    }));
    const options = {readOnly:true, skipEmbedding:true, includeStoryContinuity:true, ensemblePeers:peers, ensembleSession:session,onEnsembleEvidence};
    const context = await window.WanWanMemory?.getMemoryContext(null, char.id, uid, recentMessages.slice(-12), options);
    parts.push(chName(char) + '的记忆（角色 ID ' + JSON.stringify(char.id) + '）：\n' + (context || '无可用总结') +
      (actorRecord?.knowledge.length ? '\n【我曾听到或表达的原话，推测不等于事实】\n' + JSON.stringify(actorRecord.knowledge) : ''));
  }
  if (String(window._wechatUid) !== String(uid)) throw Error('读取群像记忆时账号已切换');
  return '各段记忆只属于段首角色。旁白可用于安排场景，角色不能知道别人的私有经历或私聊。\n' + parts.join('\n\n');
}
