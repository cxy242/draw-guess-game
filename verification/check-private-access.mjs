import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import access from '../phone-access.cjs'

const directory = mkdtempSync(join(tmpdir(), 'wanwan-regression-'))
const codes = new Map()
const fake = async (to, code) => codes.set(to, code)
const host = 'host@example.test',
  guest = '+12025550172'
let guard
const server = createServer((req, res) => guard.gate(req, res, () => res.end('private page')))
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:' + server.address().port
const env = { WW_OWNER: host, WW_ACCOUNT_DB: join(directory, 'accounts.db'), WW_ORIGIN: base }
const store = access.openStore(env.WW_ACCOUNT_DB)
const send = { email: fake, sms: fake }
function start() {
  return access.makeAccess(env, send)
}
async function call(endpoint, body, session = '', origin = base) {
  const response = await fetch(base + '/access/' + endpoint, {
    method: body ? 'POST' : 'GET',
    headers: { origin, cookie: session, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json()
  return { ...result, status: response.status, cookie: response.headers.get('Set-Cookie')?.split(';')[0] }
}
const invite = store.issue().code
const password = 'a synthetic password'
const register = (address, invite) => ({
  address,
  invite,
  purpose: 'register',
  password,
  code: codes.get(address),
})
try {
  assert.throws(() => access.makeAccess(env, {}))
  guard = start()
  assert.equal((await fetch(base + '/', { redirect: 'manual' })).status, 302)
  assert.equal((await fetch(base + '/js/wechat.js')).status, 401)
  assert.equal((await call('send', register(host, ''))).status, 400)
  assert.equal((await call('send', register(host, invite), '', 'https://foreign.invalid')).status, 403)
  assert.equal(codes.size, 0)
  assert.equal((await call('send', register(host, invite))).status, 200)
  assert.equal((await call('send', register(host, invite))).status, 429)
  assert.equal((await call('register', { ...register(host, invite), code: 'bad' })).status, 400)
  assert.equal((await call('reset', register(host, invite))).status, 400)
  const admin = await call('register', register(host, invite))
  assert.equal(admin.status, 200)
  assert.equal((await call('me', null, admin.cookie)).user.owner, true)
  assert.equal((await call('send', register(guest, invite))).status, 400)
  const batch = Array.from({ length: 100 }, (_, i) => 'YY-AAAA-BBBB-CCCC-DDDD-EEEE-' + String(i).padStart(4, '0'))
  const importCodes = (values, cookie = admin.cookie) => call('import', { codes: values }, cookie)
  assert.equal((await importCodes(batch, '')).status, 403)
  assert.equal((await importCodes([batch[0], 'broken'])).status, 400)
  assert.equal((await importCodes([...batch, batch[0]])).status, 400)
  assert.equal((await importCodes(batch)).added, 100)
  assert.equal((await importCodes(batch)).skipped, 100)
  const invites = (await call('list', null, admin.cookie)).invites
  assert.equal(invites.length, 101)
  assert.equal(invites.filter((v) => v.expires === null).length, 100)
  const second = batch[0]
  assert.equal((await call('send', register(guest, second))).status, 200)
  const other = 'guest@example.test'
  assert.equal((await call('send', register(other, second))).status, 200)
  const race = await Promise.all(
    [guest, other].map((address) => call('register', register(address, second))),
  )
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 409])
  assert.equal((await importCodes(batch)).added, 0)
  assert.equal((await call('send', register('again@example.test', second))).status, 400)
  const player = race.find((r) => r.status === 200).cookie
  for (const path of ['/_owner_check', '/api/music-cookie', '/api/memory/enhanced-search']) {
    assert.equal((await fetch(base + path, { headers: { cookie: player } })).status, 403)
    assert.ok((await fetch(base + path, { headers: { cookie: admin.cookie } })).ok)
  }
  const uid = (await call('me', null, player)).user.id
  assert.equal((await call('issue', {}, player)).status, 403)
  assert.equal((await importCodes(batch, player)).status, 403)
  await call('revoke', { id: invites[0].id }, admin.cookie)
  assert.equal((await importCodes(batch)).added, 0)
  assert.equal((await call('send', register('revoked@example.test', batch.at(-1)))).status, 400)
  assert.equal((await call('member', { id: uid, disabled: true }, admin.cookie)).status, 200)
  assert.equal((await call('me', null, player)).user, null)
  assert.equal((await call('member', { id: uid, disabled: false }, admin.cookie)).status, 200)
  assert.equal((await call('me', null, player)).user, null)
  const third = (await call('issue', {}, admin.cookie)).code
  const target = 'third@example.test'
  await call('send', register(target, third))
  const list = await call('list', null, admin.cookie)
  await call('revoke', { id: list.invites[0].id }, admin.cookie)
  assert.equal((await call('register', register(target, third))).status, 409)
  const fourth = store.issue().code
  const last = 'fourth@example.test'
  await call('send', register(last, fourth))
  store.run('UPDATE challenges SET expires=0 WHERE address=?', last)
  assert.equal((await call('register', register(last, fourth))).status, 400)
  guard.close()
  guard = start()
  assert.equal((await call('me', null, admin.cookie)).user.owner, true)
  assert.equal((await importCodes(batch)).skipped, 100)
  const unspent = (await call('list', null, admin.cookie)).invites.filter(
    (v) => !v.used && !v.revoked && v.expires === null,
  )
  assert.equal(unspent.length, 98)
  store.run('DELETE FROM limits')
  await call('send', { address: host, purpose: 'reset' })
  const newPass = 'another synthetic password'
  const reset = await call('reset', { address: host, code: codes.get(host), password: newPass })
  assert.equal(reset.status, 200)
  assert.equal((await call('me', null, admin.cookie)).user, null)
  assert.equal((await call('login', { address: host, password })).status, 401)
  const newSession = await call('login', { address: host, password: newPass })
  assert.equal(newSession.status, 200)
  await call('logout', {}, newSession.cookie)
  assert.equal((await call('me', null, newSession.cookie)).user, null)
  console.log(
    'PASS 批量永久邀请、重复导入、私人账号邀请、邮件与短信模拟验证、过期、重置、单次并发核销、撤销、停用、会话持久化及退出',
  )
} finally {
  guard?.close()
  store.db.close()
  server.close()
  rmSync(directory, { recursive: true, force: true })
}
