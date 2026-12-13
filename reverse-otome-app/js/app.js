import * as S from './store.js?v=5'
import {
  art,
  paletteRoom,
  furniture,
  pets,
  decorations,
  faceNames,
  foods,
  toys,
  poolCosts,
  dates,
  souvenirs,
  moods,
  dailyMail,
  loveLetters,
} from './roomData.js?v=2'
import {
  paint,
  drawDoll,
  actorRenderer,
  machineRenderer,
  scenery,
  derivePixelRamp,
  toHSL,
  hexColor,
  normalizeGrid,
} from './pixelEngine.js?v=2'
import {
  ask, generateSummary, testChatApi, normalizeChatApiUrl, night, moodIndex, suggestedDate, worldbooks,
} from './aiBridge.js?v=5'
import { addTodo, actorLabels, applyLedgerReply, capturePromise, toggleTodo } from './memoryLedger.js?v=1'

const $ = (sel) => document.querySelector(sel)
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icons = {
  room: 'M3 10L12 3L21 10V21H15V15H9V21H3Z',
  chat: 'M5 4H19Q22 4 22 7V15Q22 18 19 18H11L5 22V18Q2 18 2 15V7Q2 4 5 4ZM7 10H17M7 13H13',
  wardrobe: 'M8 3Q12 9 16 3L22 7L19 12L17 11V21H7V11L5 12L2 7Z',
  gacha: 'M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M4 16L20 8M8 9L9 7L11 7',
  shop: 'M5 8H19L21 21H3ZM9 10V6A3 3 0 0 1 15 6V10',
  profile: 'M8 7A4 4 0 1 0 16 7A4 4 0 1 0 8 7M4 21Q4 14 12 14Q20 14 20 21Z',
  back: 'M15 4L7 12L15 20',
  send: 'M4 12L12 4L20 12M12 4V21',
  plus: 'M4 12H20M12 4V20',
  edit: 'M4 20L5 15L17 3L21 7L9 19ZM14 6L18 10',
  memory: 'M6 3H19V21H6A2 2 0 0 1 4 19V5A2 2 0 0 1 6 3ZM8 3V21M11 8H16M11 12H16',
  gm: 'M10 2H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5ZM8.5 12A3.5 3.5 0 1 0 15.5 12A3.5 3.5 0 1 0 8.5 12',
}
const icon = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[k] + '"/></svg>'
const btn = (a, t, cls = '', attr = '') =>
  `<button type="button" class="${cls}" data-a="${esc(a)}" ${attr}>${t}</button>`
const ib = (a, k, label) => btn(a, icon(k), 'icon', 'aria-label="' + label + '" title="' + label + '"')
const row = (...x) =>
  '<div class="row">' +
  x
    .map((t) =>
      typeof t === 'string' && /^<(?:button|canvas|small|span|strong>|b>|h2>|input|div)/.test(t)
        ? t
        : '<span>' + esc(t) + '</span>',
    )
    .join('') +
  '</div>'
const card = (title, html) => '<article><h3>' + title + '</h3>' + html + '</article>'
const choices = (keys, labels, key, action) =>
  '<div class="tabs">' +
  keys.map((k, i) => btn(action + ':' + k, labels[i], k === key ? 'active' : '')).join('') +
  '</div>'
const timeFormat = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const fmt = (t) => timeFormat.format(t)
const select = (name, items, value) =>
  `<select aria-label="${name}" name="${name}">${items.map(([v, label]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`
const input = (name, label, val = '', type = 'text', extra = '') =>
  `<label>${label}<input name="${name}" value="${esc(val)}" type="${type}" ${extra}></label>`
const num = (name, label, v, max = 99999999, min = 0, step = 1) =>
  input(name, label, v, 'number', `required min="${min}" max="${max}" step="${step}"`)
const form = (name, content, submit = '保存') =>
  `<form data-f="${name}">${content}<button class="primary">${submit}</button></form>`
const pic = (k) => '<canvas data-art="' + esc(k) + '"></canvas>'
const doll = (scale = 4, h = '', o = '') =>
  `<canvas data-scale="${scale}" data-hair="${esc(h)}" data-suit="${esc(o)}"></canvas>`
const dialog = $('dialog')
let timeout
function toast(t) {
  const el = $('output')
  el.textContent = t
  el.hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => (el.hidden = true), 3000)
}
function modal(title, html) {
  dialog.innerHTML = row('<h2>' + esc(title) + '</h2>', btn('close', '×', 'close')) + html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  draw(dialog)
}
const titles = {
  room: '像素小窝',
  chat: '屏幕那边',
  wardrobe: '试衣间',
  gacha: '心愿扭蛋',
  shop: '小窝商店',
  profile: '他的档案',
  gm: '策划后台',
}
const navs = ['小窝', '对话', '试衣', '扭蛋', '商城', '档案']
const host = window.parent
let persona,
  store,
  secret = '',
  s,
  c,
  p,
  r,
  g,
  all,
  hairList,
  items
let page = 'room',
  tab = 'hair',
  shopTab = 'shop',
  color = 'hair',
  tryOn = '',
  plain = false,
  diy = false,
  selected = '',
  busy = false,
  summaryRequest,
  rolling = false,
  showResults = false,
  drag,
  craft = [],
  part = '',
  timer,
  draft = '',
  currentAsset = 0
const frame = window.frameElement
const active = () => !frame || frame.isConnected
const update = (fn) => store.update(fn)
const { find, owned, now } = S
let profiles = [],
  account,
  buddy,
  match,
  gateStep = '',
  session = 0,
  pending
