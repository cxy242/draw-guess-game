'use strict'
;(async () => {
  const $ = (s, el = document) => el.querySelector(s),
    all = (s, el = document) => [...el.querySelectorAll(s)]
  const phone = $('#phone'),
    screen = $('#screen'),
    nav = $('#nav'),
    layer = $('#layer'),
    preview = $('#preview')
  const api = window.XGData,
    { now, uid, hosted } = api
  const E = (v) =>
    String(v ?? '').replace(
      /[<>&"']/g,
      (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c],
    )
  const rich = (s) =>
    E(s)
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/\n/g, '<br>')
  const pad = (n) => String(n).padStart(2, '0'),
    range = (n) => Array.from({ length: n }, (_, i) => i)
  const day = (t) => {
    let d = new Date(t)
    return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
  }
  const hm = (t) => {
    const d = new Date(t)
    return pad(d.getHours()) + ':' + pad(d.getMinutes())
  }
  const dt = (t) => day(t) + 'T' + hm(t),
    fmt = (t) => day(t).replaceAll('-', '.') + '　' + hm(t)
  const month = (t) => day(t).slice(0, 7),
    wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const clamp = (n, l, h) => Math.max(l, Math.min(h, n))
  const colors = ['#f2e4ca', '#e6c3bc', '#cad1b7', '#bbcdd5', '#d8c5a8', '#ded0d7', '#eee8da', '#c5b6a6']
  const ink = ['#9d5b55', '#586b57', '#7e6b59', '#617992', '#9d7851', '#79667b']
  const clean = (c) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : colors[0])
  const src = (s) => (/^data:(image\/(png|jpeg|jpg|webp|gif)|audio\/[\w.;=,+-]+);base64,/.test(s) ? s : '')
  let data
  try {
    data = await api.init()
  } catch (e) {
    screen.textContent = '信格暂时不能打开。' + e.message
    if (hosted) {
      const close = document.createElement('button')
      close.textContent = '返回月月'
      close.onclick = api.exit
      screen.append(close)
      api.done()
    }
    return
  }
  let me = data.me
  const { store: S, people } = data,
    C = S.settings
  C.inspired ??= []
  const post = window.XingePost
  const save = async () => {
    try {
      await api.save()
      badge()
      return true
    } catch (e) {
      toast('保存失败，' + e.message)
      return false
    }
  }
  let route = 'G2',
    history = [],
    letter,
    entry,
    draft,
    editor,
    book,
    filter = '',
    index = 0,
    page = 0,
    locked = !!C.lock,
    unlock = new Set(),
    menu = '',
    after = null,
    cleanUp = null
  let box = -1,
    dateFilter = '',
    bookPage = -1,
    focusMonth = month(now()),
    qText = '',
    activeTag = 0,
    busy = false
  const views = {},
    actions = {},
    navs = ['G2', 'W1', 'D1', 'S1']
  const titles = {
    G1: '启动密码',
    G2: '邮驿主页',
    G3: '全局搜索',
    L1: '候启信柜',
    L2: '信封正反',
    L3: '开启信封',
    L4: '三页信纸',
    L5: '展信',
    L6: '拼贴图文信',
    L7: '写信幕后',
    L8: '潮汐信藏',
    L9: '信件菜单',
    L10: '碎纸机',
    W1: '写信台',
    W2: '选择角色',
    W2b: '自定义对象',
    W3: '口吻与契机',
    W4: '书信形式',
    W5: '信封工坊',
    W6: '三页手书',
    W7: '拼贴工坊',
    W8: '见字如晤 · 封缄',
    W9: '送达',
    D1: '日记',
    D2: '写卡',
    D2b: '录音',
    D2c: '添加内容',
    D2d: '手账素材',
    D3: '排版事务所',
    D4: '心情精灵',
    D5: '手记纸箱',
    D6: '日记详情',
    D7: '卡片菜单',
    D8: '装订书架',
    D8b: '藏书衣 · 换封面',
    D9: '翻阅日记',
    D10: '晴雨月历',
    D11: '每日打卡',
    D12: '岁时图鉴',
    S1: '设置',
    S2: '信件权限',
    S3: '定时写信',
    S4: '日记隐私',
    S5: '提示词',
    S6: '生图与素材',
    S7: '阅读与动效',
    S8: '安全与数据',
  }
  const paths = {
    back: 'M15 5 8 12l7 7',
    next: 'M9 5l7 7-7 7',
    arrow: 'M3 12h18m-6-6 6 6-6 6',
    search: 'M18 10A7.5 7.5 0 1 1 3 10a7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
    x: 'M5 5l14 14M5 19 19 5',
    plus: 'M4 12h16M12 4v16',
    down: 'M6 9l6 6 6-6',
    up: 'M6 15l6-6 6 6',
    ok: 'M4 12l5 5L20 6',
    G2: 'M3 21h18M5 20V9a7 7 0 1 1 14 0v11M4 9h16M8 6h8M7 12h10v6H7z M7 12l5 3.5 5-3.5M12 2V1',
    W1: 'M2 22l12-12M6 18Q4 6 22 2L20 9l-4 1 3 1q-4 7-13 7Zm5 3h10M9 14V9',
    D1: 'M3 4Q6 2 12 5q6-3 9-1v15q-5-1-9 2-5-3-9-2ZM12 5v16M6 8l3 1m-3 2 3 1m6-4 3-1m-3 4 3-1M16 4v10l1.5-2L19 13V4',
    S1: 'M9 2h6l.5 3 2 1 3-1 2 5-2.5 2v1l2 2-2 4-3-1-2 1-.5 3h-5L9 19l-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    mail: 'M2 5h20v14H2z M2 5l10 8L22 5M2 19l7-8m6 0 7 8',
    box: 'M3 8h18v13H3zM2 8l3-5h14l3 5M9 12h6',
    calendar: 'M3 5h18v16H3zM3 9h18M7 3v4m10-4v4M7 13h1m3 0h1m3 0h1m-9 4h1m3 0h1',
    heart: 'M12 21 3 12Q-1 3 8 3q3 0 4 4 2-4 5-4 8 0 4 9Z',
    edit: 'M3 21l2-6L18 2l4 4L9 19zM5 15l4 4m6-14 4 4',
    more: 'M5 12a.6.6 0 1 1-1 0 .6.6 0 1 1 1 0m8 0a.6.6 0 1 1-1 0 .6.6 0 1 1 1 0m8 0a.6.6 0 1 1-1 0 .6.6 0 1 1 1 0',
    flip: 'M3 10a9 9 0 0 1 17-2l1 2m0-6v6h-6m6 4a9 9 0 0 1-17 2l-1-2m0 6v-6h6',
    mic: 'M9 12V5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0Zm-4-1a7 7 0 0 0 14 0m-7 7v4m-4 0h8',
    pic: 'M2 4h20v16H2ZM2 17l7-7 5 5 3-3 5 5M17 8h.2',
    grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
    share: 'M5 10H3v11h18V10h-2M12 15V2l-5 5m5-5 5 5',
  }

  const I = (n, z = 21) =>
    `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`
  const b = (a, label, v = '', cls = '', name = '') =>
    `<button type="button" class="${cls}" data-a="${a}" data-v="${E(v)}" ${name ? `aria-label="${E(name)}" title="${E(name)}"` : ''}>${label}</button>`
  const ico = (a, icon, name, v = '') => b(a, I(icon), v, 'ico', name)
  const btn = (a, label, v = '', second = false) => b(a, label, v, second ? 'btn ghost' : 'btn')
  const row = (a, label, v = '', lead = '', foot = '') =>
    b(a, `${lead}<span>${label}</span><small>${foot}</small>${I('next', 15)}`, v, 'row')
  const group = (name, content) => `<h3>${name}</h3><div class="group">${content}</div>`
  const iconrow = (a, l, v, n, desc = '') => row(a, l, v, art(n, 46), desc)
  const tabs = (list, val, a) =>
    `<div class="tabs">${list.map((n, i) => b(a, E(n), i, i == val ? 'sel' : '')).join('')}</div>`
  const input = (id, val = '', ph = '', type = 'text', opts = '') =>
    `<input id="${id}" type="${type}" placeholder="${E(ph)}" value="${E(val)}" ${opts}>`
  const area = (id, val, ph = '', extra = '') =>
    `<textarea id="${id}" placeholder="${E(ph)}" ${extra}>${E(val)}</textarea>`
  const field = (n, ctrl) => `<label class="field"><span>${n}</span>${ctrl}</label>`
  const select = (id, arr, val) =>
    `<select id="${id}">${arr.map((n, i) => `<option value="${i}" ${i == val ? 'selected' : ''}>${E(n)}</option>`).join('')}</select>`
  const tip = (t) => `<p class="tip">${t}</p>`,
    line = (t) => `<div class="flourish"><i></i>${t}<i></i></div>`
  const head = (title = titles[route], right = '', left = ico('back', 'back', '返回')) =>
    `<header>${left}<strong>${title}</strong><aside>${right}</aside></header>`
  const main = (s, cls = '') => `<div class="scroll ${cls}">${s}</div>`,
    foot = (s) => `<footer>${s}</footer>`
  const art = (n, size = 58) => `<i aria-hidden="true" class="art a${n}" style="--sz:${size}px"></i>`
  const scene = (n) => `<i class="scene s${n}"></i>`
  const empty = (title, action = '', n = 3) =>
    `<div class="empty">${art(n, 96)}<p>${title}</p>${action}</div>`
  const toast = (t) => {
    const o = $('#notice')
    o.textContent = t
    o.classList.add('show')
    clearTimeout(toast.t)
    toast.t = setTimeout(() => o.classList.remove('show'), 3200)
  }
  const seq = (items, prop = 'at') =>
    items.slice().sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || b[prop] - a[prop])
  const person = (k) => people.find((p) => p.key === k)
  const future = (l) => l.scheduledAt > now()
  const count = () => S.letters.filter((l) => !l.readAt && !future(l)).length
  let lastBadge = -1
  const badge = () => {
    const n = C.badge ? count() : 0
    if (n !== lastBadge) {
      api.badge(n)
      lastBadge = n
    }
  }
  function go(r, replace = false) {
    if (!replace && route !== r) history.push(route)
    route = r
    render()
  }
  function back() {
    if (menu) return hide()
    if (route === 'D9') return actions.stowBook()
    if (reviewing) return foldSaved()
    if (shelfFocus) return closeMail()
    route = history.pop() || 'G2'
    render()
  }
  function root(r) {
    history = []
    filter = ''
    box = -1
    index = 0
    dateFilter = ''
    qText = ''
    if (r !== 'G2') history = ['G2']
    go(r, true)
  }
  function hide() {
    if (cleanUp) {
      cleanUp()
      cleanUp = null
    }
    menu = ''
    layer.replaceChildren()
  }
  function sheet(title, content, id = 'sheet') {
    hide()
    menu = id
    layer.innerHTML = `<div class="veil" data-a="hide"></div><div class="sheet" data-kind="${E(id)}" role="dialog" aria-label="${E(title)}"><div class="bar"><h2>${title}</h2>${ico('hide', 'x', '关闭')}</div>${content}</div>`
  }
  function ask(title, html, fn, submit = '确认') {
    sheet(title, html + foot(btn('confirm', submit)))
    after = fn
  }
  function run(fn) {
    Promise.resolve()
      .then(fn)
      .catch((e) => {
        console.error(e)
        toast(e.message || '操作未完成')
      })
  }
  const val = (id) => $('#' + id)?.value?.trim() || ''
  function render(keep = false) {
    reviewing = null
    shelfFocus = null
    cancelAnimationFrame(tween)
    hide()
    let y = keep ? $('.scroll')?.scrollTop : 0
    if (locked) route = 'G1'
    if (!['D6', 'D2', 'D2d', 'D3', 'D4', 'D9'].includes(route)) unlock.clear()
    const tab = route[0] === 'D' ? 2 : route[0] === 'S' ? 3 : route[0] === 'W' ? 1 : 0
    phone.dataset.view = route
    phone.classList.toggle('light', !!C.light)
    phone.style.setProperty('--fs', C.size + 'px')
    phone.style.setProperty('--lh', C.leading)
    screen.innerHTML = views[route]()
    nav.innerHTML = navs
      .map((r, i) =>
        b(
          'root',
          I(r, 25) + `<span>${['邮驿', '写信', '日记', '设置'][i]}</span>`,
          r,
          tab === i ? 'active' : '',
        ),
      )
      .join('')
    nav.hidden = route === 'G1' || route === 'W8' || busy
    if (y && $('.scroll')) $('.scroll').scrollTop = y
    if (!hosted)
      preview.innerHTML =
        locked || busy
          ? ''
          : `<details><summary>${I('grid', 13)} 44 页全览 ${I('down', 13)}</summary><section>${Object.entries(
              titles,
            )
              .map(([id, n]) => b('jump', `<small>${id}</small>${n}`, id, id === route ? 'sel' : ''))
              .join('')}</section></details>`
    if (['L1', 'L8'].includes(route)) positionRack(index)
    if (route === 'G2' && data.temporary) toast('浏览器未允许本地存储。本次记录仅在此页保留，请导出备份。')
    if (!C.light && !keep) animateEntry()
    if (route === 'L10') initShred()
    if (route === 'W8' && !busy) run(previewPost)
    if (['L2', 'L3', 'L4'].includes(route)) showMail({ instant: true, start: route })
  }
  Object.assign(actions, {
    root,
    go: (r) => go(r),
    hide,
    back,
    confirm: () => after(),
    exit: () => {
      if (hosted) api.exit()
      else if (C.lock) {
        locked = true
        unlock.clear()
        render()
      } else toast('当前是独立预览，接入后可返回月月机')
    },
    jump: (r) => jump(r),
  })
  function animateEntry() {
    const stagger = (selector, amount, from) => {
      all(selector, screen)
        .slice(0, amount)
        .forEach((el, i) =>
          el.animate([from, { opacity: 1, transform: 'none' }], {
            duration: 360,
            delay: i * 39,
            easing: 'cubic-bezier(.16,.64,.25,1)',
            fill: 'backwards',
          }),
        )
    }
    if (route === 'D2d')
      stagger('.tile > :first-child', 12, {
        opacity: 0.15,
        transform: 'translateY(8px) rotate(5deg) scale(.88)',
      })
    if (route === 'D3') stagger('.paper', 1, { opacity: 0.5, transform: 'translateY(12px) rotate(-1deg)' })
    if (route === 'D6')
      stagger('.asideNote', 6, { opacity: 0.2, transform: 'translateY(-16px) rotate(3deg)' })
    if (route === 'D10') stagger('.calendar button svg', 12, { opacity: 0.3, transform: 'scale(.72)' })
    if (route === 'W1')
      stagger('.choices .art', 4, { opacity: 0.3, transform: 'translateY(7px) rotate(-15deg)' })
    if (route === 'D8b')
      stagger('.cover', 6, { opacity: 0.55, transform: 'perspective(620px) rotateY(-28deg)' })
    if (route === 'D1') stagger('.freshBook', 1, { opacity: 0.45, transform: 'translateY(-14px)' })
  }
  let pressed = 0,
    swallow = false
  document.addEventListener('click', (e) => {
    if (swallow) {
      e.preventDefault()
      swallow = false
      return
    }
    const t = e.target.closest('[data-a]')
    if (!t || (busy && !['cancelPost', 'fastSeal'].includes(t.dataset.a))) return
    const { a, v } = t.dataset
    if (actions[a]) run(() => actions[a](v, t, e))
  })
  document.addEventListener('keydown', (e) => {
    if (busy) return
    if (e.key === 'Escape') {
      if (menu) hide()
      else if (route !== 'G1') back()
    }
    if (e.target.matches('input,textarea,select')) return
    if (['L1', 'L8'].includes(route) && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      step(e.key === 'ArrowDown' ? 1 : -1)
    }
    if (route === 'D9' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) turn(e.key === 'ArrowRight' ? 1 : -1)
  })
  function preventTap() {
    swallow = true
    setTimeout(() => (swallow = false), 380)
  }
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-long]')
    if (!el || busy) return
    pressed = setTimeout(() => {
      preventTap()
      actions[el.dataset.long](el.dataset.key)
    }, 580)
  })
  for (let ev of ['pointerup', 'pointercancel', 'pointermove'])
    document.addEventListener(ev, (e) => {
      if (ev !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 3) clearTimeout(pressed)
    })
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('[data-long]')) e.preventDefault()
  })
  function upload(accept, callback, multi = false) {
    const el = $('#files')
    el.accept = accept
    el.multiple = multi
    el.value = ''
    el.onchange = () => {
      if (el.files.length) run(() => callback([...el.files]))
    }
    el.click()
  }
  function readFile(f) {
    return new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result)
      r.onerror = () => reject(r.error)
      r.readAsDataURL(f)
    })
  }
  function download(name, blob) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 20000)
  }
  async function capture(html, title) {
    const el = document.createElement('div')
    el.className = 'capture'
    el.innerHTML = html
    phone.append(el)
    try {
      await document.fonts.ready
      await Promise.all(all('img', el).map((i) => i.decode().catch(() => {})))
      const canvas = await html2canvas(el, {
        scale: Math.min(2.5, 14500 / el.scrollHeight),
        logging: false,
        backgroundColor: '#f5efe4',
      })

      const object = $('.envelope', el)
      if (object) {
        const n = Number(object.className.match(/design(\d+)/)?.[1] || 0)
        const box = object.getBoundingClientRect(),
          base = el.getBoundingClientRect()
        const ctx = canvas.getContext('2d'),
          x = canvas.width / base.width,
          y = canvas.height / base.height
        ctx.save()
        ctx.resetTransform()
        ctx.translate((box.x - base.x) * x, (box.y - base.y) * y)
        ctx.scale((box.width * x) / 600, (box.height * y) / 384)
        const outline = new Path2D(shapes[n])
        const outside = new Path2D()
        outside.rect(-1e3, -1e3, 2600, 2400)
        outside.addPath(outline)
        ctx.fillStyle = '#f5efe4'
        ctx.fill(outside, 'evenodd')
        ctx.lineWidth = 2
        ctx.strokeStyle = '#876240'
        ctx.stroke(outline)
        ctx.restore()
      }

      const file = await new Promise((r) => canvas.toBlob(r))
      if (!file) throw Error('图片过长，导出失败')
      download(title + '.png', file)
      toast('已生成长图')
    } finally {
      el.remove()
    }
  }

  const vine = `<svg width="70" height="32" viewBox="0 0 75 34" fill="none" stroke="currentColor" stroke-width="1"><path d="M1 23C32 24 46 1 66 13c12 7-6 16-7 6-1-4 6-6 6-1M19 20c10-5 10-18 23-17m-5 12c17-2 14 13 5 11-7-3 2-10 3-4M52 10c9-7 15-7 20 1"/><path fill="currentColor" d="M6 23q9-2 13 6-9-1-13-6M14 22q-6-3-6-9 8 3 6 9M20 20q5-8 3-12-6 6-3 12M31 17q-2 10-10 12 2-9 10-12M36 5q7-6 12-3-5 5-12 3M34 14q8-11 15-6l-15 6Z"/></svg>`
  const logo = () => `<div class="brand">${vine}<h1>信格</h1>${vine}</div>`
  const dateLine = () =>
    line(`${day(now()).replaceAll('-', ' · ')}　星期${'日一二三四五六'[new Date(now()).getDay()]}`)
  const slip = () => `<span class="slip"><i class="art wax1"></i></span>`
  views.G2 = () => `<div class="landing">
 <div class="top">${b('exit', I('back', 18) + '小手机')}${ico('go', 'search', '搜索信件和日记', 'G3')}</div>
 <div class="mast">${logo()}<em>Poste Maritime</em></div>
 <button class="postbox ${count() ? '' : 'emptyBox'}" data-a="openPost" aria-label="打开邮筒，查看 ${count()} 封新信">
 <span class="postImg"></span><span class="flagSky"></span><span class="flagSignal"></span><span class="cavity"></span><span class="door"></span><i class="latch"></i>
 ${count() ? `<span class="peek">${slip()}</span>` : ''}
 <span class="flying">${count() ? slip().repeat(Math.min(3, count())) : ''}</span></button>
 ${b('openPost', `${I('mail', 20)}<span>${count() ? `有 <b>${count()}</b> 封新信` : '打开信箱'}</span>${I('next', 16)}`, '', 'unread')}
 <div class="today">${dateLine()}</div>
 <div class="shortcuts">${['已拆信件', 'AI 来信', '今日日记'].map((s, i) => b('shortcut', art([53, 60, 77][i], 68) + `<span>${s}</span>`, i)).join('')}</div></div>`
  actions.openPost = async () => {
    busy = true
    $('.postbox').classList.add('opened')
    await wait(C.light ? 100 : 1580)
    busy = false
    filter = ''
    index = 0
    go('L1')
  }
  actions.shortcut = (v) => {
    if (v === '0') {
      index = Math.min(1, S.letters.filter((l) => l.readAt).length - 1)
      filter = ''
      go('L8')
    } else if (v === '1') quickLetter()
    else root('D1')
  }
  const isLocked = (d) => d.lock && !unlock.has(d.key)
  const blockText = (d) => d.blocks?.map((x) => x.text).join(' ') || ''
  const results = () => {
    let k = qText.toLowerCase().trim(),
      html = ''
    for (let item of seq([...S.letters, ...S.diaries])) {
      const l = !!item.recipientType,
        secure = l ? future(item) || !item.readAt : isLocked(item)
      const who = l ? `${E(item.from)} → ${E(item.to)}` : secure ? '已锁日记' : E(item.title || '随手记')
      let summary = secure
        ? ''
        : [
            moodAt(item.mood)?.name,
            blockText(item),
            item.pages?.join(' '),
            item.reason,
            item.notes?.map((n) => n.text).join(' '),
          ].join(' ')
      if (
        [who, item.address, item.signature, day(item.at), fmt(item.at), summary]
          .join(' ')
          .toLowerCase()
          .includes(k)
      )
        html += row(
          l ? 'letter' : 'diary',
          `${who}<small>${day(item.at)} · ${secure ? (l ? '未拆' : '已上锁') : E(summary.trim().slice(0, 18))}</small>`,
          item.key,
          art(l ? 0 : 2, 40),
        )
    }
    return html || empty('没有找到相关记录')
  }
  views.G3 = () =>
    head() +
    main(
      `<div class="search">${I('search')}${input('query', qText, '搜内容、角色、心情或日期', 'search')}</div><div id="results">${results()}</div>`,
    )
  document.addEventListener('input', (e) => {
    if (e.target.id === 'query') {
      qText = e.target.value
      $('#results').innerHTML = results()
    }
  })

  const styles = ['贝扇听潮', '蔷薇四月', '星河双扉', '远行印记', '草木拾遗', '夜车过站', '一叶渡月']
  const stamps = [
    '岬角灯塔',
    '海沫维纳斯',
    '蓝帆',
    '赫尔墨斯',
    '归鸟',
    '星仪',
    '海神',
    '海蜇',
    '双豚',
    '迷宫',
    '裂石榴',
    '礁池',
  ]
  const stamp = (i) => `<span class="stamp engraved m${+i}" title="${E(stamps[i])}"></span>`
  const mark = (t) =>
    `<span class="mark"><i>POSTE<br>${day(t).slice(5).replace('-', '·')}<br>✦</i><svg viewBox="0 0 80 26" fill="none" stroke="currentColor">${range(
      4,
    )
      .map((i) => `<path d="M0 ${5 + 5 * i}q10 -6 20 0t20 0t20 0t20 0"/>`)
      .join('')}</svg></span>`
  const cutout = (n) => `<i class="scrap cut${n}"></i>`
  const panel = (n) => `<i class="illustration plate${n}"></i>`

  const shapes = [
    'M8 183Q-12 124 42 110Q34 52 100 56Q121 5 183 27Q231 -16 269 13Q300 -10 331 13Q369 -16 417 27Q479 5 500 56Q566 52 558 110Q612 124 592 183L412 344Q448 389 380 380L300 367L220 380Q152 389 188 344Z',
    'M300 42C421 -40 515 10 505 77C625 63 611 158 565 192C611 226 625 321 505 307C515 374 421 424 300 342C179 424 85 374 95 307C-25 321 -11 226 35 192C-11 158 -25 63 95 77C85 10 179 -40 300 42Z',
    'M16 384V154C16 -49 584 -49 584 154V384Z',
    'M8 108L132 7H572L594 27V357L572 377H132L8 276Z',
    'M8 66H36V20Q36 7 49 7H234L265 52H587V377H8Z',
    'M3 32H597V153A38 38 0 0 0 597 229V352H3V229A38 38 0 0 0 3 153Z',
    'M0 40L147 103L300 3L453 103L600 40L511 324L300 383L89 324Z',
  ]
  document.body.insertAdjacentHTML(
    'beforeend',
    `<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true"><defs>${shapes.map((d, i) => `<clipPath id="die${i}" clipPathUnits="objectBoundingBox"><path transform="scale(.00166666667 .00260416667)" d="${d}"/></clipPath><clipPath id="verso${i}" clipPathUnits="objectBoundingBox"><path transform="translate(1 0) scale(-.00166666667 .00260416667)" d="${d}"/></clipPath>`).join('')}</defs></svg>`,
  )
  const edge = (n) =>
    `<svg class="trim" viewBox="0 0 600 384" fill="none" stroke="currentColor" preserveAspectRatio="none"><path d="${shapes[n]}" stroke-width="5"/><path d="${shapes[n]}" stroke-width="2" stroke-dasharray="${n === 2 ? '1 0' : '5 4'}" transform="translate(12 9) scale(.96 .953)"/>${
      n === 0
        ? range(25)
            .map(
              (i) =>
                `<path d="M300 370L${i * 38 - 156} -40" opacity=".43" stroke-width="${i % 2 ? 1 : 2}"/>`,
            )
            .join('')
        : ''
    }</svg>`
  const envelopeColors = ['#f7dfbc', '#efc6bd', '#223953', '#c8a46e', '#e3dfc8', '#ead5a0', '#99b9bd']
  const mechanisms = [
    '扇骨贝壳 · 揭开贝扣',
    '四瓣折纸 · 轻解花结',
    '拱窗双门 · 拨开星锁',
    '旅行吊牌 · 绕开棉绳',
    '标本夹 · 掀开侧页',
    '夜车票根 · 撕开存根',
    '折纸帆船 · 舒展两翼',
  ]
  function faceDesign(l, n) {
    const name = callsign(l),
      date = day(l.at).replaceAll('-', '.')
    const code = `<span class="postCorner">${stamp(l.stamp || 0)}${mark(l.at)}</span>`
    const to = `<span class="dest" style="--toSize:${Math.min(7.2, 44 / Math.min(name.length, 10))}cqw">${E(name)}</span>`
    const from = `<span class="returnName">${E(signed(l))}　·　${date}</span>`
    const addr = `<div class="addr"><em>${['Per Mare', 'Fleurs', 'Nocturne', 'Bagages', 'Herbier', 'Passage', 'Bon vent'][n]}</em>${to}${from}</div>`
    const graphics = [
      `${art(50)}<span class="fanLine">✧　 La mer　 ✧</span>`,
      `${art(66)}${art(68)}${art(66)}<i class="petalOval"></i>`,
      `${panel(0)}<div class="archBand"></div>`,
      `<i class="hole"></i><div class="baggage">${cutout(0)}<span>N° 028</span></div>`,
      `<div class="press">${art(69)}${art(54)}</div><span class="nomen">FIG. 11 · BOTANIQUE</span>`,
      `<span class="coupon">EXPRESS<br>№ ${day(l.at).slice(5).replace('-', '')}<b>Ⅱ</b></span><div class="lineRail">CHEMINS DE FER</div>${cutout(2)}`,
      `${cutout(15)}<span class="triangle port"></span><span class="triangle starboard"></span>${art(61)}`,
    ][n]
    return `${graphics}${edge(n)}${addr}${code}`
  }
  function env(l, reverse = false) {
    const n = shapes[l.env] ? +l.env : 0,
      c = clean(l.color || envelopeColors[n]),
      dual = [1, 2, 6].includes(n)
    const side = (cls, decor = '') =>
      `<div class="${cls} wing"><div class="die">${edge(n)}${decor}</div></div>`
    const knot =
      n === 3
        ? '<i class="hole"></i><i class="cord"></i><i class="eyelet"></i><i class="eyelet"></i>'
        : n === 5
          ? '<i class="rip">DÉTACHER　✂</i>'
          : `<i class="disk">${n === 2 || n === 4 ? '<i class="art wax' + (n === 2 ? 5 : 3) + '"></i>' : art([50, 80, 90, 50, 70, 62, 62][n])}</i>`
    const back = `<div class="lining die"></div><div class="tucked"><div class="parcel"><div class="binding">${art([50, 66, 90, 63, 54, 78, 61][n], 60)}</div><div class="flyTitle">${['La mer', 'Fleurs', 'Nocturne', 'Voyage', 'Herbier', 'Express', 'Bon vent'][n]}</div></div></div>
     <div class="pouch die">${edge(n)}${art([51, 68, 64, 53, 69, 78, 53][n])}<div class="whisper">${['听潮汐慢慢说', '等一朵花开', '星月为证', '随你去远方', '夹一页春天', '一路平安', '风会带我来'][n]}</div></div>
     ${dual ? side('portWing', n === 2 ? panel(0) : art(n === 1 ? 66 : 61)) + side('starWing', n === 2 ? panel(0) : art(n === 1 ? 68 : 61)) : ''}
     ${n === 2 ? '' : side('lid', art([61, 66, 63, 63, 54, 53, 53][n]))}<div class="closure">${knot}</div>`
    const dark =
      Number.parseInt(c.slice(1, 3), 16) * 0.3 +
        Number.parseInt(c.slice(3, 5), 16) * 0.59 +
        Number.parseInt(c.slice(5), 16) * 0.11 <
      133
    return `<div class="env envelope ${dark ? 'darkInk' : ''} design${n} ${reverse ? 'reverse' : ''}" style="--env:${c};--die:url(#${reverse ? 'verso' : 'die'}${n})">${reverse ? back : `<div class="die faceCard">${faceDesign(l, n)}</div>`}</div>`
  }

  const flipEnv = (l) =>
    `<div class="rotor flip"><div class="frontLeaf">${env(l)}</div><div class="backLeaf">${env(l, true)}</div></div>`
  const stageRoute = (r) => {
    route = r
    phone.dataset.view = r
  }
  function controls(s) {
    const box = $('.mailActions', s.pane)
    box.innerHTML = s.extracted
      ? b('spread', '展开信纸　→', '', 'primary')
      : s.open
        ? b('unseal', I('up', 16) + ' 上滑或轻点抽出信纸', '', 'primary')
        : b('flip', I('flip', 15) + (s.flipped ? '看正面' : '看背面')) +
          (future(letter)
            ? `<span>${I('lock', 14)} ${fmt(letter.scheduledAt)} 开启</span>`
            : b('unseal', '拆开这封信', '', 'primary'))
  }
  async function showMail({ item = null, fromBack = false, start = 'L2', instant = false } = {}) {
    if (busy) return
    cancelAnimationFrame(tween)
    const cab = $('.cab'),
      origin = cab.getBoundingClientRect()
    let srcBox = item?.getBoundingClientRect()
    const pane = document.createElement('div')
    pane.className = 'focusMail'
    pane.innerHTML = `<div class="edgeControls">${ico('closeMail', 'back', '放回信柜')}<span>${E(letter.from)}　寄给　${E(callsign(letter))}</span>${ico('mailMenu', 'more', '信件操作', letter.key)}</div><button class="liveShell ascending" data-a="tapMail" aria-label="翻看、开启信封"><div class="rotor"><div class="frontLeaf"></div><div class="backLeaf"></div></div></button><div class="mailActions"></div>`
    const rotor = $('.rotor', pane),
      shell = $('.liveShell', pane)
    const pieces = item ? all('.piece', item) : null
    if (item) {
      for (let i = 0; i < 2; i++) rotor.children[i].append($('.env', pieces[i]))
      item.classList.add('absent')
    } else
      rotor.innerHTML = `<div class="frontLeaf">${env(letter)}</div><div class="backLeaf">${env(letter, true)}</div>`
    const flipped = fromBack || start === 'L3' || start === 'L4'
    rotor.classList.toggle('turned', flipped)
    cab.append(pane)
    const s = {
      cab,
      pane,
      shell,
      rotor,
      item,
      pieces,
      flipped,
      srcBox,
      origin,
      open: false,
      extracted: false,
    }
    shelfFocus = s
    stageRoute(start)
    busy = true
    const entrance = (t) => {
      const w = origin.width * 0.92,
        h = w * 0.64
      if (srcBox) {
        const y = srcBox.top - origin.top
        const top = lerp(y, (origin.height - h) / 2, t),
          bottom = lerp(y + srcBox.height, (origin.height + h) / 2, t)
        plane(
          shell,
          lerp(srcBox.width * (fromBack ? 0.843 : 1), w, t),
          lerp(srcBox.width, w, t),
          top,
          bottom,
          shell.offsetWidth,
          shell.offsetHeight,
        )
      }
    }
    s.entrance = entrance
    if (!instant && item) {
      entrance(0)
      await playFor(fromBack ? 385 : 275, entrance, arc)
    }
    cab.classList.add('focusing')
    shell.style.transform = ''
    shell.classList.remove('ascending')
    if (start === 'L4') {
      s.open = true
      rotor.classList.add('released')
      await extract(s, true)
    }
    if (start === 'L3') shell.classList.add('unseal')
    controls(s)
    busy = false
  }
  async function closeMail() {
    const s = shelfFocus
    if (!s || busy) return
    if (s.extracted || !s.item) {
      shelfFocus = null
      return s.extracted ? root('L8') : back()
    }
    busy = true
    if (s.open) {
      s.rotor.classList.remove('released')
      await wait(C.light ? 6 : 690)
    }
    if (s.flipped !== s.item.classList.contains('showBack')) await rotateMail(s)
    s.cab.classList.remove('focusing')
    await playFor(325, (t) => s.entrance(1 - t))
    s.pieces.forEach((p, i) => p.append($('.env', s.rotor.children[i])))
    s.item.classList.remove('absent')
    s.pane.remove()
    shelfFocus = null
    stageRoute('L1')
    positionRack(index)
    busy = false
  }
  async function rotateMail(s) {
    s.flipped = !s.flipped
    s.rotor.classList.toggle('turned', s.flipped)
    await wait(C.light ? 30 : 735)
  }
  async function unsealMail() {
    let s = shelfFocus
    if (!s || busy || future(letter)) return
    if (s.extracted) return spread()
    busy = true
    if (!s.open) {
      if (!s.flipped) await rotateMail(s)
      stageRoute('L3')
      s.open = true
      s.shell.classList.add('unseal', 'shiftDown')
      s.rotor.classList.add('released')
      await wait(C.light ? 35 : 1320)
    } else await extract(s)
    controls(s)
    busy = false
  }
  async function extract(s, instant = false) {
    const parcel = $('.parcel', s.rotor),
      shell = s.shell
    if (!instant) {
      s.rotor.classList.add('drawing')
      await wait(C.light ? 30 : 650)
    }
    const old = parcel.getBoundingClientRect(),
      base = s.pane.getBoundingClientRect()
    s.pane.append(parcel)
    s.parcel = parcel
    parcel.classList.add('freePaper')
    parcel.dataset.a = 'spread'
    parcel.setAttribute('role', 'button')
    parcel.tabIndex = 0
    parcel.style.width = old.width + 'px'
    parcel.style.height = old.height + 'px'
    const shift = old.top - base.top - (base.height - old.height) / 2
    s.pane.classList.add('onPaper')
    if (!instant) {
      const dur = C.light ? 10 : 790
      await Promise.all([
        shell.animate(
          [
            { translate: '0 0', opacity: 1 },
            { translate: '0 55vh', opacity: 0 },
          ],
          { duration: dur, easing: 'ease-in', fill: 'forwards' },
        ).finished,
        parcel.animate(
          [
            { transform: `translate(-50%,calc(-50% + ${shift}px))` },
            { transform: 'translate(-50%,-50%) rotate(-2deg)' },
          ],
          { duration: dur, easing: 'cubic-bezier(.32,.04,.25,1)', fill: 'forwards' },
        ).finished,
      ])
      if (!letter.readAt) {
        letter.readAt = now()
        letter.status = 'read'
        page = 0
        await save()
      }
    }
    shell.hidden = true
    s.extracted = true
    stageRoute('L4')
    if (letter.collage && !instant) await spread(true)
  }
  async function spread(auto = false) {
    if (busy && !auto) return
    const s = shelfFocus
    if (!s?.parcel) return
    busy = true
    const p = s.parcel,
      box = s.pane.getBoundingClientRect(),
      dur = C.light ? 10 : 785
    $('.mailActions', s.pane).innerHTML = ''
    const w = p.offsetWidth,
      h = p.offsetHeight
    p.getAnimations().forEach((a) => a.cancel())
    p.style.transform = 'translate(-50%,-50%)'
    p.classList.add('unbinding')
    const read = document.createElement('div')
    read.className = 'inSheet'
    read.innerHTML = letter.collage ? card(letter) : paper(letter, 0)
    p.prepend(read)
    await playFor(dur, (t) => {
      p.style.width = lerp(w, box.width - 32, t) + 'px'
      p.style.height = lerp(h, box.height - 151, t) + 'px'
      p.style.transform = `translate(-50%,-50%) rotate(${-2 * (1 - t)}deg)`
      read.style.opacity = String(clamp((t - 0.42) * 2, 0, 1))
    })
    const target = letter.collage ? 'L6' : 'L5'
    shelfFocus = null
    page = 0
    busy = false
    stageRoute(target)
    const controls = document.createElement('div')
    controls.innerHTML = views[target]()
    const targetScroller = $('.reading', controls)
    targetScroller.firstElementChild.replaceWith(...read.children)
    screen.replaceChildren(...controls.children)
    const sheet = targetScroller.firstElementChild
    sheet.style.animation = 'none'
    const r = sheet.getBoundingClientRect()
    sheet.animate([{ transform: `translateY(${box.top + 75 - r.top}px)` }, { transform: 'none' }], {
      duration: C.light ? 10 : 170,
    })
  }
  actions.closeMail = closeMail
  actions.tapMail = () => (shelfFocus?.open || route === 'L3' ? unsealMail() : actions.flip())
  actions.spread = () => spread()
  actions.flip = async () => {
    if (shelfFocus) {
      if (busy || shelfFocus.open) return
      busy = true
      await rotateMail(shelfFocus)
      controls(shelfFocus)
      busy = false
    } else $('.flip')?.classList.toggle('turned')
  }
  actions.unseal = unsealMail
  actions.rack = (v) => {
    if (reviewing || shelfFocus || busy) return
    let i = +v,
      item = $(`.item[data-v="${i}"]`)
    if (route === 'L8') return i === index ? unfoldSaved() : settle(currentPosition, i)
    const underside = item.classList.contains('showBack')
    if (!underside && i !== index) return settle(currentPosition, i)
    letter = rackList()[i]
    page = 0
    return showMail({ item, fromBack: underside })
  }
  views.L2 = views.L3 = views.L4 = () => `<section class="cab linen standalone"></section>`

  const navRack = (kind) =>
    kind === 'L1' ? ['全部', '写给我', '角色互写', '时光信'] : ['全部', '收到', '寄出', '互写', '收藏']
  const rackList = () =>
    seq(
      S.letters.filter(
        (l) =>
          !!l.readAt === (route === 'L8') &&
          (!filter || (filter === 'fav' ? l.favorite : l.recipientType === filter)),
      ),
    )
  const leadText = (l) => (l.collage ? blockText(l) : l.pages[0]).replaceAll('~~', '')

  // Full-bleed cabinets. Coordinates are measured inside the footage, with the mobile player removed.
  let currentPosition = 0,
    dragOrigin = 0,
    reviewing = null,
    shelfFocus = null
  const lerp = (a, b, t) => a + (b - a) * t,
    ease = (t) => t * t * (3 - 2 * t)
  const arc = (t) => 1 - (1 - t) ** 3
  function playFor(duration, draw, easing = ease) {
    return new Promise((resolve) => {
      let start
      const tick = (t) => {
        start ??= t
        let u = C.light ? 1 : clamp((t - start) / duration, 0, 1)
        draw(easing(u), u)
        if (u < 1) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
  }
  const postSeal =
    () => `<svg class="postalWave" viewBox="0 0 182 112" fill="none" stroke="currentColor" stroke-width="1.35">
 <g transform="rotate(-12 126 56)"><circle cx="126" cy="56" r="50"/><circle cx="126" cy="56" r="40" stroke-width="6" stroke-dasharray="1.25 5" stroke-dashoffset="9" pathLength="250"/><rect x="82" y="44" width="89" height="24" fill="var(--leaf)" stroke="none"/>
 <text x="126" y="62.5" text-anchor="middle" font-weight="600" font-size="17" fill="currentColor" stroke="none" font-family="Georgia, serif" letter-spacing="1">LETTRE</text></g>
 ${range(5)
   .map((i) => `<path d="M4 ${60 + i * 9} c27 -15 43 7 78 -13"/>`)
   .join('')}</svg>`

  const savedLeaf = (l) => {
    const m = new Date(l.at).toLocaleString('en-US', { month: 'short' }).toUpperCase(),
      at = new Date(l.at)
    const dayPart =
      at.getHours() < 5
        ? '凌晨'
        : at.getHours() < 12
          ? '上午'
          : at.getHours() < 14
            ? '中午'
            : at.getHours() < 18
              ? '下午'
              : '晚上'
    return `<div class="leaf">
    <div class="leafHead">
    <div class="postDate">${day(l.at).slice(-2)}<span>${m}</span></div>
    <div class="leafOrigin"><div>from <span class="${/[^\x00-\xff]/.test(l.from) ? 'han' : ''}">${E(l.from)}</span></div><small>${day(l.at).slice(5).replace('-', '.')} · ${dayPart} ${hm(l.at)}</small></div>
    ${postSeal()}</div>
    <div class="leafOpening">${E(callsign(l))}：<br>　　${E(l.greeting || '展信安。')}<span class="tinyStart">${E(leadText(l).slice(0, 8))}…</span></div>
    <span class="reread">再读一遍 →</span>
   </div>`
  }

  const rackFace = (l) =>
    `<div class="piece">${env(l)}${l.pin ? '<i class="pinned">置顶</i>' : ''}</div><div class="piece bottomPiece">${env(l, true)}</div>`
  function rack() {
    reviewing = null
    shelfFocus = null
    const list = rackList(),
      saved = route === 'L8'
    index = clamp(index, 0, Math.max(0, list.length - 1))
    const label = filter
      ? navRack(route)[
          (saved ? ['', 'in', 'out', 'cross', 'fav'] : ['', 'in', 'cross', 'future']).indexOf(filter)
        ]
      : ''
    const hdr = saved
      ? `<div class="silkHeader">${ico('back', 'back', '返回')}<div><em>Correspondance</em><span>潮 汐 信 藏</span></div><div>${ico('go', 'search', '搜索', 'G3')}${ico('currentMenu', 'more', '当前信件操作')}<small>${list.length} LETTERS</small></div></div>`
      : `<div class="cabTitle">${ico('back', 'back', '返回')}<span>候启 · 未拆信件</span>${ico('go', 'search', '搜索', 'G3')}</div>`
    return `<section class="cab ${saved ? 'silk' : 'linen'}">${hdr}
   ${list.length ? `<div class="rack ${saved ? 'accordion' : 'standing'}"><div class="folds">${list.map((l, i) => `<button data-long="mailMenu" data-key="${E(l.key)}" data-a="rack" data-v="${i}" class="item" aria-label="${E(l.from)} 寄给 ${E(callsign(l))}">${saved ? savedLeaf(l) : rackFace(l)}${l.favorite ? '<i class="fav">♡</i>' : ''}</button>`).join('')}</div></div>` : empty('这一格还没有信', btn('root', '去写信', 'W1'))}
   <div class="cabTools">${b('filters', I('grid', 15) + (saved && filter === 'out' ? '筛选' : label || '筛选')) + (saved ? b('filter', filter === 'out' ? '全部' : '我写的', filter === 'out' ? 0 : 2, 'ownMail') : '')}${ico('step', 'up', '上一封', -1)}<span id="pager"></span>${ico('step', 'down', '下一封', 1)}${saved ? b('shelfGo', '未拆信', 'L1') : b('shelfGo', '已拆信', 'L8')}</div></section>`
  }
  views.L1 = views.L8 = rack
  actions.shelfGo = (v) => {
    index = 0
    filter = ''
    go(v, true)
  }
  actions.filters = () =>
    sheet(
      '筛选信件',
      navRack(route)
        .map((s, i) => row('filter', s, i, art([52, 64, 62, 61, 63][i], 34)))
        .join(''),
    )
  // A planar projective transform. The two widths and both edges stay exact at all intermediate samples.
  function plane(el, wt, wb, y0, y1, W, H) {
    let a = wt / wb
    el.style.transform = `matrix3d(${wt / W},0,0,0,0,${(y1 * a - y0) / H},0,${(a - 1) / H},0,0,1,0,0,${y0},0,1)`
  }
  function sample(knots, x) {
    let i = 1
    while (i < knots.length - 1 && x > knots[i][0]) i++
    let a = knots[i - 1],
      c = knots[i],
      u = clamp((x - a[0]) / (c[0] - a[0]), 0, 1)
    return a.slice(1).map((v, j) => lerp(v, c[j + 1], u))
  }
  // y, width pairs are shared by the leaves either side of each crease.
  const hinges = [
    [-3, 255, 408],
    [-2, 280, 430],
    [-1, 305, 448],
    [-0.5, 343, 490],
    [0, 426, 528],
    [0.5, 606, 528],
    [1, 781, 528],
    [1.5, 914, 576],
    [2, 1023, 635],
    [3, 1069, 652],
    [4, 1114, 666],
    [5, 1115, 665],
  ]
  // Each stationary rack slot is a separate physical angle. The thin edge between +1 and +2 crosses through zero.
  const slots = [
    [-3, -156, -32, 654, 550],
    [-2, 36, 166, 658, 554],
    [-1.5, 141, 271, 658, 554],
    [-1, 222, 373, 658, 554],
    [-0.74, 249, 462, 654, 558],
    [-0.48, 280, 548, 648, 565],
    [-0.2, 328, 680, 630, 581],
    [0, 402, 787, 604, 600],
    [0.22, 450, 823, 614, 586],
    [0.5, 552, 877, 632, 572],
    [0.76, 699, 889, 652, 560],
    [1, 819, 911, 554, 659],
    [1.38, 939, 944, 553, 660],
    [1.5, 945, 966, 554, 658],
    [2, 986, 1143, 554, 658],
    [3, 1174, 1335, 554, 658],
    [4, 1378, 1530, 554, 658],
  ]
  function positionRack(pos) {
    const items = all('.item'),
      shelf = $('.rack')
    if (!items.length || !shelf || reviewing || shelfFocus) return
    const z = shelf.classList.contains('accordion'),
      n = items.length
    pos = clamp(pos, 0, n - 1)
    currentPosition = pos
    const w = shelf.clientWidth,
      h = shelf.clientHeight,
      k = w / 720,
      f = z ? Math.min(k, (h - 8) / 906) : h / 1170
    const y = (v) => (z ? (v - 709) * f + h * 0.49 : v * f)
    const W = items[0].offsetWidth,
      H = items[0].offsetHeight
    items.forEach((el, i) => {
      let d = i - pos
      // Show a continuous five-slot reel for long sets, without duplicating a record.
      if (!z && n >= 5) {
        if (d > n / 2) d -= n
        if (d < -n / 2) d += n
      }
      const dist = Math.abs(d),
        sel = dist < 0.5
      const visible = z ? d >= -1.999 && d < 4 : dist < 3.1
      el.style.visibility = visible ? 'visible' : 'hidden'
      el.setAttribute('aria-current', sel)
      el.tabIndex = sel ? 0 : -1
      if (!visible) return
      el.style.zIndex = String(Math.round(80 - 10 * dist))
      if (z) {
        const [t, wt] = sample(hinges, d),
          [bottom, wb] = sample(hinges, d + 1)
        const hairline = Math.min(1.65 * k, (bottom - t) * f * 0.03)
        plane(el, wt * k, wb * k, y(t) + hairline, y(bottom) - hairline, W, H)
        el.style.setProperty('--shade', Math.min(0.145, dist * 0.095))
        el.style.setProperty('--cta', Math.max(0, 1 - dist * 2.5))
        el.style.opacity = String(clamp(d + 2, 0, 1) * clamp(4 - d, 0, 1))
      } else {
        const [t, bottom, wt, wb] = sample(slots, d)
        el.classList.toggle('showBack', d > 1.38)
        el.style.opacity = '1'
        plane(el, k * wt, k * wb, y(t), y(bottom), W, H)
        el.style.setProperty('--shade', Math.min(0.12, dist * 0.055))
      }
    })
    const pg = $('#pager')
    if (pg) pg.textContent = `${pad(Math.round(pos) + 1)}　/　${pad(n)}`
  }
  let tween = 0,
    wheel = 0
  function settle(from, to) {
    if (reviewing || shelfFocus || !$('.rack')) return
    cancelAnimationFrame(tween)
    index = clamp(to, 0, Math.max(0, rackList().length - 1))
    let begin
    const rack = $('.rack')
    function frame(t) {
      if (!rack.isConnected || reviewing || shelfFocus) return
      begin ??= t
      const u = C.light ? 1 : clamp((t - begin) / ($('.accordion') ? 445 : 355), 0, 1)
      positionRack(lerp(from, index, arc(u)))
      if (u < 1) tween = requestAnimationFrame(frame)
    }
    tween = requestAnimationFrame(frame)
  }
  function step(delta) {
    if ($('.rack') && !busy && !menu) settle(currentPosition, index + Number(delta))
  }
  screen.addEventListener(
    'wheel',
    (e) => {
      if (!$('.rack') || menu || reviewing || shelfFocus) return
      e.preventDefault()
      if (Date.now() - wheel > 295) {
        wheel = Date.now()
        step(Math.sign(e.deltaY))
      }
    },
    { passive: false },
  )
  function tearBody(l) {
    return (
      (l.collage ? card(l) : prose(l.pages[0]) + line('二') + prose(l.pages[1]) + endLetter(l)) +
      (l.pages?.[2]
        ? '<details class="secret"><summary>第三页 · 私密心声　＋</summary>' +
          prose(l.pages[2]) +
          '</details>'
        : '')
    )
  }
  async function unfoldSaved() {
    const source = $(`.item[data-v="${index}"]`),
      leaf = $('.leaf', source),
      cab = $('.cab')
    cancelAnimationFrame(tween)
    positionRack(index)
    const rect = source.getBoundingClientRect(),
      orig = cab.getBoundingClientRect()
    letter = rackList()[index]
    const pane = document.createElement('div')
    pane.className = 'revisit'
    pane.innerHTML = `<div class="revisitTools">${b('behind', '幕后')}${b('reply', '回信')}${ico('mailMenu', 'more', '操作', letter.key)}${ico('foldSaved', 'x', '收起')}</div><div class="longScroll"><div class="whole"><div class="underFold">${tearBody(letter)}</div></div></div>`
    cab.append(pane)
    const whole = $('.whole', pane),
      under = $('.underFold', pane),
      scroll = $('.longScroll', pane)
    const record = { source, leaf, cab, pane, whole, scroll, under, rect, orig }
    reviewing = record
    busy = true
    whole.prepend(leaf)
    cab.classList.add('revealed')
    source.classList.add('absent')
    const motion = (a, b) => {
      const u = clamp(a, 0, 1)
      whole.style.width = lerp(rect.width, orig.width * 0.819, u) + 'px'
      whole.style.marginTop = lerp(rect.top - orig.top, orig.width * 0.19, u) + 'px'
      whole.style.setProperty('--cta', 1 - clamp(u * 4, 0, 1))
      leaf.style.height = lerp(rect.height, orig.width * 0.5, u) + 'px'
      whole.style.setProperty('--crease', b)
      const v = clamp(b, 0, 1)
      under.style.transform = `perspective(${orig.width * 2.2}px) rotateX(${-88 * (1 - v)}deg)`
      under.style.clipPath = `inset(0 0 ${(1 - v) * 100}% 0)`
      under.style.opacity = String(clamp(6 * v, 0, 1))
    }
    record.motion = motion
    motion(0, 0)
    await playFor(590, (t) => motion(t, 0))
    await playFor(665, (t) => motion(1, t))
    under.style.cssText = ''
    scroll.classList.add('free')
    busy = false
  }
  async function foldSaved() {
    if (!reviewing || busy) return
    busy = true
    const { source, leaf, cab, pane, motion, scroll } = reviewing
    const top = scroll.scrollTop
    if (top) await playFor(300, (t) => (scroll.scrollTop = (1 - t) * top))
    scroll.classList.remove('free')
    await playFor(535, (t) => motion(1, 1 - t))
    cab.classList.remove('revealed')
    pane.classList.add('closing')
    await playFor(510, (t) => motion(1 - t, 0))
    source.prepend(leaf)
    leaf.style.height = ''
    source.classList.remove('absent')
    pane.remove()
    reviewing = null
    positionRack(index)
    busy = false
  }
  actions.foldSaved = foldSaved

  function gesture(node, start, move, end) {
    node.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || busy || menu) return
      const st = start(e)
      if (!st) return
      let dx = 0,
        dy = 0,
        down = e.target.closest('button') || e.target
      down.setPointerCapture(e.pointerId)
      const drag = (ev) => {
        dx = ev.clientX - e.clientX
        dy = ev.clientY - e.clientY
        if (Math.abs(dx) + Math.abs(dy) > 8) {
          clearTimeout(pressed)
          move(st, dx, dy, ev)
        }
      }
      const done = (ev) => {
        down.removeEventListener('pointermove', drag)
        down.removeEventListener('pointerup', done)
        down.removeEventListener('pointercancel', done)
        if (Math.abs(dx) + Math.abs(dy) > 8) preventTap()
        end(st, dx, dy, ev.type === 'pointercancel')
      }
      down.addEventListener('pointermove', drag)
      down.addEventListener('pointerup', done)
      down.addEventListener('pointercancel', done)
    })
  }
  gesture(
    screen,
    (e) =>
      e.target.closest('.rack') && !reviewing && !shelfFocus
        ? { kind: 'rack', pos: currentPosition, origin: currentPosition, begin: performance.now() }
        : e.target.closest('.liveShell')
          ? { kind: 'open' }
          : e.target.closest('.bookStage') && !e.target.closest('button,audio')
            ? { kind: 'book' }
            : route === 'L5' && e.target.closest('.letterPage')
              ? { kind: 'letter' }
              : null,
    (st, x, y) => {
      if (st.kind === 'rack') {
        cancelAnimationFrame(tween)
        st.pos = clamp(st.origin - y / (route === 'L8' ? 182 : 157), 0, rackList().length - 1)
        positionRack(st.pos)
      }
    },
    (st, x, y, cancel) => {
      if (cancel && st.kind === 'rack') return settle(st.pos, index)
      if (cancel || menu) return
      if (st.kind === 'rack' && Math.abs(y) > 8)
        settle(
          st.pos,
          Math.abs(y) > 36 && Math.abs(st.pos - index) < 1 ? index - Math.sign(y) : Math.round(st.pos),
        )
      if (st.kind === 'open' && y < -25) actions.unseal()
      if (st.kind === 'book' && Math.abs(x) > 40 && Math.abs(y) < Math.abs(x)) turn(-Math.sign(x))
      if (st.kind === 'letter' && Math.abs(x) > 55 && Math.abs(y) < Math.abs(x))
        actions.paper(String(-Math.sign(x)))
    },
  )
  Object.assign(actions, {
    step,
    filter: (v) => {
      filter = (route === 'L8' ? ['', 'in', 'out', 'cross', 'fav'] : ['', 'in', 'cross', 'future'])[v]
      index = 0
      render()
    },

    letter: (key) => {
      letter = S.letters.find((l) => l.key === key)
      page = 0
      go(letter.readAt ? (letter.collage ? 'L6' : 'L5') : 'L2')
    },

    paper: (v) => {
      if (page + +v < 0 || page + +v > 2 || busy) return
      const old = $('.reading')
      const pos = old?.scrollTop
      page += +v
      render()
      if (C.light || !old) return
      const target = $('.reading')
      $('.letterPage', target).style.animation = 'none'
      old.classList.add('departing')
      old.inert = true
      old.setAttribute('aria-hidden', 'true')
      const rect = target.getBoundingClientRect(),
        parent = screen.getBoundingClientRect()
      Object.assign(old.style, { top: rect.y - parent.y + 'px', height: rect.height + 'px' })
      screen.append(old)
      old.scrollTop = pos
      old
        .animate(
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateX(' + -v * 106 + '%) rotate(' + -v * 8 + 'deg)', opacity: 0.62 },
          ],
          { duration: 570, fill: 'forwards', easing: 'cubic-bezier(.43,.05,.18,.96)' },
        )
        .finished.then(() => old.remove())
      target.animate(
        [
          { transform: 'translateX(' + +v * 12 + '%) scale(.93)', filter: 'brightness(.8)' },
          { transform: 'none', filter: 'brightness(1)' },
        ],
        { duration: 580 },
      )
    },
    reply: () => {
      let k = letter.senderKey === 'me' ? letter.toKey : letter.senderKey
      startLetter(1, k)
      draft.replyTo = letter.key
      draft.reason = '回信 · ' + (letter.reason || day(letter.at))
    },
    currentMenu: () =>
      rackList()[index] ? actions.mailMenu(rackList()[index].key) : toast('这一格还没有信'),
    mailMenu: (key) => {
      letter = S.letters.find((l) => l.key === key)
      sheet(
        `${E(letter.from)} 的信`,
        row('toggleMail', letter.pin ? '取消置顶' : '置顶', 'pin', I('up')) +
          row('toggleMail', letter.favorite ? '取消收藏' : '收藏', 'favorite', I('heart')) +
          (!future(letter) ? row('behind', '写信幕后', '', I('W1')) : '') +
          row('exportLetter', letter.readAt ? '导出信件长图' : '导出信封', '', I('share')) +
          row('go', '<span class="danger">移至碎纸机</span>', 'L10', I('x')),
        'L9',
      )
    },
    toggleMail: (v) => {
      letter[v] = !letter[v]
      save()
      render()
    },
    behind: () => {
      const l = letter
      if (future(l)) return toast('开启当日才能查看幕后')
      sheet(
        '落笔那一刻',
        `<div class="center">${face(moodAt(l.mood), 72)}<p>${E(moodAt(l.mood).name)}</p></div>` +
          ['当时的情景', '写信缘由', '时间', '地点与天气']
            .map(
              (x, i) =>
                `<h3>${x}</h3><p>${rich([l.scene, [l.inspiration, l.reason].filter(Boolean).join(' · '), fmt(l.at), [l.place, l.weather].filter(Boolean).join(' · ')][i] || '未记录')}</p>`,
            )
            .join(''),
        'L7',
      )
    },
    exportLetter: () =>
      capture(
        !letter.readAt
          ? env(letter)
          : letter.collage
            ? card(letter)
            : range(3)
                .map((i) => paper(letter, i))
                .join(''),
        '信格-' + letter.from,
      ),
  })

  const readHead = () => head('来自 ' + E(letter.from.slice(0, 7)), b('behind', '幕后', '', 'bookmark'))
  views.L5 = () =>
    readHead() +
    main(paper(letter, page), 'reading') +
    foot(
      (page ? btn('paper', '上一页', -1, true) : '') +
        btn('reply', '回信', '', true) +
        (page < 2 ? btn('paper', page === 1 ? '私密心声' : '下一页', 1) : btn('root', '收好', 'L8')),
    )
  views.L6 = () =>
    readHead() +
    main(
      card(letter) +
        (letter.pages?.[2]
          ? '<details class="letterPage"><summary>私密心声　＋</summary>' +
            prose(letter.pages[2]) +
            '</details>'
          : ''),
      'reading',
    ) +
    foot(btn('exportLetter', '保存长图', '', true) + btn('reply', '回信'))
  views.L10 = () =>
    head() +
    `<div class="destroy">${tip('将信拖进下方进纸口，松手销毁')}<div class="feed"><div class="dragLetter">${env(letter)}</div></div><div class="machine"><div></div><em>La Poste</em></div><div id="strips"></div></div>` +
    foot(btn('back', '保留这封信', '', true))
  function initShred() {
    const el = $('.dragLetter'),
      feed = $('.feed'),
      cut = $('.machine'),
      strips = $('#strips')
    gesture(
      el,
      () => ({ gap: feed.clientHeight - el.offsetHeight, ok: false }),
      (s, x, y) => {
        el.style.transition = 'none'
        s.ok = y >= s.gap - 4 && Math.abs(x) < 80
        cut.classList.toggle('armed', s.ok)
        el.style.transform = `translate(${clamp(x, -90, 90)}px,${clamp(y, -10, s.gap + 18)}px)`
      },
      async (s, x, y, cancel) => {
        el.style.transition = 'transform .32s'
        if (cancel || !s.ok) {
          el.style.transform = ''
          cut.classList.remove('armed')
          return
        }
        busy = true
        el.style.transition = 'transform .93s linear'
        el.style.transform = `translateY(${feed.clientHeight + 4}px)`
        for (let i = 0; i < 23; i++) {
          const piece = document.createElement('div')
          piece.style.cssText = `left:${(i * 100) / 23}%;width:${100 / 23}%;height:${40 + Math.random() * 76}px`
          piece.innerHTML = env(letter)
          piece.firstChild.style.cssText += `;width:${el.offsetWidth}px;left:${(-i * el.offsetWidth) / 23}px`
          strips.append(piece)
          piece.animate(
            [
              { transform: 'translateY(-100%)' },
              { transform: 'translateY(4px)', offset: 0.35 },
              {
                transform: `translate(${Math.random() * 120 - 60}px,${strips.clientHeight - piece.offsetHeight / 2}px) rotate(${Math.random() * 210 - 105}deg)`,
              },
            ],
            {
              duration: C.light ? 10 : 1100 + Math.random() * 450,
              delay: C.light ? 0 : i * 14,
              fill: 'both',
              easing: 'ease-in',
            },
          )
        }
        await wait(C.light ? 80 : 1950)
        let orig = S.letters
        S.letters = S.letters.filter((l) => l !== letter)
        const done = await save()
        busy = false
        if (!done) {
          S.letters = orig
          return render()
        }
        toast('信件已销毁')
        root(letter.readAt ? 'L8' : 'L1')
      },
    )
  }

  const dirs = ['邀角色给我写信', '我给角色写信', '角色之间的信', '寄给未来的自己']
  const modes = ['in', 'out', 'cross', 'future'],
    tones = ['久别重逢', '亲密恋人', '挚友日常', '青涩暗恋', '师长叮咛', '针锋相对', '克制疏离']
  const reasons = [
    '傍晚经过我们第一次见面的地方',
    '收到一张没有署名的明信片',
    '在旧书里找到一朵干花',
    '一场大雨，打消了出远门的念头',
    '昨晚梦到了你，醒来记得每个细节',
  ]
  const promptNames = ['传统书信', '第三页私密心声', '幕后档案', '拼贴搭配', '角色互写', '日记评语']
  const promptDefaults = [
    '按角色经历写两页连贯的私人信件。使用第一人称，写具体细节，每页至少有一段想说又划掉的 ~~心声~~，不要附加标题或署名。',
    '写下没有勇气说出口的欲望、不安与矛盾，坦诚而有分寸。',
    '用一两句写下寄信时的场景和动机，并填写地点、天气。',
    '选择一件贴合当下心情的素材和一幅场景，补充一则短笺。',
    '收件人是另一个角色。保持两人各自的性格与称呼。',
    '读完这篇日记，按你的身份留一则简短温柔的手写旁注，直接写留言。',
  ]
  const promptAt = (i) => C.prompts[i] || promptDefaults[i]
  const canSend = (p) => p && !C.deny.includes(p.key)
  const auto = (l) => ['in', 'cross'].includes(l.recipientType)
  const random = (arr) => arr[Math.floor(Math.random() * arr.length)]
  function newMail(n, k = '') {
    return {
      key: uid(),
      designed: true,
      recipientType: modes[n],
      at: now(),
      senderKey: n === 1 || n === 3 ? 'me' : k,
      toKey: n === 0 || n === 3 ? 'me' : n === 1 ? k : '',
      tone: 0,
      era: '现在',
      mood: 0,
      reason: '',
      scene: '',
      weather: '',
      place: '',
      env: 0,
      color: '',
      stamp: 0,
      pages: ['', '', ''],
      signature: me,
      seal: '念',
      style: 0,
      collage: false,
      blocks: [{ type: 'text', text: '' }],
      decor: [],
    }
  }

  const callsign = (l) =>
    String(l.address || person(l.toKey)?.nickname || (l.to === '我' ? '亲爱的你' : l.to) || '你')
      .trim()
      .replace(/[。！：:，,、\s]+$/u, '') || '你'
  const signed = (l) => l.signature || l.from
  const pair = (l) => JSON.stringify([l.senderKey, l.toKey])
  const defaultAddr = (l) =>
    C.addresses?.[pair(l)] ||
    person(l.toKey)?.nickname ||
    (l.recipientType === 'future' ? '未来的我' : l.to === '我' ? '亲爱的你' : l.to)
  function identities(l) {
    l.from = l.senderKey === 'me' ? me : person(l.senderKey)?.name || ''
    l.to = l.toKey === 'me' ? me : person(l.toKey)?.name || ''
    if (l.pair !== pair(l)) {
      l.pair = pair(l)
      l.address = defaultAddr(l)
      l.signature = l.from
    }
    return l
  }
  const fieldsName = (l, quick = false) =>
    field(
      quick ? '希望对方在信里怎么叫你' : '信中称呼 · 可用你们之间的小名',
      input('address', l.address, '如 小满、我的小月亮', 'text', 'maxlength=22'),
    ) +
    (!quick
      ? field(
          '落款 · 寄件人的署名',
          input('signature', l.signature, '如 惦记你的阿遥', 'text', 'maxlength=25'),
        )
      : '')
  const dateCN = (t) =>
    new Date(t).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  const salute = (l) =>
    `<div class="callName">${E(callsign(l))}：</div><p class="greeting">${E(l.greeting || '展信安。')}</p>`
  const prose = (txt) =>
    String(txt || '')
      .trim()
      .split(/\n+/)
      .filter((p) => p.trim())
      .map((p) => `<p>${rich(p.trim())}</p>`)
      .join('')
  const endLetter = (l) =>
    `<div class="wishes">${l.blessing === '此致敬礼' || /^此致[，。\s]*敬礼[！!。]?$/.test(l.blessing) ? '<p>此致</p>敬礼！' : prose(l.blessing || '愿你一切安好。')}</div><div class="sign"><div>${E(signed(l))}<small>${dateCN(l.writtenAt || l.at)}</small></div><span>${E(l.seal || '念')}</span></div>`
  const paper = (
    l,
    i,
  ) => `<article class="letterPage form${Number(l.env) || 0} stationery${C.paper} leafNo${i}" style="--sheet:${['#fcf6e9', '#f9e8e2', '#ecf0e3', '#e9eef2'][C.paper]}">
    <div class="paperIndex">${art(i === 2 ? 65 : [50, 66, 90, 63, 54, 78, 53][l.env || 0], 31)}<span>${i === 2 ? '私密心声' : '手书'}　${i + 1} / 3</span></div>
    ${i === 0 ? salute(l) : ''}${prose(l.pages[i])}${i === 1 ? endLetter(l) : ''}${i === 2 ? line('留在信的背面') : ''}</article>`
  const amt = (t) => [...String(t).replace(/[~\s]/g, '')].length
  const fullLength = 210
  const progressLine = () =>
    draft.pages
      .map(
        (p, i) =>
          `<small class="${i === page ? 'current' : ''}">${'一二三'[i]} · ${amt(p)} 字<progress value="${amt(p)}" max="${fullLength}"></progress></small>`,
      )
      .join('')
  function writeView() {
    const l = draft
    return (
      head('亲笔信', b('strike', '划掉')) +
      tabs(['第一页', '第二页', '私密心声'], page, 'wpage') +
      main(`<div class="lengths">${progressLine()}</div>
      <div class="writePaper"><div class="letterEdit">${page === 0 ? `<div>${input('address', l.address, '收信人的昵称', 'text', 'maxlength=22 aria-label="信中称呼"')}：</div>${input('greeting', l.greeting || '展信安。', '问候语', 'text', 'maxlength=36 aria-label="问候语"')}` : ''}
      ${area('bodyText', l.pages[page], ['写下起笔的缘由，另起一行会自动缩进……', '接着上一页往下写……', '那些没有说出口的心声……'][page], 'rows="10" aria-label="正文"')}
      ${page === 1 ? `${input('blessing', l.blessing || '愿你一切安好。', '祝颂语', 'text', 'maxlength=60 aria-label="祝颂语"')}<div class="autograph">${input('signature', l.signature, '署名', 'text', 'maxlength=25 aria-label="落款"')}${input('seal', l.seal, '私印', 'text', 'maxlength=3 aria-label="私印"')}</div><div class="signDate">${dateCN(l.at)}</div>` : ''}</div></div>
      ${tip('每页建议约 220 字。选中文字后可划掉。')}<details class="checkPaper"><summary>按信纸预览这一页</summary><div id="paperPreview">${paper(l, page)}</div></details>`) +
      foot(btn('wpage', page === 2 ? '回到首页' : '下一页', (page + 1) % 3, true) + btn('send', '封缄寄出'))
    )
  }

  function startLetter(n, k = '') {
    if (n === 2 && !C.cross) return toast('请先在信件权限中开启角色互写')
    draft = identities(newMail(n, k))
    editor = draft
    go(n === 3 || person(k) ? 'W3' : 'W2')
  }
  const intro = (t, sub, n) => `<div class="intro">${art(n, 86)}<em>${t}</em>${line(sub)}</div>`
  views.W1 = () =>
    head('灯下写信') +
    main(
      intro('Correspondance', '这一封，写给谁', 77) +
        `<div class="choices">${dirs.map((t, i) => iconrow('startLetter', `${t}<small>${['选一位寄信人，等一封新的来信', '亲手写下想告诉对方的话', '让两位角色彼此通信', '在指定的日子，再打开它'][i]}</small>`, i, [3, 0, 24, 23][i])).join('')}</div>` +
        iconrow(
          'quickLetter',
          'AI 来信 · 立即生成',
          '',
          61,
          (hosted ? model : liveText()) ? '已启用' : '配置接口',
        ),
    )
  views.W2 = () => {
    const d = draft,
      dual = d.recipientType === 'cross',
      receiving = d.recipientType === 'out' || (dual && !!d.senderKey)
    return (
      head(receiving ? '选择收件人' : '选择寄件人', ico('go', 'plus', '自定义对象', 'W2b')) +
      main(
        (dual && d.senderKey
          ? row('reselect', '寄件人 · ' + E(person(d.senderKey).name), '', I('mail'), '更换')
          : '') +
          (people
            .map((p, i) => {
              let disabled = (!receiving && !canSend(p)) || (p.key === d.senderKey && dual && receiving)
              return iconrow(
                'chooseActor',
                E(p.name) + `<small>${disabled ? '不可选' : E((p.bio || '').slice(0, 30))}</small>`,
                p.key,
                10 + (i % 5),
              )
            })
            .join('') || empty('还没有可选角色')) +
          (hosted ? iconrow('profileSetup', '月月 · 角色档案', '', 53, '管理') : '') +
          foot(btn('go', '自定义对象', 'W2b', true)),
      )
    )
  }
  views.W2b = () =>
    head() +
    main(
      field('姓名', input('name', '', '姓名', 'text', 'maxlength=20')) +
        field('称呼', input('nickname', '', '如何称呼对方')) +
        field('简介', area('bio', '', '性格、经历和你们的关系', 'rows=6')),
    ) +
    foot(btn('custom', '添加并选择'))
  function chips(list, current, a) {
    return `<div class="chips">${list.map((n, i) => b(a, E(n), i, i == current ? 'sel' : '')).join('')}</div>`
  }
  views.W3 = () => {
    let d = identities(draft)
    return (
      head() +
      main(
        line(`${E(d.from)}　寄给　${E(d.to)}`) +
          fieldsName(d) +
          (d.recipientType === 'future'
            ? field(
                '开启日期与时间',
                input(
                  'future',
                  dt(d.scheduledAt || now() + 86400000),
                  '',
                  'datetime-local',
                  `min="${dt(now())}"`,
                ),
              )
            : '') +
          `<h3>关系口吻</h3>` +
          chips(tones, d.tone, 'tone') +
          field('年龄或时期', input('era', d.era, '例如 19 岁、重逢的第一个冬天')) +
          `<div class="between"><h3>心情与契机</h3>${b('random', I('flip', 16) + '随机')}</div>` +
          quickMoods(d.mood, 'mailMood') +
          area('reason', d.reason, '为什么写下这封信？') +
          field('情景', input('scene', d.scene, '如 在卧室窗前听雨')) +
          `<div class="between">${input('place', d.place, '地点')}${input('weather', d.weather, '天气')}</div>`,
      ) +
      foot(btn('letterForm', '选择书信形式'))
    )
  }
  function readW3() {
    for (let id of ['address', 'signature', 'era', 'reason', 'scene', 'place', 'weather'])
      draft[id] = val(id)
    if ($('#future')) draft.scheduledAt = new Date(val('future')).getTime()
  }
  views.W4 = () =>
    head() +
    main(
      intro('Papeterie', '选一张喜欢的信纸', 0) +
        `<div class="duo">${[0, 1].map((i) => b('form', `<div class="miniPage">${i ? `${scene(11)}${art(5, 53)}` : `${E(callsign(draft).slice(0, 6))}：<br>　展信安。<br>──────<br>　　${E(signed(draft).slice(0, 6))}`}</div><strong>${i ? '拼贴图文信' : '传统手书'}</strong><small>${i ? '相片与剪贴' : '两页正文与一页私语'}</small>`, i)).join('')}</div>`,
    )
  views.W5 = () =>
    head('七式封笺', ico('flip', 'flip', '翻面')) +
    main(
      `<button class="envPreview" data-a="flip">${flipEnv(draft)}</button>` +
        tip(mechanisms[draft.env] + '　·　轻点翻面') +
        chips(styles, draft.env, 'envStyle') +
        `<div class="swatch">${colors
          .slice(0, 6)
          .map((c) =>
            b(
              'color',
              `<i style="background:${c}"></i>`,
              c,
              c === draft.color ? 'chosen' : '',
              '信封颜色 ' + c,
            ),
          )
          .join(
            '',
          )}${input('customColor', draft.color || envelopeColors[draft.env], '', 'color', 'aria-label="自定信封颜色"')}</div><h3>邮票　·　${stamps[draft.stamp]}</h3><div class="stampGrid">${stamps.map((n, i) => b('stamp', stamp(i), i, i === draft.stamp ? 'sel' : '', n)).join('')}</div>`,
    ) +
    foot(btn('compose', auto(draft) ? 'AI 生成并寄出' : '开始写信'))
  views.W6 = writeView
  document.addEventListener('input', (e) => {
    const t = e.target
    if (t.id === 'customColor') {
      draft.color = t.value
      all('.env').forEach((x) => {
        x.style.setProperty('--env', t.value)
        const rgb = t.value
          .slice(1)
          .match(/../g)
          .map((v) => parseInt(v, 16))
        x.classList.toggle('darkInk', rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 < 133)
      })
    }
    if (route === 'W6' && !menu) {
      if (t.id === 'bodyText') draft.pages[page] = t.value
      if (['signature', 'seal', 'greeting', 'blessing', 'address'].includes(t.id))
        draft[t.id] = t.value.trim()
      $('.lengths').innerHTML = progressLine()
      $('#paperPreview').innerHTML = paper(draft, page)
    }
    if (route === 'W3' && !menu) readW3()
  })
  Object.assign(actions, {
    startLetter: (v) => startLetter(+v),
    reselect: () => {
      draft.senderKey = ''
      render()
    },
    chooseActor: (k) => {
      let d = draft
      if (d.recipientType === 'out' || (d.recipientType === 'cross' && d.senderKey)) {
        if (k === d.senderKey) return toast('请选另一位角色')
        d.toKey = k
      } else {
        if (!canSend(person(k))) return toast('该角色没有寄信权限')
        d.senderKey = k
        if (d.recipientType === 'cross') return render()
      }
      go('W3')
    },
    custom: async () => {
      if (!val('name')) return toast('请填写姓名')
      let p = { key: 'user-' + uid(), name: val('name'), bio: val('bio'), nickname: val('nickname') }
      people.push(p)
      ;(C.custom ??= []).push(p)
      await save()
      back()
      actions.chooseActor(p.key)
    },
    tone: (v) => {
      draft.tone = +v
      render(true)
    },
    mailMood: (v) => {
      draft.mood = +v
      render(true)
    },
    random: () => {
      draft.reason = random(reasons)
      draft.mood = Math.floor(Math.random() * 12)
      render(true)
    },
    letterForm: () => {
      readW3()
      if (draft.recipientType === 'future' && !(draft.scheduledAt > now())) return toast('请选择未来的时间')
      go('W4')
    },
    form: (v) => {
      draft.collage = !!+v
      go('W5')
    },
    envStyle: (v) => {
      draft.env = +v
      draft.color = ''
      render(true)
    },
    stamp: (v) => {
      draft.stamp = +v
      render(true)
    },
    color: (v) => {
      draft.color = v
      render(true)
    },
    compose: async () => {
      if (auto(draft)) {
        if (!(await readyToWrite(draft))) return
        if (!liveText())
          return sheet(
            '生成来信',
            tip('启用文字 API 后按本次设置创作三页长信。试读仅使用内置样信。') +
              foot(btn('trySample', '试读样信', '', true) + btn('textSetup', '配置文字 API')),
          )
        draft.offline = false
        return sendMail()
      }
      page = 0
      editor = draft
      go(draft.collage ? 'W7' : 'W6')
    },
    wpage: (v) => {
      page = +v
      render()
    },
    strike: () => {
      let t = $('#bodyText')
      if (t.selectionStart === t.selectionEnd) return toast('先选中信纸上想划掉的文字')
      let sel = t.value.slice(t.selectionStart, t.selectionEnd)
      t.setRangeText(
        sel.startsWith('~~') && sel.endsWith('~~') ? sel.slice(2, -2) : '~~' + sel + '~~',
        t.selectionStart,
        t.selectionEnd,
        'select',
      )
      t.dispatchEvent(new Event('input', { bubbles: true }))
      t.focus()
    },
    send: () => {
      if (
        !draft.collage &&
        !auto(draft) &&
        draft.pages.every((x) => x.trim()) &&
        draft.pages.some((x) => amt(x) < fullLength)
      )
        return ask(
          '还有信纸没写满',
          tip('三页分别写了 ' + draft.pages.map(amt).join('、') + ' 字。关闭可继续写，或保留现在的篇幅。'),
          () => sendMail(),
          '按原文寄出',
        )
      sendMail()
    },
  })
  let imageKey = ''
  async function generatePicture(prompt, signal) {
    if (hosted) {
      const result = await api.picture(prompt, signal)
      if (src(result)) return result
      if (/^https:\/\//.test(result)) {
        const response = await fetch(result, { credentials: 'omit', signal: signalFor(signal) })
        if (response.ok && /^image\/(png|jpeg|webp|gif)/.test(response.headers.get('content-type')))
          return readFile(await response.blob())
      }
      throw Error('图片没有保存成功，请检查小手机的生图接口与跨域配置')
    }
    if (!C.endpoint) throw Error('请先在设置里填写生图接口')
    const url = new URL(C.endpoint)
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
      throw Error('请使用 HTTPS 生图地址')
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(imageKey ? { Authorization: 'Bearer ' + imageKey } : {}),
      },
      body: JSON.stringify({ model: C.model, prompt, n: 1, size: '1024x1024' }),
      signal: signalFor(signal),
    })
    if (!r.ok) throw Error('生图失败，接口状态 ' + r.status)
    const d = (await r.json()).data?.[0]
    if (d?.b64_json) return 'data:image/png;base64,' + d.b64_json
    if (d?.url && /^https:\/\//.test(d.url)) {
      let resp = await fetch(d.url, { signal: signalFor(signal) })
      if (resp.ok) return readFile(await resp.blob())
    }
    throw Error('未获取到图片，请检查生图接口')
  }
  function sceneFor(s) {
    return /海|河|潮|船/.test(s)
      ? 12
      : /雪|冬/.test(s)
        ? 15
        : /花|春|草/.test(s)
          ? 14
          : /街|城/.test(s)
            ? 13
            : /月|星|夜/.test(s)
              ? 6
              : 11
  }

  let textKey = '',
    sessionAPI = null,
    returnTo = '',
    quickDraft
  const liveText = () => hosted || !!sessionAPI
  let model = hosted ? await api.model('text') : ''
  const serviceLabel = () =>
    hosted
      ? model
        ? '月月 · ' + E(model)
        : '月月 · 配置文字 API'
      : sessionAPI
        ? '文字 API · ' + E(sessionAPI.model)
        : '文字 API · 未启用'
  function endpoint(value) {
    const u = new URL(value)
    if (
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      !(
        u.protocol === 'https:' ||
        (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname))
      )
    )
      throw Error()
    u.pathname = u.pathname.replace(/\/+$/, '')
    if (u.pathname === '/') u.pathname = '/v1'
    if (!u.pathname.endsWith('/chat/completions')) u.pathname += '/chat/completions'
    return u.href
  }
  function textSetup(where = '') {
    returnTo = where
    if (hosted)
      return api.configure('text').then(async () => {
        model = await api.model('text')
        if (where === 'quick' && $('#quickSender')) {
          syncQuick()
          quickLetter(true)
        } else if (route === 'S1' || route === 'W1') render(true)
      })
    if (where === 'quick') syncQuick()
    sheet(
      '文字 API',
      tip('使用兼容 OpenAI Chat Completions 的服务。地址需允许浏览器跨域请求。') +
        field(
          '接口地址',
          input('textURL', C.textURL || '', 'https://api.openai.com/v1', 'url', 'autocomplete=off'),
        ) +
        field('模型名称', input('textModel', C.textModel || '', '填写服务商提供的模型名称')) +
        field(
          'API Key · 仅本次打开有效',
          input(
            'textKey',
            '',
            sessionAPI ? '留空沿用当前密钥' : '本地免鉴权服务可留空',
            'password',
            'autocomplete=off',
          ),
        ) +
        tip(
          '生成时会发送角色资料、称呼和写信要求。开启日记权限后，邀请评语会发送获准的日记。密钥不会写入备份。',
        ) +
        foot((sessionAPI ? btn('disconnectText', '断开', '', true) : '') + btn('saveText', '启用文字 API')),
    )
  }
  function returnFromAPI() {
    hide()
    if (returnTo === 'quick') quickLetter(true)
    else render(true)
  }
  actions.textSetup = textSetup
  actions.profileSetup = async () => {
    me = (await api.configure('characters')).me
    if (draft?.senderKey && draft.senderKey !== 'me' && !person(draft.senderKey)) draft.senderKey = ''
    render(true)
  }
  actions.disconnectText = () => {
    sessionAPI = null
    textKey = ''
    returnFromAPI()
  }
  actions.saveText = async () => {
    let url
    try {
      url = endpoint(val('textURL'))
    } catch {
      return toast('请输入不含密钥与查询参数的 HTTPS 地址')
    }
    const model = val('textModel')
    if (!model) return toast('请填写模型名称')
    textKey = val('textKey') || (url === sessionAPI?.url ? textKey : '')
    C.textURL = url
    C.textModel = model
    sessionAPI = { url, model }
    await save()
    returnFromAPI()
    toast('已启用，生成时连接服务')
  }
  async function askAI(p, content, system, json = false, memory = false, signal, source) {
    if (hosted) return api.ai(p, content, system, json, memory, signal, source)
    if (!sessionAPI) throw Error('请先启用文字 API')
    let r
    try {
      r = await fetch(sessionAPI.url, {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
          ...(textKey ? { Authorization: 'Bearer ' + textKey } : {}),
        },
        body: JSON.stringify({
          model: sessionAPI.model,
          messages: [
            { role: 'system', content: [system, p.name, p.bio].filter(Boolean).join('\n') },
            { role: 'user', content },
          ],
        }),
        signal: signalFor(signal),
      })
    } catch (e) {
      throw Error(e.name === 'TimeoutError' ? '请求超时，请重试' : '连接失败，请检查接口地址与跨域设置')
    }
    if (!r.ok) throw Error('文字 API 返回 ' + r.status + '，请检查密钥、模型与额度')
    const doc = await r.json(),
      answer = doc?.choices?.[0]?.message?.content ?? doc.content ?? doc
    if (!json) {
      if (typeof answer === 'string' && answer.trim()) return answer.trim()
      throw Error('没有收到评语')
    }
    return typeof answer === 'string'
      ? JSON.parse(answer.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''))
      : answer
  }
  function syncQuick() {
    if (!$('#quickSender')) return
    quickDraft.senderKey = people.filter(canSend)[+val('quickSender')]?.key
    identities(quickDraft)
    quickDraft.address = val('address') || defaultAddr(quickDraft)
    quickDraft.reason = val('quickReason')
    quickDraft.env = +val('quickEnv')
    quickDraft.collage = !!+val('quickType')
    quickDraft.tone = +val('quickTone')
  }
  document.addEventListener('change', (e) => {
    if (e.target.id === 'quickSender') {
      quickDraft.senderKey = people.filter(canSend)[+val('quickSender')].key
      identities(quickDraft)
      $('#address').value = quickDraft.address
    }
  })
  function quickLetter(resume = false) {
    const senders = people.filter(canSend)
    if (!senders.length) return startLetter(0)
    if (!resume || !quickDraft) {
      quickDraft = identities(newMail(0, senders[0].key))
      quickDraft.stamp = random(range(12))
      quickDraft.env = random(range(styles.length))
      quickDraft.quick = true
    }
    const d = quickDraft
    sheet(
      'AI 来信',
      row('textSetup', serviceLabel(), 'quick', I('mail', 18), '设置') +
        `<div class="pairFields">${field(
          '寄件人',
          select(
            'quickSender',
            senders.map((x) => x.name),
            senders.findIndex((x) => x.key === d.senderKey),
          ),
        )}${field('关系口吻', select('quickTone', tones, d.tone))}</div>` +
        fieldsName(d, true) +
        field('这次想读到什么', area('quickReason', d.reason, '例如 那晚分别后，没说完的话', 'rows=2')) +
        `<div class="pairFields">${field('信件', select('quickType', ['传统三页手书', '拼贴图文信'], Number(d.collage)))}${field('信封', select('quickEnv', styles, d.env))}</div>` +
        tip(
          liveText()
            ? hosted
              ? '从最近的私聊起笔，参考角色设定与获准的记忆。可在上面点题。篇幅不足时最多补写一次。'
              : '发送角色资料与本次要求。篇幅不足时最多追加一次请求。'
            : '可先阅读内置样信。样信不会根据输入创作。',
        ) +
        foot(
          (!liveText() ? btn('askLetter', '试读样信', 'demo', true) : '') +
            btn(
              liveText() ? 'askLetter' : 'textSetup',
              liveText() ? '立即生成来信' : '配置文字 API',
              liveText() ? '' : 'quick',
            ),
        ),
    )
  }
  actions.quickLetter = () => quickLetter()
  async function readyToWrite(l) {
    if (!hosted || !auto(l)) return true
    model = await api.model('text')
    if (!model) {
      await textSetup(l.quick ? 'quick' : '')
      return false
    }
    if (l.collage && C.images && !(await api.model('image'))) {
      await api.configure('image')
      return false
    }
    return true
  }
  actions.askLetter = async (v) => {
    syncQuick()
    if (!(await readyToWrite(quickDraft))) return
    quickDraft.offline = !hosted && v === 'demo'
    draft = structuredClone(quickDraft)
    hide()
    sendMail()
  }
  actions.trySample = () => {
    draft.offline = true
    hide()
    sendMail()
  }

  async function writeAI(l, phase = () => {}, signal, source) {
    const p = person(l.senderKey)
    if (!canSend(p) || (l.recipientType === 'cross' && !C.cross)) throw Error('请检查寄信权限')
    let resp
    if (l.offline && !hosted) {
      resp = structuredClone(window.XGLetters[people.indexOf(p) % 4])
      l.isSample = true
      l.reason = resp.reason
    } else {
      if (!source && hosted && l.recipientType === 'in') source = await api.topic(p)
      if (source) {
        l.inspiration = source.label
        if (source.reason) l.reason = source.reason
      }
      const sys = [
        promptAt(0),
        promptAt(1),
        promptAt(2),
        l.collage ? promptAt(3) : '',
        l.recipientType === 'cross' ? promptAt(4) + '\n收件人资料 ' + person(l.toKey)?.bio : '',
      ].join('\n')
      const meta = `你是${l.from}，写信给${l.to}，始终称呼对方「${callsign(l)}」，署名「${signed(l)}」。口吻${tones[l.tone]}，时期${l.era}，${moodAt(l.mood).name}。契机${l.reason}。${l.scene} ${l.place} ${l.weather} ${fmt(source?.at ?? now())}。
写一封完整中文私人书信。只返回合法 JSON 对象 {"pages":["第一页正文","承接上页的第二页正文","第三页内心独白"],"greeting":"一句简短开场问候","blessing":"契合关系的一句祝颂","reason":"动机","scene":"场景","place":"地点","weather":"天气","photo":"无人物风景描述","art":5,"note":"短笺"}。三页均须写满，每页分别写230到290个汉字，分三到四段，用换行符分段。每一页有不同的事件与细节，不能复述。不要在正文写页码、标题、称呼、问候、祝颂、署名和日期，信纸会自动排版。第三页写寄信人真正隐瞒的愿望和矛盾，不重复前文。art 选 5 玫瑰、6 蓝花、10 猫、11 兔、12 蝶、14 鸟、17 月、22 茶壶之一。`
      let issue = ''
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          signal?.throwIfAborted()
          if (attempt) phase('retry', '补笺', '来信尚短，再添几行。')
          resp = await askAI(p, meta + issue, sys, true, true, signal, source)
          signal?.throwIfAborted()
        } catch (e) {
          if (!(e instanceof SyntaxError)) throw e
          resp = null
        }
        if (
          Array.isArray(resp?.pages) &&
          resp.pages.length === 3 &&
          resp.pages.every((x) => typeof x === 'string')
        ) {
          resp.pages = resp.pages.map((v, i) => {
            let text = v.trim().replace(/^第[一二三123]页[：:\s]*/, '')
            if (i === 0)
              for (const a of [callsign(l), l.to, '亲爱的' + callsign(l), '亲爱的' + l.to])
                if (text.startsWith(a + '：') || text.startsWith(a + ':'))
                  text = text.slice(a.length + 1).trim()
            for (const bit of [resp.greeting, signed(l), l.from, resp.blessing]) {
              if (bit && i === 0 && bit === resp.greeting && text.startsWith(bit))
                text = text.slice(bit.length).trim()
              if (bit && i === 1 && text.endsWith('\n' + bit)) text = text.slice(0, -bit.length).trim()
            }
            return text
          })
          if (resp.pages.every((v) => amt(v) >= fullLength) && new Set(resp.pages).size === 3) {
            issue = ''
            break
          }
          issue = `\n上次三页字数为 ${resp.pages.map(amt).join('、')}。请重新写完整三页，三页均须写足，内容不重复。`
        } else issue = '\n请纠正 JSON 结构，必须有 pages 数组，内含完整三个字符串。'
      }
      if (issue) throw Error('未收到完整的三页长信，未投递。请换用支持长文本的模型重试')
    }
    l.pages = resp.pages
    l.greeting = String(resp.greeting || '展信安。').slice(0, 36)
    l.blessing = String(resp.blessing || '愿你一切安好。').slice(0, 60)

    for (let k of ['scene', 'place', 'weather', 'reason']) if (!l[k]) l[k] = String(resp[k] || '')
    if (l.collage) {
      let idea = [l.reason, l.scene, l.pages[0]].join(' '),
        s = sceneFor(idea)
      const photo = { type: 'photo', scene: s, frame: 2 }
      if (C.images && !l.offline) {
        signal?.throwIfAborted()
        phase('illustrating', '入画', '为这封信，夹一张远方的风景。')
        photo.src = await generatePicture(resp.photo || l.scene, signal)
      }
      l.blocks = [
        { type: 'text', text: l.pages[0] },
        photo,
        { type: 'news', text: resp.note || l.reason },
        { type: 'text', text: l.pages[1] },
      ]
      let a =
        Number.isInteger(resp.art) && resp.art >= 0 && resp.art < 25
          ? resp.art
          : { 6: 17, 11: 22, 12: 3, 13: 24, 14: 5, 15: 13 }[s]
      l.decor = [
        { id: 'a' + a, x: 73, y: 44, w: 21, r: 7 },
        { id: 't' + (l.mood % 9), x: 9, y: 35, w: 20, r: -7 },
      ]
    }
  }
  async function deliver(l, at = now()) {
    Object.assign(l, {
      at,
      createdAt: at,
      status: l.recipientType === 'out' ? 'sent' : 'unread',
      readAt: l.recipientType === 'out' ? at : 0,
    })
    delete l.pair
    if (l.address && !l.isSample) (C.addresses ??= {})[pair(l)] = callsign(l)
    S.letters.unshift(l)
    if (!(await save())) {
      S.letters.shift()
      throw Error('未成功投递')
    }
  }
  const press = window.XGMotion
  let pendingMail,
    skipBinding,
    replaying = false
  const pressText = (l) => (l.recipientType === 'future' ? '寄往来日' : l.collage ? '裁纸成信' : '见字如晤')
  const sequenceText = [
    '窗前有风，纸上先写你的名字。',
    '想起那天的光，笔尖便停了一停。',
    '还有几句话，想留给你慢慢读。',
  ]
  const signalFor = (signal) =>
    signal && AbortSignal.any
      ? AbortSignal.any([signal, AbortSignal.timeout(120000)])
      : AbortSignal.timeout(120000)
  views.W8 = () => {
    const l = replaying ? letter : draft,
      n = +l.env || 0
    return press.scene({
      design: n,
      heading: pressText(l),
      address: E(callsign(l)),
      sender: E(signed(l)),
      envelope: flipEnv(l),
      art: art([50, 66, 90, 63, 54, 78, 61][n]),
      seal: '<i class="art wax' + [0, 1, 5, 6, 3, 7, 4][n] + '"></i>',
      accent: art([50, 66, 64, 53, 69, 78, 61][n]),
      stamp: stamp(l.stamp || 0),
      caption: '落笔',
      kind: !busy
        ? '动效预览 · 不会寄信'
        : l.offline
          ? '内置样信 · ' + styles[n]
          : auto(l)
            ? '来信 · ' + styles[n]
            : '亲笔信 · ' + styles[n],
      button: busy
        ? auto(l) && !l.offline
          ? b('cancelPost', '取消本次来信')
          : ''
        : b('replayPost', '重新播放') + b('back', '返回'),
    })
  }
  function animateWriting(el, light) {
    let i = 0
    const stop = press.writing(el, light)
    press.setStage(el, 'writing', '落笔', sequenceText[0])
    const id = setInterval(() => {
      if (!el.isConnected || el.dataset.phase !== 'writing') return clearInterval(id)
      i = (i + 1) % sequenceText.length
      press.setStage(el, 'writing', ['落笔', '续写', '寄意'][i], sequenceText[i])
    }, 4900)
    return () => {
      clearInterval(id)
      stop()
    }
  }
  async function previewPost() {
    const el = $('.dispatch')
    const stop = animateWriting(el, C.light)
    await wait(C.light ? 240 : 3910)
    stop()
    if (!el.isConnected) return
    await press.bind(el, C.light)
    press.setStage(el, 'sealed', '缄毕', '一封信，静候启阅。')
  }
  actions.replayPost = () => {
    if (route === 'W9') {
      replaying = true
      go('W8')
    } else if (route === 'W8') render()
  }
  actions.cancelPost = () => pendingMail?.abort()
  actions.fastSeal = () => skipBinding?.()
  async function sendMail() {
    if (busy) return
    const l = structuredClone(draft)
    l.writtenAt = l.at
    if (auto(l) && l.offline !== true && !liveText()) return textSetup()
    if (!auto(l) && !l.collage && l.pages.some((t) => !t.trim())) return toast('三页都写好后再寄出')
    if (!auto(l) && l.collage && !validContent(l)) return toast('请先写一些内容')
    if (l.recipientType === 'future' && !(l.scheduledAt > now())) return toast('请重新选择开启时间')
    const previous = route
    busy = true
    replaying = false
    go('W8', true)
    const el = $('.dispatch'),
      stop = animateWriting(el, C.light)
    pendingMail = new AbortController()
    const { signal } = pendingMail
    const phase = (...args) => {
      if (!signal.aborted) press.setStage(el, ...args)
    }
    try {
      const abandon = new Promise((_, reject) =>
        signal.addEventListener('abort', () => reject(Error('已取消')), { once: true }),
      )
      const started = performance.now()
      if (auto(l)) await Promise.race([abandon, writeAI(l, phase, signal)])
      pendingMail = null
      const bar = $('.pressButtons', el)
      bar.innerHTML = C.light ? '' : b('fastSeal', '跳过动画')
      const skip = new Promise((resolve) => {
        skipBinding = () => resolve(true)
      })
      const remain = Math.max(0, (C.light ? 120 : 3910) - (performance.now() - started))
      const skipped = await Promise.race([skip, wait(remain)])
      stop()
      if (!skipped) await Promise.race([skip, press.bind(el, C.light)])
      skipBinding = null
      bar.replaceChildren()
      await deliver(l)
      letter = l
      page = 0
      history = ['G2']
    } catch (e) {
      stop()
      pendingMail = null
      skipBinding = null
      busy = false
      go(previous, true)
      if (l.quick) quickLetter(true)
      toast(signal.aborted ? '已取消，信件未投递。已发出的请求仍可能计费。' : e.message)
      return
    }
    const srcBox = $('.outgoing', el).getBoundingClientRect()
    busy = false
    go('W9', true)
    if (!C.light) {
      const target = $('.receipt .env'),
        box = target.getBoundingClientRect()
      const dx = srcBox.x + srcBox.width / 2 - box.x - box.width / 2,
        dy = srcBox.y + srcBox.height / 2 - box.y - box.height / 2
      target.animate(
        [
          { transform: `translate(${dx}px,${dy}px) scale(${srcBox.width / box.width})` },
          { transform: 'none' },
        ],
        { duration: 540, easing: 'cubic-bezier(.22,.67,.19,1)' },
      )
      for (const el of all('.receiptText,.inkHead,#screen>footer'))
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 430, delay: 70, fill: 'backwards' })
    }
  }
  views.W9 = () =>
    head('投递完成', '', ico('root', 'back', '返回主页', 'G2')) +
    `<section class="receipt"><div class="inkHead"><i>Bon voyage</i><h2>${letter.isSample ? '样信已送达' : letter.readAt ? '信已寄出' : future(letter) ? '时光信已封存' : '信已送达'}</h2></div>${env(letter)}
    <div class="receiptText">${future(letter) ? fmt(letter.scheduledAt) + ' 开启' : letter.readAt ? '此去一路，愿落在好天气里。' : '远方有信，等你亲启。'}
    <small>${letter.readAt ? '已拆信件 · 我写的' : future(letter) ? '未拆信件 · 时光信' : '未拆信件'}　/　${styles[letter.env || 0]}</small>
    ${b('replayPost', I('flip', 15) + ' 重看封缄')}</div></section>` +
    foot(
      btn('root', '返回邮驿', 'G2', true) +
        (letter.readAt || future(letter)
          ? btn('sentShelf', letter.readAt ? '看我写的信' : '查看时光信')
          : btn('letter', '立刻去拆信', letter.key)),
    )
  actions.sentShelf = () => {
    history = ['G2']
    filter = letter.readAt ? 'out' : 'future'
    stageRoute(letter.readAt ? 'L8' : 'L1')
    index = Math.max(
      0,
      rackList().findIndex((l) => l.key === letter.key),
    )
    render()
  }

  const moods = [
    '开心',
    '平静',
    '期待',
    '满足',
    '想念',
    '难过',
    '困倦',
    '生气',
    '焦虑',
    '惊喜',
    '害羞',
    '放空',
  ]
  const moodAt = (i) =>
    i >= 12 && S.moods[i - 12]
      ? S.moods[i - 12]
      : {
          name: moods[i] || '平静',
          shape: i % 4,
          color: ['#eac481', '#b5c6a5', '#eeb29e', '#e5bfad', '#d2bad0', '#aabed4'][i % 6] || colors[2],
          expression: i % 12,
          acc: [0, 1, 4, 0, 0, 3, 5, 0, 2, 0, 4, 0][i],
        }
  const face = (m, z = 36) => {
    const k = m.expression || 0,
      shape = [
        'M7 34A25 25 0 1 1 57 34A25 23 0 1 1 7 34',
        'M7 34Q2 0 22 13Q32 9 42 13Q62 1 57 34Q61 57 32 57Q3 57 7 34',
        'M32 9Q51 6 50 20Q66 27 55 40Q57 58 39 55Q28 65 19 54Q1 54 9 37Q-1 23 15 19Q15 4 32 9',
        'M32 8Q52 8 58 38Q61 58 32 58Q3 58 6 38Q12 8 32 8',
      ][m.shape]
    const mouth = [
      'M25 38q7 10 14 0',
      'M28 40h8',
      'M28 39q4 13 8 0Z',
      'M26 39q3 6 6 0 4 6 7 0',
      'M29 40q2-3 6-1',
      'M26 43q6-8 12 0',
      'M30 40h5',
      'M26 42q6-4 12 0',
      'M26 41l3-2 3 2 3-2 3 2',
      'M29 41a3 4 0 1 0 6 0 3 4 0 1 0-6 0',
      'M28 40q4 5 8 0',
      'M29 40h6',
    ][k]
    const extras = [
      '',
      '<circle cx="22" cy="31" r="7"/><circle cx="42" cy="31" r="7"/><path d="M29 31h6"/>',
      '<path d="M16 35h32v11Q32 57 16 46Z" fill="#eef0dc"/>',
      '<rect x="39" y="11" width="18" height="8" rx="4" transform="rotate(30 39 11)" fill="#efd4ae"/><path d="M41 17l4 3"/>',
      '<path d="M42 10q-13-11-7 7l7-3q14 10 10-5Z" fill="#cc7980"/>',
      '<rect x="11" y="21" width="42" height="16" rx="8" fill="#747c89"/><path d="M17 29q5 6 10 0m9 0q5 6 10 0" stroke="#efe0bd"/>',
    ][m.acc]
    return `<svg role="img" aria-label="${E(m.name)}" width="${z}" height="${z}" viewBox="0 0 64 64" fill="none" stroke="#695444" stroke-width="2" stroke-linecap="round"><path d="${shape}" fill="${clean(m.color)}"/><path stroke="#fcf3dd" opacity=".6" d="M16 22l4-4"/><path d="M13 38h6m26 0h5" stroke="#c97368" stroke-width="4" opacity=".6"/>${[0, 3, 6, 10].includes(k) ? '<path d="M19 31q4-6 8 0m10 0q4-6 8 0"/>' : '<path stroke-width="4" d="M23 29v3m18-3v3"/>'}${k === 7 ? '<path d="m18 22 9 3m10 0 9-3"/>' : k === 5 ? '<path d="M21 37v8m22-8v8" stroke="#7c98b5" stroke-width="3"/>' : ''}<path d="${mouth}"/>${extras || ''}</svg>`
  }
  const quickMoods = (selected, a) =>
    `<div class="moodRow">${range(12 + S.moods.length)
      .map((i) => b(a, face(moodAt(i), 38), i, i === selected ? 'sel' : '', moodAt(i).name))
      .join('')}</div>`
  const templates = [
    '旧日留影',
    '松林初雪',
    '课间十行',
    '花间日和',
    '蔷薇诗笺',
    '星图夜话',
    '山海邮路',
    '城南画报',
  ]
  const designers = ['野兔', '小鹿', '翠鸟', '花猫', '飞燕', '蓝蝶', '飞马', '小狐']
  const animal = [59, 72, 58, 60, 61, 81, 87, 75],
    frames = ['拍立得', '纸胶带', '金属夹', '椭圆花边', '无框']
  const tools = [
    'text',
    'title',
    'quote',
    'photo',
    'generate',
    'voice',
    'todo',
    'weather',
    'place',
    'time',
    'note',
    'news',
    'ticket',
    'line',
    'sticker',
    'mood',
  ]
  const toolLabels = [
    '段落',
    '标题',
    '书摘',
    '多张照片',
    '生成配图',
    '语音',
    '待办',
    '天气',
    '地点',
    '时间',
    '便签',
    '旧报纸',
    '票根',
    '分割线',
    '贴纸',
    '心情',
  ]
  const toolArt = [1, 2, 0, 16, 12, 19, 7, 17, 24, 23, 5, 21, 22, 20, 4, 10]

  const library = [
    '底纸',
    '纸胶带',
    '植物',
    '小动物',
    '神话',
    '邮票',
    '火漆',
    '字母',
    '相框',
    '便签',
    '杂货',
    '画片',
    '票据',
    '邮戳',
    '月份',
    '绘本',
    '我的',
  ]
  const materialLists = () => {
    const ids = (s, n) => range(n).map((i) => s + i),
      prints = (ns) => ns.map((i) => 'a' + i)
    return [
      ids('p', 34),
      ids('t', 40),
      prints([66, 67, 68, 69, 70, 54, 55, 56, 57, 82]),
      prints([60, 59, 58, 61, 71, 72, 73, 74, 75, 81, 83, 84, 85, 52]),
      prints([86, 87, 88, 89, 90, 65]),
      ids('s', 12),
      ids('w', 16),
      ids('l', 36),
      ids('f', 5),
      ids('n', 12),
      prints([50, 51, 53, 62, 63, 64, 76, 77, 78, 79, 80]),
      ids('v', 16),
      ids('e', 16),
      ids('r', 12),
      ids('d', 12),
      ids('b', 4),
      S.stickers.map((s) => 'u' + s.key),
    ]
  }

  function texture(i, tape = false) {
    if (i >= (tape ? 24 : 18)) {
      const tile = 'var(--sw' + (i - (tape ? 24 : 18)) + ')'
      return tape
        ? 'background:' + tile + ' center/cover'
        : 'background:linear-gradient(#fff9eac4,#fff9ead6),' + tile + ' center/cover'
    }
    const c = colors[i % colors.length],
      c2 = ink[(i * 5 + 1) % 6] + '44',
      x = tape ? 8 : 23
    const pat = [
      `repeating-linear-gradient(0deg,transparent 0 ${x - 1}px,${c2} ${x - 1}px ${x}px)`,
      `repeating-linear-gradient(90deg,transparent 0 ${x - 2}px,${c2} ${x - 2}px ${x}px)`,
      `radial-gradient(${c2} 1.2px,transparent 1.4px) 0 0 / ${x}px ${x}px`,
      `repeating-linear-gradient(-45deg,${c2} 0 4px,transparent 4px 10px)`,
    ]
    return `background:${[pat[0], pat[2], pat[0] + ',' + pat[1], pat[3], pat[1], pat[0] + ',' + pat[2]][Math.floor(i / 3) % 6]},${c}${tape ? '' : '77'}`
  }
  function mat(id) {
    const k = id[0],
      n = +id.slice(1)
    if (k === 'a') return art(n)

    if (k === 'v') return `<i class="scene cut${n}"></i>`
    if (k === 'b') return panel(n)
    if (k === 'w' || k === 'e') return `<i class="art ${k === 'w' ? 'wax' : 'bill'}${n}"></i>`
    if (k === 'd')
      return `<i class="dateDecal" style="--accent:${ink[n % 6]}"><b>${pad(n + 1)}</b><span>${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[n]}</span></i>`
    if (k === 'r')
      return `<i class="postDecal ring${n % 3}" style="--accent:${ink[n % 6]}"><b>${['ROMA', 'PARIS', 'LYON', 'NICE', 'LONDON', 'BATH', 'GENOVA', 'NANTES', 'PORTO', 'BORDEAUX', 'WIEN', 'BERLIN'][n]}</b><span>✧ ${pad(n + 1)}.18 ✧</span>POSTE</i>`

    if (k === 's') return stamp(n)
    if (k === 'u')
      return `<img alt="自制贴纸" src="${src(S.stickers.find((x) => x.key === id.slice(1))?.src)}">`

    if (k === 'l')
      return `<span class="letterClip" style="background:${ink[n % 6]};transform:rotate(${n % 2 ? 4 : -5}deg);font-family:${['Georgia', 'Brush', 'Script'][n % 3]}">${n < 26 ? String.fromCharCode(n + 65) : n - 26}</span>`
    if (k === 'n')
      return `<i class="noteTile" style="background:${colors[n % 8]}">${['Memo', 'Notes', '✧', 'Dear', '♡', 'To do', 'Merci', 'Date', 'Post', '想你', '相见', '寄语'][n]}</i>`
    if (k === 'f') return `<span class="frame frame${n}">${scene(10)}</span>`
    return `<i class="${k === 'p' ? 'baseTile' : 'tape'}" style="${texture(n, k === 't')}">${k === 't' && n >= 18 && n < 24 ? '✦ ･ ✦ ･ ✦' : ''}</i>`
  }
  function decorations(d, edit) {
    return (d.decor || [])
      .map(
        (v, i) =>
          `<span class="decal ${edit ? 'movable' : ''} ${i === selectedDecal && edit ? 'selected' : ''}" data-i="${i}" style="left:${+v.x}%;top:${+v.y}%;width:${+v.w}%;transform:rotate(${+v.r}deg)">${mat(v.id)}</span>`,
      )
      .join('')
  }
  let selectedDecal = -1,
    libraryTarget = 'edit',
    picker = null,
    customMood,
    editingKey = '',
    styleBackup = 0,
    voiceData = ''
  function renderBlock(obj, i, edit = false, previewOnly = false) {
    const t = obj.type,
      txt = rich(obj.text)
    if (['title', 'text', 'quote', 'news', 'note', 'ticket'].includes(t)) {
      const body = edit
        ? area(
            'block' + i,
            obj.text,
            t === 'text' ? '这一刻，想记下什么？' : '写下' + toolLabels[tools.indexOf(t)],
            `data-block="${i}" rows="${t === 'text' ? 3 : 1}"`,
          )
        : txt
      return `<div class="content ${t}" style="${obj.color ? 'background:' + clean(obj.color) : ''}">${body}</div>`
    }
    if (t === 'todo')
      return `<div class="todo">${b('tick', obj.done ? I('ok', 17) : '', i, 'check', '切换待办')}${edit ? input('block' + i, obj.text, '一件小事', 'text', `data-block="${i}"`) : obj.done ? `<del>${txt}</del>` : txt}</div>`
    if (t === 'photo')
      return `<div class="frame frame${+obj.frame || 0}">${obj.src ? `<img src="${src(obj.src)}" alt="照片">` : scene(+obj.scene)}${txt ? `<p>${txt}</p>` : ''}</div>`
    if (t === 'voice')
      return previewOnly
        ? '♪ 语音留言'
        : `<audio controls preload="metadata" src="${src(obj.src)}"></audio>`
    if (t === 'line') return line('❦')
    if (t === 'mood') return face(moodAt(+obj.value), 52) + E(moodAt(+obj.value).name)
    return `<span class="seal">${{ time: '◷', weather: '☼', place: '⌖' }[t] || ''} ${txt}</span>`
  }
  const notes = (d) =>
    (d.notes || [])
      .map(
        (n) =>
          `<div class="asideNote">${art(20, 38)}<strong>${E(n.by)}</strong>　<small>${day(n.at)}</small><p>${rich(n.text)}</p></div>`,
      )
      .join('')
  function card(d, edit = false, previewOnly = false) {
    const isMail = !!d.recipientType
    const heading = [
      'Mémoire',
      'NOTES',
      '学习手帖',
      '日々の記録',
      'Florilège',
      'Con­stellations',
      'PAR AVION',
      'L’ÉDITION',
    ][d.style]
    return `<article class="paper theme${+d.style} ${edit ? 'editing' : ''}" style="${d.bg != null ? texture(+d.bg) : ''}">
 <div class="imprint">${heading}</div><div class="between paperTop"><small>${fmt(d.at)}</small>${face(moodAt(d.mood), 33)}</div>
 ${isMail ? `<h2>致 ${E(callsign(d))}</h2>` : edit ? input('diaryTitle', d.title, '无题', 'text', 'maxlength="60"') : d.title ? `<h2>${E(d.title)}</h2>` : ''}
 ${d.blocks.map((obj, i) => `<div class="part">${renderBlock(obj, i, edit, previewOnly)}${edit ? ico('editBlock', 'more', '编辑、移动或删除', i) : ''}</div>`).join('')}
 <div class="paperEnd">${isMail ? `<em>From</em>　${E(signed(d))}` : `${art(animal[d.style], 40)} ${designers[d.style]}　·　${templates[d.style]}`}</div>
 ${decorations(d, edit)}</article>`
  }
  const validContent = (d) =>
    d.title ||
    d.decor?.length ||
    d.blocks.some((o) => o.text?.trim() || ['voice', 'photo', 'mood'].includes(o.type))
  function editorView() {
    const d = editor,
      isMail = !!d.recipientType,
      v = selectedDecal >= 0 && d.decor[selectedDecal]
    return (
      head(isMail ? '拼贴信' : '今日手记', b(isMail ? 'send' : 'publish', isMail ? '寄出' : '收好')) +
      `<div class="editTop">${!isMail ? b('date', day(d.at) + ' ' + hm(d.at)) : ''}${b('mood', face(moodAt(d.mood), 29) + E(moodAt(d.mood).name))}${!isMail ? ico('privacy', d.lock ? 'lock' : 'more', '本篇权限') : ''}</div>` +
      main(
        card(d, true) + `<div class="center addPart">${b('components', I('plus', 17) + '添加内容')}</div>`,
        'canvas',
      ) +
      (v
        ? `<div class="editTools">${b('size', '缩小', -4)}${b('size', '放大', 4)}${b('rotate', '左旋', -15)}${b('rotate', '右旋', 15)}${b('removeDecal', '移除')}${ico('finishDecal', 'ok', '完成')}</div>`
        : `<div class="editTools">${[
            ['components', 'plus', '插入'],
            ['photos', 'pic', '照片'],
            ['record', 'mic', '录音'],
            ['library', 'grid', '素材'],
            ['template', 'D1', '排版'],
          ]
            .map(([a, i, t]) => b(a, I(i, 19) + t))
            .join('')}</div>`)
    )
  }
  views.D2 = views.W7 = editorView
  function newDiary(at = now()) {
    return {
      key: uid(),
      at,
      style: 0,
      mood: 0,
      title: '',
      blocks: [{ type: 'text', text: '' }],
      decor: [],
      notes: [],
      ai: !!C.diary && C.defaultAI,
      role: C.invite[0] || '',
      lock: false,
    }
  }
  function startDiary(d) {
    editor = d
      ? structuredClone(d)
      : newDiary(dateFilter ? new Date(dateFilter + 'T' + hm(now())).getTime() : now())
    editingKey = d?.key || ''
    selectedDecal = -1
    go('D2')
  }
  function addBlock(o) {
    editor.blocks.push(o)
    render(true)
    requestAnimationFrame(() => {
      const c = $('.canvas')
      if (c) {
        c.scrollTop = c.scrollHeight
        $('#block' + (editor.blocks.length - 1))?.focus()
      }
    })
  }
  document.addEventListener('input', (e) => {
    let t = e.target
    if (t.dataset.block != null) {
      editor.blocks[t.dataset.block].text = t.value
      t.style.height = 'auto'
      t.style.height = t.scrollHeight + 'px'
    }
    if (t.id === 'diaryTitle') editor.title = t.value
  })
  function insert(t) {
    if (t === 'photo') return actions.photos()
    if (t === 'voice') return actions.record()
    if (t === 'generate') return actions.picture()
    if (t === 'sticker') return actions.library()
    if (t === 'mood') return moodPicker((i) => addBlock({ type: 'mood', value: i }))
    if (['weather', 'place', 'time'].includes(t)) {
      ask(
        toolLabels[tools.indexOf(t)],
        input('tag', t === 'time' ? hm(editor.at) : '', t === 'weather' ? '晴，有微风' : '写下地点'),
        () => {
          if (val('tag')) addBlock({ type: t, text: val('tag') })
        },
      )
    } else addBlock({ type: t, text: '' })
  }
  function refreshDecal(change) {
    const v = editor.decor[selectedDecal]
    Object.assign(v, change)
    render(true)
  }
  gesture(
    screen,
    (e) => {
      const el = e.target.closest('.movable')
      if (!el) return
      const v = editor.decor[+el.dataset.i],
        p = el.parentNode
      return { el, v, x: v.x, y: v.y, w: p.clientWidth, h: p.clientHeight }
    },
    (s, x, y) => {
      s.v.x = clamp(s.x + (x / s.w) * 100, 0, 100 - s.v.w)
      s.v.y = clamp(s.y + (y / s.h) * 100, 0, Math.max(0, 100 - (s.el.offsetHeight / s.h) * 100))
      s.el.style.left = s.v.x + '%'
      s.el.style.top = s.v.y + '%'
    },
    (s) => {
      selectedDecal = +s.el.dataset.i
      render(true)
    },
  )
  Object.assign(actions, {
    newDiary: () => startDiary(),
    editDiary: () => startDiary(entry),
    date: () =>
      ask('记录时间', input('diaryTime', dt(editor.at), '', 'datetime-local', `max="${dt(now())}"`), () => {
        let d = new Date(val('diaryTime')).getTime()
        if (!d || d > now()) return toast('请选择当前或过去的时间')
        editor.at = d
        render(true)
      }),
    components: () =>
      sheet(
        '添一笔',
        `<div class="componentGrid">${tools.map((t, i) => b('insert', art(toolArt[i], 39) + toolLabels[i], t)).join('')}</div>`,
        'D2c',
      ),
    insert,
    photos: () =>
      upload(
        'image/png,image/jpeg,image/webp,image/gif',
        async (files) => {
          let list = await Promise.all(
            files.map(async (f) => ({ type: 'photo', src: await readFile(f), frame: 0 })),
          )
          editor.blocks.push(...list.slice(0, -1))
          addBlock(list.at(-1))
        },
        true,
      ),
    editBlock: (v) => {
      let o = editor.blocks[v]
      sheet(
        '编辑这一项',
        `<div class="between">${b('movePart', I('up', 15) + '上移', v + '/-1')}${b('movePart', I('down', 15) + '下移', v + '/1')}${b('removePart', '移除', v, 'danger')}</div>` +
          (o.type === 'photo'
            ? field('照片说明', input('caption', o.text, '相片背后的故事')) +
              select('frame', frames, o.frame) +
              foot(btn('photoApply', '保存', v))
            : ['weather', 'time', 'place'].includes(o.type)
              ? input('tag', o.text) + foot(btn('tagApply', '保存', v))
              : ''),
      )
    },
    photoApply: (v) => {
      Object.assign(editor.blocks[v], { text: val('caption'), frame: +val('frame') })
      render(true)
    },
    tagApply: (v) => {
      editor.blocks[v].text = val('tag')
      render(true)
    },
    removePart: (v) => {
      editor.blocks.splice(+v, 1)
      render(true)
    },
    movePart: (v) => {
      let [n, i] = v.split('/').map(Number)
      if (editor.blocks[n + i])
        [editor.blocks[n + i], editor.blocks[n]] = [editor.blocks[n], editor.blocks[n + i]]
      render(true)
    },
    tick: (v) => {
      let o = (
        ['D2', 'W7'].includes(route)
          ? editor
          : route === 'L6' || reviewing
            ? letter
            : route === 'D9'
              ? bookEntries()[bookPage - 2]
              : entry
      ).blocks[v]
      o.done = !o.done
      render(true)
      if (!['D2', 'W7'].includes(route)) save()
    },
    size: (v) => {
      let d = editor.decor[selectedDecal]
      refreshDecal({ w: clamp(d.w + +v, 9, 80) })
    },
    rotate: (v) => refreshDecal({ r: editor.decor[selectedDecal].r + +v }),
    removeDecal: () => {
      editor.decor.splice(selectedDecal, 1)
      actions.finishDecal()
    },
    finishDecal: () => {
      selectedDecal = -1
      render(true)
    },
    library: () => {
      activeTag = 0
      libraryTarget = ['W7', 'D2'].includes(route) ? 'edit' : 'manage'
      go('D2d')
    },
    tag: (v) => {
      activeTag = +v
      render()
    },
    pickMaterial: (id) => {
      let k = id[0],
        n = +id.slice(1)
      if (libraryTarget === 'manage') {
        if (k === 'u')
          return ask(
            '移除自制素材',
            tip('使用这张贴纸的卡片也将失去它。'),
            () => {
              S.stickers = S.stickers.filter((o) => o.key !== id.slice(1))
              save()
              render()
            },
            '移除',
          )
        return sheet('素材预览', `<div class="tile largeTile">${mat(id)}</div>`)
      }
      selectedDecal = -1
      if (k === 'p') editor.bg = n
      else if (k === 'f') {
        const photos = editor.blocks.filter((x) => x.type === 'photo')
        if (!photos.length) return toast('先添加一张照片')
        photos.forEach((x) => (x.frame = n))
      } else if (k === 'n') editor.blocks.push({ type: 'note', color: colors[n % 8], text: '' })
      else {
        editor.decor.push({ id, x: 55, y: 18, w: k === 't' ? 36 : 22, r: -7 })
        selectedDecal = editor.decor.length - 1
      }
      back()
      if (!C.light)
        $('.movable.selected')?.animate(
          [
            { scale: 1.24, translate: '0 -18px', rotate: '7deg' },
            { scale: 0.94, translate: '0 2px' },
            { scale: 1 },
          ],
          { duration: 413, easing: 'ease-out' },
        )
    },
    addSticker: () =>
      upload(
        'image/png,image/webp,image/jpeg',
        async (files) => {
          for (let file of files)
            S.stickers.push({ key: uid(), category: '我的', src: await readFile(file) })
          await save()
          activeTag = library.length - 1
          render()
        },
        true,
      ),
    template: () => {
      styleBackup = editor.style
      go('D3')
    },
    style: (v) => {
      editor.style = +v
      render()
    },
    undoStyle: () => {
      editor.style = styleBackup
      back()
    },
    picture: () =>
      ask(
        '画一张场景',
        area('idea', '', '写下画面、光线与色调') +
          (hosted
            ? row('imageSetup', '月月 · 生图设置', '', I('pic'), '设置')
            : C.endpoint
              ? ''
              : tip('尚未设置生图接口，将按描述匹配一张内置画片。')),
        async () => {
          const idea = val('idea')
          if (!idea) return toast('请填写画面描述')
          let button = $('[data-a="confirm"]')
          button.disabled = true
          button.textContent = '绘制中…'
          try {
            const obj = { type: 'photo', scene: sceneFor(idea), frame: 1 }
            if (hosted && !(await api.model('image'))) return await api.configure('image')
            if (hosted || C.endpoint) obj.src = await generatePicture(idea)
            if (button.isConnected) addBlock(obj)
          } finally {
            button.disabled = false
            button.textContent = '添加'
          }
        },
        '添加',
      ),
  })
  views.D2d = () =>
    head('手账素材 · ' + materialLists()[activeTag].length, ico('addSticker', 'plus', '上传素材')) +
    `<div class="libNav">${library.map((n, i) => b('tag', n, i, i === activeTag ? 'sel' : '')).join('')}</div>` +
    main(
      (activeTag === 0 && libraryTarget === 'edit' ? b('clearBG', '恢复模板底纸') : '') +
        `<div class="materialGrid">${materialLists()
          [activeTag].map((id, i) =>
            b('pickMaterial', mat(id), id, 'tile', library[activeTag] + ' ' + (i + 1)),
          )
          .join('')}</div>` +
        (activeTag === library.length - 1 ? foot(btn('addSticker', '上传贴纸')) : ''),
    ) +
    tip(libraryTarget === 'edit' ? '点选使用 · 贴纸可拖动、旋转、缩放' : '点按查看，点自制素材可移除')
  actions.clearBG = () => {
    delete editor.bg
    back()
  }
  views.D3 = () =>
    head('笺纸与版式', b('back', '用这款'), ico('undoStyle', 'back', '取消')) +
    main(
      validContent(editor)
        ? card(editor, false, true)
        : tip('排版示例 · 不会写入你的日记') +
            card(
              {
                ...editor,
                title: '沿海散步',
                blocks: [
                  {
                    type: 'text',
                    text: '转过街角，就闻到从海上吹来的风。今天特意绕了远路，去看开满紫藤的房子。',
                  },
                  { type: 'photo', scene: 14, frame: [0, 4, 2, 1, 3, 4, 0, 4][editor.style] },
                ],
              },
              false,
              true,
            ),
    ) +
    `<div class="designer">${templates.map((n, i) => b('style', art(animal[i], 43) + n, i, i === editor.style ? 'sel' : '')).join('')}</div>`

  function moodPicker(fn) {
    picker = fn
    customMood = structuredClone(moodAt(0))
    go('D4')
  }
  views.D4 = () =>
    head() +
    main(
      `<div class="moodGrid">${range(12 + S.moods.length)
        .map((i) => b('pickMood', face(moodAt(i), 42) + E(moodAt(i).name), i))
        .join(
          '',
        )}</div>${line('捏一只自己的小精灵')}<div class="faceEdit"><div id="zoomFace">${face(customMood, 98)}</div>${input('faceName', customMood.name, '心情的名字', 'text', 'maxlength=10')}${input('faceColor', customMood.color, '', 'color')}</div>` +
        field('脸型', select('shape', ['圆圆', '猫耳', '云朵', '饭团'], customMood.shape)) +
        field('表情', select('expression', moods, customMood.expression)) +
        field('配件', select('acc', ['不佩戴', '眼镜', '口罩', '创可贴', '发卡', '眼罩'], customMood.acc)),
    ) +
    foot(btn('saveMood', '保存并使用'))
  document.addEventListener('input', (e) => {
    const t = e.target
    if (route !== 'D4') return
    if (t.id === 'faceColor') customMood.color = t.value
    if (t.id === 'faceName') customMood.name = t.value
    if (['acc', 'shape', 'expression'].includes(t.id)) customMood[t.id] = +t.value
    $('#zoomFace').innerHTML = face(customMood, 98)
  })
  let rec = null,
    stream = null,
    timer,
    recSession = 0
  actions.mood = () =>
    moodPicker((i) => {
      editor.mood = i
      render(true)
    })
  actions.pickMood = (v) => {
    back()
    picker(+v)
  }
  actions.saveMood = async () => {
    if (!customMood.name.trim()) return toast('请写下心情名称')
    S.moods.push({ ...customMood, key: uid() })
    await save()
    actions.pickMood(11 + S.moods.length)
  }
  actions.record = () => {
    sheet(
      '语音记录',
      `<div class="center">${I('mic', 48)}<p id="duration">00 : 00</p><div id="audioTest"></div></div>` +
        foot(btn('startRec', '开始录音') + btn('loadVoice', '导入音频', '', true)),
      'D2b',
    )
    const stop = () => {
      clearInterval(timer)
      if (rec?.state === 'recording') rec.stop()
      stream?.getTracks().forEach((t) => t.stop())
    }
    voiceData = ''
    cleanUp = () => {
      recSession++
      stop()
    }
    const sid = ++recSession
    const play = async (blob) => {
      if (!blob.size) return toast('没有录到声音')
      const url = await readFile(blob)
      if (sid !== recSession) return
      voiceData = url
      $('#audioTest').innerHTML = `<audio src="${src(url)}" controls></audio>` + btn('useVoice', '放进卡片')
    }
    actions.startRec = async (_, button) => {
      if (rec?.state === 'recording') {
        stop()
        button.textContent = '重新录制'
        return
      }
      button.disabled = true
      try {
        if (!navigator.mediaDevices || !window.MediaRecorder) throw Error()
        const media = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (recSession !== sid) {
          media.getTracks().forEach((t) => t.stop())
          return
        }
        stream = media
        const chunks = [],
          r = new MediaRecorder(stream)
        rec = r
        r.ondataavailable = (e) => chunks.push(e.data)
        r.onstop = () => play(new Blob(chunks, { type: r.mimeType.split(';')[0] }))
        r.start()
        button.textContent = '停止录音'
        $('#audioTest').replaceChildren()
        const begin = Date.now()
        timer = setInterval(() => {
          let n = Math.floor((Date.now() - begin) / 1000)
          $('#duration').textContent = pad(Math.floor(n / 60)) + ' : ' + pad(n % 60)
        }, 300)
      } catch {
        stop()
        toast('麦克风不可用，可检查权限或导入音频')
      }
      button.disabled = false
    }
    actions.loadVoice = () => upload('audio/*', (files) => play(files[0]))
    actions.useVoice = () => addBlock({ type: 'voice', src: voiceData })
  }
  const diaryList = () =>
    seq(
      S.diaries.filter((d) => (box === -1 || d.style === box) && (!dateFilter || day(d.at) === dateFilter)),
    )
  const miniCard = (
    d,
  ) => `<button class="snippet theme${d.style}" data-a="diary" data-v="${d.key}" data-long="diaryMenu" data-key="${d.key}">
 <span class="between"><small>${d.pin ? '置顶　' : ''}${fmt(d.at)} ${d.notes.some((n) => n.ai) ? ' · 有批注' : ''}</small>${isLocked(d) ? I('lock') : face(moodAt(d.mood), 30)}</span>
 ${
   isLocked(d)
     ? '<p>这张卡片已上锁</p>'
     : `<span class="excerpt"><span>${d.title ? `<strong>${E(d.title)}</strong>` : ''}<p>${E(blockText(d).slice(0, 80)) || '一张小小的记录'}</p></span>${d.blocks
         .filter((o) => o.type === 'photo')
         .slice(0, 1)
         .map((o) => (o.src ? `<img src="${src(o.src)}" alt="">` : scene(o.scene)))
         .join('')}</span>`
 }
 <small>${templates[d.style]}　·　${designers[d.style]}</small></button>`
  views.D1 = () =>
    head('一日一笺', ico('go', 'search', '搜索', 'G3')) +
    `<div class="dNav">${['纸箱', '书架', '月历', '打卡'].map((n, i) => b('diaryNav', art([53, 69, 90, 78][i], 37) + n, ['D5', 'D8', 'D10', 'D11'][i])).join('')}</div>` +
    main(
      (box !== -1 || dateFilter
        ? row('allDiary', dateFilter || templates[box] + '纸箱', '', I('back'), '全部记录')
        : '') +
        (!dateFilter && box === -1 ? freshBook() : '') +
        diaryList().map(miniCard).join('') +
        (diaryList().length ? '' : empty('这里还没有记录')),
      'timeline',
    ) +
    b('newDiary', I('W1') + (dateFilter ? '补卡' : '写卡'), '', 'floating')
  function freshBook() {
    const x = S.diaryBooks.find((b) => b.period === recentPeriod)
    return x
      ? b(
          'book',
          cover(x.period, x.cover) +
            '<span>' +
            bookTitle(x.period) +
            '<small>新页已装订 · 翻开这本日记</small></span>' +
            I('next', 18),
          x.period,
          'freshBook',
        )
      : ''
  }
  function privacySheet(d, changing = false) {
    const wasLocked = d.lock
    const roles = people.filter((p) => C.invite.includes(p.key))
    const enabled = C.diary && roles.length
    ask(
      '本篇隐私',
      `<label class="checkLine"><input id="permission" type="checkbox" ${enabled && d.ai ? 'checked' : ''} ${!enabled ? 'disabled' : ''}>允许所选角色读本篇并评语</label>` +
        (enabled
          ? field(
              '评语角色',
              select(
                'reviewer',
                roles.map((p) => p.name),
                Math.max(
                  0,
                  roles.findIndex((p) => p.key === d.role),
                ),
              ),
            )
          : tip('请先在「设置 → 日记隐私」开启权限并指定角色。')) +
        `<label class="checkLine"><input type="checkbox" id="lockIt" ${d.lock ? 'checked' : ''}>单篇上锁</label>` +
        (!C.cardLock ? field('首次上锁请设 4 位单篇密码', pinInput('newCard')) : ''),
      async () => {
        if ($('#lockIt').checked && !C.cardLock) {
          if (!validPin(val('newCard'))) return toast('请设置 4 位单篇密码')
          C.cardLock = await hash(val('newCard'))
          await save()
        }
        if (d.lock && changing && !$('#lockIt').checked && !unlock.has(d.key))
          return toast('请先验证单篇密码')
        d.ai = !!enabled && $('#permission').checked
        d.role = d.ai ? roles[+val('reviewer')]?.key : ''
        d.lock = $('#lockIt').checked
        if (changing) {
          await save()
          if (d.lock && !wasLocked) {
            unlock.delete(d.key)
            return root('D1')
          }
        }
        render(true)
      },
      '保存',
    )
  }
  const permitted = (d) => C.diary && d.ai && person(d.role) && C.invite.includes(d.role)
  async function invite(d, manual = false) {
    if (!permitted(d)) return toast('需同时开启全局和本篇权限，并选好评语角色')
    if (isLocked(d) && manual) return actions.diary(d.key)
    if (d.pending) return
    const p = person(d.role),
      orig = blockText(d)
    d.pending = true
    toast('正在等候 ' + p.name + ' 的旁注')
    try {
      let note = liveText()
        ? await askAI(p, day(d.at) + ' ' + moodAt(d.mood).name + '\n' + d.title + '\n' + orig, promptAt(5))
        : `读到「${(d.title || orig || moodAt(d.mood).name).slice(0, 22)}」时，我也跟着停了一会儿。谢谢你把今天的一小段留给我。`
      if (permitted(d) && d.role === p.key && S.diaries.includes(d) && blockText(d) === orig) {
        d.notes.push({ text: note, by: p.name, ai: true, at: now() })
        delete d.pending
        await save()
        if ((route === 'D6' && entry === d) || route === 'D1') render(true)
        toast('收到一张旁注')
      }
    } finally {
      delete d.pending
    }
  }
  function selectDiary(k, fn) {
    let d = S.diaries.find((x) => x.key === k)
    if (!d) return
    if (isLocked(d))
      return verify(
        C.cardLock,
        () => {
          unlock.add(k)
          selectDiary(k, fn)
        },
        '这张卡片已上锁',
      )
    entry = d
    fn(d)
  }
  Object.assign(actions, {
    diaryNav: (r) => {
      if (r === 'D10') focusMonth = month(now())
      go(r)
    },
    allDiary: () => {
      box = -1
      dateFilter = ''
      render()
    },
    privacy: () => privacySheet(editor),
    editPrivacy: () => privacySheet(entry, true),
    publish: async () => {
      if (!validContent(editor)) return toast('先留下一点内容')
      let d = structuredClone(editor)
      d.blocks = d.blocks.filter((o) => o.type !== 'text' || o.text.trim())
      const i = S.diaries.findIndex((x) => x.key === editingKey)
      if (i >= 0) S.diaries[i] = d
      else S.diaries.unshift(d)
      bindBooks()
      if (!(await save())) return
      unlock.delete(d.key)
      recentPeriod = month(d.at)
      root('D1')
      if (C.auto && permitted(d)) run(() => invite(d))
    },
    diary: (k) => selectDiary(k, () => go('D6')),
    diaryMenu: (k) =>
      selectDiary(k, (d) =>
        sheet(
          '这张卡片',
          row('note', '给自己留言', '', I('edit')) +
            row('pinEntry', d.pin ? '取消置顶' : '置顶', '', I('up')) +
            row('editPrivacy', '上锁与 AI 权限', '', I('lock')) +
            row('exportDiary', '导出长图', '', I('share')) +
            row('removeEntry', '<span class="danger">删除卡片</span>', '', I('x')),
          'D7',
        ),
      ),
    pinEntry: () => {
      entry.pin = !entry.pin
      save()
      render(true)
    },
    removeEntry: () =>
      ask(
        '删除这张卡片？',
        tip('卡片和留言将从日记和装订本中移除。'),
        async () => {
          S.diaries = S.diaries.filter((d) => d !== entry)
          bindBooks()
          await save()
          root('D1')
        },
        '确认删除',
      ),
    note: () =>
      ask(
        '给自己留言',
        area('note', '', '留一句话给自己'),
        async () => {
          if (!val('note')) return
          entry.notes.push({ text: val('note'), by: me, at: now() })
          await save()
          render(true)
        },
        '贴上便签',
      ),
    exportDiary: () => capture(card(entry) + notes(entry), '信格日记-' + day(entry.at)),
    invite: () => invite(entry, true),
    chooseBox: (v) => {
      box = +v
      dateFilter = ''
      go('D1')
    },
  })
  views.D6 = () =>
    head('我的日记', ico('editDiary', 'edit', '编辑') + ico('diaryMenu', 'more', '操作', entry.key)) +
    main(
      card(entry) +
        notes(entry) +
        tip(permitted(entry) ? `本篇可由 ${E(person(entry.role).name)} 阅读并评语` : '本篇不与 AI 分享'),
    ) +
    foot(
      btn('note', '留言', '', true) +
        btn('exportDiary', '长图', '', true) +
        (permitted(entry) ? btn('invite', '邀评语') : btn('editPrivacy', '权限')),
    )
  views.D5 = () =>
    head() +
    main(
      `<div class="boxes">${templates.map((n, i) => b('chooseBox', `<div class="box" style="--paperbox:${colors[i]}">${art(animal[i], 56)}<span>${pad(S.diaries.filter((d) => d.style === i).length)}</span></div>${n} · ${designers[i]}`, i)).join('')}</div>`,
    )

  const covers = [
    '海盐格纹',
    '月台行李',
    '五月蔷薇',
    '草木小志',
    '双鹤衔星',
    '暮色河湾',
    '海月图谱',
    '雪后温室',
    '蓝晒潮间',
    '窗外紫藤',
    '飞越海峡',
    '昨日剪报',
  ]
  function bindBooks() {
    let periods = new Set(S.diaries.flatMap((d) => [month(d.at), day(d.at).slice(0, 4)]))
    S.diaryBooks = [...periods]
      .sort()
      .reverse()
      .map(
        (period, i) =>
          S.diaryBooks.find((b) => b.period === period) || {
            key: uid(),
            period,
            cover: period.length === 4 ? 4 : [2, 1, 7, 8, 6, 0, 11, 3, 9, 10, 5][i % 11],
          },
      )
  }
  const bookTitle = (p) =>
    p.length === 4 ? p + ' 年特刊' : p.slice(0, 4) + ' 年 ' + Number(p.slice(5)) + ' 月'
  const bookEntries = () =>
    S.diaries.filter((d) => day(d.at).startsWith(book.period)).sort((a, b) => a.at - b.at)

  const bindingNames = [
    '解开布扣',
    '松开绑带',
    '解开丝带',
    '取下纸封',
    '抽出书签',
    '解开缎带',
    '松开绑带',
    '解开书扣',
    '解开绑带',
    '解开布扣',
    '取下纸封',
    '解开丝带',
  ]
  const cover = (period, n) => {
    const date = period.replace('-', ' · '),
      tag = `<span class="folioTag">${date}</span>`
    const content = [
      `<div class="label">${art(59)}<em>Mon carnet</em>${tag}</div>`,
      `<div class="voyage">${cutout(2)}<b>CARNET DE VOYAGE</b>${tag}</div><i class="art bill0"></i>`,
      `${art(66)}<div class="verticalTitle">花时札记</div>${tag}`,
      `<div class="fieldTitle">HERBARIUM</div>${art(69)}${art(54)}${tag}`,
      ...range(4).map((i) => panel(i) + tag),
      `${cutout(1)}${tag}<small class="noVIII">VIII</small>`,
      `<div class="folioWindow">${cutout(5)}</div>${tag}<i class="corner"></i>`,
      `${cutout(9)}${stamp(2)}${tag}<i class="art bill9"></i>`,
      `<div class="pressTitle">Le Journal</div>${tag}${cutout(4)}${cutout(8)}`,
    ][n]
    return `<div class="cover c${n}" style="--cloth:${['#809da8', '#b57a44', '#ab514c', '#72794c', '#1a3251', '#874333', '#667b62', '#674542', '#173e69', '#6d3d35', '#ad7b51', '#383128'][n]}"><div class="bookFace">${content}</div><span class="spine"></span><span class="clasp"></span><span class="ribbon"></span></div>`
  }

  views.D8 = () =>
    head('岁时书架') +
    main(
      S.diaryBooks.length
        ? `<div class="books">${S.diaryBooks.map((x) => b('book', cover(x.period, x.cover) + bookTitle(x.period), x.period)).join('')}</div>` +
            tip('每月装订成册，补卡后也会更新')
        : empty('记下第一张卡，装订第一本日记', btn('newDiary', '去写卡'), 2),
    )
  views.D8b = () =>
    head() +
    main(
      `<div class="books">${covers.map((n, i) => b('cover', cover(book.period, i) + (book.cover === i ? '✓ ' : '') + n, i)).join('')}</div>`,
    )
  function calendar(m, mini = false) {
    const [y, no] = m.split('-').map(Number),
      offset = new Date(y, no - 1, 1).getDay(),
      days = new Date(y, no, 0).getDate()
    let s = [...'日一二三四五六'].map((n) => `<small>${n}</small>`).join('') + '<i></i>'.repeat(offset)
    for (let i = 1; i <= days; i++) {
      let d = m + '-' + pad(i),
        entries = S.diaries.filter((o) => day(o.at) === d),
        first = entries.find((o) => !isLocked(o))
      s += b(
        'day',
        `<span>${i}</span>` +
          (first ? face(moodAt(first.mood), mini ? 18 : 28) : entries.length ? I('lock', 14) : '') +
          `<i>${'·'.repeat(Math.min(entries.length, 4))}</i>`,
        d,
        d === day(now()) ? 'todayDate' : '',
      )
    }
    return `<div class="calendar ${mini ? 'mini' : ''}">${s}</div>`
  }
  function bookInner(n) {
    const list = bookEntries(),
      d = list[n]
    if (!n)
      return `<div class="flyleaf">${art([59, 53, 66, 69, 64, 52, 50, 68, 54, 61, 53, 65][book.cover], 88)}<em>Mon Journal</em><h2>${bookTitle(book.period)}</h2>${line('共 ' + list.length + ' 张卡片')}<span>${book.period.length === 4 ? '十二个月，装订成一段往事。' : '纸页之间，留着这一个月。'}</span></div>`
    if (n === 1) {
      const visible = list.filter((d) => !isLocked(d)),
        c = {}
      visible.forEach((d) => (c[d.mood] = (c[d.mood] || 0) + 1))
      return `<h3>写卡日历</h3>${
        book.period.length === 4
          ? `<div class="year">${range(12)
              .map((i) =>
                b(
                  'month',
                  `${i + 1} 月<br>${list.filter((o) => new Date(o.at).getMonth() === i).length} 篇`,
                  book.period + '-' + pad(i + 1),
                ),
              )
              .join('')}</div>`
          : calendar(book.period, true)
      }<h3>心情小结</h3><div class="chips">${
        Object.entries(c)
          .map(([m, n]) => `<span>${face(moodAt(+m), 26)} ${n} 次</span>`)
          .join('') || '暂无公开心情'
      }</div>`
    }
    const item = list[n - 2]
    return isLocked(item)
      ? empty('这篇日记已上锁', btn('bookUnlock', '输入密码', item.key), 21)
      : card(item) + notes(item)
  }
  const bookCover = () =>
    `<button class="bigCover" data-a="turn" data-v="1" aria-label="打开日记本">${cover(book.period, book.cover)}<span class="endpaper">${art([59, 53, 66, 69, 64, 52, 50, 68, 54, 61, 53, 65][book.cover], 88)}<em>Ex Libris</em></span><span class="boardEdge"></span></button>`
  const pageHtml = (n) => (n < 0 ? bookCover() : `<div class="bookPage">${bookInner(n)}</div>`)
  const bookControls = () =>
    bookPage < 0
      ? foot(btn('turn', bindingNames[book.cover], 1))
      : `<div class="between bookControls">${ico('turn', 'back', bookPage === 0 ? '合上封面' : '上一页', -1)}<small>${bookPage === 0 ? '扉页' : bookPage === 1 ? '岁月小记' : bookPage - 1 + ' / ' + bookEntries().length}　·　${b('stowBook', '合上书本')}</small>${ico('turn', 'next', '下一页', 1)}</div>`
  views.D9 = () =>
    head(bookTitle(book.period), b('go', '换封面', 'D8b')) +
    `<div class="bookStage">${pageHtml(bookPage)}</div>` +
    bookControls()
  let shelfScroll = 0,
    recentPeriod = ''
  async function takeBook(period, button) {
    const chosen = S.diaryBooks.find((x) => x.period === period)
    if (!chosen || busy) return
    const src = button?.querySelector('.cover')
    const origin = src?.getBoundingClientRect()
    if (route === 'D8') shelfScroll = $('.scroll').scrollTop
    book = chosen
    bookPage = -1
    const oldShelf = !C.light && origin ? $('.scroll') : null
    const scroll = oldShelf?.scrollTop
    go('D9')
    const stage = $('.bookStage')
    if (oldShelf) {
      const lift = src.cloneNode(true)
      lift.style.visibility = 'hidden'
      src.replaceWith(lift)
      oldShelf.inert = true
      oldShelf.classList.add('shelfEcho')
      screen.insertBefore(oldShelf, stage)
      oldShelf.scrollTop = scroll
      oldShelf
        .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 422, fill: 'forwards' })
        .finished.then(() => oldShelf.remove())
    }
    if (origin && !C.light) {
      busy = true
      stage.classList.add('turning')
      const dest = $('.bigCover .cover'),
        r = dest.getBoundingClientRect()
      if (src) dest.replaceWith(src)
      const lift = src || dest
      try {
        await lift.animate(
          [
            {
              transform: `translate(${origin.x + origin.width / 2 - r.x - r.width / 2}px,${origin.y + origin.height / 2 - r.y - r.height / 2}px) scale(${origin.width / r.width},${origin.height / r.height})`,
            },
            { transform: 'translate(0,0) scale(1.01) rotate(-1.5deg)', offset: 0.85 },
            { transform: 'none' },
          ],
          { duration: 605, easing: 'cubic-bezier(.24,.08,.22,1)' },
        ).finished
      } finally {
        busy = false
        stage.classList.remove('turning')
      }
    }
    if (route === 'D9') await turn(1)
  }
  async function turn(direction, close = false) {
    if (busy || route !== 'D9') return
    const next = close ? -1 : bookPage + direction
    if (next < -1 || next > bookEntries().length + 1) return toast('已到最后一页')
    if (next === bookPage) return
    const stage = $('.bookStage'),
      current = stage.firstElementChild
    const hard = bookPage < 0 || next < 0,
      reverse = direction < 0
    const duration = C.light ? 90 : hard ? 1220 : 760
    const animate = (e, k, d = duration) =>
      e.animate(reverse ? k.slice().reverse() : k, {
        duration: d,
        easing: 'cubic-bezier(.47,.06,.23,.99)',
        fill: 'both',
      }).finished
    const unlockFrames = [
      ['perspective(420px) rotateY(52deg)', 'perspective(420px) rotateY(159deg)'],
      ['translateX(88%) skewX(3deg)', 'translateX(470%) rotate(-8deg)'],
      ['translateX(8%) rotate(4deg)', 'translateX(112%) rotate(15deg)'],
      ['translateY(34%) rotate(-2deg)', 'translateY(223%) rotate(7deg)'],
      ['translateY(-15%) rotate(5deg)', 'translateY(-117%) rotate(-5deg)'],
    ][[0, 1, 2, 3, 4, 2, 1, 0, 1, 0, 3, 2][book.cover]]
    busy = true
    stage.classList.add('turning')
    stage.insertAdjacentHTML('beforeend', pageHtml(next))
    const incoming = stage.lastElementChild
    const moving = reverse ? incoming : current,
      under = reverse ? current : incoming
    moving.style.zIndex = 5
    const clasp = $('.clasp', moving)
    const release = () =>
      animate(
        clasp,
        [
          { transform: 'none', opacity: 1 },
          { transform: unlockFrames[0], opacity: 1 },
          { transform: unlockFrames[1], opacity: 0 },
        ],
        C.light ? 1 : 490,
      )
    try {
      if (hard && !reverse) await release()
      if (hard && reverse) clasp.style.opacity = 0
      const shadow = document.createElement('div')
      shadow.className = 'castShadow'
      stage.append(shadow)
      // The board pivots on its spine. The camera pulls back just enough to see its lining.
      const pivot = hard
        ? [
            { transform: 'rotateY(0deg)' },
            { transform: 'rotateY(-59deg)' },
            { transform: 'rotateY(-128deg)' },
            { transform: 'rotateY(-179.5deg)' },
          ]
        : [
            { transform: 'rotateY(0deg) skewY(0deg)' },
            { transform: 'rotateY(-49deg) skewY(-2.4deg)' },
            { transform: 'rotateY(-95deg) skewY(-.7deg)' },
            { transform: 'rotateY(-164deg) skewY(0deg)' },
          ]
      const jobs = [
        animate(moving, pivot),
        animate(shadow, [
          { opacity: 0, scale: '1 1' },
          { opacity: 0.76, scale: '.92 1' },
          { opacity: 0.36, scale: '.25 1' },
          { opacity: 0, scale: '.07 1' },
        ]),
      ]
      if (hard)
        jobs.push(
          animate(stage, [
            { transform: 'none' },
            { transform: 'translateX(9%) scale(.91)' },
            { transform: 'translateX(24%) scale(.62)' },
            { transform: 'translateX(26%) scale(.53)' },
            { transform: 'none' },
          ]),
        )
      else
        jobs.push(
          animate(moving, [
            { filter: 'brightness(1)' },
            { filter: 'brightness(.9)' },
            { filter: 'brightness(.67)' },
            { filter: 'brightness(.92)' },
          ]),
        )
      if (!hard) {
        const shade = document.createElement('i')
        shade.className = 'foldShade'
        moving.append(shade)
        jobs.push(
          animate(shade, [
            { opacity: 0, translate: '105% 0' },
            { opacity: 0.83, translate: '8% 0' },
            { opacity: 0.5, translate: '-30% 0' },
            { opacity: 0, translate: '-100% 0' },
          ]),
        )
      }
      await Promise.all(jobs)
      if (hard && reverse) await release()
      current.remove()
      shadow.remove()
      bookPage = next
      for (const el of [stage, incoming, ...all('.clasp', incoming)])
        el.getAnimations().forEach((a) => a.cancel())
      incoming.style.removeProperty('z-index')
      if (reverse) insideClean(incoming)
      stage.nextElementSibling.remove()
      stage.insertAdjacentHTML('afterend', bookControls())
    } finally {
      stage.classList.remove('turning')
      busy = false
    }
    function insideClean(el) {
      $('.foldShade', el)?.remove()
      $('.clasp', el)?.style.removeProperty('opacity')
    }
  }
  actions.stowBook = async () => {
    if (bookPage >= 0) await turn(-1, true)
    if (route !== 'D9') return
    const r = $('.bigCover .cover').getBoundingClientRect(),
      period = book.period
    route = history.pop() || 'D8'
    render()
    if (route === 'D8') $('.scroll').scrollTop = shelfScroll
    const target = all('[data-a=book]')
      .find((e) => e.dataset.v === period)
      ?.querySelector('.cover')
    if (!target || C.light) return
    const b = target.getBoundingClientRect()
    target.animate(
      [
        {
          transform: `translate(${r.x + r.width / 2 - b.x - b.width / 2}px,${r.y + r.height / 2 - b.y - b.height / 2}px) scale(${r.width / b.width},${r.height / b.height})`,
          zIndex: 5,
        },
        { transform: 'none', zIndex: 5 },
      ],
      { duration: 565, easing: 'cubic-bezier(.21,.5,.16,1)' },
    )
  }
  views.D10 = () =>
    head() +
    main(
      `<div class="between monthControl">${ico('shiftMonth', 'back', '上个月', -1)}${input('month', focusMonth, '', 'month')}${ico('shiftMonth', 'next', '下个月', 1)}</div>${calendar(focusMonth)}${tip('点日期看当天记录或补卡 · 圆点代表记录数')}`,
    )
  document.addEventListener('change', (e) => {
    if (e.target.id === 'month' && e.target.value) {
      focusMonth = e.target.value
      render()
    }
  })
  Object.assign(actions, {
    book: takeBook,
    turn: (v) => turn(+v),
    cover: (v) => {
      book.cover = +v
      save()
      bookPage = -1
      if (history.at(-1) === 'D9') back()
      else go('D9', true)
    },
    bookUnlock: (key) => selectDiary(key, () => render(true)),
    month: (v) => {
      focusMonth = v
      go('D10')
    },
    shiftMonth: (v) => {
      let d = new Date(focusMonth + '-01T12:00')
      d.setMonth(d.getMonth() + +v)
      focusMonth = month(d)
      render()
    },
    day: (v) => {
      if (v > day(now())) return toast('这一天还没有到来')
      dateFilter = v
      box = -1
      go('D1')
    },
  })
  const totalDays = () => new Set(S.checkins.flatMap((t) => t.days)).size
  const habitNames = [
    '初遇潮声',
    '三日之约',
    '一周来信',
    '一旬晴雨',
    '两周花期',
    '廿一日笺',
    '一月花事',
    '两度月圆',
    '一季风物',
    '百日成册',
  ]
  const goals = [1, 3, 7, 10, 14, 21, 30, 60, 90, 100]
  views.D11 = () =>
    head('朝夕打卡', b('go', '图鉴', 'D12')) +
    main(
      intro('Day by Day', day(now()) + ' · 共打卡 ' + totalDays() + ' 天', 10) +
        S.checkins
          .map(
            (h, i) =>
              `<div class="habit">${b('tickHabit', h.days.includes(day(now())) ? I('ok') : '', i, 'check', '打卡 ' + h.name)}${row('habit', `${E(h.name)}<small>共 ${h.days.length} 天　${h.remind ? E(h.time) + ' 提醒' : ''}</small>`, i)}</div>`,
          )
          .join('') +
        tip('提醒在信格打开时生效'),
    ) +
    foot(btn('habit', '添加习惯'))
  const headline = (h, n) =>
    `<div class="newsprint"><em>Le Journal</em>${line('朝夕纪念号 · ' + day(now()))}${art(n === 21 ? 11 : 13, 100)}<h2>${n} 天纪念</h2><p>「${E(h.name)}」已累计打卡 ${n} 天</p></div>`
  views.D12 = () =>
    head('打卡图鉴') +
    main(
      line('已收集 ' + goals.filter((n) => n <= totalDays()).length + ' / 10') +
        `<div class="collect">${goals.map((n, i) => `<div class="${totalDays() >= n ? '' : 'dim'}">${art([10, 11, 12, 14, 13, 3, 5, 17, 18, 24][i], 70)}<p>${totalDays() >= n ? habitNames[i] : n + ' 天'}</p></div>`).join('')}</div>` +
        group(
          '头条收藏',
          S.checkins
            .flatMap((h, i) =>
              (h.awards || []).map((n) => row('headline', E(h.name) + ' · ' + n + ' 天', i + '/' + n)),
            )
            .join('') || tip('单项累计打卡 21 天和 100 天时发行纪念头条'),
        ),
    )
  Object.assign(actions, {
    habit: (v) => {
      const h = S.checkins[v] || { name: '', time: '21:00', days: [], key: uid() }
      ask(
        '养成习惯',
        input('habitName', h.name, '想坚持做什么？') +
          field('提醒时间', input('remindTime', h.time, '', 'time')) +
          `<label class="checkLine"><input id="remind" type="checkbox" ${h.remind ? 'checked' : ''}>开启提醒</label>` +
          (h.name ? b('deleteHabit', '删除这项习惯', v, 'danger') : ''),
        () => {
          if (!val('habitName') || !val('remindTime')) return toast('请补全习惯和时间')
          h.name = val('habitName')
          h.time = val('remindTime')
          h.remind = $('#remind').checked
          if (v === '') S.checkins.push(h)
          save()
          render()
        },
        '保存',
      )
    },
    deleteHabit: (v) =>
      ask(
        '删除这项习惯及其打卡记录？',
        '',
        () => {
          S.checkins.splice(v, 1)
          save()
          render()
        },
        '删除',
      ),
    tickHabit: (v) => {
      const h = S.checkins[v],
        d = day(now()),
        on = h.days.includes(d)
      if (on) h.days = h.days.filter((x) => x !== d)
      else h.days.push(d)
      const n = h.days.length,
        award = !on && [21, 100].includes(n) && !h.awards?.includes(n)
      if (award) (h.awards ??= []).push(n)
      save()
      render(true)
      if (!on && !C.light)
        all('.habit .check')[+v]?.animate(
          [
            { scale: 1.8, rotate: '-26deg', opacity: 0.12 },
            { scale: 0.9, rotate: '4deg', opacity: 1 },
            { scale: 1, rotate: '0deg' },
          ],
          { duration: 480, easing: 'cubic-bezier(.12,.75,.22,1)' },
        )
      if (award) actions.headline(v + '/' + n)
    },
    headline: (v) => {
      let [i, n] = v.split('/')
      sheet('岁时特刊', headline(S.checkins[i], +n) + foot(btn('saveHeadline', '保存为图片', v)))
    },
    saveHeadline: (v) => {
      let [i, n] = v.split('/')
      return capture(headline(S.checkins[i], +n), '纪念头条')
    },
  })

  const hash = async (s) => {
    const salt = 'Xinge_v1_'
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + s))
    return Array.from(new Uint8Array(d), (v) => v.toString(16).padStart(2, '0')).join('')
  }
  const validPin = (s) => /^\d{4}$/.test(s)
  const pinInput = (id, n = '4 位数字') =>
    input(id, '', n, 'password', 'inputmode="numeric" maxlength="4" autocomplete="off"')
  function verify(check, fn, title = '验证密码') {
    ask(
      title,
      pinInput('verify'),
      async () => {
        if ((await hash(val('verify'))) !== check) return toast('密码不正确')
        hide()
        fn()
      },
      '解锁',
    )
  }
  let pin = ''
  views.G1 = () =>
    `<div class="lockPage">${art(21, 83)}${logo()}${tip(C.lock ? '请输入启动密码' : '预览密码 1234')}<div id="dots">○ ○ ○ ○</div><div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '退出', 0, '退格'].map((k) => b('digit', k, k)).join('')}</div></div>`
  actions.digit = async (v) => {
    if (v === '退出') {
      pin = ''
      if (locked) {
        if (hosted) api.exit()
        else toast('解锁后方可进入')
      } else root('G2')
      return
    }
    pin = v === '退格' ? pin.slice(0, -1) : (pin + v).slice(0, 4)
    $('#dots').textContent = '● '.repeat(pin.length) + '○ '.repeat(4 - pin.length)
    if (pin.length === 4) {
      let match = C.lock ? (await hash(pin)) === C.lock : pin === '1234'
      pin = ''
      if (match) {
        locked = false
        root('G2')
        run(checkSchedule)
      } else {
        toast('密码不正确')
        render()
      }
    }
  }
  const toggle = (name, active, a, v) =>
    b(
      a,
      `<span>${name}</span><i class="switch ${active ? 'on' : ''}" role="switch" aria-checked="${!!active}"></i>`,
      v,
      'toggle',
    )
  const tog = (name, k) => toggle(name, C[k], 'switch', k)
  const section = (n, list) =>
    group(n, list.map(([id, title, i]) => iconrow('go', title, 'S' + id, i)).join(''))
  views.S1 = () =>
    head() +
    main(
      iconrow('textSetup', serviceLabel(), '', 61, '设置') +
        section('通信', [
          [2, '信件角色与权限', 0],
          [3, '定时写信', 23],
        ]) +
        section('日记', [[4, 'AI 隐私与评语', 2]]) +
        section('创作与素材', [
          [5, '提示词工坊', 1],
          [6, '生图接口与素材库', 12],
          [7, '阅读排版与动效', 20],
        ]) +
        section('安全与数据', [[8, '密码、通知与备份', 21]]) +
        tip(hosted ? '已连接月月机' : '当前为独立演示，数据保存在此浏览器'),
    )
  const personToggles = (type, permit) =>
    people.map((p) => toggle(E(p.name), permit(p), 'permit', type + '/' + p.key)).join('') ||
    tip('暂无角色，请先添加角色')
  const topics = ['随心 · 多半续谈，偶尔自由写', '续谈 · 从最近的私聊起笔', '随笔 · 不读聊天和记忆']
  const topicKeys = ['mixed', 'recent', 'free']
  const postNotice = () =>
    !hosted
      ? ''
      : (!model ? iconrow('textSetup', '先接入文字模型', '', 61, '设置') : '') +
        (api.problems() ? iconrow('retryPost', '有来信未完成', '', 23, '重试') : '')
  const inspiredPanel = () => {
    const senders = people.filter((p) => p.kind === 'char' && canSend(p))
    return group(
      '余音成笺 · 让角色主动写信',
      tip(
        '开启后，每轮私聊、见面回复或群像归档都会请主模型判断一次。只有值得记下的时刻才会另写长信。两步都会消耗 API 额度。',
      ) +
        (senders
          .map((p) => toggle(E(p.name), C.inspired.includes(p.key), 'permit', 'inspire/' + p.key))
          .join('') || tip('请先允许一位聊天角色给你写信。')),
    )
  }
  views.S2 = () =>
    head() +
    main(
      postNotice() +
        (hosted ? inspiredPanel() : '') +
        group('允许给我写信', personToggles('send', canSend)) +
        tip('关闭某位寄信人后，将取消待判断的片段，暂停这位角色的定时规则。') +
        group('其他权限', tog('允许角色互写', 'cross') + tog('拼贴来信自动调用生图', 'images')) +
        tip('开启生图会向配置的接口发送场景描述。') +
        (hosted ? iconrow('profileSetup', '月月 · 角色档案', '', 53, '管理') : ''),
      'postSettings',
    )
  function ruleRow(r, i) {
    const next = post.nextSlot(r, now())
    const freq = +r.freq === 3 ? '每 ' + r.days + ' 天' : ['每日', '每周一', '每月一日'][r.freq]
    const status = !canSend(person(r.actor))
      ? '寄信权限已关闭'
      : next == null
        ? '已暂停'
        : (next <= now() ? '待补寄 ' : '下一封 ') + fmt(next)
    return (
      '<div class="group postRule">' +
      toggle(
        E(person(r.actor)?.name || '角色不可用') + '　' + freq + ' ' + E(r.time),
        r.enabled,
        'ruleToggle',
        i,
      ) +
      tip(
        (hosted ? ['随心', '续谈', '随笔'][Math.max(0, topicKeys.indexOf(r.topic))] + ' · ' : '') + status,
      ) +
      b('ruleRemove', '移除规则', i, 'danger') +
      '</div>'
    )
  }
  views.S3 = () =>
    head() +
    main(
      postNotice() +
        '<div class="postNote">' +
        art(23, 62) +
        tip(
          hosted
            ? '依小手机时间寄出。上线或解锁后，按日期逐封补寄，每封都会调用主模型。'
            : '启用文字 API 后，打开信格会逐封补寄错过的来信。',
        ) +
        '</div>' +
        C.rules.map(ruleRow).join('') +
        group(
          '雁有归期 · 新约',
          field(
            '寄件人',
            select(
              'rulePerson',
              people.filter(canSend).map((p) => p.name),
              0,
            ),
          ) +
            '<div class="pairFields">' +
            field('频率', select('freq', ['每日', '每周一', '每月一日', '每隔几天'], 0)) +
            field('投递时间', input('ruleTime', '18:00', '', 'time')) +
            '</div>' +
            '<div id="daysField" hidden>' +
            field(
              '每几天一封',
              input('ruleDays', '3', '', 'number', 'min=1 max=365 step=1 inputmode=numeric'),
            ) +
            '</div>' +
            (hosted
              ? field('从何落笔', select('ruleTopic', topics, 0)) +
                tip('续谈只看当时已发生的私聊。若没有可用的对话，就让对方自由写。')
              : ''),
        ) +
        foot(btn('addRule', '新建规则')),
      'postSettings',
    )
  document.addEventListener('change', (e) => {
    if (e.target.id === 'freq' && $('#daysField')) $('#daysField').hidden = val('freq') !== '3'
  })
  views.S4 = () =>
    head() +
    main(
      tog('允许 AI 阅读授权日记', 'diary') +
        tog('新卡默认允许所选角色阅读', 'defaultAI') +
        tog('保存时自动邀请评语', 'auto') +
        tip(
          '只有全局、本篇、角色三处权限都允许，才会发送日记文字与心情。关闭自动评语后，可在详情页手动邀请。',
        ) +
        group(
          '可邀请的角色',
          personToggles('view', (p) => C.invite.includes(p.key)),
        ),
    )
  views.S5 = () =>
    head('提示词工坊', b('savePrompts', '保存')) +
    main(
      promptNames
        .map((name, i) => field(name, area('prompt' + i, C.prompts[i] || promptDefaults[i], '', 'rows=4')))
        .join('') + tip('删除某一项内容并保存，即恢复该项默认提示词。'),
    )
  views.S6 = () =>
    head('生图与素材', hosted ? '' : b('saveImage', '保存')) +
    main(
      (hosted
        ? group('月月图像服务', iconrow('imageSetup', '小手机 · 生图 API', '', 12, '设置')) +
          tip('图文信和手账共用月月的图片模型，密钥由小手机管理。')
        : group(
            '兼容 OpenAI Images 的接口',
            field('完整请求地址', input('endpoint', C.endpoint, 'https://…/v1/images/generations', 'url')) +
              field('模型', input('model', C.model)) +
              field(
                '密钥 · 只保留在当前页面',
                input('imageKey', imageKey, 'API Key', 'password', 'autocomplete="off"'),
              ),
          ) + tip('请只使用信任的接口，密钥不会写入备份。浏览器需获接口跨域许可。')) +
        group(
          '素材管理',
          iconrow('library', '手账素材与自制贴纸', '', 5, '共 ' + materialLists().flat().length + ' 款'),
        ),
    )
  views.S7 = () =>
    head() +
    main(
      field(
        '正文字号',
        select(
          'size',
          [15, 16, 17, 18, 19, 20, 22, 24].map((n) => n + ' px'),
          [15, 16, 17, 18, 19, 20, 22, 24].indexOf(C.size),
        ),
      ) +
        field('行距', select('leading', ['紧凑', '舒展', '宽松'], [1.65, 2, 2.35].indexOf(C.leading))) +
        field('信纸底色', select('paper', ['暖象牙', '烟粉', '鼠尾草', '雾蓝'], C.paper)) +
        tog('轻量动效', 'light') +
        `<div class="typeSample">${paper({ pages: ['晴天的风，正好翻过一页。~~有些心事，想轻一点说。~~'], from: '信格', to: me, at: now() }, 0)}</div>`,
    )
  views.S8 = () =>
    head('安全与数据') +
    main(
      group(
        '密码锁',
        row('setPin', '启动密码', 'lock', I('lock'), C.lock ? '已开启' : '未设置') +
          row('setPin', '单篇日记密码', 'cardLock', I('D1'), C.cardLock ? '已设置' : '未设置'),
      ) +
        tip('密码用于界面访问控制。备份为明文文件，建议妥善保管。') +
        group('通知', tog('小手机未读角标', 'badge')) +
        group(
          '完整数据',
          row('backup', '导出 JSON 备份', '', I('share')) + row('restore', '导入 JSON 备份', '', I('box')),
        ) +
        (C.lock ? foot(btn('lockNow', '立即上锁')) : ''),
    )
  document.addEventListener('change', (e) => {
    if (route !== 'S7') return
    let id = e.target.id,
      map = { size: [15, 16, 17, 18, 19, 20, 22, 24], leading: [1.65, 2, 2.35], paper: [0, 1, 2, 3] }
    if (map[id]) {
      C[id] = map[id][+e.target.value]
      save()
      render(true)
    }
  })
  function setLock(k) {
    const enabled = !!C[k]
    ask(
      k === 'lock' ? '启动密码' : '单篇日记密码',
      (enabled ? field('原密码', pinInput('oldPin')) : '') +
        field('新密码', pinInput('newPin')) +
        field('再输入一次', pinInput('again')) +
        (enabled ? b('disableLock', '关闭此密码', k, 'danger') : ''),
      async () => {
        if (enabled && (await hash(val('oldPin'))) !== C[k]) return toast('原密码不正确')
        if (!validPin(val('newPin')) || val('again') !== val('newPin'))
          return toast('请填写两次相同的 4 位数字')
        C[k] = await hash(val('newPin'))
        unlock.clear()
        await save()
        render(true)
      },
      '保存',
    )
  }
  function authBackup(callback) {
    const start = () => (C.cardLock ? verify(C.cardLock, callback, '验证单篇密码') : callback())
    C.lock ? verify(C.lock, start, '验证启动密码') : start()
  }
  function validateBackup(doc) {
    if (doc.format !== 'xinge/1' || doc.hosted !== hosted) throw Error('请选择同一运行模式的信格备份')
    if (hosted && String(doc.account) !== String(api.owner()))
      throw Error('请使用当前微信账号导出的信格备份')
    const d = doc.data
    if (!d?.settings || !Array.isArray(d.settings.invite)) throw Error('设置数据有误')
    const check = (obj) => {
      if (!obj || typeof obj !== 'object') return
      for (const [k, v] of Object.entries(obj)) {
        if (['__proto__', 'constructor', 'prototype', 'ownerUid'].includes(k))
          throw Error('数据包含不支持的字段')
        if (
          typeof v === 'string' &&
          /["'<>]/.test(v) &&
          ![
            'text',
            'title',
            'bio',
            'name',
            'scene',
            'reason',
            'from',
            'to',
            'address',
            'blessing',
            'greeting',
            'nickname',
            'signature',
            'weather',
            'place',
            'seal',
          ].includes(k) &&
          obj !== d.settings.addresses &&
          !Number.isInteger(+k)
        )
          throw Error('格式错误')
        check(v)
      }
    }
    check(d)
    for (const k of Object.keys(api.fresh()).filter((k) => k !== 'settings')) {
      if (
        !Array.isArray(d[k]) ||
        d[k].some((x) => x.id != null || !x.key || !/^[a-zA-Z0-9_-]+$/.test(x.key))
      )
        throw Error('备份表格式错误')
    }
    for (const v of [...d.letters, ...d.diaries])
      if (!Number.isFinite(v.at) || !Array.isArray(v.blocks) || !Array.isArray(v.decor))
        throw Error('卡片数据格式错误')
    if (d.letters.some((l) => !Array.isArray(l.pages) || typeof l.from !== 'string'))
      throw Error('信件数据格式错误')
    return d
  }
  Object.assign(actions, {
    switch: (k) => {
      C[k] = !C[k]
      save()
      render(true)
    },
    permit: async (v) => {
      const [mode, key] = v.split('/')
      const list = mode === 'send' ? C.deny : mode === 'inspire' ? C.inspired : C.invite
      const i = list.indexOf(key)
      if (mode === 'inspire' && !canSend(person(key))) return
      if (i === -1) list.push(key)
      else list.splice(i, 1)
      if (mode === 'send' && i === -1) {
        C.inspired = C.inspired.filter((k) => k !== key)
        C.rules.filter((r) => r.actor === key).forEach((r) => (r.enabled = false))
      }
      await save()
      render(true)
    },
    retryPost: async () => {
      if (!(model = await api.model('text'))) return textSetup('')
      await api.retry()
      render(true)
      run(checkSchedule)
    },
    addRule: async () => {
      const actor = people.filter(canSend)[val('rulePerson')]
      if (!actor || !val('ruleTime')) return toast('请选择可寄信的角色和时间')
      const days = +val('ruleDays')
      const freq = +val('freq')
      if (freq === 3 && (!Number.isInteger(days) || days < 1 || days > 365))
        return toast('请输入 1 至 365 的整数天数')
      const r = {
        key: uid(),
        actor: actor.key,
        freq,
        days: freq === 3 ? days : 1,
        time: val('ruleTime'),
        enabled: true,
        start: day(now()),
        topic: topicKeys[+val('ruleTopic')] || 'mixed',
      }
      if (
        C.rules.some(
          (a) =>
            a.enabled &&
            a.actor === r.actor &&
            a.time === r.time &&
            a.freq === r.freq &&
            (r.freq !== 3 || a.days === days),
        )
      )
        return toast('已有相同的寄信约定')
      if (r.time < hm(now())) {
        const first = new Date(now())
        first.setDate(first.getDate() + 1)
        r.start = day(first)
      }
      C.rules.push(r)
      if (await save()) {
        render()
        run(checkSchedule)
      }
    },
    ruleToggle: async (v) => {
      const r = C.rules[v]
      if (!r.enabled && !canSend(person(r.actor))) return toast('请先恢复寄信权限')
      r.enabled = !r.enabled
      if (r.enabled) {
        const first = new Date(now())
        if (r.time < hm(now()) || r.last === day(now())) first.setDate(first.getDate() + 1)
        r.start = day(first)
        delete r.last
      }
      await save()
      render(true)
      if (r.enabled) run(checkSchedule)
    },
    ruleRemove: async (v) => {
      C.rules.splice(v, 1)
      await save()
      render(true)
    },
    savePrompts: async () => {
      C.prompts = promptNames.map((n, i) => val('prompt' + i))
      if (await save()) toast('提示词已保存')
    },
    imageSetup: () => api.configure('image'),
    saveImage: async () => {
      if (val('endpoint') && !/^https?:\/\//i.test(val('endpoint'))) return toast('请填写完整的接口地址')
      C.endpoint = val('endpoint')
      C.model = val('model')
      imageKey = val('imageKey')
      if (await save()) toast('接口配置已保存')
    },
    setPin: setLock,
    disableLock: async (k) => {
      if ((await hash(val('oldPin'))) !== C[k]) return toast('请先输入原密码')
      ask(
        '确认关闭密码？',
        tip(k === 'cardLock' ? '这将解除所有单篇日记锁。' : '将关闭启动密码。'),
        async () => {
          if (k === 'cardLock') S.diaries.forEach((d) => (d.lock = false))
          C[k] = ''
          await save()
          render(true)
        },
        '确认关闭',
      )
    },
    lockNow: () => {
      locked = true
      unlock.clear()
      history = []
      pin = ''
      render()
    },
    backup: () =>
      authBackup(() =>
        download(
          '信格备份-' + day(now()) + '.json',
          new Blob(
            [
              JSON.stringify({
                format: 'xinge/1',
                hosted,
                account: hosted ? api.owner() : undefined,
                data: S,
              }),
            ],
            {
              type: 'application/json',
            },
          ),
        ),
      ),
    restore: () =>
      authBackup(() =>
        upload('.json', async (files) => {
          let d = validateBackup(JSON.parse(await files[0].text()))
          ask(
            '用备份替换当前信格？',
            tip(
              `备份中有 ${d.letters.length} 封信与 ${d.diaries.length} 张日记。会替换当前信格的所有记录和密码设置。`,
            ),
            async () => {
              Object.assign(S, d)
              if (await save()) {
                if (!data.temporary) location.reload()
                else {
                  Object.assign(C, d.settings)
                  S.settings = C
                  locked = !!C.lock
                  unlock.clear()
                  root('G2')
                }
              }
            },
            '确认恢复',
          )
        }),
      ),
  })
  let checking = false
  async function checkSchedule() {
    if (locked || checking || document.hidden || busy) return
    checking = true
    try {
      const d = day(now()),
        time = hm(now())
      for (const h of S.checkins)
        if (h.remind && h.time === time && h.notified !== d && !h.days.includes(d)) {
          toast('打卡时间到了 · ' + h.name)
          h.notified = d
          await save()
        }
      if (hosted && model && (C.inspired.length || C.rules.some((r) => r.enabled) || api.problems())) {
        let received = 0,
          failed = false
        await api.post({
          running: () => !locked,
          write: async (actor, source) => {
            const l = identities(newMail(0, actor))
            l.env = Math.floor(Math.random() * styles.length)
            l.stamp = Math.floor(Math.random() * stamps.length)
            await writeAI(l, () => {}, AbortSignal.timeout(120000), source)
            delete l.pair
            return Object.assign(l, { at: source.at, createdAt: now(), status: 'unread', readAt: 0 })
          },
          success: () => {
            received++
            badge()
            if (route === 'G2') render()
          },
          failure: () => {
            failed = true
          },
        })
        if (received || failed) {
          const msg = received ? '有 ' + received + ' 封信等你来拆' : '来信暂存，检查模型后可在通信设置重试'
          if (api.worker()) api.notify('信格 · ' + msg)
          else toast(msg)
          if (route === 'S3' || route === 'S2') render(true)
        }
      } else if (!hosted && liveText()) {
        for (const r of C.rules) {
          while (post.due(r, now()) && canSend(person(r.actor)) && !locked && !document.hidden) {
            const l = identities(newMail(0, r.actor))
            const at = post.nextSlot(r, now())
            const previous = r.last
            try {
              await writeAI(l, () => {}, undefined, { at, label: '雁有归期' })
              if (!r.enabled || !C.rules.includes(r) || !canSend(person(r.actor))) break
              r.last = day(at)
              await deliver(l, at)
              toast('收到一封定时来信')
            } catch (e) {
              r.enabled = false
              r.last = previous
              await save()
              toast('定时规则已暂停，' + e.message)
            }
          }
        }
      }
      if (route === 'G2' && Number($('.unread b')?.innerText || 0) !== count()) render()
      badge()
    } finally {
      checking = false
    }
  }

  function jump(r) {
    $('details').open = false
    history = ['G2']
    filter = ''
    dateFilter = ''
    box = -1
    page = 0
    index = 0
    selectedDecal = -1
    pin = ''
    if (r.startsWith('L') || r === 'W9') {
      const target =
        r === 'L6'
          ? S.letters.find((l) => l.readAt && l.collage)
          : r === 'L5' || r === 'L7'
            ? S.letters.find((l) => l.readAt && !l.collage)
            : S.letters.find((l) => !l.readAt && !future(l)) || S.letters[0]
      if (!target && !['L1', 'L8'].includes(r)) return toast('请先添加或拆开相应形式的信件')
      letter = target
      if (r === 'L1' || r === 'L8')
        index = Math.min(2, Math.max(0, S.letters.filter((l) => !!l.readAt === (r === 'L8')).length - 1))
      if (r === 'L7') {
        go('L5', true)
        return actions.behind()
      }
      if (r === 'L9') {
        go(letter.readAt ? 'L8' : 'L1', true)
        return actions.mailMenu(letter.key)
      }
    }
    if (r.startsWith('W')) {
      replaying = false
      draft = identities(newMail(r === 'W8' ? 0 : 1, people[0]?.key))
      if (r === 'W7') draft.collage = true
      editor = draft
    }
    if (r.startsWith('D')) {
      entry = S.diaries.find((d) => !isLocked(d))
      editor = newDiary()
      editingKey = ''
      libraryTarget = 'edit'
      activeTag = 0
      if (['D6', 'D7'].includes(r) && !entry) return root('D1')
      if (r === 'D7') {
        go('D1', true)
        return actions.diaryMenu(entry.key)
      }
      if (['D2b', 'D2c', 'D2d', 'D3', 'D4'].includes(r)) {
        go('D2', true)
        return actions[
          { D2b: 'record', D2c: 'components', D2d: 'library', D3: 'template', D4: 'mood' }[r]
        ]()
      }
      if (r === 'D9' || r === 'D8b') {
        book = S.diaryBooks[0]
        bookPage = -1
        if (!book) return root('D8')
      }
    }
    go(r, true)
  }
  document.body.classList.toggle('hosted', hosted)
  bindBooks()
  render()
  badge()
  if (!locked) save()
  if (window.ResizeObserver)
    new ResizeObserver(() => {
      if ($('.rack')) positionRack(index)
    }).observe(screen)
  window.addEventListener('xinge-post', () => run(checkSchedule))
  setInterval(() => run(checkSchedule), 30000)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) run(checkSchedule)
  })
  if (hosted) {
    let clockMinute = Math.floor(now() / 60000)
    const off = parent.TimeWorld.onChange(() => {
      const next = Math.floor(now() / 60000)
      if (clockMinute !== next) {
        clockMinute = next
        run(checkSchedule)
      }
    })
    window.addEventListener('pagehide', off, { once: true })
  }
  run(async () => {
    try {
      await checkSchedule()
    } finally {
      api.done()
    }
  })
})().catch((e) => {
  console.error(e)
  window.XGData?.done()
  document.querySelector('#notice').textContent = e.message
})
