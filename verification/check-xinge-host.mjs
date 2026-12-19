import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { execFileSync } from 'node:child_process'

const read = (path) => fs.readFileSync(path, 'utf8')
for (const file of fs.readdirSync('xinge/js').filter((name) => name.endsWith('.js'))) {
  execFileSync(process.execPath, ['--check', 'xinge/js/' + file])
}
const entry = read('index.html')
assert.ok(entry.includes('xinge/js/xinge-bridge.js'))
assert.ok(entry.indexOf('xinge/js/xinge-bridge.js') < entry.indexOf('js/home.js'))
assert.ok(read('js/home.js').includes("id: 'xingeTide'"))
assert.ok(read('js/home.js').includes("id: 'reverseOtome'"))

const schema = {}
class Dexie {
  version(n) {
    this.verno = n
    return this
  }
  stores(definition) {
    Object.assign(schema, definition)
    return this
  }
  upgrade() {
    return this
  }
}
const document = {
  currentScript: { src: 'https://phone.invalid/xinge/js/xinge-bridge.js' },
  addEventListener() {},
  querySelectorAll() {
    return []
  },
}
const phone = vm.createContext({ console, URL, document, Dexie, addEventListener() {} })
phone.window = phone
for (const file of ['js/db.js', 'js/data.js', 'xinge/js/xinge-post.js', 'xinge/js/xinge-bridge.js']) {
  vm.runInContext(read(file), phone, { filename: file })
}
assert.equal(phone.db.verno, 24)
const tables = Object.keys(schema)
  .filter((k) => k.startsWith('xinge'))
  .sort()
assert.equal(tables.length, 8)
assert.match(schema.xingeLetters, /ownerUid/)
for (const key of ['STREAM_EXPORT_TABLES', 'TOP_LEVEL_BACKUP_KEYS', 'XINGE_TABLES'])
  assert.deepEqual(
    Array.from(phone[key])
      .filter((k) => k.startsWith('xinge'))
      .sort(),
    tables,
  )
const rule = { enabled: true, freq: 1, time: '12:15' }
const monday = new Date(2026, 5, 1, 12, 15).getTime()
assert.equal(phone.Xinge.due(rule, monday - 1), false)
assert.equal(phone.Xinge.due(rule, monday), true)
assert.equal(phone.Xinge.due({ ...rule, last: '2026-06-01' }, monday), false)
assert.equal(phone.Xinge.due({ ...rule, enabled: false }, monday), false)
assert.equal(phone.Xinge.due(rule, monday + 86400000), false)
assert.equal(phone.Xinge.due({ ...rule, freq: 2 }, monday), true)
phone.Xinge.updateBadge(101)
assert.match(phone.Xinge.badgeHTML(), /99\+/)
phone.Xinge.updateBadge(0)
assert.match(phone.Xinge.badgeHTML(), /hidden/)

const letters = [
  {
    id: 2,
    ownerUid: '1',
    papers: [{ body: '甲' }, { body: '乙' }, { body: '丙' }],
    senderName: '旧友',
    favorite: true,
  },
  { id: 4, ownerUid: 2, papers: [{ body: '其他账号' }] },
  { id: 5, papers: [{ body: '未归属' }] },
  { id: 6, ownerUid: 1, status: 'legacy-unknown' },
]
const records = (rows) => ({
  get: async (id) => rows.find((u) => u.id === id),
  toArray: async () => rows,
  where: (k) => ({
    anyOf: (ids) => ({ filter: (test) => records(rows.filter((v) => ids.includes(v[k]) && test(v))) }),
  }),
})
for (const key of tables) phone.db[key] = records(key === 'xingeLetters' ? letters : [])
const user = { type: 'user', id: 1, name: '自己' }
phone.db.characters = records([
  user,
  { id: 2, type: 'user', name: '其他用户' },
  { id: 10, type: 'char', name: '友人', ownerUid: '1', description: '桥边书店' },
  { id: 11, type: 'char', name: '其他角色', ownerUid: 2 },
  { id: 12, type: 'char', name: '删除', deleted: true },
])
phone.db.npcCharacters = records([
  { id: 10, name: '配角', ownerUid: 1 },
  { id: 13, name: '未知' },
])
phone.db.chats = { where: () => ({ equals: () => ({ first: async () => ({ id: 9 }) }) }) }
phone._wechatUid = '1'
phone.WanWanIdentity = { currentUser: async () => user }
phone.TimeWorld = { getNow: () => monday }
phone.WanWanMemory = {
  getMemoryContext: async (chat, char, owner) => {
    assert.deepEqual([chat, char, owner], [9, 10, 1])
    return '风筝'
  },
}
let requests = 0
phone.callAI = async (messages, options) => {
  requests++
  assert.equal(options.ownerUid, 1)
  assert.equal(options.charId, 10)
  assert.match(options.system, /桥边书店/)
  assert.match(options.system, /风筝/)
  return '{"ok":true}'
}
const frame = { isConnected: true, xingeOwner: 1, xingeController: new AbortController() }
const child = vm.createContext({
  URLSearchParams,
  structuredClone,
  AbortSignal,
  AbortController,
  location: { search: '?host=1' },
  parent: phone,
  frameElement: frame,
  matchMedia: () => ({ matches: false }),
})
child.window = child
vm.runInContext(read('xinge/js/xinge-data.js'), child)
const api = child.XGData
const { people, store } = await api.init()
assert.deepEqual(
  Array.from(people, (p) => p.key),
  ['char:10', 'npc:10'],
)
assert.equal(store.diaries.length, 0)
assert.equal(store.letters.length, 1)
assert.equal(store.letters[0].pages.join(''), '甲乙丙')
assert.equal(store.letters[0].favorite, true)
assert.equal(letters[0].xingeVersion, undefined)
assert.equal(api.now(), monday)
assert.equal((await api.ai(people[0], '来信', '三页', true, true)).ok, true)
phone._wechatUid = 2
await assert.rejects(api.ai(people[0], '来信', '三页'), /身份/)
await assert.rejects(api.save(), /身份/)
assert.equal(requests, 1)
console.log('PASS 信格宿主入口、存储和备份、时钟、旧信、角色和记忆隔离、切换身份中止写入')

const cleanup = read('js/wechat.js').match(/function disposePage\(el\) \{[\s\S]*?\n\}/)[0]
const events = []
const el = {
  dispatchEvent: (e) => events.push(e.type),
  remove: () => events.push('removed'),
  replaceWith: () => events.push('replaced'),
  cloneNode: () => ({}),
}
vm.runInNewContext(cleanup + '\ndisposePage(el)', {
  el,
  CustomEvent: class {
    constructor(type) {
      this.type = type
    }
  },
})
assert.deepEqual(events, ['pageDispose', 'removed'])
const sw = vm.createContext({
  URL,
  self: {
    addEventListener() {},
    location: new URL('https://phone.invalid/phone/sw.js'),
    registration: { scope: 'https://phone.invalid/phone/' },
  },
})
vm.runInContext(read('sw.js'), sw)
const req = { method: 'GET', headers: { has: () => false } }
const kind = (path) => sw.cacheKind(req, new URL(path, sw.self.registration.scope))
assert.equal(kind('xinge/js/xinge-data.js'), 'static')
assert.equal(kind('xinge/assets/print/i3.webp'), 'media')
for (const path of [
  'xinge/records.json',
  'api/chat/completions',
  'https://other.invalid/xinge/js/xinge-data.js',
]) {
  assert.equal(kind(path), '')
}
console.log('PASS 登录页释放桌面触摸与信格公共素材缓存范围')
