/* Account-scoped unfinished ledger and forgotten shelf. Completion rides a saved story reply. */
(function (root) {
  'use strict';
  const S = (x) => String(x ?? ''),
    esc = (x) =>
      S(x).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      ),
    now = () => root.TimeWorld?.getNow?.() ?? Date.now();
  const key = (u) => 'memory-journal:' + S(u),
    pendingKey = (u) => key(u) + ':pending',
    active = (u) => {
      if (S(root._wechatUid) !== S(u)) throw Error('微信账号已切换');
    };
  const norm = (t) =>
    S(t)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s\p{P}\p{S}]+/gu, '');
  const hash = (t) =>
    root.RelationshipKnowledge?.hash(S(t)) ||
    Array.from(S(t))
      .reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
      .toString(16);
  const heading = /【(?:未完成的悬念|未完成的事情|未完成事项|待办事项)】\s*([\s\S]*?)(?=【[^】]+】|$)/g;
  function extract(text) {
    return [...S(text).matchAll(new RegExp(heading))]
      .flatMap((m) =>
        m[1]
          .split(/\n|；/)
          .map((t) => t.replace(/^\s*(?:[-•]\s*|\d+[.、）)]\s*)/, '').trim())
          .filter((t) => t && !/^(无|暂无|未提及|无待办|已全部完成|没有未完成事项)[。！!\s]*$/.test(t)),
      )
      .slice(0, 40);
  }
  function hasGroundedPending(parsed, source) {
    return (
      Array.isArray(parsed?.pendingItems) &&
      parsed.pendingItems.some(
        (p) =>
          p &&
          S(p.title).trim() &&
          Number.isInteger(p.sourceIndex) &&
          S(p.quote).trim().length >= 2 &&
          S(source?.[p.sourceIndex]?.content).includes(S(p.quote)),
      )
    );
  }
  function withoutPending(text) {
    return S(text).replace(new RegExp(heading), '').trim();
  }
  let queue = Promise.resolve();
  const serial = (fn) => {
    const t = queue.catch(() => {}).then(fn);
    queue = t;
    return t;
  };
  const read = async (u) => (await root.db.config.get(key(u)))?.value || { items: [], seen: {} };
  const owned = async (table, u) => ((await table?.toArray()) || []).filter((r) => S(r.ownerUid) === S(u));
  const stamp = (x) => root.MemoryChronology?.stamp(x) ?? null;
  const date = (t) => root.MemoryChronology?.date(t) || '时间未知';
  function clockOf(text) {
    const number = (x) => {
      if (/^\d+$/.test(x)) return Number(x);
      const n = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
      if (x === '十') return 10;
      if (x.includes('十')) {
        const [a, b] = x.split('十');
        return (a ? n[a] : 1) * 10 + (b ? n[b] : 0);
      }
      return n[x];
    };
    const times = [];
    for (const m of S(text).matchAll(
      /(上午|下午|晚上|中午|凌晨|早上)?\s*(\d{1,2}|[一二两三四五六七八九十]{1,3})[:：点时]\s*(\d{1,2}|[一二两三四五六七八九十]{1,3})?(?:分)?/g,
    )) {
      let h = number(m[2]),
        min = m[3] ? number(m[3]) : 0;
      if (['下午', '晚上', '中午'].includes(m[1]) && h < 12) h += 12;
      if (h >= 0 && h <= 23 && min >= 0 && min < 60) times.push(h * 60 + min);
    }
    const unique = [...new Set(times)];
    return unique.length === 1 ? unique[0] : null;
  }
  async function sync(u) {
    return serial(async () => {
      active(u);
      const db = root.db,
        state = await read(u),
        memories = await owned(db.memories, u),
        runs = await owned(db.memoryRuns, u);
      const actors = new Set(
        (await db.characters.toArray())
          .filter(
            (c) =>
              c.type === 'char' && !c.deleted && !c.isDeleted && (c.ownerUid == null || S(c.ownerUid) === S(u)),
          )
          .map((c) => c.id),
      );
      active(u);
      const add = (raw, source, actorId, link, sourceKey, legacy) => {
        const title = S(raw.title || raw.text)
          .trim()
          .slice(0, 300);
        if (!title) return;
        const quote = S(raw.quote || '').trim(),
          index = raw.sourceIndex,
          record = Number.isInteger(index) ? source[index] : null;
        if (!legacy && (!record || quote.length < 2 || !S(record.content).includes(quote))) return;
        const at = stamp(record?.createdAt) ?? stamp(link.at),
          day = legacy ? null : root.MemoryChronology?.resolveQuote(quote, at, undefined, record?.recordedDay);
        const trace = record
          ? S(link.session || link.runId) +
            ':' +
            S(record.id || record.createdAt || record.recordedDay) +
            ':' +
            S(record.speakerName) +
            ':' +
            norm(quote)
          : null;
        const normalized = norm(title);
        let item = state.items.find(
          (i) =>
            (trace && i.links.some((l) => l.trace === trace)) ||
            (norm(i.title) === normalized &&
              i.actorIds.some((id) => id === actorId) &&
              (i.status !== 'done' || at == null || at <= i.completedAt)),
        );
        if (!item) {
          item = {
            id: 'todo:' + hash(S(u) + ':' + sourceKey + ':' + normalized + ':' + S(trace)),
            title,
            ownerUid: S(u),
            actorIds: [actorId],
            createdAt: at,
            createdDay: at ? root.MemoryChronology?.day(at) : record?.recordedDay || null,
            dueDay: day || null,
            dueTime:
              day && clockOf(quote) != null
                ? String(Math.floor(clockOf(quote) / 60)).padStart(2, '0') +
                  ':' +
                  String(clockOf(quote) % 60).padStart(2, '0')
                : '',
            dueMinutes: day ? clockOf(quote) : null,
            status: 'pending',
            links: [],
            needsReview: !!legacy,
          };
          state.items.push(item);
        }
        if (!legacy && day && item.status !== 'done') {
          item.dueDay = day;
          item.dueMinutes = clockOf(quote);
          item.dueTime =
            item.dueMinutes != null
              ? String(Math.floor(item.dueMinutes / 60)).padStart(2, '0') +
                ':' +
                String(item.dueMinutes % 60).padStart(2, '0')
              : '';
          item.needsReview = false;
        }
        if (!item.actorIds.includes(actorId)) item.actorIds.push(actorId);
        if (!item.links.some((l) => l.key === sourceKey))
          item.links.push({
            ...link,
            trace,
            key: sourceKey,
            quote: quote || title,
            public: record?.journalPublic === true,
          });
        if (raw.status === 'done' && record && item.status !== 'done' && item.reopenedAt == null) {
          const done = source[raw.completedSourceIndex],
            proof = S(raw.completedQuote || '');
          if (
            done &&
            raw.completedSourceIndex >= index &&
            proof.length >= 4 &&
            !/^[(（]心/.test(S(done.content)) &&
            allowedProof(S(done.content), proof)
          ) {
            item.status = 'done';
            item.completedAt = stamp(done.createdAt) ?? now();
            item.completion = { kind: 'summary', runId: link.runId, memoryId: link.memoryId, quote: proof };
          }
        }
      };
      for (const run of runs) {
        const actorId =
          [...actors].find((id) => id === run.charId) ??
          ([...actors].filter((id) => S(id) === S(run.charId)).length === 1
            ? [...actors].find((id) => S(id) === S(run.charId))
            : undefined);
        if (actorId === undefined) continue;
        const sig = hash(
          JSON.stringify([run.status, run.pendingItems, run.memoryIds, run.originalText, run.sourceRecords]),
        );
        const sk = 'run:' + run.id;
        if (state.seen[sk] === sig) continue;
        if (run.status === 'success' && Array.isArray(run.pendingItems))
          for (const raw of run.pendingItems)
            add(
              raw,
              run.sourceRecords || [],
              actorId,
              {
                runId: run.id,
                session:
                  run.sourceType === 'ensemble' ? (run.originalEnsembleSession ?? run.sourceSessionId) : null,
                groupId: run.groupId,
                memoryId: run.memoryIds?.[0],
                at: run.sourceStartTime || run.sourceAt,
              },
              sk,
              false,
            );
        state.seen[sk] = sig;
      }
      for (const m of memories) {
        if (!actors.has(m.charId) || m.deleted || m.isDeleted || m.visibility === 'private') continue;
        const sk = 'memory:' + m.id,
          sig = hash(JSON.stringify([m.content, m.pendingExtract, m.sourceRunId]));
        if (state.seen[sk] === sig) continue;
        for (const title of [...extract(m.content), ...(m.pendingExtract || [])])
          add(
            { title },
            [],
            m.charId,
            { memoryId: m.id, runId: m.sourceRunId, at: m.sourceStartTime || m.sourceAt },
            sk,
            true,
          );
        state.seen[sk] = sig;
      }
      active(u);
      await db.config.put({ key: key(u), value: state });
      return state;
    });
  }
  function futureOnly(text) {
    return /准备|打算|计划|将要|等会|待会|尚未|并未|还没|没能|没有|未完成|没练|没写|没交|如果|假如|要是|明天|后天|正在|开始|以为|假装|听说|没做|想做|还要|可以做/.test(
      text,
    );
  }
  function parsedReply(raw) {
    try {
      return JSON.parse(
        S(raw)
          .trim()
          .replace(/^```(?:json)?\s*|\s*```$/gi, ''),
      );
    } catch {
      return null;
    }
  }
  function visible(raw) {
    const clean = S(raw).replace(/<relationship-updates>[\s\S]*?<\/relationship-updates>/gi, '');
    const parsed = parsedReply(clean);
    if (parsed === null) return clean;
    function walk(value) {
      if (typeof value === 'string') return value;
      if (Array.isArray(value)) return value.map(walk).filter(Boolean).join('\n');
      if (!value || typeof value !== 'object' || value.kind === 'thought' || Array.isArray(value.privateTo))
        return '';
      if (value.type === 'text') return S(value.message);
      if (value.type === 'quote_reply') return S(value.reply_content);
      if (value.type === 'voice_message') return S(value.content);
      if (value.type) return '';
      return [
        'reply',
        'speech',
        'text',
        'content',
        'messages',
        'dialogue',
        'narration',
        'narrative',
        'turns',
        'lines',
        'script',
        'actions',
      ]
        .map((k) => walk(value[k]))
        .filter(Boolean)
        .join('\n');
    }
    return walk(parsed);
  }
  const tables = ['messages', 'offlineChats', 'groupMessages'];
  const owns = (row, u) => row && S(row.ownerUid) === S(u);
  const activeActors = async (u) =>
    (await root.db.characters.toArray()).filter(
      (c) => c.type === 'char' && !c.deleted && !c.isDeleted && (c.ownerUid == null || owns(c, u)),
    );
  const findActor = (actors, id) =>
    actors.find((c) => c.id === id) ||
    (actors.filter((c) => S(c.id) === S(id)).length === 1 ? actors.find((c) => S(c.id) === S(id)) : null);
  const matchesActor = (actual, expected) => actual.some((id) => expected.includes(id));

  async function dialogueDirectory(u) {
    const db = root.db;
    const [actors, chats, groups] = await Promise.all([
      activeActors(u),
      owned(db.chats, u),
      owned(db.groupChats, u),
    ]);
    return {
      actors,
      chats: new Map(chats.map((row) => [row.id, row])),
      groups: new Map(groups.map((row) => [row.id, row])),
    };
  }
  function fromDirectory(rows, id) {
    if (rows.has(id)) return rows.get(id);
    const matches = [...rows.values()].filter((row) => S(row.id) === S(id));
    return matches.length === 1 ? matches[0] : null;
  }
  function dialogueRow(table, row, u, book) {
    if (
      !row ||
      row.deleted ||
      row.isDeleted ||
      row.recalled ||
      row.isRecalled ||
      !['assistant', 'ai', 'user'].includes(row.role)
    )
      return null;
    let participants,
      speakers,
      role = row.role === 'ai' ? 'assistant' : row.role;
    if (table === 'messages') {
      const chat = fromDirectory(book.chats, row.chatId);
      if (!chat) return null;
      participants = [chat.charId];
      speakers = participants;
    } else if (table === 'groupMessages') {
      const group = fromDirectory(book.groups, row.groupId);
      if (!group) return null;
      role = S(row.senderId) === S(u) ? 'user' : 'assistant';
      participants = (group.members || []).map((member) => member?.charId ?? member?.id ?? member);
      const speaker = findActor(book.actors, row.senderId)?.id;
      if (role === 'assistant' && !participants.some((id) => findActor(book.actors, id)?.id === speaker))
        return null;
      speakers = role === 'user' ? participants : [row.senderId];
    } else {
      if (!owns(row, u) || row.mode === 'script' || row.memoryJournalScene === 'script') return null;
      if (row.mode !== 'ensemble' && row.ensembleDraft) return null;
      if (row.mode === 'ensemble' && row.ensembleDraft && row.memoryJournalScene !== 'meet') return null;
      participants = row.mode === 'ensemble' ? row.presentCharIds || row.participantIds || [] : [row.charId];
      speakers = participants;
    }
    const allowed = (ids) => [
      ...new Set(ids.map((id) => findActor(book.actors, id)?.id).filter((id) => id != null)),
    ];
    return { ...row, role, actors: allowed(participants), speakers: allowed(speakers) };
  }
  function savedText(row, item) {
    if (row.mode === 'ensemble') {
      if (row.role === 'user') return Array.isArray(row.storyUserAudience) ? '' : S(row.content);
      const turns = root.EnsembleScene?.storedTurns(row) || [];
      return turns
        .filter((turn) => item.actorIds.includes(turn.speakerId) && row.actors.includes(turn.speakerId))
        .flatMap((turn) =>
          (turn.lines || [])
            .filter((line) => ['speech', 'action'].includes(line.kind) && !Array.isArray(line.privateTo))
            .map((line) => line.text),
        )
        .join('\n');
    }
    const content = S(row.content);
    if (/^__|撤回了一条消息/.test(content)) return '';
    if (/引用.*并回复：/.test(content)) return content.split('并回复：').at(-1).replace(/\]$/, '');
    return visible(content)
      .split(/\r?\n/)
      .filter((line) => !/^\s*[（(](?:心声?|内心)[）)]/.test(line))
      .join('\n');
  }
  function sentenceFor(text, quote) {
    const phrase = quote.replace(/[。！？!?；;]+$/u, '');
    return (S(text).match(/[^。！？!?；;\n]+[。！？!?；;]?/gu) || []).find((line) => line.includes(phrase)) || '';
  }
  function allowedProof(text, quote) {
    const line = sentenceFor(text, quote);
    return (
      !!line &&
      norm(quote).length >= 2 &&
      S(text).includes(quote) &&
      !futureOnly(line) &&
      !/[“「『]|(?:吗|没有做|没做)[。！？!?；;\s]*$/.test(line) &&
      !/[？?]$/.test(line)
    );
  }
  const actionGroups = [
    '练习|练',
    '送到|送给|交给|递给|交|送|递',
    '整理|收拾',
    '归还|还回|还给',
    '修好|修理|修',
    '读|阅读',
    '写',
    '买',
    '看',
    '预约|预订',
    '检查',
    '带',
    '发',
  ];
  function taskMatches(title, sentence) {
    const clean = (text) => norm(text).replace(/亲手|已经|刚刚|完成|完毕|刚才|终于|了|把|完|好/g, '');
    let a = clean(title),
      b = clean(sentence);
    for (const [index, verbs] of actionGroups.entries()) {
      const action = new RegExp(verbs, 'g');
      a = a.replace(action, '动' + index);
      b = b.replace(action, '动' + index);
    }
    a = a.replace(/^(?:(?:明天|今天|今晚|后天|上午|下午|晚上|记得|帮忙|约好|一起|给我)|\d+(?:点|时|分))+/, '');
    if (a.length >= 2 && b.includes(a)) return true;
    const verb = a.match(/动\d+/)?.[0];
    const object = a.replace(/动\d+/g, '');
    return !!verb && b.includes(verb) && object.length >= 1 && b.includes(object);
  }
  const completionVerb =
    /完了|练完|写完|看完|读完|整理完|完成了|已完成|做完|修好了|做好了|交给.{1,24}了|送给.{1,24}了|送到了|交到了|送到.{1,24}了|交到.{1,24}了|交给.{1,24}手里|递到.{1,24}手里|给了|交了|归还了|还回去了|预约好了|买到了|发出去了|已经.{1,24}给.{1,24}了/;
  function confirmsTask(text, quote, title) {
    const line = sentenceFor(text, quote);
    const explicitPastAction =
      /(?:已经|刚刚|刚才)(?!在|还在|才开始)[^。！？\n]{2,45}(?:了|成功)[。！\s]*$/.test(line) &&
      !/在做|还在|答应|承诺|说好|约好|要去|不想|只能|不再|还要/.test(line);
    return allowedProof(text, quote) && (completionVerb.test(line) || explicitPastAction) && taskMatches(title, line);
  }
  function clearCompletion(text, title) {
    return (
      S(text)
        .split(/(?<=[。！？!?；;\n])/u)
        .map((line) => line.trim())
        .find((line) => line.length >= 4 && line.length <= 320 && confirmsTask(text, line, title)) || ''
    );
  }
  function sameScope(table, row, scope) {
    if (scope.groupId != null) return table === 'groupMessages' && S(row.groupId) === S(scope.groupId);
    if (scope.sessionId != null)
      return table === 'offlineChats' && row.mode === 'ensemble' && S(row.sessionId) === S(scope.sessionId);
    if (table === 'groupMessages') return scope.history === true;
    if (scope.chatId != null && S(row.chatId) !== S(scope.chatId)) return false;
    if (scope.mode && table === 'offlineChats' && scope.mode !== row.mode) return false;
    return !scope.tables || scope.tables.includes(table);
  }
  async function ownedDialogue(table, u, book, scope = {}) {
    const source = root.db[table];
    if (!source) return [];
    const lookup =
      table === 'groupMessages'
        ? ['groupId', scope.groupId]
        : scope.sessionId != null && table === 'offlineChats'
          ? ['sessionId', scope.sessionId]
          : table === 'messages'
            ? ['chatId', scope.chatId]
            : null;
    let rows;
    if (lookup && lookup[1] != null && source.where) {
      const id = lookup[1],
        other =
          /^(0|[1-9]\d*)$/.test(S(id)) && Number.isSafeInteger(Number(id))
            ? typeof id === 'number'
              ? S(id)
              : Number(id)
            : id;
      rows = await source
        .where(lookup[0])
        .anyOf([...new Set([id, other])])
        .toArray();
    } else if (table === 'offlineChats' && scope.chatId != null && scope.actorIds?.length && source.where) {
      rows = await source
        .where('charId')
        .anyOf([...new Set(scope.actorIds.flatMap((id) => [id, S(id)]))])
        .toArray();
    } else rows = await source.toArray();
    return rows
      .map((row) => dialogueRow(table, row, u, book))
      .filter((row) => row && sameScope(table, row, scope));
  }
  function canUse(row, item, nowTime = now()) {
    const recordAt = stamp(row.memoryJournalAt ?? row.createdAt);
    return (
      item.status !== 'done' &&
      recordAt != null &&
      recordAt <= (row.timeMode === 'real' ? Date.now() : nowTime) &&
      (item.createdAt == null || recordAt >= item.createdAt) &&
      matchesActor(row.speakers, item.actorIds)
    );
  }
  function markDone(item, table, row, quote) {
    item.status = 'done';
    item.completedAt = stamp(row.memoryJournalAt ?? row.createdAt) ?? now();
    item.completion = { table, id: row.id, quote, createdAt: row.createdAt };
  }
  function versionOf(row) {
    return hash(JSON.stringify([row.content, row.sceneTurns || null]));
  }
  function eligibleContext(opts) {
    const scene = opts.relationshipScene;
    return (
      (!scene || ['chat', 'story', 'ensemble', 'group'].includes(scene)) &&
      !opts.noTimeDiary &&
      !opts.noMemoryJournal &&
      !opts.shiliAllowBackground
    );
  }
  async function prepare(db, messages, opts) {
    if (!eligibleContext(opts)) return opts;
    const u = S(opts.relationshipOwnerUid ?? opts.shiliOwnerUid ?? root._wechatUid);
    if (!u || !root._wechatUid) return opts;
    active(u);
    const refs = [
      ...(opts.shiliActorIds || opts.relationshipActorIds || []),
      ...(opts.relationshipActorRefs || [])
        .filter((a) => !a.kind || a.kind === 'character' || a.kind === 'char')
        .map((a) => a.id),
      ...(opts.charId != null ? [opts.charId] : []),
    ];
    if (!refs.length) return opts;
    const directory = await dialogueDirectory(u);
    const actorIds = [
      ...new Set(refs.map((id) => findActor(directory.actors, id)?.id).filter((id) => id != null)),
    ];
    if (!actorIds.length) return opts;
    await sync(u);
    const state = await flush(u);
    const chatId = opts.shiliChatId ?? opts.chatId,
      groupId = opts.shiliGroupId,
      sessionId = opts.memoryJournalSessionId;
    // A multi-person conversation can only be prompted with items already shared in that scope.
    const shared = groupId != null || (sessionId != null && actorIds.length > 1);
    const query = norm((messages || []).filter((m) => m.role === 'user').at(-1)?.content);
    const relevance = (i) => {
      const t = norm(i.title);
      let hits = 0;
      for (let n = 0; n < t.length - 1; n++) if (query.includes(t.slice(n, n + 2))) hits++;
      return hits;
    };
    const items = state.items
      .filter(
        (i) =>
          matchesActor(i.actorIds, actorIds) &&
          (!shared ||
            i.links.some(
              (link) =>
                link.public === true &&
                (groupId != null ? S(link.groupId) === S(groupId) : S(link.session) === S(sessionId)),
            )),
      )
      .sort(
        (a, b) =>
          relevance(b) - relevance(a) ||
          Number(a.status === 'done') - Number(b.status === 'done') ||
          (b.createdAt || 0) - (a.createdAt || 0),
      )
      .slice(0, 40);
    if (!items.length) return opts;
    const allowedTables =
      groupId != null
        ? ['groupMessages']
        : sessionId != null || opts.relationshipScene === 'story'
          ? ['offlineChats']
          : chatId != null
            ? ['messages']
            : ['messages', 'offlineChats'];
    const context = {
      ownerUid: u,
      actorIds,
      chatId,
      groupId,
      sessionId,
      mode: opts.memoryJournalMode,
      tables: allowedTables,
      boundaries: {},
      versions: {},
      inputs: {},
      offered: Object.fromEntries(items.filter((i) => i.status !== 'done').map((i) => [i.id, i.revision || 0])),
    };
    const tasks = await Promise.all(
      allowedTables.map(async (table) => {
        const rows = (await ownedDialogue(table, u, directory, context)).filter((row) =>
          matchesActor(row.actors, actorIds),
        );
        return [table, rows];
      }),
    );
    for (const [table, rows] of tasks) {
      context.boundaries[table] = rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0);
      context.versions[table] = Object.fromEntries(rows.map((row) => [S(row.id), versionOf(row)]));
      const last = rows
        .slice()
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || Number(b.id) - Number(a.id))[0];
      if (
        last?.role === 'user' &&
        (opts.memoryJournalUserRowId == null || last.id === opts.memoryJournalUserRowId) &&
        (last.mode !== 'ensemble' || !Array.isArray(last.storyUserAudience))
      )
        context.inputs[table] = last.id;
    }
    opts = { ...opts, memoryJournalContext: context };
    if (opts.responseJsonSchema?.schema?.type === 'object') {
      const schema = JSON.parse(JSON.stringify(opts.responseJsonSchema.schema));
      schema.properties = {
        ...schema.properties,
        unfinishedUpdates: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              status: { type: 'string', enum: ['done'] },
              evidence: { type: 'string' },
            },
            required: ['id', 'status', 'evidence'],
            additionalProperties: false,
          },
        },
      };
      schema.required = [...new Set([...(schema.required || []), 'unfinishedUpdates'])];
      opts.responseJsonSchema = { ...opts.responseJsonSchema, schema };
    }
    opts.system =
      S(opts.system) +
      '\n【集中事项账本】' +
      JSON.stringify(
        items.map((i) => ({
          id: i.id,
          title: i.title,
          actorIds: i.actorIds,
          status: i.status,
          dueDay: i.dueDay,
          dueTime: i.dueTime,
          completedAt: i.completedAt,
        })),
      ) +
      '\n从待完成事项里判断本轮哪件适合行动，可以自然推进；已完成的事不用重复做。只有本轮公开动作、可见发言或用户本轮陈述明确做完，才写 unfinishedUpdates:[{id:"账本原ID",status:"done",evidence:"本轮已完成的可见原句"}]。证据用同一句原文，不要拼接多条消息。计划、否定、提问、心声都不能算。JSON 追加顶层数组，没有完成返回空数组；纯正文末尾加 <unfinished-updates>JSON数组</unfinished-updates>。';
    active(u);
    return opts;
  }
  async function capture(raw, opts) {
    const ctx = opts.memoryJournalContext;
    if (!ctx) return raw;
    active(ctx.ownerUid);
    let updates = [];
    let clean = S(raw)
      .replace(/<unfinished-updates>\s*([\s\S]*?)\s*<\/unfinished-updates>/gi, (_, value) => {
        const rows = parsedReply(value);
        if (Array.isArray(rows)) updates.push(...rows);
        return '';
      })
      .replace(/<unfinished-updates>[\s\S]*$/i, '');
    const parsed = parsedReply(clean);
    if (parsed && Object.hasOwn(parsed, 'unfinishedUpdates')) {
      if (Array.isArray(parsed.unfinishedUpdates)) updates.push(...parsed.unfinishedUpdates);
      delete parsed.unfinishedUpdates;
      clean = JSON.stringify(parsed);
    }
    const body = visible(clean);
    const directory = await dialogueDirectory(ctx.ownerUid);
    const inputs = await Promise.all(
      Object.entries(ctx.inputs || {}).map(async ([table, id]) => {
        const row = dialogueRow(table, await root.db[table]?.get(id), ctx.ownerUid, directory);
        if (
          !row ||
          !sameScope(table, row, ctx) ||
          row.role !== 'user' ||
          versionOf(row) !== ctx.versions[table]?.[S(id)]
        )
          return null;
        return { table, id, row };
      }),
    );
    updates = updates
      .flatMap((update) => {
        const evidence = S(update?.evidence).trim();
        if (
          update?.status !== 'done' ||
          !Object.hasOwn(ctx.offered || {}, update.id) ||
          evidence.length < 4 ||
          evidence.length > 320
        )
          return [];
        const item = { actorIds: ctx.actorIds };
        if (allowedProof(body, evidence)) return [{ id: update.id, status: 'done', evidence }];
        const input = inputs.find((source) => source && allowedProof(savedText(source.row, item), evidence));
        return input
          ? [{ id: update.id, status: 'done', evidence, input: { table: input.table, id: input.id } }]
          : [];
      })
      .slice(0, 40);
    if (updates.length)
      await serial(async () => {
        active(ctx.ownerUid);
        const old = (await root.db.config.get(pendingKey(ctx.ownerUid)))?.value || [];
        await root.db.config.put({
          key: pendingKey(ctx.ownerUid),
          value: [...old, { ...ctx, updates }].slice(-30),
        });
      });
    return clean.trim();
  }
  async function flush(u = S(root._wechatUid)) {
    return serial(async () => {
      active(u);
      const db = root.db,
        state = await read(u),
        pending = (await db.config.get(pendingKey(u)))?.value || [],
        keep = [];
      if (!pending.length) return state;
      const directory = await dialogueDirectory(u);
      let changed = false;
      for (const task of pending) {
        const remaining = [];
        const candidateTables = task.tables || ['messages', 'offlineChats'];
        const byTable = new Map();
        for (const update of task.updates) {
          const item = state.items.find(
            (i) =>
              i.id === update.id &&
              i.status !== 'done' &&
              matchesActor(i.actorIds, task.actorIds) &&
              (task.offered ? task.offered[i.id] === (i.revision || 0) : !i.revision),
          );
          if (!item) continue;
          let proof;
          for (const table of candidateTables) {
            if (!byTable.has(table)) byTable.set(table, await ownedDialogue(table, u, directory, task));
            for (const row of byTable.get(table)) {
              if (!canUse(row, item) || !matchesActor(row.speakers, task.actorIds)) continue;
              const previous = task.versions?.[table]?.[S(row.id)];
              const wasEdited =
                previous && previous !== versionOf(row) && (task.offered || previous !== hash(row.content));
              const isNew = Number(row.id) > (task.boundaries[table] || 0);
              const input =
                row.role === 'user' &&
                update.input?.table === table &&
                update.input.id === row.id &&
                previous === versionOf(row);
              if (!(input || (row.role === 'assistant' && (isNew || wasEdited)))) continue;
              if (confirmsTask(savedText(row, item), update.evidence, item.title)) {
                proof = { table, row };
                break;
              }
            }
            if (proof) break;
          }
          if (proof) {
            markDone(item, proof.table, proof.row, update.evidence);
            changed = true;
          } else remaining.push(update);
        }
        if (remaining.length) keep.push({ ...task, updates: remaining });
      }
      active(u);
      await db.transaction('rw', db.config, async () => {
        active(u);
        if (changed) await db.config.put({ key: key(u), value: state });
        if (keep.length !== pending.length || changed) await db.config.put({ key: pendingKey(u), value: keep });
      });
      if (changed) updated(u);
      return state;
    });
  }
  function updated(u) {
    if (root.Event && S(root._wechatUid) === S(u))
      root.document?.dispatchEvent?.(new root.Event('memory-journal-changed'));
  }
  async function checkSavedRows(u, records, history = false) {
    return serial(async () => {
      active(u);
      const state = await read(u);
      let count = 0,
        examined = 0;
      const pending = state.items.filter((item) => item.status !== 'done');
      for (const [table, row] of records) {
        if (history && ++examined % 200 === 0 && root.setTimeout) {
          await new Promise((resolve) => root.setTimeout(resolve, 0));
          active(u);
        }
        const candidates = pending
          .filter(
            (item) =>
              canUse(row, item) &&
              (!history ||
                (item.createdAt != null && (item.reopenedAt == null || stamp(row.createdAt) > item.reopenedAt))),
          )
          .map((item) => [item, clearCompletion(savedText(row, item), item.title)])
          .filter(([, quote]) => quote);
        // A single sentence cannot resolve two similarly named entries by guesswork.
        for (const [item, quote] of candidates) {
          if (candidates.some(([other, evidence]) => other !== item && evidence === quote)) continue;
          markDone(item, table, row, quote);
          count++;
        }
      }
      active(u);
      if (count) {
        await root.db.config.put({ key: key(u), value: state });
        updated(u);
      }
      return count;
    });
  }
  async function reconcile(u) {
    await sync(u);
    const state = await flush(u);
    const pending = state.items.filter((item) => item.status !== 'done' && item.createdAt != null);
    if (!pending.length) return 0;
    const actors = new Set(pending.flatMap((item) => item.actorIds));
    const directory = await dialogueDirectory(u);
    const records = (
      await Promise.all(
        tables.map(async (table) =>
          (await ownedDialogue(table, u, directory, table === 'groupMessages' ? { history: true } : {}))
            .filter((row) => row.speakers.some((id) => actors.has(id)))
            .map((row) => [table, row]),
        ),
      )
    )
      .flat()
      .sort((a, b) => (stamp(a[1].createdAt) ?? 0) - (stamp(b[1].createdAt) ?? 0));
    return checkSavedRows(u, records, true);
  }
  async function observe(table, row, u) {
    if (!u || S(root._wechatUid) !== S(u)) return;
    const directory = await dialogueDirectory(u);
    const live = dialogueRow(table, await root.db[table]?.get(row.id), u, directory);
    if (!live) return;
    await flush(u);
    if ((await read(u)).items.some((item) => canUse(live, item))) await checkSavedRows(u, [[table, live]]);
    if (table === 'groupMessages' || (live.mode === 'ensemble' && live.ensembleDraft)) return;
    for (const actorId of live.actors) {
      let text = visible(S(live.content));
      if (live.mode === 'ensemble')
        text = ((await root.WanWanMemory?.getEnsembleEvidence?.([live], actorId, u, now())) || [])
          .filter((e) => !/^[(（]心[)）]/.test(e.content))
          .map((e) => e.content)
          .join('\n');
      active(u);
      await root.WanWanMemory?.autoRecallMemories(live.mode === 'ensemble' ? null : live.chatId, actorId, u, text);
    }
  }
  function install() {
    for (const name of tables) {
      const table = root.db?.[name];
      if (!table?.hook || table._memoryJournalHook) continue;
      table._memoryJournalHook = true;
      const schedule = (row, tx, u) =>
        tx?.on?.('complete', () =>
          root.setTimeout(
            () => observe(name, row, u).catch((error) => console.warn('[记忆账本]', error.message)),
            0,
          ),
        );
      table.hook('creating', function (_key, row, tx) {
        const u = S(root._wechatUid);
        this.onsuccess = (id) => schedule({ ...row, id }, tx, u);
      });
      table.hook('updating', function (changes, id, row, tx) {
        if (
          !['content', 'sceneTurns', 'ensembleDraft'].some(
            (key) => Object.hasOwn(changes, key) && changes[key] !== row[key],
          )
        )
          return;
        const u = S(root._wechatUid);
        this.onsuccess = () => schedule({ id }, tx, u);
      });
    }
  }
  async function forgotten(u) {
    active(u);
    return (await owned(root.db.memories, u))
      .filter(
        (m) => !m.deleted && !m.isDeleted && m.status !== 'archived' && root.WanWanMemory.getDecayPercent(m) <= 0,
      )
      .sort((a, b) => (a.sourceStartTime || a.sourceAt || 0) - (b.sourceStartTime || b.sourceAt || 0));
  }
  async function entries(u) {
    if (S(u) !== S(root._wechatUid)) return '';
    await sync(u);
    const state = await flush(u),
      old = await forgotten(u);
    return (
      '<div class="memory-journal-entries"><button class="memory-journal-entry" data-memory-journal="pending"><strong>未完成的事</strong><span>' +
      state.items.filter((i) => i.status !== 'done').length +
      ' 件待完成 · ' +
      state.items.filter((i) => i.status === 'done').length +
      ' 件已完成</span></button><button class="memory-journal-entry" data-memory-journal="forgotten"><strong>沉入记忆深处</strong><span>' +
      old.length +
      ' 条衰减至零 · 可唤回</span></button></div>'
    );
  }
  async function toggle(u, id) {
    return serial(async () => {
      active(u);
      const state = await read(u),
        item = state.items.find((i) => i.id === id);
      if (!item) throw Error('事项已移除');
      item.status = item.status === 'done' ? 'pending' : 'done';
      item.completedAt = item.status === 'done' ? now() : null;
      item.completion = item.status === 'done' ? { kind: 'manual', quote: '手动确认' } : null;
      item.revision = (item.revision || 0) + 1;
      if (item.status === 'pending') item.reopenedAt = now();
      await root.db.config.put({ key: key(u), value: state });
    });
  }
  async function source(u, item) {
    active(u);
    for (const link of item.links || []) {
      if (link.memoryId != null) {
        const memory = await root.db.memories.get(link.memoryId);
        active(u);
        if (memory && S(memory.ownerUid) === S(u)) {
          const result = await root.WanWanMemory.showOriginal(memory.id);
          if (result?.ok) return result;
        }
      }
      if (link.runId != null) {
        const run = await root.db.memoryRuns.get(link.runId);
        active(u);
        if (run && S(run.ownerUid) === S(u)) return root.WanWanMemory.showRunOriginal(run.id);
      }
    }
    throw Error('原文已移除，事项仍保留');
  }
  async function completionSource(u, item) {
    active(u);
    const proof = item.completion;
    if (!proof || proof.kind === 'manual') {
      root.toast('这条事项由你手动确认完成');
      return;
    }
    if (proof.kind === 'summary') return source(u, { links: [{ runId: proof.runId, memoryId: proof.memoryId }] });
    if (!tables.includes(proof.table)) throw Error('找不到完成记录的来源');
    const book = await dialogueDirectory(u);
    const row = dialogueRow(proof.table, await root.db[proof.table]?.get(proof.id), u, book);
    active(u);
    const text = row ? savedText(row, item) : '';
    if (!text.includes(proof.quote)) throw Error('完成原文已修改或移除，保留的核对片段：' + proof.quote);
    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay memory-original-overlay';
    const modal = document.createElement('div');
    modal.className = 'center-modal memory-original-modal';
    modal.innerHTML =
      '<div class="sheet-title">完成依据</div><div class="memory-original-info">' +
      esc(date(row.createdAt)) +
      '</div><div class="memory-original-text">' +
      esc(text) +
      '</div><div class="sheet-actions"><button class="btn-ghost btn-full">关闭</button></div>';
    document.getElementById('app').append(overlay, modal);
    requestAnimationFrame(() => {
      overlay.classList.add('show');
      modal.classList.add('show');
    });
    const close = () => {
      overlay.remove();
      modal.remove();
    };
    overlay.onclick = close;
    modal.querySelector('button').onclick = close;
  }
  async function show(kind, u) {
    active(u);
    const old = document.getElementById('memory-journal-page');
    old?.remove();
    const page = document.createElement('div');
    page.id = 'memory-journal-page';
    page.className = 'full-page memory-page';
    page.innerHTML =
      '<div class="page-header"><button class="header-back" aria-label="返回">‹</button><span class="header-title">' +
      (kind === 'forgotten' ? '沉入记忆深处' : '未完成的事') +
      '</span></div><div class="memory-scroll memory-journal-body"></div>';
    root.openPage(page);
    page.querySelector('.header-back').onclick = () => {
      root.closePage(page.id);
      document.getElementById('memory-page')?._refreshMemory?.();
    };
    let tab = 'pending',
      checking = false,
      renderVersion = 0;
    const render = async () => {
      const version = ++renderVersion;
      active(u);
      const chars = await root.db.characters.toArray(),
        names = (id) => chars.find((c) => c.id === id)?.nick || chars.find((c) => c.id === id)?.name || '角色';
      let rows;
      if (kind === 'forgotten') rows = await forgotten(u);
      else {
        await sync(u);
        const state = await flush(u);
        rows = state.items
          .filter((i) => tab === 'all' || (tab === 'done' ? i.status === 'done' : i.status !== 'done'))
          .sort((a, b) =>
            tab === 'done'
              ? (b.completedAt || 0) - (a.completedAt || 0)
              : S(a.dueDay || a.createdDay || '9999').localeCompare(S(b.dueDay || b.createdDay || '9999')) ||
                (a.dueMinutes ?? 9999) - (b.dueMinutes ?? 9999) ||
                (a.createdAt || 0) - (b.createdAt || 0),
          );
      }
      active(u);
      if (!page.isConnected || version !== renderVersion) return;
      page.querySelector('.memory-journal-body').innerHTML =
        (kind === 'pending'
          ? '<div class="memory-journal-tabs">' +
            [
              ['pending', '待完成'],
              ['done', '已完成'],
              ['all', '全部'],
            ]
              .map(
                ([k, label]) =>
                  '<button class="btn-ghost btn-sm ' +
                  (tab === k ? 'is-selected' : '') +
                  '" data-tab="' +
                  k +
                  '">' +
                  label +
                  '</button>',
              )
              .join('') +
            '</div><button type="button" class="btn-ghost btn-sm" data-reconcile ' +
            (checking ? 'disabled' : '') +
            '>' +
            (checking ? '正在核对…' : '核对历史完成记录') +
            '</button>'
          : '<p class="memory-panel-sub">衰减为零仍保留原文；再次被提起或手动唤回后恢复到 80%。</p>') +
        '<div class="memory-journal-timeline">' +
        (rows
          .map((r, index) =>
            kind === 'pending'
              ? '<article class="memory-journal-item ' +
                (r.status === 'done' ? 'is-done' : '') +
                '"><time>' +
                (r.dueDay
                  ? '约定 ' + esc(r.dueDay) + ' ' + esc(r.dueTime)
                  : '记录 ' + esc(r.createdAt ? date(r.createdAt) : r.createdDay || '日期待核对')) +
                '</time><div class="memory-journal-line"><button class="memory-journal-check" data-toggle="' +
                index +
                '" aria-label="' +
                (r.status === 'done' ? '重新打开' : '标记完成') +
                '">' +
                (r.status === 'done' ? '✓' : '○') +
                '</button><strong>' +
                esc(r.title) +
                '</strong></div><p>' +
                esc(r.actorIds.map(names).join('、')) +
                (r.needsReview ? ' · 来自旧摘要，时间待核对' : '') +
                '</p>' +
                (r.status === 'done'
                  ? '<p>完成记录 ' + esc(date(r.completedAt)) + ' · ' + esc(r.completion?.quote) + '</p>'
                  : '') +
                '<button class="btn-ghost btn-sm" data-source="' +
                index +
                '">定位原文</button>' +
                (r.status === 'done'
                  ? '<button class="btn-ghost btn-sm" data-proof="' + index + '">完成依据</button>'
                  : '') +
                '</article>'
              : '<article class="memory-journal-item"><time>' +
                esc(date(r.sourceStartTime || r.sourceAt)) +
                '</time><strong>' +
                esc(r.title) +
                '</strong><p>' +
                esc(withoutPending(r.content).slice(0, 160)) +
                '</p><p>' +
                esc(names(r.charId)) +
                '</p><button class="btn-ghost btn-sm" data-recall="' +
                index +
                '">唤回到80%</button> <button class="btn-ghost btn-sm" data-source="' +
                index +
                '">定位原文</button></article>',
          )
          .join('') || '<div class="memory-empty">这里暂时没有记录</div>') +
        '</div>';
      const recover = page.querySelector('[data-reconcile]');
      if (recover)
        recover.onclick = async () => {
          if (checking) return;
          checking = true;
          recover.disabled = true;
          recover.textContent = '正在核对…';
          try {
            const count = await reconcile(u);
            active(u);
            if (count) tab = 'done';
            root.toast(count ? '已补记 ' + count + ' 件完成事项' : '未找到可明确核对的新完成记录');
          } catch (error) {
            if (S(root._wechatUid) === S(u)) root.toast(error.message);
          } finally {
            checking = false;
            if (page.isConnected && S(root._wechatUid) === S(u))
              await render().catch((error) => root.toast(error.message));
          }
        };
      page.querySelectorAll('[data-tab]').forEach(
        (b) =>
          (b.onclick = () => {
            tab = b.dataset.tab;
            render().catch((e) => root.toast(e.message));
          }),
      );
      page.querySelectorAll('[data-toggle]').forEach(
        (b) =>
          (b.onclick = () =>
            toggle(u, rows[Number(b.dataset.toggle)].id)
              .then(render)
              .catch((e) => root.toast(e.message))),
      );
      page.querySelectorAll('[data-source]').forEach(
        (b) =>
          (b.onclick = () => {
            const r = rows[Number(b.dataset.source)];
            Promise.resolve(kind === 'forgotten' ? root.WanWanMemory.showOriginal(r.id) : source(u, r)).catch(
              (e) => root.toast(e.message),
            );
          }),
      );
      page
        .querySelectorAll('[data-proof]')
        .forEach(
          (b) =>
            (b.onclick = () =>
              completionSource(u, rows[Number(b.dataset.proof)]).catch((e) => root.toast(e.message))),
        );
      page.querySelectorAll('[data-recall]').forEach(
        (b) =>
          (b.onclick = async () => {
            try {
              active(u);
              const m = await root.db.memories.get(rows[Number(b.dataset.recall)].id);
              if (S(m?.ownerUid) !== S(u)) throw Error('记忆归属已变化');
              active(u);
              root.WanWanMemory.recallMemory(m);
              await root.db.memories.update(m.id, {
                decayPercent: 80,
                lastRecalledAt: m.lastRecalledAt,
                status: m.status,
              });
              await render();
            } catch (e) {
              root.toast(e.message);
            }
          }),
      );
    };
    page.addEventListener('journal-refresh', () => {
      if (!checking) render().catch((error) => root.toast(error.message));
    });
    await render();
  }
  // Called inside the encounter deletion transaction, alongside its original rows.
  async function removeEnsembleSources(owner, rows, runs, memories) {
    active(owner);
    const state = await read(owner);
    for (const item of state.items) {
      item.links = item.links.filter((link) => !runs.has(link.runId) && !memories.has(link.memoryId));
      const completion = item.completion;
      if (
        completion &&
        ((completion.table === 'offlineChats' && rows.has(completion.id)) ||
          runs.has(completion.runId) ||
          memories.has(completion.memoryId))
      ) {
        item.status = 'pending';
        delete item.completion;
        delete item.completedAt;
      }
    }
    state.items = state.items.filter((item) => item.manual || item.links.length);
    for (const id of runs) delete state.seen['run:' + id];
    for (const id of memories) delete state.seen['memory:' + id];
    await root.db.config.put({ key: key(owner), value: state });
  }
  root.MemoryJournal = {
    removeEnsembleSources,
    sync,
    entries,
    show,
    prepare,
    capture,
    flush,
    reconcile,
    observe,
    extract,
    hasGroundedPending,
    withoutPending,
    futureOnly,
    visible,
    clockOf,
    read,
    forgotten,
    toggle,
    install,
  };
  root.document?.addEventListener('memory-journal-changed', () =>
    document.getElementById('memory-journal-page')?.dispatchEvent(new Event('journal-refresh')),
  );
  root.document?.addEventListener('wanwan-wechat-identity-changed', () =>
    document.getElementById('memory-journal-page')?.remove(),
  );
  root
    .waitForDB?.()
    .then?.(install)
    .catch?.(() => {});
})(window);
