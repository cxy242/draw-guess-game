import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const at = Date.parse('2026-11-29T12:30:00+08:00'),
  data = {
    characters: [
      { id: 11, type: 'user', name: '月汐' },
      { id: 2, type: 'char', ownerUid: '11', name: '阿月' },
      { id: 7, type: 'char', ownerUid: '11', name: '小北' },
      { id: 9, type: 'char', ownerUid: '22', name: '秘密' },
    ],
    config: [],
    memories: [],
    memoryRuns: [],
    messages: [],
    groupChats: [],
    groupMessages: [],
    offlineChats: [],
    chats: [{ id: 1, ownerUid: 11, charId: 2 }],
  },
  db = {};
for (const table of Object.keys(data))
  db[table] = {
    toArray: async () => structuredClone(data[table]),
    get: async (id) => structuredClone(data[table].find((r) => (table === 'config' ? r.key : r.id) === id)),
    put: async (row) => {
      const k = table === 'config' ? 'key' : 'id',
        i = data[table].findIndex((r) => r[k] === row[k]);
      if (i < 0) data[table].push(structuredClone(row));
      else data[table][i] = structuredClone(row);
    },
    update: async (id, p) =>
      Object.assign(
        data[table].find((r) => r.id === id),
        p,
      ),
  };
db.transaction = async (...args) => args.at(-1)();
const root = {
  db,
  _wechatUid: '11',
  TimeWorld: { getNow: () => at },
  WanWanRuntime: { now: () => at },
  document: new EventTarget(),
};
const ctx = { window: root, console, Intl, Date, AbortController };
for (const file of ['memory-chronology', 'ensemble-scene', 'memory-journal', 'x-post-composition'])
  vm.runInNewContext(fs.readFileSync('js/' + file + '.js', 'utf8'), ctx);
const J = root.MemoryJournal,
  X = root.XPostComposition;
assert.equal(J.clockOf('明天上午9点见面'), 540);
assert.equal(J.clockOf('明天10:30一起练琴'), 630);
assert.equal(J.clockOf('后天下午两点三十分'), 870);
assert.equal(J.clockOf('9点还是10点'), null);
assert.ok(J.extract('【未完成的悬念】2026年12月1日带书给小北。')[0].startsWith('2026'));
assert.equal(J.withoutPending('【事件】约好读书。【未完成事项】明天带书。'), '【事件】约好读书。');
const source = [{ id: 1, content: '明天上午9点把琴谱交给小北。', createdAt: at, speakerName: '阿月' }];
const pending = { title: '交琴谱', sourceIndex: 0, quote: source[0].content, status: 'pending' };
assert.ok(J.hasGroundedPending({ pendingItems: [pending] }, source));
assert.ok(!J.hasGroundedPending({ pendingItems: [{ ...pending, quote: '伪造' }] }, source));
data.memoryRuns.push(
  {
    id: 1,
    ownerUid: 11,
    charId: 2,
    status: 'success',
    sourceType: 'ensemble',
    sourceSessionId: 'group',
    sourceRecords: source,
    pendingItems: [pending],
    originalText: '原始琴谱约定',
  },
  {
    id: 2,
    ownerUid: '11',
    charId: 7,
    status: 'success',
    sourceType: 'ensemble',
    sourceSessionId: 'group',
    sourceRecords: source,
    pendingItems: [pending],
  },
  {
    id: 3,
    ownerUid: 22,
    charId: 9,
    status: 'success',
    sourceRecords: source,
    pendingItems: [{ ...pending, title: '秘密事项' }],
  },
);
let state = await J.sync('11');
assert.equal(state.items.length, 1);
assert.equal(state.items[0].dueDay, '2026-11-30');
assert.deepEqual([...state.items[0].actorIds], [2, 7]);
assert.equal(state.items[0].dueMinutes, 540);
const id = state.items[0].id,
  msgs = [{ role: 'user', content: '琴谱交了吗？' }];
const opts = await J.prepare(db, msgs, { charId: 2, relationshipScene: 'story' });
assert.ok(opts.system.includes('交琴谱'));
const bad =
  '<unfinished-updates>' +
  JSON.stringify([{ id, status: 'done', evidence: '准备把琴谱交给小北。' }]) +
  '</unfinished-updates>';
