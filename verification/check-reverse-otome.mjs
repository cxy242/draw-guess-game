import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import * as S from '../reverse-otome-app/js/store.js'
import { parseReply, ask } from '../reverse-otome-app/js/aiBridge.js'
import { normalizeGrid, derivePixelRamp } from '../reverse-otome-app/js/pixelEngine.js'
import { hairs, baseBodyNude, baseUnderwear, expressions } from '../reverse-otome-app/js/baseAssets.js'
import { outfits } from '../reverse-otome-app/js/outfitsData.js'

const root = 'reverse-otome-app/js/'
for (const file of fs.readdirSync(root)) execFileSync(process.execPath, ['--check', root + file])
assert.equal(hairs.length, 4)
assert.equal(outfits.length, 13)
const grids = [baseBodyNude, baseUnderwear, ...Object.values(expressions)]
for (const h of hairs) {
  assert.equal(h.original, '#896f73')
  grids.push(h.hairBack, h.hairFront)
}
for (const outfit of outfits) {
  assert(outfit.outfitMain)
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
s.memory.entries.forEach((e) => (e.status = 'archived'))
assert.equal(S.recall(s.memory, '薄荷糖').length, 0)
console.log('PASS 反转乙游素材、独立存档、记忆召回、单轮指令、重复确认、保底与账单')
