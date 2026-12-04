// Story deadlines and knowledge are projections of the saved, account-owned transcript.
(function (root) {
  'use strict';

  const sameOwner = (a,b) => a != null && String(a) === String(b);
  const isReply = row => row.role === 'assistant' || row.role === 'ai';
  const positiveIntent = /(?:打算|准备|计划|决定|约好|想去|想试|要去|会去|要在|会在|想在|去试试|要问|要找|试探|去测试|去核实|试探一下|测试一下)/;
  const conditional = /(?:本来|原本|以前|不打算|不准备|不会去|不想去|取消|放弃|要是|如果|假如|也许|说不定|未必|吗[？?]?$)/;
  const visibleKinds = new Set(['speech','action']);
  const ownedKeys = value => /^\d+$/.test(String(value)) && String(Number(value)) === String(value) ? [String(value),Number(value)] : [value];
  const compareDate = (a,b) => a < b ? -1 : a > b ? 1 : 0;

  function deadline(quote, recordedAt, timeZone) {
    const chronology = root.MemoryChronology;
    const explicitDate = /\d{4}[年/-]\d{1,2}[月/-]\d{1,2}|今天|明天|后天|今晚|明早|明晚|今早/;
    if (!explicitDate.test(quote)) return null;
    const normalized = quote.replace(/明早/g,'明天早上').replace(/明晚/g,'明天晚上')
      .replace(/今早/g,'今天早上').replace(/今晚/g,'今天晚上');
    const day = chronology.resolveQuote(normalized,recordedAt,timeZone);
    if (!day || day < chronology.day(recordedAt,timeZone)) return null;
    const explicit = root.MemoryJournal?.clockOf?.(normalized);
    if (explicit != null) {
      const start = explicit + (/点\s*半/.test(normalized) ? 30 : 0);
      return {day,minutes:start,latest:Math.min(1440,start+60)};
    }
    for (const [words, start, end] of [
      [/凌晨/,0,360],[/早上|清早|上午|早晨|清晨|早些/,360,720],
      [/中午|午间/,660,840],[/下午/,720,1080],[/傍晚|晚上|夜里/,1080,1440]
    ]) if (words.test(normalized)) return {day,minutes:start,latest:end};
    return {day,minutes:0,latest:1440};
  }

  function clockMinute(at, timeZone) {
    const parts = new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(at);
    return Number(parts.find(part => part.type === 'hour').value)*60 + Number(parts.find(part => part.type === 'minute').value);
  }

  function planPhase(plan, clock) {
    const now = plan.clock === 'real' ? clock.real : clock.story;
    const day = root.MemoryChronology.day(now,clock.timeZone);
    const order = compareDate(day,plan.day);
    if (order < 0) return 'waiting';
    if (order > 0) return 'overdue';
    const minutes = clockMinute(now,clock.timeZone);
    if (minutes < plan.minutes) return 'waiting';
    return minutes >= plan.latest ? 'overdue' : 'ready';
  }

  function peersFor(cast, actorId) {
    const aliases = new Map();
    for (const {char} of cast) for (const alias of new Set([char.name,char.nick,char.wechatName].filter(Boolean))) {
      if (!aliases.has(alias)) aliases.set(alias,new Set());
      aliases.get(alias).add(char.id);
    }
    return cast.filter(c => c.char.id !== actorId).map(({char}) => ({
      id:char.id, aliases:[...aliases].filter(([,ids]) => ids.size === 1 && ids.has(char.id)).map(([name]) => name)
    }));
  }

  function quoteKey(quote) {
    let hash = 2166136261;
    for (const char of quote) hash = Math.imul(hash ^ char.codePointAt(0),16777619);
    return (hash >>> 0).toString(36);
  }

  function plansFrom(source, actorId, peers, timeZone) {
    const out = [];
    const clauses = String(source.content || '').split(/\n|(?<=[。！？!?；;])/u);
    for (const [index,line] of clauses.entries()) {
      const quote = line.trim().slice(0,700);
      if (!quote || !positiveIntent.test(quote) || conditional.test(quote)) continue;
      // First person in a quoted report does not make it the speaker's plan.
      const direct = quote.replace(/^[（(](心|言|动)[）)]\s*/, '');
      const own = /^(?:[“「"])?(?:我(?:自己|一定|会|想|明|今|后|先|打算|准备|计划|决定|要|得|觉得|怀疑|认为)|打算|准备|计划|决定|明早|今早|明天|后天)/.test(direct);
      if (!own || /(?:说|听说|告诉我)[：:]?\s*[“「"]/.test(direct)) continue;
      let targets = peers.filter(peer => root.EnsembleScene.mentionsPeer(quote,peer));
      if (!targets.length && index>0 && /(?:测试|试探|试试|问问|找|核实)(?:一下)?[他她]/.test(quote)) {
        targets = peers.filter(peer => root.EnsembleScene.mentionsPeer(clauses[index-1],peer));
      }
      if (targets.length !== 1) continue;
      const due = deadline(quote,source.createdAt,timeZone);
      if (!due) continue;
      const targetId = targets[0].id;
      out.push({
        id:JSON.stringify([source.table,source.id,actorId,targetId,quoteKey(quote)]),
        actorId,targetId,quote,...due,clock:source.timeMode === 'real' ? 'real' : 'virtual',
        recordedAt:Number(source.createdAt)
      });
    }
    return out;
  }

  async function collect(db, owner, cast, preceding, clock) {
    const assertOwner = () => {
      if (!sameOwner(root._wechatUid,owner)) throw Error('剧情账号已切换');
    };
    assertOwner();
    const chats = (await db.chats.where('ownerUid').anyOf(ownedKeys(owner)).toArray()).filter(row => sameOwner(row.ownerUid,owner));
    const offline = (await db.offlineChats.where('ownerUid').anyOf(ownedKeys(owner)).toArray()).filter(row => sameOwner(row.ownerUid,owner));
    const before = new Set(preceding.map(row => row.id));
    const sessions = new Set([...preceding.map(row => row.sessionId),clock.session].filter(Boolean));
    function knownTime(row) {
      return !row.deleted && !row.isDeleted && row.visibility !== 'private' &&
        Number.isFinite(Number(row.createdAt)) && Number(row.createdAt)>0 &&
        Number(row.createdAt) <= (row.timeMode === 'real' ? clock.real : clock.story);
    }
    // When regenerating, do not read later turns of the scene as past knowledge.
    const sceneRows = offline.filter(row => row.mode === 'ensemble' && knownTime(row) &&
      (before.has(row.id) || !row.ensembleDraft && (!sessions.has(row.sessionId) || row.ended)));
    const outcomes = new Map();
    for (const row of sceneRows.sort((a,b) => a.createdAt-b.createdAt || a.id-b.id)) {
      const turns = root.EnsembleScene.storedTurns(row);
      for (const update of (turns && Array.isArray(row.storyPlanUpdates) ? row.storyPlanUpdates : [])) {
        if (turns.some(turn => turn.speakerId === update.actorId && turn.lines.some(line =>
          (visibleKinds.has(line.kind) || update.status !== 'attempted' && line.kind === 'thought') && line.text.includes(update.evidence)))) outcomes.set(update.id,update);
      }
    }
    const plans = new Map();
    const memoryEnabled = (await root.WanWanMemory.getSettings(null)).enabled;
    if (!memoryEnabled) { assertOwner(); return plans; }
    for (const {char} of cast) {
      const peers = peersFor(cast,char.id);
      const sources = offline.filter(row => row.charId === char.id && row.mode !== 'ensemble' && row.mode !== 'script' && isReply(row) && knownTime(row))
        .map(row => ({...row,table:'offline'}));
      for (const row of sceneRows) {
        let lineIndex = 0;
        for (const turn of root.EnsembleScene.storedTurns(row) || []) {
          if (turn.speakerId !== char.id || !row.presentCharIds?.includes(char.id)) continue;
          for (const line of turn.lines) {
            sources.push({...row,id:row.id+':'+lineIndex++,content:line.text,table:'ensemble'});
          }
        }
      }
      const dialogue = [];
      for (const chat of chats.filter(row => row.charId === char.id && !row.deleted && !row.isDeleted)) {
        if (!(await root.WanWanMemory.getSettings(chat.id)).enabled) continue;
        const rows = await db.messages.where('chatId').equals(chat.id).toArray();
        dialogue.push(...rows.filter(row => knownTime(row) && (row.role === 'user' || isReply(row))));
        sources.push(...rows.filter(row => knownTime(row) && isReply(row)).map(row => ({...row,table:'wechat'})));
      }
      dialogue.sort((a,b) => a.createdAt-b.createdAt || a.id-b.id);
      const peerDialogue = dialogue.filter(row => peers.some(peer => root.EnsembleScene.mentionsPeer(String(row.content || ''),peer)));
      const commitments = dialogue.filter(row => /说好的|之前约|答应|约好|还没|没说完|下次/u.test(String(row.content || '')));
      const knowledge = [...new Set([...peerDialogue.slice(-6),...commitments.slice(-4),...dialogue.slice(-2)])]
        .sort((a,b) => a.createdAt-b.createdAt || a.id-b.id).map(row => ({
          kind:row.role === 'user' ? '用户转述或当面告诉我' : '我曾表达的判断，不保证属实',
          recordedAt:root.MemoryChronology.date(row.createdAt,clock.timeZone),quote:String(row.content).slice(0,900)
        }));
      const knownPlans = new Map();
      for (const source of sources.sort((a,b) => a.createdAt-b.createdAt)) {
        for (const plan of plansFrom(source,char.id,peers,clock.timeZone)) {
          const key = JSON.stringify([plan.targetId,plan.clock,plan.day,plan.minutes,plan.quote.replace(/[。！？!?；;\s]+/gu,'')]);
          if (!knownPlans.has(key)) knownPlans.set(key,plan);
        }
      }
      const ownPlans = [...knownPlans.values()]
        .filter(plan => {
          const status = outcomes.get(plan.id)?.status;
          return status !== 'attempted' && status !== 'cancelled';
        })
        .map(plan => {
          const defer = outcomes.get(plan.id)?.reschedule;
          if (defer) plan = {...plan,...defer};
          const pause = outcomes.get(plan.id)?.pauseDay;
          const currentDay = root.MemoryChronology.day(plan.clock === 'real' ? clock.real : clock.story,clock.timeZone);
          return {...plan,phase:pause && pause >= currentDay ? 'waiting' : planPhase(plan,clock)};
        }).sort((a,b) => compareDate(a.day,b.day) || a.minutes-b.minutes || b.recordedAt-a.recordedAt);
      plans.set(char.id,{knowledge,plans:ownPlans});
    }
    assertOwner();
    return plans;
  }

  function eligible(record) {
    return (record?.plans || []).filter(plan => plan.phase !== 'waiting');
  }

  function ownOutcome(raw, plan, turn, timeZone, storyAt) {
    if (!plan || !raw || raw.id !== plan.id || turn.speakerId !== plan.actorId || !['attempted','deferred','cancelled'].includes(raw.status)) return null;
    const evidence = typeof raw.evidence === 'string' ? raw.evidence.trim() : '';
    if (evidence.length < 4 || !turn.lines.some(line => line.text.includes(evidence) &&
        (raw.status === 'attempted' ? visibleKinds.has(line.kind) && root.EnsembleScene.canHear(line,turn,plan.targetId)
                                   : visibleKinds.has(line.kind) || line.kind === 'thought'))) return null;
    if (raw.status === 'attempted' && (turn.targetId !== plan.targetId || /准备|打算|等会|改天|还没|没有去/.test(evidence))) return null;
    if (raw.status === 'cancelled' && !/不再|不问|不试|不去了|作罢|放弃|取消|算了|不用再/.test(evidence)) return null;
    if (raw.status === 'deferred' && !/改天|改期|推迟|再问|再找|再试|等到|等他|等她|等一下|下次|明早|明天|后天|稍后|现在不是时候/.test(evidence)) return null;
    const reschedule = raw.status === 'deferred' ? deadline(evidence,storyAt,timeZone) : null;
    return {
      id:plan.id, actorId:plan.actorId, status:raw.status, evidence,
      ...(reschedule ? {reschedule} : raw.status === 'deferred' ? {pauseDay:root.MemoryChronology.day(storyAt,timeZone)} : {})
    };
  }

  root.ActorStory = {collect,deadline,eligible,ownOutcome,planPhase,plansFrom};
})(window);