assert.ok(!(await J.capture('准备把琴谱交给小北。' + bad, opts)).includes('unfinished-updates'));
assert.equal((await J.flush('11')).items[0].status, 'pending');
const proof = '我已经把琴谱亲手交给小北了。';
const cleaned = await J.capture(
  JSON.stringify({ reply: proof, unfinishedUpdates: [{ id, status: 'done', evidence: proof }] }),
  opts,
);
assert.equal(JSON.parse(cleaned).reply, proof);
assert.ok(!cleaned.includes('unfinishedUpdates'));
assert.equal((await J.flush('11')).items[0].status, 'pending', 'no proof saved means no completion');
data.offlineChats.push({
  id: 1,
  ownerUid: '22',
  charId: 2,
  role: 'assistant',
  mode: 'offline',
  content: proof,
  createdAt: at,
});
assert.equal((await J.flush('11')).items[0].status, 'pending', 'other account cannot complete');
data.offlineChats.push({
  id: 2,
  ownerUid: '11',
  charId: 2,
  role: 'assistant',
  mode: 'offline',
  content: proof,
  createdAt: at,
});
state = await J.flush('11');
assert.equal(state.items[0].status, 'done');
assert.equal(state.items[0].completion.id, 2);
await J.sync('11');
assert.equal((await J.read('11')).items[0].status, 'done', 're-reading legacy source must not reopen done task');
await J.toggle('11', id);
const privateOpts = await J.prepare(db, msgs, { charId: 2 });
await J.capture(
  JSON.stringify({
    thought: proof,
    reply: '我还有别的事情。',
    unfinishedUpdates: [{ id, status: 'done', evidence: proof }],
  }),
  privateOpts,
);
assert.equal(
  (await J.flush('11')).items[0].status,
  'pending',
  'private thought is not visible completion evidence',
);
const edited = await J.prepare(db, msgs, { charId: 2 });
const newer = '这次已经把琴谱送到了小北手里。';
await J.capture(
  JSON.stringify({ reply: newer, unfinishedUpdates: [{ id, status: 'done', evidence: newer }] }),
  edited,
);
assert.equal((await J.flush('11')).items[0].status, 'pending');
data.offlineChats[1].content = newer;
assert.equal(
  (await J.flush('11')).items[0].status,
  'done',
  'saved regeneration of same message must be recognized',
);
root._wechatUid = '22';
await assert.rejects(J.sync('11'), /切换/);
root._wechatUid = '11';
for (const ratio of [0, 0.25, 0.5]) {
  let carry = 0,
    total = 0;
  for (let i = 0; i < 4; i++) {
    const a = X.allocation(ratio, carry);
    total += a.userCount;
    carry = a.carry;
    assert.equal(a.userCount + a.otherCount, 5);
  }
  assert.equal(total, 20 * ratio);
}
const chars = [data.characters[1], { id: '02', type: 'char', ownerUid: '11', name: '同号角色' }],
  p = X.plan(chars, 0, {}, at);
assert.equal(new Set(p.rows.map((r) => r.slot)).size, 5);
assert.equal(new Set(p.rows.map((r) => r.theme)).size, 5);
const posts = p.rows.map((r, i) => ({
  ...r,
  eventKey: 'topic' + i,
  content: [
    '今天修好了一只木质鸟笼。',
    '午后去河堤看了云，风很大。',
    '这本书的问题没有标准答案。',
    '老同学寄来的明信片印着雪山。',
    '试着给阳台的绿萝换了盆土。',
  ][i],
  comments: [],
}));
assert.equal(X.validate({ posts }, p, data.characters[0]).length, 5);
const fail = (change, pattern) => {
  const rows = structuredClone(posts);
  change(rows);
  assert.throws(() => X.validate({ posts: rows }, p, data.characters[0]), pattern);
};
fail((r) => (r[1].content = '接上文，我接着收拾鸟笼。'), /连续/);
fail((r) => (r[1].content = r[0].content), /重复/);
fail((r) => (r[0].content = '今天又给月汐送早餐了。'), /用户/);
fail((r) => (r[0].comments = [{ text: '你又给主人送东西？' }]), /用户/);
fail((r) => (r[1].userRelated = true), /比例/);
fail((r) => (r[1].speakerId = 2), /身份/);
console.log(
  'PASS 事项来源/时间/跨场景完成/未保存与心声拒绝/账号隔离；X整数比例跨批平衡/五个独立计划/身份、比例、重复与用户泄露校验',
);

