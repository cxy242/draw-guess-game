/* 同源宿主。账号、桌面和网络请求归月月管理，纸张和编辑器留在独立页面。 */
window.Xinge = (() => {
  'use strict'
  const url = new URL('../index.html?host=1&letter=1', document.currentScript.src)
  const appId = 'xingeTide',
    pageId = 'xinge-tide-page'
  const confirmed = (id) => id != null && localStorage.getItem('phoneAppGate:' + appId) === String(id)
  const active = (id) => id != null && String(window._wechatUid) === String(id)
  const now = () => window.TimeWorld?.getNow() ?? Date.now()
  const keys = (id) => (typeof id === 'number' ? [id, String(id)] : [id])
  const owned = (table, id) => table.where('ownerUid').anyOf(keys(id))
  let frame = null,
    unread = 0,
    started = false,
    polling = false,
    nextArrival = 0,
    lastTime = 0
  let generation = 0
  function badgeHTML() {
    return (
      '<b data-letter-count' + (unread ? '' : ' hidden') + '>' + (unread > 99 ? '99+' : unread) + '</b>'
    )
  }
  function updateBadge(n) {
    unread = Math.max(0, Math.trunc(n) || 0)
    document.querySelectorAll('[data-letter-count]').forEach((node) => {
      node.hidden = !unread
      node.textContent = unread > 99 ? '99+' : String(unread)
      node.setAttribute('aria-label', unread + ' 封未拆')
    })
  }
  const notify = (n) => window.updateBadge(n, appId)
  function dismiss(immediate) {
    const old = frame
    frame = null
    generation++
    if (old) {
      old.xingeController.abort()
      if (immediate || old.xingeWorker) old.parentElement?.remove()
      else window.closePage(pageId)
    }
    nextArrival = 0
    if (started && !immediate) void poll()
  }
  function mount(user, worker = false) {
    if (!active(user.id) || !confirmed(user.id)) return
    if (frame && (!frame.isConnected || !active(frame.xingeOwner))) dismiss(true)
    if (frame) {
      if (!worker && frame.xingeWorker) {
        frame.xingeWorker = false
        frame.parentElement.hidden = false
        frame.parentElement.classList.remove('xinge-working')
        frame.contentWindow.dispatchEvent(new Event('resize'))
      }
      return
    }
    document.getElementById(pageId)?.remove()
    const page = document.createElement('section')
    page.id = pageId
    page.className = 'full-page'
    const f = document.createElement('iframe')
    frame = f
    f.dataset.xingeHost = '1'
    f.title = '信格'
    f.allow = 'microphone'
    f.xingeWorker = worker
    f.xingeController = new AbortController()
    f.xingeOwner = user.id
    f.xingeClose = () => {
      if (frame === f) dismiss(false)
    }
    f.xingeBadge = (n) => {
      if (frame === f && active(user.id)) notify(n)
    }
    f.xingeDone = () => {
      if (frame === f && f.xingeWorker) dismiss(true)
    }
    f.src = url.href
    page.append(f)
    if (worker) {
      page.classList.add('xinge-working')
      page.hidden = true
      document.getElementById('app').append(page)
    } else window.openPage(page)
    // An interrupted navigation or an OS back action must also cancel outstanding work.
    const observer = new MutationObserver(() => {
      if (page.isConnected) return
      observer.disconnect()
      if (frame === f) dismiss(true)
    })
    observer.observe(document.getElementById('app'), { childList: true })
    f.addEventListener('load', () => {
      if (frame !== f || f.contentWindow.XGData) return
      dismiss(true)
      window.toast('信格加载失败，请检查网络后重试')
    })
  }
  async function open() {
    try {
      await window.waitForDB()
      if (window._wechatUid == null) await window.checkWechatSession()
      const result = await window.PhoneAppGate.requireApp(appId, async () => {
        const user = await window.WanWanIdentity.currentUser()
        mount(user)
      })
      if (result === false && window._wechatUid == null) await offerNewProfile()
    } catch (e) {
      window.toast('信格暂时无法打开，' + e.message)
    }
  }
  async function offerNewProfile() {
    const gate = document.querySelector('.phone-app-gate[data-app="xingeTide"]')
    if (!gate) return
    const users = await window.db.characters.where('type').equals('user').toArray()
    if (!gate.isConnected || users.some((u) => !u.deleted && !u.isDeleted)) return
    const help = gate.querySelector('.phone-gate-help')
    const link = document.createElement('button')
    link.type = 'button'
    link.className = 'xinge-create-user'
    link.textContent = '初次使用 · 新建个人档案'
    help.before(link)
    help.textContent = '在 USER 档案中填写名字和小手机专用的微信号、密码，保存后回到这里登录。'
    link.addEventListener('click', () => {
      const editor = window.buildCharEditPage(null)
      editor.querySelector('.type-tab[data-type="user"]').click()
      editor.querySelector('.header-title').textContent = '新建个人档案'
      editor.querySelector('.header-back').addEventListener('click', () => window.closePage(editor.id))
      gate.style.display = 'none'
      window.openPage(editor)
      const observer = new MutationObserver(() => {
        if (editor.isConnected) return
        observer.disconnect()
        gate.style.display = ''
      })
      observer.observe(editor.parentNode, { childList: true })
    })
  }
  // All keys remain in the native settings. Only pass the configured model's name to the editor.
  async function model(kind) {
    const cfg =
      kind === 'image' ? await window.loadImageGenConfig() : (await window.loadApiConfig()).primary
    return cfg.url && cfg.key ? cfg.model || (kind === 'image' ? '' : 'gpt-4o-mini') : ''
  }
  async function configure(kind) {
    const f = frame
    if (!f || !active(f.xingeOwner) || f.xingeWorker) return
    const [id, show] = {
      image: ['sub-image-gen-config', window.openImageGenConfigPage],
      text: ['sub-api-config', window.openApiConfigPage],
      characters: ['character-page', window.showCharacterPage],
    }[kind]
    if (!document.getElementById(id)) show()
    const page = document.getElementById(id)
    if (!page) return
    await new Promise((resolve) => {
      const done = () => {
        observer.disconnect()
        f.xingeController.signal.removeEventListener('abort', done)
        resolve()
      }
      const observer = new MutationObserver(() => {
        if (!page.isConnected) done()
      })
      observer.observe(page.parentNode, { childList: true })
      f.xingeController.signal.addEventListener('abort', done, { once: true })
    })
  }
  function isMail(r) {
    return (
      r.xingeVersion === 1 ||
      (r.xingeVersion == null &&
        Array.isArray(r.papers) &&
        r.papers.some((p) => typeof p?.body === 'string'))
    )
  }
  function due(r, t) {
    const d = new Date(t),
      pad = (v) => String(v).padStart(2, '0')
    const day = [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
    const clock = pad(d.getHours()) + ':' + pad(d.getMinutes())
    return (
      r.enabled &&
      r.last !== day &&
      clock >= r.time &&
      (r.freq === 0 || (r.freq === 1 && d.getDay() === 1) || (r.freq === 2 && d.getDate() === 1))
    )
  }
  // No model call on boot. Load the writer only for a user-enabled rule that is due.
  async function poll(refresh = false) {
    if (
      !started ||
      frame ||
      document.hidden ||
      polling ||
      !confirmed(window._wechatUid) ||
      localStorage.getItem('wanwan_wechat_uid') !== String(window._wechatUid)
    )
      return
    const epoch = generation
    polling = true
    try {
      const { id } = await window.WanWanIdentity.currentUser()
      const valid = () => epoch === generation && active(id) && !frame && confirmed(id)
      if (!valid()) return
      const db = window.db,
        cfg = (await db.xingeSettings.get(id))?.settings || {}
      const t = now()
      if (refresh || t >= nextArrival || t < lastTime) {
        let count = 0,
          next = Infinity
        if (cfg.badge !== false) {
          await owned(db.xingeLetters, id).each((r) => {
            if (!isMail(r) || r.readAt || (r.writerMode === 'self' && !r.scheduledAt)) return
            if (r.scheduledAt > t) next = Math.min(next, r.scheduledAt)
            else count++
          })
        }
        if (!valid()) return
        nextArrival = next
        notify(count)
      }
      lastTime = t
      if (cfg.lock || !valid()) return
      const rules = cfg.rules || []
      if (rules.some((r) => due(r, t) && !cfg.deny?.includes(r.actor))) {
        mount({ id }, true)
        return
      }
      const d = new Date(t),
        pad = (v) => String(v).padStart(2, '0')
      const time = pad(d.getHours()) + ':' + pad(d.getMinutes())
      const day = [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
      await db.transaction('rw', db.xingeCheckins, async () => {
        const list = await owned(db.xingeCheckins, id).toArray()
        for (const h of list) {
          if (
            !valid() ||
            h.xingeVersion !== 1 ||
            !h.remind ||
            h.time !== time ||
            h.notified === day ||
            h.days.includes(day)
          )
            continue
          await db.xingeCheckins.update(h.id, { notified: day })
          if (valid()) window.toast('信格 · 到打卡的时间了')
        }
      })
    } catch (e) {
      if (epoch === generation) console.warn('[信格] 暂停检查来信', e.message)
    } finally {
      polling = false
      if (epoch !== generation && !frame) void poll(true)
    }
  }
  function reset() {
    if (frame && active(frame.xingeOwner)) return
    dismiss(true)
    notify(0)
    void poll(true)
  }
  async function start() {
    if (started) return
    started = true
    document.addEventListener('wanwan-wechat-identity-changed', reset)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void poll(true)
    })
    // TimeWorld emits a tick every second. Read check-ins by minute, and rescan mail only
    // when the next envelope becomes due, the clock moves back, or this account changes.
    let minute = -1,
      previousUid = window._wechatUid
    function tick() {
      const uid = window._wechatUid
      if (String(previousUid) !== String(uid)) {
        previousUid = uid
        reset()
      }
      if (!confirmed(uid) || frame || document.hidden) return
      const t = now(),
        nextMinute = Math.floor(t / 60000)
      if (minute !== nextMinute || t >= nextArrival || t < lastTime) {
        minute = nextMinute
        void poll()
      }
    }
    window.TimeWorld.onChange(tick)
    window.addEventListener('storage', (event) => {
      if (event.key === 'wanwan_wechat_uid' && event.newValue !== String(window._wechatUid)) {
        dismiss(true)
        notify(0)
      }
    })
    if (window._wechatUid == null && confirmed(localStorage.getItem('wanwan_wechat_uid')))
      await window.checkWechatSession()
    await poll(true)
  }
  return { open, start, model, configure, updateBadge, badgeHTML, owned, isMail, due }
})()
