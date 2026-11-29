// ensemble.js - 群像模块（一体化）
// 参考：SillyTavern group-chats.js 架构
// 功能：账号选择、角色多选、见面模式、剧本模式、动态人员

window.showEnsemblePage = async function() {
  if (!window._wechatUid) { window.toast && window.toast('请先登录微信账号'); return; }
  window.toast && window.toast('群像打开中...');
  try {
    var old = document.getElementById('ens-page');
    if (old) old.remove();

    var page = document.createElement('div');
    page.id = 'ens-page';
    page.className = 'full-page ens-page';
    page.innerHTML =
      '<div class="ens-header">' +
        '<button class="ens-header-back" id="ens-back"><i class="fa fa-angle-left"></i></button>' +
        '<span class="ens-header-title" id="ens-title">群像</span>' +
      '</div>' +
      '<div class="ens-body" id="ens-body"></div>';

    var backBtn = page.querySelector('#ens-back');
    if (backBtn) backBtn.onclick = function() { handleBack(page); };
    window.openPage(page);

    // Load user avatar and name from database
    try {
      var uid = window._wechatUid;
      if (uid) {
        _state.uid = uid;
        var user = await window.getCharacter(uid);
        if (user) {
          _state.userName = user.name || user.nick || '\u6211';
          _state.userAvatar = user.avatar || '';
        }
      }
    } catch(e) { console.warn('[ensemble] load user:', e); }

    // Check for active session (temporary exit auto-resume)
    var activeSession = null;
    try { activeSession = JSON.parse(localStorage.getItem('ensemble_active_session') || 'null'); } catch(e) {}
    if (activeSession && uid && String(activeSession.uid) === String(uid) && activeSession.chars && activeSession.chars.length) {
      // Auto-resume: reload characters and enter chat
      var reloadedChars = [];
      try {
        var fullChars = await Promise.all(activeSession.chars.map(function(c) { return window.getCharacter(c.id); }));
        reloadedChars = fullChars.filter(function(ch) { return ch && ch.type !== 'user' && (!ch.ownerUid || String(ch.ownerUid) === String(uid)); }).map(function(ch) { return { char: ch }; });
      } catch(e) {}
      if (reloadedChars.length) {
        _state._historyLoaded = false;
        enterMeet(page, activeSession.uid, reloadedChars, activeSession.sessionId);
        return;
      }
    }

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
  if (page) page.remove();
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
    '<div style="font-size:16px;font-weight:600;margin-bottom:16px;color:#111">\u9000\u51fa\u804a\u5929</div>' +
    '<button id="exit-temp" style="width:100%;height:44px;margin-bottom:10px;border:1px solid #dedbd6;border-radius:6px;background:#fff;font-size:14px;font-weight:500;cursor:pointer">\u4e34\u65f6\u9000\u51fa</button>' +
    '<div style="font-size:11px;color:#999;margin-bottom:12px">\u9000\u51fa\u540e\u91cd\u65b0\u6253\u5f00\u76f4\u63a5\u8fdb\u5165\u804a\u5929</div>' +
    '<button id="exit-save" style="width:100%;height:44px;margin-bottom:10px;border:1px solid #dedbd6;border-radius:6px;background:#fff;font-size:14px;font-weight:500;cursor:pointer">\u76f4\u63a5\u9000\u51fa</button>' +
    '<div style="font-size:11px;color:#999;margin-bottom:12px">\u4fdd\u5b58\u5230\u5386\u53f2\u8bb0\u5f55\uff0c\u91cd\u65b0\u6253\u5f00\u8fdb\u9009\u62e9\u9875\u9762</div>' +
    '<button id="exit-cancel" style="width:100%;height:36px;border:none;background:none;font-size:13px;color:#999;cursor:pointer">\u53d6\u6d88</button>';
  document.body.appendChild(overlay);
  document.body.appendChild(modal);

  function close() { overlay.remove(); modal.remove(); }
  modal.querySelector('#exit-cancel').onclick = close;
  overlay.onclick = close;

  modal.querySelector('#exit-temp').onclick = function() {
    // Temporary exit: save session to localStorage, close page
    // Re-opening will auto-resume
    close();
    try {
      localStorage.setItem('ensemble_active_session', JSON.stringify({
        uid: _state.uid,
        chars: (_state.chars || []).map(function(c) { return { id: c.char.id, name: chName(c.char) }; }),
        currentIds: (_state.current || []).map(function(c) { return c.char.id; }),
        mode: _state.mode || 'meet',
        sessionId: getSessionId()
      }));
    } catch(e) {}
    window.closePage('ens-page');
  };

  modal.querySelector('#exit-save').onclick = async function() {
    // Direct exit: save to history, close page
    // Re-opening goes to account selection
    close();
    try {
      localStorage.removeItem('ensemble_active_session');
      if (_state.uid && db.offlineChats) {
        var charNames = (_state.current || []).map(function(c) { return chName(c.char); }).join('\u3001');
        var now = Date.now();
        await db.config.put({
          key: 'ensemble_history_' + now,
          value: {
            uid: _state.uid,
            chars: (_state.chars || []).map(function(c) { return { id: c.char.id, name: chName(c.char) }; }),
        currentIds: (_state.current || []).map(function(c) { return c.char.id; }),
            mode: _state.mode || 'meet',
            charNames: charNames,
            endedAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
            msgCount: (_state.history || []).length
          }
        });
      }
    } catch(e) { console.error('[ensemble] save history:', e); }
    _state._historyLoaded = false;
    window.closePage('ens-page');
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
  setState(page, { view: 'accounts' });
  setTitle(page, '群像');
  var body = page.querySelector('#ens-body');
  if (!body) return;
  body.innerHTML = '<div class="miss-loading"><i class="fa fa-spinner fa-spin"></i></div>';

  var users = (await db.characters.where('type').equals('user').toArray()).filter(function(u) { return String(u.id) === String(window._wechatUid || ''); });
  users.sort(function(a,b) { return (b.id||0)-(a.id||0); });

  if (!users.length) {
    body.innerHTML =
      '<div class="ens-empty">' +
        '<div class="ens-empty-icon"><i class="fa fa-user-plus"></i></div>' +
        '<div class="ens-empty-title">请先登录微信账号</div>' +
        '<div class="ens-empty-desc">登录后使用当前身份进入群像</div>' +
      '</div>';
    return;
  }

  var h =
    '<div class="ens-page-header">' +
      '<div class="ens-page-icon"><i class="fa-solid fa-users-viewfinder"></i></div>' +
      '<div class="ens-page-title">选择身份</div>' +
      '<div class="ens-page-desc">选择微信账号开始群像</div>' +
    '</div>' +
    '<div class="miss-list">';
  users.forEach(function(u) {
    h +=
      '<button class="miss-row" data-uid="' + u.id + '">' +
        '<div class="miss-avatar">' + avatarHtml(u.avatar, u.name) + '</div>' +
        '<div class="miss-row-main">' +
          '<div class="miss-row-title">' + esc(u.name) + '</div>' +
          '<div class="miss-row-sub">' + esc(u.description || '微信账号') + '</div>' +
        '</div>' +
        '<i class="fa fa-angle-right"></i>' +
      '</button>';
  });
  h += '</div>';
  body.innerHTML = h;

  body.querySelectorAll('.miss-row').forEach(function(r) {
    r.onclick = function() {
      var uid = parseInt(r.dataset.uid);
      var u = users.find(function(x) { return x.id === uid; });
      _state.userName = u ? (u.name || '我') : '我';
      _state.userAvatar = u ? (u.avatar || '') : '';
      renderChars(page, uid);
    };
  });
}

// ===== 角色选择 =====
async function renderChars(page, uid) {
  if (!window._wechatUid || String(uid) !== String(window._wechatUid)) throw new Error('当前微信账号已切换');
  setState(page, { view: 'chars', uid: uid });
  setTitle(page, '选择角色');
  var body = page.querySelector('#ens-body');
  if (!body) return;
  body.innerHTML = '<div class="miss-loading"><i class="fa fa-spinner fa-spin"></i></div>';

  var chats = (await db.chats.toArray()).filter(function(c) { return String(c.ownerUid) === String(uid); });
  var items = [];
  for (var i = 0; i < chats.length; i++) {
    var ch = await window.getCharacter(chats[i].charId);
    if (ch && ch.type !== 'user' && (!ch.ownerUid || String(ch.ownerUid) === String(uid))) items.push({ chat: chats[i], char: ch });
  }

  if (!items.length) {
    body.innerHTML =
      '<div class="ens-empty">' +
        '<div class="ens-empty-icon"><i class="fa fa-user-group"></i></div>' +
        '<div class="ens-empty-title">还没有角色</div>' +
        '<div class="ens-empty-desc">请先在微信里和角色建立私聊</div>' +
      '</div>';
    return;
  }

  var sel = {};
  var h =
    '<div class="ens-page-header">' +
      '<div class="ens-page-icon"><i class="fa-solid fa-user-group"></i></div>' +
      '<div class="ens-page-title">选择角色</div>' +
      '<div class="ens-page-desc">可多选，至少选一个</div>' +
    '</div>' +
    '<div class="miss-list">';
  items.forEach(function(it) {
    h +=
      '<button class="miss-row ens-char-row" data-cid="' + it.char.id + '">' +
        '<div class="miss-avatar">' + avatarHtml(it.char.avatar, chName(it.char)) + '</div>' +
        '<div class="miss-row-main">' +
          '<div class="miss-row-title">' + esc(chName(it.char)) + '</div>' +
          '<div class="miss-row-sub">' + esc((it.char.description || '').slice(0, 40)) + '</div>' +
        '</div>' +
        '<div class="ens-check"><i class="fa fa-check" style="display:none"></i></div>' +
      '</button>';
  });
  h +=
    '</div>' +
    '<div class="ens-confirm-bar"><button class="btn-pill" id="ens-confirm" disabled>确认选择</button></div>';
  body.innerHTML = h;

  body.querySelectorAll('.ens-char-row').forEach(function(r) {
    r.onclick = function() {
      var cid = parseInt(r.dataset.cid);
      var ci = r.querySelector('.ens-check i');
      if (sel[cid]) {
        delete sel[cid];
        if (ci) ci.style.display = 'none';
        r.classList.remove('selected');
      } else {
        var it = items.find(function(x) { return x.char.id === cid; });
        sel[cid] = it;
        if (ci) ci.style.display = 'inline';
        r.classList.add('selected');
      }
      var confirmBtn = body.querySelector('#ens-confirm');
      if (confirmBtn) confirmBtn.disabled = Object.keys(sel).length === 0;
    };
  });

  var confirmBtn = body.querySelector('#ens-confirm');
  if (confirmBtn) {
    confirmBtn.onclick = function() {
      var chars = Object.values(sel);
      if (chars.length) renderModes(page, uid, chars);
    };
  }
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
      '<div class="ens-page-icon"><i class="fa-solid fa-wand-magic-sparkles"></i></div>' +
      '<div class="ens-page-title">选择模式</div>' +
      '<div class="ens-page-desc">和 ' + esc(names) + ' 一起开始</div>' +
    '</div>' +
    '<div class="ens-mode-grid">' +
      '<button class="ens-mode-card" data-mode="meet">' +
        '<div class="ens-mode-icon"><i class="fa-solid fa-people-group"></i></div>' +
        '<div class="ens-mode-title">见面模式</div>' +
        '<div class="ens-mode-desc">多人实时聊天，支持动态增删</div>' +
      '</button>' +
      '<button class="ens-mode-card" data-mode="script">' +
        '<div class="ens-mode-icon"><i class="fa-solid fa-book-open"></i></div>' +
        '<div class="ens-mode-title">剧本模式</div>' +
        '<div class="ens-mode-desc">AI生成剧本，进入故事世界</div>' +
      '</button>' +
    '</div>';

    '</div>' +
    '<div class="ens-mode-grid" style="padding:0 16px 16px">' +
      '<button class="ens-mode-card" data-mode="history">' +
        '<div class="ens-mode-icon"><i class="fa-solid fa-clock-rotate-left"></i></div>' +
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
function enterMeet(page, uid, chars, sessionId) {
  // sessionId按"参与者组合"稳定生成：同一群人=同一会话，历史不丢
  setState(page, { view: 'chat', mode: 'meet', uid: uid, chars: chars, current: chars.slice(), sessionId: sessionId || uid + '_ens_' + chars.map(function(c){return c.char.id}).sort(function(a,b){return a-b}).join('-'), participants: chars.map(function(c){return c.char.id}), pendingWrites: [] });
  try { var saved=JSON.parse(localStorage.getItem('ensemble_active_session')||'null');if(saved&&saved.sessionId===sessionId&&Array.isArray(saved.currentIds))_state.current=chars.filter(function(c){return saved.currentIds.map(String).includes(String(c.char.id))}); } catch(e){}
  setTitle(page, '群像 · ' + chars.length + '人在线');
  renderChat(page);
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
      '<div class="miss-compose">' +
        '<button class="miss-end-meet" id="ens-phone" type="button" title="\u624b\u673a"><i class="fa fa-mobile-screen"></i></button>' +
        '<button class="miss-end-meet" id="ens-cast" type="button" title="\u73b0\u573a\u4eba\u5458"><i class="fa-solid fa-users"></i></button>' +
        '<textarea class="miss-input" id="ens-input" rows="1" placeholder="\u8bf4\u70b9\u4ec0\u4e48..."></textarea>' +
        '<button class="miss-continue" id="ens-ai-gen" type="button" title="AI\u751f\u6210"><i class="fa-solid fa-wand-magic-sparkles"></i></button>' +
        '<button class="miss-send" id="ens-send" type="button" title="\u53d1\u9001"><i class="fa-solid fa-paper-plane"></i></button>' +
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
        '<button class="ens-header-more" id="ens-settings-btn"><i class="fa-solid fa-ellipsis"></i></button>';
    }
    var settingsBtn = header.querySelector('#ens-settings-btn');
    if (settingsBtn) {
      settingsBtn.onclick = function() { openEnsembleSettings(page, _state.uid, chars); };
    }
  }

  // 加载历史（标记去重）
  _state._historyLoaded = false;
  _state.historyReady = loadChatHistory(page);

  // 事件绑定
  var phone = body.querySelector('#ens-phone');
  if (phone) phone.onclick = function() { if (window.showWechatPage) window.showWechatPage(); };

  var cast = body.querySelector('#ens-cast');
  if (cast) cast.onclick = function() { showCastModal(page); };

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

// ===== AI生成 =====
async function doAIGenerate(page) {
  if (_state.sending) return;
  _state.sending = true;
  showTyping(page);
  var requestOwner = _state.uid, requestSession = getSessionId();
  try {
    if (_state.historyReady) await _state.historyReady;
    if (_state.pendingWrites?.length) await Promise.all(_state.pendingWrites);
    var sys = await buildGroupPrompt(_state.current, _state.mode, _state.scriptData);
    if(String(_state.uid)!==String(requestOwner)||String(window._wechatUid)!==String(requestOwner)||getSessionId()!==requestSession)throw new Error('账号或会话已切换');
    var msgs = [{ role: 'system', content: sys }];
    var hist = (_state.history || []).slice(-20);
    msgs = msgs.concat(hist);
    msgs.push({ role: 'user', content: '\u7ee7\u7eed\u5267\u60c5\uff0c\u8ba9\u89d2\u8272\u4eec\u81ea\u7136\u4e92\u52a8\u3002' });
    var reply = await window.callAI(msgs, { charAntiDrift:true,relationshipScene:'ensemble',shiliOwnerUid:_state.uid,shiliActorIds:(_state.current||[]).map(function(c){return c.char.id;}),shiliPublicOnly:(_state.current||[]).length>1 });
    if (String(_state.uid) !== String(requestOwner) || String(window._wechatUid) !== String(requestOwner) || getSessionId() !== requestSession) return;
    _state.history = (_state.history || []).concat([
      { role: 'user', content: '\u7ee7\u7eed\u5267\u60c5' },
      { role: 'assistant', content: reply }
    ]);
    hideTyping(page);
    addMsg(page, 'ai', reply);
  } catch(e) {
    console.error('[ensemble] ai gen error:', e);
    window.toast && window.toast('\u751f\u6210\u5931\u8d25');
    hideTyping(page);
  } finally {
    _state.sending = false;
  }
}

// ===== 发送 =====
async function doSend(page) {
  if (_state.sending) return;
  var input = page.querySelector('#ens-input');
  if (!input) return;
  var text = input.value.trim();
  if (!text) return;
  input.value = '';
  input.style.height = 'auto';

  if (_state.historyReady) await _state.historyReady;
  addMsg(page, 'user', text);
  _state.sending = true;
  showTyping(page);
  var requestOwner = _state.uid, requestSession = getSessionId();

  try {
    if (_state.historyReady) await _state.historyReady;
    if (_state.pendingWrites?.length) await Promise.all(_state.pendingWrites);
    var sys = await buildGroupPrompt(_state.current, _state.mode, _state.scriptData);
    if(String(_state.uid)!==String(requestOwner)||String(window._wechatUid)!==String(requestOwner)||getSessionId()!==requestSession)throw new Error('账号或会话已切换');
    var msgs = [{ role: 'system', content: sys }];
    var hist = (_state.history || []).slice(-20);
    msgs = msgs.concat(hist);
    msgs.push({ role: 'user', content: text });

    var reply = await window.callAI(msgs, { charAntiDrift:true,relationshipScene:'ensemble',shiliOwnerUid:_state.uid,shiliActorIds:(_state.current||[]).map(function(c){return c.char.id;}),shiliPublicOnly:(_state.current||[]).length>1 });
    if (String(_state.uid) !== String(requestOwner) || String(window._wechatUid) !== String(requestOwner) || getSessionId() !== requestSession) return;
    _state.history = (_state.history || []).concat([
      { role: 'user', content: text },
      { role: 'assistant', content: reply }
    ]);
    hideTyping(page);
    addMsg(page, 'ai', reply);
  } catch(e) {
    console.error('[ensemble] send error:', e);
    window.toast && window.toast('回复失败');
    hideTyping(page);
  } finally {
    _state.sending = false;
  }
}

// ===== 构建群聊提示词（参考SillyTavern） =====
async function buildGroupPrompt(chars, mode, scriptData) {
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
    memCtx = await loadMemoriesForChars(chars, _state.uid, (_state.history||[]).slice(-12));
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

  p += '## 用户\n用户（我）正在与这些角色互动。\n\n';

  p += '## \u56de\u590d\u683c\u5f0f\uff08\u4e25\u683c\u9075\u5b88\uff0c\u56fa\u5316\u6807\u8bb0\uff09\n';
  p += '\u6bcf\u6b21\u56de\u590d\u5fc5\u987b\u6309\u4ee5\u4e0b\u683c\u5f0f\u5199\uff0c\u6bcf\u4e2a\u89d2\u8272\u5355\u72ec\u4e00\u6bb5\uff0c\u6bb5\u9996\u5355\u72ec\u4e00\u884c\u5199\u89d2\u8272\u540d\uff1a\n';
  p += '\n';
  p += '\u683c\u5f0f\u793a\u4f8b\uff1a\n';
  p += '\u6e29\u666f\u7136\n';
  p += '\uff08\u5fc3\uff09\u4ed6\u770b\u7740\u7a97\u5916\u7684\u96e8\uff0c\u5fc3\u60f3\u4eca\u5929\u7684\u5929\u6c14\u771f\u4e0d\u9519\u3002\n';
  p += '\uff08\u52a8\uff09\u4ed6\u8f7b\u8f7b\u53f9\u4e86\u53e3\u6c14\uff0c\u8f6c\u8fc7\u5934\u3002\n';
  p += '\uff08\u8a00\uff09\u201c\u4eca\u5929\u7684\u5929\u6c14\u771f\u4e0d\u9519\u3002\u201d\n';
  p += '\n';
  p += '\u89c4\u5219\uff1a\n';
  p += '1. \u89d2\u8272\u540d\u5fc5\u987b\u5355\u72ec\u4e00\u884c\uff0c\u540e\u9762\u8ddf\u8be5\u89d2\u8272\u7684\u5168\u90e8\u63cf\u5199\u548c\u53f0\u8bcd\n';
  p += '2. \u6bcf\u884c\u5f00\u5934\u5fc5\u987b\u5e26\u6807\u8bb0\uff1a\uff08\u5fc3\uff09=\u5fc3\u7406\u6216\u73af\u5883\u63cf\u5199\u3001\uff08\u52a8\uff09=\u52a8\u4f5c\u795e\u6001\u3001\uff08\u8a00\uff09=\u89d2\u8272\u8bf4\u7684\u8bdd\n';
  p += '3. \u53f0\u8bcd\u7528\u4e2d\u6587\u53cc\u5f15\u53f7\u201c\u201d\u5305\u88f9\uff0c\u4e00\u884c\u53ea\u5199\u4e00\u53e5\u8bdd\u6216\u4e00\u6bb5\u63cf\u5199\n';
  p += '4. \u7981\u6b62\u4f7f\u7528\u661f\u53f7*\u3001\u52a0\u7c97**\u3001\u659c\u4f53_\u3001\u6ce2\u6d6a\u7ebf~\u7b49\u4efb\u4f55markdown\u6807\u8bb0\n';
  p += '5. \u6bcf\u6b21\u56de\u590d\u5fc5\u987b\u8ba9\u6240\u6709\u5728\u573a\u89d2\u8272\u90fd\u51fa\u573a\uff0c\u6bcf\u4e2a\u89d2\u8272\u5fc5\u987b\u6709\u81ea\u5df1\u72ec\u7acb\u7684\u6bb5\u843d\uff0c\u4e0d\u80fd\u628a\u6240\u6709\u89d2\u8272\u5199\u5728\u540c\u4e00\u6bb5\n';
  p += '6. \u53ea\u80fd\u5199\u4e0a\u9762\u5217\u51fa\u7684\u5728\u573a\u89d2\u8272\uff0c\u4e0d\u5728\u573a\u7684\u4eba\u7edd\u5bf9\u4e0d\u80fd\u51fa\u573a\u3001\u4e0d\u80fd\u6709\u52a8\u4f5c\u548c\u53f0\u8bcd\n';
  var minW = _state.minWords || 200; var maxW = _state.maxWords || 600;
  p += '7. ' + minW + '-' + maxW + '\u5b57\n';

  // 已离场角色清单——请离后彻底退场（M/N病根）
  try {
    var removedNames = (_state.chars || []).map(function(c) { return chName(c.char); })
      .filter(function(n) { return !(chars || []).some(function(c) { return chName(c.char) === n; }); });
    if (removedNames.length) {
      p += '\n\u8b66\u544a\uff1a' + removedNames.join('\u3001') + ' \u5df2\u7ecf\u79bb\u5f00\u573a\u666f\uff01\u4ed6\u4eec\u7edd\u5bf9\u4e0d\u80fd\u518d\u51fa\u73b0\uff0c\u4e0d\u80fd\u6709\u4efb\u4f55\u63cf\u5199\u3001\u52a8\u4f5c\u6216\u53f0\u8bcd\u3002\n';
    }
  } catch(e) {}

  // 世界书注入
  try { if (window._BUILTIN_ANTI_DRIFT_LORE) p += '\n\n' + window._BUILTIN_ANTI_DRIFT_LORE; } catch(e) { /* ignore */ }
  try { if (window._BUILTIN_PLOT_FIRST_LORE) p += '\n\n' + window._BUILTIN_PLOT_FIRST_LORE; } catch(e) { /* ignore */ }

  return p;
}

// ===== 消息渲染 =====
function stripMarkdown(text) {
  if (!text) return '';
  // Remove **bold** markers
  text = text.replace(/\*\*(.+?)\*\*/g, '');
  // Remove *italic* markers
  text = text.replace(/\*(.+?)\*/g, '');
  // Remove __underline__ markers
  text = text.replace(/__(.+?)__/g, '');
  // Remove ~~strikethrough~~ markers
  text = text.replace(/~~(.+?)~~/g, '');
  // Remove markdown headers
  text = text.replace(/^#{1,6}\s+/gm, '');
  return text;
}

function addMsg(page, role, text) {
  var log = page.querySelector('#ens-log');
  if (!log) return;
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
        '<div class="miss-msg-text">' + esc(text) + '</div>' +
        '<div class="miss-entry-footer">' +
          '<span>' + esc(time) + '</span>' +
          '<button type="button" class="miss-entry-more" data-idx="' + idx + '" title="更多"><i class="fa-solid fa-ellipsis"></i></button>' +
          '<button type="button" class="miss-entry-delete" data-idx="' + idx + '" title="删除"><i class="fa-regular fa-trash-can"></i></button>' +
        '</div>' +
      '</div>';
  } else {
    // AI叙事 - miss-entry is-char结构（与历史加载完全一致）
    div.className = 'miss-entry is-char';
    div.setAttribute('data-msg-idx', idx);

    // 解析文本，按角色分段（离场角色自动丢弃）
    var segments = parseNarrationSegments(text, chars);
    var charsHTML = '';
    segments.forEach(function(seg) {
      charsHTML +=
        '<div class="ens-char-unit">' +
          '<div class="ens-char-head">' +
            '<div class="ens-char-avatar">' + seg.avatarHtml + '</div>' +
            '<div class="ens-char-name">' + esc(seg.name) + '</div>' +
          '</div>' +
          seg.bodyHtml +
        '</div>';
    });

    // 如果没有解析出段落，显示原始文本
    if (!charsHTML) {
      charsHTML = '<div class="ens-text-env">' + esc(text) + '</div>';
    }

    var avHtml = '';
    if (chars.length > 0) {
      var ch = chars[0].char;
      avHtml = ch.avatar ? '<img src="' + esc(ch.avatar) + '" alt="">' : '<span>' + esc(chName(ch).charAt(0)) + '</span>';
    }
    var charNames = chars.map(function(c) { return chName(c.char); }).join('\u3001');

    div.innerHTML =
      '<button class="miss-entry-head" type="button">' +
        '<div class="miss-entry-person">' +
          '<div class="miss-msg-avatar">' + avHtml + '</div>' +
          '<div class="miss-entry-nameblock">' +
            '<div class="miss-msg-name">' + esc(charNames) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="miss-entry-floor">#' + (idx + 1) + '</div>' +
      '</button>' +
      '<div class="miss-entry-card">' +
        '<div class="ens-narr-body">' + charsHTML + '</div>' +
        '<div class="miss-entry-footer">' +
          '<span>' + esc(time) + '</span>' +
          '<button type="button" class="miss-entry-more" data-idx="' + idx + '" title="更多"><i class="fa-solid fa-ellipsis"></i></button>' +
          '<button type="button" class="miss-entry-delete" data-idx="' + idx + '" title="删除"><i class="fa-regular fa-trash-can"></i></button>' +
        '</div>' +
      '</div>';
  }

  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
  // 挂上数据库ID，编辑/删除按ID精确定位
  saveChatMsg(role, text).then(function(id) {
    if (id) div.setAttribute('data-mid', id);
  });
  // 新消息也要能编辑/删除
  bindMsgActions(page);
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

// ===== 叙事文本解析 =====
// ===== 叙事文本解析（格式固化版） =====
// 固化格式：角色名单独一行；每行以（心）（动）（言）标记开头
// （心）心理/环境 → 浅灰 #999  （动）动作 → #333  （言）台词 → #111加粗
// 无标记的旧文本走启发式回退；行首不是角色名的行绝不再乱切段
function parseNarrationSegments(text, chars) {
  if (!text) return [];
  var lines = String(text).split('\n').map(function(l) { return l.trim(); }).filter(function(l) { return l; });

  // 在场角色表
  var nameMap = {};
  (chars || []).forEach(function(c) {
    var n = chName(c.char);
    if (n) nameMap[n] = c.char;
  });

  // 全员名单（含已离场），用于识别"离场者的段落"并整段丢弃
  var allNames = Object.keys(nameMap);
  try {
    (_state.chars || []).forEach(function(c) {
      var n = chName(c.char);
      if (n && allNames.indexOf(n) === -1) allNames.push(n);
    });
  } catch(e) {}
  allNames.sort(function(a, b) { return b.length - a.length; });

  // 只认行首的角色名——台词里提到别人名字绝不再乱切段
  function matchLineStart(t) {
    for (var i = 0; i < allNames.length; i++) {
      var n = allNames[i];
      if (t === n) return { name: n, rest: '' };
      if (t.indexOf(n) === 0) {
        var after = t.charAt(n.length);
        if (!after || after === '\uff1a' || after === ':' || after === '\uff0c' || after === ',' ||
            after === '\u3001' || after === ' ' || after === '\u3000' || after === '\u2014' || after === '-') {
          return { name: n, rest: t.substring(n.length).replace(/^[\s\uff1a:,，、\u3000-]+/, '') };
        }
      }
    }
    return null;
  }

  var segments = [];
  var cur = null;

  function flush() {
    if (!cur) return;
    // 已离场角色的段落整段丢弃，绝不顶着别人的头像出现
    if (!cur.removed && cur.lines.length) {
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
      var ch = nameMap[hit.name] || null;
      cur = { char: ch, removed: !ch, lines: [] };
      if (hit.rest) cur.lines.push(hit.rest);
    } else {
      if (!cur) cur = { char: null, removed: false, lines: [] };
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
        '<button class="ens-remove-btn" data-cid="' + c.char.id + '">移除</button>' +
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
        '<button class="ens-add-btn" data-cid="' + c.char.id + '">加入</button>' +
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
      var cid = parseInt(b.dataset.cid);
      var ch = cur.find(function(x) { return x.char.id === cid; });
      _state.current = (_state.current || []).filter(function(x) { return x.char.id !== cid; });
      if (ch) addSysMsg(page, chName(ch.char) + ' 离开了聊天');
      close();
      refreshHeaderCast();
      setTitle(page, '群像 · ' + _state.current.length + '人在线');
    };
  });

  modal.querySelectorAll('.ens-add-btn').forEach(function(b) {
    b.onclick = function() {
      var cid = parseInt(b.dataset.cid);
      var ch = all.find(function(x) { return x.char.id === cid; });
      if (ch && !(_state.current || []).find(function(x) { return x.char.id === cid; })) {
        _state.current.push(ch);
        addSysMsg(page, chName(ch.char) + ' 加入了聊天');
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
      '<div class="ens-page-icon"><i class="fa-solid fa-book-open"></i></div>' +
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
    '<div class="miss-loading"><i class="fa fa-spinner fa-spin"></i></div>' +
    '<div style="text-align:center;color:#8a8a8a;margin-top:12px;">AI生成剧本中...</div>';

  try {
    var descs = chars.map(function(c) { return c.char.name + '：' + (c.char.description || '无'); }).join('\n');
    var sn = { daily:'轻松日常', mystery:'悬疑推理', fantasy:'奇幻冒险', romance:'虐心言情' };
    var prompt = '为以下角色生成剧本框架：\n\n角色：\n' + descs + '\n\n视角：' + (cfg.p==='first'?'第一人称':'第三人称') + '\n风格：' + (sn[cfg.s]||cfg.s) + '\n';
    if (cfg.theme) prompt += '主题：' + cfg.theme + '\n';
    if (cfg.extra) prompt += '额外：' + cfg.extra + '\n';
    prompt += '\n返回JSON：{"title":"","premise":"","characters":[{"name":"","role":"","setting":""}],"preview":"","keywords":[""]}';

    var sys = '你是剧本创作AI，严格返回JSON。';
    try { if (window._BUILTIN_ANTI_DRIFT_LORE) sys += '\n\n' + window._BUILTIN_ANTI_DRIFT_LORE; } catch(e) { /* ignore */ }
    try { if (window._BUILTIN_PLOT_FIRST_LORE) sys += '\n\n' + window._BUILTIN_PLOT_FIRST_LORE; } catch(e) { /* ignore */ }
    if (cfg.wb && window._APOLLO_PROTOCOL) sys += '\n\n' + window._APOLLO_PROTOCOL;

    var reply = await window.callAI([{ role:'system', content:sys }, { role:'user', content:prompt }], { responseFormat:'json_object', charAntiDrift:true, shiliOwnerUid:uid, shiliActorIds:chars.map(c=>(c.char||c).id), relationshipScene:'ensemble' });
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
      _state.scriptData = data;
      _state.mode = 'script';
      enterMeet(page, uid, chars);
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
        '<div class="ens-empty-icon"><i class="fa fa-clock-rotate-left"></i></div>' +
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

function queryMsgRows() {
  // 按会话ID匹配；旧数据没有sessionId时回退到"charId在本会话角色表内"
  var sid = getSessionId();
  var sessCharIds = (_state.chars || _state.current || []).map(function(c) { return c.char.id; });
  return db.offlineChats.toArray().then(function(all) {
    return all.filter(function(m) {
      if (String(m.ownerUid) !== String(_state.uid) || m.mode !== 'ensemble' || m.ended) return false;
      if (m.sessionId) return m.sessionId === sid;
      return sessCharIds.indexOf(m.charId) !== -1;
    }).sort(function(a, b) { return (a.createdAt||0) - (b.createdAt||0); });
  });
}

function saveChatMsg(role,text){
  var task=saveChatMsgInternal(role,text);_state.pendingWrites=_state.pendingWrites||[];_state.pendingWrites.push(task);
  task.catch(function(e){_state.saveError=e;window.toast&&toast('群像记录保存失败，请重试后再结束');});
  return task;
}
async function persistOfflineEdit(id,patch){var result=await db.offlineChats.update(id,patch);var row=await db.offlineChats.get(id);if(row&&window.ShiliBridge)try{await window.ShiliBridge.markForRescan(db,row.ownerUid,'offline',id);}catch(e){console.warn('[拾礼] 线下消息已保存，礼物待补扫',e.message||e);}return result;}
async function saveChatMsgInternal(role, text) {
  try {
    if (!_state.uid || String(window._wechatUid) !== String(_state.uid) || !db.offlineChats || _state._loading) throw new Error('微信账号已切换，记录未保存');
    var id = await db.offlineChats.add({
      ownerUid: _state.uid,
      chatId: 0,
      charId: _state.current && _state.current[0] ? _state.current[0].char.id : 0,
      sessionId: getSessionId(),
      participantIds: (_state.chars || []).map(function(c){return c.char.id}),
      presentCharIds: (_state.current || []).map(function(c){return c.char.id}),
      speakerName: role === 'user' ? (_state.userName || '用户') : '群像记录（各角色分段标注）',
      mode: 'ensemble',
      role: role,
      content: text,
      createdAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
      realCreatedAt: Date.now(),
      timeMode: window.TimeWorld?.isEnabled?.()?'virtual':'real',
    });
    if(window.ShiliBridge)try{await window.ShiliBridge.markForRescan(db,_state.uid,'offline',id);}catch(e){console.warn('[拾礼] 线下记录待补扫',e.message||e);}
    return id;
  } catch(e) { console.error('[ensemble] save:', e); throw e; }
}

async function loadChatHistory(page) {
  try {
    if (!_state.uid || !db.offlineChats) return;
    if (_state._historyLoaded) return;
    _state._loading = true;
    _state._historyLoaded = true;

    var log = page.querySelector('#ens-log');
    if (!log) { _state._loading = false; return; }

    var rows = await queryMsgRows();

    if (!rows.length) { _state.history = []; _state._loading = false; return; }

    _state.history = [];
    var userName = _state.userName || '\u6211';
    var chars = _state.current || [];
    var charNames = chars.map(function(c) { return chName(c.char); }).join('\u3001');

    log.innerHTML = rows.map(function(m, i) {
      var isUser = m.role === 'user';
      var name = isUser ? userName : charNames;
      var avHtml = '';
      if (isUser) {
        avHtml = userAvatarHtml(null);
      } else if (chars.length > 0) {
        var ch = chars[0].char;
        avHtml = ch.avatar ? '<img src="' + esc(ch.avatar) + '" alt="">' : '<span>' + esc(chName(ch).charAt(0)) + '</span>';
      }
      var time = formatTime(m.createdAt || 0);
      var rank = '#' + (i + 1);

      if (!isUser) {
        var segments = parseNarrationSegments(m.content || '', chars);
        var charsHTML = '';
        segments.forEach(function(seg) {
          charsHTML += '<div class="ens-char-unit">' +
            '<div class="ens-char-head">' +
              '<div class="ens-char-avatar">' + seg.avatarHtml + '</div>' +
              '<div class="ens-char-name">' + esc(seg.name) + '</div>' +
            '</div>' +
            seg.bodyHtml +
          '</div>';
        });
        if (!charsHTML) charsHTML = '<div class="ens-text-env">' + esc(m.content || '') + '</div>';
        return '<article class="miss-entry is-char" data-msg-idx="' + i + '" data-mid="' + (m.id || '') + '">' +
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
            '<div class="ens-narr-body">' + charsHTML + '</div>' +
            '<div class="miss-entry-footer">' +
              '<span>' + esc(time) + '</span>' +
              '<button type="button" class="miss-entry-more" data-idx="' + i + '" title="\u66f4\u591a"><i class="fa-solid fa-ellipsis"></i></button>' +
              '<button type="button" class="miss-entry-delete" data-idx="' + i + '" title="\u5220\u9664"><i class="fa-regular fa-trash-can"></i></button>' +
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
          '<div class="miss-msg-text">' + esc(m.content || '') + '</div>' +
          '<div class="miss-entry-footer">' +
            '<span>' + esc(time) + '</span>' +
              '<button type="button" class="miss-entry-more" data-idx="' + i + '" title="\u66f4\u591a"><i class="fa-solid fa-ellipsis"></i></button>' +
              '<button type="button" class="miss-entry-delete" data-idx="' + i + '" title="\u5220\u9664"><i class="fa-regular fa-trash-can"></i></button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    log.scrollTop = log.scrollHeight;

    rows.forEach(function(m) {
      if (m.role === 'user') {
        _state.history.push(Object.assign({},m,{role:'user'}));
      } else if (m.role === 'assistant' || m.role === 'ai') {
        _state.history.push(Object.assign({},m,{role:'assistant'}));
      }
    });

    // Bind three-dot menu actions
    bindMsgActions(page);

    _state._loading = false;
  } catch(e) {
    _state._loading = false;
    console.error('[ensemble] load:', e);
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
        '<button style="width:100%;height:40px;border:none;background:none;text-align:left;font-size:14px;cursor:pointer;border-bottom:1px solid #eee" id="popup-edit"><i class="fa-regular fa-pen-to-square" style="margin-right:8px"></i>\u7f16\u8f91</button>' +
        (isUser ? '' : '<button style="width:100%;height:40px;border:none;background:none;text-align:left;font-size:14px;cursor:pointer;border-bottom:1px solid #eee" id="popup-regen"><i class="fa-solid fa-rotate-right" style="margin-right:8px"></i>\u91cd\u65b0\u751f\u6210</button>') +
        '<button style="width:100%;height:40px;border:none;background:none;text-align:left;font-size:14px;cursor:pointer;color:#c41c1c" id="popup-delete"><i class="fa-regular fa-trash-can" style="margin-right:8px"></i>\u5220\u9664</button>';
      document.body.appendChild(popup);

      var overlay2 = document.createElement('div');
      overlay2.style.cssText = 'position:fixed;inset:0;z-index:1000;';
      document.body.appendChild(overlay2);

      function closePopup() { popup.remove(); overlay2.remove(); }
      overlay2.onclick = closePopup;

      // Edit
      var editBtn = popup.querySelector('#popup-edit');
      if (editBtn) editBtn.onclick = function() {
        closePopup();
        var textEl = article.querySelector('.miss-msg-text, .ens-narr-body');
        if (!textEl) return;
        var oldText = textEl.textContent;
        var newText = prompt('\u7f16\u8f91\u6d88\u606f', oldText);
        if (newText && newText !== oldText) {
          textEl.textContent = newText;
          // Update in db
          try {
            var mid = rowIdOf(btn);
            if (mid) { persistOfflineEdit(mid, { content: newText }); }
            else {
              queryMsgRows().then(function(rows) {
                if (rows[idx]) persistOfflineEdit(rows[idx].id, { content: newText });
              });
            }
          } catch(e) {}
        }
      };

      // Regenerate
      var regenBtn = popup.querySelector('#popup-regen');
      if (regenBtn) regenBtn.onclick = async function() {
        closePopup();
        if (_state.sending) return;
        _state.sending = true;
        showTyping(page);
        try {
          if (_state.historyReady) await _state.historyReady;
    if (_state.pendingWrites?.length) await Promise.all(_state.pendingWrites);
    var sys = await buildGroupPrompt(_state.current, _state.mode, _state.scriptData);
          var msgs = [{ role: 'system', content: sys }];
          var hist = (_state.history || []).slice(-20);
          msgs = msgs.concat(hist);
          msgs.push({ role: 'user', content: '\u91cd\u65b0\u751f\u6210\u4e0a\u4e00\u6761\u56de\u590d\u3002' });
          var reply = await window.callAI(msgs, { charAntiDrift:true,relationshipScene:'ensemble',shiliOwnerUid:_state.uid,shiliActorIds:(_state.current||[]).map(function(c){return c.char.id;}),shiliPublicOnly:(_state.current||[]).length>1 });
          if (String(window._wechatUid) !== String(_state.uid)) throw new Error('账号已切换');
          _state.history.pop(); // Remove old AI reply
          _state.history.push({ role: 'assistant', content: reply });
          hideTyping(page);
          // Replace the card content
          var narrBody = article.querySelector('.ens-narr-body');
          if (narrBody) {
            var segments = parseNarrationSegments(reply, _state.current || []);
            var charsHTML = '';
            segments.forEach(function(seg) {
              charsHTML += '<div class="ens-char-unit"><div class="ens-char-head"><div class="ens-char-avatar">' + seg.avatarHtml + '</div><div class="ens-char-name">' + esc(seg.name) + '</div></div>' + seg.bodyHtml + '</div>';
            });
            if (!charsHTML) charsHTML = '<div class="ens-text-env">' + esc(reply) + '</div>';
            narrBody.innerHTML = charsHTML;
          }
          // Update in db
          try {
            var mid = rowIdOf(btn);
            if (mid) { persistOfflineEdit(mid, { content: reply }); }
            else {
              queryMsgRows().then(function(rows) {
                if (rows[idx]) persistOfflineEdit(rows[idx].id, { content: reply });
              });
            }
          } catch(e) {}
        } catch(e) {
          hideTyping(page);
          window.toast && window.toast('\u91cd\u65b0\u751f\u6210\u5931\u8d25');
        } finally { _state.sending = false; }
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

async function clearChatHistory() {
  try {
    if (!_state.uid || !db.offlineChats) return;
    var rows = await queryMsgRows();
    var ids = rows.map(function(m) { return m.id; });
    if (ids.length) await db.offlineChats.where('id').anyOf(ids).modify({ ended: true });
    _state.history = [];
    _state._historyLoaded = false;
  } catch(e) { console.error('[ensemble] clear:', e); }
}

// ===== 设置页 =====
async function openEnsembleSettings(page, uid, chars) {
  var body = page.querySelector('#ens-body');
  if (!body) return;

  setState(page, { view: 'settings', uid: uid, chars: chars });

  // 加载历史
  var history = [];
  try {
    if (db.offlineChats) {
      var all = await db.offlineChats.toArray();
      history = all.filter(function(m) {
        return m.ownerUid === uid && m.mode === 'ensemble';
      }).sort(function(a,b) { return (b.createdAt||0)-(a.createdAt||0); });
    }
  } catch(e) { /* ignore */ }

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
      '<div class="ens-settings-label">回复字数</div>' +
      '<div class="ens-word-grid">' +
        '<label class="ens-field-label"><span>最少</span><input class="input-field" id="ens-min-words" type="number" min="50" value="' + (_state.minWords || 200) + '"></label>' +
        '<label class="ens-field-label"><span>最多</span><input class="input-field" id="ens-max-words" type="number" min="100" value="' + (_state.maxWords || 600) + '"></label>' +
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
      '<button class="btn-ghost" id="ens-clear" style="width:100%;margin:8px 0 0;">清空聊天记录</button>' +
    '</div>' +

    // 过往见面记录
    '<div class="ens-settings-section">' +
      '<div class="ens-settings-label">过往见面记录</div>';

  if (history.length) {
    var days = {};
    history.forEach(function(m) {
      var d = m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '';
      if (d) {
        if (!days[d]) days[d] = 0;
        days[d]++;
      }
    });
    Object.keys(days).slice(0, 10).forEach(function(d) {
      h += '<div class="ens-history-item ens-history-clickable" data-date="' + esc(d) + '" style="cursor:pointer"><span>' + esc(d) + '</span><span class="ens-history-count">' + days[d] + '条 <i class="fa fa-angle-right" style="margin-left:4px;opacity:0.5"></i></span></div>';
    });
  } else {
    h += '<div style="color:#8a8a8a;font-size:13px;padding:8px 0;">暂无记录</div>';
  }

  h += '</div>' +
    '<button class="btn-pill" id="ens-settings-save" style="width:100%;margin-top:16px;">保存设置</button>' +
    '</div>';

  body.innerHTML = h;

  var saveBtn = body.querySelector('#ens-settings-save');
  if (saveBtn) {
    saveBtn.onclick = function() {
      var minEl = body.querySelector('#ens-min-words');
      var maxEl = body.querySelector('#ens-max-words');
      var narrEl = body.querySelector('#ens-narrative');
      _state.minWords = minEl ? (parseInt(minEl.value) || 200) : 200;
      _state.maxWords = maxEl ? (parseInt(maxEl.value) || 600) : 600;
      _state.narrative = narrEl ? (narrEl.value || 'third') : 'third';
      window.toast && window.toast('设置已保存');
      renderChat(page);
    };
  }

  // [v6.5.6] 过往见面记录：点开查看当日内容 + 重新总结
  body.querySelectorAll('.ens-history-clickable').forEach(function(el) {
    el.addEventListener('click', function() {
      var d = el.getAttribute('data-date');
      _ensShowHistoryDay(page, d, history);
    });
  });

  var clearBtn = body.querySelector('#ens-clear');
  if (clearBtn) {
    clearBtn.onclick = function() {
      if (confirm('清空聊天记录？')) {
        clearChatHistory().then(function() {
          window.toast && window.toast('已清空');
          renderChat(page);
        });
      }
    };
  }

  var summaryBtn = body.querySelector('#ens-summary');
  if (summaryBtn) {
    summaryBtn.onclick = function() { summarizeAndEnd(page); };
  }
}

// ===== [v6.5.6] 过往见面记录：按日查看 + 重新总结 =====
function _ensShowHistoryDay(page, dateStr, history) {
  var body = page.querySelector('.ens-settings-body') || page.querySelector('.ens-body') || page;
  if (!body) return;
  var dayMsgs = (history || []).filter(function(m) {
    if (!m.createdAt) return false;
    try { return new Date(m.createdAt).toLocaleDateString() === dateStr; } catch(e) { return false; }
  });
  var overlay = document.createElement('div');
  overlay.className = 'ens-history-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(30,32,36,0.45);z-index:600;display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;transition:opacity 200ms ease-out';
  var box = document.createElement('div');
  box.style.cssText = 'background:#fff;border-radius:18px;width:100%;max-width:520px;max-height:82vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(40,50,64,0.18);transform:scale(0.96);transition:transform 220ms cubic-bezier(0.23,1,0.32,1)';
  var rowsHtml = dayMsgs.length ? dayMsgs.map(function(m) {
    var isU = m.role === 'user';
    return '<div style="margin:10px 0;padding:10px 14px;border-radius:12px;background:' + (isU ? 'rgba(107,125,141,0.08)' : '#f6f7f9') + '">' +
      '<div style="font-size:11px;color:#9aabab;margin-bottom:4px">' + (isU ? '用户' : '角色') + (m.createdAt ? ' · ' + esc(new Date(m.createdAt).toLocaleString()) : '') + '</div>' +
      '<div style="font-size:14px;line-height:1.65;color:#2d2b2e;white-space:pre-wrap;word-break:break-word">' + esc(m.content || '') + '</div></div>';
  }).join('') : '<div style="padding:24px;text-align:center;color:#9aabab;font-size:13px">当天没有可显示的消息</div>';
  box.innerHTML =
    '<div style="padding:16px 20px;border-bottom:1px solid rgba(107,125,141,0.1);display:flex;align-items:center;justify-content:space-between;flex-shrink:0">' +
      '<div><div style="font-size:16px;font-weight:600;color:#2d2b2e">' + esc(dateStr) + '</div>' +
      '<div style="font-size:11px;color:#9aabab;margin-top:2px">' + dayMsgs.length + '条记录</div></div>' +
      '<button class="ens-history-close" style="width:36px;height:36px;border-radius:50%;border:1px solid rgba(107,125,141,0.15);background:#fff;cursor:pointer;color:#6b7d8d;font-size:15px"><i class="fa fa-times"></i></button>' +
    '</div>' +
    '<div style="flex:1;overflow-y:auto;padding:6px 20px 12px;-webkit-overflow-scrolling:touch">' + rowsHtml + '</div>' +
    '<div style="padding:14px 20px;border-top:1px solid rgba(107,125,141,0.1);flex-shrink:0">' +
      '<button class="ens-history-resum" style="width:100%;padding:13px;border-radius:12px;border:none;background:#6b7d8d;color:#fff;font-size:14px;font-weight:600;cursor:pointer;transition:transform 160ms ease-out"><i class="fa fa-rotate" style="margin-right:8px"></i>重新总结这一天</button>' +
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

  box.querySelector('.ens-history-resum').addEventListener('click', async function() {
    if (!dayMsgs.length) { window.toast && window.toast('这一天没有可总结的内容'); return; }
    var btn = this;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin" style="margin-right:8px"></i>正在重新总结...';
    try {
      if (!window.WanWanMemory || !window.WanWanMemory.summarizeMeeting) throw new Error('记忆系统未加载');
      var uid = _state.uid;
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
        var ch = await db.characters.get(Number(group.charId) || group.charId);
        if (!ch || ch.type === 'user') continue;
        var chat = await db.chats.where('[ownerUid+charId]').equals([uid, ch.id]).first();
        var chatId = chat && chat.id || await db.chats.add({ownerUid:uid,charId:ch.id,createdAt:WanWanRuntime.now(),realCreatedAt:Date.now(),unread:0});
        var records = group.rows.sort(function(a,b){return Number(a.createdAt)-Number(b.createdAt)});
        var sourceId = group.sessionId + ':' + records[0].id + '-' + records[records.length-1].id;
        var result = await window.WanWanMemory.summarizeMeeting(chatId, ch.id, uid, sourceId, records, records[records.length-1].createdAt, {sourceType:'ensemble',participants:records[0].presentCharIds || [],force:true});
        if (!result || !result.ok) throw new Error((ch.name || '角色') + '总结失败，原文已保留');
      }
      btn.innerHTML = '<i class="fa fa-check" style="margin-right:8px"></i>总结完成';
      window.toast && window.toast('已重新总结当天的见面记录'); // 日期不进toast，防二次解析
      setTimeout(close, 900);
    } catch(e) {
      console.error('[ensemble] resummarize error:', e);
      btn.disabled = false;
      btn.innerHTML = '<i class="fa fa-rotate" style="margin-right:8px"></i>重新总结这一天';
      window.toast && window.toast('总结失败：' + (e.message || '未知错误'));
    }
  });
}

// ===== 见面总结 =====
async function summarizeAndEnd(page) {
  if(_state.summaryPending)return;_state.summaryPending=true;
  try{
    await Promise.all(_state.pendingWrites||[]);
    if(_state.saveError)throw _state.saveError;
    var rows=await queryMsgRows();
    if(!rows.length)throw new Error('没有可总结的聊天记录');
    var participants=new Set();
    rows.forEach(function(m){(m.presentCharIds||m.participantIds||(_state.chars||[]).map(function(c){return c.char.id})).forEach(function(id){participants.add(id)})});
    var failures=[];
    for(var id of participants){
      var ch=await db.characters.get(Number(id)||id);if(!ch||ch.type==='user')continue;
      var source=rows.filter(function(m){return !m.presentCharIds||m.presentCharIds.map(String).includes(String(id))});
      if(!source.some(function(m){return m.role!=='system'}))continue;
      var chat=await db.chats.where('[ownerUid+charId]').equals([_state.uid,ch.id]).first();
      var chatId=chat&&chat.id||await db.chats.add({ownerUid:_state.uid,charId:ch.id,createdAt:WanWanRuntime.now(),realCreatedAt:Date.now(),unread:0});
      var sourceId=getSessionId()+':'+rows[0].id+'-'+rows[rows.length-1].id;
      try{
        var result=await WanWanMemory.summarizeMeeting(chatId,ch.id,_state.uid,sourceId,source,WanWanRuntime.now(),{sourceType:'ensemble',participants:Array.from(participants)});
        if(!result||!result.ok)failures.push(ch.name);
      }catch(e){failures.push(ch.name);console.error('[ensemble] 总结待重试',e)}
    }
    if(failures.length)throw new Error(failures.join('、')+'总结失败，原文已保留，可重试');
    await clearChatHistory();localStorage.removeItem('ensemble_active_session');
    window.toast&&toast('参与角色的独立记忆已保存，原文已归档');renderChat(page);
  }catch(e){window.toast&&toast(e.message||'总结失败，原文已保留');}
  finally{_state.summaryPending=false;}
}

// ===== 记忆读取 =====
async function loadMemoriesForChars(chars, uid, recentMessages) {
  var parts = [];
  for (var i = 0; i < chars.length; i++) {
    var ch = chars[i].char;
    try {
      if (window.WanWanMemory && window.WanWanMemory.getMemoryContext) {
        var ctx = await window.WanWanMemory.getMemoryContext(null, ch.id, uid, recentMessages || [], {readOnly:true,includeStoryContinuity:true});
        if (ctx) parts.push(ch.name + '的记忆：\n' + ctx);
      }
    } catch(e) { throw new Error(chName(ch)+'的记忆未能读取：'+(e.message||e)); }
  }
  return '各段记忆只属于段首角色。旁白可用于安排场景，但角色不能知道别人的私有经历。已有反感、敌意、爱意和竞争必须影响言语、动作、选择；不得因进入多人场景自动变成朋友。表面客气不等于内心和解，变化须有实际经历依据。\n'+parts.join('\n\n');
}