const typedKey = (v) => typeof v + ':' + String(v)
const recordKey = (user, char) => 'otome:v2:' + JSON.stringify([typedKey(user.id), typedKey(char.id)])
// Only character cards are used. Never use the mini-game context bridge, chats or phone memories.
async function readProfiles(chosen) {
  let timeout
  try {
    return await Promise.race([
      fetchProfiles(chosen),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(Error('读取角色档案超时，请重试')), 10000)
      }),
    ])
  } finally {
    clearTimeout(timeout)
  }
}
async function fetchProfiles(chosen) {
  await host.waitForDB?.()
  let records = []
  const table = host.db?.characters
  if (chosen && table?.where && table.get) {
    // Revalidate ownership, including ambiguous string/number USER ids,
    // without loading every other character's full card and avatar again.
    const [users, selected] = await Promise.all([
      table.where('type').equals('user').toArray(),
      table.get(chosen.id),
    ])
    records = selected?.type === 'char' ? [...users, selected] : users
  } else if (table) records = await table.toArray()
  else if (frame) throw Error('角色档案暂时不可用')
  else {
    records = await new Promise((resolve, reject) => {
      const req = indexedDB.open('WanWanDB')
      req.onupgradeneeded = () => req.transaction.abort()
      req.onerror = () => resolve([])
      req.onsuccess = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('characters')) {
          db.close()
          return resolve([])
        }
        const read = db.transaction('characters', 'readonly').objectStore('characters').getAll()
        read.onsuccess = () => resolve(read.result)
        read.onerror = () => reject(read.error)
        db.close()
      }
    })
  }
  return records
    .filter((x) => ['user', 'char'].includes(x.type) && !x.deleted && !x.isDeleted && x.id != null)
    .map((x) => ({
      id: x.id,
      ownerUid: x.ownerUid,
      type: x.type,
      name: String(x.nick || x.name || '未命名'),
      avatar: String(x.avatar || ''),
      label: String(x.type === 'user' ? x.identity?.account || '' : x.role || x.group || ''),
      persona: [x.name, x.role, x.description, x.personality, x.scenario, x.persona]
        .filter((v) => typeof v === 'string')
        .join('\n')
        .slice(0, 24000),
    }))
}
function linked(user, char, cards = profiles) {
  if (!user || !char || user.type !== 'user' || char.type !== 'char') return false
  if (char.ownerUid == null || char.ownerUid === user.id) return true
  return (
    String(char.ownerUid) === String(user.id) &&
    !cards.some((u) => u.type === 'user' && u.id === char.ownerUid)
  )
}
function avatar(person, chatRole) {
  const uri = person.avatar
  const valid = /^(?:https?:\/\/|blob:|data:image\/(?:png|jpe?g|webp|gif|avif);base64,)/i.test(uri)
  return (
    '<span class="avatar" aria-label="' +
    esc(person.name) +
    '">' +
    esc(Array.from(person.name)[0]) +
    (valid
      ? '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" ' +
        (chatRole ? 'data-avatar="' + chatRole + '"' : 'src="' + esc(uri) + '"') +
        ' alt="' +
        esc(person.name) +
        '">'
      : '') +
    '</span>'
  )
}
document.addEventListener(
  'error',
  (e) => {
    if (e.target.matches?.('.avatar img')) e.target.remove()
  },
  true,
)
function personRow(person, action, sub, marked = false) {
  return btn(
    action,
    avatar(person) +
      '<span><b>' +
      esc(person.name) +
      '</b><small>' +
      esc(sub) +
      '</small></span><em>' +
      (marked ? '✓' : '›') +
      '</em>',
    'person' + (marked ? ' marked' : ''),
    marked ? 'aria-pressed="true"' : '',
  )
}
function settings() {
  modal(
    '小窝设置',
    card('登录账号', personRow(account, 'accounts', '切换账号')) +
      card('屏幕那边的玩家', personRow(buddy, 'player', '重新匹配角色')) +
      btn('chatApi', 'API 设置', 'wide') +
      btn('memory', '小窝记忆库', 'wide') +
      btn('worldbooks', '全局世界书', 'wide') +
      btn('go:gm', '策划后台 · 存档', 'wide') +
      btn('profiles', '打开角色档案', 'wide') +
      '<p>切换只影响小窝。每对账号和角色各自保存聊天、记忆、衣柜和账单。</p>',
  )
}
function showGate(step) {
  gateStep = step
  dialog.replaceChildren()
  const login = step === 'login'
  const records = profiles.filter((v) => (login ? v.type === 'user' : linked(account, v)))
  const title = login ? '登录小窝' : '匹配角色'
  const back = login ? (store ? 'cancelGate' : 'back') : 'accounts'
  const list = records
    .map((person) => {
      const key = profiles.indexOf(person)
      const sub = login
        ? person.label
          ? '@' + person.label
          : 'USER · ' + person.id
        : [person.label, 'CHAR · ' + person.id, recordKey(account, person) in localStorage ? '已有存档' : '']
            .filter(Boolean)
            .join(' · ')
      return personRow(person, (login ? 'login:' : 'match:') + key, sub, !login && match === person)
    })
    .join('')
  $('header').innerHTML =
    ib(back, 'back', '返回') + '<small>REVERSE OTOME</small><small>0' + (login ? 1 : 2) + '　/　02</small>'
  $('#shell').className = 'gate'
  $('nav').hidden = true
  for (const el of document.querySelectorAll('section')) {
    el.hidden = true
    el.innerHTML = ''
  }
  const gate = $('#gate')
  gate.hidden = false
  gate.innerHTML = `<div class="cover"><div class="stamp"><canvas></canvas></div>
 <div><small>PIXEL　/　ROOM</small><h1>像素小窝</h1><p>${login ? '这一次，换他来攻略你。' : esc(account.name) + '，谁会在屏幕那边等你？'}</p></div></div>
 <div class="gateList"><h2>${title}</h2><p>${login ? '选择角色档案中的微信账号登录。' : '选一位角色，开启你们独立的小窝。'}</p>
 ${list || '<p class="empty">还没有可用的 ' + (login ? 'USER 账号' : 'CHAR 角色') + '，请先在角色档案中创建。</p>'}
 ${!login && records.length ? btn('enter', '进入小窝 →', 'primary wide', match ? '' : 'disabled') : ''}
 ${store ? btn('cancelGate', '返回当前小窝', 'wide') : ''}
 ${btn('profiles', frame ? '管理角色档案 ↗' : '打开小手机', 'manage')}</div>`
  const d = S.defaults()
  drawDoll(gate.querySelector('canvas'), d.character, S.styles(d)[0], S.suits(d)[0], 3)
  $('main').scrollTop = 0
}
let previousAccount
async function selectProfiles(step) {
  if (busy || rolling) throw Error('请等本轮结束后再切换')
  summaryRequest?.abort()
  dialog.close()
  const list = await readProfiles()
  if (!active()) return
  profiles = list
  if (store && !gateStep) previousAccount = account
  match = null
  if (step === 'match') account = profiles.find((v) => v.type === 'user' && v.id === account?.id)
  showGate(account ? step : 'login')
}
function cancelGate() {
  account = previousAccount
  gateStep = ''
  go('room')
}
async function startSession() {
  const who = account,
    chosen = match
  const fresh = await readProfiles(chosen)
  if (!active() || who !== account || chosen !== match || gateStep !== 'match') return
  const user = fresh.find((v) => v.type === 'user' && v.id === who.id),
    char = fresh.find((v) => v.type === 'char' && v.id === chosen?.id)
  if (!linked(user, char, fresh)) {
    await selectProfiles('login')
    throw Error('角色档案已变动，请重新选择')
  }
  account = user
  match = char

  if (store) update((x) => (x.player.lastVisitTs = now()))
  const epoch = session + 1
  const next = S.createStore(recordKey(account, match), match.name, () => epoch === session && active())
  session = epoch
  try {
    next.update((x) => {
      if (!x.player.alias) x.player.nickname = match.name
      S.visit(x)
    })
  } catch (error) {
    session--
    throw error
  }
  store = next
  profiles = []
  buddy = match
  persona =
    '屏幕外玩家（匹配的角色档案）：' +
    buddy.name +
    ' ' +
    buddy.persona +
    '\n乙游内可攻略角色（用户档案）：' +
    account.name +
    '\n' +
    account.persona
  secret = ''
  draft = ''
  craft = []
  part = ''
  color = 'hair'
  tab = 'hair'
  shopTab = 'shop'
  drag = null
  gateStep = ''
  page = 'room'
  showResults = false
  tryOn = ''
  diy = false
  selected = ''
  plain = false
  document.getElementById('gate').replaceChildren()
  store.subscribe(render)
  render(store.get())
  $('main').scrollTop = 0
}
export async function init() {
  await Promise.all([host.TimeWorld?.init?.(), selectProfiles('login')])
  setInterval(() => {
    if (!store || gateStep || !active() || !p) return
    if ($('time')) $('time').textContent = fmt(now())
    if ($('.scene')) $('.scene').classList.toggle('night', night(r))
    if (S.day(p.lastVisitTs) !== S.day()) update(S.visit)
  }, 1000)
}
function exit() {
  pending?.abort()
  summaryRequest?.abort()
  if (store && active())
    try {
      update((x) => (x.player.lastVisitTs = now()))
    } catch {}
  if (frame) frame.dispatchEvent(new Event('otome-close'))
  else location.href = '../index.html'
}
window.addEventListener('pagehide', () => {
  pending?.abort()
  summaryRequest?.abort()
  if (store && active())
    try {
      update((x) => (x.player.lastVisitTs = now()))
    } catch {}
})
function appearance() {
  return { ...c, expression: c.action === '睡觉' && page === 'room' ? 'sleep' : c.expression }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
reduced.addEventListener('change', () => {
  if (rolling && reduced.matches) finish()
  else if (s && !gateStep) render(s)
})
function play(el, paintFrame, fps = 20) {
  const start = performance.now()
  let previous = -Infinity
  function tick(now) {
    if (!el.isConnected || el.closest('dialog:not([open])')) return
    if (now - previous >= 1000 / fps - 1) {
      paintFrame(reduced.matches ? 900 : now - start)
      previous = now
    }
    if (!reduced.matches) requestAnimationFrame(tick)
  }
  tick(start)
}
const actor = (action, scale = 2, outfit = '') =>
  `<canvas data-look="${esc(outfit)}" data-actor="${esc(action)}" data-size="${scale}"></canvas>`
const gestures = [
  '挥手',
  '行礼',
  '比心',
  '托腮',
  '捧花',
  '喝茶',
  '拍照',
  '跳舞',
  '伸懒腰',
  '许愿',
  '害羞',
  '抱抱',
]
const gestureNames = {
  行礼: '轻轻行礼',
  比心: '双手比心',
  托腮: '托腮想你',
  挥手: '轻轻招手',
  跳舞: '随歌摇摆',
  伸懒腰: '舒展肩颈',
  捧花: '捧花闻香',
  喝茶: '小口喝茶',
  抱抱: '抱抱宠物',
}
function interactions(tab = '动作') {
  const tabs = ['动作', '表情', '宠物', '摆件']
  const list =
    tab === '动作'
      ? gestures.map((k) =>
          btn('act:' + k, actor(k, 1.45) + (gestureNames[k] || k), c.action === k ? 'picked' : ''),
        )
      : tab === '表情'
        ? Object.entries(faceNames).map(([k, label]) =>
            btn(
              'face:' + k,
              '<span class="faceCut"><canvas data-face="' + k + '" data-scale="3.6"></canvas></span>' + label,
              c.expression === k ? 'picked' : '',
            ),
          )
        : (tab === '宠物' ? pets : decorations).map((k) =>
            btn(
              (pets.includes(k) ? 'hug:' : 'use:') + k,
              pic(k) +
                furniture[k][0] +
                '<small>' +
                (pets.includes(k) ? '抱一抱' : furniture[k][3]) +
                '</small>',
            ),
          )
  modal(
    '小窝互动',
    choices(tabs, tabs, tab, 'interact') + '<div class="grid gestures">' + list.join('') + '</div>',
  )
}
function hug(k) {
  dialog.close()
  update((x) => {
    x.room.heldPet = k
    S.place(x, k)
    x.character.action = '抱抱'
    S.remember(x, '她抱了抱' + furniture[k][0], 1)
  })
}
function feedback(task) {
  if (task.kind === 'GACHA') return animate()
  const label = { PAY: '购买成功', GIFT: '收到点心', NOTE: '收到便条', EXCHANGE: '兑换成功' }[task.kind]
  document.querySelector('.parcel')?.remove()
  const el = document.createElement('div')
  el.className = 'parcel'
  el.setAttribute('role', 'status')
  const outfit = find(all, task.key)
  const artKey = foods[task.key] ? task.key + '0' : art[task.key] ? task.key : 'present'
  el.innerHTML =
    '<div>' +
    actor('收礼', 2.85) +
    '<i>' +
    (outfit ? doll(1.1, '', task.key) : pic(artKey)) +
    '</i><b>' +
    esc(label) +
    '</b><span>' +
    esc(task.name || '新留言') +
    '</span></div>'
  $('#shell').appendChild(el)
  draw(el)
  setTimeout(() => el.remove(), 2100)
}
const scenePreviews = new Map()
function draw(root) {
  // Assign shared avatar URLs directly, keeping large data URLs out of message HTML.
  root.querySelectorAll('img[data-avatar]').forEach((el) => {
    el.src = (el.dataset.avatar === 'user' ? account : buddy).avatar
  })
  root.querySelectorAll('[data-scene]').forEach((el) => {
    const index = +el.dataset.scene
    if (el.closest('.vignette')) return play(el, scenery(el, index), 14)
    if (!scenePreviews.has(index)) {
      const preview = document.createElement('canvas')
      scenery(preview, index)(1200)
      scenePreviews.set(index, preview)
    }
    const preview = scenePreviews.get(index)
    el.width = preview.width
    el.height = preview.height
    el.getContext('2d').drawImage(preview, 0, 0)
  })

  root
    .querySelectorAll('[data-machine]')
    .forEach((el) => play(el, machineRenderer(el, rolling ? bestResult().rarity : null), rolling ? 60 : 12))
  root.querySelectorAll('[data-actor]').forEach((el) => {
    const action = el.dataset.actor
    const look = el.dataset.photo ? s.story.album.find((card) => card.index === +el.dataset.photo) : c
    const suit = el.dataset.look === 'plain' ? null : find(all, el.dataset.look || look.currentOutfitId)
    const paintFrame = actorRenderer(el, look, find(hairList, look.currentHairId), suit, {
      action,
      scale: +el.dataset.size,
      pet: r.heldPet,
      food: r.tableSnack?.id,
      toy: el.dataset.token || r.heldToy,
      enter: root !== dialog || el.closest('.zoom'),
    })
    play(
      el,
      (ms) =>
        paintFrame(
          ms /
            ({ 挥手: 1850, 跳舞: 2350, 玩手机: 2000, 学习: 3850, 伸懒腰: 4300, 拍照: 3900 }[action] || 3200),
        ),
      root === dialog && !el.closest('.zoom') ? 10 : 24,
    )
  })

  root.querySelectorAll('[data-art]').forEach((el) => {
    const grid = art[el.dataset.art]
    if (!grid) return
    el.width = grid[0].length
    el.height = grid.length
    paint(el, grid, paletteRoom)
    const key = el.dataset.art
    if (pets.includes(key))
      play(
        el,
        (ms) => {
          const phase = ms % 4100
          el.getContext('2d').clearRect(0, 0, el.width, el.height)
          paint(
            el,
            art[key + (phase > 3500 ? 'Joy' : phase > 2000 && phase < 2200 ? 'Blink' : '')],
            paletteRoom,
          )
        },
        8,
      )
  })
  root.querySelectorAll('[data-scale]').forEach((el) => {
    const d = el.dataset,
      asset = d.craft ? craft[currentAsset] : null
    const hair = asset?.hairFront ? asset : find(hairList, d.hair || c.currentHairId)
    const suit = asset?.outfitMain
      ? asset
      : d.suit === 'plain'
        ? null
        : find(all, d.suit || c.currentOutfitId)
    drawDoll(el, d.face ? { ...c, expression: d.face } : appearance(), hair, suit, +d.scale)
  })
}
function go(k, preview = '') {
  dialog.close()
  if (k !== 'gacha') {
    rolling = false
    clearTimeout(timer)
    showResults = false
  }
  $('.parcel')?.remove()
  page = k
  diy = false
  selected = ''
  tryOn = preview
  plain = false
  $('main').scrollTop = 0
  render(s)
}
function render(state) {
  if (gateStep) return
  $('#gate').hidden = true
  $('nav').hidden = false
  s = state
  c = s.character
  p = s.player
  r = s.room
  g = s.gm
  all = S.suits(s)
  hairList = S.styles(s)
  items = S.products(s)
  const top = $('main').scrollTop
  $('#shell').className = page
  $('header').innerHTML =
    ib('back', 'back', page === 'room' ? '退出小窝' : '返回小窝') +
    '<div><small>REVERSE OTOME　/　0' +
    (Object.keys(titles).indexOf(page) + 1) +
    '</small><h1>' +
    titles[page] +
    '</h1></div>' +
    (page === 'room'
      ? '<time>' + fmt(now()) + '</time>' + ib('memory', 'memory', '记忆库') + ib('settings', 'gm', '设置')
      : page === 'chat'
        ? btn('chatApi', 'API 设置') + btn('memory', '记忆库')
        : page === 'profile'
          ? btn('settings', '设置')
          : '<small>DAY　' + p.loginDays + '</small>')
  $('nav').innerHTML = Object.keys(titles)
    .slice(0, 6)
    .map((k, i) => btn('go:' + k, icon(k) + navs[i], page === k ? 'here' : ''))
    .join('')
  document.querySelectorAll('section').forEach((el) => {
    el.hidden = el.id !== 'view-' + page
    el.innerHTML = ''
  })
  const view = $('#view-' + page)
  view.innerHTML = { room, chat, wardrobe, gacha, shop, profile, gm }[page]()
  draw(view)
  $('main').scrollTop = top
  if (page === 'chat') $('.messages').scrollTop = $('.messages').scrollHeight
}
function compose() {
  return (
    '<form class="compose" data-f="send">' +
    ib('tools', 'plus', '互动卡片') +
    '<input aria-label="消息" name="text" maxlength="2000" placeholder="和' +
    esc(p.nickname) +
    '说点什么…" value="' +
    esc(draft) +
    '" required autocomplete="off"><button aria-label="发送" class="round" ' +
    (busy ? 'disabled' : '') +
    '>' +
    icon('send') +
    '</button></form>'
  )
}
const actions = ['发呆', '睡觉', '玩手机', '吃东西', '学习', '更多']
function room() {
  const last = s.chat.messages.at(-1)
  const lamp = r.placedItems.find((i) => i.key === 'lamp')
  const sleeping = !diy && c.action === '睡觉' && r.placedItems.some((i) => i.key === 'bed')
  const scenery = ['晴空', '落日', '雨夜'][r.windowScene]
  return `<div class="roomTop">${btn('player', avatar(buddy) + '<span>' + esc(p.nickname) + '</span> ⌄', 'mini')}<span>${scenery} · ${esc(c.action)}</span>${btn('diy', diy ? '完成' : icon('edit') + ' 布置', 'pill')}</div>
 <div style="--lamp-x:${lamp?.x ?? 38}%;--lamp-y:calc(${lamp?.y ?? 49}% - 42px)" class="scene wall${r.wallpaper} ${night(r) ? 'night' : ''} ${diy ? 'editing' : ''}">
 <div class="ground floor${r.floor}"></div><div class="rug">♡</div>
 <div class="sky sky${r.windowScene}"><i></i><b></b><div></div></div><div class="picture">♡</div><div class="hanging">✦　✧　✦</div>
 ${r.placedItems
   .map(({ key, x, y, flip }) => {
     if (!diy && ((c.action === '抱抱' && key === r.heldPet) || (c.action === '抱玩偶' && key === r.heldToy)))
       return ''
     const snack = r.tableSnack
     const extra =
       key === 'bed' && sleeping
         ? '<span class="tucked">' + actor('睡觉') + '</span><em>z Z</em>'
         : key === 'table' && snack
           ? pic(snack.id + snack.stage)
           : key === 'desk' && r.deskNotes.length
             ? '<em>✉</em>'
             : ''
     return btn(
       'item:' + key,
       pic(key) + extra,
       'object ' + (pets.includes(key) ? 'pet ' : '') + key + (selected === key ? ' chosen' : ''),
       `aria-label="${furniture[key][0]}" style="left:${x}%;top:${y}%;z-index:${Math.round(y)};--flip:${flip ? -1 : 1}"`,
     )
   })
   .join('')}
 ${sleeping ? '' : btn('poke', actor(diy ? '发呆' : c.action, 2.55) + '<b>' + ({ 抱抱: '♡', 害羞: '♥', 跳舞: '♫', 许愿: '✦', 比心: '♥', 挥手: '♡' }[c.action] || '') + '</b>', 'doll', 'aria-label="摸摸头"')}
  </div>
 ${
   diy
     ? decor()
     : choices(actions, actions, actions.includes(c.action) ? c.action : '更多', 'act') +
       btn(
         'go:chat',
         '<b>' +
           esc(last?.role === 'user' ? '我' : p.nickname) +
           '</b><span>' +
           esc(busy ? '等待 API 回复…' : last?.text || '打开对话') +
           '</span> ›',
         'snippet',
       ) +
       compose()
 }`
}
function decor() {
  return (
    row(
      btn('cycle:wallpaper', '换墙纸'),
      btn('cycle:floor', '换地板'),
      btn('cycle:windowScene', '换窗景'),
      btn('auto', '自动昼夜'),
    ) +
    row(
      selected ? furniture[selected][0] : '拖动家具 · 点选后可翻转',
      selected ? btn('flip', '翻转') + btn('remove', '收起') : '',
    ) +
    '<div class="tabs">' +
    r.unlockedItems
      .filter((k) => !r.placedItems.some((i) => i.key === k))
      .map((k) => btn('place:' + k, pic(k) + furniture[k][0], 'decorItem'))
      .join('') +
    '</div>'
  )
}
function action(a, item) {
  if (a === '吃东西' && (!r.tableSnack || r.tableSnack.stage >= 2)) {
    toolbox('food')
    return
  }
  update((x) => {
    if (item) S.place(x, item)
    if (a === '睡觉') S.place(x, 'bed')
    x.character.action = a
    if (a === '吃东西') {
      S.place(x, 'table')
      x.room.tableSnack.stage++
      S.remember(x, '她吃了' + foods[x.room.tableSnack.id], 1)
    }
  })
}
function ticket(m) {
  const t = m.task
  const destination = {
    NOTE: ['notes', '看便条'],
    GIFT: ['go:room', '去圆桌'],
    GACHA: ['go:gacha', '看扭蛋'],
    PAY: ['go:profile', '查账单'],
  }[t.kind]
  const action = m.done
    ? btn(destination[0], '✓ 已执行　' + destination[1] + ' ›')
    : btn('confirm:' + m.id, '✓ 确认已执行')
  return (
    '<article class="ticket ' +
    (t.wall ? 'wall' : t.kind === 'NOTE' ? 'paper' : '') +
    '"><small>' +
    (t.wall ? '访问受限　/　PASS' : esc(t.kind) + '　/　REQUEST') +
    '</small><h3>' +
    esc(m.text) +
    '</h3>' +
    esc(t.kind === 'PAY' ? t.memo : '') +
    action +
    '</article>'
  )
}
function moodStrip() {
  const mood = moods[moodIndex(c.mood)]
  const face = mood?.[1] || 'default'
  const unread = !s.story.mail.includes(S.day(now()))
  return (
    '<div class="feelBar">' +
    btn(
      'mood',
      '<span class="feelFace"><canvas data-face="' +
        face +
        '" data-scale="2.3"></canvas></span><span><b>我的心情</b><small>' +
        esc(c.mood || '写下此刻的感受') +
        '</small></span>' +
        icon('edit'),
      'feelEdit',
    ) +
    btn('journal', pic('token1') + '心动手账' + (unread ? '<i></i>' : ''), 'bookLink') +
    '</div>'
  )
}
function editMood() {
  modal(
    '我的心情',
    '<div class="feelList">' +
      moods
        .map(([title, face], i) =>
          btn(
            'feel:' + i,
            '<span class="feelFace"><canvas data-face="' +
              face +
              '" data-scale="2.5"></canvas></span>' +
              title,
            c.mood === title ? 'chosenMood' : '',
          ),
        )
        .join('') +
      '</div>' +
      '<form data-f="mood" class="feelForm"><label for="moodText">此刻的我 <small id="moodCount">' +
      c.mood.length +
      ' / 160</small></label><textarea maxlength="160" rows="3" name="feeling" id="moodText" placeholder="也可以自己写，比如今天很累，只想安静地被陪着。">' +
      esc(c.mood) +
      '</textarea>' +
      '<small>保存后，' +
      esc(p.nickname) +
      ' 会在下次回复时看到。心情会保留到你修改或清空，只在这段关系里生效。</small>' +
      '<div class="feelButtons">' +
      btn('clearMood', '清空') +
      '<button type="submit">仅保存</button><button class="rose" type="submit" value="react" ' +
      (busy ? 'disabled' : '') +
      '>让他现在回应</button></div></form>',
  )
}
function saveMood(value, react) {
  if (react && (!value || busy)) throw Error(busy ? '请等他回复后再试' : '先写下你的心情吧')
  update((x) => S.setMood(x, value))
  dialog.close()
  if (react) {
    if (page !== 'chat') go('chat')
    return send('', null, true)
  }
  toast(value ? '心情已保存，他下次回复时会看到' : '心情已清空')
}
function sceneArt(index) {
  return '<canvas data-scene="' + index + '"></canvas>'
}
function journal(tab = '约会') {
  const a = s.story,
    level = S.affection(s),
    next = loveLetters.find(([n]) => n > level)
  const tabs = ['约会', '收藏', '信箱', '翻牌']
  const status =
    '<div class="bond"><b>♡ 心动值 ' +
    level +
    '</b><small>' +
    (next ? '再攒 ' + (next[0] - level) + ' 点解锁来信' : '已解锁全部来信') +
    '</small></div>'
  let content = ''
  if (tab === '约会') {
    const rec = suggestedDate(s)
    const current =
      a.route >= 0 ? btn('resume', '继续上次的约会 · ' + dates[a.route].name + ' ›', 'wide rose') : ''
    content =
      current +
      '<p class="inviting">' +
      esc(p.nickname) +
      '　“' +
      dates[rec].invite +
      '”</p><div class="locations">' +
      dates
        .map((date, i) =>
          btn(
            'outing:' + i,
            sceneArt(i) +
              '<b>' +
              date.name +
              '</b><small>' +
              date.place +
              '　' +
              a.album.filter((x) => Math.floor(x.index / 4) === i).length +
              ' / 4</small>' +
              (i === rec ? '<em>为你推荐</em>' : ''),
          ),
        )
        .join('') +
      '</div><small>选一个地点，和屏幕外的他赴约。每个新结局解锁一张纪念照、一个摆件和 5 点心动值。</small>'
  } else if (tab === '收藏') {
    content =
      '<p class="inviting">约会纪念物　' +
      a.album.length +
      ' / 16</p><div class="relicGrid">' +
      souvenirs
        .map((item, i) => {
          const seen = a.album.some((card) => card.index === i)
          return btn(
            seen ? 'postcard:' + i : 'outing:' + item.scene,
            pic('token' + i) + '<small>' + (seen ? item.name : dates[item.scene].place) + '</small>',
            seen ? '' : 'sealed',
          )
        })
        .join('') +
      '</div><small>点亮的纪念物可回看、保存图片或摆进小窝。点击剪影可前往对应地点。</small>'
  } else if (tab === '信箱') {
    const today = S.day(now()),
      opened = a.mail.includes(today)
    content =
      btn(
        'mail:' + today,
        pic('token1') +
          '<span><b>今日来信</b><small>' +
          (opened ? '今天已拆开 · 再读一次' : '拆信获得 1 点心动值') +
          '</small></span>›',
        'letterRow daily',
      ) +
      '<h3>写给你的信</h3>' +
      loveLetters
        .map(([n, title], i) =>
          btn(
            'letter:' + i,
            pic('token' + [0, 10, 12, 15][i]) +
              '<span>' +
              title +
              '</span><small>' +
              (n > level ? '♡ ' + n + ' 解锁' : '阅读 ›') +
              '</small>',
            'letterRow',
            n > level ? 'disabled' : '',
          ),
        )
        .join('') +
      (a.mail.some((d) => d !== today)
        ? '<h3>往日信件</h3>' +
          a.mail
            .filter((d) => d !== today)
            .slice()
            .reverse()
            .map((d) =>
              btn(
                'mail:' + d,
                '第 ' +
                  (a.mail.indexOf(d) + 1) +
                  ' 封 · ' +
                  new Date(d * 86400000).toISOString().slice(0, 10) +
                  ' ›',
                'wide',
              ),
            )
            .join('')
        : '')
  } else {
    content =
      '<div class="matchIntro">' +
      pic('token15') +
      '<h2>心有灵犀</h2><p>翻开两张相同的纪念物，找齐六对。</p><small>最佳纪录　' +
      (a.best ? a.best + ' 步' : '等待挑战') +
      '　·　' +
      (a.pairs.includes(S.day(now())) ? '今日奖励已领' : '每天首次完成 +2 心动值') +
      '</small>' +
      btn('pairs', '开始翻牌', 'wide rose') +
      '</div>'
  }
  modal('心动手账', status + choices(tabs, tabs, tab, 'journal') + content)
}
function mailbox(n, special) {
  const a = s.story
  if (special && (!loveLetters[n] || S.affection(s) < loveLetters[n][0])) return
  let gained = false
  if (!special && !a.mail.includes(n)) {
    if (n !== S.day(now())) return journal('信箱')
    update((x) => {
      gained = S.checkIn(x, 'mail')
    })
  }
  const [, title, body] = special
    ? loveLetters[n]
    : [0, '写给屏幕里的你', dailyMail[((n % dailyMail.length) + dailyMail.length) % dailyMail.length]]
  modal(
    title,
    '<div class="stationery">' +
      pic('token1') +
      '<b>给 ' +
      esc(account.name) +
      '</b><p>' +
      body +
      '</p><div>—— ' +
      esc(p.nickname) +
      '</div></div>' +
      (gained ? '<p class="bonus">心动值 +1</p>' : '') +
      btn('journal:信箱', '回到信箱', 'wide'),
  )
}
function goDate(route, override = false) {
  const a = s.story
  if (a.route === route) return dateView()
  if (a.route >= 0 && !override)
    return modal(
      '还有一场未结束的约会',
      '<p>去新的地点会放弃「' +
        dates[a.route].name +
        '」的进度。</p>' +
        row(btn('resume', '继续上次'), btn('restart:' + route, '开始新约会', 'rose')),
    )
  update((x) => S.startDate(x, route))
  dateView()
}
function vignette(scene, action, card, token = '') {
  return (
    '<div class="vignette">' +
    sceneArt(scene) +
    '<canvas data-actor="' +
    action +
    '" data-size="3" data-token="' +
    token +
    '" ' +
    (card ? 'data-photo="' + card.index + '"' : '') +
    '></canvas></div>'
  )
}
function dateView() {
  const { route, branch } = s.story,
    date = dates[route]
  if (!date) return journal()
  const path = date.paths[branch]
  const list = path ? path.slice(2) : date.paths
  modal(
    date.name,
    vignette(route, path ? ['托腮', '害羞'][branch] : date.action) +
      '<div class="scriptLine"><b>' +
      esc(p.nickname) +
      '</b><p>' +
      (path ? path[1] : date.intro) +
      '</p></div>' +
      '<div class="responses">' +
      list.map(([name], i) => btn('answer:' + i, name + ' ›')).join('') +
      '</div>' +
      btn('journal', '稍后继续', 'wide'),
  )
}
function chooseAnswer(i) {
  let result
  update((x) => {
    result = S.chooseDate(x, i)
  })
  if (result) postcard(result.index, result.fresh, true)
  else dateView()
}
function postcard(i, fresh = false, live = false, hold = false) {
  const card = s.story.album.find((x) => x.index === i)
  if (!card) return journal('收藏')
  const item = souvenirs[i],
    date = dates[item.scene]
  modal(
    date.name,
    '<div class="photoPaper">' +
      vignette(item.scene, hold ? '纪念物' : item.action, live ? null : card, hold ? 'token' + i : '') +
      btn(
        'photoPose:' + i + '-' + Number(fresh) + '-' + Number(live) + '-' + Number(!hold),
        hold ? '原动作' : '捧起纪念物',
        'photoPose',
      ) +
      '<div class="photoTitle">' +
      pic('token' + i) +
      '<span><b>' +
      item.name +
      '</b><small>' +
      (live ? '这次约会' : '初次收集') +
      '　' +
      fmt(live ? now() : card.ts) +
      '</small></span>' +
      (fresh ? '<em>♡ +5</em>' : '') +
      '</div></div>' +
      '<div class="scriptLine"><small>' +
      item.first +
      '　›　' +
      item.choice +
      '</small><p>' +
      esc(p.nickname) +
      '　“' +
      item.line +
      '”</p></div>' +
      '<div class="responses">' +
      btn('display:' + i, '摆进小窝') +
      btn('savePhoto:' + i, '保存图片') +
      btn('journal:收藏', '回到收藏') +
      btn('shareDate:' + i, '和他聊聊', 'rose', busy ? 'disabled' : '') +
      '</div>',
  )
}
function savePhoto(index) {
  const item = souvenirs[index]
  const photo = document.createElement('canvas')
  photo.width = 960
  photo.height = 726
  const ctx = photo.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#fff8ec'
  ctx.fillRect(0, 0, 960, 726)
  const box = $('.photoPaper .vignette')
  const bg = box.querySelector('[data-scene]'),
    person = box.querySelector('[data-actor]')
  ctx.drawImage(bg, 0, 0, 960, 600)
  ctx.drawImage(person, 310, 42, 340, 525)
  ctx.drawImage($('.photoTitle canvas'), 26, 610, 100, 100)
  ctx.fillStyle = '#54424d'
  ctx.font = 'bold 36px sans-serif'
  ctx.fillText(dates[item.scene].name, 146, 660)
  ctx.font = '24px sans-serif'
  ctx.fillText($('.photoTitle small').textContent, 146, 699)
  ctx.textAlign = 'right'
  ctx.fillText(item.name, 920, 682)
  const link = document.createElement('a')
  link.download = item.name + '.png'
  link.href = photo.toDataURL()
  link.click()
}
let game
function shuffled(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const n = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[n]] = [list[n], list[i]]
  }
  return list
}
function startPairs() {
  const deck = shuffled(Array.from(souvenirs.keys()))
  const cards = shuffled(deck.slice(0, 6).flatMap((x) => [x, x]))
  game = { cards, first: null, moves: 0, hits: 0, locked: false }
  modal(
    '心有灵犀',
    row('<span class="steps">0 步 · 0 / 6 对</span>', btn('pairs', '重新洗牌')) +
      '<div class="cardTable">' +
      cards
        .map((_, i) => btn('flipPair:' + i, '<i>♡</i>', '', 'aria-label="翻开第 ' + (i + 1) + ' 张"'))
        .join('') +
      '</div>' +
      btn('journal:翻牌', '退出游戏', 'wide'),
  )
}
function flipCard(i) {
  const g = game,
    el = dialog.querySelector('[data-a="flipPair:' + i + '"]')
  if (g.locked || el.disabled) return
  el.innerHTML = pic('token' + g.cards[i])
  draw(el)
  el.disabled = true
  el.className = 'turned'
  el.setAttribute('aria-label', souvenirs[g.cards[i]].name)
  if (g.first === null) {
    g.first = i
    return
  }
  const j = g.first,
    first = dialog.querySelector('[data-a="flipPair:' + j + '"]')
  g.first = null
  g.moves++
  const hit = g.cards[i] === g.cards[j]
  if (hit) {
    g.hits++
    el.classList.add('hit')
    first.classList.add('hit')
  }
  $('.steps').textContent = g.moves + ' 步 · ' + g.hits + ' / 6 对'
  if (g.hits === 6) {
    let gained
    update((x) => {
      gained = S.checkIn(x, 'pairs', g.moves)
    })
    modal(
      '全部配对成功',
      '<div class="matchIntro">' +
        actor('比心', 3) +
        '<h2>' +
        g.moves +
        ' 步 · 最佳 ' +
        s.story.best +
        ' 步</h2><p class="bonus">' +
        (gained ? '心动值 +2' : '今日奖励已领取') +
        '</p>' +
        btn('pairs', '再来一局', 'wide rose') +
        btn('journal', '心动手账', 'wide') +
        '</div>',
    )
  } else if (!hit) {
    g.locked = true
    setTimeout(
      () => {
        if (g !== game || !el.isConnected) return
        for (const [button, n] of [
          [el, i],
          [first, j],
        ]) {
          button.innerHTML = '<i>♡</i>'
          button.className = ''
          button.disabled = false
          button.setAttribute('aria-label', '翻开第 ' + (n + 1) + ' 张')
        }
        g.locked = false
      },
      reduced.matches ? 900 : 760,
    )
  }
}

