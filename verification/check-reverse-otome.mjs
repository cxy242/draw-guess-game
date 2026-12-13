import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { grid, patches } from '../reverse-otome-app/js/grid.js'
import * as S from '../reverse-otome-app/js/store.js'
import {
  parseReply,
  parseLedger,
  ask,
  generateSummary,
  snapshot,
  prelude,
  suggestedDate,
  normalizeChatApiUrl,
  testChatApi,
} from '../reverse-otome-app/js/aiBridge.js'
import {
  addTodo,
  capturePromise,
  applyLedgerReply,
  toggleTodo,
} from '../reverse-otome-app/js/memoryLedger.js'
import { normalizeGrid, derivePixelRamp } from '../reverse-otome-app/js/pixelEngine.js'
import { hairs, baseBodyNude, baseUnderwear, expressions } from '../reverse-otome-app/js/baseAssets.js'
import { outfits } from '../reverse-otome-app/js/outfitsData.js'

import {
  art,
  dates,
  souvenirs,
  pets,
  decorations,
  faceNames,
  furniture,
  paletteRoom,
} from '../reverse-otome-app/js/roomData.js'
const root = 'reverse-otome-app/js/'
for (const file of fs.readdirSync(root)) execFileSync(process.execPath, ['--check', root + file])
// Packed art preserves full layer dimensions, repeated rows and transparent patches.
assert.deepEqual(grid(8, 5, 1, '2.3K\n=\n4m'), ['........', '..KKK...', '..KKK...', 'mmmm....', '........'])
assert.deepEqual(patches('72 14 3.KK2.\n73 15 4w'), { 72: [14, '...KK..'], 73: [15, 'wwww'] })
assert.throws(() => grid(4, 1, 0, '5K'))
assert.throws(() => grid(4, 1, 0, '3'))
const html = fs.readFileSync('reverse-otome-app/index.html', 'utf8')
const preloads = new Set(Array.from(html.matchAll(/rel="modulepreload" href="js\/([^"]+)"/g), (m) => m[1]))
for (const file of fs.readdirSync(root)) {
  const src = fs.readFileSync(root + file, 'utf8')
  for (const [, dep] of src.matchAll(/from '\.\/([^']+)'/g))
    assert(preloads.has(dep), 'Preload must match the exact import URL: ' + dep)
}
assert.equal(hairs.length, 4)
assert.equal(outfits.length, 19)
assert.deepEqual(Object.keys(faceNames).sort(), Object.keys(expressions).sort())
assert.equal(pets.length, 5)
for (const k of [...pets, ...decorations]) {
  assert(furniture[k][3])
  for (const suffix of pets.includes(k) ? ['', 'Blink', 'Joy'] : ['']) {
    const grid = art[k + suffix]
    assert(grid.length && grid.length === art[k].length)
    assert(grid.every((row) => row.length === art[k][0].length))
    for (const code of new Set(grid.join('')))
      assert(code === '.' || paletteRoom[code], k + suffix + ' missing ' + code)
  }
}
const grids = [baseBodyNude, baseUnderwear, ...Object.values(expressions)]
for (const h of hairs) {
  assert.equal(h.original, '#896f73')
  grids.push(h.hairBack, h.hairFront)
}
for (const outfit of outfits) {
  assert(outfit.outfitMain)
  for (const [row, [start, data]] of Object.entries(outfit.poseRows || {})) {
    assert(outfit.outfitMain[row] && start >= 0 && start + data.length <= 176)
    assert([...data].every((code) => code === '.' || outfit.palette[code]))
  }
  for (const layer of ['outfitBack', 'outfitMain', 'neckOverlay', 'headAcc']) {
    const grid = outfit[layer]
    if (!grid) continue
    grids.push(grid)
    for (const key of new Set(grid.join('')))
      assert(key === '.' || outfit.palette[key], outfit.id + ' missing ' + key)
  }
}
for (const grid of grids) {
  assert.equal(grid.length, 272)
  assert(grid.every((row) => row.length === 176))
}
assert.deepEqual(normalizeGrid(['A', 'BBBBC'], 4, 3), ['A...', 'BBBB', '....'])
assert.equal(derivePixelRamp('#1aa234', 'eye').w, '#ffffff')

let time = Date.UTC(2030, 3, 15, 12),
  live = true
const values = new Map()
globalThis.localStorage = { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) }
globalThis.window = {
  parent: {
    TimeWorld: { getNow: () => time },
    loadGameApiConfig: async () => ({ key: 'test', url: 'https://example.invalid/v1', model: 'test' }),
    get db() {
      throw Error('外部记忆被读取')
    },
  },
}
// Old V2 saves retain user placements and purchased clothing when the new collection is added.
const old = S.defaults('旧存档')
delete old.room.heldPet
delete old.story
delete old.character.mood
delete old.character.moodNew
delete old.memory.todos
delete old.memory.aiCursor
old.room.placedItems = [{ key: 'cat', x: 28, y: 85, flip: true }]
old.room.unlockedItems = ['cat']
old.character.action = '撸猫'
old.gm.apiConfig.mode = 'mock'
old.gm.apiConfig.apiKey = 'unused-legacy-field'
old.character.unlockedOutfits = outfits.slice(0, 2).map((o) => o.id)
values.set('old', JSON.stringify(old))
const upgraded = S.createStore('old', '旧存档', () => true).get()
assert.equal(upgraded.gm.apiConfig.mode, 'phone')
assert(!Object.hasOwn(upgraded.gm.apiConfig, 'apiKey'))
assert.deepEqual(upgraded.memory.todos, [])
assert.equal(upgraded.memory.aiCursor, 0)
assert.deepEqual(upgraded.room.placedItems, old.room.placedItems)
assert.equal(upgraded.character.action, '抱抱')
assert(snapshot(upgraded).includes('抱着三花猫'))
assert([...pets, ...decorations].every((k) => upgraded.room.unlockedItems.includes(k)))
assert(S.owned(upgraded, outfits[1].id))
assert(outfits.slice(13).every((o) => S.owned(upgraded, o.id) && o.rarity === '赠礼'))
assert(!S.owned(upgraded, outfits[11].id))
assert.equal(upgraded.character.mood, '')
assert.equal(S.affection(upgraded), 0)
const journal = S.createStore('journal', '甲', () => true)
journal.update((x) => {
  S.setMood(x, '  今天挺累的  ')
  assert.equal(x.character.mood, '今天挺累的')
  assert.equal(suggestedDate(x), 2)
  assert.throws(() => S.setMood(x, '啊'.repeat(161)))
  assert.equal(S.checkIn(x, 'mail'), true)
  assert.equal(S.checkIn(x, 'mail'), false)
  assert.equal(S.checkIn(x, 'pairs', 9), true)
  assert.equal(S.checkIn(x, 'pairs', 7), false)
  assert.equal(x.story.best, 7)
  assert.equal(S.affection(x), 3)
  assert.equal(dates.length, 4)
  assert.equal(souvenirs.length, 16)
  for (let i = 0; i < 16; i++) {
    const key = 'token' + i
    assert(!x.room.unlockedItems.includes(key))
    assert.equal(art[key].length, 36)
    assert(art[key].every((row) => row.length === 36 && [...row].every((k) => k === '.' || paletteRoom[k])))
    assert.equal(furniture[key][0], souvenirs[i].name)
    for (let j = 0; j < 2; j++) {
      S.startDate(x, Math.floor(i / 4))
      assert.equal(S.chooseDate(x, Math.floor(i / 2) % 2), null)
      assert.deepEqual(S.chooseDate(x, i % 2), { index: i, fresh: j === 0 })
      assert.throws(() => S.chooseDate(x, 0))
    }
    S.place(x, key)
  }
  assert.equal(x.story.album.length, 16)
  assert.equal(x.memory.entries.length, 16)
  assert.equal(S.affection(x), 83)
  S.startDate(x, 1)
  S.chooseDate(x, 0)
})
const restored = S.createStore('journal', '甲', () => true).get()
assert.equal(restored.story.route, 1)
assert.equal(restored.story.branch, 0)
assert.equal(restored.character.mood, '今天挺累的')
assert.equal(restored.story.album.length, 16)
assert.equal(S.affection(upgraded), 0)
const invalid = structuredClone(restored)
invalid.story.album[0].index = 99
assert.throws(() => journal.restore(JSON.stringify(invalid)))
const blank = S.defaults()
blank.memory.enabled = false
S.startDate(blank, 0)
S.chooseDate(blank, 0)
S.chooseDate(blank, 0)
assert.equal(blank.memory.entries.length, 0)
S.setMood(blank, '我想安静一会儿')
globalThis.fetch = async (_url, opts) => {
  const { messages } = JSON.parse(opts.body)
  assert.match(messages[0].content, /我想安静一会儿/)
  return {
    ok: true,
    json: async () => ({ choices: [{ message: { content: '我们安静坐一会儿。' } }] }),
  }
}
assert.match((await ask(blank, '', '', undefined, true)).text, /安静/)
S.setMood(blank, '')
assert(!prelude(blank, '', []).includes('我想安静'))
assert(!prelude(blank, '', []).includes(souvenirs[0].name))

