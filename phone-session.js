// Loaded synchronously by the protected host before any phone scripts.
;(() => {
  const { id, owner: flag } = document.currentScript.dataset
  if (!id) return
  const owner = flag === '1'
  window.WWPrivate = Object.freeze({ id, owner, database: owner ? 'WanWanDB' : 'WanWanDB-' + id })
  // Avoid carrying the last player's local settings and WeChat login into the next session.
  // The owner keeps the original unprefixed data; member records never replace it.
  function scoped(storage) {
    const prefix = owner ? '' : 'ww-profile:' + id + ':'
    const visible = (k) => (owner ? !k.startsWith('ww-profile:') : k.startsWith(prefix))
    const keys = () =>
      Object.keys(storage)
        .filter(visible)
        .map((k) => k.slice(prefix.length))
    const methods = {
      key: (i) => keys()[i] ?? null,
      clear: () => keys().forEach((k) => storage.removeItem(prefix + k)),
      setItem: (k, v) => {
        if (visible(prefix + k)) storage.setItem(prefix + k, v)
      },
      getItem: (k) => (visible(prefix + k) ? storage.getItem(prefix + k) : null),
      removeItem: (k) => {
        if (visible(prefix + k)) storage.removeItem(prefix + k)
      },
    }
    const proxy = new Proxy(Object.create(null), {
      get: (_, k) =>
        k === 'length'
          ? keys().length
          : Object.hasOwn(methods, k)
            ? methods[k]
            : typeof k === 'string'
              ? (methods.getItem(k) ?? undefined)
              : undefined,
      set: (_, k, v) => {
        methods.setItem(k, v)
        return true
      },
      deleteProperty: (_, k) => {
        methods.removeItem(k)
        return true
      },
      ownKeys: keys,
      has: (_, k) => Object.hasOwn(methods, k) || keys().includes(k),
      getOwnPropertyDescriptor: (_, k) =>
        keys().includes(k)
          ? { configurable: true, enumerable: true, writable: true, value: methods.getItem(k) }
          : undefined,
    })
    window.addEventListener(
      'storage',
      (e) => {
        if (e.storageArea !== storage) return
        e.stopImmediatePropagation()
        if (e.key !== null && !visible(e.key)) return
        const replacement = new StorageEvent('storage', {
          key: e.key?.slice(prefix.length) ?? null,
          newValue: e.newValue,
          oldValue: e.oldValue,
          url: e.url,
        })
        Object.defineProperty(replacement, 'storageArea', { value: proxy })
        window.dispatchEvent(replacement)
      },
      true,
    )
    return proxy
  }
  for (const name of ['localStorage', 'sessionStorage'])
    Object.defineProperty(window, name, { value: scoped(window[name]) })
  if (window.top !== window.self) return
  const exit = () => {
    document.documentElement.style.visibility = 'hidden'
    location.replace('/access/')
  }
  if (window.BroadcastChannel) {
    const events = new BroadcastChannel('ww-access')
    events.onmessage = () => exit()
  }
  async function check() {
    if (document.hidden) return
    try {
      const res = await fetch('/access/me', { cache: 'no-store' })
      if (!res.ok || (await res.json()).user?.id !== id) exit()
    } catch {
      exit()
    }
  }
  window.addEventListener('pageshow', check)
  document.addEventListener('visibilitychange', check)
  setInterval(check, 60000)
})()
