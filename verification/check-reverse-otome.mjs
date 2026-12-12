import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import * as S from '../reverse-otome-app/js/store.js'
import { parseReply, ask, snapshot } from '../reverse-otome-app/js/aiBridge.js'
import { normalizeGrid, derivePixelRamp } from '../reverse-otome-app/js/pixelEngine.js'
import { hairs, baseBodyNude, baseUnderwear, expressions } from '../reverse-otome-app/js/baseAssets.js'
import { outfits } from '../reverse-otome-app/js/outfitsData.js'

import {
  art,
  pets,
  decorations,
  faceNames,
  furniture,
  paletteRoom,
} from '../reverse-otome-app/js/roomData.js'
const root = 'reverse-otome-app/js/'
for (const file of fs.readdirSync(root)) execFileSync(process.execPath, ['--check', root + file])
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
old.room.placedItems = [{ key: 'cat', x: 28, y: 85, flip: true }]
old.room.unlockedItems = ['cat']
old.character.action = '撸猫'
old.character.unlockedOutfits = outfits.slice(0, 2).map((o) => o.id)
values.set('old', JSON.stringify(old))
const upgraded = S.createStore('old', '旧存档', () => true).get()
assert.deepEqual(upgraded.room.placedItems, old.room.placedItems)
assert.equal(upgraded.character.action, '抱抱')
assert(snapshot(upgraded).includes('抱着三花猫'))
assert([...pets, ...decorations].every((k) => upgraded.room.unlockedItems.includes(k)))
assert(S.owned(upgraded, outfits[1].id))
assert(outfits.slice(13).every((o) => S.owned(upgraded, o.id) && o.rarity === '赠礼'))
assert(!S.owned(upgraded, outfits[11].id))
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
const ticket = { id: 'roll', task: { kind: 'GACHA', count: 10 } }
s.chat.messages.push(ticket)
assert(S.settle(s, ticket.id))
const rolled = JSON.stringify(s)
assert(!S.settle(s, ticket.id))
assert.equal(JSON.stringify(s), rolled)
assert.equal(s.player.totalSpent, 504)
s.memory.entries.forEach((e) => (e.status = 'archived'))
assert.equal(S.recall(s.memory, '薄荷糖').length, 0)
console.log('PASS 反转乙游素材、独立存档、记忆召回、单轮指令、重复确认、保底与账单')
