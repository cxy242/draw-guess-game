// relmap-v4.js - 月月小手机「关系网」V4+ 完整控制器、展开+呼吸动态图谱引擎、NPC头像自定义替换与X/IG社交联动护栏
// 严格遵守《开发交接书》(2026-11-10)：
// 1. 唯一规范数据真相源、16 功能 + 3 弹层、24 屏映射；
// 2. 动态关系族谱（F02 / P02）：初次点开由中心向四圈层渐进弹开（Unfold），观看时常驻柔和呼吸感与能量脉冲粒子（RAF + 页面卸载自动清理防泄漏 R24）；
// 3. 角色与用户档案真实提取：不造用户替身，未建档 NPC 使用男女基础默认头像并支持点击上传图片替换；
// 4. 联通 X / IG / 微信 / 群像：提供统一只读关系上下文与反顶替用户/反视角夺舍评论清洗器。

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RelationshipV4 = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var Contract = (typeof window !== 'undefined' && window.RelationshipContract)
    ? window.RelationshipContract
    : (typeof require === 'function' ? require('./relmap-contract.js') : null);

  var REL_CATS = {
    family:    { key: 'family',    ring: 54,  label: '家人 / 挚爱圈', color: '#c46666' },
    friend:    { key: 'friend',    ring: 89,  label: '朋友 / 信任圈', color: '#56809c' },
    colleague: { key: 'colleague', ring: 126, label: '同事 / 合作圈', color: '#5f8a58' },
    stranger:  { key: 'stranger',  ring: 166, label: '相识 / 泛交圈', color: '#8c8c8c' }
  };
  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch];
    });
  }

  function RelationshipV4Engine(db) {
    this.db = db || (typeof window !== 'undefined' ? window.db : null);
    this.resolver = Contract ? new Contract.PersonResolver(this.db) : null;
    this.repo = Contract ? new Contract.RelationshipRepository(this.db, this.resolver) : null;
    this.bridge = Contract ? new Contract.RelationshipEventBridge(this.repo, this.db) : null;

    this.state = {
      activeOwnerUid: 'default_user',
      selectedActorId: null,
      selectedTargetId: null,
      currentRoute: 'F01',
      subViewId: null,
      historyStack: [],
      graphRafId: null,
      graphZoom: 1,
      graphPanX: 0,
      graphPanY: 0
    };
  }

  // 1. 初始化与登录日增量健康检查 + 自动清理历史用户替身 NPC (V01-V03, R17, R26)
  RelationshipV4Engine.prototype.checkLoginDayHealth = async function (ownerUid) {
    ownerUid = String(ownerUid || this.state.activeOwnerUid || 'default_user');
    if (this.resolver && typeof this.resolver.purgeUserImposterNpcs === 'function') {
      await this.resolver.purgeUserImposterNpcs(ownerUid);
    }
    if (!this.db || !this.db.config) return { isNewDay: false, isSameDay: true, processedEvents: 0 };

    var todayStr = new Date().toISOString().slice(0, 10);
    var keyLastDay = 'rel_last_login_day_' + ownerUid;
    var rec = await this.db.config.get(keyLastDay);
    var lastDay = rec != null ? ((typeof rec === 'object' && rec.value != null) ? rec.value : rec) : null;

    if (!lastDay) {
      await this.db.config.put({ id: keyLastDay, key: keyLastDay, value: todayStr });
      return { isNewDay: false, isFirstBaseline: true, isSameDay: false, processedEvents: 0 };
    }
    if (String(lastDay) === String(todayStr)) {
      return { isNewDay: false, isSameDay: true, processedEvents: 0 };
    }

    await this.db.config.put({ id: keyLastDay, key: keyLastDay, value: todayStr });
    var pendingEvents = await this.scanUnprocessedEvents(ownerUid);
    return { isNewDay: true, isSameDay: false, processedEvents: pendingEvents.length };
  };

  RelationshipV4Engine.prototype.scanUnprocessedEvents = async function (ownerUid) {
    if (!this.db || !this.db.rel_events) return [];
    var all = await this.db.rel_events.toArray();
    return all.filter(function (e) {
      return String(e.ownerUid) === String(ownerUid) && !e.processedVersion;
    });
  };

  // 2. 环形排布与避让算法 + 展开动画初始偏移参数计算 (R19)
  RelationshipV4Engine.prototype.arrangeRingTopology = function (nodes) {
    if (!nodes || nodes.length === 0) return;
    var center = nodes[0];
    center.x = 0; center.y = 0; center.fx = 0; center.fy = 0;

    var groups = { family: [], friend: [], colleague: [], stranger: [] };
    for (var i = 1; i < nodes.length; i++) {
      var n = nodes[i];
      var catKey = (n.cat && REL_CATS[n.cat]) ? n.cat : 'stranger';
      groups[catKey].push(n);
    }

    var order = ['family', 'friend', 'colleague', 'stranger'];
    var globalIdx = 0;
    for (var gi = 0; gi < order.length; gi++) {
      var key = order[gi];
      var list = groups[key];
      if (!list.length) continue;

      var baseRing = REL_CATS[key].ring;
      list.sort(function (a, b) {
        return (b.affinity ?? 0) - (a.affinity ?? 0);
      });

      var count = list.length;
      for (var j = 0; j < count; j++) {
        var node = list[j];
        var aff = Math.max(0, Math.min(100, Number(node.affinity ?? 0)));
        var r = baseRing - (aff - 50) * 0.22;
        var minArc = 48;
        var step = Math.max((2 * Math.PI) / count, minArc / Math.max(r, 48));
        var start = (gi + 1) * 0.785;
        var ang = start + step * j;

        node.x = node.fx = Math.round(Math.cos(ang) * r);
        node.y = node.fy = Math.round(Math.sin(ang) * r);
        // 用于初始从中心向外弹开 (Radial Unfold) 的反向位移与错峰延迟
        node.unfoldDelayMs = 140 + gi * 110 + j * 65;
        node.breathDurationSec = (4.2 + (globalIdx % 4) * 0.45).toFixed(2);
        node.phaseOffset = globalIdx * 1.15;
        globalIdx++;
      }
    }
  };

  // 3. 构建全量图谱数据模型：严格从角色档案与用户真实档案提取，未建档 NPC 使用男女默认基础头像 (R01, R07, R18, R20)
  RelationshipV4Engine.prototype.buildGraphData = async function (actorCharId) {
    if (!this.db || !this.db.characters) return { nodes: [], links: [] };
    var aid = String(actorCharId);
    var ownerUid = this.state.activeOwnerUid || 'default_user';
    var userProfile = this.resolver ? await this.resolver.getCanonicalUserProfile(ownerUid) : { id: 'user', name: '我', avatar: '' };

    var allChars = await this.db.characters.toArray();
    var allNpcs = this.db.npcCharacters ? await this.db.npcCharacters.toArray() : [];
    var allEdges = this.db.relationships ? await this.db.relationships.toArray() : [];

    var centerChar = allChars.find(function (c) {
      return String(c.id) === aid && (c.ownerUid == null || String(c.ownerUid) === ownerUid);
    });
    if (!centerChar && aid === String(userProfile.id)) {
      centerChar = userProfile;
    }
    if (!centerChar) return { nodes: [], links: [] };

    var nodes = [{
      id: String(centerChar.id),
      name: centerChar.name || '中心人物',
      avatar: centerChar.avatar || 'relmap-v4-assets/avatars/npc_default_female.jpg',
      isCenter: true,
      _size: 64
    }];

    var links = [];
    var actorEdges = allEdges.filter(function (e) {
      return String(e.charId) === aid && String(e.ownerUid) === ownerUid;
    });
    var seenTargets = new Set([aid]);

    for (var i = 0; i < actorEdges.length; i++) {
      var e = actorEdges[i];
      var tid = String(e.targetId);

      // 如果该边指向用户自己（无论写的是 'user' 还是用户的名字），一律归并至唯一真实用户档案，绝不产生重复替身节点！
      if (this.resolver && (await this.resolver.isUserIdentity(ownerUid, tid) || await this.resolver.isUserIdentity(ownerUid, e.targetName))) {
        tid = String(userProfile.id);
      }
      if (seenTargets.has(tid)) continue;
      seenTargets.add(tid);

      var matchedChar = allChars.find(function (c) { return String(c.id) === tid && (c.ownerUid == null || String(c.ownerUid) === ownerUid); });
      var matchedNpc = allNpcs.find(function (n) { return String(n.id) === tid && String(n.ownerUid) === ownerUid; });
      var isUserNode = (tid === String(userProfile.id));

      var targetName = isUserNode
        ? userProfile.name
        : ((matchedChar && matchedChar.name) || (matchedNpc && matchedNpc.name) || e.targetName || '未命名');

      var defaultNpcAva = (matchedNpc && matchedNpc.gender === 'female')
        ? 'relmap-v4-assets/avatars/npc_default_female.jpg'
        : 'relmap-v4-assets/avatars/npc_default_male.jpg';

      var targetAvatar = isUserNode
        ? (userProfile.avatar || 'relmap-v4-assets/avatars/npc_default_female.jpg')
        : ((matchedChar && matchedChar.avatar) || (matchedNpc && matchedNpc.avatar) || e.targetAvatar || defaultNpcAva);

      var catKey = 'stranger';
      var typeStr = String(e.type || '');
      if (['父亲', '母亲', '父母', '孩子', '儿子', '女儿', '伴侣', '丈夫', '妻子', '恋人', '家人', '亲人', '挚爱'].indexOf(typeStr) !== -1) {
        catKey = 'family';
      } else if (['朋友', '挚友', '闺蜜', '好友', '搭档', '盟友', '深厚盟友'].indexOf(typeStr) !== -1) {
        catKey = 'friend';
      } else if (['同事', '老板', '员工', '上司', '下属', '合作', '同僚'].indexOf(typeStr) !== -1) {
        catKey = 'colleague';
      }

      nodes.push({
        id: tid,
        name: targetName,
        avatar: targetAvatar,
        affinity: e.affinity ?? 0,
        type: e.type || '认识',
        cat: catKey,
        isUser: isUserNode,
        isNpc: Boolean(!isUserNode && !matchedChar && (matchedNpc || tid.startsWith('npc_'))),
        _size: 44
      });

      links.push({
        source: aid,
        target: tid,
        type: e.type || '认识',
        affinity: e.affinity ?? 0,
        color: REL_CATS[catKey].color
      });
    }

    this.arrangeRingTopology(nodes);
    return { nodes: nodes, links: links };
  };

  // 4. 停止并清理图谱动画循环（防止 R24 反复开关导致 RAF / 内存泄漏）
  RelationshipV4Engine.prototype.stopGraphAnimation = function () {
    if (this.state.graphRafId) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this.state.graphRafId);
      }
      this.state.graphRafId = null;
    }
  };

  // 5. 渲染带有「中心渐进展开 + 常驻呼吸感 + 连线流光脉冲」的动态关系族谱 (F02 / P02)
  RelationshipV4Engine.prototype.renderGraphView = async function (container) {
    var self = this;
    this.stopGraphAnimation();
    var aid = this.state.selectedActorId;
    if (!aid) {
      container.innerHTML = '<div class="rel-card"><p>请先在人物页选择一个视角人物。</p></div>';
      return;
    }

    var graphData = await this.buildGraphData(aid);
    var centerNode = graphData.nodes[0];
    var orbitNodes = graphData.nodes.slice(1);
    var cx = 195;
    var cy = 275;

    // 构造 SVG 有向连线 + 流动能量微粒
    var svgLinesHtml = '';
    for (var i = 0; i < orbitNodes.length; i++) {
      var n = orbitNodes[i];
      var tx = cx + n.x;
      var ty = cy + n.y;
      var color = REL_CATS[n.cat] ? REL_CATS[n.cat].color : '#8c8c8c';
      var strokeW = (1.2 + (n.affinity / 100) * 1.6).toFixed(2);
      var dash = n.cat === 'stranger' ? 'stroke-dasharray="4 3"' : '';
      svgLinesHtml +=
        '<line class="rel-graph-edge-line" data-edge-idx="' + i + '" ' +
          'x1="' + cx + '" y1="' + cy + '" x2="' + tx + '" y2="' + ty + '" ' +
          'stroke="' + color + '" stroke-width="' + strokeW + '" ' + dash + ' ' +
          'style="animation-delay:' + (n.unfoldDelayMs - 40) + 'ms, ' + (n.unfoldDelayMs + 800) + 'ms;" />' +
        '<circle class="rel-edge-pulse-dot" data-pulse-idx="' + i + '" r="2.8" fill="' + color + '" opacity="0.85" cx="' + cx + '" cy="' + cy + '" />';
    }

    // 构造外圈人物节点（带径向展开初始向量与错相呼吸动画）
    var orbitHtml = '';
    for (var j = 0; j < orbitNodes.length; j++) {
      var node = orbitNodes[j];
      var nx = cx + node.x;
      var ny = cy + node.y;
      var ringColor = REL_CATS[node.cat] ? REL_CATS[node.cat].color : '#8c8c8c';
      var mx = Math.round(cx + node.x * 0.58);
      var my = Math.round(cy + node.y * 0.58);

      orbitHtml +=
        '<div class="rel-graph-node-orbit" data-node-id="' + escapeHTML(node.id) + '" data-is-npc="' + (node.isNpc ? '1' : '0') + '" ' +
          'style="left:' + nx + 'px; top:' + ny + 'px; --start-dx:' + (-node.x) + 'px; --start-dy:' + (-node.y) + 'px; --expand-delay:' + node.unfoldDelayMs + 'ms; --breath-dur:' + node.breathDurationSec + 's;">' +
          '<img src="' + escapeHTML(node.avatar) + '" alt="' + escapeHTML(node.name) + '" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid ' + ringColor + ';box-shadow:0 2px 8px rgba(0,0,0,0.15);">' +
          '<span style="font-size:10.5px;font-weight:700;background:rgba(247,244,234,0.95);padding:1px 6px;border-radius:4px;margin-top:2px;border:1px solid #d4cbb8;">' + escapeHTML(node.name) + '</span>' +
        '</div>' +
        '<div class="rel-edge-score-badge" style="position:absolute;left:' + mx + 'px;top:' + my + 'px;transform:translate(-50%,-50%);background:' + ringColor + ';color:#fff;font-size:9.5px;font-weight:700;padding:1px 5px;border-radius:4px;z-index:18;animation:relCardFadeUp 500ms ease ' + (node.unfoldDelayMs + 160) + 'ms backwards;">' +
          node.affinity +
        '</div>';
    }

    container.innerHTML =
      '<div class="rel-graph-stage" id="rel-graph-stage">' +
        '<div class="rel-graph-canvas-inner" id="rel-graph-inner" style="position:relative;width:390px;height:550px;transform-origin:center center;transition:transform 80ms linear;">' +
          '<div class="rel-orbit-ring ring-4"><span class="r-lbl">相识 / 泛交圈</span></div>' +
          '<div class="rel-orbit-ring ring-3"><span class="r-lbl">同事 / 合作圈</span></div>' +
          '<div class="rel-orbit-ring ring-2"><span class="r-lbl">朋友 / 信任圈</span></div>' +
          '<div class="rel-orbit-ring ring-1"><span class="r-lbl">家人 / 挚爱圈</span></div>' +
          '<svg width="390" height="550" style="position:absolute;inset:0;pointer-events:none;z-index:12;">' +
            svgLinesHtml +
          '</svg>' +
          (centerNode ? (
            '<div class="rel-graph-node-core" data-node-id="' + escapeHTML(centerNode.id) + '">' +
              '<img src="' + escapeHTML(centerNode.avatar) + '" alt="' + escapeHTML(centerNode.name) + '" style="width:64px;height:64px;border-radius:50%;object-fit:cover;border:2.5px solid #465938;">' +
              '<span style="font-size:12px;font-weight:700;background:#f5f0e2;padding:1px 8px;border-radius:8px;border:1px solid #b8ae96;margin-top:3px;">' + escapeHTML(centerNode.name) + '</span>' +
            '</div>'
          ) : '') +
          orbitHtml +
        '</div>' +
      '</div>';

    // 启动轻量级 RAF 连线能量脉冲呼吸循环（展示关系网鲜活的生命律动）
    var pulseDots = container.querySelectorAll('.rel-edge-pulse-dot');
    var startTime = performance.now();
    function animateBreathPulse(now) {
      var elapsed = (now - startTime) / 1000;
      for (var k = 0; k < orbitNodes.length; k++) {
        var dot = pulseDots[k];
        if (!dot) continue;
        var n = orbitNodes[k];
        // 展开动画完成后粒子沿着连线柔和往返流动
        var t = ((elapsed * 0.42 + k * 0.27) % 1);
        var px = cx + n.x * t;
        var py = cy + n.y * t;
        dot.setAttribute('cx', px.toFixed(1));
        dot.setAttribute('cy', py.toFixed(1));
      }
      self.state.graphRafId = requestAnimationFrame(animateBreathPulse);
    }
    if (typeof requestAnimationFrame === 'function' && orbitNodes.length > 0) {
      this.state.graphRafId = requestAnimationFrame(animateBreathPulse);
    }
  };

  // 6. 对外暴露给 X (`x-page.js`)、IG (`ig-page.js`)、微信 (`wechat.js`)、群像 (`ensemble.js`) 的统一桥接接口
  RelationshipV4Engine.prototype.getSceneRelationshipPrompt = async function (actorCharId, scene) {
    if (!Contract || !this.repo) return '';
    return await Contract.buildActorRelationshipContext(this.repo, actorCharId, {
      scene: scene || 'chat',
      ownerUid: this.state.activeOwnerUid
    });
  };

  RelationshipV4Engine.prototype.sanitizeSocialComments = async function (rawComments, postAuthorId) {
    if (!Contract || !this.repo) return rawComments || [];
    return await Contract.sanitizeGeneratedSocialComments(
      this.repo,
      rawComments,
      postAuthorId,
      this.state.activeOwnerUid
    );
  };

  return {
    RelationshipV4Engine: RelationshipV4Engine,
    REL_CATS: REL_CATS
  };
});