// Initial render stays bounded regardless of the length of this pair's history.
function chatBatch(end) {
  const messages = s.chat.messages
  const first = Math.max(0, end - 40)
  return (
    (first ? btn('older:' + first, '查看更早的消息', 'wide') : '') +
    messages
      .slice(first, end)
      .map((m) => {
        const t = m.task
        return (
          '<div class="' +
          (m.role === 'user' ? 'me' : 'him') +
          '">' +
          avatar(m.role === 'user' ? account : buddy, m.role === 'user' ? 'user' : 'char') +
          '<div><small>' +
          esc(m.role === 'user' ? account.name : buddy.name) +
          '　' +
          fmt(m.ts) +
          '</small>' +
          (t ? ticket(m) : '<p>' + esc(m.text) + '</p>') +
          (m.awaitingReply && m === messages.at(-1) && !busy
            ? btn('retryChat:' + m.id, '重试这条消息', 'retryChat')
            : '') +
          (m.finishedTodos ? btn('ledger:done', '✓ 已勾选 ' + m.finishedTodos + ' 件', 'memoProof') : '') +
          (Number.isInteger(m.outing) && dates[m.outing]
            ? btn(
                'outing:' + m.outing,
                sceneArt(m.outing) + '<span>约会提案 · ' + dates[m.outing].name + ' ›</span>',
                'offerDate',
              )
            : '') +
          '</div></div>'
        )
      })
      .join('')
  )
}
function olderMessages(end) {
  const list = $('.messages')
  const button = list.querySelector('[data-a^="older:"]')
  const anchor = button.nextElementSibling
  const top = anchor.getBoundingClientRect().top
  const fragment = document.createRange().createContextualFragment(chatBatch(end))
  draw(fragment)
  button.replaceWith(fragment)
  list.scrollTop += anchor.getBoundingClientRect().top - top
}
function chat() {
  return (
    row(
      btn('settings', avatar(buddy) + '<b>' + esc(p.nickname) + '</b>', 'mini'),
      busy ? '等待 API 回复…' : '发送后由 AI 回复',
    ) +
    moodStrip() +
    '<div class="messages">' +
    chatBatch(s.chat.messages.length) +
    '</div>' +
    compose()
  )
}
function toolbox(type) {
  const list = items.filter((it) => !owned(s, it.id))
  modal(
    '互动卡片',
    type === 'pay'
      ? list
          .map((o) => row('<span>' + esc(o.name) + '</span>', btn('order:' + o.id, '¥' + o.price + ' 甩单')))
          .join('')
      : type === 'food'
        ? Object.keys(foods)
            .map((k) => row(pic(k), btn('gift:' + k, foods[k])))
            .join('') + form('note', input('memo', '便条主题或想听的话'), '递便签')
        : row(btn('mood', '我的心情'), btn('journal', '心动手账'), btn('journal:翻牌', '心有灵犀')) +
          row(btn('tools:pay', '发订单 · 求买单'), btn('tools:food', '求投喂 · 递便签')) +
          row(btn('order:touch', '亲密付费墙', 'danger'), btn('invite:10', '拉他十连 ¥198')) +
          btn('invite:1', '邀请单抽 ¥20'),
  )
}
async function send(text, task, react = false, retryId) {
  if (busy) return toast('等他回复后再发吧')
  const mid = retryId || S.id(),
    feeling = c.mood,
    noticed = !task && !!feeling && (react || c.moodNew),
    outing = noticed ? suggestedDate(s) : undefined
  busy = true
  dialog.close()
  if (!react && !retryId) draft = ''
  if (task && task.kind !== 'GACHA') page = 'chat'
  const controller = new AbortController(),
    deadline = setTimeout(() => controller.abort(), 90000)
  pending = controller
  try {
    if (react || retryId) render(s)
    else
      update((x) => {
        x.chat.messages.push({ id: mid, text, task, role: 'user', ts: now(), awaitingReply: true })
        x.chat.pendingTask = task ? mid : null
      })
    const result = await ask(s, persona, secret, controller.signal, react)
    if (!active()) return
    if (controller.signal.aborted) throw Error('请求已取消')
    let completed = false
    let finished = []
    busy = false
    update((x) => {
      if (react && feeling !== x.character.mood) return
      const sent = react ? null : find(x.chat.messages, mid)
      if (!react && !sent) return
      if (sent) delete sent.awaitingReply
      if (noticed && x.character.mood === feeling) x.character.moodNew = false
      if (task && result.value && S.settle(x, mid, result.value)) completed = true
      const reply = {
        id: S.id(),
        role: 'assistant',
        outing: x.character.mood === feeling ? outing : undefined,
        text: result.text || '操作卡已确认。',
        ts: now(),
      }
      if (x.memory.enabled && !task) {
        finished = applyLedgerReply(
          x.memory.todos,
          result.offered,
          sent,
          reply,
          result.proposals,
          result.updates,
        )
        if (finished.length) reply.finishedTodos = finished.length
      }
      x.chat.messages.push(reply)
      result.mem.forEach((e) => {
        const entry = find(x.memory.entries, e.id)
        if (entry) {
          entry.recalls++
          entry.recalledAt = now()
        }
      })
      if (!task && /喜欢|讨厌|生日|记住|约好|不吃|害怕/.test(text))
        S.remember(x, text, 3, '偏好与约定', [mid])
      S.summarize(x)
    })
    if (finished.length) {
      toast('已完成 · ' + finished.join('、').slice(0, 60))
      const currentLedger = dialog.querySelector('[data-ledger]')
      if (dialog.open && currentLedger) ledger(currentLedger.dataset.ledger)
    }
    if (completed) feedback(task)
    else if (task?.kind === 'GACHA') go('chat')
  } catch (e) {
    busy = false
    if (!active()) return
    if (!react) page = 'chat'
    render(store.get())
    toast((react ? '心情已保存，回应未完成 · ' : '没有收到 AI 回复 · ') + e.message)
  } finally {
    pending = null
    clearTimeout(deadline)
  }
}
function order(o) {
  if (owned(s, o.id)) {
    dialog.close()
    return toast('已经解锁')
  }
  send((o.id === 'touch' ? '请解锁 ' : '帮我买 ') + o.name + ' · ¥' + o.price, {
    kind: 'PAY',
    wall: o.id === 'touch',
    key: o.id,
    name: o.name,
    price: o.price,
    memo: o.memo || '',
  })
}
function wardrobe() {
  const chosen = tryOn || c.currentOutfitId
  return (
    `<div class="studio">${btn('zoom', doll(4, '', plain ? 'plain' : chosen), 'preview', 'aria-label="放大试穿"')}<div>${btn('plain', plain ? '显示套装' : '素衣预览')}${Object.keys(
      faceNames,
    )
      .slice(0, 5)
      .map((k) => btn('face:' + k, faceNames[k], c.expression === k ? 'active' : ''))
      .join('')}${btn('interact:表情', '更多表情')}</div></div>` +
    row(
      '<strong>' + esc(plain ? '纯白素衣' : find(all, chosen).name) + '</strong>',
      plain
        ? ''
        : owned(s, chosen)
          ? chosen === c.currentOutfitId
            ? '✓ 正在穿'
            : btn('wear:' + chosen, '穿上', 'primary')
          : find(items, chosen)
            ? btn('order:' + chosen, '请他买', 'primary')
            : btn('go:gacha', '去扭蛋', 'primary'),
    ) +
    choices(['hair', 'outfit', 'color'], ['发型', '整套穿搭', '自由调色'], tab, 'tab') +
    (tab === 'color'
      ? colors()
      : '<div class="grid">' +
        (tab === 'hair' ? hairList : all)
          .map((o) => {
            const h = tab === 'hair'
            return btn(
              (h ? 'hair:' : 'try:') + o.id,
              '<div class="' +
                (h ? 'portrait' : 'look') +
                '">' +
                doll(h ? 4 : 2, h ? o.id : '', h ? 'plain' : o.id) +
                '</div>' +
                esc(o.name) +
                (h ? '' : '<small>' + (owned(s, o.id) ? '已拥有' : o.rarity) + '</small>'),
              o.id === (h ? c.currentHairId : chosen) ? 'picked' : '',
            )
          })
          .join('') +
        '</div>')
  )
}
function colors() {
  const hex = c[color + 'ColorHex'],
    hsl = toHSL(hex)
  return (
    choices(['hair', 'eye'], ['发色', '瞳色'], color, 'color') +
    row(
      '<input aria-label="取色" type="color" value="' + hex + '"><strong id="hex">' + hex + '</strong>',
      btn('saveColor', '收藏'),
      btn('resetColor', '还原'),
    ) +
    '<div id="ramp">' +
    ramp(hex) +
    '</div>' +
    ['色相 H', '饱和 S', '明度 L']
      .map(
        (l, i) =>
          `<label>${l}<input type="range" data-hsl="${i}" max="${i ? 100 : 360}" value="${Math.round(hsl[i])}"></label>`,
      )
      .join('') +
    '<div class="swatches">' +
    c[color === 'hair' ? 'savedHairSwatches' : 'savedEyeSwatches']
      .map((v) => btn('swatch:' + v, '', '', 'aria-label="' + v + '" style="background:' + v + '"'))
      .join('') +
    '</div>'
  )
}
const ramp = (v) =>
  Object.values(derivePixelRamp(v, color))
    .slice(0, 4)
    .map((h) => '<i style="background:' + h + '"></i>')
    .join('')
