import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const read = (path) => readFileSync(path, 'utf8')
for (const [file, type] of [
  ['wechat', 'chat'],
  ['miss-you', 'story'],
  ['ensemble', 'ensemble'],
]) {
  assert.ok(read('js/' + file + '.js').includes("XingePost?.observe('" + type + "'"))
}
const at = (day) => new Date(day + 'T10:00:00').getTime()
let clock = at('2026-06-08')
const base = {
  actor: 'char:7',
  key: 'test',
  enabled: true,
  time: '10:00',
  start: '2026-06-01',
  freq: 3,
  days: 2,
  topic: 'mixed',
}
let config = { ownerUid: 1, settings: { rules: [{ ...base }], inspired: ['char:7'] } }
const box = []
const dialogue = [
  { id: 1, role: 'user', content: '原话', createdAt: at('2026-06-01') - 600 },
  { id: 2, role: 'assistant', content: '已撤回', recalled: true, createdAt: at('2026-06-01') - 400 },
  { id: 3, role: 'assistant', content: '其他账号', ownerUid: 2, createdAt: at('2026-06-01') - 200 },
  { id: 4, role: 'user', content: '新话题', createdAt: at('2026-06-05') },
  { id: 5, role: 'assistant', content: '重要回复', createdAt: clock },
]
const records = (rows) => ({
  get: async (id) => rows.find((r) => r.id === id),
  where: () => records(rows),
  anyOf: () => records(rows),
  between: () => records(rows),
  reverse: () => records([...rows].reverse()),
  filter: (fn) => records(rows.filter(fn)),
  limit: (n) => records(rows.slice(0, n)),
  toArray: async () => structuredClone(rows),
})
const db = {
  xingeLetters: { add: async (r) => box.push(r) },
  xingeSettings: {
    get: async () => structuredClone(config),
    put: async (row) => {
      config = structuredClone(row)
    },
  },
  chats: records([{ id: 11, ownerUid: '1', charId: 7 }]),
  messages: records(dialogue),
  transaction: async (...args) => args.at(-1)(),
}
const context = vm.createContext({
  console,
  db,
  navigator: { onLine: true },
  Event: class {},
  structuredClone,
  document: { hidden: false, dispatchEvent() {} },
  localStorage: { getItem: () => '1' },
  _wechatUid: 1,
  WanWanIdentity: { currentUser: async () => ({ id: 1 }) },
  WanWanRuntime: { serialize: async (k, fn) => fn() },
  TimeWorld: { getNow: () => clock },
})
context.window = context
vm.runInContext(read('xinge/js/xinge-post.js'), context)
const post = context.XingePost
for (const [r, day] of [
  [{ freq: 0, last: '2024-02-28' }, '2024-02-29'],
  [{ freq: 2, last: '2025-12-01' }, '2026-01-01'],
  [{ freq: 1, last: '2026-06-01' }, '2026-06-08'],
  [{ freq: 3, last: '2026-03-07' }, '2026-03-09'],
])
  assert.equal(post.nextSlot({ ...base, ...r }, clock), at(day))
assert.equal(post.due({ ...base, days: 0 }, clock), false)
assert.equal(post.due({ ...base, last: '2026-06-08' }, clock), false)
let decisions = 0
const opts = {
  active: () => true,
  worker: () => true,
  find: () => ({ kind: 'char', id: 7, key: 'char:7' }),
  decide: async (p, lines) => {
    decisions++
    return { shouldWrite: true, line: JSON.parse(lines).length, reason: '缘由' }
  },
  write: async (actor, source) => ({ actor, prompt: source.prompt, at: source.at }),
  delivered() {},
  failed() {
    throw Error('unexpected failure')
  },
}
context.navigator.onLine = false
await post.process(1, opts)
assert.equal(box.length, 0)
context.navigator.onLine = true
config.settings.lock = 'locked'
await post.process(1, opts)
assert.equal(box.length, 0)
config.settings.lock = ''
await post.process(1, opts)
assert.deepEqual(
  box.map((m) => m.at),
  ['01', '03', '05', '07'].map((d) => at('2026-06-' + d)),
)
for (const [i, m] of box.entries()) {
  assert.equal(m.ownerUid, 1)
  assert.equal(m.prompt.includes('原话'), i < 3)
  assert.equal(m.prompt.includes('新话题'), i === 2)
  assert.doesNotMatch(m.prompt, /已撤回|其他账号|重要回复/)
}
await post.process(1, opts)
assert.equal(box.length, 4)
await post.observe('chat', 1, 7, 5)
await post.observe('chat', 1, 7, 5)
assert.equal(config.post.queue.length, 1)
assert.doesNotMatch(JSON.stringify(config.post), /原话|重要回复/)
await post.process(1, opts)
assert.equal(decisions, 1)
assert.equal(box.length, 5)
assert.match(box.at(-1).prompt, /重要回复/)
await post.observe('chat', 1, 7, 5)
assert.equal(config.post.queue.length, 0)
clock = at('2026-06-09')
let errors = 0
await post.process(1, {
  ...opts,
  write: async () => {
    throw Error('failed')
  },
  failed() {
    errors++
  },
})
assert.equal(errors, 1)
assert.equal(config.settings.rules[0].last, '2026-06-07')
assert.equal(post.pending(config, clock), false)
await post.retry(1)
assert.equal(post.pending(config, clock), true)
await post.process(1, {
  ...opts,
  write: async () => {
    config.settings.deny = ['char:7']
    return {}
  },
})
assert.equal(box.length, 5)
config.settings.deny = []
await post.process(1, {
  ...opts,
  write: async () => {
    context._wechatUid = 2
    return {}
  },
})
assert.equal(box.length, 5)
context._wechatUid = 1
await post.process(1, opts)
assert.equal(box.length, 6)
console.log('PASS 信格按日补寄、剧情与私聊接线、自由取材、时点隔离、去重、锁定、撤权、切号与失败重试')