const store = S.createStore('a', '甲', () => live)
store.update((s) => {
  S.visit(s)
  S.remember(s, '薄荷糖', 3)
  s.room.diaryEntries.push({ text: '私人日记', ts: time })
})
assert.equal(S.createStore('b', '乙', () => true).get().memory.entries.length, 0)
const backup = store.backup()
assert.throws(() => store.restore('{"schemaVersion":2}'))
assert.equal(store.backup(), backup)
store.restore(backup)
live = false
assert.throws(() => store.update((s) => S.bill(s, 'X', 1, 'test')))
live = true
assert.equal(store.get().player.totalSpent, 0)
time += 86400000
store.update(S.visit)
assert.equal(store.get().player.loginDays, 2)
const s = store.get(),
  t = { kind: 'PAY', key: outfits[1].id, price: 68, name: outfits[1].name }
assert.deepEqual(parseReply('好【 PAY ｜ 68 ｜ 温柔灰荷叶 ｜ 试试 】', t), { text: '好', value: '试试' })
for (const wrong of [
  '[PAY|670|温柔灰荷叶|错]',
  '[NOTE|假]',
  '[PAY|68|X|错]',
  '[PAY|68|温柔灰荷叶|一][NOTE|二]',
])
  assert.equal(parseReply(wrong, t).value, null)