function setColor(v, restore = false) {
  update((x) => {
    x.character[color + 'ColorHex'] = v
    if (color === 'hair') x.character.hairColorMode = restore ? 'original' : 'custom'
  })
}
function animate() {
  rolling = !reduced.matches
  showResults = !rolling
  go('gacha')
  clearTimeout(timer)
  if (rolling) timer = setTimeout(finish, 4180)
}
function finish() {
  clearTimeout(timer)
  rolling = false
  showResults = true
  if (page === 'gacha') render(s)
}
const bestResult = () =>
  ['SSR', 'SR', 'R'].map((rank) => s.results.find((x) => x.rarity === rank)).find(Boolean)
function gacha() {
  const stats = p.gachaStats,
    up = find(all, g.currentUpOutfitId)
  const best = bestResult()
  const reward = (x, size) => (art[x.key] ? pic(x.key) : doll(size, '', x.key))
  const controls =
    '<div class="pulls">' +
    [1, 10]
      .map((n) =>
        btn(
          'invite:' + n,
          '请他' + (n === 1 ? '单抽' : '十连') + ' <b>¥' + poolCosts[n] + '</b>',
          '',
          busy ? 'disabled' : '',
        ),
      )
      .join('') +
    '</div>'
  const counter = `<div class="ledger"><span>累计 ¥${p.totalSpent}</span><span>距保底 <b>${Math.max(1, g.hardPity - stats.pityCounter)}</b> 抽</span></div>`
  if (showResults && best && !busy)
    return (
      counter +
      `<article class="loot"><h2>本次收获</h2><p>新收集 ${s.results.filter((x) => x.fresh).length} 件　·　兑换币 +${s.results.reduce((sum, x) => sum + x.coins, 0)}</p><div class="results ${s.results.length === 1 ? 'solo' : ''}">` +
      s.results
        .map((x, i) =>
          btn(
            (art[x.key] ? 'place:' : 'wear:') + x.key,
            '<b>' +
              x.rarity +
              (x.off ? ' · 歪' : '') +
              '</b>' +
              reward(x, s.results.length === 1 ? 2.8 : 1.18) +
              '<small>' +
              esc(x.name) +
              '</small>' +
              (x.fresh ? 'NEW!' : '+' + x.coins + ' 币') +
              '<strong>' +
              (art[x.key] ? '摆放' : '穿上') +
              '</strong>',
            x.rarity,
            'style="--i:' + i + '"',
          ),
        )
        .join('') +
      '</div>' +
      row(btn('machine', '返回扭蛋机'), btn('report', '把战报发给他 →', 'primary')) +
      '</article>' +
      controls
    )
  const reveal = rolling
    ? '<div class="reveal ' +
      best.rarity +
      '"><b>' +
      best.rarity +
      '</b>' +
      reward(best, 3.15) +
      '<h2>' +
      esc(best.name) +
      '</h2></div>'
    : ''
  return (
    counter +
    btn(
      'fitting:' + up.id,
      '<span>' +
        doll(3, '', up.id) +
        '</span><div><small>本期限定　SSR ↑</small><b>' +
        esc(up.name) +
        '</b></div><em>试穿 ›</em>',
      'featured',
      rolling ? 'disabled' : '',
    ) +
    '<div class="arcade"><canvas aria-label="星愿扭蛋机" data-machine></canvas>' +
    reveal +
    '</div>' +
    (rolling
      ? btn('skip', '跳过动画 ›', 'skip')
      : busy
        ? '<p role="status">正在等' + esc(p.nickname) + '回应邀请…</p>'
        : controls) +
    (!rolling && best && !busy ? btn('history', '上次收获 ›', 'history') : '') +
    '<p class="rates">SSR ' +
    (100 * g.ssrRate).toFixed(1) +
    '%　·　SR ' +
    (100 * g.srRate).toFixed(1) +
    '%　·　' +
    g.softPity +
    ' 抽后概率递增<br>歪卡后下次金色必为 UP。消费仅限游戏内模拟。</p>'
  )
}
function shop() {
  const list = [...items].sort((a, b) => a.price - b.price)
  const badges = [
    p.totalSpent > 0,
    p.gachaStats.ssrCount > 0,
    r.deskNotes.length > 0,
    toys.every((k) => r.toyboxItems.includes(k)),
  ]
  return (
    choices(['shop', 'toys'], ['商城', '玩具箱'], shopTab, 'shopTab') +
    (shopTab === 'shop'
      ? row('心愿单 ' + r.wishlist.length, '兑换币 ' + p.wishCoins) +
        list
          .map((o, i) => {
            const outfit = find(all, o.id)
            return (
              (i === 0 || list[i - 1].price !== o.price ? '<h3>¥ ' + o.price + '</h3>' : '') +
              '<article class="product">' +
              (outfit
                ? btn('fitting:' + o.id, doll(2, '', o.id))
                : pic(
                    foods[o.id]
                      ? o.id + '0'
                      : { set: 'box', vault: 'star', pass: 'rabbit', touch: 'bear' }[o.id],
                  )) +
              '<div><b>' +
              esc(o.name) +
              '</b>' +
              (owned(s, o.id)
                ? '<p>✓ 已解锁</p>'
                : row(
                    btn('wish:' + o.id, r.wishlist.includes(o.id) ? '♥' : '♡', 'wish', 'aria-label="心愿单"'),
                    btn('exchange:' + o.id, o.price + ' 币'),
                    btn('order:' + o.id, '甩单', 'primary'),
                  )) +
              '</div></article>'
            )
          })
          .join('')
      : card(
          '玩偶与零食　' + (toys.filter((k) => r.toyboxItems.includes(k)).length + r.snacks.length) + ' / 6',
          '<div class="grid">' +
            [...toys, ...Object.keys(foods)]
              .map((k) => {
                const have = r.toyboxItems.includes(k) || r.snacks.includes(k)
                return btn(
                  toys.includes(k) ? 'place:' + k : 'gift:' + k,
                  pic(foods[k] ? k + '0' : k) +
                    (foods[k] || furniture[k][0]) +
                    '<small>' +
                    (have ? (foods[k] ? '再来一份' : '摆进小窝') : '等他送') +
                    '</small>',
                  have ? '' : 'locked',
                  have ? '' : 'disabled',
                )
              })
              .join('') +
            '</div>',
        ) +
        card(
          '成就徽章',
          row(
            ...['初次买单', '金色奇遇', '见字如面', '玩偶满屋'].map(
              (l, i) =>
                '<span class="' +
                (badges[i] ? '' : 'locked') +
                '">' +
                (badges[i] ? '✦ ' : '◇ ') +
                l +
                '</span>',
            ),
          ),
        ) +
        card('便条本', notes()))
  )
}
const notes = () =>
  r.deskNotes
    .map((n) => '<p class="note">' + esc(n.text) + '<small>' + fmt(n.ts) + '</small></p>')
    .join('') || '还没有便条，给他递张卡片吧。'
