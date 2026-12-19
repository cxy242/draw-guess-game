'use strict'
const $ = (id) => document.getElementById(id)
const form = $('form'),
  field = (name) => form.elements.namedItem(name)
let action = 'login',
  channels = [],
  cooldown = 0
const notify = (text) => ($('notice').textContent = text)
async function request(endpoint, body) {
  const response = await fetch('/access/' + endpoint, {
    cache: 'no-store',
    ...(body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || '请求失败')
  return data
}
async function busy(button, fn) {
  if (button.disabled) return
  button.disabled = true
  notify('')
  try {
    await fn()
  } catch (e) {
    notify(e instanceof TypeError ? '网络暂不可用，请重试' : e.message)
  } finally {
    button.disabled = false
    refreshTimer()
  }
}
function refreshTimer() {
  const left = Math.ceil((cooldown - Date.now()) / 1000)
  $('send').textContent = left > 0 ? left + ' 秒后重发' : '获取验证码'
  $('send').disabled = left > 0 || $('send').dataset.pending === 'yes'
}
setInterval(refreshTimer, 1000)
function switchMode(mode) {
  action = mode
  notify('')
  for (const id of ['login', 'register']) $(id).setAttribute('aria-pressed', String(id === mode))
  $('recovery').hidden = mode !== 'reset'
  $('inviteLabel').hidden = mode !== 'register'
  field('invite').disabled = mode !== 'register'
  field('invite').required = mode === 'register'
  $('codeLabel').hidden = mode === 'login'
  field('code').disabled = mode === 'login'
  field('code').required = mode !== 'login'
  field('code').value = ''
  field('password').value = ''
  field('password').autocomplete = mode === 'login' ? 'current-password' : 'new-password'
  $('passwordTitle').textContent = mode === 'login' ? '密码' : mode === 'reset' ? '新密码' : '设置密码'
  $('submit').textContent = { login: '进入小手机', register: '验证并注册', reset: '重设密码并进入' }[mode]
  $('reset').hidden = mode !== 'login'
  $('addressTitle').textContent =
    mode === 'login' || channels.length === 2
      ? '邮箱或手机号'
      : channels.includes('email')
        ? '邮箱'
        : '手机号'
  field('address').placeholder =
    mode === 'login' || channels.length === 2
      ? '邮箱地址或手机号（境外请加区号）'
      : channels.includes('email')
        ? '请填写邮箱地址'
        : '请填写手机号（境外请加区号）'
}
for (const mode of ['register', 'login', 'reset']) $(mode).onclick = () => switchMode(mode)
$('send').onclick = () =>
  busy($('send'), async () => {
    if (!field('invite').reportValidity() || !field('address').reportValidity()) return
    $('send').dataset.pending = 'yes'
    try {
      const result = await request('send', {
        address: field('address').value,
        invite: field('invite').value,
        purpose: action,
      })
      cooldown = Date.now() + 60000
      notify(result.message)
      field('code').focus()
    } finally {
      delete $('send').dataset.pending
    }
  })
function move(path) {
  if (window.BroadcastChannel) {
    const events = new BroadcastChannel('ww-access')
    events.postMessage('changed')
    events.close()
  }
  location.replace(path)
}
form.onsubmit = (e) => {
  e.preventDefault()
  busy($('submit'), async () => {
    await request(action, Object.fromEntries(new FormData(form)))
    HTMLFormElement.prototype.reset.call(form)
    move('/')
  })
}
$('logout').onclick = () =>
  busy($('logout'), async () => {
    await request('logout', {})
    move('/access/')
  })
function line(parent, text, label, handler) {
  const el = document.createElement('div')
  el.className = 'line'
  const span = document.createElement('span')
  span.textContent = text
  el.append(span)
  if (label) {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = () => busy(button, handler)
    el.append(button)
  }
  $(parent).append(el)
}
const isActive = (inv) =>
  !inv.used && !inv.revoked && (inv.expires === null || inv.expires > Date.now())
function filterInvites() {
  const term = $('findInvite').value.trim().toUpperCase()
  const rows = Array.from($('invitations').children)
  let count = 0
  for (const row of rows) {
    row.hidden = !row.dataset.hint.includes(term)
    if (!row.hidden) count++
  }
  if (term) $('invitationDetails').open = true
  $('inviteCount').textContent = term
    ? '找到 ' + count + ' 枚邀请码'
    : '邀请码 ' + rows.length + ' 枚 · 可用 ' + $('invitations').dataset.active + ' 枚'
}
$('findInvite').oninput = filterInvites
$('importCodes').onclick = () => $('inviteFile').click()
$('inviteFile').onchange = async (event) => {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  const output = $('importStatus')
  $('importCodes').disabled = true
  try {
    if (file.size > 8192) throw Error('请使用每行一枚邀请码的 TXT 文件，最多 100 枚。')
    const codes = (await file.text()).toUpperCase().split(/\s+/).filter(Boolean)
    if (!codes.length || codes.length > 100 || codes.some((s) => !/^YY(?:-[0-9A-F]{4}){6}$/.test(s)))
      throw Error('请检查 TXT 文件，每行放一枚完整邀请码，最多 100 枚。')
    if (!confirm('导入 ' + codes.length + ' 枚永久邀请码？重复项会自动跳过。')) return
    output.textContent = '正在导入…'
    const result = await request('import', { codes })
    output.textContent = '已新增 ' + result.added + ' 枚，跳过重复 ' + result.skipped + ' 枚。'
    $('findInvite').value = ''
    await loadList()
  } catch (error) {
    output.textContent = error instanceof TypeError ? '连接中断，请重新导入。同一枚码只会生效一次。' : error.message
  } finally {
    $('importCodes').disabled = false
  }
}
async function loadList() {
  const data = await request('list')
  $('invitations').replaceChildren()
  $('members').replaceChildren()
  for (const inv of data.invites) {
    const status = inv.used ? '已使用' : inv.revoked ? '已撤销' : !isActive(inv) ? '已过期' : ''
    line(
      'invitations',
      '尾号 ' + inv.hint + ' · ' + (status || (inv.expires === null ? '永久有效' : new Date(inv.expires).toLocaleDateString() + ' 到期')),
      status ? '' : '撤销',
      async () => {
        if (!confirm('撤销这枚邀请码？')) return
        await request('revoke', { id: inv.id })
        if ($('token').value.endsWith(inv.hint)) {
          $('ticket').hidden = true
          $('token').value = ''
        }
        await loadList()
      },
    )
    $('invitations').lastElementChild.dataset.hint = inv.hint
  }
  $('invitations').dataset.active = data.invites.filter(isActive).length
  filterInvites()
  if (!data.members.length) line('members', '暂时还没有来访者')
  for (const member of data.members) {
    const label = member.disabled ? '恢复' : '停用'
    line(
      'members',
      member.address + ' · ' + new Date(member.created).toLocaleDateString(),
      label,
      async () => {
        if (!confirm(label + '该账号？')) return
        await request('member', { id: member.id, disabled: !member.disabled })
        await loadList()
      },
    )
  }
}
$('issue').onclick = () =>
  busy($('issue'), async () => {
    const { code } = await request('issue', {})
    $('ticket').hidden = false
    $('token').value = code
    await loadList()
  })
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('token').value)
    $('copy').textContent = '已复制'
    setTimeout(() => ($('copy').textContent = '复制'), 1800)
  } catch {
    $('token').select()
    notify('已选中，请复制邀请码')
  }
}
async function init() {
  const data = await request('me')
  channels = data.channels
  notify('')
  if (!data.user) {
    $('entry').hidden = false
    switchMode('login')
    return
  }
  $('profile').hidden = false
  $('identity').textContent = (data.user.owner ? '站主 · ' : '') + data.user.name
  if (data.user.owner) {
    $('manager').hidden = false
    await loadList()
  }
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
init().catch(() => notify('账号服务暂不可用，请稍后刷新。'))
