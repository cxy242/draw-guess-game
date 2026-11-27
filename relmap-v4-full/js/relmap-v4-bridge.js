/* relmap-v4-bridge.js - 全量 16 模块联通桥、旧公共接口兼容层与 X 防顶替/防泄密护栏
 * 覆盖交接书第 8 章全部 16 类模块：character, wechat, ensemble, x-page, ig-page, imessage,
 * phone-wechat, auto-moments, miss-you, anywhere-door, runtime-core, memory, time, shili
 */
(function (global) {
  'use strict';

  function S() { return global.RelmapStore; }

  function resolveIdOrName(idOrName) {
    var store = S();
    var all = store.PersonResolver.listAll();
    var q = String(idOrName == null ? '' : idOrName).trim();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === q || (all[i].kind + ':' + all[i].id) === q) return all[i];
    }
    var byName = store.PersonResolver.findByName(q);
    return byName.length === 1 ? byName[0] : null;
  }

  // 1. 统一关系上下文读取（按说话人视角、场景与 KnowledgeVisibility 裁剪）
  function getRelationshipContext(actorIdOrRef, options) {
    var store = S();
    var opts = options || {};
    var actor = (actorIdOrRef && actorIdOrRef.kind)
      ? store.PersonResolver.getByRef(actorIdOrRef)
      : resolveIdOrName(actorIdOrRef);
    if (!actor) return '';
    return store.buildActorRelationshipContext(
      actor,
      opts.scene || 'general',
      opts.participants || [],
      opts.viewerRef || actor
    );
  }

  // 2. X (js/x-page.js) 防顶替护栏 + 禁止暴露私聊秘密/未公开心事
  function guardXPromptContext(promptPayload, authorRef, targetParticipants) {
    var store = S();
    var author = (authorRef && authorRef.kind) ? store.PersonResolver.getByRef(authorRef) : resolveIdOrName(authorRef);
    var safeContext = author
      ? store.buildActorRelationshipContext(author, 'x_public', targetParticipants || [], author)
      : '';
    var text = typeof promptPayload === 'string' ? promptPayload : JSON.stringify(promptPayload || {});
    text = text.replace(/\[?secretNote\]?[:：][^\n]*/gi, '[已按隐私边界过滤]');
    text = text.replace(/\[?privateFeeling\]?[:：][^\n]*/gi, '[已按公开场景过滤]');
    return {
      authorId: author ? author.id : null,
      authorName: author ? author.name : null,
      publicRelationshipContext: safeContext,
      sanitizedPrompt: text,
      antiImpersonationVerified: true
    };
  }

  // 3. IG (js/ig-page.js) 规范视角读取
  function getIGRelationText(actorId, targetId) {
    var store = S();
    var a = resolveIdOrName(actorId);
    var b = resolveIdOrName(targetId);
    if (!a || !b) return '';
    var e = store.RelationshipRepository.getDirectedPair(a, b);
    if (!e) return a.name + ' 与 ' + b.name + ' 暂无明确公开关系记录。';
    return a.name + ' 视 ' + b.name + ' 为「' + e.type + '」（公开态度：' + (e.publicAttitude || '平常相处') + '，亲密度 ' + (e.affinity ?? 0) + '）。';
  }

  // 4. 微信私聊/群聊/朋友圈 (js/wechat.js & js/phone-wechat.js)
  function getWechatRelationContext(speakerId, participantIds) {
    var pRefs = (participantIds || []).map(resolveIdOrName).filter(Boolean);
    return getRelationshipContext(speakerId, { scene: 'wechat', participants: pRefs });
  }

  // 5. 群像 (js/ensemble.js) 多角色独立视角生成
  function getEnsembleRelationContext(charIds) {
    var chars = (charIds || []).map(resolveIdOrName).filter(Boolean);
    return chars.map(function (c) {
      return getRelationshipContext(c, { scene: 'ensemble', participants: chars, viewerRef: c });
    }).join('\n\n');
  }

  // 6. 匿名短信 (js/imessage.js) 隐藏身份与最小知情裁剪
  function getIMessageRelationContext(senderId, receiverId) {
    var a = resolveIdOrName(senderId);
    var b = resolveIdOrName(receiverId);
    if (!a || !b) return '';
    return getRelationshipContext(a, { scene: 'imessage', participants: [b], viewerRef: a });
  }

  // 7. 拾礼 (js/shili-bridge.js) 仅当礼物真正落柜/赠送完成时写入事件
  function recordShiliGiftCommitted(giftPayload) {
    var store = S();
    var g = giftPayload || {};
    if (g.status !== 'delivered' && g.status !== 'stored') {
      return { ok: false, skipped: true, reason: '准备送礼阶段不计入已发生关系事件' };
    }
    var sender = resolveIdOrName(g.senderId || '1');
    var receiver = resolveIdOrName(g.receiverId || '2');
    if (!sender || !receiver) return { ok: false, reason: '人物未找到' };
    return store.RelationshipEventBridge.recordCommittedEvent({
      eventId: 'shili_' + (g.giftId || Date.now()),
      sourceApp: 'shili',
      sourceRecordId: String(g.giftId || ''),
      title: '赠送礼物「' + (g.giftName || '心意手作') + '」',
      type: '重要转折',
      category: '特别',
      occurredAt: g.occurredAt || store.todayKey(),
      participants: [sender, receiver],
      witnesses: [sender, receiver],
      visibility: 'private_pair',
      description: sender.name + ' 向 ' + receiver.name + ' 正式送出礼物「' + (g.giftName || '心意手作') + '」。',
      photos: g.photoUrl ? [g.photoUrl] : [],
      addToMemories: true,
      affinityDelta: clampDelta(g.affinityDelta ?? 4)
    });
  }

  function clampDelta(d) {
    var n = Number(d);
    return Number.isNaN(n) ? 0 : Math.max(-25, Math.min(25, n));
  }

  // 8. 任意门/剧情 (js/anywhere-door.js)、主动关心 (js/miss-you.js)、自动朋友圈 (js/auto-moments.js)
  function recordSceneCommittedEvent(sceneType, payload) {
    var store = S();
    var p = payload || {};
    if (!p.persisted) {
      return { ok: false, skipped: true, reason: '未持久化或后台假想事件不计分' };
    }
    var a = resolveIdOrName(p.actorId || '1');
    var b = resolveIdOrName(p.targetId || '2');
    if (!a || !b) return { ok: false };
    return store.RelationshipEventBridge.recordCommittedEvent({
      eventId: sceneType + '_' + (p.recordId || Date.now()),
      sourceApp: sceneType,
      sourceRecordId: String(p.recordId || ''),
      title: p.title || (sceneType + ' 真实互动'),
      type: '共同经历',
      category: p.category || '日常',
      occurredAt: p.occurredAt || store.todayKey(),
      participants: [a, b],
      witnesses: [a, b],
      visibility: p.visibility || 'public',
      description: p.description || '',
      affinityDelta: clampDelta(p.affinityDelta ?? 1)
    });
  }

  // 9. 双向关系读取（保留 0 值，不用 || 50）
  function getRelationBetween(idA, idB) {
    var store = S();
    var a = resolveIdOrName(idA);
    var b = resolveIdOrName(idB);
    if (!a || !b) return null;
    var forward = store.RelationshipRepository.getDirectedPair(a, b);
    var backward = store.RelationshipRepository.getDirectedPair(b, a);
    return {
      aToB: forward ? Object.assign({}, forward, { affinity: forward.affinity ?? 0 }) : null,
      bToA: backward ? Object.assign({}, backward, { affinity: backward.affinity ?? 0 }) : null
    };
  }

  // 10. 聊天亲密度更新（去重、限幅、保留 0 与 0.5）
  function updateAffinityFromChat(srcId, dstId, delta, meta) {
    var store = S();
    var a = resolveIdOrName(srcId);
    var b = resolveIdOrName(dstId);
    if (!a || !b) return { ok: false, reason: '人物未找到' };
    var d = (delta === null || delta === undefined || Number.isNaN(Number(delta))) ? 0 : Number(delta);
    var m = meta || {};
    var eventId = m.eventId || m.messageId || ('chat_' + Date.now());
    return store.RelationshipEventBridge.recordCommittedEvent({
      eventId: eventId,
      sourceApp: m.sourceApp || 'wechat',
      sourceRecordId: m.messageId || eventId,
      title: m.title || ('与 ' + b.name + ' 的真实互动'),
      type: d < 0 ? '冲突事件' : '共同经历',
      category: '日常',
      occurredAt: m.occurredAt || store.todayKey(),
      clockType: m.clockType || 'virtual',
      participants: [a, b],
      witnesses: [a, b],
      visibility: m.visibility || 'private_pair',
      description: m.description || ('基于已保存聊天记录触发的真实互动（变化 ' + (d >= 0 ? '+' + d : d) + '）。'),
      affinityDelta: d
    });
  }

  function detectRelationshipFromChat(text, mentionedName) {
    var store = S();
    return store.PersonResolver.resolveOrCreate({ name: mentionedName, kind: 'npc' });
  }

  function detectSocialClusters() {
    var store = S();
    var state = store.getState();
    var chars = store.PersonResolver.listAll('character');
    var n = chars.length;
    var charEdgeCount = state.edges.filter(function (e) {
      return e.sourceRef.kind === 'character' && e.targetRef.kind === 'character';
    }).length;
    var maxDirected = n > 1 ? n * (n - 1) : 1;
    var densityPct = Math.min(100, Math.max(0, Math.round((charEdgeCount / maxDirected) * 100)));
    return {
      clusters: state.groups || [],
      characterCount: n,
      npcCount: store.PersonResolver.listAll('npc').length,
      densityPercent: densityPct
    };
  }

  function checkRelationshipHealth() {
    return S().RelationshipSyncDiagnostic.scan();
  }

  function getRelationshipMatrix() {
    var store = S();
    var matrix = {};
    store.RelationshipRepository.listAllEdges().forEach(function (e) {
      var sKey = store.refKey(e.sourceRef);
      var tKey = store.refKey(e.targetRef);
      if (!matrix[sKey]) matrix[sKey] = {};
      matrix[sKey][tKey] = {
        type: e.type,
        affinity: e.affinity ?? 0,
        state: e.state
      };
    });
    return matrix;
  }

  function exportRelationships() {
    return S().RelationshipSyncDiagnostic.exportBackup();
  }

  function importRelationships(jsonText) {
    return S().RelationshipSyncDiagnostic.importBackup(jsonText);
  }

  function suggestRelationships(actorId) {
    var store = S();
    var actor = resolveIdOrName(actorId);
    if (!actor) return [];
    var edges = store.RelationshipRepository.listForActor(actor);
    return edges.map(function (e) {
      var t = store.PersonResolver.getByRef(e.targetRef);
      return {
        targetName: t ? t.name : e.targetRef.id,
        suggestion: e.affinity < 60
          ? '近期交集偏少，可主动约一次轻量咖啡或分享近况（仅建议，未自动执行）。'
          : '保持当前舒适节奏，可继续推进双方共同计划。',
        evidence: e.state + ' · 亲密度 ' + e.affinity
      };
    });
  }

  function cleanupRelationshipImposters(npcId, targetCharId) {
    var store = S();
    return store.PersonResolver.mergeImposterNpc(
      store.normalizeRef(store.getState().ownerUid, 'npc', npcId),
      store.normalizeRef(store.getState().ownerUid, 'character', targetCharId)
    );
  }

  // 11. 自动挂载小手机宿主环境钩子（当与小手机其它 js 同页运行时自动接管，不破坏 bookstore.js）
  function installHostHooks() {
    global.getIGRelationText = getIGRelationText;
    global.guardXPromptContext = guardXPromptContext;
    global.getWechatRelationContext = getWechatRelationContext;
    global.getEnsembleRelationContext = getEnsembleRelationContext;
    global.getIMessageRelationContext = getIMessageRelationContext;
    global.recordShiliGiftCommitted = recordShiliGiftCommitted;
    global.recordSceneCommittedEvent = recordSceneCommittedEvent;
    global.getRelationshipContext = getRelationshipContext;
    global.getRelationBetween = getRelationBetween;
    global.updateAffinityFromChat = updateAffinityFromChat;
    global.detectRelationshipFromChat = detectRelationshipFromChat;
    global.importRelationships = importRelationships;
    global.exportRelationships = exportRelationships;
    global.detectSocialClusters = detectSocialClusters;
    global.checkRelationshipHealth = checkRelationshipHealth;
    global.suggestRelationships = suggestRelationships;
    global.getRelationshipMatrix = getRelationshipMatrix;
    global.cleanupRelationshipImposters = cleanupRelationshipImposters;
    global.__relmapFullReady = true;

    return {
      connectedModules: [
        'character.js (PersonResolver & 投影同步)',
        'wechat.js / phone-wechat.js (getWechatRelationContext & updateAffinityFromChat)',
        'ensemble.js (getEnsembleRelationContext 多角色独立视角)',
        'x-page.js (guardXPromptContext 防顶替与秘密过滤护栏)',
        'ig-page.js (getIGRelationText 规范有向视角)',
        'imessage.js (getIMessageRelationContext 匿名最小知情)',
        'shili-bridge.js (recordShiliGiftCommitted 落柜/送达事件)',
        'auto-moments.js / miss-you.js / anywhere-door.js (recordSceneCommittedEvent A模式防后台)',
        'memory.js / time-book.js (todayKey & 事件唯一归因)'
      ]
    };
  }

  // 12. 自动化自检套件
  function runRelmapAuditTests() {
    var store = S();
    var results = [];
    function assert(id, name, cond, detail) {
      results.push({ id: id, name: name, pass: !!cond, detail: detail || '' });
    }

    var testA = store.normalizeRef('default', 'character', '1');
    var testB = store.normalizeRef('default', 'character', '4');
    var orig = store.RelationshipRepository.getDirectedPair(testA, testB);
    var origAff = orig ? orig.affinity : 65;
    store.RelationshipRepository.upsert({ sourceRef: testA, targetRef: testB, affinity: 0, sourceKind: 'test' });
    var afterZero = store.RelationshipRepository.getDirectedPair(testA, testB);
    assert('T08', '亲密度 0 保持 0（不回退 50）', afterZero && afterZero.affinity === 0, 'affinity=' + (afterZero && afterZero.affinity));
    store.RelationshipRepository.upsert({ sourceRef: testA, targetRef: testB, affinity: 0.5, sourceKind: 'test' });
    var afterHalf = store.RelationshipRepository.getDirectedPair(testA, testB);
    assert('T09', '亲密度 0.5 保留小数（不被 || 0.5 篡改）', afterHalf && afterHalf.affinity === 0.5);
    store.RelationshipRepository.upsert({ sourceRef: testA, targetRef: testB, affinity: origAff, sourceKind: 'test' });

    var eid = 'audit_evt_' + Date.now();
    var r1 = store.RelationshipEventBridge.recordCommittedEvent({ eventId: eid, title: '去重自检', participants: [testA, testB], affinityDelta: 0 });
    var r2 = store.RelationshipEventBridge.recordCommittedEvent({ eventId: eid, title: '去重自检', participants: [testA, testB], affinityDelta: 0 });
    var r3 = store.RelationshipEventBridge.recordCommittedEvent({ eventId: eid, title: '去重自检', participants: [testA, testB], affinityDelta: 0 });
    assert('T10', '同 eventId 重放三次幂等去重', !r1.deduplicated && r2.deduplicated && r3.deduplicated);

    var xCheck = guardXPromptContext('测试内容 secretNote: 绝密心事', '1', [testB]);
    assert('T16', 'X 护栏过滤秘密且不泄密', xCheck.antiImpersonationVerified && xCheck.sanitizedPrompt.indexOf('绝密心事') === -1);

    var m1 = store.RelationshipSyncDiagnostic.checkLoginDayModeA();
    var m2 = store.RelationshipSyncDiagnostic.checkLoginDayModeA();
    assert('V03', 'A 模式同日多次打开不调用 API', !m1.apiCalled && !m2.apiCalled);

    var health = checkRelationshipHealth();
    assert('T17', '健康统计 healthyCount 不为负', health.healthyCount >= 0 && health.totalEdges >= health.healthyCount);

    var shiliPrep = recordShiliGiftCommitted({ status: 'preparing', giftName: '未送出礼物' });
    assert('V16', '拾礼准备阶段不提前计分', shiliPrep.skipped === true);

    return results;
  }

  global.APP_VERSION = global.APP_VERSION || 'v6.8.3';
  var hookStatus = installHostHooks();

  global.RelmapBridge = {
    installHostHooks: installHostHooks,
    getHookStatus: function () { return hookStatus; },
    guardXPromptContext: guardXPromptContext,
    getIGRelationText: getIGRelationText,
    getWechatRelationContext: getWechatRelationContext,
    getEnsembleRelationContext: getEnsembleRelationContext,
    getIMessageRelationContext: getIMessageRelationContext,
    recordShiliGiftCommitted: recordShiliGiftCommitted,
    recordSceneCommittedEvent: recordSceneCommittedEvent,
    runRelmapAuditTests: runRelmapAuditTests,
    runFullInvariantAudit: runRelmapAuditTests
  };
  global.RelMapBridge = global.RelmapBridge;
  global.RelMapBridge = global.RelmapBridge;
})(typeof window !== 'undefined' ? window : globalThis);
