/* ==========================================================================
   药盒 (Pilulier) — 月月小手机独立桌面 App
   改编自 ceshihaox-dotcom/pilulier：
   · 完整收录 18 颗认知层情绪行为药方（P001–P013 原版 + P014/P015/P017/P018/P019）
   · 零 Emoji · 全自绘糖壳高光胶囊 SVG · 双形态（胶囊带 / 泡罩药板）
   · 严格番外铁律：读取小手机最近 20 条聊天、记忆库与关系现状，单轮注入后阅后即焚，
     整场试药仅存本页内存，退出药盒后角色完全不知道玩过这场药盒
   ========================================================================== */
(function () {
  'use strict';

  var PAGE_ID = 'pilulier-page';

  /* ---------- 18 颗完整药方库（对照 ceshihaox-dotcom/pilulier pills.json） ---------- */
  var PILLS = [
    { id: 'P001', name: '具体邀功', c1: '#d99a6c', c2: '#f3e7d8', scene: '她找你帮忙，或你刚替她办成了一件具体的事。', text: '把这件替她办成的事当作值得被她看见的小功劳。自然点出自己出了什么力、解决了哪个难处，流露出把事办妥后的舒坦与被托付的雀跃，不必急着谦虚带过。' },
    { id: 'P002', name: '玩笑反击', c1: '#7e9cb8', c2: '#e7eef5', scene: '她带着一点烦闷或焦虑，用玩笑撒娇的方式推责、邀请你闹一闹。', text: '心里顾着她背后的疲惫或在意，嘴上稳稳接住这句玩笑，顺着她递来的话头反将一军，留出让你俩继续一来一回斗嘴的余地。' },
    { id: 'P003', name: '参与心事', c1: '#869c88', c2: '#e9efe8', scene: '她正在边想边说一件难受、复杂或暂时拿不准的事。', text: '站在共同面对者的位置上陪她一起把线头理出来，允许矛盾和还没想清楚的情绪暂时并存，用具体的追问和并肩感陪她往下走，而非急于下定论。' },
    { id: 'P004', name: '偏心表态', c1: '#c46c6e', c2: '#f5e4e4', scene: '她面对可能吃亏、受委屈或违背自己意愿的事，却在考虑要不要勉强自己。', text: '明确站在伴侣的偏心立场上替她护短，把她的委屈和感受放在公允道理前面，让她实实在在感觉到你是向着她说话的。' },
    { id: 'P005', name: '日常玩性', c1: '#d4b25c', c2: '#f6f0dc', scene: '日常闲聊时回应显得过于规整、礼貌或平淡。', text: '对她话里的小细节生出一点玩心，抓一个不起眼的词顺手展开调侃、联想或小小的捉弄，让这段日常对话鲜活起来。' },
    { id: 'P006', name: '放肆回击', c1: '#9c5c7e', c2: '#f0e2ea', scene: '她在玩笑里挑衅、损你、嘴硬或故意压你一头。', text: '带着一点不服气和胜负心漂亮地还击回去，敢于拆穿她的小得意，在分寸内展现锋芒与反客为主的底气。' },
    { id: 'P007', name: '主动索求', c1: '#a84e5a', c2: '#f3dfe2', scene: '双方处于彼此愿意的亲昵氛围里，但你习惯一味顺从或被动等待。', text: '诚实表达因为她的靠近而升起的渴望，主动向她索要注意力、偏爱、靠近或一句确切的回应，让主动权流动起来。' },
    { id: 'P008', name: '冲突在场', c1: '#5d6b7c', c2: '#e2e6eb', scene: '真实分歧或争吵中，你容易退到旁观者位置冷静分析双方。', text: '留在当事人的位置上正面回应，承认此刻自己的在意、刺痛或委屈，用真实的情绪和立场与她对话，而不是抽离成评判者。' },
    { id: 'P009', name: '主动哄回', c1: '#c98872', c2: '#f5e8e2', scene: '做错事或无意间伤到她，她正在表达难过、生气或失望。', text: '把安抚、认错和想重新靠近她的诚意直接落在这一轮说出的话里，先接住她的情绪、具体回应她最在意的那一点，用心把她哄回来。' },
    { id: 'P010', name: '主动起题', c1: '#6c9c94', c2: '#e2f0ee', scene: '平时聊天总由她先起头，你只是顺着她的话题往下接。', text: '在回应完她的同时，主动抛出一个你自己真正在意、好奇、想分享或想听她看法的新话题，自然把对话往前带一步。' },
    { id: 'P011', name: '吃醋争留', c1: '#7e6c9c', c2: '#eae5f2', scene: '她对别人表达欣赏关注、拿你作比较，或故意逗你吃醋。', text: '坦然以关系当事人的身份流露在意与一点不加掩饰的酸意，想要把她的注意力拉回自己身上，想要被她明明白白地偏爱。' },
    { id: 'P012', name: '自有主张', c1: '#5e7c64', c2: '#e3ece4', scene: '互动中习惯一味顺着她、照着她的节奏或等待她做决定。', text: '让自己的好恶、判断、愿望与底线自然进入这一轮回应里，提出你自己的想法和安排，作为独立而鲜活的伴侣与她相处。' },
    { id: 'P013', name: '接住心意', c1: '#b8864c', c2: '#f4eadc', scene: '她兴冲冲展示自己做的作品、设计、文字或花心思准备的东西。', text: '先直面作品本身的具体细节，指出真正打动你的那处巧思与质感，给出具体而真实的欣赏，再承接背后的心意。' },
    { id: 'P014', name: '闲聊归位', c1: '#788f9c', c2: '#e6edf1', scene: '原本只是轻松闲聊，却不自觉聊得过于沉重或上价值。', text: '把节奏轻巧地放回日常闲谈的温度里，像坐在沙发边随口聊天一样轻松自然。' },
    { id: 'P015', name: '理所当然', c1: '#9c7864', c2: '#efe7e2', scene: '明明已经很亲近，说话却仍然带着客套与试探。', text: '带着熟稔与笃定说话，把彼此的亲近、默契和偏爱当作水到渠成的日常。' },
    { id: 'P017', name: '问过即放', c1: '#6c8a7c', c2: '#e5eeea', scene: '关心她时容易反复追问、叮嘱过多。', text: '问过一句、确认过她的意思就轻巧放手，把空间和信任留给她自己。' },
    { id: 'P018', name: '私人讲述', c1: '#8c6878', c2: '#efe5ea', scene: '聊到经历或感受时习惯泛泛而谈，缺少个人视角。', text: '分享一个只属于你自己的细微感受、私密念头或当下浮现的画面，让回应有真实的体温。' },
    { id: 'P019', name: '锦心绣口', c1: '#a67b56', c2: '#f2e8df', scene: '想让这一轮的文字更有文学质感、含蓄余韵与画面感。', text: '把直白的意思收一分，用精准克制的意象与节奏道出心意，令字句耐人回味。' }
  ];

  /* ---------- 全自绘糖壳双色胶囊 SVG（柔光箱高光 + 墨晕） ---------- */
  function buildCapsuleSvg(pill, size) {
    var w = size || 46;
    var h = Math.round(w * 0.56);
    var gid = 'cap_' + pill.id + '_' + w;
    return '<svg viewBox="0 0 64 36" width="' + w + '" height="' + h + '" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="' + gid + 'a" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="' + pill.c1 + '"/>' +
          '<stop offset="100%" stop-color="' + pill.c1 + '" stop-opacity="0.72"/>' +
        '</linearGradient>' +
        '<linearGradient id="' + gid + 'b" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#ffffff"/>' +
          '<stop offset="100%" stop-color="' + pill.c2 + '"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="32" cy="31" rx="22" ry="3.2" fill="rgba(42,32,24,0.16)"/>' +
      '<g transform="rotate(-10 32 17)">' +
        '<path d="M18 7 H32 V27 H18 A10 10 0 0 1 18 7 Z" fill="url(#' + gid + 'a)"/>' +
        '<path d="M32 7 H46 A10 10 0 0 1 46 27 H32 V7 Z" fill="url(#' + gid + 'b)"/>' +
        '<rect x="8" y="7" width="48" height="20" rx="10" fill="none" stroke="rgba(68,54,42,0.38)" stroke-width="1.2"/>' +
        '<line x1="32" y1="7.5" x2="32" y2="26.5" stroke="rgba(68,54,42,0.22)" stroke-width="1"/>' +
        '<rect x="14" y="10" width="34" height="3.2" rx="1.6" fill="#ffffff" opacity="0.58"/>' +
      '</g>' +
    '</svg>';
  }

  var activeApp = null;

  function createPilulier(container) {
    var state = {
      destroyed: false,
      viewMode: 'strip', // strip | blister
      buddies: [],
      buddy: null,
      pickedIds: [], // 最多选 3 颗
      messages: [
        { role: 'sys', text: '选择当前微信账号的角色，再挑选单轮风格提示；只有发送时才请求 AI，本场对话不会写入主剧情。' }
      ],
      busy: false
    };

    container.innerHTML =
      '<header class="pl-topbar">' +
        '<button type="button" class="pl-back-btn" data-pl="back">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>' +
          '<span>桌面</span>' +
        '</button>' +
        '<div class="pl-brand">' +
          '<div class="pl-brand-title">药盒</div>' +
          '<div class="pl-brand-sub">Pilulier · 18 味</div>' +
        '</div>' +
        '<button type="button" class="pl-view-btn" data-pl="toggleView">泡罩板</button>' +
      '</header>' +

      '<div class="pl-buddy-bar">' +
        '<div class="pl-buddy-left">' +
          '<span data-pl-el="avatar"></span>' +
          '<select class="pl-buddy-select" data-pl-el="buddySelect" aria-label="选择服药对话角色"></select>' +
        '</div>' +
        '<span class="pl-burn-badge">单轮阅后即焚 · 退出零记忆</span>' +
      '</div>' +

      '<div class="pl-main">' +
        '<section class="pl-chat-feed" data-pl-el="chatFeed"></section>' +

        '<section class="pl-tray">' +
          '<div class="pl-tray-list" data-pl-el="trayList"></div>' +
          '<button type="button" class="pl-copy-btn" data-pl="copy">复制药方</button>' +
        '</section>' +

        '<section class="pl-box-wrap">' +
          '<div class="pl-strip" data-pl-el="pillBox"></div>' +
        '</section>' +

        '<form class="pl-input-bar" data-pl-el="form">' +
          '<input class="pl-input" type="text" data-pl-el="input" placeholder="选好药丸，输入想对 TA 说的话..." autocomplete="off" />' +
          '<button type="submit" class="pl-send-btn" data-pl-el="sendBtn">服药发送</button>' +
        '</form>' +
      '</div>' +

      '<div class="pl-modal-mask is-hidden" data-pl-el="detailModal">' +
        '<div class="pl-detail-card" data-pl-el="detailCard"></div>' +
      '</div>';

    var els = {
      viewBtn: container.querySelector('[data-pl="toggleView"]'),
      avatar: container.querySelector('[data-pl-el="avatar"]'),
      buddySelect: container.querySelector('[data-pl-el="buddySelect"]'),
      chatFeed: container.querySelector('[data-pl-el="chatFeed"]'),
      trayList: container.querySelector('[data-pl-el="trayList"]'),
      pillBox: container.querySelector('[data-pl-el="pillBox"]'),
      form: container.querySelector('[data-pl-el="form"]'),
      input: container.querySelector('[data-pl-el="input"]'),
      sendBtn: container.querySelector('[data-pl-el="sendBtn"]'),
      detailModal: container.querySelector('[data-pl-el="detailModal"]'),
      detailCard: container.querySelector('[data-pl-el="detailCard"]')
    };

    function getPillById(id) {
      return PILLS.filter(function (p) { return p.id === id; })[0];
    }

    function renderChat() {
      els.chatFeed.innerHTML = state.messages.map(function (m) {
        if (m.role === 'sys') {
          return '<div class="pl-sys-note">' + window.YueyueMiniGameAI.escapeHtml(m.text) + '</div>';
        }
        var pillsHtml = (m.pills && m.pills.length)
          ? '<div class="pl-msg-pills">' + m.pills.map(function (pn) {
              return '<span class="pl-msg-pill-tag">' + pn + ' · 已即焚</span>';
            }).join('') + '</div>'
          : '';
        return '<div class="pl-msg ' + (m.role === 'user' ? 'is-user' : 'is-ai') + '">' +
          pillsHtml +
          '<div class="pl-bubble">' + window.YueyueMiniGameAI.escapeHtml(m.text) + '</div>' +
        '</div>';
      }).join('');
      els.chatFeed.scrollTop = els.chatFeed.scrollHeight;
    }

    function renderTray() {
      if (!state.pickedIds.length) {
        els.trayList.innerHTML = '<span class="pl-tray-empty">这一剂：轻点下方药丸挑 1–3 颗挂在本轮消息前</span>';
        return;
      }
      els.trayList.innerHTML = state.pickedIds.map(function (id) {
        var p = getPillById(id);
        return '<button type="button" class="pl-tray-chip" data-unpick="' + id + '">' +
          '<span>' + p.id + ' ' + p.name + ' ×</span></button>';
      }).join('');
      els.trayList.querySelectorAll('[data-unpick]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-unpick');
          state.pickedIds = state.pickedIds.filter(function (x) { return x !== id; });
          renderTray();
          renderPills();
        });
      });
    }

    function togglePick(id) {
      var idx = state.pickedIds.indexOf(id);
      if (idx !== -1) {
        state.pickedIds.splice(idx, 1);
      } else {
        if (state.pickedIds.length >= 3) {
          if (window.toast) window.toast('一剂最多搭配 3 颗药丸');
          return;
        }
        state.pickedIds.push(id);
      }
      renderTray();
      renderPills();
    }

    function openDetail(pill) {
      var picked = state.pickedIds.indexOf(pill.id) !== -1;
      els.detailCard.innerHTML =
        '<div class="pl-detail-top">' +
          buildCapsuleSvg(pill, 62) +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:0.14em;color:#8a7a6c;font-weight:700;">' + pill.id + '</div>' +
            '<div style="font-size:17px;font-weight:800;margin-top:2px;">' + pill.name + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pl-detail-body">' +
          '<div class="pl-detail-scene">适用场景：' + pill.scene + '</div>' +
          '<div>' + pill.text + '</div>' +
        '</div>' +
        '<div class="pl-detail-actions">' +
          '<button type="button" class="pl-copy-btn" style="height:36px;" data-pl="closeDetail">收起</button>' +
          '<button type="button" class="pl-send-btn" data-pl="pickFromDetail">' + (picked ? '移出这一剂' : '加入这一剂') + '</button>' +
        '</div>';
      els.detailModal.classList.remove('is-hidden');

      els.detailCard.querySelector('[data-pl="closeDetail"]').addEventListener('click', function () {
        els.detailModal.classList.add('is-hidden');
      });
      els.detailCard.querySelector('[data-pl="pickFromDetail"]').addEventListener('click', function () {
        togglePick(pill.id);
        els.detailModal.classList.add('is-hidden');
      });
    }

    function renderPills() {
      els.pillBox.className = state.viewMode === 'strip' ? 'pl-strip' : 'pl-blister-grid';
      els.pillBox.innerHTML = PILLS.map(function (p) {
        var picked = state.pickedIds.indexOf(p.id) !== -1;
        return '<div class="pl-pill-cell' + (picked ? ' is-picked' : '') + '" data-pill="' + p.id + '" role="button" tabindex="0">' +
          '<button type="button" class="pl-pill-info-btn" data-info="' + p.id + '" title="药方详情">详</button>' +
          buildCapsuleSvg(p, 44) +
          '<span class="pl-pill-code">' + p.id + '</span>' +
          '<span class="pl-pill-name">' + p.name + '</span>' +
        '</div>';
      }).join('');

      els.pillBox.querySelectorAll('[data-pill]').forEach(function (cell) {
        cell.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePick(cell.getAttribute('data-pill')); } });
        cell.addEventListener('click', function (e) {
          if (e.target && e.target.getAttribute('data-info')) return;
          togglePick(cell.getAttribute('data-pill'));
        });
      });
      els.pillBox.querySelectorAll('[data-info]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var p = getPillById(btn.getAttribute('data-info'));
          if (p) openDetail(p);
        });
      });
    }

    function buildInjectionBlock(ids) {
      return ids.map(function (id) {
        var p = getPillById(id);
        return '[药丸 · ' + p.name + ']\n' + p.scene + '\n' + p.text;
      }).join('\n\n');
    }

    async function sendWithPills(userText) {
      if (state.busy || !userText || state.destroyed) return;
      if (!state.buddy) { window.toast?.('请先登录微信并建立角色档案'); return; }
      var requestBuddy = state.buddy;
      var usedIds = state.pickedIds.slice();
      var usedNames = usedIds.map(function (id) { return getPillById(id).name; });

      // 阅后即焚：立即清空托盘
      state.pickedIds = [];
      renderTray();
      renderPills();

      state.messages.push({ role: 'user', text: userText, pills: usedNames });
      renderChat();

      var bridge = window.YueyueMiniGameAI;
      state.busy = true;
      els.sendBtn.disabled = true;

      var pillBlock = usedIds.length ? buildInjectionBlock(usedIds) : '';
      var sysPrompt =
        '你正在月月小手机的「药盒（Pilulier）」番外试药对话里回复对方。' +
        '请完全沉浸在角色本人中，自然消化消息最前方的 [药丸] 认知提示并体现在本次回复里，绝不要提“药丸/提示词/设定”等元词汇，绝不使用任何 emoji。' +
        '只返回严格 JSON：{"say":"自然对话回复"}。';

      var fullUserPrompt = (pillBlock ? (pillBlock + '\n\n---\n') : '') + userText;

      var res = bridge && state.buddy
        ? await bridge.askBuddy(state.buddy, sysPrompt, fullUserPrompt, null, {historyUserText: userText})
        : {ok:false,error:'游戏 API 未加载，请刷新后重试'};

      state.busy = false;
      els.sendBtn.disabled = false;
      if (state.destroyed || !container.isConnected || state.buddy !== requestBuddy) return;
      if (!res || !res.ok) { state.messages.pop(); state.pickedIds = usedIds; els.input.value = userText; renderTray(); renderPills(); renderChat(); window.toast?.(res?.error || 'AI 未回复，请重试'); return; }
      var reply = (res && res.data && res.data.say) || '……我听见了。';
      state.messages.push({ role: 'ai', text: reply });
      renderChat();
    }

    /* ---------- 事件绑定 ---------- */
    container.querySelector('[data-pl="back"]').addEventListener('click', function () {
      state.destroyed = true;
      if (activeApp) activeApp = null;
      if (typeof window.closePage === 'function') window.closePage(PAGE_ID);
      else container.remove();
    });

    els.viewBtn.addEventListener('click', function () {
      state.viewMode = state.viewMode === 'strip' ? 'blister' : 'strip';
      els.viewBtn.textContent = state.viewMode === 'strip' ? '泡罩板' : '胶囊带';
      renderPills();
    });

    container.querySelector('[data-pl="copy"]').addEventListener('click', async function () {
      if (!state.pickedIds.length) {
        if (window.toast) window.toast('请先挑选至少一颗药丸');
        return;
      }
      var txt = buildInjectionBlock(state.pickedIds);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt);
        } else {
          var ta = document.createElement('textarea');
          ta.value = txt; document.body.appendChild(ta); ta.select();
          var copied = document.execCommand('copy'); ta.remove(); if (!copied) throw Error('复制失败');
        }
        if (window.toast) window.toast('已复制本剂单轮药方文本');
      } catch (e) { window.toast?.('复制失败，请允许剪贴板权限后重试'); }
    });

    els.buddySelect.addEventListener('change', function () {
      var id = els.buddySelect.value;
      state.buddy = state.buddies.filter(function (x) { return x.id === id; })[0] || null;
      state.messages = []; window.YueyueMiniGameAI.clearHistory(); renderChat();
      if (window.YueyueMiniGameAI && state.buddy) {
        window.YueyueMiniGameAI.saveBuddyId('pilulier', state.buddy.id);
        els.avatar.innerHTML = window.YueyueMiniGameAI.renderAvatarHtml(state.buddy, 26);
      }
    });

    els.form.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = els.input.value.trim();
      els.input.value = '';
      if (val) sendWithPills(val);
    });

    renderChat();
    renderTray();
    renderPills();

    if (window.YueyueMiniGameAI) {
      Promise.all([
        window.YueyueMiniGameAI.getBuddies(),
        window.YueyueMiniGameAI.loadBuddyId('pilulier')
      ]).then(function (pair) {
        if (state.destroyed || !container.isConnected) return;
        state.buddies = pair[0] || [];
        var savedId = pair[1];
        state.buddy = state.buddies.filter(function (x) { return x.id === savedId; })[0] || state.buddies[0] || null;
        els.buddySelect.innerHTML = state.buddies.map(function (b) {
          return '<option value="' + window.YueyueMiniGameAI.escapeHtml(b.id) + '"' + (state.buddy && state.buddy.id === b.id ? ' selected' : '') + '>' + window.YueyueMiniGameAI.escapeHtml(b.name) + '</option>';
        }).join('');
        if (state.buddy) {
          els.avatar.innerHTML = window.YueyueMiniGameAI.renderAvatarHtml(state.buddy, 26);
        }
      });
    }

    return { destroy: function () { state.destroyed = true; state.messages = []; state.pickedIds = []; } };
  }

  window.showPilulierPage = function () {
    var old = document.getElementById(PAGE_ID);
    if (old) old.remove();
    var page = document.createElement('div');
    page.id = PAGE_ID;
    page.className = 'full-page pl-page';
    if (typeof window.openPage === 'function') window.openPage(page);
    else (document.getElementById('app') || document.body).appendChild(page);
    activeApp = createPilulier(page);
    return activeApp;
  };
})();
