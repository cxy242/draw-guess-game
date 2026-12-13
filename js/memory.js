// memory.js — 长期记忆 / 轻量海马体
// 依赖：db.js, settings.js, wechat.js 可选

(function() {
  try {
  var DEFAULT_SETTINGS = {
    enabled: true,
    summarizeEvery: 10,
    injectLimit: 12,
    embeddingEnabled: false,
    decayStrength: 'medium',
    lastSummarizedMessageId: 0
  }
  var LAMBDA_MAP = { low: 0.02, medium: 0.04, high: 0.08 }
  var STATUS_LABEL = { active: '活跃', sleeping: '沉睡', archived: '归档' }
  var LAYER_LABEL = { 1: '第一层', 2: '第二层', 3: '第三层', 4: '第四层' }
  var SOURCE_TYPE_LABEL = { wechat: '微信', x: 'X', sms: '短信', moments: '朋友圈', offline: '线下', manual: '手动', offlineMeet: '见面', ensemble: '群像' }
  var ROLE_SUBTITLE_DEFAULT = '于是我们建立羁绊'
  var _launchFilter = null

  // --- Early assignment: ensure window.WanWanMemory is always available ---
  // All functions below are hoisted declarations, so refs resolve here
  window.WanWanMemory = {
    getSettings: getSettings,
    saveSettings: saveSettings,
    summarizeIfNeeded: summarizeIfNeeded,
    summarizeNow: summarizeNow,
    summarizeMeeting: summarizeMeeting,
    getMemoryContext: getMemoryContext,
    getEnsembleEvidence: ensembleEvidence,
    getMemoryPanelContext: getMemoryPanelContext,
    listMemories: listMemories,
    testEmbedding: testEmbedding,
    getDecayScore: getDecayScore,
    getDecayPercent: getDecayPercent,
    recallMemory: recallMemory,
    autoRecallMemories: autoRecallMemories,
    getFailedRuns: getFailedRuns,
    retrySummary: retrySummary,
    resummarizeMemory: resummarizeMemory,
    resolveSourceRun: resolveSourceRun,
    showOriginal: showMemoryOriginal,
    showRunOriginal: showRunOriginal,
    showSourceRecords: showSourceRecords,
    logStructuredEvent: logStructuredEvent,
    getStructuredEvents: getStructuredEvents,
    getStructuredEventContext: getStructuredEventContext,
    detectAndLogEvent: detectAndLogEvent,
    extractFacts: extractFacts,
    autoExtractAndStore: autoExtractAndStore,
    getFormattedNow: getFormattedNow,
    getTimeSinceLastChat: getTimeSinceLastChat,
    buildTimeAwarenessContext: buildTimeAwarenessContext,
  }

  if(typeof document!=='undefined') document.addEventListener?.('wanwan-wechat-identity-changed',function(){
    document.querySelectorAll('.memory-original-modal,.memory-original-overlay,#memory-source-records-page').forEach(function(el){el.remove()})
  })

  // --- imprint-memory dual-write helper ---
  var IMPRINT_SOURCE_MAP = { wechat: 'events', x: 'events', sms: 'events', moments: 'events', offline: 'events', manual: 'facts', offlineMeet: 'events', ensemble: 'events' }
  function syncToImprintMemory(memory) {
    // Encounter records are deleted together with their local summaries.
    if (memory.sourceType === 'ensemble') return;
    try {
      var content = (memory.title || '') + '\n' + (memory.content || '')
      var category = IMPRINT_SOURCE_MAP[memory.sourceType] || 'facts'
      fetch('/api/memory/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Wanwan-Admin-Token': sessionStorage.getItem('wanwanServerToken') || '' },
        body: JSON.stringify({
          ownerUid: memory.ownerUid || window._wechatUid, charId: memory.charId,
          content: content.trim(),
          category: category,
          source: 'wanwan-' + (memory.sourceType || 'manual'),
          importance: memory.importance || 5
        })
      }).catch(function() {})
    } catch(e) {}
  }


  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  function clamp(n, min, max, fallback) {
    var v = parseFloat(n)
    if (!Number.isFinite(v)) return fallback
    return Math.max(min, Math.min(max, v))
  }

  function normalizeSettings(value) {
    return Object.assign({}, DEFAULT_SETTINGS, value || {}, {
      enabled: value?.enabled !== false,
      summarizeEvery: Math.max(1, parseInt(value?.summarizeEvery || DEFAULT_SETTINGS.summarizeEvery, 10) || DEFAULT_SETTINGS.summarizeEvery),
      injectLimit: Math.max(1, parseInt(value?.injectLimit || DEFAULT_SETTINGS.injectLimit, 10) || DEFAULT_SETTINGS.injectLimit),
      embeddingEnabled: !!value?.embeddingEnabled,
      decayStrength: LAMBDA_MAP[value?.decayStrength] ? value.decayStrength : DEFAULT_SETTINGS.decayStrength,
      lastSummarizedMessageId: parseInt(value?.lastSummarizedMessageId || 0, 10) || 0
    })
  }

  async function getSettings(chatId) {
    var row = await db.config.get('chatLongMemory_' + chatId)
    return normalizeSettings(row && row.value)
  }

  async function saveSettings(chatId, patch) {
    var current = await getSettings(chatId)
    var next = normalizeSettings(Object.assign({}, current, patch || {}))
    await db.config.put({ key: 'chatLongMemory_' + chatId, value: next })
    return next
  }

  function formatTime(ts) {
    if (!ts) return '从未'
    var d = new Date(ts)
    if (isNaN(d.getTime())) return '未知'
    return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  function isValidTimestamp(value) {
    var timestamp = Number(value)
    return Number.isFinite(timestamp) && timestamp > 0
  }

  function formatDateTimeLocal(ts) {
    if (!isValidTimestamp(ts)) return ''
    var d = new Date(Number(ts))
    var pad = function(value) { return String(value).padStart(2, '0') }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
  }

  function getInitial(name) {
    var text = String(name || '').trim()
    return text ? Array.from(text)[0] : '?'
  }

  function getCharName(c, fallback) {
    return (c && (c.wechatName || c.nick || c.name)) || fallback || '未知'
  }

  function getCharAvatar(c) {
    return (c && (c.wechatAvatar || c.avatar)) || ''
  }

  function buildRoundAvatar(avatar, name, className) {
    var safeName = esc(name || '')
    var inner = avatar
      ? '<img src="' + esc(avatar) + '" alt="' + safeName + '">'
      : '<span class="memory-avatar-placeholder">' + esc(getInitial(name)) + '</span>'
    return '<span class="' + (className || 'memory-avatar') + '">' + inner + '</span>'
  }

  async function getMemorySelfProfile(uid) {
    if (!uid) return { avatar: '' }
    var row = await db.config.get('wechatSelfProfile_' + uid)
    return Object.assign({ avatar: '' }, row && row.value || {})
  }

  function tokenize(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\u4e00-\u9fa5]+/gu, ' ')
      .split(/\s+/)
      .filter(function(w) { return w && w.length > 1 })
  }

  function cosineSimilarity(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) return 0
    var dot = 0, an = 0, bn = 0
    for (var i = 0; i < a.length; i++) {
      dot += a[i] * b[i]
      an += a[i] * a[i]
      bn += b[i] * b[i]
    }
    if (!an || !bn) return 0
    return dot / (Math.sqrt(an) * Math.sqrt(bn))
  }

  function getDecayScore(memory, settings) {
    if (memory.status === 'archived') return 0
    // 长期记忆锁定100%
    if (memory.isLongTerm) return 100
    // 使用decayPercent字段
    // Feature 1: 情感坐标 — arousal越高衰减越慢（80%起步，每天-1%）
    if (typeof memory.decayPercent === 'number') {
      var now = (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
      var last = memory.lastRecalledAt || memory.lastAccessedAt || memory.updatedAt || memory.createdAt || now
      var arousal = clamp(memory.arousal, 0, 1, 0.3)
      var decayRate = 1 / (1 + arousal * 2)  // arousal=0→1天/点, arousal=1→0.33天/点
      var days = Math.max(0, (now - last) / 86400000)
      var current = Math.max(0, memory.decayPercent - days * decayRate)
      return current
    }
    // 旧版兼容：用原公式计算
    var now = (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
    var last = memory.lastAccessedAt || memory.updatedAt || memory.createdAt || now
    var days = Math.max(0, (now - last) / 86400000)
    var lambda = LAMBDA_MAP[settings?.decayStrength] || LAMBDA_MAP.medium
    var importance = clamp(memory.importance, 1, 10, 5)
    var accessCount = parseInt(memory.accessCount || 0, 10) || 0
    var arousal = clamp(memory.arousal, 0, 1, 0)
    return importance * Math.pow(accessCount + 1, 0.3) * Math.exp(-lambda * days) * (1 + arousal * 0.5)
  }

  // 获取衰减百分比（新版：直接返回decayPercent经过天数衰减后的值）
  // Feature 1: 情感坐标 — arousal越高衰减越慢
  function getDecayPercent(memory, atTime) {
    if (memory.status === 'archived') return 0
    if (memory.isLongTerm) return 100
    if (typeof memory.decayPercent === 'number') {
      var now = atTime == null ? (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()) : atTime
      var last = memory.lastRecalledAt || memory.lastAccessedAt || memory.updatedAt || memory.createdAt || now
      var arousal = clamp(memory.arousal, 0, 1, 0.3)
      var decayRate = 1 / (1 + arousal * 2)
      var days = Math.max(0, (now - last) / 86400000)
      return Math.max(0, memory.decayPercent - days * decayRate)
    }
    return 80 // 默认值
  }

  // 回忆：将记忆恢复到80%
  function recallMemory(memory) {
    memory.decayPercent = 80
    memory.lastRecalledAt = (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
    if (memory.status === 'sleeping') memory.status = 'active'
    return memory
  }

  function getKeywordScore(memory, queryText) {
    var text = String(queryText || '').toLowerCase()
    var keywords = Array.isArray(memory.keywords) ? memory.keywords : []
    // 关键词精确匹配
    var keywordHits = keywords.filter(function(k) { return k && text.includes(String(k).toLowerCase()) }).length
    // 分词匹配
    var queryTokens = tokenize(queryText)
    var memoryTokens = new Set(tokenize([memory.title, memory.content, keywords.join(' ')].join(' ')))
    var tokenHits = queryTokens.filter(function(t) { return memoryTokens.has(t) }).length
    // 中文字符bigram匹配（提升语义相关性）
    var chineseQuery = text.replace(/[^\u4e00-\u9fa5]/g, '')
    var chineseMemory = [memory.title, memory.content].join('').replace(/[^\u4e00-\u9fa5]/g, '')
    var bigramHits = 0
    for (var i = 0; i < chineseQuery.length - 1; i++) {
      var bigram = chineseQuery.slice(i, i + 2)
      if (chineseMemory.includes(bigram)) bigramHits++
    }
    var bigramScore = Math.min(1, bigramHits * 0.1)
    return Math.min(1, keywordHits * 0.35 + tokenHits * 0.12 + bigramScore)
  }

  // 自动回忆：AI回复后检查是否引用了记忆内容
  async function autoRecallMemories(chatId, charId, ownerUid, text) {
    try {
    if (!db.memories || !text || String(window._wechatUid)!==String(ownerUid)) return 0
    if(chatId!=null && !(await getSettings(chatId)).enabled)return 0
    var names=(await db.characters.toArray()).filter(function(c){return c.id===charId || c.type==='user'&&String(c.id)===String(ownerUid)}).flatMap(function(c){return[c.name,c.nick,c.wechatName].filter(Boolean)}).sort(function(a,b){return b.length-a.length})
    var query=String(text);names.forEach(function(name){query=query.split(name).join(' ')});if(query.trim().length<2)return 0
    var rows=await db.memories.where('charId').equals(charId).filter(function(m){return String(m.ownerUid)===String(ownerUid)&&m.status!=='archived'&&!m.deleted&&!m.isDeleted&&m.visibility!=='private'&&Number(m.sourceEndTime||m.sourceAt||0)<=((m.chronology?.clock||m.timeMode)==='real'?Date.now():window.TimeWorld?.getNow?.()??Date.now())}).toArray()
    var count=0;await db.transaction('rw',db.memories,async function(){
      for(var m of rows){if(String(window._wechatUid)!==String(ownerUid))throw Error('回忆期间账号已切换');if(getKeywordScore(m,query)<=0.25)continue;var live=await db.memories.get(m.id);if(!live||String(live.ownerUid)!==String(ownerUid)||live.status==='archived')continue;recallMemory(live);await db.memories.update(live.id,{decayPercent:80,lastRecalledAt:live.lastRecalledAt,status:live.status});count++}
    });return count
    } catch(e) { console.warn('[记忆唤回]',e.message);return 0 }
  }

  function getEmotionScore(memory) {
    var valence = Math.abs(clamp(memory.valence, -1, 1, 0))
    var arousal = clamp(memory.arousal, 0, 1, 0)
    return Math.min(1, valence * 0.4 + arousal * 0.6)
  }

  async function getEmbeddingConfig() {
    var rows = await Promise.all([
      db.config.get('subapiBaseUrl'), db.config.get('subapiKey'), db.config.get('subapiModel'),
      db.config.get('apiBaseUrl'), db.config.get('apiKey'), db.config.get('apiModel')
    ])
    var sub = { url: rows[0]?.value || '', key: rows[1]?.value || '', model: rows[2]?.value || '' }
    var primary = { url: rows[3]?.value || '', key: rows[4]?.value || '', model: rows[5]?.value || '' }
    return (sub.url && sub.key && sub.model) ? sub : primary
  }

  async function createEmbedding(input) {
    var cfg = await getEmbeddingConfig()
    if (!cfg.url || !cfg.key || !cfg.model) throw new Error('向量 API 未配置')
    var controller=new AbortController();var deadline=setTimeout(function(){controller.abort()},20000)
    try {
    var res = await fetch(String(cfg.url).replace(/\/$/, '') + '/embeddings', {
      signal:controller.signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify({ model: cfg.model, input: input })
    })
    var text = await res.text()
    var json = text ? JSON.parse(text) : {}
    if (!res.ok) throw new Error(json?.error?.message || json?.message || ('向量接口失败：HTTP ' + res.status))
    var embedding = json?.data?.[0]?.embedding
    if (!Array.isArray(embedding)) throw new Error('向量接口未返回 embedding 数组')
    await db.config.put({ key: 'memoryEmbeddingStatus', value: { ok: true, testedAt: Date.now(), dim: embedding.length, error: '' } })
    return embedding
    } finally { clearTimeout(deadline) }
  }

  async function testEmbedding() {
    try {
      var embedding = await createEmbedding('月月长期记忆向量测试')
      window.toast && window.toast('向量接口可用：' + embedding.length + ' 维')
      return true
    } catch (e) {
      await db.config.put({ key: 'memoryEmbeddingStatus', value: { ok: false, testedAt: Date.now(), error: e.message || String(e) } })
      window.toast && window.toast('向量不可用，已使用基础检索')
      return false
    }
  }

  function normalizeMemoryApiUrl(url) {
    return String(url || '').trim().replace(/\/+$/, '')
  }

  function readMemoryApiForm(page) {
    var get = function(id) {
      var el = page.querySelector('#' + id)
      return el ? String(el.value || '').trim() : ''
    }
    var cfg = {
      url: normalizeMemoryApiUrl(get('memory-api-base-url')),
      key: get('memory-api-key'),
      model: get('memory-api-model-input')
    }
    cfg.complete = !!(cfg.url && cfg.key && cfg.model)
    return cfg
  }

  function validateMemoryApiForm(cfg) {
    var missing = []
    if (!cfg.url) missing.push('Base URL')
    if (!cfg.key) missing.push('API Key')
    if (!cfg.model) missing.push('模型')
    if (missing.length) throw new Error('请填写：' + missing.join('、'))
  }

  async function refreshMemoryApiStatus(page) {
    if (!page || !page.isConnected) return
    await renderMemoryPage(page)
  }

  async function openMemoryApiConfigPage(memoryPage) {
    var oldPage = document.getElementById('memory-api-config-page')
    if (oldPage) oldPage.remove()
    var cfg = window.loadMemoryApiConfig
      ? await window.loadMemoryApiConfig()
      : { url: '', key: '', model: '', complete: false }
    var html = `
      <div class="setting-section">
        <div class="api-form memory-api-form">
          <div class="memory-api-desc">
            专属记忆总结 API，仅用于微信聊天记忆总结、线下见面记忆总结。
          </div>
          <label class="form-label">Base URL</label>
          <input class="input-field" id="memory-api-base-url" placeholder="https://api.openai.com/v1" value="${esc(cfg.url)}">
          <label class="form-label">API Key</label>
          <div class="input-with-toggle">
            <input class="input-field" id="memory-api-key" type="password" autocomplete="off" placeholder="sk-..." value="${esc(cfg.key)}">
            <button class="btn-text-toggle" id="memory-api-key-toggle" type="button">显示</button>
          </div>
          <label class="form-label">模型</label>
          <input class="input-field" id="memory-api-model-input" placeholder="手动输入模型名，例如 gpt-4o-mini" value="${esc(cfg.model)}">
          <div class="model-row">
            <select class="input-field" id="memory-api-model">
              <option value="">拉取后选择模型</option>
              ${cfg.model ? `<option value="${esc(cfg.model)}" selected>${esc(cfg.model)}</option>` : ''}
            </select>
            <button class="btn-ghost btn-sm" id="memory-api-load-models" type="button">获取</button>
          </div>
          <div class="api-test-row">
            <button class="btn-ghost" id="memory-api-test" type="button">连接测试</button>
          </div>
          <button class="btn-pill btn-full" id="memory-api-save" type="button">保存记忆 API</button>
          <button class="btn-ghost btn-full btn-text-danger memory-api-clear" id="memory-api-clear" type="button">清除配置并使用默认 API</button>
        </div>
      </div>`
    var page = buildSubPage('memory-api-config-page', '记忆 API', html)
    openSubPage(page)

    var keyInput = page.querySelector('#memory-api-key')
    var keyToggle = page.querySelector('#memory-api-key-toggle')
    keyToggle.addEventListener('click', function() {
      var hidden = keyInput.type === 'password'
      keyInput.type = hidden ? 'text' : 'password'
      keyToggle.textContent = hidden ? '隐藏' : '显示'
    })
    page.querySelector('#memory-api-model').addEventListener('change', function(e) {
      if (e.target.value) page.querySelector('#memory-api-model-input').value = e.target.value
    })
    page.querySelector('#memory-api-load-models').addEventListener('click', async function(e) {
      var btn = e.currentTarget
      var formCfg = readMemoryApiForm(page)
      if (!formCfg.url) { window.toast && window.toast('请先填写 Base URL'); return }
      btn.disabled = true
      btn.textContent = '获取中...'
      try {
        var res = await fetch(formCfg.url + '/models', {
          headers: { Authorization: 'Bearer ' + formCfg.key }
        })
        var text = await res.text()
        var json = text ? JSON.parse(text) : {}
        if (!res.ok) throw new Error(json?.error?.message || json?.message || ('HTTP ' + res.status))
        var models = Array.isArray(json.data)
          ? json.data.map(function(item) { return item && item.id }).filter(Boolean)
          : []
        var current = page.querySelector('#memory-api-model-input').value.trim()
        var select = page.querySelector('#memory-api-model')
        var options = ['<option value="">拉取后选择模型</option>']
        models.forEach(function(model) {
          options.push(`<option value="${esc(model)}" ${model === current ? 'selected' : ''}>${esc(model)}</option>`)
        })
        if (current && models.indexOf(current) < 0) {
          options.push(`<option value="${esc(current)}" selected>${esc(current)}</option>`)
        }
        select.innerHTML = options.join('')
        window.toast && window.toast('已加载 ' + models.length + ' 个模型')
      } catch (e2) {
        window.toast && window.toast('获取模型失败：' + (e2.message || String(e2)))
      } finally {
        btn.disabled = false
        btn.textContent = '获取'
      }
    })
    page.querySelector('#memory-api-test').addEventListener('click', async function(e) {
      var btn = e.currentTarget
      var oldText = btn.textContent
      btn.disabled = true
      btn.textContent = '测试中...'
      try {
        var formCfg = readMemoryApiForm(page)
        validateMemoryApiForm(formCfg)
        var json = await window.runTrackedChatCompletion(formCfg, {
          model: formCfg.model,
          messages: [{ role: 'user', content: '请只回复：连接成功' }]
        }, '记忆专属 API 连接测试')
        var message = json?.choices?.[0]?.message
        if (!message || (message.content == null && !message.reasoning_content)) {
          throw new Error('接口已响应，但没有返回有效的聊天内容')
        }
        window.toast && window.toast('记忆 API 连接成功')
      } catch (e2) {
        window.toast && window.toast('连接测试失败：' + (e2.message || String(e2)))
      } finally {
        btn.disabled = false
        btn.textContent = oldText
      }
    })
    page.querySelector('#memory-api-save').addEventListener('click', async function(e) {
      var btn = e.currentTarget
      try {
        var formCfg = readMemoryApiForm(page)
        validateMemoryApiForm(formCfg)
        btn.disabled = true
        await Promise.all([
          db.config.put({ key: 'memoryApiBaseUrl', value: formCfg.url }),
          db.config.put({ key: 'memoryApiKey', value: formCfg.key }),
          db.config.put({ key: 'memoryApiModel', value: formCfg.model })
        ])
        window._memoryApiConfigCache = null
        window.toast && window.toast('记忆 API 已保存')
        await refreshMemoryApiStatus(memoryPage)
      } catch (e2) {
        window.toast && window.toast('保存失败：' + (e2.message || String(e2)))
      } finally {
        btn.disabled = false
      }
    })
    page.querySelector('#memory-api-clear').addEventListener('click', async function(e) {
      if (!confirm('清除记忆专属 API 配置并恢复使用默认 API？')) return
      var btn = e.currentTarget
      btn.disabled = true
      try {
        await Promise.all([
          db.config.delete('memoryApiBaseUrl'),
          db.config.delete('memoryApiKey'),
          db.config.delete('memoryApiModel')
        ])
        window._memoryApiConfigCache = null
        page.querySelector('#memory-api-base-url').value = ''
        page.querySelector('#memory-api-key').value = ''
        page.querySelector('#memory-api-model-input').value = ''
        page.querySelector('#memory-api-model').innerHTML = '<option value="">拉取后选择模型</option>'
        window.toast && window.toast('已恢复使用默认 API')
        await refreshMemoryApiStatus(memoryPage)
      } catch (e2) {
        window.toast && window.toast('清除失败：' + (e2.message || String(e2)))
      } finally {
        btn.disabled = false
      }
    })
  }

  function getMemoryApiStatusText(cfg) {
    return cfg && cfg.complete
      ? '专属 API · ' + cfg.model
      : '未配置专属 API'
  }

function buildSummaryPrompt(messages, charName, userName) {
    charName = charName || '角色'
    userName = userName || '用户'
    var lines = messages.map(function(m, sourceIndex) {
      var speaker = m.role === 'assistant' ? charName : userName
      var ts = m.createdAt || m.timestamp || m.ts || 0
      var timeStr = ''
      if (ts) {
        var d = new Date(Number(ts))
        if (!isNaN(d.getTime())) {
          var h = d.getHours()
          var period = h < 6 ? '凌晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : h < 22 ? '晚上' : '深夜'
          var min = d.getMinutes()
          var h12 = h % 12 || 12
          timeStr = '[' + d.getFullYear() + '年' + (d.getMonth()+1) + '月' + d.getDate() + '日' + period + h12 + '点' + ((min < 10 ? '0' : '') + min + '分') + '] '
        }
      }
      return '[源序号='+sourceIndex+'] '+timeStr + speaker + '：' + String(m.content || '').replace(/\s+/g, ' ').slice(0, 2000)
    }).join('\n')
    return `你是一个长期记忆整理器。请根据下面的聊天记录，提取适合长期保存的记忆。每条记录前面有时间戳。

要求：
1. 使用第三人称叙述。
2. 客观平实：只陈述发生了什么、谁表达了什么、双方形成了什么关系信息或偏好信息。
3. 不夸大原文情绪；原文明示的讨厌、敌意、爱意、嫉妒和不信任必须保留表达者、对象和变化依据，不改写成中性相处。
4. 不要价值升华，不要写感悟，不要总结人生意义。
5. 禁止加入聊天记录中没有出现的信息。
6. 标题应尽量简短；内容应控制在，适合未来${charName}回复时参考。
7. 【强制】content必须写明时间范围：开始时间到结束时间。格式为"YYYY年M月D日下午X点XX分到下午X点XX分"。例如："2026年9月12日下午3点15分到下午4点30分 ${userName}和${charName}在咖啡店聊天，讨论了周末计划"。绝对不能只写事件不写时间。必须使用聊天记录中的精确时间戳（包含分钟），不能自己编造时间。
8. 【强制】content必须详细描述，至少10-20句话。说清楚谁做了什么、说了什么、怎么发展的、结果是什么。禁止用"任务""事情""活动"等模糊词代替具体内容。例如：不要写"${userName}完成了任务"，要写"${userName}花了半小时帮${charName}修改了简历，把工作经历部分重新排版，${charName}看完后觉得很好但希望把自我评价也改一下"。

【强制】人物一律使用真实姓名（${userName}、${charName}等），严禁写\"用户\"\"角色A\"等代称。

先区分记录时间与事情发生时间；聊天中回忆前几天的事不能按今天记。计划和约定不能写成已发生。保持原文明示的反感、敌意、喜欢与矛盾，客观归属给表达者，不淡化为普通朋友。
每条 memories 增加 events 数组：[{"text":"具体事件或表达","sourceIndex":0,"quote":"该源序号原文中可逐字核对、含时间线索的片段"}]。源序号从0开始；只引用原文，不编时间；无法确定发生日期就保留未知。不要把整个批次时间范围写成每个事件的发生时刻。
顶层增加 pendingItems:[{"title":"独立简短事项","sourceIndex":0,"quote":"原文中承诺/待办的完整片段","status":"pending或done","completedSourceIndex":0,"completedQuote":"实际完成的原句；未完成留空"}]。没有待办返回空数组；未来/准备不算完成。不要在memories.content重复未完成事项清单。\n请返回合法 JSON，不要输出 Markdown，不要输出 JSON 以外的文字。

JSON 格式：
{
  "memories": [
    {
      "title": "简短标题",
      "content": "2026年9月12日下午3点15分到4点30分 ${userName}和${charName}聊天。\n【做的事情】\n1. 下午3点15分 ${userName}提到想吃火锅，${charName}说可以一起去\n2. 下午3点40分 两人讨论了去哪家店，${charName}推荐了海底捞\n3. 下午4点10分 约好周六晚上7点去吃",
      "keywords": ["关键词1", "关键词2"],
      "valence": 0,
      "arousal": 0.3,
      "importance": 5
    }
  ]
}

字段说明：
- title：尽量简短，用于快速识别这条记忆。
- content：第三人称客观陈述，必须包含"YYYY年M月D日上午/中午/下午X点XX分"格式的时间。禁止只有事件没有时间。
- keywords：用于后续检索的关键词。
- valence：情感效价，-1 到 1。负数表示负向，0 表示中性，正数表示正向。
- arousal：唤醒度，0 到 1。越接近平静越低，越涉及冲突、紧张、强烈偏好越高。
- importance：重要度，1 到 10。长期关系事实、稳定偏好、身份背景更高；临时闲聊更低。

聊天记录：
${lines}`
  }
  function buildMeetingSummaryPrompt(messages, charName, userName) {
    charName = charName || '角色'
    userName = userName || '用户'
    var lines = messages.map(function(m, sourceIndex) {
      // 群像回复可能包含多位角色，不能把整段助手文本归给目标角色。
      var speaker = m.speakerName || (m.role === 'user' ? userName : '群像叙述（发言人见原文）')
      var at=isValidTimestamp(m.createdAt)?formatMemoryDateTime(Number(m.createdAt)):'未知时间'
      return '[源序号='+sourceIndex+']['+at+'] '+speaker+'：'+String(m.content || '')
    }).join('\n')
    return `你是一个线下见面记忆整理器。请根据下面的见面记录，提取适合长期保存的记忆。

要求：
1. 使用第三人称叙述。
2. 每条记忆的内容按以下板块结构化：
   【当前状态】时间、地点、氛围，各角色的状态（情绪、身体等）
   【认知与变动】对话中获得的新认知，关系的变化
   【物品与伏笔】出现的重要物品，对话中暗示的未来事件
   未完成事项不重复写入各条content，统一填顶层pendingItems数组。
   【剧情总结】10-20句话，开头必须写明精确时间（年月日几点到几点），然后精确描述每一步发生了什么、谁说了什么、怎么发展的、结果如何。禁止用任务事情活动等模糊词，必须写具体
   【做的事情】用序号列出${userName}和${charName}在这次见面中做的每件事，每件事必须有精确时间（带分钟），例如：1. 下午3点15分 ${userName}和${charName}一起到了咖啡馆 2. 下午3点30分 ${charName}点了拿铁 3. 下午4点 两人讨论了周末计划
3. 区分已经发生的事件和尚未完成的计划，不要将计划写成事实。
4. 不夸大、不文学化；必须保留原文明示的喜欢、讨厌、敌意和信任，写明谁对谁的态度及其依据。
5. 禁止加入见面记录中没有出现的信息。
6. 标题应尽量简短；内容按上述板块，每板块2-3句话。
7. 【强制】以${charName}为感知主体，完整记录其与${userName}以及其他在场人物的实际互动、情感与冲突。区分行为者和感知者；别人对其公开说的话与动作是重要经历，不能一律当背景删掉。仅限其亲历或明确获知的内容，不读取别人的私有心声。
7. 【强制】content开头必须写明时间范围："YYYY年M月D日下午X点XX分到下午X点XX分"。例如："2026年9月12日下午3点到下午5点"。

【强制】人物一律使用真实姓名（${userName}、${charName}等），严禁写\"用户\"\"角色A\"等代称。

先区分记录时间与事情发生时间；聊天中回忆前几天的事不能按今天记。计划和约定不能写成已发生。保持原文明示的反感、敌意、喜欢与矛盾，客观归属给表达者，不淡化为普通朋友。
每条 memories 增加 events 数组：[{"text":"具体事件或表达","sourceIndex":0,"quote":"该源序号原文中可逐字核对、含时间线索的片段"}]。源序号从0开始；只引用原文，不编时间；无法确定发生日期就保留未知。不要把整个批次时间范围写成每个事件的发生时刻。
顶层增加 pendingItems:[{"title":"独立简短事项","sourceIndex":0,"quote":"原文中承诺/待办的完整片段","status":"pending或done","completedSourceIndex":0,"completedQuote":"实际完成的原句；未完成留空"}]。没有待办返回空数组；未来/准备不算完成。不要在memories.content重复未完成事项清单。\n请返回合法 JSON，不要输出 Markdown，不要输出 JSON 以外的文字。

JSON 格式：
{
  "memories": [
    {
      "title": "简短标题",
      "content": "【当前状态】...【认知与变动】...【物品与伏笔】...【剧情总结】...",
      "keywords": ["关键词1", "关键词2"],
      "valence": 0,
      "arousal": 0.3,
      "importance": 5
    }
  ]
}

字段说明：
- title：尽量简短，用于快速识别。
- content：按6板块格式书写，每板块2-3句话。板块之间用换行分隔。
- keywords：用于后续检索的关键词。
- valence：情感效价，-1到1。
- arousal：唤醒度，0到1。
- importance：重要度，1到10。

见面记录：
${lines}`
  }

  function extractJson(text) {
    var s = String(text || '').trim()
    var match = s.match(/\{[\s\S]*\}/)
    if (match) s = match[0]
    try {
      return JSON.parse(s)
    } catch(e) {
      console.warn('[memory] JSON parse failed, input:', s.slice(0, 200))
      return null
    }
  }

  // 检查记忆内容是否包含时间引用
  function hasTimeReference(text) {
    if (!text) return false
    // 匹配：X点、X时、上午/下午/晚上/中午/凌晨/深夜 + 时间、YYYY年、X月X日
    return /\d+[点时分秒]|上午|下午|晚上|中午|凌晨|深夜|\d{4}年|\d+月\d+[日号]/.test(text)
  }

  function normalizeMemory(raw, meta) {
    var title = String(raw?.title || '').trim().slice(0, 30) || '未命名记忆'
    var originalContent = String(raw?.content || '').trim()
    var pendingExtract=window.MemoryJournal?.extract(originalContent)||[]
    var content = window.MemoryJournal?window.MemoryJournal.withoutPending(originalContent):originalContent
    if(!content && pendingExtract.length)content='本段产生了待办事项，详情见集中事项列表。'
    if (!content) return null
    var now = isValidTimestamp(meta.createdAt) ? Number(meta.createdAt) : (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
    return {
      pendingExtract:pendingExtract,
      ownerUid: meta.ownerUid,
      charId: meta.charId,
      chatId: meta.chatId,
      title: title,
      content: content,
      keywords: Array.isArray(raw.keywords) ? raw.keywords.map(function(k) { return String(k).trim() }).filter(Boolean).slice(0, 8) : [],
      valence: clamp(raw.valence, -1, 1, 0),
      arousal: clamp(raw.arousal, 0, 1, 0.3),
      importance: clamp(raw.importance, 1, 10, 5),
      embedding: null,
      status: 'active',
      sourceMsgStartId: meta.fromMsgId,
      sourceMsgEndId: meta.toMsgId,
      sourceAt: isValidTimestamp(meta.sourceAt) ? Number(meta.sourceAt) : null,
      sourceStartTime: isValidTimestamp(meta.sourceStartTime) ? Number(meta.sourceStartTime) : null,
      sourceEndTime: isValidTimestamp(meta.sourceEndTime) ? Number(meta.sourceEndTime) : null,
      // 新增字段：衰减、层级、长期记忆、参与人物
      decayPercent: 80,
      isLongTerm: false,
      injectionLayer: clamp(raw.injectionLayer, 1, 4, 2),
      participants: Array.isArray(raw.participants) ? raw.participants : [],
      lastRecalledAt: null,
      createdAt: now,
      updatedAt: now,
      realCreatedAt: Date.now(),
      lastAccessedAt: null,
      accessCount: 0
    }
  }

  async function runSummary(chatId, charId, ownerUid, options) {
    return window.WanWanRuntime.withLock('memory:' + ownerUid + ':' + chatId, function () {
      return runSummaryUnlocked(chatId, charId, ownerUid, options)
    })
  }
  async function unseenPublicXPosts(ownerUid, settings, through) {
    if (!db.xPosts || !Number.isFinite(through)) return []
    var keys = [String(ownerUid)]
    if (/^\d+$/.test(String(ownerUid))) keys.push(Number(ownerUid))
    var cursor = settings.lastSeenXPost || { time: 0, id: '' }
    if (Number(cursor.time) > through) cursor = { time: 0, id: '' } // 虚拟时间回拨后的新时间线
    var posts = await db.xPosts.where('ownerUid').anyOf(keys).toArray()
    return posts.filter(function(p) {
      var ts = new Date(p.createdAt).getTime()
      var id = String(p.id || '')
      return String(p.ownerUid) === String(ownerUid) && !p.isAnonymous &&
        String(p.realAuthorId || p.authorId) === String(ownerUid) && id && String(p.content || '').trim() &&
        Number.isFinite(ts) && ts <= through && (ts > Number(cursor.time || 0) || ts === Number(cursor.time || 0) && id > String(cursor.id || ''))
    }).sort(function(a,b) { return new Date(a.createdAt)-new Date(b.createdAt) || String(a.id).localeCompare(String(b.id)) }).slice(0,12)
  }
  async function runSummaryUnlocked(chatId, charId, ownerUid, options) {
    options = options || {}
    if (!window.callMemoryAI || !db.memories || !ownerUid || !chatId || !charId) {
      return { ok: false, skipped: true, reason: '记忆系统未就绪', memoryCount: 0, messageCount: 0 }
    }
    var activeUid = String(window._wechatUid || '')
    if (activeUid !== String(ownerUid)) throw new Error('当前微信账号与记忆任务不匹配')
    var chat = await db.chats.get(Number(chatId) || chatId)
    if (!chat || String(chat.ownerUid) !== String(ownerUid) || String(chat.charId) !== String(charId)) throw new Error('聊天与当前账号或角色不匹配')
    var owner = await db.characters.get(Number(ownerUid) || ownerUid)
    var actor = await db.characters.get(Number(charId) || charId)
    if (!owner || owner.type !== 'user' || !actor || actor.type === 'user' || actor.ownerUid != null && String(actor.ownerUid) !== String(ownerUid)) throw new Error('记忆角色档案不属于当前账号')
    // 查找角色和用户的真实名字
    var charName = 'AI'
    var userName = '用户'
    try {
      var char = await db.characters.get(charId)
      if (char) charName = getCharName(char, 'AI')
      var user = await db.characters.get(ownerUid)
      if (user) userName = getCharName(user, '用户')
    } catch(e) {}
    var settings = await getSettings(chatId)
    if (!options.force && !settings.enabled) {
      return { ok: false, skipped: true, reason: '自动总结未开启', memoryCount: 0, messageCount: 0 }
    }
    var msgs = await db.messages.where('chatId').equals(chatId).sortBy('createdAt')
    var fresh = msgs.filter(function(m) { return m.id > settings.lastSummarizedMessageId })
    if (!fresh.length) {
      return { ok: false, skipped: true, reason: '没有可总结的新消息', memoryCount: 0, messageCount: 0 }
    }
    if (!options.force && fresh.length < settings.summarizeEvery) {
      return { ok: false, skipped: true, reason: '未达到自动总结条数', memoryCount: 0, messageCount: fresh.length }
    }
    var fromMsgId = Math.min.apply(null, fresh.map(function(m) { return Number(m.id) }))
    var toMsgId = Math.max.apply(null, fresh.map(function(m) { return Number(m.id) }))
    var sourceAt = isValidTimestamp(fresh[fresh.length - 1].createdAt) ? Number(fresh[fresh.length - 1].createdAt) : null
    var sourceStartTime = isValidTimestamp(fresh[0].createdAt) ? Number(fresh[0].createdAt) : null
    var publicPosts = await unseenPublicXPosts(ownerUid, settings, sourceAt || window.WanWanRuntime.now())

    // 存储完整原文（用于重新总结）
    var originalText = fresh.map(function(m) {
      var time = isValidTimestamp(m.createdAt) ? formatMemoryDateTime(Number(m.createdAt)) : ''
      var role = m.speakerName || (m.role === 'user' ? userName : charName)
      return '[' + time + '] ' + role + '：' + (m.content || '')
    }).join('\n')

    var prompt = buildSummaryPrompt(fresh, charName, userName)
    if (publicPosts.length) {
      var publicLines = publicPosts.map(function(p) { return '['+formatMemoryDateTime(new Date(p.createdAt).getTime())+'] '+userName+'公开发布 X 帖：'+String(p.content).slice(0,600) })
      var publicContext = '\n\n【当前角色可见的已保存公开 X 帖；这不是发给角色的私聊，也不代表角色读过、评论过或改变关系】\n'+publicLines.join('\n')
      prompt += publicContext+'\n如要记录帖子，只记述发布事实与内容；不要杜撰角色互动。'
      originalText += publicContext
    }

    // 自动重试逻辑：最多尝试2次
    var lastError = null
    var parsed = null
    for (var attempt = 1; attempt <= 2; attempt++) {
      try {
        var raw = await window.callMemoryAI([{ role: 'user', content: prompt }], { responseFormat: 'json_object', temperature: await window.getAITemperaturePreset('summaryMode'),  })
        parsed = extractJson(raw)
        if (parsed && Array.isArray(parsed.memories)) parsed.memories = parsed.memories.filter(function(m) { return m && String(m.content || '').trim() })
        if (parsed && Array.isArray(parsed.memories) && (parsed.memories.length > 0 || window.MemoryJournal?.hasGroundedPending(parsed,fresh))) {
          // 校验每条记忆是否有时间引用
          var allHaveTime = parsed.memories.every(function(m) { return hasTimeReference(m.content || '') })
          if (allHaveTime) break
          // 如果有记忆没有时间，让AI重写（只重试一次）
          if (attempt === 1) {
            console.warn('[memory] 部分记忆缺少时间引用，重试...')
            lastError = '记忆内容缺少时间'
            continue
          }
          // 第二次就算了，接受结果
          break
        }
        lastError = 'AI返回为空或格式错误'
      } catch(e) {
        lastError = e.message || String(e)
        console.warn('[memory] 总结第' + attempt + '次失败：', lastError)
      }
    }

    // 2次都失败 → 记录失败，不标记为已总结
    if (!parsed || !Array.isArray(parsed.memories) || (parsed.memories.length === 0 && !window.MemoryJournal?.hasGroundedPending(parsed,fresh))) {
      if (String(window._wechatUid || '') !== String(ownerUid)) throw new Error('生成期间账号已切换')
      await db.memoryRuns.add({
        ownerUid: ownerUid,
        charId: charId,
        chatId: chatId,
        fromMsgId: fromMsgId,
        toMsgId: toMsgId,
        sourceType: 'wechat',
        sourceAt: sourceAt,
        createdAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
        memoryCount: 0,
        mode: options.force ? 'manual' : 'auto',
        status: 'failed',
        failReason: lastError || '未知错误',
        originalText: originalText,
        pendingItems:Array.isArray(parsed?.pendingItems)?parsed.pendingItems:[],
        sourceRecords: fresh.map(function(m){return {id:m.id,role:m.role,content:String(m.content||''),createdAt:m.createdAt,timeMode:m.timeMode}}),
        sourceXPostIds: publicPosts.map(function(p){return String(p.id)}),
        messageCount: fresh.length
      })
      // 不更新lastSummarizedMessageId → 下次会重新尝试
      return { ok: false, skipped: false, reason: lastError || '总结失败', memoryCount: 0, messageCount: fresh.length, failed: true, originalText: originalText }
    }

    var memories = parsed.memories
    var rows = []
    var embeddingFailed = false
    for (var i = 0; i < memories.length; i++) {
      var row = normalizeMemory(memories[i], {
        ownerUid: ownerUid, charId: charId, chatId: chatId,
        fromMsgId: fromMsgId, toMsgId: toMsgId,
        sourceAt: sourceAt,
        sourceStartTime: sourceStartTime,
        sourceEndTime: sourceAt,
        createdAt: sourceStartTime || sourceAt // [v6.2.2] 记忆行createdAt=事情发生时刻（批次首条），不是总结时刻
      })
      if (!row) continue
      if(window.MemoryChronology)row.chronology=window.MemoryChronology.bind(memories[i],fresh)
      row.sourceType = 'wechat'
      if (settings.embeddingEnabled) {
        try { row.embedding = await createEmbedding(row.title + '\n' + row.content) }
        catch (e) {
          embeddingFailed = true
          console.warn('[memory] 生成向量失败，降级保存：', e)
        }
      }
      rows.push(row)
    }
    if (!rows.length && !window.MemoryJournal?.hasGroundedPending(parsed,fresh)) throw new Error('总结没有有效内容，原消息保留待重试')
    var sourceKey = newSourceKey('wechat',ownerUid,charId,chatId,null,fromMsgId,toMsgId)
    rows.forEach(function(row){row.sourceKey=sourceKey})
    var postRows = []
    await db.transaction('rw', db.memories, db.memoryRuns, db.config, db.xPosts, async function() {
    if (String(window._wechatUid || '') !== String(ownerUid)) throw new Error('生成期间账号已切换')
    for (var checkedPost of publicPosts) {
      var livePost = await db.xPosts.get(checkedPost.id)
      if (!livePost || livePost.isAnonymous || String(livePost.ownerUid)!==String(ownerUid) || String(livePost.content)!==String(checkedPost.content)) throw new Error('公开帖子已修改，请重新总结')
    }
    if (publicPosts.length) {
      var existing = await db.memories.where('[ownerUid+charId]').equals([ownerUid,charId]).filter(function(m){return m.sourceType === 'x' && !!m.sourceId}).toArray()
      var seen = new Set(existing.map(function(m){return String(m.sourceId)}))
      for (var p of publicPosts) {
        if (seen.has(String(p.id))) continue
        var postedAt = new Date(p.createdAt).getTime()
        var item = normalizeMemory({title:'公开 X 帖',content:formatMemoryDateTime(postedAt)+' '+userName+'公开发布 X 帖：'+String(p.content).slice(0,600),keywords:['X帖子'],importance:4},
          {ownerUid:ownerUid,charId:charId,chatId:chatId,sourceAt:postedAt,createdAt:postedAt})
        item.sourceType = 'x';item.sourceId = String(p.id);postRows.push(item);seen.add(String(p.id))
      }
    }
    var memoryIds = await db.memories.bulkAdd(rows, { allKeys: true })
    if (postRows.length) memoryIds = memoryIds.concat(await db.memories.bulkAdd(postRows, { allKeys: true }))
    await db.memoryRuns.add({
      ownerUid: ownerUid,
      charId: charId,
      chatId: chatId,
      fromMsgId: fromMsgId,
      toMsgId: toMsgId,
      sourceType: 'wechat',
      sourceKey: sourceKey,
      sourceStartTime:sourceStartTime, sourceEndTime:sourceAt,
      sourceAt: sourceAt,
      createdAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
      memoryIds: memoryIds,
      memoryCount: rows.length + postRows.length,
      mode: options.force ? 'manual' : 'auto',
      status: 'success',
      originalText: originalText,
        pendingItems:Array.isArray(parsed?.pendingItems)?parsed.pendingItems:[],
        sourceRecords: fresh.map(function(m){return {id:m.id,role:m.role,content:String(m.content||''),createdAt:m.createdAt,timeMode:m.timeMode}}),
      messageCount: fresh.length
    })
    var lastPost = publicPosts[publicPosts.length - 1]
    await saveSettings(chatId, Object.assign({ lastSummarizedMessageId: toMsgId }, lastPost ? { lastSeenXPost: { time: new Date(lastPost.createdAt).getTime(), id: String(lastPost.id) } } : {}))
    await db.config.delete('memoryLastError:' + ownerUid)
    await db.config.put({ key: 'memoryLastSummaryAt:' + ownerUid, value: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()) })
    })
    rows.forEach(syncToImprintMemory)
    return { ok: true, skipped: false, memoryCount: rows.length + postRows.length, messageCount: fresh.length, embeddingFailed: embeddingFailed }
  }

  async function summarizeIfNeeded(chatId, charId, ownerUid) {
    try {
      var result = await runSummary(chatId, charId, ownerUid, { force: false })
      // 如果失败，弹窗提示
      if (result.failed && window.toast) {
        window.toast('记忆总结失败：' + (result.reason || '未知错误'))
      }
      return result
    } catch (e) {
      console.warn('[memory] 自动总结失败：', e)
      await db.config.put({ key: 'memoryLastError:' + ownerUid, value: e.message || String(e) })
      if (window.toast) window.toast('记忆总结异常：' + (e.message || '未知错误'))
      return { ok: false, skipped: false, error: e.message || String(e), memoryCount: 0, messageCount: 0, failed: true }
    }
  }

  async function summarizeNow(chatId, charId, ownerUid) {
    return await runSummary(chatId, charId, ownerUid, { force: true })
  }

  async function summarizeMeeting(chatId, charId, ownerUid, sessionId, messages, endedAt, meta) {
    return window.WanWanRuntime.withLock('meeting:' + ownerUid + ':' + charId + ':' + sessionId, function () {
      return summarizeMeetingUnlocked(chatId, charId, ownerUid, sessionId, messages, endedAt, meta || {})
    })
  }
  // 群像的 assistant 消息同时包含多人的内心、动作和台词。只有明确署名且
  // 当时在场的片段才能进入目标角色的总结，避免把别人的心声写进该角色记忆。
  async function ensembleEvidence(source, charId, ownerUid, endedAt, limit = 150) {
    var people = await db.characters.toArray()
    var names = new Map()
    people.filter(function(c) { return c.type !== 'user' && (!c.ownerUid || String(c.ownerUid) === String(ownerUid)) }).forEach(function(c) {
      for (const name of new Set([c.wechatName, c.nick, c.name].map(n => String(n || '').trim()).filter(Boolean))) {
        names.set(name, names.has(name) && names.get(name)?.id !== c.id ? null : c)
      }
    })
    var matches=function(a,b){return a===b || String(a)===String(b) && people.filter(function(p){return p.type!=='user' && String(p.id)===String(b)}).length===1};
    var known = Array.from(names.keys()).sort(function(a,b) { return b.length - a.length })
    var result = []
    source.forEach(function(row) {
      var present = row.presentCharIds || row.participantIds || []
      if (row.deleted || row.isDeleted || String(row.ownerUid) !== String(ownerUid) || !present.some(function(id) { return matches(id,charId) })) return
      var at = Number(row.createdAt)
      if (!isValidTimestamp(at) || (isValidTimestamp(Number(endedAt)) && at > Number(endedAt))) return
      if (row.role === 'user') {
        if (Array.isArray(row.storyUserAudience) && !row.storyUserAudience.some(id => matches(id,charId))) return
        result.push({id:row.id,role:'user', speakerName:row.speakerName || '用户', content:String(row.content || '').slice(0, 4000), createdAt:at,timeMode:row.timeMode,journalPublic:!Array.isArray(row.storyUserAudience)})
        return
      }
      const turns = window.EnsembleScene?.storedTurns(row)
      if (turns) {
        for (const turn of turns) {
          if (turn.speakerId === null || !present.includes(turn.speakerId)) continue
          for (const line of turn.lines) {
            if (!window.EnsembleScene.canHear(line,turn,charId)) continue
            const tag = window.EnsembleScene.labels[line.kind]
            if (tag) result.push({id:row.id, role:'assistant', speakerId:turn.speakerId, speakerName:turn.name, content:('（'+tag+'）'+line.text).slice(0,4000), createdAt:at, timeMode:row.timeMode,journalPublic:line.kind!=='thought'&&!Array.isArray(line.privateTo)})
          }
        }
        return
      }
      var speaker = null
      String(row.content || '').split(/\r?\n/).forEach(function(line) {
        line = line.trim()
        if (!line) return
        var heading = known.find(function(name) { return line === name || line.startsWith(name + '：') || line.startsWith(name + ':') })
        if (heading) {
          speaker = names.get(heading)
          if (!speaker || !present.some(function(id) { return matches(id,speaker.id) })) speaker = null
          line = line.slice(heading.length).replace(/^[：:]\s*/, '')
        }
        var tag = /^[（(](心|动|言)[）)]/.exec(line)
        if (!speaker || !tag) { if (!heading) speaker = null; return }
        if (tag[1] === '心' && !matches(speaker.id,charId)) return
        result.push({id:row.id,role:'assistant', speakerId:speaker.id,speakerName:getCharName(speaker), content:line.slice(0, 4000), createdAt:at,timeMode:row.timeMode})
      })
    })
    return result.slice(0, limit)
  }
  function summaryBelongsToActor(memory,actor) {
    if(!memory || !String(memory.content || '').trim())return false
    if(memory.charId!=null && String(memory.charId)!==String(actor.id))return false
    if(memory.charName && ![actor.name,actor.nick].filter(Boolean).map(String).includes(String(memory.charName).trim()))return false
    return true
  }
  function offlineSourceSignature(row) {
    return JSON.stringify([
      row.id,row.ownerUid,row.chatId,row.charId,row.mode,row.role,row.content,row.createdAt,
      row.sessionId || '',row.endedAt || null,row.sessionMaskUserId || null,row.timeMode || null,
      row.presentCharIds,row.participantIds,row.sceneTurns,row.storyUserAudience,row.deleted,row.isDeleted
    ])
  }
  async function assertOfflineSource(scope, snapshot) {
    if (!snapshot) return
    if (!db.offlineChats || !Array.isArray(snapshot) || !snapshot.length) throw Error('缺少可核对的见面原文')
    if (String(window._wechatUid) !== String(scope.ownerUid)) throw Error('生成期间账号已切换')
    const ensemble = scope.sourceType === 'ensemble'
    for (const expected of snapshot) {
      const live = await db.offlineChats.get(expected.id)
      if (!live || live.deleted || live.isDeleted || String(live.ownerUid) !== String(scope.ownerUid) ||
          offlineSourceSignature(live) !== offlineSourceSignature(expected)) throw Error('见面原文已变更，原记忆已保留')
      if (ensemble) {
        const present = live.presentCharIds || live.participantIds || []
        if (live.mode !== 'ensemble' || !present.includes(scope.charId) ||
            (live.sessionId || 'legacy') !== scope.originalEnsembleSession) throw Error('群像在场范围或场次与总结来源不一致')
      } else {
        const session = live.sessionId || (live.endedAt?'ended_'+live.endedAt:'')
        if (live.mode === 'ensemble' || String(live.chatId) !== String(scope.chatId) ||
            String(live.charId) !== String(scope.charId) || String(session) !== String(scope.sourceSessionId)) {
          throw Error('见面场次与总结来源不一致')
        }
      }
    }
    if (String(window._wechatUid) !== String(scope.ownerUid)) throw Error('生成期间账号已切换')
  }

  function meetingPromptForActor(source, charName, userName, charId, isEnsemble) {
    let prompt = buildMeetingSummaryPrompt(source,charName,userName) +
      '\n目标角色：' + charName + '（ID ' + charId + '）。以这个角色的视角写。' +
      '保留原文时间、署名与临时面具名称。只记录其亲身经历、亲耳听到或明确获知的事。' +
      '区分已证实的事件、别人的转述、本角色自己的心声与推测，不把私下说法当成客观事实。' +
      '保留尚未履行的个人计划、目标和时间线索。别人承诺的事不能写成本角色的计划。'
    if (isEnsemble) prompt += '\n在场片段已按本角色筛选。严禁补写其离场后的经历、别人的内心或没有向其转述的悄悄话。'
    return prompt
  }
  async function summarizeMeetingUnlocked(chatId, charId, ownerUid, sessionId, messages, endedAt, meta) {
    if (!window.callMemoryAI || !db.memories || !db.memoryRuns || !ownerUid || !chatId || !charId || !sessionId) {
      throw new Error('记忆系统未就绪')
    }
    if (String(window._wechatUid || '') !== String(ownerUid)) throw new Error('当前账号已切换')
    var meetingChat = await db.chats.get(chatId)
    if (!meetingChat || String(meetingChat.ownerUid) !== String(ownerUid) || String(meetingChat.charId) !== String(charId)) throw new Error('见面记录不属于当前账号和角色')
    // 查找角色和用户的真实名字
    var charName = 'AI'
    var userName = '用户'
    try {
      var char = await db.characters.get(charId)
      if (!char || char.type === 'user' || (char.ownerUid && String(char.ownerUid) !== String(ownerUid))) throw new Error('角色不属于当前账号')
      charName = getCharName(char, 'AI')
      var user = await db.characters.get(ownerUid)
      if (user) userName = getCharName(user, '用户')
    } catch(e) { throw e }
    var source = Array.isArray(messages) ? messages.filter(function(m) { return String(m.content || '').trim() }) : []
    if (!source.length) throw new Error('没有可总结的见面记录')
    var promptSource = meta.sourceType === 'ensemble' ? await ensembleEvidence(source, charId, ownerUid, endedAt, Infinity) : source
    if (!promptSource.length) throw new Error('缺少当前角色可核对的在场发言，原文已保留')
    var sourceUserNames=[...new Set(promptSource.filter(m => m.role==='user' && m.speakerName).map(m => String(m.speakerName)))]
    if(sourceUserNames.length)userName=sourceUserNames.join('、')

    var sourceScope={ownerUid,charId,chatId,sourceSessionId:sessionId,sourceType:meta.sourceType||'offlineMeet',
      originalEnsembleSession:meta.originalEnsembleSession}
    await assertOfflineSource(sourceScope,meta.sourceSnapshot)
    // 存储完整原文
    var originalText = promptSource.map(function(m) {
      var time = isValidTimestamp(m.createdAt) ? formatMemoryDateTime(Number(m.createdAt)) : ''
      var role = m.speakerName || (m.role === 'user' ? userName : charName)
      return '[' + time + '] ' + role + '：' + (m.content || '')
    }).join('\n')

    // Source type and session are part of the identity; force never advances another chat cursor.
    var existingRun = await db.memoryRuns.where('chatId').equals(chatId).filter(function(run) {
      return String(run.ownerUid) === String(ownerUid) && String(run.charId) === String(charId) &&
        String(run.sourceSessionId) === String(sessionId) && sourceKind(run) === (meta.sourceType || 'offlineMeet') && run.status !== 'failed'
    }).first()
    if (!existingRun) existingRun=await db.memoryRuns.where('chatId').equals(chatId).filter(function(run){
      return String(run.ownerUid)===String(ownerUid) && String(run.charId)===String(charId) && String(run.sourceSessionId)===String(sessionId) && sourceKind(run)===(meta.sourceType || 'offlineMeet') && run.status==='failed'
    }).first()
    if (existingRun) {
      if (meta.force || existingRun.status==='failed') return retrySummary(existingRun.id,undefined,meta.sourceSnapshot?{sourceSnapshot:meta.sourceSnapshot,originalText:originalText,sourceRecords:promptSource,sourceStartTime:source[0].createdAt || null,sourceEndTime:source[source.length-1].createdAt || endedAt,messageCount:source.length,sourceUserNames:sourceUserNames}:undefined)
      return {ok:true,skipped:true,alreadySummarized:true,memoryCount:existingRun.memoryCount || 0,messageCount:source.length}
    }
    var settings = await getSettings(chatId)
    var fromMsgId = source[0].id || 0
    var toMsgId = source[source.length - 1].id || fromMsgId
    var prompt = meetingPromptForActor(promptSource,charName,userName,charId,meta.sourceType==='ensemble')
    // 自动重试逻辑：最多尝试2次
    var lastError = null
    var parsed = null
    for (var attempt = 1; attempt <= 2; attempt++) {
      try {
        var raw = await window.callMemoryAI([{ role: 'user', content: prompt }], { responseFormat: 'json_object', temperature: await window.getAITemperaturePreset('summaryMode'),  })
        parsed = extractJson(raw)
        if (parsed && Array.isArray(parsed.memories)) parsed.memories = parsed.memories.filter(function(m) { return summaryBelongsToActor(m,char) })
        if (parsed && Array.isArray(parsed.memories) && (parsed.memories.length > 0 || window.MemoryJournal?.hasGroundedPending(parsed,promptSource))) break
        lastError = 'AI返回为空或格式错误'
      } catch(e) {
        lastError = e.message || String(e)
        console.warn('[memory] 见面总结第' + attempt + '次失败：', lastError)
      }
    }

    // 2次都失败 → 记录失败
    if (!parsed || !Array.isArray(parsed.memories) || (parsed.memories.length === 0 && !window.MemoryJournal?.hasGroundedPending(parsed,promptSource))) {
      if (String(window._wechatUid || '') !== String(ownerUid)) throw new Error('生成期间账号已切换')
      await assertOfflineSource(sourceScope,meta.sourceSnapshot)
      await db.memoryRuns.add({
        ownerUid: ownerUid,
        charId: charId,
        chatId: chatId,
        fromMsgId: fromMsgId,
        toMsgId: toMsgId,
        sourceSessionId: sessionId,
      originalEnsembleSession:meta.originalEnsembleSession,
        sourceEndedAt: Number(endedAt) || null,
        sourceType: meta.sourceType || 'offlineMeet',
        sourceUserNames:sourceUserNames,
        participants:meta.participants || [], sourceStartTime:source[0].createdAt || null, sourceEndTime:source[source.length-1].createdAt || endedAt,
        sourceAt: Number(endedAt) || null,
        createdAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
        memoryCount: 0,
        mode: 'meet',
        status: 'failed',
        failReason: lastError || '未知错误',
        originalText: originalText,
        pendingItems:Array.isArray(parsed?.pendingItems)?parsed.pendingItems:[],
        sourceRecords: promptSource.map(function(m){return {id:m.id,role:m.role,speakerName:m.speakerName,content:String(m.content||''),createdAt:m.createdAt,timeMode:m.timeMode,speakerId:m.speakerId}}),
        messageCount: promptSource.length
      })
      return { ok: false, skipped: false, reason: lastError || '总结失败', memoryCount: 0, messageCount: promptSource.length, failed: true, originalText: originalText }
    }

    var memories = parsed.memories
    var rows = []
    var embeddingFailed = false
    for (var i = 0; i < memories.length; i++) {
      var row = normalizeMemory(memories[i], {
        ownerUid: ownerUid, charId: charId, chatId: chatId,
        fromMsgId: fromMsgId, toMsgId: toMsgId,
        sourceAt: Number(endedAt) || null
      })
      if (!row) continue
      if(window.MemoryChronology)row.chronology=window.MemoryChronology.bind(memories[i],promptSource)
      row.sourceSessionId = sessionId
      row.sourceType = meta.sourceType || 'offlineMeet'
      row.sourceEndedAt = Number(endedAt) || null
      if (settings.embeddingEnabled) {
        try { row.embedding = await createEmbedding(row.title + '\n' + row.content) }
        catch (e) {
          embeddingFailed = true
          console.warn('[memory] 见面记忆生成向量失败，降级保存：', e)
        }
      }
      rows.push(row)
    }
    if (!rows.length && !window.MemoryJournal?.hasGroundedPending(parsed,promptSource)) throw new Error('总结没有有效内容，见面记录保留待重试')
    var sourceKey = newSourceKey(meta.sourceType || 'offlineMeet',ownerUid,charId,chatId,sessionId,fromMsgId,toMsgId)
    rows.forEach(function(row){row.sourceKey=sourceKey})
    rows.forEach(function(row) { row.sourceType = meta.sourceType || 'offlineMeet'; row.participants = meta.participants || []; row.sourceStartTime = source[0].createdAt || null; row.sourceEndTime = source[source.length - 1].createdAt || endedAt })
    await db.transaction('rw', ...[db.memories, db.memoryRuns, db.config,meta.sourceSnapshot?db.offlineChats:null].filter(Boolean), async function() {
    if (String(window._wechatUid || '') !== String(ownerUid)) throw new Error('生成期间账号已切换')
    await assertOfflineSource(sourceScope,meta.sourceSnapshot)
    var memoryIds = await db.memories.bulkAdd(rows, { allKeys: true })
    await db.memoryRuns.add({
      ownerUid: ownerUid,
      charId: charId,
      chatId: chatId,
      fromMsgId: fromMsgId,
      toMsgId: toMsgId,
      sourceSessionId: sessionId,
      originalEnsembleSession:meta.originalEnsembleSession,
      sourceEndedAt: Number(endedAt) || null,
      sourceType: meta.sourceType || 'offlineMeet',
      sourceKey:sourceKey, sourceUserNames:sourceUserNames, participants:meta.participants || [],
      sourceStartTime:source[0].createdAt || null, sourceEndTime:source[source.length-1].createdAt || endedAt,
      sourceAt: Number(endedAt) || null,
      createdAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
      memoryIds: memoryIds,
      memoryCount: rows.length,
      mode: 'meet',
      status: 'success',
      originalText: originalText,
        pendingItems:Array.isArray(parsed?.pendingItems)?parsed.pendingItems:[],
        sourceRecords: promptSource.map(function(m){return {id:m.id,role:m.role,speakerName:m.speakerName,content:String(m.content||''),createdAt:m.createdAt,timeMode:m.timeMode,speakerId:m.speakerId}}),
      messageCount: promptSource.length
    })
    await db.config.delete('memoryLastError:' + ownerUid)
    await db.config.put({ key: 'memoryLastSummaryAt:' + ownerUid, value: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()) })
    })
    rows.forEach(syncToImprintMemory)
    return { ok: true, skipped: false, memoryCount: rows.length, messageCount: promptSource.length, embeddingFailed: embeddingFailed }
  }

  function getMemoryInjectionSourceAt(memory) {
    var sourceAt = Number(memory && memory.sourceAt)
    return isValidTimestamp(sourceAt) ? sourceAt : null
  }

  function memorySourceTime(value) { var n=Number(value);return Number.isFinite(n)?n:Date.parse(value) }

  async function getMemoryContextBase(chatId, charId, ownerUid, recentMessages, options) {
    options = options || {}
    var atTime = options.atTime == null ? window.WanWanRuntime.now() : options.atTime
    if (!db.memories || !ownerUid || !charId) return '' // [v6.2.2] chatId 可为 null（auto-moments 等跨模块调用），搜索本就不限 chatId
    if (String(window._wechatUid || '') !== String(ownerUid)) throw new Error('记忆读取期间账号已切换')
    var settings = await getSettings(chatId)
    if (!settings.enabled) return ''
    // 搜索该角色的所有记忆（不限chatId），让记忆跨聊天联通
    var rows = await db.memories.where('charId').equals(charId).filter(function(m) {
      return String(m.ownerUid) === String(ownerUid) && m.status !== 'archived' && !m.deleted && !m.isDeleted && m.visibility !== 'private' && Number(m.sourceEndTime || m.sourceAt || 0) <= ((m.chronology?.clock||m.timeMode)==='real'?Date.now():atTime) && (!m.replacedAt || m.replacedAt > atTime)
    }).toArray()
    var queryText = (recentMessages || []).map(function(m) { return typeof m === 'string' ? m : m.content || '' }).join(' ')
    var queryEmbedding = null
    if (!options.skipEmbedding && settings.embeddingEnabled && rows.some(function(m) { return Array.isArray(m.embedding) })) {
      try { queryEmbedding = await createEmbedding(queryText || '当前聊天') }
      catch (e) { console.warn('[memory] 查询向量失败，降级检索：', e) }
    }
    // Feature 2: 浮现机制 — relevance(0.4) + recency(0.3) + importance(0.2) + emotion(0.1)
    var lastQuery=(recentMessages||[]).filter(function(m){return typeof m==='string'||m.role==='user'}).slice(-1)[0];
    var queryDay=window.MemoryChronology?.resolveQuote(typeof lastQuery==='string'?lastQuery:String(lastQuery?.content||''),atTime,options.timeZone);
    var scored = rows.map(function(m) {
      var semanticScore = queryEmbedding ? Math.max(0, cosineSimilarity(queryEmbedding, m.embedding)) : 0
      var keywordScore = getKeywordScore(m, queryText)
      var relevance = Math.min(1, semanticScore * 0.5 + keywordScore)
      var decayPercent = getDecayPercent(m,atTime)
      var recency = Math.min(1, decayPercent / 100)
      var importanceScore = clamp(m.importance, 1, 10, 5) / 10
      var emotionScore = getEmotionScore(m)
      var compositeScore = relevance * 0.4 + recency * 0.3 + importanceScore * 0.2 + emotionScore * 0.1
      if(queryDay && window.MemoryChronology){var timeInfo=window.MemoryChronology.info(m);if(timeInfo.events.some(function(e){return e.occurredOn===queryDay}))compositeScore+=1;else if(window.MemoryChronology.day(timeInfo.sourceRange.end,options.timeZone)===queryDay)compositeScore+=0.15}
      return {
        memory: m,
        score: compositeScore
      }
    }).sort(function(a, b) { return b.score - a.score })
    // 返回 top 5-8 条
    var surfacelimit = Math.max(1, Math.min(50, settings.injectLimit)) // [v6.2.2] 设置真生效：下限1(原钳死5-8致用户设置无效)，上限8留性能保护
    var eligible = scored.filter(x => x.score > 0.05 || x.memory.status === 'active')
    var selected = options.ensemblePeers?.length && window.EnsembleScene
      ? window.EnsembleScene.selectMemories(eligible.filter(x => getDecayPercent(x.memory, atTime) > 0), surfacelimit, options.ensemblePeers)
      : eligible.slice(0, surfacelimit)
    var now = (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
    if (!options.readOnly) await Promise.all(selected.map(function(x) {
      return db.memories.update(x.memory.id, {
        accessCount: (parseInt(x.memory.accessCount || 0, 10) || 0) + 1,
        status: x.memory.status === 'sleeping' ? 'active' : x.memory.status
      })
    }))
    var sleepUpdates = []
    for (var i = 0; i < rows.length; i++) {
      if (!options.readOnly && rows[i].status === 'active' && getDecayPercent(rows[i]) < 20 && !rows[i].isLongTerm) {
        sleepUpdates.push(db.memories.update(rows[i].id, { status: 'sleeping' }))
      }
    }
    if (!options.readOnly && sleepUpdates.length) await Promise.all(sleepUpdates)
    // 即使尚未形成长期记忆，也要继续注入近期动态和结构化事件。
    // 按注入层级排序：第一层最前面，第四层最后面
    var orderedForInjection = selected.map(function(x, index) {
      return {
        item: x,
        originalIndex: index,
        layer: x.memory.injectionLayer || 2,
        sourceAt: getMemoryInjectionSourceAt(x.memory)
      }
    }).sort(function(a, b) {
      // 先按层级排（数字小的在前）
      if (a.sourceAt !== b.sourceAt && a.sourceAt!=null && b.sourceAt!=null) return a.sourceAt-b.sourceAt
      if (a.layer !== b.layer) return a.layer - b.layer
      // 同层级内按时间排
      var aHasSourceAt = a.sourceAt != null
      var bHasSourceAt = b.sourceAt != null
      if (aHasSourceAt !== bHasSourceAt) return aHasSourceAt ? 1 : -1
      if (!aHasSourceAt) return a.originalIndex - b.originalIndex
      if (a.sourceAt !== b.sourceAt) return a.sourceAt - b.sourceAt
      return a.originalIndex - b.originalIndex
    }).map(function(entry) {
      return entry.item
    })
    var result = orderedForInjection.map(function(x, i) {
      var m = x.memory
      var sourceLabel = SOURCE_TYPE_LABEL[m.sourceType] || '微信'
      var memoryTime = getMemoryInjectionSourceAt(m)
      options.onEnsembleEvidence?.({
        label:sourceLabel + '记忆 · ' + (m.title || '未命名'),
        text:String(window.MemoryJournal ? window.MemoryJournal.withoutPending(m.content) : m.content || '').slice(0,420),
        recordedAt:memoryTime, score:x.score
      })
      // 使用起止时间段
      var startTime = m.sourceStartTime || null
      var endTime = m.sourceEndTime || m.sourceAt || memoryTime
      var timeStr = ''
      if (startTime && endTime && startTime !== endTime) {
        timeStr = formatTimePeriod(startTime) + ' 到 ' + formatTimePeriod(endTime)
      } else if (endTime) {
        timeStr = formatTimePeriod(endTime)
      } else {
        timeStr = '未知时间'
      }
      var relativeStr = memoryTime && !window.MemoryChronology ? '（' + formatRelativeTime(memoryTime,atTime) + '）' : ''
      var layerTag = '【' + (LAYER_LABEL[m.injectionLayer] || '第二层') + '】'
      var keywordsTag = (m.keywords && m.keywords.length) ? ' 关键词：' + m.keywords.join('、') : ''
      return (window.MemoryChronology?window.MemoryChronology.render(m,atTime,options.timeZone,queryDay):'')+`${i + 1}. ${layerTag}【${sourceLabel}｜${timeStr}${relativeStr}】${m.title}：${window.MemoryJournal?window.MemoryJournal.withoutPending(m.content):m.content}${keywordsTag}`
    }).join('\n')

    // 追加回忆指引
    if (result) result += options.onEnsembleEvidence
      ? '\n\n【群像回忆指引】优先挑出会改变本轮选择的旧事；让记忆影响行动、称呼或态度。需要对方知道旧事时，再自然提及。'
      : '\n\n【回忆指引】当你在聊天中发现用户提到的内容与上面某条记忆相关时，在回复开头自然地提及，根据已核实的发生日期说清哪天发生了什么；未知日期不要猜。不要把记录区间、最近回忆或总结更新的日期当成事件发生日。'

    // 追加未总结的近期动态（X帖子+朋友圈）
    var recentActivity = []
    try {
      // 按当前账号索引读取，再用真实作者 ID 过滤；匿名帖的显示作者不是真实角色。
      var ownerKeys = [String(ownerUid)]
      if (/^\d+$/.test(String(ownerUid))) ownerKeys.push(Number(ownerUid))
      var xPosts = db.xPosts ? await db.xPosts.where('ownerUid').anyOf(ownerKeys).toArray() : JSON.parse(localStorage.getItem('wanwan_x_posts') || '[]')
      var charXPosts = xPosts.filter(function(p) { return String(p.realAuthorId || p.authorId) === String(charId) && String(p.ownerUid) === String(ownerUid) && memorySourceTime(p.createdAt) <= atTime })
        .sort(function(a, b) { return memorySourceTime(b.createdAt)-memorySourceTime(a.createdAt) })
        .slice(0, 3)
      charXPosts.forEach(function(p) {
        var time = p.createdAt ? formatRelativeTime(memorySourceTime(p.createdAt),atTime) : '最近'
        recentActivity.push('【X帖子｜' + time + '】' + (p.content || '').slice(0, 100))
      })
    } catch(e) {}

    try {
      // 朋友圈（从db读取）
      if (db.moments) {
        var moments = await db.moments.where('charId').equals(charId).and(function(m){return String(m.ownerUid)===String(ownerUid)&&memorySourceTime(m.createdAt)<=atTime;}).toArray()
        moments.sort(function(a, b) { return (b.createdAt || 0) - (a.createdAt || 0) })
        moments.slice(0, 3).forEach(function(m) {
          var time = m.createdAt ? formatRelativeTime(memorySourceTime(m.createdAt),atTime) : '最近'
          recentActivity.push('【朋友圈｜' + time + '】' + (m.text || m.content || '').slice(0, 100))
        })
      }
    } catch(e) {}

    if (recentActivity.length) {
      result += '\n\n【近期动态（未总结）】\n' + recentActivity.join('\n')
    }

    // 追加结构化事件日志（独立记录时间）
    var eventCtx = getStructuredEventContext(charId, ownerUid, atTime)
    if (eventCtx) result += eventCtx
    if(window.WanWanMemory.getConversationProgress) result += '\n'+await window.WanWanMemory.getConversationProgress(charId,ownerUid,atTime)

    if (String(window._wechatUid || '') !== String(ownerUid)) throw new Error('记忆读取期间账号已切换')
    return result
  }

  async function getMemoryContext(chatId, charId, ownerUid, recentMessages, options) {
    var base = await getMemoryContextBase(chatId, charId, ownerUid, recentMessages, options)
    if (ownerUid && charId && options?.includeStoryContinuity && window.MemoryChronology && (await getSettings(chatId)).enabled) base=[base,await window.MemoryChronology.continuity(db,charId,ownerUid,options||{})].filter(Boolean).join('\n\n')
    if (!window.ShiliIntegration || !ownerUid || !charId) return base
    var contextOptions = Object.assign({}, options || {})
    if (chatId && db.config) { var tz = (await db.config.get('chatTimezone_' + chatId))?.value; if (tz?.enabled) contextOptions.timeZone = tz.userTimezone || tz.charTimezone }
    var linked = await window.ShiliIntegration.getContext(db, ownerUid, charId, contextOptions)
    return [linked, base].filter(Boolean).join('\n\n')
  }

  function formatMemoryDateTime(ts) {
    if (!isValidTimestamp(ts)) return '未知时间'
    var d = new Date(Number(ts))
    if (isNaN(d.getTime())) return '未知时间'
    return d.toLocaleString('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    })
  }

  // 相对时间（让AI知道这是多久前的事）
  // 时间段格式：2026年9月12日下午3:14
  function formatTimePeriod(ts) {
    if (!isValidTimestamp(ts)) return '未知时间'
    var d = new Date(Number(ts))
    if (isNaN(d.getTime())) return '未知时间'
    var h = d.getHours()
    var period = h < 6 ? '凌晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : h < 22 ? '晚上' : '深夜'
    var min = d.getMinutes()
    var h12 = h % 12 || 12
    return d.getFullYear() + '年' + (d.getMonth()+1) + '月' + d.getDate() + '日' + period + h12 + '点' + ((min < 10 ? '0' : '') + min + '分')
  }

  function formatRelativeTime(ts, referenceTime) {
    if (!isValidTimestamp(ts)) return ''
    var diff = (referenceTime == null ? (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()) : referenceTime) - Number(ts)
    if (diff < 0) return '晚于当前参考时刻（不是刚刚发生）'
    var mins = Math.floor(diff / 60000)
    if (mins < 1) return '刚刚'
    if (mins < 60) return mins + '分钟前'
    var hours = Math.floor(mins / 60)
    if (hours < 24) return hours + '小时前'
    var days = Math.floor(hours / 24)
    if (days < 30) return days + '天前'
    var months = Math.floor(days / 30)
    return months + '个月前'
  }

  async function listMemories(filter) {
    filter = filter || {}
    var ownerUid = filter.ownerUid ? parseInt(filter.ownerUid, 10) : 0
    var charId = filter.charId ? parseInt(filter.charId, 10) : 0
    var chatId = filter.chatId ? parseInt(filter.chatId, 10) : 0
    var rows = await db.memories.toArray()
    return rows.filter(function(m) {
      if (ownerUid && parseInt(m.ownerUid, 10) !== ownerUid) return false
      if (charId && parseInt(m.charId, 10) !== charId) return false
      if (chatId && parseInt(m.chatId, 10) !== chatId) return false
      if (filter.status && m.status !== filter.status) return false
      if (filter.q) {
        var q = String(filter.q).toLowerCase()
        var hay = [m.title, m.content, (m.keywords || []).join(' ')].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    }).sort(function(a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0) })
  }

  async function openEditor(memory, page, identity) {
    var isNew = !memory
    var m = memory || {
      title: '', content: '', keywords: [], valence: 0, arousal: 0.3, importance: 5,
      status: 'active', sourceType: 'wechat', sourceAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
      realCreatedAt: Date.now(),
      decayPercent: 80, isLongTerm: false, injectionLayer: 2,
      participants: [], lastRecalledAt: null
    }
    var overlay = document.createElement('div')
    overlay.className = 'sheet-overlay'
    var modal = document.createElement('div')
    modal.className = 'center-modal memory-edit-modal'
    modal.innerHTML = `
      <div class="sheet-title">${isNew ? '新增记忆' : '编辑记忆'}</div>
      <div class="memory-edit-form">
        <input class="input-field" id="mem-edit-title" placeholder="标题" value="${esc(m.title)}">
        <textarea class="input-field" id="mem-edit-content" placeholder="内容，">${esc(m.content)}</textarea>
        <input class="input-field" id="mem-edit-keywords" placeholder="关键词，用逗号分隔" value="${esc((m.keywords || []).join(','))}">

        <div class="memory-edit-field">
          <span class="mem-pill-label">来源</span>
          <div class="mem-pill-group" id="mem-pills-source">
            ${Object.keys(SOURCE_TYPE_LABEL).map(function(k) {
              return '<span class="mem-pill' + (m.sourceType === k ? ' active' : '') + '" data-val="' + k + '">' + SOURCE_TYPE_LABEL[k] + '</span>'
            }).join('')}
          </div>
        </div>

        <div class="memory-edit-field">
          <span class="mem-pill-label">注入层级</span>
          <div class="mem-pill-group" id="mem-pills-layer">
            ${[1,2,3,4].map(function(l) {
              return '<span class="mem-pill' + ((m.injectionLayer || 2) === l ? ' active' : '') + '" data-val="' + l + '">' + LAYER_LABEL[l] + '</span>'
            }).join('')}
          </div>
        </div>

        <div class="memory-edit-field">
          <span class="mem-pill-label">情绪方向</span>
          <div class="mem-pill-group" id="mem-pills-valence">
            ${[['-1','很消极'],['-0.5','消极'],['0','中性'],['0.5','积极'],['1','很积极']].map(function(v) {
              var cur = m.valence || 0
              var isActive = Math.abs(cur - parseFloat(v[0])) < 0.3
              return '<span class="mem-pill' + (isActive ? ' active' : '') + '" data-val="' + v[0] + '">' + v[1] + '</span>'
            }).join('')}
          </div>
        </div>

        <div class="memory-edit-field">
          <span class="mem-pill-label">情绪强度</span>
          <div class="mem-pill-group" id="mem-pills-arousal">
            ${[['0.1','平静'],['0.3','轻微'],['0.5','中等'],['0.7','强烈'],['0.9','非常强烈']].map(function(v) {
              var cur = m.arousal || 0.3
              var isActive = Math.abs(cur - parseFloat(v[0])) < 0.2
              return '<span class="mem-pill' + (isActive ? ' active' : '') + '" data-val="' + v[0] + '">' + v[1] + '</span>'
            }).join('')}
          </div>
        </div>

        <div class="memory-edit-field">
          <span class="mem-pill-label">重要程度</span>
          <div class="mem-pill-group" id="mem-pills-importance">
            ${[['2','不重要'],['4','一般'],['6','重要'],['8','非常重要'],['10','至关重要']].map(function(v) {
              var cur = m.importance || 5
              var isActive = Math.abs(cur - parseInt(v[0])) <= 1
              return '<span class="mem-pill' + (isActive ? ' active' : '') + '" data-val="' + v[0] + '">' + v[1] + '</span>'
            }).join('')}
          </div>
        </div>

        <div class="memory-edit-field">
          <span class="mem-pill-label">衰减起始</span>
          <div class="mem-pill-group" id="mem-pills-decay">
            ${[['80','80%'],['60','60%'],['40','40%'],['20','20%'],['0','0%']].map(function(v) {
              var cur = m.decayPercent != null ? m.decayPercent : 80
              var isActive = Math.abs(cur - parseInt(v[0])) <= 5
              return '<span class="mem-pill' + (isActive ? ' active' : '') + '" data-val="' + v[0] + '">' + v[1] + '</span>'
            }).join('')}
          </div>
        </div>

        <div class="memory-edit-field">
          <span class="mem-pill-label">状态</span>
          <div class="mem-pill-group" id="mem-pills-status">
            ${['active','sleeping','archived'].map(function(s) {
              return '<span class="mem-pill' + (m.status === s ? ' active' : '') + '" data-val="' + s + '">' + STATUS_LABEL[s] + '</span>'
            }).join('')}
          </div>
        </div>

        <div class="memory-edit-row">
          <div>
            <div class="memory-edit-row-label">长期记忆</div>
            <div class="memory-edit-row-desc">锁定100%，永不衰减</div>
          </div>
          <div class="mem-toggle${m.isLongTerm ? ' on' : ''}" id="mem-edit-longterm-toggle"></div>
        </div>

        <div class="memory-edit-field">
          <span class="mem-pill-label">参与人物</span>
          <div class="memory-participant-list" id="mem-edit-participants"></div>
        </div>
      </div>
      <div class="sheet-actions">
        <button class="btn-pill btn-full" id="mem-edit-save">保存</button>
        <button class="btn-ghost btn-full" id="mem-edit-cancel">取消</button>
      </div>`
    document.getElementById('app').appendChild(overlay)
    document.getElementById('app').appendChild(modal)
    requestAnimationFrame(function() { overlay.classList.add('show'); modal.classList.add('show') })

    // Pill按钮点击事件（单选）
    function bindPillGroup(groupId) {
      var group = modal.querySelector('#' + groupId)
      if (!group) return
      group.addEventListener('click', function(e) {
        var pill = e.target.closest('.mem-pill')
        if (!pill) return
        group.querySelectorAll('.mem-pill').forEach(function(p) { p.classList.remove('active') })
        pill.classList.add('active')
      })
    }
    ;['mem-pills-source','mem-pills-layer','mem-pills-valence','mem-pills-arousal',
      'mem-pills-importance','mem-pills-decay','mem-pills-status'].forEach(bindPillGroup)

    // 开关点击
    var toggleEl = modal.querySelector('#mem-edit-longterm-toggle')
    if (toggleEl) {
      toggleEl.addEventListener('click', function() { toggleEl.classList.toggle('on') })
    }

    // 读取pill选中值
    function getPillVal(groupId, fallback) {
      var active = modal.querySelector('#' + groupId + ' .mem-pill.active')
      return active ? active.dataset.val : fallback
    }

    // 加载参与人物列表
    var participantContainer = modal.querySelector('#mem-edit-participants')
    var selectedParticipants = Array.isArray(m.participants) ? m.participants.map(String) : []
    if (participantContainer && db.characters) {
      db.characters.where('type').equals('char').toArray().then(function(chars) {
        if (!chars.length) { participantContainer.innerHTML = '<span style="font-size:12px;color:var(--c-hint)">暂无角色</span>'; return }
        participantContainer.innerHTML = chars.map(function(c) {
          var checked = selectedParticipants.indexOf(String(c.id)) !== -1 ? 'checked' : ''
          var name = c.nick || c.name || '未知'
          return '<label class="memory-participant-item"><input type="checkbox" class="memory-participant-cb" data-id="' + c.id + '"' + checked + '><span>' + esc(name) + '</span></label>'
        }).join('')
      })
    }

    var close = function() {
      overlay.classList.remove('show'); modal.classList.remove('show')
      setTimeout(function() { overlay.remove(); modal.remove() }, 200)
    }
    overlay.addEventListener('click', close)
    modal.querySelector('#mem-edit-cancel').addEventListener('click', close)
    modal.querySelector('#mem-edit-save').addEventListener('click', async function() {
      var patch = {
        title: modal.querySelector('#mem-edit-title').value.trim().slice(0, 30) || '未命名记忆',
        content: modal.querySelector('#mem-edit-content').value.trim().slice(0, 5000),
        keywords: modal.querySelector('#mem-edit-keywords').value.split(/[,，]/).map(function(k) { return k.trim() }).filter(Boolean),
        valence: parseFloat(getPillVal('mem-pills-valence', '0')) || 0,
        arousal: parseFloat(getPillVal('mem-pills-arousal', '0.3')) || 0.3,
        importance: parseInt(getPillVal('mem-pills-importance', '5')) || 5,
        sourceAt: m.sourceAt || (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()),
        sourceType: getPillVal('mem-pills-source', 'wechat'),
        status: getPillVal('mem-pills-status', 'active'),
        decayPercent: clamp(Number(getPillVal('mem-pills-decay', '80')),0,100,80),
        isLongTerm: toggleEl ? toggleEl.classList.contains('on') : false,
        injectionLayer: parseInt(getPillVal('mem-pills-layer', '2')) || 2,
        participants: (function() {
          var selected = []
          modal.querySelectorAll('.memory-participant-cb:checked').forEach(function(cb) { selected.push(parseInt(cb.dataset.id)) })
          return selected
        })(),
        updatedAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
      }
      if (!patch.content) { window.toast && window.toast('请填写内容'); return }
      if (m.id) {
        await db.memories.update(m.id, patch)
      } else {
        var now = (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
        await db.memories.add(Object.assign({
          ownerUid: identity.ownerUid,
          charId: identity.charId,
          chatId: identity.chatId,
          embedding: null,
          sourceMsgStartId: null,
          sourceMsgEndId: null,
          createdAt: now,
          lastAccessedAt: null,
          accessCount: 0
        }, patch))
      }
        syncToImprintMemory(Object.assign({ createdAt: now }, patch))
      close()
      await renderMemoryPage(page)
    })
  }

  async function buildNameMaps() {
    var chars = await db.characters.toArray()
    var map = {}
    chars.forEach(function(c) { map[c.id] = c })
    return map
  }

  function getUserAccountAtText(user) {
    var account = user && user.identity && user.identity.account
    return account ? '@' + account : '@未设置微信号'
  }

  async function getMemoryUsers(chars, allRows) {
    var users = Object.values(chars).filter(function(c) { return c.type === 'user' })
    var latestByOwner = {}
    allRows.forEach(function(m) {
      if (!m.ownerUid) return
      latestByOwner[m.ownerUid] = Math.max(latestByOwner[m.ownerUid] || 0, m.updatedAt || m.createdAt || 0)
    })
    var enriched = []
    for (var i = 0; i < users.length; i++) {
      var profile = await getMemorySelfProfile(users[i].id)
      enriched.push(Object.assign({}, users[i], {
        _memoryAvatar: profile.avatar || users[i].avatar || '',
        _memoryLatestAt: latestByOwner[users[i].id] || 0,
        _memoryCount: allRows.filter(function(m) { return parseInt(m.ownerUid, 10) === users[i].id }).length
      }))
    }
    return enriched.sort(function(a, b) {
      return (b._memoryLatestAt || 0) - (a._memoryLatestAt || 0) ||
        getCharName(a).localeCompare(getCharName(b), 'zh-CN')
    })
  }

  async function getMemoryRoleItems(ownerUid, chars, ownerRows) {
    var user = chars[ownerUid]
    var profile = await getMemorySelfProfile(ownerUid)
    var selfName = getCharName(user, '我')
    var items = [{
      type: 'self',
      name: 'Memories',
      fallbackName: selfName,
      avatar: profile.avatar || getCharAvatar(user),
      time: ownerRows.reduce(function(max, m) { return Math.max(max, m.updatedAt || m.createdAt || 0) }, 0),
      count: ownerRows.length
    }]
    var latestByChar = {}
    var countByChar = {}
    ownerRows.forEach(function(m) {
      if (!m.charId) return
      latestByChar[m.charId] = Math.max(latestByChar[m.charId] || 0, m.updatedAt || m.createdAt || 0)
      countByChar[m.charId] = (countByChar[m.charId] || 0) + 1
    })
    var chatTimeByChar = {}
    var chats = (await db.chats.toArray()).filter(function(chat) {
      return parseInt(chat.ownerUid, 10) === parseInt(ownerUid, 10)
    })
    for (var c = 0; c < chats.length; c++) {
      var chat = chats[c]
      var lastMsg = await db.messages.where('chatId').equals(chat.id).last()
      if (!lastMsg) continue
      var cid = parseInt(chat.charId, 10)
      if (!cid) continue
      chatTimeByChar[cid] = Math.max(chatTimeByChar[cid] || 0, lastMsg.createdAt || chat.createdAt || 0)
    }
    var charIds = Array.from(new Set(Object.keys(chatTimeByChar).concat(Object.keys(latestByChar))
      .map(function(id) { return parseInt(id, 10) })
      .filter(Boolean)))
    for (var i = 0; i < charIds.length; i++) {
      var base = chars[charIds[i]]
      if (!base || base.type === 'user') continue
      var display = base
      if (window.getWechatDisplayCharacter) {
        try { display = await window.getWechatDisplayCharacter(charIds[i], ownerUid) || base }
        catch (e) { display = base }
      } else if (window.getWechatProfile) {
        try {
          var wxProfile = await window.getWechatProfile(ownerUid, charIds[i])
          display = Object.assign({}, base, {
            wechatName: (wxProfile.remark || '').trim() || base.nick || base.name,
            wechatAvatar: wxProfile.avatar || base.avatar || ''
          })
        } catch (e) {}
      }
      items.push({
        type: 'role',
        charId: charIds[i],
        name: getCharName(display),
        fallbackName: base.nick || base.name || '',
        avatar: getCharAvatar(display),
        time: latestByChar[charIds[i]] || chatTimeByChar[charIds[i]] || 0,
        count: countByChar[charIds[i]] || 0
      })
    }
    return items.sort(function(a, b) {
      if (a.type === 'self') return -1
      if (b.type === 'self') return 1
      return (b.time || 0) - (a.time || 0) || a.name.localeCompare(b.name, 'zh-CN')
    })
  }

  async function renderAccountPicker(page) {
    var chars = await buildNameMaps()
    var allRows = await db.memories.toArray()
    var users = await getMemoryUsers(chars, allRows)
    var memoryApi = window.loadMemoryApiConfig ? await window.loadMemoryApiConfig() : null
    page.querySelector('.header-title').textContent = 'Memories'
    page.querySelector('#memory-content').innerHTML = `
      <div class="memory-account-hero">
        <div class="memory-account-title">选择登录账号</div>
        <div class="memory-account-sub">选择账号查看记忆长廊</div>
      </div>
      <div class="memory-account-list">
        ${users.length ? users.map(buildMemoryAccountHTML).join('') : '<div class="memory-empty">暂无可登录的微信账号</div>'}
      </div>
      <div class="memory-panel memory-api-status-panel">
        <div>
          <div class="memory-panel-title">记忆设置</div>
          <div class="memory-panel-sub">总结 API：${esc(getMemoryApiStatusText(memoryApi))}</div>
        </div>
        <button class="btn-ghost btn-sm" id="btn-memory-api-config-empty" type="button">配置</button>
      </div>`
    page.querySelector('#btn-memory-api-config-empty')?.addEventListener('click', function() {
      openMemoryApiConfigPage(page)
    })
    page.querySelectorAll('.memory-account-row').forEach(function(row, index) {
      row.addEventListener('click', async function() {
        const ownerUid = users[index]?.id
        if (ownerUid == null || page._choosingMemoryOwner) return
        page._choosingMemoryOwner = true
        row.disabled = true
        try {
          if (window.selectLocalPhoneIdentity) {
            const owner = await window.selectLocalPhoneIdentity(ownerUid, () => page.isConnected)
            if (!page.isConnected || !owner) return
          }
          page._memoryState = { ownerUid, charId: 0, status: '', q: '' }
          await renderMemoryPage(page)
        } catch (error) {
          window.toast?.(error.message || '无法打开这个账号的记忆')
        } finally {
          page._choosingMemoryOwner = false
          row.disabled = false
        }
      })
    })
  }

  function buildMemoryAccountHTML(user) {
    var name = getCharName(user, '微信用户')
    var countText = (user._memoryCount || 0) + ' 条记忆'
    var latestText = user._memoryLatestAt ? '最近总结 ' + formatTime(user._memoryLatestAt) : '暂无总结'
    return `
      <button class="memory-account-row" type="button" data-owner-uid="${user.id}">
        ${buildRoundAvatar(user._memoryAvatar, name, 'memory-account-avatar')}
        <span class="memory-account-info">
          <span class="memory-account-name">${esc(name)}</span>
          <span class="memory-account-id">${esc(getUserAccountAtText(user))}</span>
        </span>
        <span class="memory-account-meta">
          <span>${esc(countText)}</span>
          <small>${esc(latestText)}</small>
        </span>
        <i class="fa fa-angle-right"></i>
      </button>`
  }

  function buildMemoryStoryRail(items, activeCharId) {
    return `
      <div class="memory-story-rail" id="memory-story-rail">
        ${items.map(function(item) {
          var isSelf = item.type === 'self'
          var active = isSelf ? !activeCharId : activeCharId === item.charId
          var name = item.name || item.fallbackName || ''
          return `
            <button class="memory-story-item${isSelf ? ' is-self' : ''}${active ? ' active' : ''}" type="button" data-type="${item.type}" data-char-id="${item.charId || ''}">
              <span class="memory-story-avatar-shell">
                ${buildRoundAvatar(item.avatar, item.fallbackName || name, 'memory-story-avatar')}
                ${isSelf ? '<span class="memory-story-add"><i class="fa fa-plus"></i></span>' : ''}
              </span>
              <span class="memory-story-name">${esc(name)}</span>
            </button>`
        }).join('')}
      </div>`
  }

  async function renderMemoryPage(page) {
    if (!page) return
    var state = page._memoryState || {}
    if (!state.ownerUid) return renderAccountPicker(page)
    var chars = await buildNameMaps()
    var rows = await listMemories(state)
    var allRows = await db.memories.toArray()
    var ownerRows = allRows.filter(function(m) { return parseInt(m.ownerUid, 10) === parseInt(state.ownerUid, 10) })
    var statRows = ownerRows.filter(function(m) {
      return !state.charId || parseInt(m.charId, 10) === parseInt(state.charId, 10)
    })
    var roleItems = await getMemoryRoleItems(state.ownerUid, chars, ownerRows)
    page._refreshMemory=()=>renderMemoryPage(page);
    var journalEntries=window.MemoryJournal?await window.MemoryJournal.entries(state.ownerUid):''
    rows=rows.filter(function(m){return m.status==='archived'||getDecayPercent(m)>0})
    var owner = chars[state.ownerUid]
    var status = (await db.config.get('memoryEmbeddingStatus'))?.value || null
    var lastSummary = (await db.config.get('memoryLastSummaryAt:' + state.ownerUid))?.value || ''
    var memoryApi = window.loadMemoryApiConfig ? await window.loadMemoryApiConfig() : null
    var embeddingText = !status ? '未测试' : (status.ok ? '可用' : '不可用')
    var activeRole = state.charId ? chars[state.charId] : null
    var listTitle = activeRole ? getCharName(activeRole) + '的回忆' : '全部回忆'
    var roleSubtitle = (await db.config.get('memoryRoleSubtitle'))?.value || ROLE_SUBTITLE_DEFAULT
    // 加载失败的总结记录
    var failedRuns = await getFailedRuns(state.ownerUid, state.charId)
    var subtitleHtml = activeRole
      ? `<button class="memory-corridor-subtitle memory-role-subtitle" id="btn-memory-role-subtitle" type="button">${esc(roleSubtitle)}</button>`
      : `<div class="memory-corridor-subtitle">${esc(getUserAccountAtText(owner))}</div>`
    page.querySelector('.header-title').textContent = '记忆长廊'
    page.querySelector('#memory-content').innerHTML = `
      ${buildMemoryStoryRail(roleItems, state.charId)}
      ${journalEntries}
      <div class="memory-corridor-head">
        <div>
          <div class="memory-corridor-title">${esc(listTitle)}</div>
          ${subtitleHtml}
        </div>
        ${activeRole ? '' : '<button class="btn-ghost btn-sm memory-switch-owner-btn" id="btn-memory-switch-owner">切换账号</button>'}
      </div>
      <div class="memory-overview">
        ${buildMemoryStats(statRows)}
      </div>
      <div class="memory-panel">
        <div class="memory-panel-head">
          <div>
            <div class="memory-panel-title">搜索与状态</div>
            <div class="memory-panel-sub">向量状态：${esc(embeddingText)} · 最近总结：${esc(formatTime(lastSummary))}</div>
          </div>
          <button class="btn-ghost btn-sm" id="btn-memory-test-embedding">测试向量</button>
        </div>
        <div class="memory-filter-grid memory-filter-grid-compact">
          <select class="input-field" id="memory-filter-status">
            <option value="">全部状态</option>
            ${['active','sleeping','archived'].map(function(s) { return `<option value="${s}" ${state.status === s ? 'selected' : ''}>${STATUS_LABEL[s]}</option>` }).join('')}
          </select>
          <input class="input-field" id="memory-filter-q" placeholder="搜索记忆" value="${esc(state.q || '')}">
        </div>
      </div>
      <div class="memory-panel">
        <div class="memory-panel-head">
          <div class="memory-panel-title">记忆列表</div>
          <div class="memory-panel-actions">
            <span class="memory-panel-sub">${rows.length} 条</span>
            ${activeRole ? '<button class="btn-ghost btn-sm" id="btn-memory-add" type="button"><i class="fa fa-plus"></i> 新增记忆</button>' : ''}
          </div>
        </div>
        <div class="memory-list">
          ${rows.length ? rows.map(function(m) { return buildMemoryCard(m, chars) }).join('') : '<div class="memory-empty">暂无记忆</div>'}
        </div>
      </div>
      ${failedRuns.length ? buildFailedRunsSection(failedRuns) : ''}
      <div class="memory-panel memory-api-status-panel">
        <div>
          <div class="memory-panel-title">记忆设置</div>
          <div class="memory-panel-sub">总结 API：${esc(getMemoryApiStatusText(memoryApi))}</div>
          <div class="memory-panel-sub">每个聊天可在聊天设置中单独调整总结阈值和读取数量。</div>
        </div>
        <button class="btn-ghost btn-sm" id="btn-memory-api-config" type="button">配置</button>
      </div>`
    bindPageEvents(page)
    page.querySelectorAll('[data-memory-journal]').forEach(function(b){b.onclick=function(){window.MemoryJournal.show(b.dataset.memoryJournal,state.ownerUid).catch(function(e){window.toast(e.message)})}})
  }

  // 构建失败总结区域
  function buildFailedRunsSection(runs) {
    var sourceLabels = { wechat: '微信', x: 'X', sms: '短信', offlineMeet: '线下', ensemble: '群像', moments: '朋友圈' }
    return `
      <div class="memory-panel memory-failed-panel">
        <div class="memory-panel-head">
          <div class="memory-panel-title" style="color:#e88070"><i class="fa-solid fa-triangle-exclamation"></i> 总结失败</div>
          <span class="memory-panel-sub">${runs.length} 条待处理</span>
        </div>
        <div class="memory-failed-list">
          ${runs.map(function(run) {
            var sourceLabel = sourceLabels[run.sourceType] || '未知'
            var timeStr = formatTime(run.createdAt)
            var msgCount = run.messageCount || 0
            return `<div class="memory-failed-card" data-run-id="${run.id}">
              <div class="memory-failed-header">
                <span class="memory-source-badge is-${run.sourceType || 'wechat'}">${esc(sourceLabel)}</span>
                <span class="memory-failed-time">${esc(timeStr)}</span>
                <span class="memory-failed-count">${msgCount} 条消息</span>
              </div>
              <div class="memory-failed-reason">${esc(run.failReason || '未知错误')}</div>
              <div class="memory-failed-actions">
                <button class="btn-ghost btn-sm memory-failed-view-btn" data-run-id="${run.id}"><i class="fa-solid fa-eye"></i> 查看原文</button>
                <button class="btn-ghost btn-sm memory-failed-retry-btn" data-run-id="${run.id}"><i class="fa-solid fa-rotate-right"></i> 重新总结</button>
              </div>
            </div>`
          }).join('')}
        </div>
      </div>`
  }

  function buildMemoryStats(rows) {
    rows = rows || []
    var items = [
      { label: 'TOTAL', value: rows.length },
      { label: 'ACTIVE', value: rows.filter(function(m) { return m.status === 'active' }).length },
      { label: 'SLEEP', value: rows.filter(function(m) { return m.status === 'sleeping' }).length }
    ]
    return items.map(function(item) {
      return `<div class="memory-metric"><strong>${esc(item.value)}</strong><span>${esc(item.label)}</span></div>`
    }).join('')
  }

  function buildMemoryCard(m, chars) {
    var owner = chars[m.ownerUid]
    var role = chars[m.charId]
    var decay = getDecayPercent(m)
    var isMeet = m.sourceType ? m.sourceType === 'offlineMeet' : !!m.sourceSessionId
    var sourceLabel = SOURCE_TYPE_LABEL[m.sourceType] || (isMeet ? '见面' : '微信')
    var sourceClass = 'is-' + (m.sourceType || 'wechat')
    var layerLabel = LAYER_LABEL[m.injectionLayer] || '第二层'
    var isLongTerm = !!m.isLongTerm
    // 衰减进度条颜色：绿(>60) → 黄(30-60) → 红(<30)
    var barColor = decay > 60 ? '#70c880' : (decay > 30 ? '#e8c070' : '#e88070')
    var recallText = m.lastRecalledAt ? formatRecallTime(m.lastRecalledAt) : '从未回忆'
    return `
      <div class="memory-card" data-id="${m.id}">
        <div class="memory-card-top">
          <div>
            <div class="memory-title-row">
              <div class="memory-title">${esc(m.title)}</div>
              <span class="memory-source-badge ${sourceClass}">${esc(sourceLabel)}</span>
              <span class="memory-layer-badge">${esc(layerLabel)}</span>
              ${isLongTerm ? '<span class="memory-longterm-badge" title="长期记忆"><i class="fa-solid fa-lock"></i></span>' : ''}
            </div>
            <div class="memory-meta">${esc(owner?.nick || owner?.name || '未知账号')} · ${esc(role?.nick || role?.name || '未知角色')} · ${STATUS_LABEL[m.status] || m.status}</div>
          </div>
        </div>
        <div class="memory-decay-bar">
          <div class="memory-decay-fill" style="width:${decay}%;background:${barColor}"></div>
          <span class="memory-decay-text">${isLongTerm ? '长期100%' : decay + '%'}</span>
        </div>
        <div class="memory-content-text">${esc(window.MemoryJournal?window.MemoryJournal.withoutPending(m.content):m.content)}</div>
        ${m.chronology?.events?.length ? '<details class="memory-date-evidence"><summary>事件日期与原文依据</summary>'+m.chronology.events.map(function(e){return '<p><strong>'+esc(e.occurredOn||'发生日期未知')+'</strong> · '+(e.kind==='plan'?'计划或约定':'原文所述')+'<br>'+esc(String(e.quote||'').slice(0,500))+'</p>'}).join('')+'</details>' : '<p class="memory-meta">事件发生日期尚未逐项核对，不能用总结或回忆日期代替。</p>'}

        <div class="memory-tags">
          <span>重要度 ${esc(m.importance || 5)}</span>
          <span>原文记录/提及时间 ${esc(isValidTimestamp(m.sourceAt) ? formatMemoryDateTime(m.sourceAt) : '未知')}</span>
          <span>上次回忆 ${esc(recallText)}</span>
        </div>
        ${(m.keywords && m.keywords.length) ? '<div class="memory-keywords">' + m.keywords.map(function(k) { return '<span class="memory-keyword-tag">' + esc(k) + '</span>' }).join('') + '</div>' : ''}
        <div class="memory-source-actions">
          <button class="memory-link-btn" data-action="viewOriginal"><i class="fa-solid fa-file-lines"></i> 查看原文</button>
          <button class="memory-link-btn" data-action="resummarize"><i class="fa-solid fa-rotate-right"></i> 重新总结</button>
        </div>
        <div class="memory-actions">
          <button class="btn-ghost btn-sm" data-action="edit">编辑</button>
          <button class="btn-ghost btn-sm" data-action="recall">回忆</button>
          <button class="btn-ghost btn-sm" data-action="toggle">${m.status === 'archived' ? '恢复' : '归档'}</button>
          <button class="btn-ghost btn-sm btn-text-danger" data-action="delete">删除</button>
        </div>
      </div>`
  }

  function formatRecallTime(ts) {
    if (!ts) return '从未'
    var now = (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
    var diff = now - ts
    if (diff < 600000) return '刚刚想起来' // 10分钟内
    return formatMemoryDateTime(ts) + '想起来'
  }

  function bindPageEvents(page) {
    page.querySelector('#btn-memory-api-config')?.addEventListener('click', function() {
      openMemoryApiConfigPage(page)
    })
    page.querySelector('#btn-memory-switch-owner')?.addEventListener('click', function() {
      page._memoryState = {}
      renderAccountPicker(page)
    })
    page.querySelector('#btn-memory-role-subtitle')?.addEventListener('click', async function() {
      var current = (await db.config.get('memoryRoleSubtitle'))?.value || ROLE_SUBTITLE_DEFAULT
      var next = prompt('修改角色回忆文案', current)
      if (next == null) return
      next = next.trim().slice(0, 30) || ROLE_SUBTITLE_DEFAULT
      await db.config.put({ key: 'memoryRoleSubtitle', value: next })
      await renderMemoryPage(page)
    })
    page.querySelectorAll('.memory-story-item').forEach(function(item) {
      item.addEventListener('click', function() {
        delete page._memoryState.chatId
        if (item.dataset.type === 'self') page._memoryState.charId = 0
        else page._memoryState.charId = parseInt(item.dataset.charId, 10) || 0
        renderMemoryPage(page)
      })
    })
    page.querySelector('#btn-memory-test-embedding')?.addEventListener('click', async function() {
      await testEmbedding()
      await renderMemoryPage(page)
    })
    page.querySelector('#btn-memory-add')?.addEventListener('click', async function() {
      var state = page._memoryState || {}
      if (!state.ownerUid || !state.charId) return
      var chat = await db.chats.where('[ownerUid+charId]').equals([state.ownerUid, state.charId]).first()
      if (!chat) { window.toast && window.toast('未找到对应聊天，无法新增记忆'); return }
      await openEditor(null, page, { ownerUid: state.ownerUid, charId: state.charId, chatId: chat.id })
    })
    ;['status'].forEach(function(k) {
      page.querySelector('#memory-filter-' + k)?.addEventListener('change', function(e) {
        var key = 'status'
        var value = e.target.value
        page._memoryState[key] = value
        renderMemoryPage(page)
      })
    })
    page.querySelector('#memory-filter-q')?.addEventListener('input', function(e) {
      clearTimeout(page._memorySearchTimer)
      page._memorySearchTimer = setTimeout(function() {
        page._memoryState.q = e.target.value.trim()
        renderMemoryPage(page)
      }, 200)
    })
    page.querySelectorAll('.memory-card').forEach(function(card) {
      card.querySelectorAll('[data-action]').forEach(function(btn) {
        btn.addEventListener('click', async function() {
          var id = parseInt(card.dataset.id, 10)
          var m = await db.memories.get(id)
          if (!m) return
          var action = btn.dataset.action
          if (action === 'viewOriginal') { await showMemoryOriginal(m.id); return }
          if (action === 'resummarize') {
            btn.disabled = true
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>'
            try {
              var result = await resummarizeMemory(m.id)
              if (result && result.ok) await renderMemoryPage(page)
              else { btn.disabled=false; btn.textContent='重新总结' }
            } catch(e) { window.toast && window.toast(e.message || '重新总结失败'); btn.disabled=false; btn.textContent='重新总结' }
            return
          }
          if (action === 'edit') return openEditor(m, page)
          if (action === 'recall') {
            // 回忆：将衰减恢复到80%，更新上次回忆时间
            await db.memories.update(id, { decayPercent: 80, lastRecalledAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()), status: m.status === 'sleeping' ? 'active' : m.status, updatedAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()) })
            window.toast && window.toast('已回忆，记忆恢复到80%')
          }
          if (action === 'toggle') await db.memories.update(id, { status: m.status === 'archived' ? 'active' : 'archived', updatedAt: (window.TimeWorld ? window.TimeWorld.getNow() : Date.now()) })
          if (action === 'delete') await db.memories.delete(id)
          await renderMemoryPage(page)
        })
      })
    })
    // 失败总结按钮事件
    page.querySelectorAll('.memory-failed-view-btn').forEach(function(btn) {
      btn.addEventListener('click', async function() {
        var runId = parseInt(btn.dataset.runId, 10)
        var run = await db.memoryRuns.get(runId)
        if (!run || !run.originalText) { window.toast && window.toast('找不到原始记录'); return }
        showOriginalTextModal(run)
      })
    })
    page.querySelectorAll('.memory-failed-retry-btn').forEach(function(btn) {
      btn.addEventListener('click', async function() {
        var runId = parseInt(btn.dataset.runId, 10)
        btn.disabled = true
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 总结中...'
        var result = await retrySummary(runId)
        await renderMemoryPage(page)
      })
    })
  }

  // All source actions share this resolver. Message IDs belong to a source table,
  // not to the whole phone; overlapping ranges are never evidence of provenance.
  function sourceKind(row) {
    if (row.sourceType) return row.sourceType
    if (row.sourceSessionId) return /^ens/.test(String(row.sourceSessionId)) ? 'ensemble' : 'offlineMeet'
    if (row.mode === 'meet') return 'offlineMeet'
    return row.chatId != null && (row.fromMsgId != null || row.sourceMsgStartId != null) ? 'wechat' : ''
  }
  function sameSourceScope(memory, run) {
    if (!memory || !run || memory.ownerUid == null || memory.charId == null) return false
    if (String(memory.ownerUid) !== String(run.ownerUid) || String(memory.charId) !== String(run.charId)) return false
    if (!sourceKind(memory) || sourceKind(memory) !== sourceKind(run)) return false
    if (memory.chatId != null && String(memory.chatId) !== String(run.chatId)) return false
    if (memory.sourceSessionId && String(memory.sourceSessionId) !== String(run.sourceSessionId || '')) return false
    if (memory.sourceKey && run.sourceKey && memory.sourceKey !== run.sourceKey) return false
    return true
  }
  async function resolveSourceRun(memoryOrId) {
    var memory = typeof memoryOrId === 'object' ? memoryOrId : await db.memories.get(Number(memoryOrId) || memoryOrId)
    if (!memory || String(memory.ownerUid) !== String(window._wechatUid)) throw Error('记忆不属于当前账号')
    var runs = await db.memoryRuns.toArray()
    if (String(memory.ownerUid) !== String(window._wechatUid)) throw Error('当前账号已切换')
    var scoped = runs.filter(function(run) { return run.originalText && sameSourceScope(memory, run) })
    var direct = scoped.filter(function(run) {
      if (memory.sourceRunId != null) return String(memory.sourceRunId) === String(run.id)
      if (memory.sourceKey) return memory.sourceKey === run.sourceKey
      return Array.isArray(run.memoryIds) && run.memoryIds.some(function(id) { return String(id) === String(memory.id) }) ||
        run.memoryId != null && String(run.memoryId) === String(memory.id)
    })
    // A broken explicit binding must not fall through to another experience.
    if ((memory.sourceRunId != null || memory.sourceKey) && !direct.length) return null
    var candidates = direct.length ? direct : scoped.filter(function(run) {
      if (memory.sourceSessionId) return String(memory.sourceSessionId) === String(run.sourceSessionId)
      if (run.sourceSessionId) return false
      return memory.sourceMsgStartId != null && memory.sourceMsgEndId != null &&
        String(memory.sourceMsgStartId) === String(run.fromMsgId) && String(memory.sourceMsgEndId) === String(run.toMsgId)
    })
    if (!candidates.length) return null
    // Identical retries of one source are equivalent; conflicting snapshots are ambiguous.
    var snapshots = new Set(candidates.map(function(r) { return JSON.stringify([sourceKind(r),r.chatId,r.sourceSessionId || '',r.fromMsgId,r.toMsgId,r.originalText]) }))
    if (snapshots.size !== 1) return null
    return candidates.sort(function(a,b) { return Number(b.updatedAt || b.createdAt || 0)-Number(a.updatedAt || a.createdAt || 0) })[0]
  }
  function newSourceKey(kind, ownerUid, charId, chatId, sessionId, from, to) {
    return JSON.stringify([kind,String(ownerUid),String(charId),String(chatId),String(sessionId || ''),String(from),String(to),Date.now(),Math.random()])
  }
  async function showRunOriginal(id) {
    var run=await db.memoryRuns.get(id)
    if(!run || String(run.ownerUid)!==String(window._wechatUid))throw Error('无法打开其他账号的原文')
    showOriginalTextModal(run,run.memoryIds?.[0]);return {ok:true}
  }
  async function showMemoryOriginal(memoryId) {
    var run = await resolveSourceRun(memoryId)
    if (!run) { window.toast && window.toast('无法唯一定位这段原文，请从对应软件的过往记录打开'); return {ok:false} }
    showOriginalTextModal(run, Number(memoryId) || memoryId)
    return {ok:true}
  }
  async function showSourceRecords() {
    var owner = window._wechatUid
    if (!owner) { window.toast && window.toast('请先登录微信'); return }
    var runs = (await db.memoryRuns.toArray()).filter(function(r) { return String(r.ownerUid) === String(owner) && r.originalText })
    if (String(owner) !== String(window._wechatUid)) throw Error('当前账号已切换')
    runs.sort(function(a,b) { return Number(b.createdAt)-Number(a.createdAt) })
    var page = document.createElement('div')
    page.id = 'memory-source-records-page'; page.className = 'full-page memory-page'
    page.innerHTML = '<div class="page-header"><button class="header-back" aria-label="返回"><i class="fa fa-angle-left"></i></button><span class="header-title">经历原始记录</span></div><div class="memory-scroll">' +
      (runs.map(function(r) { return '<button class="memory-source-record btn-ghost btn-full" data-run-id="' + esc(r.id) + '"><strong>' + esc(SOURCE_TYPE_LABEL[sourceKind(r)] || '记录') + ' · ' + esc(formatTime(r.sourceAt || r.createdAt)) + '</strong><span style="display:block;white-space:normal;margin-top:8px">' + esc(String(r.originalText).slice(0,90)) + '</span><small>查看本段全文 · 重新总结</small></button>' }).join('') || '<div class="cs-empty">还没有保存的原始记录</div>') + '</div>'
    page.querySelector('.header-back').addEventListener('click',function(){window.closePage(page.id)})
    page.querySelectorAll('[data-run-id]').forEach(function(button){button.addEventListener('click',async function(){
      if (String(owner) !== String(window._wechatUid)) {window.closePage(page.id);return}
      var run=await db.memoryRuns.get(Number(button.dataset.runId)||button.dataset.runId)
      if(run && String(run.ownerUid) === String(owner)) showOriginalTextModal(run)
    })})
    window.openPage(page)
  }

  // 显示原文弹窗
  function showOriginalTextModal(run, memoryId) {
    if (String(run.ownerUid) !== String(window._wechatUid)) throw Error('记录不属于当前账号')
    var sourceLabels = { wechat: '微信聊天', x: 'X软件', sms: '短信', offlineMeet: '线下见面', ensemble: '群像', moments: '朋友圈' }
    var sourceLabel = sourceLabels[run.sourceType] || '未知'
    var overlay = document.createElement('div')
    overlay.className = 'sheet-overlay memory-original-overlay'
    var modal = document.createElement('div')
    modal.className = 'center-modal memory-original-modal'
    modal.innerHTML = `
      <div class="sheet-title">${esc(sourceLabel)}原文</div>
      <div class="memory-original-info">
        <span>${run.messageCount || 0} 条消息</span>
        <span>${formatTime(run.createdAt)}</span>
        ${run.failReason ? '<span style="color:#e88070">失败原因：' + esc(run.failReason) + '</span>' : ''}
      </div>
      <div class="memory-original-text">${esc(run.originalText || '无原文')}</div>
      <div class="sheet-actions">
        <button class="btn-pill btn-full" id="btn-original-retry"><i class="fa-solid fa-rotate-right"></i> 重新总结</button>
        <button class="btn-ghost btn-full" id="btn-original-close">关闭</button>
      </div>`
    document.getElementById('app').appendChild(overlay)
    document.getElementById('app').appendChild(modal)
    requestAnimationFrame(function() { overlay.classList.add('show'); modal.classList.add('show') })
    var close = function() {
      overlay.classList.remove('show'); modal.classList.remove('show')
      setTimeout(function() { overlay.remove(); modal.remove() }, 200)
    }
    overlay.addEventListener('click', close)
    modal.querySelector('#btn-original-close').addEventListener('click', close)
    modal.querySelector('#btn-original-retry').addEventListener('click', async function() {
      var button = this; button.disabled = true
      try {
        var result = await retrySummary(run.id, memoryId)
        if (!result || !result.ok) { button.disabled = false; return }
        close()
        var page = document.getElementById('memory-page')
        if (page) await renderMemoryPage(page)
      } catch(e) { window.toast && window.toast(e.message || '重新总结失败'); button.disabled = false }
    })
  }

  window.showMemoryPage = function(filter) {
    _launchFilter = filter || _launchFilter || {}
    var page = document.createElement('div')
    page.id = 'memory-page'
    page.className = 'full-page memory-page'
    page._memoryState = Object.assign({}, _launchFilter)
    _launchFilter = null
    page.innerHTML = `
      <div class="page-header">
        <button class="header-back" id="btn-memory-back"><i class="fa fa-angle-left"></i></button>
        <span class="header-title">记忆</span>
      </div>
      <div class="memory-scroll" id="memory-content"><div class="list-loading"><i class="fa fa-spinner fa-spin"></i></div></div>`
    window.openPage(page)
    page.querySelector('#btn-memory-back').addEventListener('click', function() { window.closePage('memory-page') })
    renderMemoryPage(page)
  }

  // 生成记忆面板文本（注入prompt用）
  async function getMemoryPanelContext(chatId, charId, ownerUid) {
    if (!db.memories || !charId || !ownerUid || !(await getSettings(chatId)).enabled) return ''
    var now = window.WanWanRuntime.now()
    var rows = await db.memories.where('charId').equals(charId).filter(function(m) {
      return String(m.ownerUid) === String(ownerUid) && m.status !== 'archived' && getDecayPercent(m) > 0 && Number(m.sourceAt || m.createdAt) <= now
    }).toArray()
    rows.sort(function(a,b) { return (b.sourceAt || b.createdAt || 0) - (a.sourceAt || a.createdAt || 0) })
    var lines = rows.slice(0, 12).map(function(m) { return (window.MemoryChronology?window.MemoryChronology.render(m,now):formatMemoryDateTime(m.sourceAt)) + ' ' + m.title + '：' + m.content })
    var row = await db.config.get('memoryPanel_' + ownerUid + '_' + charId)
    var panel = row && row.value || {}
    ;['wearing','activity','location','mood','next','healthAi','healthUser'].forEach(function(k) {
      var v = panel[k]; if (v) lines.push(k + '：' + (typeof v === 'object' ? v.v || '' : v))
    })
    return lines.length ? '【记忆面板（按实际日期）】\n' + lines.join('\n') : ''
  }

  function formatDateStr(date) {
    var d = new Date(date)
    var y = d.getFullYear()
    var m = String(d.getMonth() + 1).padStart(2, '0')
    var day = String(d.getDate()).padStart(2, '0')
    return y + '-' + m + '-' + day
  }

  function formatTimeShort(ts) {
    if (!ts) return ''
    var d = new Date(Number(ts))
    if (isNaN(d.getTime())) return ''
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
  }

  // 获取失败的总结记录
  async function getFailedRuns(ownerUid, charId) {
    if (!db.memoryRuns) return []
    var all = await db.memoryRuns.toArray()
    return all.filter(function(r) {
      if (r.status !== 'failed') return false
      if (ownerUid && String(r.ownerUid) !== String(ownerUid)) return false
      if (charId && parseInt(r.charId) !== parseInt(charId)) return false
      return true
    }).sort(function(a, b) { return (b.createdAt || 0) - (a.createdAt || 0) })
  }

  // Reuse the same source snapshot and retry path for cards, panels and records.
  async function resummarizeMemory(memoryId) {
    memoryId = Number(memoryId) || memoryId
    var run = await resolveSourceRun(memoryId)
    if (!run) { window.toast && window.toast('无法唯一定位这段原文，请从对应软件的过往记录打开'); return {ok:false} }
    return retrySummary(run.id, memoryId)
  }
  async function retrySummary(runId, overwriteMemoryId, sourceOverride) {
    return window.WanWanRuntime.withLock('memory-retry:' + window._wechatUid + ':' + runId, function() {
      return retrySummaryUnlocked(runId, overwriteMemoryId, sourceOverride)
    })
  }
  async function retrySummaryUnlocked(runId, overwriteMemoryId, sourceOverride) {
    var run = await db.memoryRuns.get(runId)
    if (run && String(run.ownerUid)!==String(window._wechatUid)) throw Error('总结记录不属于当前账号');
    if (!run || !run.originalText) { window.toast && window.toast('找不到原始记录'); return { ok: false } }
    var originalRun=run
    if(sourceOverride){
      if (!['offlineMeet','ensemble'].includes(sourceKind(run))) throw Error('只能从同一场见面刷新原文')
      if (sourceKind(run)==='ensemble' && !run.originalEnsembleSession) {
        const first = sourceOverride.sourceSnapshot?.[0]
        if (!first || run.sourceSessionId !== (first.sessionId||'legacy')+':'+first.id+'-'+sourceOverride.sourceSnapshot.at(-1).id) {
          throw Error('找不到原群像场次')
        }
        run = {...run,originalEnsembleSession:first.sessionId||'legacy'}
      }
      await assertOfflineSource(run,sourceOverride.sourceSnapshot)
      run=Object.assign({},run,{originalText:sourceOverride.originalText,sourceRecords:sourceOverride.sourceRecords,sourceStartTime:sourceOverride.sourceStartTime,sourceEndTime:sourceOverride.sourceEndTime,messageCount:sourceOverride.messageCount,sourceUserNames:sourceOverride.sourceUserNames})
    }
    if(overwriteMemoryId){
      var existingTarget=await db.memories.get(Number(overwriteMemoryId)||overwriteMemoryId);
      if(!existingTarget || !sameSourceScope(existingTarget,run)) throw Error('目标记忆不属于当前账号、角色和来源');
      var bound = await resolveSourceRun(existingTarget);
      if (!bound || String(bound.id) !== String(run.id)) throw Error('目标记忆与这段原文不匹配');
    }

    window.toast && window.toast('正在重新总结...')

    if(!run.sourceRecords?.length && sourceKind(run)!=='ensemble' && window.MemoryChronology)run.sourceRecords=window.MemoryChronology.parseTranscript(run.originalText)
    var retryChar = await db.characters.get(run.charId)
    var retryUser = await db.characters.get(run.ownerUid)
    var actorName = getCharName(retryChar,'角色')
    var userName = run.sourceUserNames?.length ? run.sourceUserNames.join('、') : getCharName(retryUser,'用户')
    var isMeeting = ['offlineMeet','ensemble'].includes(sourceKind(run))
    if (sourceKind(run)==='ensemble' && !run.sourceRecords?.length) throw Error('旧群像记录缺少角色视角原文，请从群像历史重新总结')
    var prompt = isMeeting
      ? meetingPromptForActor(run.sourceRecords?.length ? run.sourceRecords : [{content:run.originalText,speakerName:'见面原文'}],
          actorName,userName,run.charId,sourceKind(run)==='ensemble')
      : '请总结以下对话，提取关键记忆信息。\n\n对话内容：\n' + run.originalText +
        '\n\n返回 JSON：{"memories":[{"title":"标题","content":"内容","keywords":["关键词"],"importance":5,"valence":0,"arousal":0.3}]}'
    if(run.sourceRecords?.length)prompt+='\n按源序号填写events:[{sourceIndex:0,quote:"可逐字核对并包含时间线索的原句"}]；发生日期不确定时保持未知。源序号对应以下保存原文：\n'+JSON.stringify(run.sourceRecords.map(function(m,i){return {sourceIndex:i,recordedAt:m.createdAt,recordedDay:m.recordedDay,text:m.content}}));
    prompt+='\n顶层pendingItems数组集中返回未完成事项，字段title,sourceIndex,quote,status,completedSourceIndex,completedQuote；未完成事项不要重复写在各条memories.content中。';
    prompt += '\n目标角色：' + getCharName(retryChar,'角色') + '（ID ' + run.charId + '）；另一方：' + (run.sourceUserNames?.length?run.sourceUserNames.join('、'):getCharName(retryUser,'用户')) + '。保留原文每条发言署名和临时面具名称。只使用本段原文中的事实与时间，不注入其他经历，不编造精确时间。'
    var lastError = null
    var parsed = null
    for (var attempt = 1; attempt <= 2; attempt++) {
      try {
        var callFn = window.callMemoryAI || window.callAI
        if (!callFn) { lastError = 'AI不可用'; break }
        var raw = await callFn([{ role: 'user', content: prompt }], { responseFormat: 'json_object', noRelationshipContext:true, noShiliContext:true, noTimeDiary:true, maxTokens:6000 })
        parsed = extractJson(raw)
        if (parsed && Array.isArray(parsed.memories)) parsed.memories = parsed.memories.filter(function(m) { return summaryBelongsToActor(m,retryChar || {id:run.charId}) })
        if (parsed && Array.isArray(parsed.memories) && (parsed.memories.length > 0 || window.MemoryJournal?.hasGroundedPending(parsed,run.sourceRecords))) break
        lastError = 'AI返回为空或格式错误'
      } catch(e) {
        lastError = e.message || String(e)
      }
    }

    if (String(window._wechatUid || '') !== String(run.ownerUid)) throw Error('生成期间账号已切换');
    if (!parsed || !Array.isArray(parsed.memories) || (parsed.memories.length === 0 && !window.MemoryJournal?.hasGroundedPending(parsed,run.sourceRecords))) {
      // 更新失败记录
      await db.memoryRuns.update(runId, { failReason: lastError || '重新总结仍失败', updatedAt: Date.now() })
      window.toast && window.toast('重新总结失败：' + (lastError || '未知错误'))
      return { ok: false, reason: lastError }
    }

    // 保存成功的记忆
    var rows = []
    for (var i = 0; i < parsed.memories.length; i++) {
      var row = normalizeMemory(parsed.memories[i], {
        ownerUid: run.ownerUid, charId: run.charId, chatId: run.chatId,
        fromMsgId: run.fromMsgId, toMsgId: run.toMsgId,
        sourceAt: run.sourceAt
      })
      if (!row) continue
      row.sourceType = sourceKind(run)
      row.sourceRunId = run.id
      row.sourceKey = run.sourceKey || null
      row.sourceSessionId = run.sourceSessionId || null
      row.sourceEndedAt = run.sourceEndedAt || null
      row.sourceStartTime = run.sourceStartTime || null
      row.sourceEndTime = run.sourceEndTime || run.sourceEndedAt || run.sourceAt || null
      row.participants = run.participants || []
      // Retry has a preserved transcript but no structured source indices; do not invent per-event dates.
      if(window.MemoryChronology)row.chronology=window.MemoryChronology.bind(parsed.memories[i],run.sourceRecords||[])
      rows.push(row)
    }
    if (!rows.length && !window.MemoryJournal?.hasGroundedPending(parsed,run.sourceRecords)) return { ok: false, reason: '总结内容为空' }
    await db.transaction('rw', ...[db.memories, db.memoryRuns, db.config, db.xPosts, db.characters,sourceOverride?db.offlineChats:null].filter(Boolean), async function() {
      if(String(window._wechatUid || '')!==String(run.ownerUid)) throw Error('生成期间账号已切换');
      await assertOfflineSource(run,sourceOverride?.sourceSnapshot)
      var liveRun = await db.memoryRuns.get(runId)
      if (!liveRun || liveRun.originalText !== originalRun.originalText || JSON.stringify(liveRun.memoryIds || []) !== JSON.stringify(run.memoryIds || [])) throw Error('原始记录已变更，请重新打开')
      var previousIds = Array.isArray(run.memoryIds) ? run.memoryIds.slice() : []
      var targets = []
      for (var id of previousIds) {
        var saved = await db.memories.get(id)
        if (saved && sameSourceScope(saved,run)) targets.push(saved)
      }
      if (overwriteMemoryId) {
        var target=await db.memories.get(Number(overwriteMemoryId)||overwriteMemoryId)
        if (!target || !sameSourceScope(target,run) || JSON.stringify(target) !== JSON.stringify(existingTarget)) throw Error('目标记忆已变更，请重新打开')
        targets=[target]
      }
      var memoryIds=previousIds.slice(), changedIds=[]
      var effectiveRows=overwriteMemoryId ? rows.slice(0,1) : rows
      for (var ri=0;ri<effectiveRows.length;ri++) {
        var next=effectiveRows[ri], old=targets[ri]
        if(old) {
          // Retain user edits to lifecycle, timestamps, participants and unrelated metadata.
          var patch={title:next.title,content:next.content,keywords:next.keywords,importance:next.importance,valence:next.valence,arousal:next.arousal,embedding:null,updatedAt:Date.now(),sourceRunId:run.id}
          patch.chronology=run.sourceRecords?.length?next.chronology:(old.chronology||next.chronology)
          if(sourceOverride){patch.sourceStartTime=run.sourceStartTime;patch.sourceEndTime=run.sourceEndTime}
          await db.memories.update(old.id,patch); changedIds.push(old.id)
          if(!memoryIds.some(function(id){return String(id)===String(old.id)})) memoryIds.push(old.id)
        } else {
          var added=(await db.memories.bulkAdd([next],{allKeys:true}))[0]
          memoryIds.push(added);changedIds.push(added)
        }
      }
      var restoredPosts=[];
      if(db.xPosts && Array.isArray(run.sourceXPostIds) && run.sourceXPostIds.length){
        var seenX=await db.memories.where('[ownerUid+charId]').equals([run.ownerUid,run.charId]).filter(function(m){return m.sourceType==='x' && !!m.sourceId}).toArray();
        var knownX=new Set(seenX.map(function(m){return String(m.sourceId)}));
        for(var postId of run.sourceXPostIds.slice(0,12)){
          var xPost=await db.xPosts.get(postId),postedAt=xPost?new Date(xPost.createdAt).getTime():NaN;
          if(!xPost || xPost.isAnonymous || String(xPost.ownerUid)!==String(run.ownerUid) || String(xPost.realAuthorId||xPost.authorId)!==String(run.ownerUid) || !Number.isFinite(postedAt) || postedAt>Number(run.sourceAt))continue;
          restoredPosts.push({time:postedAt,id:String(postId)});
          if(knownX.has(String(postId)))continue;
          var postMemory=normalizeMemory({title:'公开 X 帖',content:formatMemoryDateTime(postedAt)+' '+String((await db.characters.get(Number(run.ownerUid)||run.ownerUid))?.name||'用户')+'公开发布 X 帖：'+String(xPost.content||'').slice(0,600),keywords:['X帖子'],importance:4},
            {ownerUid:run.ownerUid,charId:run.charId,chatId:run.chatId,sourceAt:postedAt,createdAt:postedAt});
          if(!postMemory)continue;
          postMemory.sourceType='x';postMemory.sourceId=String(postId);
          memoryIds.push(await db.memories.add(postMemory));knownX.add(String(postId));
        }
      }
      await db.memoryRuns.update(runId, { ...(sourceOverride?{originalEnsembleSession:run.originalEnsembleSession,originalText:run.originalText,sourceRecords:run.sourceRecords,sourceStartTime:run.sourceStartTime,sourceEndTime:run.sourceEndTime,messageCount:run.messageCount,sourceUserNames:run.sourceUserNames}:{}), pendingItems:Array.isArray(parsed?.pendingItems)?parsed.pendingItems:run.pendingItems||[], status: 'success', memoryIds: memoryIds, memoryCount: memoryIds.length, failReason: null, updatedAt: window.WanWanRuntime.now() })
      if (run.sourceType === 'wechat' || run.mode === 'auto' || run.mode === 'manual') {
        var settings = await getSettings(run.chatId)
        var patch={lastSummarizedMessageId:Math.max(settings.lastSummarizedMessageId, Number(run.toMsgId)||0)};
        if(restoredPosts.length){
          restoredPosts.sort(function(a,b){return a.time-b.time || a.id.localeCompare(b.id)});
          var end=restoredPosts[restoredPosts.length-1],old=settings.lastSeenXPost||{time:0,id:''};
          if(end.time>Number(old.time||0) || end.time===Number(old.time||0) && end.id>String(old.id||''))patch.lastSeenXPost=end;
        }
        await saveSettings(run.chatId,patch)
      }
      await db.config.delete('memoryLastError:' + run.ownerUid)
      await db.config.put({key:'memoryLastSummaryAt:' + run.ownerUid,value:window.WanWanRuntime.now()})
    })
    rows.forEach(syncToImprintMemory)
    return { ok: true, memoryCount: overwriteMemoryId ? 1 : rows.length }
  }

  // ===== 结构化事件日志（双层记忆第一层）=====
  // 系统记录时间与事件发生时间分别处理，不用总结时间替代发生时间
  var EVENT_LOG_KEY = 'memoryEventLog_'

  function logStructuredEvent(charId, eventData, ownerUid) {
    if (!charId || !eventData || !eventData.event) return
    var key = EVENT_LOG_KEY + (ownerUid || window._wechatUid || 'unassigned') + '_' + charId
    var events = []
    try { events = JSON.parse(localStorage.getItem(key) || '[]') } catch(e) {}
    if (!Array.isArray(events)) events = []
    if (eventData.eventKey && events.some(function(e) { return e.eventKey === eventData.eventKey })) return true
    var now = Number.isFinite(eventData.timestamp) ? eventData.timestamp : (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
    var d = new Date(now)
    var h = d.getHours()
    var period = h < 6 ? '凌晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : h < 22 ? '晚上' : '深夜'
    events.push({
      eventKey: eventData.eventKey || null,
      giftId: eventData.giftId || null,
      timestamp: now,
      timeStr: d.getFullYear() + '年' + (d.getMonth()+1) + '月' + d.getDate() + '日' + period + (h % 12 || 12) + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(),
      event: String(eventData.event).slice(0, 200),
      location: eventData.location || '',
      participants: eventData.participants || [],
      source: eventData.source || 'chat'
    })
    // 只保留最近200条
    // Retain event history; the prompt reads only the most recent window.
    try { localStorage.setItem(key, JSON.stringify(events)); return true } catch(e) { return false }
  }

  function getStructuredEvents(charId, limit, ownerUid) {
    if (!charId) return []
    var key = EVENT_LOG_KEY + (ownerUid || window._wechatUid || 'unassigned') + '_' + charId
    try {
      var events = JSON.parse(localStorage.getItem(key) || '[]')
      return limit ? events.slice(-limit) : events
    } catch(e) { return [] }
  }

  function getStructuredEventContext(charId, ownerUid, atTime) {
    var events = getStructuredEvents(charId, null, ownerUid).filter(function(e) { return atTime == null || e.timestamp <= atTime }).slice(-20)
    if (!events.length) return ''
    return '\n\n【近期事件日志（时间为记录时刻，事件中的昨天等以原文为准）】\n' + events.map(function(e) {
      return e.timeStr + ' ' + e.event + (e.location ? '，在' + e.location : '')
    }).join('\n')
  }

  // 事件检测：从用户消息中自动提取事件
  var EVENT_PATTERNS = [
    /(?:我|我们|刚|刚才|刚刚|昨天|前天|今天|上周|这周).{0,5}(?:去了|到了|去了|在|吃了|买了|看了|做了|玩了|学了|写了|画了|唱了|跑了|跳了|打了|修了|搬了|去了|回来了|出发了|到达了|开始了|结束了|完成了|考了|试了|面试了|见了|遇到|碰到了|约了|订了|预约了|下载了|安装了|更新了|升级了|注册了|登录了)/,
    /(?:下午|上午|晚上|中午|凌晨|深夜|早上).{0,20}(?:去|到|在|吃|买|看|做|玩|学|写|画|唱|跑|跳|打|修|搬)/
  ]

  function detectAndLogEvent(charId, userMessage, aiName) {
    if (!charId || !userMessage) return
    var msg = String(userMessage).trim()
    // 检查是否匹配事件模式
    var isEvent = EVENT_PATTERNS.some(function(p) { return p.test(msg) })
    if (!isEvent) return
    // 提取事件描述（取前100字）
    var eventDesc = msg.slice(0, 100)
    logStructuredEvent(charId, {
      event: eventDesc,
      source: 'chat',
      participants: [aiName || 'AI']
    })
  }

  
  // ===== Feature 3: 自动提取事实 (Auto Fact Extraction) =====
  var _extractFactsCallCount = {}

  async function extractFacts(messages, charName, userName) {
    if (!messages || !messages.length) return []
    if (!window.callMemoryAI && !window.callAI) return []
    charName = charName || '角色'
    userName = userName || '用户'
    var recentMsgs = messages.slice(-10).map(function(m) {
      var speaker = m.speakerName || (m.role === 'assistant' ? charName : userName)
      return speaker + '：' + String(m.content || '').slice(0, 200)
    }).join('\n')
    var prompt = '从以下聊天中提取关键事实信息。只提取用户明确提到的事实，不要推测。\n\n' +
      '聊天内容：\n' + recentMsgs + '\n\n' +
      '提取这5类信息：\n' +
      '1. 人物：提到的人物名字和关系\n' +
      '2. 事件：发生或计划的事情\n' +
      '3. 时间：具体时间点或时间段\n' +
      '4. 地点：提到的地点\n' +
      '5. 偏好：用户的喜欢/不喜欢、习惯变化\n\n' +
      '返回JSON：{"facts":[{"type":"person|event|time|location|preference","content":"...","importance":1-10,"subjectKey":"事实主体和主题的稳定键"}]}\n' +
      '如果没有发现事实，返回 {"facts":[]}'
    try {
      var callFn = window.callMemoryAI || window.callAI
      var raw = await callFn([{ role: 'user', content: prompt }], { responseFormat: 'json_object' })
      var parsed = extractJson(raw)
        if (parsed && Array.isArray(parsed.memories)) parsed.memories = parsed.memories.filter(function(m) { return m && String(m.content || '').trim() })
      if (!parsed || !Array.isArray(parsed.facts) || !parsed.facts.length) return []
      var facts = parsed.facts.filter(function(f) {
        return f && f.content && (f.importance || 5) >= 4
      })
      return facts
    } catch(e) {
      console.warn('[memory] extractFacts error:', e)
      return []
    }
  }

  async function autoExtractAndStore(chatId, charId, ownerUid, messages, charName, userName) {
    if (!chatId || !charId || !ownerUid) return
    if (!db.memories) return
    if (!(await getSettings(chatId)).enabled) return
    var callKey = chatId + '_' + charId
    var count = (_extractFactsCallCount[callKey] || 0) + 1
    _extractFactsCallCount[callKey] = count
    if (count % 10 !== 0) return
    var facts = await extractFacts((messages || []).filter(function(m) { return m.role === 'user' }), charName, userName)
    if (!facts.length) return
    var now = (window.TimeWorld ? window.TimeWorld.getNow() : Date.now())
    for (var i = 0; i < facts.length; i++) {
      var f = facts[i]
      var row = {
        ownerUid: ownerUid, charId: charId, chatId: chatId,
        factKey: typeof f.subjectKey === 'string' ? f.subjectKey : null,
        title: '[' + (f.type || '事实') + '] ' + String(f.content || '').slice(0, 20),
        content: f.content, keywords: [f.type || '事实'],
        valence: 0, arousal: 0.2, importance: clamp(f.importance, 1, 10, 5),
        embedding: null, status: 'active', sourceType: 'auto_extract',
        sourceMsgStartId: null, sourceMsgEndId: null, sourceAt: now,
        decayPercent: 80, isLongTerm: false, injectionLayer: 3,
        participants: [], lastRecalledAt: null,
        createdAt: now, updatedAt: now, lastAccessedAt: null, accessCount: 0
      }
      if(row.factKey && window.WanWanMemory.resolveConflict) await window.WanWanMemory.resolveConflict(row)
      else {var duplicate=await db.memories.where('charId').equals(charId).filter(function(m){return String(m.ownerUid)===String(ownerUid)&&m.content===row.content}).first();if(!duplicate)await db.memories.add(row)}
      syncToImprintMemory(row)
    }
    console.log('[memory] autoExtracted ' + facts.length + ' facts for charId=' + charId)
  }

  
  // ===== Feature 4: 时间感知 (Time Awareness) =====
  function getFormattedNow() {
    var now = new Date((window.TimeWorld ? window.TimeWorld.getNow() : Date.now()))
    var y = now.getFullYear()
    var m = now.getMonth() + 1
    var d = now.getDate()
    var h = now.getHours()
    var min = now.getMinutes()
    var period = h < 6 ? '凌晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : h < 22 ? '晚上' : '深夜'
    var hour12 = h === 0 ? 12 : (h > 12 ? h - 12 : h)
    return y + '\u5e74' + m + '\u6708' + d + '\u65e5' + period + hour12 + '\u70b9' + ((min < 10 ? '0' : '') + min + '\u5206')
  }

  async function getTimeSinceLastChat(charId) {
    return window.TimeWorld ? window.TimeWorld.getTimeSinceLastChat(charId, window._wechatUid) : ''
  }

  async function buildTimeAwarenessContext(charId) {
    var parts = []
    var vtOn = !!(window.TimeWorld && window.TimeWorld.isEnabled && window.TimeWorld.isEnabled())
    if (vtOn) {
      parts.push('现在是虚拟世界时间' + getFormattedNow() + '（虚拟世界时间线，剧情与日常一律按这个时间进行，不要用现实时间）')
    } else {
      parts.push('现在是' + getFormattedNow() + '（现实世界准确时间）')
    }
    if (charId) {
      var timeSince = await getTimeSinceLastChat(charId)
      if (timeSince) parts.push('上次聊天是' + timeSince)
    }
    return parts.join('，')
  }

  } catch(e) { console.error('[Memory] IIFE error:', e); }
})()
