import { capturePromise, localPromises, validLedger } from './memoryLedger.js?v=1'
import { hairs } from './baseAssets.js?v=2'
import { outfits } from './outfitsData.js?v=2'
import {
  furniture,
  foods,
  toys,
  stock,
  poolCosts,
  pets,
  decorations,
  faceNames,
  dates,
  souvenirs,
} from './roomData.js?v=2'

export const now = () => window.parent.TimeWorld?.getNow?.() ?? Date.now()
export const id = () => crypto.getRandomValues(new Uint32Array(3)).join('-')
export function day(ts = now()) {
  const d = new Date(ts)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
}
const basic = ['bed', 'lamp', 'closet', 'cat', 'plant', 'table', 'desk']
const essentials = [...new Set([...basic, ...pets, ...decorations])]
const gifts = outfits.filter((o) => o.rarity === '赠礼').map((o) => o.id)
function item(key) {
  const [, x, y] = furniture[key]
  return { key, x, y, flip: false }
}
export function defaults(name = '迟屿') {
  return {
    schemaVersion: 2,
    player: {
      nickname: name,
      uid: String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(9, '0'),
      walletPersona: '给你买喜欢的东西，从不犹豫。',
      vipLevel: 0,
      totalSpent: 0,
      monthlySpent: 0,
      loginDays: 1,
      lastVisitTs: null,
      wishCoins: 0,
      bills: [],
      gachaStats: { totalPulls: 0, ssrCount: 0, offBannerCount: 0, pityCounter: 0, guaranteedUp: false },
      interactionStats: { gifts: 0, notes: 0, pokes: 0 },
      offlineLogs: [],
    },
    story: emptyStory(),
    character: {
      mood: '',
      moodNew: false,
      currentHairId: hairs[0].id,
      hairColorMode: 'original',
      hairColorHex: hairs[0].original,
      eyeColorHex: '#79524d',
      savedHairSwatches: ['#896f73', '#372f3d', '#e8c48c', '#a59593', '#6e85a3', '#d8a4ae'],
      savedEyeSwatches: [
        '#79524d',
        '#4b7ac7',
        '#4ca368',
        '#8b5ec4',
        '#c94a54',
        '#d49b35',
        '#d97ea4',
        '#46a8b8',
      ],
      currentOutfitId: outfits[0].id,
      expression: 'default',
      action: '发呆',
      unlockedHairs: hairs.map((h) => h.id),
      unlockedOutfits: [outfits[0].id, ...gifts],
      unlockedPerms: [],
      customOutfits: [],
      customHairs: [],
    },
    room: {
      heldPet: 'cat',
      wallpaper: 0,
      floor: 0,
      windowScene: 0,
      isNight: null,
      placedItems: [...basic, 'vinyl', 'flowers'].map(item),
      unlockedItems: [...essentials],
      tableSnack: null,
      deskNotes: [],
      diaryEntries: [],
      toyboxItems: [],
      wishlist: [],
      snacks: [],
    },
    chat: {
      messages: [
        {
          id: id(),
          ts: now(),
          role: 'assistant',
          text: '我刚打开游戏，就看见你在小窝里了。今天过得怎么样？',
        },
      ],
      pendingTask: null,
    },
    memory: {
      entries: [],
      todos: [],
      cursor: 0,
      aiCursor: 0,
      every: 10,
      limit: 12,
      enabled: true,
      decay: 0.04,
    },
    gm: {
      ssrRate: 0.02,
      srRate: 0.12,
      softPity: 50,
      hardPity: 70,
      upRate: 0.5,
      currentUpOutfitId: outfits[9].id,
      forceNextResult: 'none',
      customPrices: {},
      apiConfig: { mode: 'mock', baseUrl: '', model: '', personaPrompt: '' },
    },
    results: [],
  }
}
export const suits = (s) => outfits.concat(s.character.customOutfits)
export const styles = (s) => hairs.concat(s.character.customHairs)
export const find = (list, key) => list.find((x) => x.id === key)
export const products = (s) =>
  stock
    .concat(suits(s).filter((o) => o.price > 0))
    .map((o) => ({ id: o.id, name: o.name, price: s.gm.customPrices[o.id] ?? o.price }))
export const owned = (s, k) =>
  s.character.unlockedOutfits.includes(k) || s.character.unlockedPerms.includes(k)