function profile() {
  const a = p.gachaStats
  return (
    personRow(buddy, 'player', buddy.label || '重新匹配角色') +
    btn(
      'journal',
      pic('token1') + '<span>心动手账 · ' + s.story.album.length + ' / 16</span>♡ ' + S.affection(s),
      'letterRow daily',
    ) +
    card(
      esc(p.nickname) + ' · VIP ' + p.vipLevel,
      '<small>UID ' +
        esc(p.uid) +
        '　连续登录 ' +
        p.loginDays +
        ' 天</small><p>' +
        esc(p.walletPersona) +
        '</p><small>累计消费</small><div class="money">¥ ' +
        p.totalSpent +
        '</div><progress value="' +
        p.totalSpent +
        '" max="' +
        (p.vipLevel + 1) * 500 +
        '"></progress>' +
        row(
          '本月 ¥' + p.monthlySpent,
          btn('memory', '小窝记忆　' + s.memory.entries.length),
          btn('diary', '日记'),
        ),
    ) +
    card(
      '抽卡记录',
      row(
        '共 ' + a.totalPulls + ' 抽',
        'SSR ' + a.ssrCount,
        '歪卡 ' + a.offBannerCount,
        ((a.ssrCount * 100) / (a.totalPulls || 1)).toFixed(1) + '%',
      ),
    ) +
    card(
      '电子小票',
      p.bills
        .map((b) =>
          row(
            '<div>' + esc(b.name) + '<small>' + fmt(b.ts) + ' · ' + esc(b.memo) + '</small></div>',
            '¥ ' + b.amount,
          ),
        )
        .join('') || '暂时没有消费。',
    ) +
    card(
      '离线来访',
      p.offlineLogs.map((n) => row(fmt(n.ts), '<span>' + esc(n.text) + '</span>')).join('') ||
        '下次离开半小时后再回来看看。',
    )
  )
}
function memory(view = 'active') {
  const m = s.memory
  const entries = m.entries.filter((e) => S.status(m, e) === view)
  const pendingCount = m.todos.filter((item) => item.status === 'pending').length
  modal(
    '小窝记忆库',
    '<div data-memory-view="' +
      view +
      '">' +
      '<p>只记录这对账号和角色在心动逆位里的经历。每 ' +
      m.every +
      ' 条对话自动做一次本地摘记。</p>' +
      btn(
        'ledger:pending',
        '<strong>未完成的事</strong><small>' + pendingCount + ' 件待完成</small>',
        'memoEntry wide',
      ) +
      row(
        btn('summary', '整理本地摘记', '', busy || !m.enabled ? 'disabled' : ''),
        btn('summaryAI', summaryRequest ? '正在总结…' : 'AI 总结', '', summaryRequest || !m.enabled ? 'disabled' : ''),
        btn('toggleMem', m.enabled ? '暂停记忆' : '启用记忆'),
      ) +
      '<small>AI 总结使用对话 API，只发送小窝对话，每次最多 24 条。</small>' +
      choices(['active', 'sleeping', 'archived'], ['记忆', '沉睡', '归档'], view, 'memory') +
      form(
        'memory',
        input('text', '添加记忆', '', 'text', 'required maxlength="1000"') +
          select(
            'layer',
            [1, 2, 3, 4].map((k) => [k, '第 ' + k + ' 层']),
            4,
          ),
        '记住',
      ) +
      (entries
        .map((e) =>
          card(
            '第 ' + e.layer + ' 层 · ' + esc(e.source),
            '<small>' +
              fmt(e.ts) +
              ' · 召回 ' +
              e.recalls +
              ' 次</small><p>' +
              esc(e.text) +
              '</p>' +
              row(
                e.ids.length ? btn('source:' + e.id, '原文') : '',
                view === 'sleeping' ? btn('wakeMem:' + e.id, '唤回') : '',
                btn('editMem:' + e.id, '编辑'),
                btn('archive:' + e.id, e.status === 'archived' ? '恢复' : '归档'),
                btn('forget:' + e.id, '删除'),
              ),
          ),
        )
        .join('') || '<p class="empty">这里暂时没有记忆。</p>') +
      '</div>',
  )
}
function ledger(view = 'pending') {
  const items = s.memory.todos
    .filter((item) => view === 'all' || item.status === view)
    .sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) || b.createdAt - a.createdAt)
  modal(
    '未完成的事',
    '<div data-ledger="' +
      view +
      '">' +
      btn('memory', '‹ 返回记忆库') +
      choices(['pending', 'done', 'all'], ['待完成', '已完成', '全部'], view, 'ledger') +
      (view === 'pending' ? btn('createTodo', '添加事项', 'wide') : '') +
      (items
        .map((item) => {
          const done = item.status === 'done'
          const label = done ? '重新打开' : '标为完成'
          return (
            '<article class="memoTask' +
            (done ? ' done' : '') +
            '">' +
            '<div class="memoTaskTitle">' +
            btn(
              'toggleTodo:' + item.id,
              done ? '✓' : '○',
              'memoCheck',
              'aria-label="' + label + ' ' + esc(item.title) + '"',
            ) +
            '<strong>' +
            esc(item.title) +
            '</strong></div>' +
            '<small>' +
            actorLabels[item.actor] +
            ' · ' +
            (item.dueAt === null ? '记录 ' + fmt(item.createdAt) : '约定 ' + fmt(item.dueAt)) +
            '</small>' +
            (done
              ? '<small>完成于 ' +
                fmt(item.completion.at) +
                (item.completion.kind === 'manual' ? ' · 手动确认' : ' · 对话确认') +
                '</small>'
              : '') +
            row(
              item.source ? btn('todoSource:' + item.id, '定位原文') : '',
              done && item.completion.kind === 'dialogue' ? btn('todoProof:' + item.id, '完成依据') : '',
            ) +
            '</article>'
          )
        })
        .join('') || '<p class="empty">这个列表是空的。</p>') +
      '</div>',
  )
}
function sourceDialog(title, ids, quote, back) {
  const originals = s.chat.messages.filter((m) => ids.includes(m.id))
  modal(
    title,
    (quote ? '<blockquote>' + esc(quote) + '</blockquote>' : '') +
      (originals
        .map((m) => card(fmt(m.ts) + ' · ' + actorLabels[m.role], '<p>' + esc(m.text) + '</p>'))
        .join('') || '<p>找不到当前存档里的原消息。</p>') +
      btn(back, '返回'),
  )
}
async function summarizeMemory() {
  if (summaryRequest) return toast('正在总结这批对话')
  if (!s.memory.enabled) return toast('请先启用记忆')
  const start = s.memory.aiCursor
  const time = now()
  const log = s.chat.messages.slice(start, start + 24)
  const future = log.findIndex((message) => message.ts > time)
  if (future >= 0) log.length = future
  if (!log.length) return toast(future === 0 ? '这些对话尚未到记录时间' : '没有待总结的小窝对话')
  const controller = new AbortController()
  const deadline = setTimeout(() => controller.abort(), 90000)
  const currentStore = store
  const initialView = dialog.querySelector('[data-memory-view]')?.dataset.memoryView
  summaryRequest = controller
  memory(initialView)
  try {
    const result = await generateSummary(s, log, secret, controller.signal)
    if (!active() || currentStore !== store || gateStep || controller.signal.aborted) return
    let remembered = 0
    let added = 0
    update((x) => {
      if (
        !x.memory.enabled ||
        x.memory.aiCursor !== start ||
        log.some(
          (m, i) => x.chat.messages[start + i]?.id !== m.id || x.chat.messages[start + i]?.text !== m.text,
        )
      )
        throw Error('对话或记忆状态已变化，请重试')
      for (const entry of result.memories) {
        if (
          x.memory.entries.some(
            (e) =>
              e.source === 'AI 总结' &&
              e.text === entry.text &&
              e.ids.length === entry.ids.length &&
              entry.ids.every((id) => e.ids.includes(id)),
          )
        )
          continue
        S.remember(x, entry.text, entry.layer, 'AI 总结', entry.ids, entry.ts)
        remembered++
      }
      let grounded = 0
      for (const item of result.pendingItems) {
        const source = item && log.find((m) => m.id === item.messageId)
        const captured = source ? capturePromise(x.memory.todos, item, source) : null
        if (captured !== null) grounded++
        if (captured) added++
      }
      if (!result.memories.length && result.pendingItems.length && !grounded)
        throw Error('事项缺少有效原文，可以重试')
      x.memory.aiCursor = start + log.length
    })
    toast(remembered + ' 条记忆 · 新增 ' + added + ' 件待办')
  } catch (error) {
    if (active() && !controller.signal.aborted) toast('总结未保存 · ' + error.message)
  } finally {
    clearTimeout(deadline)
    if (summaryRequest === controller) summaryRequest = null
    const currentView = dialog.querySelector('[data-memory-view]')?.dataset.memoryView
    if (active() && currentStore === store) {
      if (dialog.open && currentView) memory(currentView)
    }
  }
}
function chatApi() {
  const cfg = g.apiConfig
  modal(
    'API 设置',
    form(
      'config',
      '<label class="apiSource">回复来源' +
        select('mode', [
          ['phone', '游戏专属 API（未配置时使用主 API）'],
          ['primary', '小手机主 API'],
          ['api', '自定义 OpenAI 兼容 API'],
        ], cfg.mode) + '</label>' +
        '<div class="apiFields" data-api-fields' + (cfg.mode === 'api' ? '' : ' hidden') + '>' +
        input('baseUrl', 'API 地址', cfg.baseUrl, 'text', 'inputmode="url" placeholder="https://api.example.com/v1"') +
        input('apiKey', 'API Key · 本次进入小窝有效', '', 'password', 'autocomplete="off" placeholder="' +
          (secret ? '已填写，留空保留当前密钥' : '按提供商要求填写') + '"') +
        input('model', '模型', cfg.model) + '</div>' +
        input('personaPrompt', '补充玩家人设', cfg.personaPrompt),
      '保存 API 设置',
    ) +
      (frame
        ? row(btn('phoneApi:phone', '管理游戏专属 API'), btn('phoneApi:primary', '管理小手机主 API'))
        : '') +
      btn('testChatApi', '测试已保存的连接', 'wide') +
      '<p class="apiResult" data-api-result role="status"></p>',
  )
}
async function testSavedChatApi() {
  const button = dialog.querySelector('[data-a="testChatApi"]')
  const status = dialog.querySelector('[data-api-result]')
  if (!button || button.disabled) return
  button.disabled = true
  status.textContent = '正在等待模型回复…'
  const controller = new AbortController()
  const deadline = setTimeout(() => controller.abort(), 30000)
  try {
    const reply = await testChatApi(g.apiConfig, secret, controller.signal)
    status.textContent = '连接成功。模型回复：' + reply.slice(0, 120)
  } catch (error) {
    status.textContent = error.message
  } finally {
    clearTimeout(deadline)
    button.disabled = false
  }
}
function gm() {
  return (
    card(
      '扭蛋池',
      form(
        'pool',
        num('ssrRate', 'SSR %', g.ssrRate * 100, 100, 0, 0.01) +
          num('srRate', 'SR %', g.srRate * 100, 100, 0, 0.01) +
          num('upRate', 'UP 占比 %', g.upRate * 100, 100, 0, 0.01) +
          num('softPity', '软保底', g.softPity) +
          num('hardPity', '硬保底', g.hardPity, 9999, 1) +
          select(
            'currentUpOutfitId',
            all.filter((o) => o.rarity === 'SSR').map((o) => [o.id, o.name]),
            g.currentUpOutfitId,
          ) +
          select(
            'forceNextResult',
            [
              ['none', '正常概率'],
              ['off', '下一次必歪'],
              ['gold', '下一次必出 UP 金'],
            ],
            g.forceNextResult,
          ),
      ),
    ) +
    card(
      '商品改价',
      form(
        'price',
        select(
          'key',
          items.map((o) => [o.id, o.name + ' · ¥' + o.price]),
        ) + num('price', '新价格', 6),
      ),
    ) +
    card(
      '临时建单',
      form(
        'order',
        input('name', '商品', '', 'text', 'required') + num('price', '金额', 6) + input('memo', '备注'),
        '发给他',
      ),
    ) +
    card(
      '玩家账户',
      form(
        'account',
        input('nickname', '昵称', p.nickname, 'text', 'required maxlength="20"') +
          input('walletPersona', '钱包人设', p.walletPersona) +
          num('totalSpent', '累充', p.totalSpent) +
          num('vipLevel', 'VIP', p.vipLevel),
      ) + row(btn('unlock', '全解锁'), btn('lock', '重新上锁', 'danger')),
    ) +
    card(
      '修订账本',
      form(
        'bill',
        input('name', '商品', '', 'text', 'required') +
          num('amount', '金额', 6) +
          input('memo', '备注', '', 'text', 'required'),
        '补记一笔',
      ) +
        p.bills
          .map((b) =>
            row('<span>' + esc(b.name) + ' ¥' + b.amount + '</span>', btn('delBill:' + b.id, '删除')),
          )
          .join(''),
    ) +
    card('玩家对话', btn('chatApi', 'API 设置', 'wide')) +
    card('素材工坊', btn('workshop', '导入发型 / 套装，校准图层')) +
    card(
      'V2 存档',
      row(btn('export', '导出 JSON'), btn('import', '导入存档')) +
        '<p>导入会覆盖当前小窝，并恢复使用小手机的 API 设置。</p>',
    )
  )
}
const suitLayers = ['outfitBack', 'outfitMain', 'neckOverlay', 'headAcc'],
  hairLayers = ['hairBack', 'hairFront']