assert.equal(parseReply('[NOTE|普通消息]').value, null)
s.chat.messages.push({ role: 'user', text: '买给我', task: t, id: 'one', ts: time })
s.gm.apiConfig.mode = 'phone'
globalThis.fetch = async (url, opts) => {
  assert.equal(url.href, 'https://example.invalid/v1/chat/completions')
  assert.match(opts.body, /薄荷糖/)
  assert.doesNotMatch(opts.body, /私人日记/)
  assert.match(opts.body, /玩家档案信息/)
  return {
    ok: true,
    json: async () => ({ choices: [{ message: { content: '好的[PAY|68|温柔灰荷叶|给你]' } }] }),
  }
}
const captured = structuredClone(s)
S.setMood(captured, '很想念凌晨的星星')
const original = globalThis.fetch
for (const mode of ['api', 'phone']) {
  captured.gm.apiConfig = {
    ...captured.gm.apiConfig,
    mode,
    baseUrl: 'https://example.invalid/v1',
    model: 'test',
  }
  globalThis.fetch = async (url, opts) => {
    const { messages } = JSON.parse(opts.body)
    assert.equal(messages[0].role, 'system')
    assert.match(messages[0].content, /^这是反转乙游/)
    assert.match(messages[0].content, /用户是乙游中的可攻略角色/)
    assert.match(messages[0].content, /很想念凌晨的星星/)
    assert.match(messages.at(-1).content, /没有操作卡/)
    assert.doesNotMatch(messages.at(-1).content, /PAY/)
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '我在。[PAY|68|温柔灰荷叶|误触]' } }] }),
    }
  }
  const reaction = await ask(captured, '玩家档案信息', 'test', undefined, true)
  assert.equal(reaction.text, '我在。')
  assert.equal(reaction.value, null)
}
globalThis.fetch = original