const add = (a, k) => {
  if (!a.includes(k)) a.push(k)
}
export function place(s, k) {
  if (!s.room.unlockedItems.includes(k)) throw Error('尚未收集')
  if (!s.room.placedItems.some((x) => x.key === k)) s.room.placedItems.push(item(k))
}
export function remember(s, text, layer = 2, source = '事件', ids = [], ts = now()) {
  if (s.memory.enabled || source === '手动')
    s.memory.entries.unshift({ id: id(), ts, text, layer, source, ids, recalls: 0, status: 'active' })
}
export function summarize(s, force = false) {
  const m = s.memory
  const log = s.chat.messages.slice(m.cursor, m.cursor + 40)
  if (!m.enabled || !log.length || (!force && log.length < m.every)) return false
  const lines = log.map((x) => (x.role === 'user' ? '小窝里的我' : '屏幕外玩家') + '：' + x.text.slice(0, 95))
  remember(
    s,
    lines.join('\n'),
    1,
    '对话摘记',
    log.map((x) => x.id),
  )
  // An explicit manual review can recover promises from older game chats.
  if (force)
    for (const message of log)
      for (const promise of localPromises(message)) capturePromise(m.todos, promise, message)
  m.cursor += log.length
  return true
}
export function status(m, e) {
  if (e.status === 'archived') return 'archived'
  return e.layer < 4 && Math.exp((-m.decay * Math.max(0, day() - day(e.recalledAt ?? e.ts))) / e.layer) < 0.35
    ? 'sleeping'
    : 'active'
}
export function recall(m, q) {
  if (!m.enabled) return []
  const words =
    q.match(/[\p{L}\d]{2,}/gu)?.flatMap((w) => Array.from(w.slice(1), (_, i) => w.slice(i, i + 2))) ?? []
  return m.entries
    .filter((e) => e.ts <= now() && e.status !== 'archived')
    .map((e) => {
      const hits = words.filter((w) => e.text.includes(w)).length
      const age = Math.max(0, day() - day(e.recalledAt ?? e.ts))
      const score = e.layer + hits * 3 + Math.exp(-age * m.decay) * 2
      return { e, score: !hits && status(m, e) === 'sleeping' ? 0 : score }
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, m.limit)
    .map((x) => x.e)
}
export function visit(s) {
  const p = s.player,
    t = now(),
    prev = p.lastVisitTs,
    delta = prev === null ? 0 : day(t) - day(prev)
  if (delta > 0) p.loginDays = delta === 1 ? p.loginDays + 1 : 1
  if (prev !== null && t - prev >= 1800000)
    p.offlineLogs.unshift({
      ts: t,
      text: '离开 ' + Math.floor((t - prev) / 60000) + ' 分钟后，他又打开了小窝。',
    })
  if (p.passEnd < day()) {
    s.character.unlockedPerms = s.character.unlockedPerms.filter((k) => k !== 'pass')
    delete p.passEnd
  }
  if (p.passEnd >= day() && p.lastClaim < day()) {
    p.wishCoins += 5
    p.lastClaim = day()
    p.offlineLogs.unshift({ ts: t, text: '小月卡到账 5 枚兑换币' })
  }
  p.lastVisitTs = t
  recount(s)
}
export function recount(s) {
  const month = (t) => new Date(t).toDateString().slice(4, 7) + new Date(t).getFullYear()
  s.player.monthlySpent = s.player.bills
    .filter((b) => month(b.ts) === month(now()))
    .reduce((sum, b) => sum + b.amount, 0)
}
export function bill(s, name, amount, memo) {
  const p = s.player
  p.bills.unshift({ id: id(), name, amount, memo, ts: now() })
  p.totalSpent += amount
  p.vipLevel = Math.max(p.vipLevel, Math.floor(p.totalSpent / 500))
  recount(s)
  remember(s, '为她买了' + name + '，¥' + amount + '。' + memo, 2, '账单')
}
export function grant(s, k) {
  const r = s.room,
    p = s.player,
    c = s.character
  r.wishlist = r.wishlist.filter((x) => x !== k)
  if (find(suits(s), k)) add(c.unlockedOutfits, k)
  else if (Object.hasOwn(foods, k)) {
    r.tableSnack = { id: k, stage: 0 }
    add(r.snacks, k)
    place(s, 'table')
    p.interactionStats.gifts++
    remember(s, '把' + foods[k] + '放在了圆桌上。', 2, '投喂')
  } else if (toys.includes(k) || k === 'box') {
    add(r.toyboxItems, k)
    add(r.unlockedItems, k)
  } else if (find(stock, k)) {
    add(c.unlockedPerms, k)
    if (k === 'pass') {
      p.passEnd = day() + 29
      p.lastClaim = day()
      p.wishCoins += 5
    }
    if (k === 'set') {
      grant(s, 'box')
      grant(s, 'rabbit')
    }
    if (k === 'vault') toys.forEach((t) => grant(s, t))
  }
}
export function unlock(s, all) {
  const c = s.character,
    r = s.room
  const hadPass = owned(s, 'pass')
  c.unlockedPerms = []
  c.unlockedOutfits = [outfits[0].id, ...gifts]
  r.unlockedItems = [...essentials, ...s.story.album.map((x) => 'token' + x.index)]
  r.toyboxItems = []
  if (c.action === '抱玩偶') c.action = '发呆'
  delete r.heldToy
  if (all) {
    suits(s).forEach((x) => grant(s, x.id))
    for (const k of ['set', 'vault', 'touch', 'pass'])
      if (k === 'pass' && hadPass) add(c.unlockedPerms, k)
      else grant(s, k)
  } else {
    c.currentOutfitId = outfits[0].id
    r.placedItems = r.placedItems.filter((x) => r.unlockedItems.includes(x.key))
    r.wallpaper = 0
    delete s.player.passEnd
    s.results = []
  }
}
export function pull(s, count, random = Math.random) {
  const g = s.gm,
    a = s.player.gachaStats,
    pool = suits(s),
    pick = (list) => list[Math.floor(random() * list.length)]
  const force = g.forceNextResult
  g.forceNextResult = 'none'
  s.results = Array.from({ length: count }, (_, i) => {
    const nth = ++a.pityCounter,
      rate = Math.min(1, g.ssrRate + Math.max(0, nth - g.softPity) * 0.06)
    const roll = random(),
      forced = i === 0 && force !== 'none'
    let rarity = 'R',
      key,
      name,
      off = false
    if (forced || nth >= g.hardPity || roll < rate) {
      rarity = 'SSR'
      a.ssrCount++
      a.pityCounter = 0
      off = forced ? force === 'off' : !a.guaranteedUp && random() >= g.upRate
      if (off) a.offBannerCount++
      a.guaranteedUp = off
      key = off
        ? pick(pool.filter((o) => o.rarity === 'SSR' && o.id !== g.currentUpOutfitId)).id
        : g.currentUpOutfitId
    } else if (roll < rate + g.srRate) {
      rarity = 'SR'
      key = pick(pool.filter((o) => o.rarity === 'SR')).id
    } else key = pick(toys)
    a.totalPulls++
    name = find(pool, key)?.name ?? furniture[key][0]
    const fresh = !owned(s, key) && !s.room.toyboxItems.includes(key)
    const coins = fresh ? 0 : { R: 3, SR: 15, SSR: 60 }[rarity]
    s.player.wishCoins += coins
    grant(s, key)
    return { key, name, rarity, fresh, coins, off }
  })
  bill(s, '扭蛋 × ' + count, poolCosts[count], '想给你抽到' + find(pool, g.currentUpOutfitId).name)
  remember(s, '扭蛋结果：' + s.results.map((x) => x.name).join('、'), 2, '扭蛋')
}
export function settle(s, mid, value) {
  const msg = find(s.chat.messages, mid),
    t = msg?.task
  if (!t || msg.done) return false
  if (t.kind === 'PAY') {
    if (!owned(s, t.key)) {
      bill(s, t.name, t.price, value || t.memo || '你喜欢就好')
      grant(s, t.key)
    }
  } else if (t.kind === 'NOTE') {
    const text = value || t.memo || '今天也很想你。'
    s.room.deskNotes.unshift({ text, ts: now() })
    place(s, 'desk')
    s.player.interactionStats.notes++
    remember(s, text, 3, '便条')
  } else if (t.kind === 'GIFT') grant(s, t.key)
  else if (t.kind === 'GACHA') pull(s, t.count)
  else throw Error('未知卡片')
  msg.done = true
  if (s.chat.pendingTask === mid) s.chat.pendingTask = null
  return true
}
function emptyStory() {
  return { route: -1, branch: -1, album: [], mail: [], pairs: [], best: 0 }
}
export function setMood(s, text) {
  const value = text.trim()
  if (value.length > 160) throw Error('心情最多 160 字')
  s.character.mood = value
  s.character.moodNew = !!value
}
export function affection(s) {
  const { album, mail, pairs } = s.story
  return album.length * 5 + mail.length + pairs.length * 2
}
export function checkIn(s, kind, moves = 0) {
  const a = s.story,
    today = day(now())
  if (kind === 'pairs') {
    if (!Number.isInteger(moves) || moves < 6) throw Error('配对还没有完成')
    a.best = a.best ? Math.min(a.best, moves) : moves
  } else if (kind !== 'mail') throw Error('未知奖励')
  if (a[kind].includes(today)) return false
  a[kind].push(today)
  return true
}
export function startDate(s, scene) {
  if (!Number.isInteger(scene) || !dates[scene]) throw Error('约会地点无效')
  s.story.route = scene
  s.story.branch = -1
}
export function chooseDate(s, choice) {
  const a = s.story
  if (a.route === -1 || ![0, 1].includes(choice)) throw Error('请重新选择约会')
  if (a.branch === -1) {
    a.branch = choice
    return null
  }
  const index = a.route * 4 + a.branch * 2 + choice
  const item = souvenirs[index],
    c = s.character
  const fresh = !a.album.some((card) => card.index === index)
  if (fresh) {
    const { currentHairId, currentOutfitId, hairColorHex, eyeColorHex, expression } = c
    a.album.unshift({
      index,
      ts: now(),
      currentHairId,
      currentOutfitId,
      hairColorHex,
      eyeColorHex,
      expression,
    })
    add(s.room.unlockedItems, 'token' + index)
    remember(
      s,
      '在「' +
        dates[a.route].name +
        '」的约会里，她选择了「' +
        item.first +
        '」和「' +
        item.choice +
        '」，收下了' +
        item.name +
        '。',
      2,
      '约会',
    )
  }
  c.action = item.action
  a.route = a.branch = -1
  return { index, fresh }
}
function validStory(s) {
  const { route, branch, album, mail, pairs, best } = s.story
  return (
    Number.isInteger(route) &&
    route >= -1 &&
    route < dates.length &&
    [-1, 0, 1].includes(branch) &&
    (route !== -1 || branch === -1) &&
    Number.isSafeInteger(best) &&
    best >= 0 &&
    [mail, pairs].every((list) => list.every(Number.isSafeInteger) && new Set(list).size === list.length) &&
    new Set(album.map((x) => x.index)).size === album.length &&
    album.every(
      (x) =>
        Number.isInteger(x.index) &&
        souvenirs[x.index] &&
        Number.isFinite(x.ts) &&
        find(styles(s), x.currentHairId) &&
        find(suits(s), x.currentOutfitId) &&
        Object.hasOwn(faceNames, x.expression) &&
        [x.hairColorHex, x.eyeColorHex].every((hex) => /^#[0-9a-f]{6}$/i.test(hex)),
    )
  )
}

function validate(s) {
  if (s?.schemaVersion !== 2) throw Error('请选择小窝 V2 存档')
  function shape(v, sample) {
    if (Array.isArray(sample)) {
      if (!Array.isArray(v)) throw Error('存档列表无效')
      return
    }
    if (sample === null) return
    if (
      typeof v !== typeof sample ||
      v == null ||
      Array.isArray(v) ||
      (typeof v === 'number' && !Number.isFinite(v))
    )
      throw Error('存档字段不完整')
    if (typeof sample === 'object') for (const k of Object.keys(sample)) shape(v[k], sample[k])
  }
  if (s?.room && s.room.heldPet == null) s.room.heldPet = 'cat'
  if (s.story === undefined) s.story = emptyStory()
  if (s.character) {
    s.character.mood ??= ''
    s.character.moodNew ??= !!s.character.mood
  }
  if (s.memory) {
    s.memory.todos ??= []
    s.memory.aiCursor ??= 0
  }
  shape(s, defaults())
  const c = s.character,
    g = s.gm,
    r = s.room,
    p = s.player
  const validInt = (n) => Number.isSafeInteger(n) && n >= 0
  const validText = (n) => typeof n === 'string'
  const validTask = (t) =>
    t == null ||
    (['PAY', 'GACHA', 'NOTE', 'GIFT'].includes(t.kind) &&
      (t.kind !== 'GACHA' || [1, 10].includes(t.count)) &&
      (t.kind !== 'PAY' || (validInt(t.price) && validText(t.name) && validText(t.key))) &&
      (t.kind !== 'GIFT' || Object.hasOwn(foods, t.key)))
  if (
    ![r.wallpaper, r.floor, r.windowScene].every(validInt) ||
    ![s.memory.cursor, s.memory.aiCursor].every(
      (index) => validInt(index) && index <= s.chat.messages.length,
    ) ||
    !validLedger(s.memory.todos) ||
    !Object.values(g.customPrices).every(validInt) ||
    ![p.bills, p.offlineLogs, r.deskNotes, r.diaryEntries].every((a) =>
      a.every((e) => Number.isFinite(e.ts)),
    ) ||
    !s.results.every(
      (v) =>
        ['SSR', 'SR', 'R'].includes(v.rarity) &&
        validInt(v.coins) &&
        (toys.includes(v.key) || find(suits(s), v.key)),
    ) ||
    !s.memory.entries.every(
      (e) =>
        [1, 2, 3, 4].includes(e.layer) && validInt(e.recalls) && validText(e.id) && Number.isFinite(e.ts),
    ) ||
    !s.chat.messages.every(
      (m) =>
        validTask(m.task) &&
        Number.isFinite(m.ts) &&
        validText(m.id) &&
        (m.finishedTodos === undefined || validInt(m.finishedTodos)),
    ) ||
    ![...r.unlockedItems, ...r.toyboxItems].every((k) => Object.hasOwn(furniture, k)) ||
    (r.tableSnack !== null &&
      (!Object.hasOwn(foods, r.tableSnack.id) || ![0, 1, 2].includes(r.tableSnack.stage))) ||
    !c.customHairs.every((a) => Array.isArray(a.hairFront)) ||
    !c.customOutfits.every((a) => Array.isArray(a.outfitMain)) ||
    !find(styles(s), c.currentHairId) ||
    !find(suits(s), c.currentOutfitId) ||
    find(suits(s), g.currentUpOutfitId)?.rarity !== 'SSR' ||
    ![c.hairColorHex, c.eyeColorHex, ...c.savedEyeSwatches, ...c.savedHairSwatches].every((x) =>
      /^#[a-f\d]{6}$/i.test(x),
    ) ||
    !Object.hasOwn(faceNames, c.expression) ||
    c.mood.length > 160 ||
    !validStory(s) ||
    !r.placedItems.every(
      (i) => Object.hasOwn(furniture, i.key) && Number.isFinite(i.x) && Number.isFinite(i.y),
    ) ||
    !s.memory.entries.every((e) => typeof e.text === 'string' && Array.isArray(e.ids)) ||
    !s.chat.messages.every((m) => typeof m.text === 'string' && ['user', 'assistant'].includes(m.role)) ||
    !p.bills.every((b) => Number.isFinite(b.amount) && b.amount >= 0) ||
    !['mock', 'phone', 'api'].includes(g.apiConfig.mode)
  )
    throw Error('存档内容有误')
  for (const card of s.story.album) add(r.unlockedItems, 'token' + card.index)
  for (const k of essentials) add(r.unlockedItems, k)
  for (const k of gifts) add(c.unlockedOutfits, k)
  if (!pets.includes(r.heldPet)) r.heldPet = 'cat'
  if (!toys.includes(r.heldToy)) delete r.heldToy
  if (c.action === '撸猫') c.action = '抱抱'
  return s
}
export function createStore(key, name, active) {
  let raw = localStorage.getItem(key)
  let state = raw ? validate(JSON.parse(raw)) : defaults(name)
  const listeners = new Set()
  function write(next) {
    if (!active()) throw Error('账号已切换，请重新进入')
    if (localStorage.getItem(key) !== raw) throw Error('其他窗口修改了存档，请重新进入')
    const data = JSON.stringify(next)
    try {
      localStorage.setItem(key, data)
    } catch {
      throw Error('存储空间不足，进度未写入，请备份存档')
    }
    raw = data
    state = next
    listeners.forEach((fn) => fn(state))
  }
  return {
    get: () => state,
    update(fn) {
      const draft = structuredClone(state)
      fn(draft)
      write(draft)
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    backup: () => JSON.stringify(state, null, 2),
    restore(input) {
      const data = validate(JSON.parse(input))
      data.gm.apiConfig.mode = 'mock'
      delete data.gm.apiConfig.apiKey
      write(data)
    },
  }
}
