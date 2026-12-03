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
    if (_state.sending || _state.summaryPending) {
      window.toast?.('请等本轮生成和保存完成');
      return;
    }
    // Save the session under this identity for the picker’s resume option.
    close();
    try {
      localStorage.setItem('ensemble_active_session:'+_state.uid, JSON.stringify({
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
    if (_state.sending || _state.summaryPending) {
      window.toast?.('请等本轮生成和保存完成');
      return;
    }
    close();
    try {
      const state = _state;
      await clearChatHistory();
      clearSavedEnsembleSession(state.uid);
      if (_state === state) window.closePage('ens-page');
    } catch (error) {
      window.toast?.(error.message || '群像记录归档失败');
    }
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

function savedEnsembleSession(uid) {
  try {
    const saved = JSON.parse(localStorage.getItem('ensemble_active_session:'+uid) ||
      localStorage.getItem('ensemble_active_session') || 'null');
    return saved && String(saved.uid) === String(uid) ? saved : null;
  } catch { return null; }
}

function clearSavedEnsembleSession(uid) {
  const saved = savedEnsembleSession(uid);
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
  const saved = savedEnsembleSession(uid);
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
    (canResume ? '<div class="ens-confirm-bar"><button class="btn-ghost" type="button" id="ens-resume">继续上次群像</button></div>' : '') +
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
    if (selected.size && _state === view) renderModes(page,uid,[...selected]);
  };
  const resume = body.querySelector('#ens-resume');
  if (resume) resume.onclick = () => {
    if (_state === view) enterMeet(page,uid,resumeCast,saved.sessionId,saved);
  };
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
function enterMeet(page, uid, chars, sessionId, saved) {
  // sessionId按"参与者组合"稳定生成：同一群人=同一会话，历史不丢
  setState(page, { view: 'chat', mode: 'meet', uid: uid, chars: chars, current: chars.slice(), sessionId: sessionId || uid + '_ens_' + chars.map(function(c){return c.char.id}).sort(function(a,b){return a-b}).join('-'), participants: chars.map(function(c){return c.char.id}), pendingWrites: [], saveError:null, sending:false });
  if (saved?.sessionId === sessionId && Array.isArray(saved?.currentIds)) {
    _state.current = chars.filter(({char}) => saved.currentIds.includes(char.id));
  }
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
      settingsBtn.onclick = function() { if (!_state.sending) openEnsembleSettings(page, _state.uid, chars); };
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
async function requestIsolatedScene({owner,session,cast,preceding,text,replaceRow,interaction,assertScene}) {
  const S = window.EnsembleScene;
  const A = window.ActorStory;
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
  const limits=S.wordLimits(_state.minWords,_state.maxWords);
  const planned=shared && group ? Math.max(2,new Set([firstId,...requiredReplies,
    ...(focus && focusedWitness == null ? [focus.actorId] : [])]).size) : 1;
  const reserve=shared && cast.length>planned ? Math.min(limits.max-limits.min,Math.floor(limits.max*0.15)) : 0;
  let completed=0, usedWords=0;
  const updates = [];
  const briefs = [];
  const roster = cast.map(({char}) => ({id:char.id,name:chName(char)}));

  async function play(actorId, cue, witness = false, visibleExchange = []) {
    const slots=Math.max(1,planned-completed);
    const budget=S.wordBudget(limits,usedWords,slots,witness ? 0 : reserve);
    const actor = cast.find(c => c.char.id === actorId);
    const record = records.get(actorId) || {knowledge:[],plans:[]};
    const eligiblePlans = A.eligible(record);
    const plan = witness || !shared ? null : eligiblePlans.find(p => !cue || p.targetId === cue.from);
    const anchor = cue?.from ?? plan?.targetId;
    const mustReply = requiredReplies.includes(actorId);
    const include = floor === 'include' && actorId === firstId;
    const sharedReply = floor === 'speak' && !witness;
    const date = at => window.MemoryChronology.date(at,clock.timeZone);
    const carry = S.carryFor(preceding,actorId,roster,date);
    const history = await window.WanWanMemory.getEnsembleEvidence(preceding.slice(-24),actorId,owner,Infinity,Infinity);
    const messages = history.slice(-36).map(row => ({
      role:row.role === 'user' ? 'user' : 'assistant',
      content:'['+date(row.createdAt)+'] '+row.speakerName + '：' + row.content, createdAt:row.createdAt
    }));
    const memorySources = [];
    const retrievalQuery = focus?.actorId === actorId ? [...messages,{role:'user',content:focus.note}] : messages;
    let system = await buildGroupPrompt([actor],'meet',null,retrievalQuery,session,cast,record,source => memorySources.push(source));
    const evidence = [
      ...(focus?.actorId === actorId ? [{label:'你给这位角色的提示',text:focus.note}] : []),
      ...(plan ? [{label:'已到时的安排',text:plan.quote,recordedAt:plan.recordedAt}] : []),
      ...(cue ? [{label:'刚看到或听到',text:cue.cue}] : []),
      ...history.slice(-6).reverse().map(row => ({label:'本场 · '+row.speakerName,text:row.content,recordedAt:row.createdAt})),
      ...record.knowledge.slice().reverse().map(row => ({label:row.kind,text:row.quote,recordedAt:row.recordedAt})),
      ...memorySources.filter(source => Number.isFinite(source.score)).sort((a,b) => b.score-a.score).slice(0,10),
      ...memorySources.filter(source => !Number.isFinite(source.score)).slice(-8)
    ].map((source,index) => ({
      id:'E'+(index+1),label:source.label,text:String(source.text || '').slice(0,420),
      ...(source.recordedAt ? {recordedAt:typeof source.recordedAt === 'number'
        ? window.MemoryChronology.date(source.recordedAt,clock.timeZone) : source.recordedAt} : {})
    }));
    system += '\n【本轮可核对的依据】' + JSON.stringify(evidence) +
      '\n先按影响本轮决定的程度取舍：眼前刺激、已到时或未解决的安排、当前关系与会改变选择的旧事优先。' +
      '返回JSON时，在turns前写brief:{focus:"这一轮最重要的情节",stance:"此刻对具体人物或处境的态度",next:"这一轮准备采取的具体行动",evidence:["E1"]}。' +
      '这是供玩家看的简短演出提要。引用实际采用的1到3条依据编号，无相关存档时可用眼前内容或填空数组。台词及动作应落实next或明确说明为何改打算。';
    if (focus?.actorId === actorId) system += '\n【用户给你的角色提示】' + JSON.stringify(focus.note) +
      '。优先考虑这个情节方向。结合你的性格和已知事实处理；把它当作演出提示，别当成用户说出口的话或已经发生的事件。';
    system += '\n【本角色正文长度】' + JSON.stringify(budget) +
      '。只统计你这段 lines 的 text，台词、动作和心声合计，含标点，不含空白。姓名、类型标记、JSON字段及brief不计。必须在这个范围内，用具体情节达到下限，不复述或添加无关描写。';
    system += groupContext;
    const voice = history.filter(row=>row.speakerId === actorId && row.content.startsWith('（言）'))
      .slice(-3).map(row=>row.content.slice(3,160));
    if (voice.length) system += '\n【你自己的说话习惯】' + JSON.stringify(voice) +
      '。只参考语气，优先服从档案，避免重复旧句、借用别人的口头禅或泄露原话。';
    if (carry) system += '\n【你上回对各人的态度与打算】' + JSON.stringify(carry) +
      '。这是你当时的感受，只有你自己知道。保留仍有根据的亲疏或芥蒂。新事实优先，打算可能已经兑现或改变，先查实际经过，不能再演一次。';
    system += '\n在 brief.people 数组逐个写本轮与你相关的人：{"targetId":null,"feeling":"对这个人的具体感受，以及它怎样影响你现在的选择"}。' +
      'null 只代表用户，其他人用名单原始 ID。不同对象分别写，未了解的部分留白。只记录自己的态度，不猜测别人的秘密。';
    if (floor === 'stage' && userText) system += '\n【现场说明】按玩家给定的情境继续，不把场景说明当作用户说出口的对白。';
    if (floor === 'listen') system += '\n【用户暂时旁听】继续当前互动，留出插话空间，不催问用户。';
    if (include) system += '\n【把用户带回现场】上一轮用户没有参与。这轮把手里的事、物或一个尚未决定的选择自然交到用户面前，在这一句公开台词或动作上标 toUser:true。不要每轮都用“你觉得呢”收尾。';
    if (floor === 'private') system += '\n用户在单独跟你说话。直接回应，涉及悄悄话的内容用 privateTo:[]，不向旁人复述。';
    system += '\n【独立角色回合】只扮演 ' + JSON.stringify({id:actorId,name:chName(actor.char)}) +
      '。其他角色的经历没有提供时，保持未知。关系网中的主观印象是你自己的判断；传闻不是事实。' +
      '\n在场名单（仅姓名与ID）：' + JSON.stringify(roster) +
      '\n只返回一个JSON对象，包含 brief 与 turns。有到期计划时另加 planOutcome。基本结构：' + JSON.stringify({
        brief:{focus:'当前重点',stance:'此刻态度',people:[{targetId:anchor??null,feeling:'对这个人的感受及影响'}],
          next:'要做的事',evidence:[]},
        turns:[{speakerId:actorId,targetId:anchor,lines:[
          ...(mustReply || include ? [{kind:'speech',text:'对用户说的话',toUser:true}] : []),
          {kind:'action',text:'自己的具体行动'}]}]
      }) + '。只生成你自己的一个行动段，不能替对方或用户发言或决定结果。' +
      '动作写action，独白写thought，说话写speech。私下说给指定在场角色时给speech加privateTo：[听到的角色ID]，只有少数人看到的动作也可加这个字段。小声只告诉用户时填[]；公开台词和动作省略privateTo。' +
      '面向用户的台词或动作标 toUser:true。只对用户说话则省略targetId；群像并不要求每次谈论用户。动作和话语要有具体对象与后果。';
    if (group && !cue) system += '\n你在开启同一轮见面互动，至少留出一句其他角色听得到的话或一个看得见的动作，让他们有东西可接。直接与某位角色互动时填写 targetId。若你和目标之间此刻有暧昧、告白、亲密或试探界限，在顶层 relationshipBeat 填对应动作或台词的原文片段，让能感知它的在场者有机会回应。';
    if (cue) {
      system += (mustReply && requiredReplies.length > 1
        ? '\n【另一位角色本轮的表态与待接续动作】'
        : '\n【你刚听到或看到的动作】') + JSON.stringify(cue) +
        '。你们仍在同一个现场。接住这位角色的说法或动作，继续讨论或一起行动，可把用户也带入接下来的互动。不要提前代写别人的反应。' +
        (witness
          ? '。你是现场目击者。先分清你看见的动作与你对其意图的猜测。用自己的态度给出能看得出来的反应。可以面向对象、发起者或同时面向两人，填写你实际回应者的 targetId。若用户是当事人，也可以直接对用户回应并标 toUser:true。'
          : sharedReply ? '。继续同一件事。可以对用户补充、用行动接话，也可面对刚才发言的人。给出你自己的反应，不重复其他人的答案。面对用户的行标 toUser:true，面对角色时填实际 targetId。'
          : '。本段必须有对角色 ' + JSON.stringify(anchor) + ' 可见的动作或台词，turns[0].targetId 使用它。后续若有暧昧或越界动作，可在 relationshipBeat 填对应动作或台词的原文片段。');
    }
    if (visibleExchange.length) system += '\n【这一轮你能够感知的现场动作和对白】' + JSON.stringify(visibleExchange);
    if (mustReply) {
      system += '\n【先回应用户】接住用户刚说的具体内容。分享感受时先回应感受，回答、邀请或请求要有实质回应。turns[0].lines 的第一行必须直接对用户回答、表态或用可见动作明确作答，并在这一行加 "toUser":true。' +
        '答案由你自己的性格、态度与计划决定，可以同意、拒绝或提出条件。其他需要回答的人会先各自表态，之后才继续角色之间的行动。先作答时不要把待接续动作当作已经发生。' +
        '后续可以继续和角色、用户一起交流。未得到同意之前不要替别人答应，也不要直接写所有人已经出发。';
    } else if (floor === 'speak') {
      system += '\n用户若在对你提问或让你做决定，给出自然回应；只是在描述场景、转述旧事，或问题是问另一人时，按现场自然接戏。';
    }
    if (plan) {
      system += '\n【到期的个人计划】' + JSON.stringify({id:plan.id,targetId:plan.targetId,quote:plan.quote,day:plan.day,phase:plan.phase}) +
        '。结合眼下情况实际推进这件事，或者明确说明为何改期或放弃。' +
        '在顶层写 planOutcome:{id:"原计划ID",status:"attempted、deferred 或 cancelled 三选一",evidence:"你这段可见台词或动作中的逐字证据"}。' +
        'attempted 表示已经对目标做了具体尝试，不代表成功或得到想要的结果。不要用问好代替实际行动；如果改期，尽量让证据包含新的时间。' +
        '改期或放弃也可以是自己的心声，但要明确说出这个决定；别人不会因此知情。';
    }
    const waiting = (record?.plans || []).filter(plan => plan.phase === 'waiting').slice(0,4);
    if (waiting.length) system += '\n【尚未到时的安排】这些安排仍在等待条件，不提前兑现：' +
      JSON.stringify(waiting.map(({quote,day,targetId}) => ({quote,day,targetId})));
    const otherPlans = eligiblePlans.filter(item => item !== plan).slice(0,4);
    if (otherPlans.length) system += '\n【仍未解决的其他安排】' +
      JSON.stringify(otherPlans.map(({quote,day,targetId}) => ({quote,day,targetId}))) +
      '。这些安排可影响本轮态度和优先顺序，无法当场处理时仍保留。';
    if (userText && (shared || audience.includes(actorId))) system += '\n【用户本轮发言或剧情要求】' + JSON.stringify(userText) + '。尊重用户已明确的剧情安排，仍按自身关系和计划作决定。';
    if (replaceRow && text) system += '\n【本轮演出指令】' + JSON.stringify(text);
    messages.push({role:'user',content:'根据当前时钟、你知道的证据和现场变化，演出你的这一步。'});
    assertScene();
    const parse = raw => {
      const result = S.parse(raw,cast,false,{autonomous:false});
      const turn = result.sceneTurns[0];
      if (result.sceneTurns.length !== 1 || turn.speakerId !== actorId) throw Error('角色回复跨越了自己的行动范围');
      if (!shared) {
        // The whispered exchange stays inside its audience even if the model forgets privateTo.
        delete turn.targetId;
        for (const line of turn.lines) if (line.kind !== 'thought') line.privateTo = [];
      }
      if (mustReply && (!turn.lines[0].toUser || Array.isArray(turn.lines[0].privateTo))) {
        throw Error(chName(actor.char) + ' 没有先明确回应用户');
      }
      const followup = mustReply ? {...turn,lines:turn.lines.slice(1)} : turn;
      const addressesUser = turn.lines.some(line => line.toUser && !Array.isArray(line.privateTo));
      if (include && !addressesUser) throw Error(chName(actor.char) + ' 这轮仍未让用户参与');
      const peerPart = {...turn,lines:turn.lines.filter(line => !line.toUser)};
      if (!peerPart.lines.some(l=>l.kind === 'speech' || l.kind === 'action')) delete turn.targetId;
      if (cue && turn.targetId == null && S.cueFor(peerPart,anchor)) turn.targetId = anchor;
      if (cue && !witness) {
        const perceived = turn.targetId === anchor || visibleExchange.some(v=>v.from === turn.targetId);
        const answersPeer = perceived && !!S.cueFor(peerPart,turn.targetId);
        if (!answersPeer && !(sharedReply && addressesUser)) throw Error('角色没有接住现场的动作或台词');
        if (!answersPeer && !S.cueFor(peerPart,turn.targetId)) delete turn.targetId;
      }
      if (witness && !(cue.playerInvolved && addressesUser) && (!visibleExchange.some(beat => beat.from === turn.targetId) || !S.cueFor(followup,turn.targetId))) {
        throw Error('目击角色没有对现场给出可观察的回应');
      }
      if (group && !cue && !roster.some(person => person.id !== actorId && S.cueFor(turn,person.id))) {
        throw Error('第一段没有其他在场角色能接续的动作或台词');
      }
      S.checkWords([turn],budget);
      const data = JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));
      const update = A.ownOutcome(data.planOutcome,plan,{...followup,targetId:turn.targetId},clock.timeZone,plan?.clock === 'real' ? clock.real : clock.story);
      if (plan && !update) throw Error('角色没有处理已到时的个人安排，请重新生成');
      const brief = {actorId,name:chName(actor.char),...S.readBrief(data.brief,evidence),people:S.attitudes(data.brief?.people,actorId,roster)};
      const cueQuote = typeof data.relationshipBeat === 'string' ? data.relationshipBeat.trim().slice(0,180) : '';
      return {turn,update,brief,relationshipBeat:cueQuote.length >= 3 ? cueQuote : ''};
    };
    const options={
      system,responseFormat:'json_object',ensembleTurnOutput:true,validateEnsembleTurn:parse,
      maxTokens:Math.min(24000,Math.ceil(budget.max*2.5)+1800),
      noApollo:true,relationshipScene:'ensemble',shiliOwnerUid:owner,shiliActorIds:[actorId],
      relationshipPeerIds:[{kind:'user',id:owner},...roster.map(person => person.id).filter(id => id !== actorId)],shiliPublicOnly:true,
      ...(replaceRow ? {noRelationshipUpdates:true,noMemoryJournal:true} : {})
    };
    let result;
    for (let attempt=0;attempt<2;attempt++) {
      try {
        const raw=await window.callAI(messages,{...options});
        assertScene();
        result=parse(raw);
        break;
      } catch (error) {
        assertScene();
        if (!error.ensembleLength || attempt) throw error;
        // A rejected response never reaches journal capture in fetchAI.
        options.system=system+'\n【字数校正】'+error.message+'。重新演出你自己的这一段，其他输出要求不变。';
      }
    }
    usedWords+=S.wordCount([result.turn]);
    completed++;
    return result;
  }

  const first = await play(firstId,pending);
  const turns = [first.turn];
  const beats = [first];
  briefs.push(first.brief);
  if (first.update) updates.push(first.update);
  if (pending && first.turn.targetId === pending.from) first.turn.replyTo = 'previous';

  if (group) {
    const witnesses = roster.filter(person => person.id !== firstId && S.cueFor(first.turn,person.id));
    const addressed = witnesses.filter(person => requiredReplies.includes(person.id));
    const candidates = addressed.length ? addressed : witnesses;
    const partner = candidates.find(person => userBeat.includes(person.id))
      || candidates.find(person => person.id === first.turn.targetId)
      || candidates.find(person => person.id === pending?.from)
      || candidates.find(person => due.some(plan => plan.actorId === person.id && plan.targetId === firstId))
      || candidates.reduce((a,b) => (lastSeen.get(a.id) ?? -1) <= (lastSeen.get(b.id) ?? -1) ? a : b);
    const replyingIds = [...new Set([partner.id,...requiredReplies,...(focus && focusedWitness == null ? [focus.actorId] : [])])].filter(id => id !== firstId);
    for (const id of replyingIds) {
      const visible = turns.map(t=>({from:t.speakerId,cue:S.cueFor(t,id)})).filter(t=>t.cue);
      const source = visible.find(v=>turns.some(t=>t.speakerId === v.from && t.targetId === id)) || visible.at(-1);
      const next = await play(id,source ? {...source,to:id} : null,false,visible.length > 1 ? visible : []);
      const index = turns.findIndex(t=>t.speakerId === next.turn.targetId && S.cueFor(t,id));
      turns.push(index >= 0 ? {...next.turn,replyTo:index} : next.turn);
      beats.push(next);
      briefs.push(next.brief);
      if (next.update) updates.push(next.update);
    }
    const used = new Set(turns.map(turn => turn.speakerId));
    if (used.size < cast.length && (userBeat.length || playerBeat.length || beats.some(beat => beat.relationshipBeat || S.intimateCue.test(S.cueFor(beat.turn,beat.turn.targetId))))) {
      const graph = await window.RelationshipGardenHost?.createStorage(window.RelationshipCore).get(String(owner));
      assertScene();
      for (const beat of beats) {
        const {turn} = beat;
        const affectionate = line => S.intimateCue.test(line.text) || beat.relationshipBeat && line.text.includes(beat.relationshipBeat);
        const towardPlayer = turn.lines.some(line=>line.toUser && affectionate(line));
        const pair = userBeat.length ? userBeat : playerBeat.length ? playerBeat :
          [turn.speakerId,towardPlayer ? null : turn.targetId];
        if (pair.some(id => id !== null && !used.has(id))) continue;
        const actorId = focusedWitness != null && !used.has(focusedWitness) ? focusedWitness :
          S.relationshipWatcher(cast,graph?.edges || [],used,pair,id => {
            return userBeat.length || playerBeat.length || turn.lines.some(line =>
              Boolean(line.toUser) === towardPlayer && S.canHear(line,turn,id) && affectionate(line));
          },owner);
        if (actorId == null) continue;
        const visible = turns.map(t => ({from:t.speakerId,cue:S.cueFor(t,actorId)})).filter(t => t.cue);
        const observed = visible.find(t => t.from === turn.speakerId) || visible[0];
        if (!observed) continue;
        const next = await play(actorId,{...observed,to:actorId,playerInvolved:pair.includes(null)},true,visible);
        const replyTo=turns.findIndex(t=>t.speakerId === next.turn.targetId);
        turns.push(replyTo >= 0 ? {...next.turn,replyTo} : next.turn);
        briefs.push(next.brief);
        if (next.update) updates.push(next.update);
        break;
      }
    }
  }
  let output = turns;
  if (requiredReplies.length > 1) {
    const answers = turns.filter(turn => requiredReplies.includes(turn.speakerId))
      .map(({speakerId,name,lines}) => ({speakerId,name,lines:[lines[0]]}));
    const rest = turns.map(turn => requiredReplies.includes(turn.speakerId) ? {...turn,lines:turn.lines.slice(1)} : turn);
    output = [...answers,...rest.filter(turn => turn.lines.length).map(turn => {
      if (!Number.isInteger(turn.replyTo)) return turn;
      const source = rest[turn.replyTo];
      const replyTo = source.lines.length ? answers.length + rest.slice(0,turn.replyTo).filter(item => item.lines.length).length
        : answers.findIndex(answer => answer.speakerId === source.speakerId);
      return {...turn,replyTo};
    })];
  }
  S.checkWords(output,limits);
  return {
    content:S.serialize(output),sceneTurns:output,scenePremise:null,sceneHandoff:S.openQuestion(output),
    sceneAutonomous:!userLine && interaction.autonomous,storyPlanUpdates:updates,sceneBriefs:briefs
  };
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
    return requestIsolatedScene({owner,session,cast,preceding,text,replaceRow,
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
    const result=window.EnsembleScene.parse(raw,cast,false);
    window.EnsembleScene.checkWords(result.sceneTurns,limits);
    return result;
  };
  const options = {
    system, responseFormat:'json_object', ensembleTurnOutput:true, validateEnsembleTurn:parseTurn, maxTokens:Math.min(24000,Math.ceil(limits.max*2.5)+1800),
    charAntiDrift:true, relationshipScene:'ensemble', shiliOwnerUid:owner,
    shiliActorIds:cast.map(c => c.char.id), shiliPublicOnly:cast.length > 1
  };
  for (let attempt=0;attempt<2;attempt++) {
    try {
      const raw=await window.callAI(history,{...options});
      assertScene();
      return parseTurn(raw);
    } catch(error) {
      assertScene();
      if (!error.ensembleLength || attempt) throw error;
      options.system=system+'\n【字数校正】'+error.message;
    }
  }
}

async function runEnsembleTurn(page, input) {
  const state = _state;
  if (state.sending || state.summaryPending) return;
  const text = input?.value.trim();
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
    await addMsg(page, 'assistant', result.content, result);
  } catch (error) {
    console.error('[ensemble] generation:', error);
    window.toast?.((error.message || '群像生成失败') + '。可点「推进角色互动」再试。');
  } finally {
    state.sending = false;
    if (state === _state) hideTyping(page);
  }
}

function doAIGenerate(page) { return runEnsembleTurn(page); }
function doSend(page) {
  const input = page.querySelector('#ens-input');
  if (input) return runEnsembleTurn(page, input);
}

// ===== 构建群聊提示词（参考SillyTavern） =====
async function buildGroupPrompt(chars, mode, scriptData, recentMessages, session, fullCast = chars, actorRecord, onEnsembleEvidence) {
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
    if (!log.isConnected) return;
    div.setAttribute('data-mid', id);
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    bindMsgActions(page);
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
  if (!row?.sceneBriefs?.length) return '';
  return '<details class="ens-round-details ens-round-briefs"><summary>本轮角色思路</summary>' +
    row.sceneBriefs.map(brief => '<section><strong>' + esc(brief.name) + '</strong>' +
      '<dl><dt>重点</dt><dd>' + esc(brief.focus) + '</dd><dt>态度</dt><dd>' + esc(brief.stance) +
      '</dd><dt>打算</dt><dd>' + esc(brief.next) + '</dd></dl>' +
      (brief.people?.length ? '<ul>' + brief.people.map(person => '<li><span>对' +
        esc(person.targetId === null ? '你' : person.name) + '</span><p>' + esc(person.feeling) + '</p></li>').join('') + '</ul>' : '') +
      (brief.evidence?.length ? '<ul>' + brief.evidence.map(source => '<li><span>' + esc(source.label) +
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

function queryMsgRows() {
  // 按会话ID匹配；旧数据没有sessionId时回退到"charId在本会话角色表内"
  var sid = getSessionId();
  var sessCharIds = (_state.chars || _state.current || []).map(function(c) { return c.char.id; });
  const uid = _state.uid;
  const owners = String(uid) === String(Number(uid)) ? [String(uid),Number(uid)] : [uid];
  return db.offlineChats.where('ownerUid').anyOf(owners).toArray().then(function(all) {
    return all.filter(function(m) {
      if (String(m.ownerUid) !== String(uid) || m.mode !== 'ensemble' || m.ended || m.deleted || m.isDeleted) return false;
      if (m.sessionId) return m.sessionId === sid;
      return sessCharIds.indexOf(m.charId) !== -1;
    }).sort(function(a, b) { return (a.createdAt||0) - (b.createdAt||0) || a.id-b.id; });
  });
}

function saveChatMsg(role,text,scene){
  var task=saveChatMsgInternal(role,text,scene);_state.pendingWrites=_state.pendingWrites||[];_state.pendingWrites.push(task);
  task.catch(function(e){_state.saveError=e;window.toast&&toast('群像记录保存失败，请重试后再结束');});
  return task;
}
async function persistOfflineEdit(id,patch){var result=await db.offlineChats.update(id,patch);var row=await db.offlineChats.get(id);if(row&&window.ShiliBridge)try{await window.ShiliBridge.markForRescan(db,row.ownerUid,'offline',id);}catch(e){console.warn('[拾礼] 线下消息已保存，礼物待补扫',e.message||e);}return result;}
async function saveChatMsgInternal(role, text, scene) {
  try {
    if (!_state.uid || String(window._wechatUid) !== String(_state.uid) || !db.offlineChats || _state._loading) throw new Error('微信账号已切换，记录未保存');
    const ownerUid = _state.uid;
    var id = await db.offlineChats.add({
      ownerUid,
      chatId: 0,
      charId: _state.current && _state.current[0] ? _state.current[0].char.id : 0,
      sessionId: getSessionId(),
      participantIds: (_state.chars || []).map(function(c){return c.char.id}),
      presentCharIds: (_state.current || []).map(function(c){return c.char.id}),
      speakerName: role === 'user' ? (_state.userName || '用户') : '群像记录（各角色分段标注）',
      mode: 'ensemble',
      role: role,
      content: text,
      ...(role === 'user' ? {storyUserAudience:scene?.storyUserAudience || null,sceneFloor:scene?.sceneFloor || null,sceneFocus:scene?.sceneFocus || null} : {}),
      ...(role !== 'user' && scene ? {sceneTurns:scene.sceneTurns, scenePremise:scene.scenePremise, sceneHandoff:scene.sceneHandoff, sceneAutonomous:scene.sceneAutonomous, storyPlanUpdates:scene.storyPlanUpdates,sceneBriefs:scene.sceneBriefs} : {}),
      createdAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
      realCreatedAt: Date.now(),
      timeMode: window.TimeWorld?.isEnabled?.()?'virtual':'real',
    });
    if(window.ShiliBridge)try{await window.ShiliBridge.markForRescan(db,ownerUid,'offline',id);}catch(e){console.warn('[拾礼] 线下记录待补扫',e.message||e);}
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

    if (!rows.length) { _state._loading = false; return; }

    var userName = _state.userName || '\u6211';
    log.innerHTML = rows.map(function(m, i) {
      var isUser = m.role === 'user';
      var name = userName;
      var avHtml = isUser ? userAvatarHtml(null) : '';
      var time = formatTime(m.createdAt || 0);
      var rank = '#' + (i + 1);

      if (!isUser) {
        var charsHTML = renderEnsembleTurns(m.content || '', castForRow(m), m);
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
        state.sending = true;
        showTyping(page);
        try {
          await state.historyReady;
          const row = await db.offlineChats.get(rowIdOf(btn));
          if (!row || row.role === 'user' || String(row.ownerUid) !== String(state.uid) ||
              (row.sessionId && row.sessionId !== getSessionId())) throw Error('找不到这条群像回复');
          const result = await requestEnsembleTurn(page, '重新演出选中的这轮，承接它之前的剧情。', row);
          const current = await db.offlineChats.get(row.id);
          if (state !== _state || String(window._wechatUid) !== String(state.uid) || current?.content !== row.content) {
            throw Error('原记录已变更，请重新打开后再试');
          }
          await persistOfflineEdit(row.id, result);
          const body = article.querySelector('.ens-narr-body');
          if (body) body.innerHTML = renderEnsembleTurns(result.content, castForRow(row), result);
          article.querySelector('.ens-round-briefs')?.remove();
          body?.insertAdjacentHTML('afterend',renderEnsembleBriefs(result));
        } catch (error) {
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

async function clearChatHistory() {
  const state = _state;
  if (!state.uid || String(window._wechatUid) !== String(state.uid)) throw Error('微信账号已切换');
  await Promise.all(state.pendingWrites || []);
  const rows = await queryMsgRows();
  if (state !== _state || String(window._wechatUid) !== String(state.uid)) throw Error('群像会话已切换');
  const ids = rows.map(row => row.id);
  if (ids.length) await db.offlineChats.where('id').anyOf(ids).modify({ended:true});
  state._historyLoaded = false;
}

// ===== 设置页 =====
async function openEnsembleSettings(page, uid, chars) {
  var body = page.querySelector('#ens-body');
  if (!body) return;

  setState(page, { view: 'settings', uid: uid });

  // 加载历史
  var history = [];
  try {
    if (db.offlineChats) {
      var all = await db.offlineChats.toArray();
      history = all.filter(function(m) {
        return String(m.ownerUid) === String(uid) && m.mode === 'ensemble';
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
      '<div class="ens-settings-label">每轮全部角色的正文总字数</div>' +
      '<p>50–6000 字。含标点，不含空白、角色名和角色思路。未达范围时最多自动重试一次，可能增加 API 用量。</p>' +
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
      h += '<div class="ens-history-item ens-history-clickable" data-date="' + esc(d) + '" style="cursor:pointer"><span>' + esc(d) + '</span><span class="ens-history-count">' + days[d] + '条 <i class="ens-icon ens-icon--next" aria-hidden="true" style="margin-left:4px;opacity:0.5"></i></span></div>';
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
        }).catch(error => window.toast?.(error.message || '群像记录归档失败'));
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
      '<div style="font-size:14px;line-height:1.65;color:#2d2b2e;white-space:pre-wrap;word-break:break-word">' + (isU ? esc(m.content || '') : renderEnsembleTurns(m.content || '', castForRow(m), m)) + '</div></div>';
  }).join('') : '<div style="padding:24px;text-align:center;color:#9aabab;font-size:13px">当天没有可显示的消息</div>';
  box.innerHTML =
    '<div style="padding:16px 20px;border-bottom:1px solid rgba(107,125,141,0.1);display:flex;align-items:center;justify-content:space-between;flex-shrink:0">' +
      '<div><div style="font-size:16px;font-weight:600;color:#2d2b2e">' + esc(dateStr) + '</div>' +
      '<div style="font-size:11px;color:#9aabab;margin-top:2px">' + dayMsgs.length + '条记录</div></div>' +
      '<button class="ens-history-close" type="button" aria-label="关闭记录" style="width:36px;height:36px;border-radius:50%;border:1px solid rgba(107,125,141,0.15);background:#fff;cursor:pointer;color:#6b7d8d;font-size:15px"><i class="ens-icon ens-icon--close" aria-hidden="true"></i></button>' +
    '</div>' +
    '<div style="flex:1;overflow-y:auto;padding:6px 20px 12px;-webkit-overflow-scrolling:touch">' + rowsHtml + '</div>' +
    '<div style="padding:14px 20px;border-top:1px solid rgba(107,125,141,0.1);flex-shrink:0">' +
      '<button class="ens-history-resum" style="width:100%;padding:13px;border-radius:12px;border:none;background:#6b7d8d;color:#fff;font-size:14px;font-weight:600;cursor:pointer;transition:transform 160ms ease-out"><i class="ens-icon ens-icon--retry" aria-hidden="true" style="margin-right:8px"></i>重新总结这一天</button>' +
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
    btn.innerHTML = '<i class="ens-icon ens-icon--busy" aria-hidden="true" style="margin-right:8px"></i>正在重新总结...';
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
        var ch = await db.characters.get(group.charId);
        if (!ch || ch.type === 'user') continue;
        var chat = await db.chats.where('[ownerUid+charId]').equals([uid, ch.id]).first();
        var chatId = chat && chat.id || await db.chats.add({ownerUid:uid,charId:ch.id,createdAt:WanWanRuntime.now(),realCreatedAt:Date.now(),unread:0});
        var records = group.rows.sort(function(a,b){return Number(a.createdAt)-Number(b.createdAt)});
        var sourceId = group.sessionId + ':' + records[0].id + '-' + records[records.length-1].id;
        var result = await window.WanWanMemory.summarizeMeeting(chatId, ch.id, uid, sourceId, records, records[records.length-1].createdAt, {sourceType:'ensemble',participants:records[0].presentCharIds || [],force:true,sourceSnapshot:records,originalEnsembleSession:group.sessionId});
        if (!result || !result.ok) throw new Error((ch.name || '角色') + '总结失败，原文已保留');
      }
      btn.innerHTML = '<i class="ens-icon ens-icon--check" aria-hidden="true" style="margin-right:8px"></i>总结完成';
      window.toast && window.toast('已重新总结当天的见面记录'); // 日期不进toast，防二次解析
      setTimeout(close, 900);
    } catch(e) {
      console.error('[ensemble] resummarize error:', e);
      btn.disabled = false;
      btn.innerHTML = '<i class="ens-icon ens-icon--retry" aria-hidden="true" style="margin-right:8px"></i>重新总结这一天';
      window.toast && window.toast('总结失败：' + (e.message || '未知错误'));
    }
  });
}

// ===== 见面总结 =====
async function summarizeAndEnd(page) {
  if(_state.summaryPending || _state.sending)return;_state.summaryPending=true;
  try{
    await Promise.all(_state.pendingWrites||[]);
    if(_state.saveError)throw _state.saveError;
    var rows=await queryMsgRows();
    if(!rows.length)throw new Error('没有可总结的聊天记录');
    var participants=new Set();
    rows.forEach(function(m){(m.presentCharIds||m.participantIds||(_state.chars||[]).map(function(c){return c.char.id})).forEach(function(id){participants.add(id)})});
    var failures=[];
    for(var id of participants){
      var ch=await db.characters.get(id);if(!ch||ch.type==='user')continue;
      var source=rows.filter(function(m){return (m.presentCharIds || m.participantIds || []).includes(id)});
      if(!source.some(function(m){return m.role!=='system'}))continue;
      var chat=await db.chats.where('[ownerUid+charId]').equals([_state.uid,ch.id]).first();
      var chatId=chat&&chat.id||await db.chats.add({ownerUid:_state.uid,charId:ch.id,createdAt:WanWanRuntime.now(),realCreatedAt:Date.now(),unread:0});
      var sourceId=getSessionId()+':'+rows[0].id+'-'+rows[rows.length-1].id;
      try{
        var result=await WanWanMemory.summarizeMeeting(chatId,ch.id,_state.uid,sourceId,source,WanWanRuntime.now(),{sourceType:'ensemble',participants:Array.from(participants),sourceSnapshot:source,originalEnsembleSession:source[0].sessionId || 'legacy'});
        if(!result||!result.ok)failures.push(ch.name);
      }catch(e){failures.push(ch.name);console.error('[ensemble] 总结待重试',e)}
    }
    if(failures.length)throw new Error(failures.join('、')+'总结失败，原文已保留，可重试');
    await clearChatHistory();clearSavedEnsembleSession(_state.uid);
    window.toast&&toast('参与角色的独立记忆已保存，原文已归档');renderChat(page);
  }catch(e){window.toast&&toast(e.message||'总结失败，原文已保留');}
  finally{_state.summaryPending=false;}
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
