'use strict'
window.XGData = (() => {
  const hosted = new URLSearchParams(location.search).get('host') === '1'
  const host = hosted && parent !== window ? parent : window
  const frame = hosted && window.frameElement
  const owner = () => frame?.xingeOwner
  function ensureActive() {
    if (
      !frame?.isConnected ||
      frame.xingeController.signal.aborted ||
      String(host._wechatUid) !== String(ownerUid) ||
      ownerUid == null
    )
      throw Error('身份已变化，请重新打开信格')
  }
  const same = (a, b) => a != null && b != null && String(a) === String(b)
  const visible = (c) =>
    c &&
    !c.deleted &&
    !c.isDeleted &&
    c.type !== 'user' &&
    (c.ownerUid == null || same(c.ownerUid, ownerUid))
  const rowKey = (r) => (r.xingeVersion === 1 ? r.key : 'old-' + r.id)
  const own = (name) =>
    host.Xinge.owned(db[table(name)], ownerUid).filter((r) =>
      name === 'letters' ? host.Xinge.isMail(r) : r.xingeVersion === 1,
    )
  // Project a scoped legacy envelope into the new reader without rewriting it on startup.
  function unpack({ id, ownerUid: _owner, xingeVersion, ...r }) {
    if (xingeVersion === 1) {
      if (r.papers && r.key?.startsWith('old-')) delete r.papers
      return r
    }
    const out = r.writerMode === 'self'
    const at = Number(r.createdAt) || Number(r.scheduledAt) || 0
    const actorId = r.senderCharId ?? r.params?.senderCharId ?? (!out ? r.charId : null)
    const actor = people.find((p) => p.kind === 'char' && same(actorId, p.id))
    const from = out ? me : String(r.senderName || r.params?.senderName || actor?.name || '佚名')
    const to = String(r.params?.toName || (out ? '旧友' : me))
    const pages = r.papers.map((p) => String(p?.body || ''))
    while (pages.length < 3) pages.push('')
    const readAt = Number(r.readAt) || (out && !r.scheduledAt ? at || 1 : 0)
    return {
      key: 'old-' + id,
      at,
      createdAt: at,
      readAt,
      scheduledAt: Number(r.scheduledAt) || 0,
      recipientType: out ? (r.scheduledAt ? 'future' : 'out') : 'in',
      from,
      to,
      address: to,
      signature: from,
      senderKey: out ? 'me' : actor?.key || 'legacy',
      toKey: out ? 'char:' + r.charId : 'me',
      favorite: !!r.favorite,
      pin: !!r.pin,
      status: readAt ? (out ? 'sent' : 'read') : 'unread',
      reason: String(r.envelopeNote || ''),
      pages,
      blocks: [],
      decor: [],
      scene: '',
      weather: '',
      place: '',
      seal: '念',
      stamp: 0,
      env: 0,
      mood: 0,
      color: '',
      style: 0,
      collage: false,
      tone: 0,
    }
  }
  const now = () => Number(host.TimeWorld?.getNow?.() || Date.now())
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36)
  const defaults = {
    allow: {},
    deny: [],
    inspired: [],
    cross: true,
    images: false,
    badge: true,
    diary: false,
    invite: [],
    auto: false,
    prompts: [],
    size: 17,
    leading: 2,
    paper: 0,
    light: matchMedia('(prefers-reduced-motion: reduce)').matches,
    rules: [],
    model: 'gpt-image-1',
    endpoint: '',
    lock: '',
    cardLock: '',
  }
  const names = ['letters', 'diaries', 'diaryBooks', 'moods', 'checkins', 'stickers']
  const table = (k) => 'xinge' + k[0].toUpperCase() + k.slice(1)
  const fresh = () =>
    Object.assign({ settings: structuredClone(defaults) }, Object.fromEntries(names.map((n) => [n, []])))
  let people = [],
    db,
    ownerUid,
    store,
    me = '我',
    session,
    temporary = false,
    problems = 0,
    queue = Promise.resolve()
  function demo() {
    let s = fresh(),
      d = now(),
      day = 86400000
    people = ['沈听澜', '林知夏', '许知远', '陆遥'].map((name, i) => ({
      key: 'demo' + i,
      name,
      bio: [
        '住在海边的旧书店店主，写信时喜欢附一枚书签。',
        '爱画植物的朋友，正在南方旅行。',
        '在旧城修复古籍的青年。',
        '在山间观星的旅行者。',
      ][i],
    }))
    for (let i = 0; i < 11; i++) {
      const at = d - (i * 1.4 + 0.013) * day,
        sender = people[i % 4],
        cross = i === 3 || i === 8,
        future = i === 4
      let topics = [
        [
          '潮汐把春天带到岸边',
          '昨天傍晚，书店来了个扎辫子的小女孩。她翻开一本旧诗集，从书页里掉出一片银杏。她问，秋天也会寄信吗？\n我替那片叶子找了一只信封。~~其实想寄给你的，是整个黄昏。~~',
        ],
        [
          '玫瑰开了',
          '昨夜下了一场雨，今晨推开窗，蔷薇就这样一夜开满了墙。寄你一张画，等花落尽，也还能留住一点颜色。',
        ],
        [
          '星期四的午后',
          '午后三点，沿着长街走到尽头，广场的钟又慢了五分钟。~~真希望它就此停住。~~\n我买了两枚小小的铜铃，一枚系在窗边，另一枚留给你。',
        ],
        [
          '云层之上',
          '山里的风很好，云散了一半，月亮很近。在这封来信里，给你留了一个不用着急回答的问题。你最近的一场好梦，是什么颜色？',
        ],
      ][i % 4]
      s.letters.push({
        key: uid(),
        senderKey: future ? 'me' : sender.key,
        recipientType: future ? 'future' : cross ? 'cross' : 'in',
        toKey: cross ? 'demo1' : 'me',
        from: future ? '我' : sender.name,
        to: cross ? '林知夏' : '我',
        at,
        createdAt: at,
        status: i > 4 ? 'read' : 'unread',
        readAt: i > 4 ? at + 5e5 : 0,
        scheduledAt: future ? d + 10 * day : 0,
        env: i % 5,
        stamp: (i * 3) % 10,
        color: '',
        mood: i % 6,
        scene: sender.bio.split('，')[0],
        place: ['北岸书店', '花房', '钟楼旁', '山顶木屋'][i % 4],
        weather: ['晴', '雨后', '阴', '微风'][i % 4],
        reason: topics[0],
        pages: [
          topics[1],
          '把窗开着吧。哪怕暂时没有好消息，风也会带来一些花香。\n下一回见面时，我们再在那家小店里靠窗坐一会儿，慢慢地谈天。~~还有很多话，想当面告诉你。~~',
          '其实我很害怕，我们会慢慢变成只在节日里问候的人。我想知道你那些微不足道的日常。我很想你，又怕你看出我有多在意。',
        ],
        collage: i % 4 === 1,
        style: 0,
        blocks: [
          { type: 'photo', scene: 14, frame: 1 },
          { type: 'text', text: topics[1] },
          { type: 'news', text: '南方花讯　·　花期比往年早了三天' },
        ],
        decor: [
          { id: 'a5', x: 74, y: 46, w: 21, r: 14 },
          { id: 't3', x: 39, y: 15, w: 23, r: -14 },
        ],
        signature: future ? '我' : sender.name,
        seal: '念',
      })
    }
    ;[
      [
        '留一点傍晚给自己',
        '在桥上站了很久，等最后一班渡船慢慢消失。晚风有一点凉，橘色的光落在水上。',
        12,
        0,
        0,
      ],
      ['清晨的小事', '把昨日新买的花插进玻璃壶。泡一杯热茶，听风摇动窗前的铃铛。', 11, 2, 1],
      ['小小的愿望', '想在陌生的城市，找到一家喜欢的旧书店。', 13, 4, 4],
      ['旅行手记', '街角传来咖啡的香气。', 10, 3, 32],
      ['林间', '原来风也有形状。', 9, 5, 66],
    ].forEach(([title, text, scene, style, days], i) => {
      s.diaries.push({
        key: uid(),
        at: d - days * day,
        style,
        mood: [0, 3, 2, 6, 4][i],
        title,
        blocks: [
          { type: 'text', text },
          i === 1
            ? { type: 'todo', text: '给窗台的花浇水', done: true }
            : { type: 'photo', scene, frame: i % 3 },
        ],
        decor: i === 0 ? [{ id: 'a12', x: 78, y: 33, w: 19, r: 14 }] : [],
        notes: i === 1 ? [{ at: d, by: '我', text: '下次试试茉莉花茶。' }] : [],
        ai: false,
      })
    })
    s.checkins = ['睡前读书', '出门散步', '早点睡觉'].map((name, i) => ({
      key: uid(),
      name,
      time: ['21:00', '17:30', '22:30'][i],
      days: [],
      remind: false,
    }))
    return s
  }
  const req = (p) =>
    new Promise((resolve, reject) => {
      p.onsuccess = () => resolve(p.result)
      p.onerror = () => reject(p.error)
    })
  async function loadPeople() {
    const user = await host.WanWanIdentity.currentUser({ id: ownerUid })
    const [chars, npcs] = await Promise.all([db.characters.toArray(), db.npcCharacters.toArray()])
    ensureActive()
    people.length = 0
    me = user.name || user.nick || '我'
    const solo = chars.filter((c) => c.type === 'user').length === 1
    for (const [list, kind] of [
      [chars, 'char'],
      [npcs, 'npc'],
    ]) {
      for (const c of list) {
        if (!visible(c) || !c.name || c.id == null) continue
        if (kind === 'npc' && c.ownerUid == null) {
          const linked = chars.find((p) => same(p.id, c.charId))
          if (!solo || (linked && !visible(linked))) continue
        }
        people.push({
          key: kind + ':' + c.id,
          id: c.id,
          kind,
          type: c.type,
          name: c.name,
          nickname: c.nick || c.nickname || '',
          bio: String(c.description || c.persona || c.bio || c.summary || c.setting || ''),
        })
      }
    }
    for (const c of store.settings.custom || []) {
      if (/^user-[a-z0-9]+$/.test(c.key) && c.name)
        people.push({ key: c.key, name: c.name, nickname: c.nickname, bio: c.bio })
    }
  }
  async function init() {
    if (!hosted) {
      let data
      try {
        const op = indexedDB.open('Xinge_Offline_1', 1)
        op.onupgradeneeded = () => op.result.createObjectStore('state')
        db = await req(op)
        data = await req(db.transaction('state').objectStore('state').get('data'))
      } catch (error) {
        temporary = true
        console.warn('无法使用浏览器本地存储', error)
      }

      const sample = demo()
      store = data || sample
      for (const l of store.letters) {
        if (l.designed || l.isSample) continue
        let i = sample.letters.findIndex(
          (x) =>
            x.pages[0] === l.pages?.[0] &&
            x.senderKey === l.senderKey &&
            x.reason === l.reason &&
            x.stamp === l.stamp &&
            x.recipientType === l.recipientType,
        )
        if (i < 0) continue
        const line = structuredClone(window.XGLetters[i])
        Object.assign(l, line, { isSample: true, designed: true })
        if ([6, 10].includes(i)) {
          const other = people[i === 6 ? 2 : 0]
          Object.assign(l, {
            senderKey: 'me',
            recipientType: 'out',
            from: '我',
            to: other.name,
            toKey: other.key,
            status: 'sent',
          })
        }
        l.env = [0, 1, 2, 3, 4, 6, 5, 2, 4, 1, 0][i]
        l.stamp = [0, 1, 5, 3, 10, 8, 2, 7, 11, 4, 9][i]
        l.place = [
          '北岸书店',
          '花房',
          '修书铺',
          '山顶木屋',
          '家里',
          '候船室',
          '书桌前',
          '观测站',
          '北岸书店',
          '石桥下',
          '车站',
        ][i]
        l.scene = [
          '雨停后的黄昏，店里的猫守在柜台旁。',
          '厨房的窗台上挤满了装花的瓶子。',
          '小炉子上的糯米藕煮好了。',
          '流星过后在值班室写信。',
          '收拾房间时翻出旧愿望。',
          '等候渡船时临时办了一场画展。',
          '把台灯移到纸边，辨认留下的铅笔印。',
          '电灯重新亮起来的深夜。',
          '在面包店旁钉好招贴。',
          '雨里的桥洞旁，一大一小两只猫依偎着。',
          '收拾出发的行李，桌角压着一张船票。',
        ][i]
        l.weather = ['雨后', '雨后', '阴', '微风', '晴', '多云', '晴', '晴', '晴', '雨', '晴'][i]
        if (l.collage) {
          const scenes = { 1: 14, 5: 12, 9: 0 }
          l.blocks = [
            { type: 'photo', scene: scenes[i], frame: i === 5 ? 2 : 1 },
            { type: 'text', text: l.pages[0] },
            { type: 'news', text: l.reason },
            { type: 'text', text: l.pages[1] },
          ]
          l.decor = [
            { id: i === 5 ? 'e5' : i === 9 ? 'a60' : 'e4', x: 76, y: 12, w: 19, r: 10 },
            { id: 't31', x: 8, y: 6, w: 22, r: -15 },
          ]
          l.style = i === 5 ? 6 : i === 9 ? 3 : 0
        }
      }

      people.push(...(store.settings.custom || []))
      if (!data && !temporary) await save()
    } else {
      db = host.db
      ownerUid = owner()
      if (!db?.xingeSettings || !db?.xingeLetters || ownerUid == null)
        throw Error('宿主未就绪。请先注册信格表，并传入当前身份 ownerUid。')
      ensureActive()
      store = fresh()
      const config = await db.xingeSettings.get(ownerUid)
      problems = Object.keys(config?.post?.retry || {}).length
      if (config?.settings) Object.assign(store.settings, config.settings)
      await loadPeople()
      await Promise.all(
        names.map(async (n) => {
          store[n] = (await own(n).toArray()).map(unpack)
          if (n === 'diaries') for (const diary of store[n]) delete diary.pending
        }),
      )
      ensureActive()
      session = JSON.stringify(store)
    }
    return { store, people, me, temporary }
  }
  function save() {
    const snap = structuredClone(store)
    const job = async () => {
      if (temporary) return
      if (!hosted) {
        const tx = db.transaction('state', 'readwrite')
        tx.objectStore('state').put(snap, 'data')
        await new Promise((resolve, reject) => {
          tx.oncomplete = resolve
          tx.onabort = () => reject(tx.error)
        })
        return
      }
      ensureActive()
      const prior = JSON.parse(session)
      const changed = names.filter((n) => JSON.stringify(prior[n]) !== JSON.stringify(snap[n]))
      await db.transaction('rw', [db.xingeSettings, ...changed.map((k) => db[table(k)])], async () => {
        ensureActive()
        if (JSON.stringify(prior.settings) !== JSON.stringify(snap.settings)) {
          const current = await db.xingeSettings.get(ownerUid)
          const saved = current?.settings || {}
          for (const k of new Set([...Object.keys(prior.settings), ...Object.keys(snap.settings)])) {
            if (JSON.stringify(prior.settings[k]) === JSON.stringify(snap.settings[k])) continue
            if (k === 'rules' && Array.isArray(snap.settings.rules)) {
              // Only the delivery transaction advances the cursor. Do not roll back another tab.
              saved.rules = snap.settings.rules.map((r) => {
                const prev = saved.rules?.find((v) => host.XingePost.keyFor(v) === host.XingePost.keyFor(r))
                if (prev && r.start === prev.start && r.enabled === prev.enabled && prev.last)
                  return { ...r, last: prev.last, turn: prev.turn }
                return r
              })
            } else if (k in snap.settings) saved[k] = snap.settings[k]
            else delete saved[k]
          }
          const row = { ...current, ownerUid, settings: saved }
          host.XingePost.prune(row)
          problems = Object.keys(row.post?.retry || {}).length
          await db.xingeSettings.put(row)
        }
        for (const k of changed) {
          const t = db[table(k)],
            rows = await own(k).toArray()
          const originals = new Map(rows.map((r) => [rowKey(r), r]))
          const old = new Map(prior[k].map((r) => [r.key, JSON.stringify(r)]))
          const retained = new Set(snap[k].map((r) => r.key))
          for (const [key, r] of originals) if (old.has(key) && !retained.has(key)) await t.delete(r.id)
          for (const r of snap[k]) {
            if (JSON.stringify(r) === old.get(r.key)) continue
            const hit = originals.get(r.key)
            const record = { ...hit, ...r, ownerUid, xingeVersion: 1 }
            if (k === 'diaries') delete record.pending
            await t.put(record)
          }
        }
        ensureActive()
      })
      session = JSON.stringify(snap)
    }
    queue = queue.catch(() => {}).then(job)
    return queue
  }
  function linkedSignal(signal) {
    ensureActive()
    const closed = frame.xingeController.signal
    if (!signal) return closed
    if (AbortSignal.any) return AbortSignal.any([signal, closed])
    const group = new AbortController()
    for (const source of [signal, closed]) {
      if (source.aborted) group.abort()
      else source.addEventListener('abort', () => group.abort(), { once: true })
    }
    return group.signal
  }
  async function ai(person, content, system, json = false, memory = false, signal, source) {
    if (!hosted || typeof host.callAI !== 'function') throw Error('小手机的 AI 接口尚未连接')
    const request = linkedSignal(signal)
    await host.WanWanIdentity.currentUser({ id: ownerUid })
    const character = person?.kind === 'char'
    if (character || person?.kind === 'npc') {
      const row = await (character ? db.characters : db.npcCharacters).get(person.id)
      if (!visible(row)) throw Error('角色已移除，请重新选择')
    }
    const messages = [{ role: 'user', content }]
    let context = ''
    if (memory && character && !source?.isolated) {
      const chat = await db.chats.where('[ownerUid+charId]').equals([ownerUid, person.id]).first()
      context = await host.WanWanMemory.getMemoryContext(chat?.id ?? null, person.id, ownerUid, messages, {
        atTime: now(),
        includeStoryContinuity: true,
        skipEmbedding: true,
      })
    }
    ensureActive()
    request.throwIfAborted?.()
    const result = await host.callAI(messages, {
      system: [system, person?.name, person?.bio, context, source?.prompt].filter(Boolean).join('\n'),
      ...(character
        ? {
            charId: person.id,
            relationshipActorRefs: [
              {
                kind: person.type === 'npc' ? 'npc' : 'character',
                id: person.id,
              },
            ],
          }
        : person?.kind === 'npc'
          ? { relationshipActorRefs: [{ kind: 'npc', id: person.id }] }
          : { noRelationshipContext: true, noShiliContext: true, noTimeDiary: true }),
      ownerUid,
      shiliOwnerUid: ownerUid,
      relationshipOwnerUid: ownerUid,
      signal: request,
      ...(source?.isolated
        ? {
            noTimeDiary: true,
            noChronologyContext: true,
            noMemoryJournal: true,
            noShiliContext: true,
            noRelationshipContext: true,
            noRelationshipUpdates: true,
            noApollo: true,
          }
        : {}),
      ...(json ? { responseFormat: 'json_object', maxTokens: source?.decision ? 240 : 4096 } : {}),
    })
    ensureActive()
    request.throwIfAborted?.()
    const answer = String(result?.choices?.[0]?.message?.content ?? result?.content ?? result ?? '').trim()
    if (!answer) throw Error('AI 没有返回内容，请重试')
    return json ? JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/gi, '')) : answer
  }
  return {
    hosted,
    init,
    fresh,
    save,
    now,
    uid,
    ai,
    defaults,
    owner,
    ensureActive,
    model: (kind) => host.Xinge.model(kind),
    configure: async (kind) => {
      ensureActive()
      await host.Xinge.configure(kind)
      ensureActive()
      if (kind === 'characters') await loadPeople()
      return { me }
    },
    picture: async (prompt, signal) => {
      const request = linkedSignal(signal)
      const result = await host.generateImage(prompt, { signal: request, allowFormatFallback: true })
      ensureActive()
      return result
    },
    exit: async () => {
      await queue.catch(() => {})
      frame?.xingeClose?.()
    },
    worker: () => !!frame?.xingeWorker,
    done: () => frame?.xingeDone?.(),
    notify: (message) => host.toast(message),
    problems: () => problems,
    retry: async () => {
      ensureActive()
      problems = 0
      await host.XingePost.retry(ownerUid)
    },
    topic: async (p) => {
      ensureActive()
      return host.XingePost.topic(ownerUid, p, now())
    },
    post: async ({ running, write, success, failure }) => {
      await queue.catch(() => {})
      ensureActive()
      function track(row) {
        problems = Object.keys(row.post?.retry || {}).length
      }
      return host.XingePost.process(ownerUid, {
        active: () => frame.isConnected && !frame.xingeController.signal.aborted && running(),
        worker: () => frame.xingeWorker,
        find: (key) => people.find((p) => p.key === key),
        decide: (p, lines, system) =>
          ai(p, lines, system, true, false, AbortSignal.timeout(45000), { isolated: true, decision: true }),
        write,
        delivered: (mail, row, key) => {
          track(row)
          if (!mail) return
          const old = JSON.parse(session)
          const match = (v) => host.XingePost.keyFor(v) === key
          const rule = row.settings.rules?.find(match)
          if (rule)
            for (const state of [store, old]) {
              const r = state.settings.rules.find(match)
              if (r && r.enabled && r.start === rule.start)
                Object.assign(r, { last: rule.last, turn: rule.turn })
            }
          store.letters.unshift(mail)
          old.letters.unshift(mail)
          session = JSON.stringify(old)
          success(mail)
        },
        failed: (row) => {
          track(row)
          failure()
        },
      })
    },
    badge: (n) => {
      if (hosted) window.frameElement?.xingeBadge?.(n)
    },
  }
})()