function parseAsset(o, existing = false) {
  if (
    !o ||
    !/^[-_a-zA-Z0-9]{1,80}$/.test(o.id) ||
    !o.name ||
    typeof o.name !== 'string' ||
    Object.hasOwn(Object.prototype, o.id) ||
    Object.hasOwn(furniture, o.id) ||
    o.id === 'plain' ||
    (!existing && find([...all, ...hairList, ...items], o.id))
  )
    throw Error('素材名称或 ID 无效、重复')
  const isHair = !!o.hairFront
  if (!isHair && !o.outfitMain) throw Error('缺少 outfitMain 或 hairFront')
  const asset = { id: o.id, name: o.name, palette: {}, offsets: {} }
  for (const [k, v] of Object.entries(o.palette || {})) {
    if (k.length !== 1 || !/^#[a-f\d]{6}$/i.test(v)) throw Error('色表应为单字符和六位色值')
    asset.palette[k] = v
  }
  for (const k of isHair ? hairLayers : suitLayers) {
    if (!o[k]) continue
    if (!Array.isArray(o[k]) || !o[k].every((x) => typeof x === 'string')) throw Error('图层必须是字符串数组')
    const hd = o[k].length === 272
    asset[k] = normalizeGrid(o[k], hd ? 176 : 44, hd ? 272 : 68)
    if (['hairFront', 'outfitMain'].includes(k) && !asset[k].some((line) => /[^.]/.test(line)))
      throw Error('主图层不可为空')
    const offset = o.offsets?.[k]
    asset.offsets[k] =
      Array.isArray(offset) && offset.length === 2 && offset.every(Number.isInteger) ? offset : [0, 0]
  }
  if (isHair) {
    asset.accAnchor = { hatY: Number(o.accAnchor?.hatY) || 0 }
    asset.original = /^#[a-f\d]{6}$/i.test(o.original) ? o.original : '#896f73'
  } else {
    asset.hideUnderwear = !!o.hideUnderwear
    asset.rarity = ['SR', 'SSR'].includes(o.rarity) ? o.rarity : '精品'
    asset.price = asset.rarity === '精品' ? Math.max(1, Math.round(Number(o.price) || 68)) : 0
  }
  return asset
}
function calibrate() {
  const a = craft[currentAsset],
    keys = Object.keys(a.offsets)
  if (!keys.includes(part)) part = keys[0]
  modal(
    '图层校准',
    choices(
      craft.map((_, i) => String(i)),
      craft.map((o) => esc(o.name)),
      String(currentAsset),
      'asset',
    ) +
      '<div class="studio"><canvas data-craft="1" data-scale="4"></canvas></div>' +
      choices(keys, keys, part, 'layer') +
      row(
        btn('shift:left', '←'),
        btn('shift:up', '↑'),
        a.offsets[part].join(', '),
        btn('shift:down', '↓'),
        btn('shift:right', '→'),
      ) +
      btn('saveAsset', '保存全部素材', 'primary'),
  )
}
function click(a, k) {
  switch (a) {
    case 'older':
      return olderMessages(+k)
    case 'mood':
      return editMood()
    case 'feel': {
      const field = $('#moodText')
      field.value = moods[k][0]
      field.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    case 'clearMood':
      return saveMood('', false)
    case 'journal':
      return journal(k)
    case 'outing':
      return goDate(+k)
    case 'restart':
      return goDate(+k, true)
    case 'resume':
      return dateView()
    case 'answer':
      return chooseAnswer(+k)
    case 'postcard':
      return postcard(+k)
    case 'photoPose': {
      const [index, fresh, live, hold] = k.split('-').map(Number)
      return postcard(index, !!fresh, !!live, !!hold)
    }
    case 'savePhoto':
      return savePhoto(+k)
    case 'display':
      update((x) => {
        S.place(x, 'token' + k)
        x.character.action = souvenirs[k].action
      })
      return go('room')
    case 'shareDate': {
      if (busy) return
      const item = souvenirs[k]
      go('chat')
      return send(
        '还记得「' +
          dates[item.scene].name +
          '」那次约会吗？我选了「' +
          item.choice +
          '」，收下了' +
          item.name +
          '。',
      )
    }
    case 'letter':
      return mailbox(+k, true)
    case 'mail':
      return mailbox(+k, false)
    case 'pairs':
      return startPairs()
    case 'flipPair':
      return flipCard(+k)

    case 'back':
      return page === 'room' || !store ? exit() : go('room')
    case 'go':
      if (k === 'gacha' && rolling) return
      return go(k)
    case 'close':
      return dialog.close()
    case 'notes':
      return modal('便条本', notes())
    case 'settings':
      return settings()
    case 'accounts':
      return selectProfiles('login').catch(showError)
    case 'player':
      return selectProfiles('match').catch(showError)
    case 'profiles':
      if (frame) {
        exit()
        host.showCharacterPage?.()
      } else exit()
      return
    case 'cancelGate':
      return cancelGate()
    case 'login':
      account = profiles[+k]
      match = null
      return showGate('match')
    case 'match': {
      match = profiles[+k]
      const gate = $('#gate')
      for (const row of gate.querySelectorAll('.person')) {
        const selected = row.dataset.a === 'match:' + k
        row.classList.toggle('marked', selected)
        row.setAttribute('aria-pressed', String(selected))
        row.querySelector('em').textContent = selected ? '✓' : '›'
      }
      const enter = gate.querySelector('[data-a=enter]')
      enter.disabled = false
      enter.scrollIntoView({ block: 'nearest' })
      return
    }
    case 'enter': {
      const enter = $('#gate [data-a=enter]')
      if (!enter || enter.disabled) return
      enter.disabled = true
      enter.textContent = '正在进入…'
      return startSession().catch((error) => {
        enter.disabled = false
        enter.textContent = '进入小窝 →'
        showError(error)
      })
    }
    case 'memory':
      return memory(k)
    case 'worldbooks':
      return modal(
        '全局世界书',
        worldbooks.map((book) => card(esc(book.title), '<p>' + esc(book.text) + '</p>')).join(''),
      )
    case 'chatApi':
      return chatApi()
    case 'phoneApi':
      return frame?.dispatchEvent(new CustomEvent('otome-api-settings', { detail: k }))
    case 'testChatApi':
      return testSavedChatApi()
    case 'retryChat': {
      const last = s.chat.messages.at(-1)
      if (last?.id === k && last.awaitingReply) return send(last.text, last.task, false, last.id)
      return
    }
    case 'summary':
      if (busy || !s.memory.enabled) return
      if (s.memory.cursor === s.chat.messages.length) return toast('没有待整理的本地对话')
      update((x) => S.summarize(x, true))
      return memory()
    case 'summaryAI':
      return summarizeMemory()
    case 'ledger':
      return ledger(k)
    case 'createTodo':
      return modal(
        '添加事项',
        form(
          'todo',
          input('title', '要完成的事', '', 'text', 'required maxlength="100"') +
            '<label>执行人' +
            select(
              'actor',
              [
                ['assistant', '屏幕外玩家'],
                ['user', '小窝里的我'],
                ['both', '我们一起'],
              ],
              'assistant',
            ) +
            '</label>' +
            input('due', '约定时间（可选）', '', 'datetime-local'),
          '加入待办',
        ),
      )
    case 'toggleTodo': {
      const view = dialog.querySelector('[data-ledger]')?.dataset.ledger
      update((x) => {
        const item = find(x.memory.todos, k)
        if (item) toggleTodo(item, now())
      })
      return ledger(view)
    }
    case 'todoSource':
    case 'todoProof': {
      const item = find(s.memory.todos, k)
      const proof = a === 'todoSource' ? item?.source : item?.completion
      if (!proof?.messageId) return
      const back = 'ledger:' + (dialog.querySelector('[data-ledger]')?.dataset.ledger || 'pending')
      return sourceDialog(a === 'todoSource' ? '约定原文' : '完成依据', [proof.messageId], proof.quote, back)
    }
    case 'wakeMem':
      update((x) => {
        const entry = find(x.memory.entries, k)
        if (entry) entry.recalledAt = now()
      })
      return memory('sleeping')
    case 'toggleMem':
      if (s.memory.enabled) summaryRequest?.abort()
      update((x) => {
        x.memory.enabled = !x.memory.enabled
        if (x.memory.enabled) x.memory.cursor = x.memory.aiCursor = x.chat.messages.length
      })
      return memory()
    case 'archive':
    case 'forget':
      if (a === 'forget' && !confirm('删除这条记忆？原始聊天仍会保留。')) return
      update((x) => {
        const e = find(x.memory.entries, k)
        if (a === 'archive') e.status = e.status === 'archived' ? 'active' : 'archived'
        else x.memory.entries = x.memory.entries.filter((i) => i !== e)
      })
      return memory()
    case 'source':
      return sourceDialog('对话原文', find(s.memory.entries, k).ids, '', 'memory')
    case 'editMem':
      return modal(
        '编辑记忆',
        form(
          'editMem',
          input('id', '', k, 'hidden') +
            '<textarea name="text" required>' +
            esc(find(s.memory.entries, k).text) +
            '</textarea>',
        ),
      )
    case 'diary':
      return modal(
        '我的私人日记',
        form('diary', '<textarea name="text" required placeholder="只有自己看得见"></textarea>') +
          r.diaryEntries.map((e) => card(fmt(e.ts), esc(e.text))).join(''),
      )
    case 'diy':
      diy = !diy
      selected = ''
      return render(s)
    case 'cycle':
      return update((x) => {
        const room = x.room
        room[k] = (room[k] + 1) % (k === 'wallpaper' && owned(s, 'vault') ? 4 : 3)
      })
    case 'auto':
      return update((x) => (x.room.isNight = null))
    case 'flip':
      return update((x) => {
        const i = x.room.placedItems.find((t) => t.key === selected)
        i.flip = !i.flip
      })
    case 'remove': {
      const key = selected
      selected = ''
      return update((x) => (x.room.placedItems = x.room.placedItems.filter((t) => t.key !== key)))
    }
    case 'place':
      update((x) => S.place(x, k))
      if (diy) return
      return go('room')
    case 'item':
      if (diy) {
        selected = k
        return render(s)
      }
      if (pets.includes(k)) return hug(k)
      if (toys.includes(k))
        return update((x) => {
          x.room.heldToy = k
          x.character.action = '抱玩偶'
        })
      if (k.startsWith('token')) {
        action(furniture[k][3])
        return toast(souvenirs[+k.slice(5)].line)
      }
      if (k === 'lamp') return update((x) => (x.room.isNight = !night(r)))
      if (k === 'desk')
        return modal('书桌', row(btn('act:学习', '开始学习'), btn('diary', '私人日记')) + notes())
      if (k === 'closet') return go('wardrobe')
      if (k === 'box') {
        shopTab = 'toys'
        return go('shop')
      }
      if (k === 'plant') return toast('新长出了一片叶子。')
      return action(furniture[k][3])
    case 'interact':
      return interactions(k)
    case 'hug':
      return hug(k)
    case 'use':
      dialog.close()
      return action(furniture[k][3], k)
    case 'act':
      if (k === '更多') return interactions()
      dialog.close()
      return action(k)
    case 'poke':
      if (!owned(s, 'touch'))
        return modal(
          '亲密权限',
          btn('order:touch', '请他解锁摸头 · ¥' + find(items, 'touch').price, 'danger'),
        )
      return update((x) => {
        x.player.interactionStats.pokes++
        x.character.expression = 'shy'
        x.character.action = '害羞'
      })
    case 'tools':
      return toolbox(k)
    case 'gift':
      return send('想吃' + foods[k], { kind: 'GIFT', key: k, name: foods[k] })
    case 'order':
      return order(find(items, k))
    case 'invite':
      if (rolling) return toast('扭蛋正在掉落')
      return send('邀请你抽 ' + k + ' 次 · ¥' + poolCosts[k], {
        kind: 'GACHA',
        count: +k,
        name: find(all, g.currentUpOutfitId).name,
      })
    case 'confirm': {
      const task = find(s.chat.messages, k)?.task
      if (!task || !confirm('手动执行这张卡片？仅计入游戏账单。')) return
      let done
      update((x) => (done = S.settle(x, k)))
      if (done) feedback(task)
      return
    }
    case 'history':
      return finish()
    case 'machine':
      showResults = false
      return render(s)
    case 'skip':
      return finish()
    case 'report':
      return send(
        '扭蛋战报：' +
          s.results.map((o) => o.rarity + ' ' + o.name + (o.fresh ? '（新）' : '（重复）')).join('、'),
      )
    case 'wish':
      return update(
        (x) =>
          (x.room.wishlist = r.wishlist.includes(k) ? r.wishlist.filter((t) => t !== k) : [...r.wishlist, k]),
      )
    case 'exchange': {
      const price = find(items, k).price
      if (owned(s, k) || price > p.wishCoins) return toast('兑换币不足或已拥有')
      update((x) => {
        x.player.wishCoins -= price
        S.grant(x, k)
      })
      return feedback({ kind: 'EXCHANGE', name: find(items, k).name })
    }
    case 'shopTab':
      shopTab = k
      break
    case 'plain':
      plain = !plain
      break
    case 'tab':
      tab = k
      break
    case 'face':
      dialog.close()
      return update((x) => {
        x.character.expression = k
        if (['睡觉', '害羞', '收礼'].includes(c.action)) x.character.action = '发呆'
      })
    case 'color':
      color = k
      break
    case 'zoom': {
      const pose = k || '站立'
      const outfit = plain ? 'plain' : tryOn || c.currentOutfitId
      const list = ['站立', ...gestures, '玩手机', '吃东西', '学习']
      return modal(
        '细节预览',
        '<div class="zoom">' +
          (k && pose !== '站立' ? actor(pose, 8, outfit) : doll(8, '', outfit)) +
          '</div><div class="poseOptions">' +
          list.map((key) => btn('zoom:' + key, key, key === pose ? 'active' : '')).join('') +
          '</div>',
      )
    }
    case 'hair':
      $('main').scrollTop = 0
      return update((x) => {
        x.character.currentHairId = k
        if (c.hairColorMode === 'original') x.character.hairColorHex = find(hairList, k).original
      })
    case 'fitting':
      tab = 'outfit'
      return go('wardrobe', k)
    case 'try':
      plain = false
      tryOn = k
      $('main').scrollTop = 0
      break
    case 'wear':
      if (owned(s, k) && find(all, k)) {
        update((x) => (x.character.currentOutfitId = k))
        go('room')
        $('.doll')?.classList.add('changed')
      }
      return
    case 'saveColor':
      return update((x) => {
        const list = x.character[color === 'hair' ? 'savedHairSwatches' : 'savedEyeSwatches']
        if (!list.includes(c[color + 'ColorHex'])) list.push(c[color + 'ColorHex'])
      })
    case 'resetColor':
      return setColor(color === 'hair' ? find(hairList, c.currentHairId).original : '#79524d', true)
    case 'swatch':
      return setColor(k)
    case 'lock':
    case 'unlock':
      if (confirm('确认修改衣柜、权限与房间的解锁状态？')) update((x) => S.unlock(x, a === 'unlock'))
      return
    case 'delBill':
      if (confirm('删除这笔记录并扣除相应累充？'))
        update((x) => {
          x.player.totalSpent = Math.max(0, p.totalSpent - find(p.bills, k).amount)
          x.player.bills = p.bills.filter((b) => b.id !== k)
          S.recount(x)
        })
      return
    case 'export': {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([store.backup()], { type: 'application/json' }))
      link.download = 'otome-' + p.uid + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 2000)
      return
    }
    case 'import':
      return modal('恢复小窝', '<input aria-label="导入 JSON" type="file" accept=".json,application/json">')
    case 'workshop':
      return modal(
        '导入素材',
        '<p>粘贴含 id、name、palette、outfitMain 或 hairFront 的 JSON 对象或数组。支持 44×68 和 176×272。精品进入商城，SR、SSR 进入卡池。</p>' +
          form('asset', '<textarea required name="json" placeholder="粘贴素材 JSON"></textarea>', '预览'),
      )
    case 'asset':
      currentAsset = +k
      return calibrate()
    case 'layer':
      part = k
      return calibrate()
    case 'shift': {
      const delta = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k],
        a = craft[currentAsset]
      a.offsets[part] = a.offsets[part].map((v, i) => v + delta[i])
      return calibrate()
    }
    case 'saveAsset':
      update((x) => {
        for (const a of craft) {
          if (a.hairFront) {
            x.character.customHairs.push(a)
            x.character.unlockedHairs.push(a.id)
          } else {
            x.character.customOutfits.push(a)
            x.character.unlockedOutfits.push(a.id)
          }
        }
      })
      dialog.close()
      return toast('已保存到衣柜')
  }
  render(s)
}
function submit(f, d) {
  const { text, memo } = d
  if (Object.values(d).some((v) => /[|｜【】\[\]]/.test(v)) && f === 'order')
    throw Error('订单中不能含指令分隔符')
  switch (f) {
    case 'mood':
      return saveMood(d.feeling, d.react)
    case 'send':
      if (text) return send(text)
      return
    case 'note':
      return send('递给你一张便签 ' + memo, { kind: 'NOTE', memo })
    case 'todo': {
      const dueAt = d.due ? new Date(d.due).getTime() : null
      if (d.due && !Number.isFinite(dueAt)) throw Error('请选择有效的约定时间')
      update((x) => {
        if (!addTodo(x.memory.todos, d.title, d.actor, now(), dueAt)) throw Error('事项为空或已有相同待办')
      })
      return ledger()
    }
    case 'memory':
      update((x) => S.remember(x, text, +d.layer, '手动'))
      return memory()
    case 'editMem':
      update((x) => (find(x.memory.entries, d.id).text = text))
      return memory()
    case 'diary':
      update((x) => x.room.diaryEntries.unshift({ ts: now(), text }))
      return click('diary')
    case 'pool':
      if (+d.ssrRate + +d.srRate > 100 || +d.softPity > +d.hardPity) throw Error('概率总和或保底范围有误')
      update((x) => {
        for (const [k, v] of Object.entries(d))
          x.gm[k] = k.endsWith('Rate') ? +v / 100 : k.endsWith('Pity') ? +v : v
      })
      break
    case 'price':
      update((x) => (x.gm.customPrices[d.key] = +d.price))
      break
    case 'order':
      return order({ ...d, price: +d.price, id: 'temp-' + S.id() })
    case 'account':
      update((x) =>
        Object.assign(x.player, {
          ...d,
          alias: d.nickname !== buddy.name,
          totalSpent: +d.totalSpent,
          vipLevel: +d.vipLevel,
        }),
      )
      break
    case 'bill':
      update((x) => S.bill(x, d.name, +d.amount, memo))
      break
    case 'config': {
      const { mode, baseUrl, model, personaPrompt, apiKey } = d
      let nextSecret = secret
      if (mode === 'api') {
        normalizeChatApiUrl(baseUrl)
        if (!model) throw Error('请填写模型')
        const sameEndpoint = baseUrl === g.apiConfig.baseUrl
        nextSecret = apiKey || (sameEndpoint ? secret : '')
      }
      update((x) => (x.gm.apiConfig = { mode, baseUrl, model, personaPrompt }))
      secret = nextSecret
      chatApi()
      dialog.querySelector('[data-api-result]').textContent = 'API 设置已保存'
      return
    }
    case 'asset': {
      const data = JSON.parse(d.json)
      craft = [].concat(data).map((o) => parseAsset(o))
      if (!craft.length || new Set(craft.map((o) => o.id)).size !== craft.length)
        throw Error('空素材或重复编号')
      currentAsset = 0
      part = ''
      return calibrate()
    }
  }
  toast('已保存')
}
document.addEventListener('submit', (e) => {
  e.preventDefault()
  try {
    const d = Object.fromEntries(new FormData(e.target))
    for (const k in d) d[k] = d[k].trim()
    if (e.target.dataset.f === 'mood') d.react = e.submitter?.value === 'react'
    submit(e.target.dataset.f, d)
  } catch (err) {
    showError(err)
  }
})
function showError(err) {
  if (dialog.open) {
    dialog.querySelector('.error')?.remove()
    const el = document.createElement('p')
    el.className = 'error'
    el.textContent = err.message
    dialog.prepend(el)
    dialog.scrollTop = 0
  } else toast(err.message)
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]')
  if (!el) return
  try {
    click(...el.dataset.a.split(':'))
  } catch (err) {
    showError(err)
  }
})
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.id === 'moodText') {
    $('#moodCount').textContent = el.value.length + ' / 160'
    dialog
      .querySelectorAll('.feelList button')
      .forEach((b, i) => b.classList.toggle('chosenMood', el.value.trim() === moods[i][0]))
    return
  }
  if (el.name === 'text' && el.form?.dataset.f === 'send') draft = el.value
  if (!['range', 'color'].includes(el.type)) return
  const sliders = [...document.querySelectorAll('[data-hsl]')]
  const v = el.type === 'color' ? el.value : hexColor(...sliders.map((input) => +input.value))
  if (el.type === 'color') toHSL(v).forEach((n, i) => (sliders[i].value = n))
  $('input[type=color]').value = v
  $('#hex').textContent = v
  $('#ramp').innerHTML = ramp(v)
  const canvas = $('.preview canvas')
  drawDoll(
    canvas,
    { ...appearance(), [color + 'ColorHex']: v },
    find(hairList, c.currentHairId),
    plain ? null : find(all, tryOn || c.currentOutfitId),
    4,
  )
})
document.addEventListener('change', (e) => {
  const el = e.target
  if (el.name === 'mode' && el.form?.dataset.f === 'config')
    el.form.querySelector('[data-api-fields]').hidden = el.value !== 'api'
})
document.addEventListener('change', async (e) => {
  try {
    if (['range', 'color'].includes(e.target.type)) setColor($('#hex').textContent)
    if (e.target.type === 'file' && e.target.files[0]) {
      if (busy || rolling) throw Error('请等待本轮完成')
      summaryRequest?.abort()
      const data = JSON.parse(await e.target.files[0].text())
      data.character.customOutfits = data.character.customOutfits.map((o) => parseAsset(o, true))
      data.character.customHairs = data.character.customHairs.map((o) => parseAsset(o, true))
      if (confirm('确认覆盖当前玩家的小窝？')) {
        store.restore(JSON.stringify(data))
        secret = ''
        update((x) => {
          if (!x.player.alias) x.player.nickname = buddy.name
          S.visit(x)
        })
        go('room')
        toast('已恢复，当前使用小手机 API 设置')
      }
    }
  } catch (err) {
    showError(err)
  }
})
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.object')
  if (!diy || !el || !e.isPrimary) return
  selected = el.dataset.a.split(':')[1]
  const item = r.placedItems.find((i) => i.key === selected)
  drag = {
    el,
    id: e.pointerId,
    x: item.x,
    y: item.y,
    left: e.clientX,
    top: e.clientY,
    area: $('.scene').getBoundingClientRect(),
  }
  el.setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  const d = drag,
    b = d.area,
    w = (d.el.offsetWidth * 50) / b.width,
    h = (d.el.offsetHeight * 100) / b.height
  d.nx = Math.min(100 - w, Math.max(w, d.x + ((e.clientX - d.left) * 100) / b.width))
  d.ny = Math.min(99, Math.max(h, d.y + ((e.clientY - d.top) * 100) / b.height))
  Object.assign(d.el.style, { left: d.nx + '%', top: d.ny + '%', zIndex: 101 })
})
document.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  const { nx, ny } = drag
  drag = null
  if (nx != null)
    update((x) =>
      Object.assign(
        x.room.placedItems.find((i) => i.key === selected),
        { x: nx, y: ny },
      ),
    )
  else render(s)
})
document.addEventListener('pointercancel', () => {
  if (drag) {
    drag = null
    render(s)
  }
})