const seedTodo = async (index, title, quote, extra = {}) => {
  data.memoryRuns.push({
    id: index,
    ownerUid: '11',
    charId: 2,
    status: 'success',
    sourceRecords: [
      {
        id: index * 10,
        role: 'assistant',
        content: quote,
        createdAt: at - 5000,
        journalPublic: extra.public === true,
      },
    ],
    pendingItems: [{ title, quote, sourceIndex: 0, status: 'pending' }],
    ...extra,
  });
  return (await J.sync('11')).items.find((item) => item.title === title);
};
const task = await seedTodo(20, '练琴', '今天会练琴。');
const taskOpts = await J.prepare(db, [{ role: 'user', content: '琴练完了吗' }], {
  relationshipScene: 'chat',
  shiliChatId: 1,
  charId: '2',
});
assert(taskOpts.system.includes(task.id), 'imported number/string ID should resolve without crossing accounts');
const notice = '我已经练完琴了。';
const envelope = JSON.stringify({
  reply: notice,
  unfinishedUpdates: [{ id: task.id, status: 'done', evidence: notice }],
});
assert.equal(
  JSON.parse(await J.capture('\x60\x60\x60json\n' + envelope + '\n\x60\x60\x60', taskOpts)).reply,
  notice,
);
data.chats.push({ id: 2, ownerUid: '22', charId: 2 }, { id: 3, ownerUid: '11', charId: 2 });
data.messages.push(
  { id: 20, chatId: 2, role: 'assistant', content: notice, createdAt: at },
  { id: 21, chatId: 3, role: 'assistant', content: notice, createdAt: at },
);
assert.equal(
  (await J.flush('11')).items.find((item) => item.id === task.id).status,
  'pending',
  'a model mark must wait for its own conversation',
);
data.messages.push({ id: 22, chatId: 1, role: 'assistant', content: notice, createdAt: at });
assert.equal((await J.flush('11')).items.find((item) => item.id === task.id).completion.id, 22);
await J.toggle('11', task.id);
assert.equal(await J.reconcile('11'), 0, 'checking old evidence cannot undo a manual reopen');

const local = await seedTodo(21, '整理房间', '我一会会整理房间。');
for (const [i, content] of ['我准备整理完房间。', '你已经整理完房间了？', '我还没整理完房间。'].entries()) {
  const row = { id: 30 + i, chatId: 1, role: 'assistant', content, createdAt: at };
  data.messages.push(row);
  await J.observe('messages', row, '11');
  assert.equal((await J.read('11')).items.find((item) => item.id === local.id).status, 'pending', content);
}
const settled = { id: 33, chatId: 1, role: 'assistant', content: '刚刚我整理完房间了。', createdAt: at };
data.messages.push(settled);
await J.observe('messages', settled, '11');
assert.equal((await J.read('11')).items.find((item) => item.id === local.id).completion.quote, settled.content);

const simple = await seedTodo(25, '关灯', '今晚记得关灯。');
const activeLight = { id: 80, chatId: 1, role: 'assistant', content: '我已经在试着关灯了。', createdAt: at };
data.messages.push(activeLight);
await J.observe('messages', activeLight, '11');
assert.equal((await J.read('11')).items.find((item) => item.id === simple.id).status, 'pending');
const offLight = { ...activeLight, id: 81, content: '我已经关灯了。' };
data.messages.push(offLight);
await J.observe('messages', offLight, '11');
assert.equal((await J.read('11')).items.find((item) => item.id === simple.id).completion.id, 81);