const gameConfig = window.parent.loadGameApiConfig
window.parent.loadGameApiConfig = async () => ({})
await assert.rejects(() => ask(s, '', ''), /请先配置游戏专属 API 或小手机主 API/)
window.parent.loadApiConfig = async () => ({
  primary: { url: 'https://example.invalid/main/v1/', key: 'test-primary', model: 'primary-model' },
})
window.parent.runTrackedChatCompletion = async (cfg, body, label) => {
  assert.equal(label, '心动逆位 · 连接测试')
  assert.equal(cfg.url, 'https://example.invalid/main/v1')
  assert.equal(body.model, 'primary-model')
  assert.equal(body.messages.length, 1)
  return { choices: [{ message: { content: '连接成功' } }] }
}
assert.equal(await testChatApi(s.gm.apiConfig, ''), '连接成功')
window.parent.loadGameApiConfig = gameConfig
assert.equal(await testChatApi({ mode: 'primary' }, ''), '连接成功')
window.parent.runTrackedChatCompletion = async (cfg) => {
  assert.equal(cfg.model, 'test')
  throw Object.assign(Error('Invalid key: fixture-secret'), { status: 401 })
}
await assert.rejects(() => ask(s, '', ''), { message: 'API 请求失败（HTTP 401），请检查配置或重试' })
delete window.parent.runTrackedChatCompletion
delete window.parent.loadApiConfig
assert.equal(normalizeChatApiUrl('https://example.invalid/v1/chat/completions/').pathname, '/v1/chat/completions')
assert.throws(() => normalizeChatApiUrl('https://user:secret@example.invalid/v1'))

const answer = await ask(s, '玩家档案信息', '')
assert.equal(answer.value, '给你')
assert(S.settle(s, 'one', answer.value))
assert(!S.settle(s, 'one', answer.value))
assert.equal(s.player.totalSpent, 68)
assert(S.owned(s, t.key))
s.gm.forceNextResult = 'off'
S.pull(s, 1, () => 0.99)
assert(s.results[0].off)
assert(s.player.gachaStats.guaranteedUp)
assert.equal(s.gm.forceNextResult, 'none')
s.gm.hardPity = 1
S.pull(s, 1, () => 0.99)
assert.equal(s.results[0].key, s.gm.currentUpOutfitId)
S.pull(s, 10, () => 0.99)
assert.equal(s.results.length, 10)
assert.equal(s.player.totalSpent, 306)
assert(s.player.wishCoins > 0)
const ticket = { id: 'roll', task: { kind: 'GACHA', count: 10 } }
s.chat.messages.push(ticket)
assert(S.settle(s, ticket.id))
const rolled = JSON.stringify(s)
assert(!S.settle(s, ticket.id))
assert.equal(JSON.stringify(s), rolled)
assert.equal(s.player.totalSpent, 504)
s.memory.entries.forEach((e) => (e.status = 'archived'))
assert.equal(S.recall(s.memory, '薄荷糖').length, 0)
console.log(
  'PASS 反转乙游心情与身份、约会收藏、每日奖励、素材、独立存档、记忆召回、单轮指令、重复确认、保底与账单',
)

