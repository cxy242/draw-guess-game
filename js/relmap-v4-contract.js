// relmap-contract.js - 月月小手机「关系网」V4+ 统一数据契约、实体解析器、用户防替身锁与跨模块(X/IG/微信/群像)身份护栏
// 遵循《完整开发交接书》(2026-11-10) 铁律：
// 1. 唯一规范真相源、双向独立有向边、0亲密度保留(?? 0)；
// 2. 真实用户身份唯一提取：严禁为「用户本人」生成任何 NPC 替身，所有指向用户的关联一律归并至用户真实角色档案；
// 3. X / IG / 群像 反冒充与防夺舍护栏 (Anti-Impersonation Guard)：严禁 AI 生成评论时顶替用户身份发言，或顶着 AI 角色头像说用户视角的话。

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RelationshipContract = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 默认内置常见代指用户的保留词
  var USER_ALIAS_KEYWORDS = ['我', '用户', '本人', '玩家', '主控', 'user', 'player', 'me', 'self'];

  // 1. 实体身份规范化模型 (PersonRef)
  function PersonRef(ownerUid, kind, id, name, avatar, gender) {
    this.ownerUid = String(ownerUid || 'default_user');
    this.kind = (kind === 'user' || kind === 'npc') ? kind : 'character';
    this.id = id != null ? String(id) : '';
    this.name = String(name || '').trim();
    this.avatar = String(avatar || '').trim();
    this.gender = gender === 'male' || gender === 'female' ? gender : 'unknown';
  }

  PersonRef.prototype.getKey = function () {
    return this.ownerUid + ':' + this.kind + ':' + this.id;
  };

  // 2. 有向主观关系边模型 (RelationshipEdge)
  function RelationshipEdge(data) {
    data = data || {};
    this.id = data.id || null;
    this.ownerUid = String(data.ownerUid || 'default_user');
    this.sourceRef = data.sourceRef instanceof PersonRef
      ? data.sourceRef
      : new PersonRef(data.ownerUid, data.sourceKind || 'character', data.sourceId || data.charId, data.sourceName);
    this.targetRef = data.targetRef instanceof PersonRef
      ? data.targetRef
      : new PersonRef(
          data.ownerUid,
          data.targetKind || (String(data.targetId || '') === 'user' ? 'user' : (String(data.targetId || '').startsWith('npc_') ? 'npc' : 'character')),
          data.targetId,
          data.targetName,
          data.targetAvatar
        );
    this.type = String(data.type || '认识').trim();
    this.reverseType = data.reverseType ? String(data.reverseType).trim() : '';
    var aff = data.affinity != null ? Number(data.affinity) : 0;
    this.affinity = isNaN(aff) ? 0 : Math.max(0, Math.min(100, aff));
    this.trust = data.trust != null ? Math.max(0, Math.min(100, Number(data.trust))) : Math.min(100, Math.round(this.affinity * 0.95));
    this.comfort = data.comfort != null ? Math.max(0, Math.min(100, Number(data.comfort))) : Math.min(100, Math.round(this.affinity * 0.9));
    this.support = data.support != null ? Math.max(0, Math.min(100, Number(data.support))) : Math.min(100, Math.round(this.affinity * 0.92));
    this.state = data.state || 'stable';
    this.desc = String(data.desc || data.description || '').trim();
    this.publicAttitude = String(data.publicAttitude || '').trim();
    this.privateFeeling = String(data.privateFeeling || '').trim();
    this.manualLock = Boolean(data.manualLock);
    this.sourceKind = data.sourceKind || 'manual';
    this.lastEvidenceAt = data.lastEvidenceAt || Date.now();
    this.updatedAt = data.updatedAt || Date.now();
    this.version = Number(data.version) || 1;
  }

  // 3. 称谓与反向关系推导器（视角独立）
  var REVERSE_MAP = {
    '父亲': '孩子', '母亲': '孩子', '爸爸': '孩子', '妈妈': '孩子',
    '儿子': '父母', '女儿': '父母', '孩子': '父母',
    '哥哥': '弟妹', '姐姐': '弟妹', '弟弟': '兄姐', '妹妹': '兄姐',
    '丈夫': '妻子', '妻子': '丈夫', '伴侣': '伴侣', '恋人': '恋人',
    '挚友': '挚友', '好友': '好友', '朋友': '朋友', '闺蜜': '闺蜜',
    '师父': '徒弟', '老师': '学生', '徒弟': '师父', '学生': '老师',
    '老板': '员工', '上司': '下属', '下属': '上司', '同事': '同事',
    '宿敌': '宿敌', '对手': '对手', '盟友': '盟友', '搭档': '搭档',
    '认识': '认识', '普通朋友': '普通朋友'
  };

  function getReverseRelationType(type, customName) {
    if (!type) return '认识';
    if (REVERSE_MAP[type]) return REVERSE_MAP[type];
    return customName ? customName : '认识';
  }

  // 4. 实体解析器 (PersonResolver) — 内置「用户真实档案唯一锁」，彻底杜绝用户替身
  function PersonResolver(db) {
    this.db = db;
  }

  // 提取小手机中唯一真实的「用户本人角色档案」
  PersonResolver.prototype.getCanonicalUserProfile = async function (ownerUid) {
    ownerUid = String(ownerUid || 'default_user');
    if (!this.db || !this.db.characters) {
      return new PersonRef(ownerUid, 'user', 'user', '我', '');
    }
    var allChars = await this.db.characters.toArray();
    var userRec = null;
    for (var i = 0; i < allChars.length; i++) {
      var item = allChars[i];
      if (!item) continue;
      if ((item.type === 'user' || item.isUser === true) && String(item.id) === ownerUid) {
        userRec = item;
        break;
      }
    }
    // 兼容 config 表中的 userProfile 配置
    if (!userRec && this.db.config) {
      try {
        var cfgUser = await this.db.config.get('userProfile');
        if (cfgUser && cfgUser.value) {
          var val = typeof cfgUser.value === 'object' ? cfgUser.value : {};
          return new PersonRef(ownerUid, 'user', 'user', val.name || val.nick || '我', val.avatar || '');
        }
      } catch (e) {}
    }
    if (userRec) {
      return new PersonRef(
        ownerUid,
        'user',
        userRec.id != null ? String(userRec.id) : 'user',
        userRec.name || userRec.nick || '我',
        userRec.avatar || ''
      );
    }
    return new PersonRef(ownerUid, 'user', 'user', '我', '');
  };

  // 判断某个名称或引用是否指向「用户自己」
  PersonResolver.prototype.isUserIdentity = async function (ownerUid, nameOrId) {
    if (!nameOrId) return false;
    var raw = String(nameOrId).trim();
    var lower = raw.toLowerCase();
    if (USER_ALIAS_KEYWORDS.indexOf(lower) !== -1) return true;

    var userRef = await this.getCanonicalUserProfile(ownerUid);
    if (raw === String(userRef.id) || (userRef.name && raw === userRef.name)) return true;

    if (this.db && this.db.characters) {
      var allChars = await this.db.characters.toArray();
      for (var i = 0; i < allChars.length; i++) {
        var c = allChars[i];
        if (c && (c.type === 'user' || String(c.id) === 'user' || c.isUser === true)) {
          if (raw === c.name || raw === c.nick || (Array.isArray(c.aliases) && c.aliases.indexOf(raw) !== -1)) {
            return true;
          }
        }
      }
    }
    return false;
  };

  PersonResolver.prototype.resolve = async function (ownerUid, targetRefOrName) {
    if (!this.db) return null;
    ownerUid = String(ownerUid || 'default_user');

    // Step 0: 优先拦截任何指向用户本人的 ID 或名称，直接返回唯一真实用户档案，绝不查/建 NPC 替身！
    var candidateId = (targetRefOrName && typeof targetRefOrName === 'object') ? targetRefOrName.id : null;
    var candidateName = (targetRefOrName && typeof targetRefOrName === 'object') ? targetRefOrName.name : targetRefOrName;

    if (candidateId && await this.isUserIdentity(ownerUid, candidateId)) {
      return await this.getCanonicalUserProfile(ownerUid);
    }
    if (candidateName && await this.isUserIdentity(ownerUid, candidateName)) {
      return await this.getCanonicalUserProfile(ownerUid);
    }

    if (targetRefOrName && typeof targetRefOrName === 'object' && targetRefOrName.id) {
      var tid = String(targetRefOrName.id);
      if (targetRefOrName.kind === 'npc' || tid.startsWith('npc_')) {
        var npc = await this.db.npcCharacters.get(isNaN(Number(tid)) ? tid : Number(tid));
        if (npc) {
          // 如果历史脏数据里有个叫用户名字的 NPC，也强制重定向回真实用户档案
          if (await this.isUserIdentity(ownerUid, npc.name)) {
            return await this.getCanonicalUserProfile(ownerUid);
          }
          return new PersonRef(ownerUid, 'npc', npc.id, npc.name, npc.avatar, npc.gender);
        }
      }
      var c = await this.db.characters.get(isNaN(Number(tid)) ? tid : Number(tid));
      if (c) return new PersonRef(ownerUid, c.type === 'user' ? 'user' : 'character', c.id, c.name, c.avatar, c.gender);
    }

    var searchName = String(candidateName || '').trim();
    if (!searchName) return null;

    var allChars = await this.db.characters.toArray();
    for (var i = 0; i < allChars.length; i++) {
      var item = allChars[i];
      if (item && (item.name === searchName || item.nick === searchName || (Array.isArray(item.aliases) && item.aliases.indexOf(searchName) !== -1))) {
        return new PersonRef(ownerUid, item.type === 'user' ? 'user' : 'character', item.id, item.name, item.avatar, item.gender);
      }
    }

    var allNpcs = await this.db.npcCharacters.toArray();
    for (var j = 0; j < allNpcs.length; j++) {
      var n = allNpcs[j];
      if (n && n.name === searchName) {
        return new PersonRef(ownerUid, 'npc', n.id, n.name, n.avatar, n.gender);
      }
    }

    return null;
  };

  // 创建或获取 NPC：如果传入的是用户自己的名字/昵称，直接拦截并返回用户真实档案，严禁生成用户替身！
  PersonResolver.prototype.ensureNpc = async function (ownerUid, charId, npcName, desc, avatar, gender) {
    if (!this.db || !this.db.npcCharacters) return null;
    ownerUid = String(ownerUid || 'default_user');

    // 核心铁律拦截：如果 AI 提取出的名字实际上是用户自己，直接返回用户真实档案，绝不写入 npcCharacters！
    if (await this.isUserIdentity(ownerUid, npcName)) {
      return await this.getCanonicalUserProfile(ownerUid);
    }

    var existing = await this.resolve(ownerUid, npcName);
    if (existing) return existing;

    // 自动根据描述或称谓推断基础性别，绑定男女默认基础 NPC 头像
    var inferredGender = gender || 'unknown';
    if (inferredGender === 'unknown') {
      var text = String(npcName + ' ' + (desc || ''));
      if (/[她姐妹娘妈妻女姑姨婆嫂妃姫]/.test(text)) {
        inferredGender = 'female';
      } else {
        inferredGender = 'male';
      }
    }
    var defaultAvatar = inferredGender === 'female'
      ? 'assets/avatars/npc_default_female.jpg'
      : 'assets/avatars/npc_default_male.jpg';

    var npcRec = {
      name: String(npcName).trim(),
      charId: charId != null ? String(charId) : '',
      source: 'relmap_v4',
      description: desc || '',
      gender: inferredGender,
      avatar: avatar || defaultAvatar,
      isCustomAvatar: Boolean(avatar),
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    var newId = await this.db.npcCharacters.add(npcRec);
    return new PersonRef(ownerUid, 'npc', newId, npcRec.name, npcRec.avatar, npcRec.gender);
  };

  // 支持用户随时上传图片替换 NPC 头像
  PersonResolver.prototype.updateNpcAvatar = async function (npcId, newAvatarDataUrl) {
    if (!this.db || !this.db.npcCharacters || !npcId || !newAvatarDataUrl) return false;
    var key = isNaN(Number(npcId)) ? String(npcId) : Number(npcId);
    await this.db.npcCharacters.update(key, {
      avatar: String(newAvatarDataUrl),
      isCustomAvatar: true,
      updatedAt: Date.now()
    });
    // 同步更新所有指向该 NPC 的关系边缓存头像
    if (this.db.relationships) {
      var allEdges = await this.db.relationships.toArray();
      for (var i = 0; i < allEdges.length; i++) {
        if (String(allEdges[i].targetId) === String(npcId)) {
          await this.db.relationships.update(allEdges[i].id, { targetAvatar: String(newAvatarDataUrl) });
        }
      }
    }
    return true;
  };

  // 自动清理并归并历史残留的「用户替身 NPC」(R26)
  PersonResolver.prototype.purgeUserImposterNpcs = async function (ownerUid) {
    if (!this.db || !this.db.npcCharacters || !this.db.relationships) return { mergedCount: 0 };
    ownerUid = String(ownerUid || 'default_user');
    var userRef = await this.getCanonicalUserProfile(ownerUid);
    var allNpcs = await this.db.npcCharacters.toArray();
    var imposterIds = [];

    for (var i = 0; i < allNpcs.length; i++) {
      var n = allNpcs[i];
      if (n && await this.isUserIdentity(ownerUid, n.name)) {
        imposterIds.push(String(n.id));
        await this.db.npcCharacters.delete(n.id);
      }
    }

    if (imposterIds.length > 0) {
      var allEdges = await this.db.relationships.toArray();
      for (var j = 0; j < allEdges.length; j++) {
        var e = allEdges[j];
        if (imposterIds.indexOf(String(e.targetId)) !== -1) {
          await this.db.relationships.update(e.id, {
            targetId: userRef.id,
            targetName: userRef.name,
            targetAvatar: userRef.avatar,
            mergedFrom: (e.mergedFrom || []).concat([e.targetId])
          });
        }
      }
    }
    return { mergedCount: imposterIds.length, canonicalUser: userRef };
  };

  // 5. 规范关系仓储服务 (RelationshipRepository)
  function RelationshipRepository(db, resolver) {
    this.db = db;
    this.resolver = resolver || new PersonResolver(db);
  }

  RelationshipRepository.prototype.getDirectedPair = async function (ownerUid, sourceId, targetId) {
    if (!this.db || !this.db.relationships) return { forward: null, reverse: null };
    ownerUid = String(ownerUid || 'default_user');
    var sid = String(sourceId);
    var tid = String(targetId);

    var all = await this.db.relationships.toArray();
    var forward = null;
    var reverse = null;

    for (var i = 0; i < all.length; i++) {
      var r = all[i];
      var rOwner = r.ownerUid != null ? String(r.ownerUid) : 'default_user';
      if (rOwner !== ownerUid) continue;

      if (String(r.charId) === sid && String(r.targetId) === tid) {
        forward = new RelationshipEdge(r);
      } else if (String(r.charId) === tid && String(r.targetId) === sid) {
        reverse = new RelationshipEdge(r);
      }
    }

    return { forward: forward, reverse: reverse };
  };

  RelationshipRepository.prototype.upsertDirectedEdge = async function (edgeData) {
    if (!this.db || !this.db.relationships) return null;
    var edge = edgeData instanceof RelationshipEdge ? edgeData : new RelationshipEdge(edgeData);
    var owner = String(edge.ownerUid || 'default_user');

    // 防替身校验：如果 targetName 或 targetId 指向用户本人，强制重定向到唯一真实用户档案
    if (this.resolver) {
      if (await this.resolver.isUserIdentity(owner, edge.targetRef.name) || await this.resolver.isUserIdentity(owner, edge.targetRef.id)) {
        var realUser = await this.resolver.getCanonicalUserProfile(owner);
        edge.targetRef = realUser;
      }
      if (await this.resolver.isUserIdentity(owner, edge.sourceRef.name) || await this.resolver.isUserIdentity(owner, edge.sourceRef.id)) {
        var realSourceUser = await this.resolver.getCanonicalUserProfile(owner);
        edge.sourceRef = realSourceUser;
      }
    }

    var sid = String(edge.sourceRef.id);
    var tid = String(edge.targetRef.id);

    var all = await this.db.relationships.toArray();
    var existingRec = null;
    for (var i = 0; i < all.length; i++) {
      var r = all[i];
      var rOwner = r.ownerUid != null ? String(r.ownerUid) : 'default_user';
      if (rOwner === owner && String(r.charId) === sid && String(r.targetId) === tid) {
        existingRec = r;
        break;
      }
    }

    if (existingRec && existingRec.manualLock && edge.sourceKind === 'ai') {
      return new RelationshipEdge(existingRec);
    }

    var toSave = {
      charId: sid,
      targetId: tid,
      targetName: edge.targetRef.name,
      targetAvatar: edge.targetRef.avatar || (existingRec && existingRec.targetAvatar) || '',
      type: edge.type,
      reverseType: edge.reverseType || getReverseRelationType(edge.type),
      affinity: edge.affinity,
      trust: edge.trust,
      comfort: edge.comfort,
      support: edge.support,
      state: edge.state,
      desc: edge.desc,
      publicAttitude: edge.publicAttitude,
      privateFeeling: edge.privateFeeling,
      manualLock: edge.manualLock,
      source: edge.sourceKind,
      ownerUid: owner,
      updatedAt: Date.now()
    };

    if (existingRec && existingRec.id) {
      toSave.id = existingRec.id;
      await this.db.relationships.put(toSave);
    } else {
      toSave.createdAt = Date.now();
      toSave.id = await this.db.relationships.add(toSave);
    }

    await this.syncProjection(sid, owner);
    await this.syncProjection(tid, owner);

    return new RelationshipEdge(toSave);
  };

  RelationshipRepository.prototype.removeDirectedEdge = async function (ownerUid, charId, targetId) {
    if (!this.db || !this.db.relationships) return false;
    if (arguments.length !== 3 || !ownerUid || charId == null || targetId == null) throw new Error('OWNER_REQUIRED');
    ownerUid = String(ownerUid);
    var sid = String(charId);
    var tid = String(targetId);

    var all = await this.db.relationships.toArray();
    var found = false;
    for (var i = 0; i < all.length; i++) {
      var r = all[i];
      if (String(r.ownerUid) === ownerUid && String(r.charId) === sid && String(r.targetId) === tid) {
        await this.db.relationships.delete(r.id);
        found = true;
      }
    }

    await this.syncProjection(sid, ownerUid);
    await this.syncProjection(tid, ownerUid);
    return found;
  };

  RelationshipRepository.prototype.syncProjection = async function (charId, ownerUid) {
    if (!this.db || !this.db.characters || !this.db.relationships) return;
    if (!ownerUid) throw new Error('OWNER_REQUIRED');
    var cid = String(charId);
    var charObj = await this.db.characters.get(isNaN(Number(cid)) ? cid : Number(cid));
    // A legacy shared archive cannot hold one account's projection safely.
    if (!charObj || charObj.ownerUid == null || String(charObj.ownerUid) !== String(ownerUid)) return;

    var allEdges = await this.db.relationships.toArray();
    var outgoing = [];
    for (var i = 0; i < allEdges.length; i++) {
      var e = allEdges[i];
      if (String(e.ownerUid) === String(ownerUid) && String(e.charId) === cid) {
        outgoing.push({
          charId: e.targetId,
          name: e.targetName || '',
          type: e.type || '认识',
          desc: e.desc || '',
          affinity: e.affinity != null ? Number(e.affinity) : 0,
          updatedAt: e.updatedAt || Date.now()
        });
      }
    }

    // 即使 outgoing 为空数组 [] 也强制写回清空，彻底修复 R04 删除最后一条关系不清空的 Bug
    await this.db.characters.update(charObj.id, { relations: outgoing });
  };

  // 6. 场景化知情权限与「防顶替用户 / 防AI夺舍」Prompt 构造器 (R14, R25, T16, V09)
  function buildActorRelationshipContext(repository, actorCharId, opts) {
    opts = opts || {};
    var scene = opts.scene || 'chat';
    var isPrivate = scene === 'chat' || scene === 'wechat';
    var isPublicSocial = scene === 'x' || scene === 'ig' || scene === 'moments' || scene === 'ensemble';

    return (async function () {
      if (!repository || !repository.db) return '';
      var aid = String(actorCharId);
      var resolver = repository.resolver || new PersonResolver(repository.db);
      var userProfile = await resolver.getCanonicalUserProfile(opts.ownerUid || 'default_user');
      var actorChar = await repository.db.characters.get(isNaN(Number(aid)) ? aid : Number(aid));
      var actorName = (actorChar && actorChar.name) ? actorChar.name : aid;

      var allEdges = await repository.db.relationships.toArray();
      var myEdges = allEdges.filter(function (e) {
        return String(e.charId) === aid && String(e.ownerUid) === String(opts.ownerUid);
      });

      var lines = [];
      lines.push('【当前发言角色身份锁定】：你当前扮演且仅扮演角色「' + actorName + '」(ID:' + aid + ')。');
      lines.push('【用户真实身份锁定】：小手机的唯一真实用户是「' + userProfile.name + '」(ID:' + userProfile.id + ')。严禁捏造任何名为「' + userProfile.name + '」的替身 NPC！');

      if (isPublicSocial) {
        lines.push('【社交平台评论/发言铁律（严禁顶替用户 & 严禁视角错乱）】：');
        lines.push('1. 绝对禁止生成「' + userProfile.name + '」(用户本人) 的评论或回复！用户的评论只能由用户在手机上亲自输入。');
        lines.push('2. 每一条评论的发言人必须严格站在该 AI 角色自己的第一人称立场说话，严禁出现“顶着 AI 角色「' + actorName + '」的名字和头像，说的却是用户「' + userProfile.name + '」视角台词”的夺舍错乱！');
        lines.push('3. 公开推文/评论区严禁泄露任何角色的未公开秘密或私聊心理活动。');
      }

      if (myEdges.length === 0) {
        lines.push('【人物关系 (' + actorName + ' 主观视角)】(暂未建立已知关系网)');
        return lines.join('\n');
      }

      lines.push('【人物关系 (' + actorName + ' 主观视角)】：');
      for (var i = 0; i < myEdges.length; i++) {
        var e = myEdges[i];
        var tid = String(e.targetId);
        var isTargetUser = await resolver.isUserIdentity(opts.ownerUid, e.targetName || tid);
        var displayTarget = isTargetUser ? (userProfile.name + ' [用户本人]') : (e.targetName || tid);
        var detail = '你(' + actorName + ') 对「' + displayTarget + '」：关系为【' + (e.type || '认识') + '】(亲密度 ' + (e.affinity ?? 0) + ')';
        if (e.desc) detail += '，共同背景：' + e.desc;
        if (isPrivate && e.privateFeeling) {
          detail += '；[仅私聊可见内心感受]: ' + e.privateFeeling;
        }
        lines.push('- ' + detail);
      }

      return lines.join('\n');
    })();
  }

  // 7. X / IG / 朋友圈 评论列表后置安全清洗器 (sanitizeGeneratedSocialComments)
  // 双保险拦截：即使远端大模型违规输出了用户的评论，或者把用户台词塞进了 AI 嘴里，也会在入库前被精准剥离与修正！
  async function sanitizeGeneratedSocialComments(repository, rawComments, postAuthorId, ownerUid) {
    if (!Array.isArray(rawComments) || !repository || !repository.db) return [];
    var resolver = repository.resolver || new PersonResolver(repository.db);
    var userProfile = await resolver.getCanonicalUserProfile(ownerUid || 'default_user');
    var allChars = await repository.db.characters.toArray();
    var validAiChars = allChars.filter(function (c) {
      return c && c.type !== 'user' && String(c.id) !== 'user' && !c.isUser;
    });

    var sanitized = [];
    for (var i = 0; i < rawComments.length; i++) {
      var item = rawComments[i];
      if (!item || typeof item !== 'object') continue;

      var speakerId = item.authorId || item.charId || item.userId || '';
      var speakerName = String(item.authorName || item.name || item.user || item.speaker || '').trim();
      var content = String(item.content || item.text || item.body || '').trim();
      if (!content) continue;

      // 拦截 1：如果发言人名字或 ID 是用户本人，直接丢弃！绝不允许 AI 替用户发评论！
      if (await resolver.isUserIdentity(ownerUid, speakerId) || await resolver.isUserIdentity(ownerUid, speakerName)) {
        continue;
      }

      // 定位真实的 AI 发言角色档案
      var matchedAi = null;
      for (var j = 0; j < validAiChars.length; j++) {
        var c = validAiChars[j];
        if (String(c.id) === String(speakerId) || c.name === speakerName || c.nick === speakerName) {
          matchedAi = c;
          break;
        }
      }
      if (!matchedAi) continue; // 不在合法 AI 角色列表中（防止捏造幽灵评论员）

      // 拦截 2：检测“AI 名字和头像，说的话却是用户本人的台词”（视角夺舍检测）
      // 例如：AI 角色洛伦佐的评论里自称是用户名字，或者对洛伦佐自己说话（如“洛伦佐你今天真帅，我是月月”）
      var selfCallPattern = new RegExp('^[' + matchedAi.name + ']{2,4}[，,！!：:]');
      var claimsToBeUser = userProfile.name && (
        content.indexOf('我是' + userProfile.name) !== -1 ||
        content.indexOf(userProfile.name + '觉得你') !== -1
      );
      // 如果评论的目标明显是把 speaker 自己当成了第二人称“你”来夸奖/对话（且帖子作者就是该 speaker 自己）
      var isTalkingToSelfAsUser = (String(matchedAi.id) === String(postAuthorId)) && selfCallPattern.test(content);

      if (claimsToBeUser || isTalkingToSelfAsUser) {
        continue; // 彻底拦截视角错乱的夺舍评论
      }

      sanitized.push({
        id: item.id || ('cmt_' + Date.now() + '_' + i),
        authorId: String(matchedAi.id),
        authorName: matchedAi.name,
        authorAvatar: matchedAi.avatar || '',
        content: content,
        replyToName: item.replyToName || '',
        createdAt: item.createdAt || Date.now()
      });
    }

    return sanitized;
  }

  // 8. 真实事件账本桥接器 (RelationshipEventBridge)
  function RelationshipEventBridge(repository, db) {
    this.repository = repository;
    this.db = db;
  }

  RelationshipEventBridge.prototype.recordCommittedEvent = async function (event) {
    if (!event || !event.eventId || !this.db) return false;
    var eventTable = (this.db.table && typeof this.db.table === 'function')
      ? this.db.table('rel_events')
      : (this.db.rel_events || null);

    if (eventTable) {
      try {
        var existing = await eventTable.get(event.eventId);
        if (existing) return false;
        var toSave = Object.assign({}, event, { id: event.eventId });
        await eventTable.put(toSave);
      } catch (err) {}
    }

    if (event.affinityDelta != null && event.sourceId && event.targetId) {
      var pair = await this.repository.getDirectedPair(event.ownerUid, event.sourceId, event.targetId);
      var curAff = (pair.forward && pair.forward.affinity != null) ? pair.forward.affinity : 0;
      var newAff = Math.max(0, Math.min(100, curAff + Number(event.affinityDelta)));

      await this.repository.upsertDirectedEdge({
        ownerUid: event.ownerUid,
        sourceId: event.sourceId,
        targetId: event.targetId,
        targetName: event.targetName,
        type: (pair.forward && pair.forward.type) || '认识',
        affinity: newAff,
        desc: event.summary || (pair.forward && pair.forward.desc) || '',
        sourceKind: event.sourceApp || 'chat_event',
        lastEvidenceAt: Date.now()
      });
    }

    return true;
  };

  return {
    PersonRef: PersonRef,
    RelationshipEdge: RelationshipEdge,
    getReverseRelationType: getReverseRelationType,
    PersonResolver: PersonResolver,
    RelationshipRepository: RelationshipRepository,
    buildActorRelationshipContext: buildActorRelationshipContext,
    sanitizeGeneratedSocialComments: sanitizeGeneratedSocialComments,
    RelationshipEventBridge: RelationshipEventBridge
  };
});