const meet = await seedTodo(22, '整理琴架', '我会整理琴架。', {
  sourceType: 'ensemble',
  sourceSessionId: 'archive-test',
  originalEnsembleSession: 'session-a',
  public: true,
});
const context = await J.prepare(db, [], {
  relationshipScene: 'ensemble',
  memoryJournalSessionId: 'session-a',
  shiliActorIds: [2, 7],
});
assert(context.system.includes(meet.id));
assert(!context.system.includes('整理房间'), 'private chat info cannot be injected in the shared scene');
const ensembleQuote = '我整理完琴架了。';
const lines = (kind, privacy = {}) => [
  { speakerId: 2, name: '阿月', lines: [{ kind, text: ensembleQuote, ...privacy }] },
];
const toRow = (id, turns, sessionId = 'session-a') => ({
  id,
  chatId: 0,
  ownerUid: 11,
  charId: 2,
  presentCharIds: [2, 7],
  mode: 'ensemble',
  memoryJournalScene: 'meet',
  ensembleDraft: true,
  sessionId,
  role: 'assistant',
  content: root.EnsembleScene.serialize(turns),
  sceneTurns: turns,
  createdAt: at,
});
const q = JSON.stringify({
  turns: lines('speech'),
  unfinishedUpdates: [{ id: meet.id, status: 'done', evidence: ensembleQuote }],
});
await J.capture(q, context);
data.offlineChats.push(
  toRow(40, lines('thought')),
  toRow(41, lines('speech', { privateTo: [] })),
  toRow(42, lines('speech'), 'session-b'),
);
assert.equal((await J.flush('11')).items.find((item) => item.id === meet.id).status, 'pending');
data.offlineChats.push(toRow(43, lines('speech')));
assert.equal(
  (await J.flush('11')).items.find((item) => item.id === meet.id).completion.id,
  43,
  'a saved draft from the correct public scene can close its item before archival',
);

const groupTask = await seedTodo(23, '送车票', '会送车票。', { groupId: 1, public: true });
data.groupChats.push({ id: 1, ownerUid: 11, members: [11, 2, 7] }, { id: 2, ownerUid: 22, members: [22, 2] });
const groupOpts = await J.prepare(db, [], { relationshipScene: 'group', shiliGroupId: 1, shiliActorIds: [2, 7] });
assert(groupOpts.system.includes(groupTask.id));
assert(!groupOpts.system.includes('整理琴架'));
const groupQuote = '我已经把车票交给小北了。';
const groupReply = {
  script: [
    { type: 'thought_chain', message: '私密心声' },
    { type: 'text', name: '阿月', message: groupQuote },
  ],
  unfinishedUpdates: [{ id: groupTask.id, status: 'done', evidence: groupQuote }],
};
await J.capture(JSON.stringify(groupReply), groupOpts);
data.groupMessages.push(
  { id: 8, groupId: 2, senderId: 2, role: 'assistant', content: groupQuote, createdAt: at },
  { id: 9, groupId: 1, senderId: 7, role: 'assistant', content: groupQuote, createdAt: at },
);
assert.equal((await J.flush('11')).items.find((item) => item.id === groupTask.id).status, 'pending');
data.groupMessages.push({
  id: 10,
  groupId: 1,
  senderId: 2,
  role: 'assistant',
  content: groupQuote,
  createdAt: at,
});
assert.equal(
  (await J.flush('11')).items.find((item) => item.id === groupTask.id).completion.table,
  'groupMessages',
);

const previous = await seedTodo(24, '写回信', '会写回信。');
data.offlineChats.push({
  id: 70,
  ownerUid: '11',
  charId: 2,
  mode: 'meet',
  chatId: 1,
  role: 'assistant',
  content: '我写完回信了。',
  createdAt: at,
});
assert.equal((await J.read('11')).items.find((item) => item.id === previous.id).status, 'pending');
assert.equal(await J.reconcile('11'), 1);
assert.equal((await J.read('11')).items.find((item) => item.id === previous.id).completion.id, 70);
assert.equal(await J.reconcile('11'), 0);
console.log('PASS 总记忆库实际保存、漏发完成标记、私聊与群聊隔离、未归档群像、旧记录补核对和手动重开');