// Promises and completion evidence belong to the pair's otome save.
const partnerStore = S.createStore('otome:ledger-pair', '小祈', () => true)
const otherStore = S.createStore('otome:ledger-other', '舟舟', () => true)
const practicePromise = { id: 'practice-promise', ts: time, role: 'assistant', text: '明晚8点我会练琴。' }
partnerStore.update((state) => {
  state.chat.messages.push(practicePromise)
  assert(capturePromise(state.memory.todos, { title: '练琴', quote: '明晚8点我会练琴' }, practicePromise))
  assert.equal(
    capturePromise(state.memory.todos, { title: '练琴', quote: '明晚8点我会练琴' }, practicePromise),
    false,
  )
  state.gm.apiConfig.mode = 'phone'
  state.chat.messages.push({ id: 'practice-question', ts: time, role: 'user', text: '琴有练吗？' })
})
const item = partnerStore.get().memory.todos[0]
assert.equal(new Date(item.dueAt).getHours(), 20)
assert.equal(item.actor, 'assistant')
assert.deepEqual(otherStore.get().memory.todos, [])
const offer = { id: item.id, status: 'done', evidence: '我练完琴了' }
for (const text of ['如果我练完琴了就告诉你', '我还没练完琴', '我准备练完琴了', '我说“我练完琴了”是在举例']) {
  const draft = structuredClone(partnerStore.get())
  const reply = { id: 'fake-reply', ts: time, role: 'assistant', text }
  applyLedgerReply(
    draft.memory.todos,
    [item],
    null,
    reply,
    [],
    [{ ...offer, evidence: text.includes(offer.evidence) ? offer.evidence : text }],
  )
  assert.equal(draft.memory.todos[0].status, 'pending')
}
assert.equal(parseLedger('先等一下。<otome-ledger>不完整元数据').text, '先等一下。')
const ledgerApi = globalThis.fetch
globalThis.fetch = async (_url, opts) => {
  const { messages } = JSON.parse(opts.body)
  assert.match(messages[0].content, /活人感世界书/)
  assert.match(messages[0].content, /破限世界书/)
  assert.match(messages[0].content, /练琴/)
  assert.match(messages[0].content, new RegExp(item.id))
  return {
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content:
              '我练完琴了。<otome-ledger>' +
              JSON.stringify({ unfinishedUpdates: [offer] }) +
              '</otome-ledger>',
          },
        },
      ],
    }),
  }
}
const generated = await ask(partnerStore.get(), '', '', undefined)
assert.equal(generated.text, '我练完琴了。')
assert.equal(partnerStore.get().memory.todos[0].status, 'pending')
partnerStore.update((state) => {
  const reply = { id: 'practice-finished', ts: time, text: generated.text, role: 'assistant' }
  state.chat.messages.push(reply)
  assert.deepEqual(
    applyLedgerReply(state.memory.todos, generated.offered, null, reply, [], generated.updates),
    ['练琴'],
  )
})
const stored = S.createStore('otome:ledger-pair', '小祈', () => true)
assert.equal(stored.get().memory.todos[0].completion.messageId, 'practice-finished')
stored.update((state) => {
  toggleTodo(state.memory.todos[0], time)
  const reply = { id: 'stale', ts: time, text: generated.text, role: 'assistant' }
  assert.deepEqual(
    applyLedgerReply(state.memory.todos, generated.offered, null, reply, [], generated.updates),
    [],
  )
  assert.equal(state.memory.todos[0].status, 'pending')
})
globalThis.fetch = async (_url, opts) => {
  const { messages } = JSON.parse(opts.body)
  assert.match(messages[0].content, /档案整理员/)
  assert.doesNotMatch(messages[1].content, /外部记忆/)
  return {
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              memories: [
                { text: '小祈答应晚上练琴。', layer: 2, sourceIds: ['practice-promise'] },
                { text: '无效来源', sourceIds: ['outside'] },
              ],
              pendingItems: [],
            }),
          },
        },
      ],
    }),
  }
}
const recap = await generateSummary(stored.get(), [practicePromise], '')
assert.equal(recap.memories.length, 1)
assert.deepEqual(recap.memories[0].ids, ['practice-promise'])
globalThis.fetch = ledgerApi
console.log('PASS 乙游世界书、独立总结与待办归属、原文完成、误报拒绝及重开保护')
