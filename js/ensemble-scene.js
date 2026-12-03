// A scene premise and its first beat are returned in the same generation.
(function (root) {
  'use strict';

  const labels = { speech: '言', action: '动', thought: '心' };
  const castKey = cast => JSON.stringify(cast.map(c => JSON.stringify(c.char.id)).sort());
  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const nameOf = char => char.nick || char.name || '?';
  function transcript(turns) {
    return turns.map(turn => [
      turn.name,
      ...turn.lines.map(line => line.kind === 'narration' ? line.text : '（' + labels[line.kind] + '）' + line.text)
    ].join('\n')).join('\n');
  }

  function wordLimits(min = 200, max = 600) {
    min=Number(min); max=Number(max);
    if (!Number.isInteger(min) || !Number.isInteger(max) || min<50 || max>6000 || max<min) {
      throw Error('字数请填写 50–6000 之间的整数，最多不能小于最少');
    }
    return {min,max};
  }

  function wordCount(turns) {
    return turns.reduce((sum,turn)=>sum+turn.lines.reduce((n,line)=>
      n+Array.from(line.text).filter(c=>!/\s/u.test(c)).length,0),0);
  }

  function wordBudget(limits,used,slots,reserve=0) {
    const min=Math.max(0,limits.min-used);
    const max=limits.max-used;
    if (max<slots) throw Error('本轮在场角色较多，剩余字数不足，请提高上限后重试');
    const held=Math.min(Math.max(0,max-min),reserve);
    return {min:Math.ceil(min/slots),max:slots>1 ? Math.min(max-slots+1,Math.floor((max-held)*0.6)) : max-held};
  }

  function checkWords(turns,limits) {
    const count=wordCount(turns);
    if (count<limits.min || count>limits.max) {
      const error=new Error('回复正文为 '+count+' 字，需要 '+limits.min+'–'+limits.max+' 字，请在保留情节和回应的前提下调整长度');
      error.ensembleLength=true;
      throw error;
    }
    return count;
  }

  function storedTurns(row) {
    if (Array.isArray(row?.sceneTurns) && row.sceneTurns.every(t => t && Array.isArray(t.lines)) &&
        transcript(row.sceneTurns) === row.content) return row.sceneTurns;
    return null;
  }

  function userAudience(text, cast) {
    const match = /^(?:我)?(?:悄悄|小声|私下|只)对(.{1,40}?)(?:说|低声说)[：:]/u.exec(String(text).trim());
    if (!match) return null;
    const candidates = cast.filter(({char}) => [char.nick,char.name,char.wechatName].includes(match[1].trim()));
    if (candidates.length !== 1) throw Error('无法确认悄悄话的对象，请写在场角色的完整名字');
    return [candidates[0].char.id];
  }

  function userReplyTargets(text, cast) {
    const names = new Map();
    for (const {char} of cast) {
      for (const name of [char.nick,char.name,char.wechatName].filter(Boolean)) {
        if (names.has(name) && names.get(name) !== char.id) names.set(name,null);
        else names.set(name,char.id);
      }
    }
    const targets = new Set();
    const uniqueNames = [...names.keys()].filter(name => names.get(name) != null).sort((a,b) => b.length-a.length);
    let addressed = [];
    const dialogue = String(text || '').trim().replace(/^(?:“([^”]+)”|「([^」]+)」)$/u,'$1$2')
      .replace(/“[^”]*”|「[^」]*」|（[^）]*）|\([^)]*\)/gu,'');
    for (const part of dialogue.match(/[^，,。；;！!？?\n]+[！？!?]?/gu) || []) {
      let line = part.trim();
      const namesOnly = line.split(/、|或者|以及|和|跟|与/u).map(name => names.get(name.trim()));
      if (namesOnly.every(id => id != null)) {
        addressed.push(...namesOnly);
        continue;
      }
      const directName = uniqueNames.find(name => line.startsWith(name+'你'));
      if (directName) {
        addressed.push(names.get(directName));
        line = line.slice(directName.length);
      }
      line = line.replace(/^(?:那不如|那就|那|要不然|要不|不如|接下来|所以|现在)\s*/u,'');
      const question = /[？?]$|(?:吗|么|如何|怎么样|好不好|行不行|对不对)[呀啊呢]?[！!]?$/u.test(line) ||
        /^(?:你(?:们|俩)?)?(?:还)?(?:愿不愿意|能不能|可不可以|要不要|想不想|去不去)/u.test(line);
      const invitation = /(?:^|[就也])(?:我们|咱们|大家|你们|你俩|你们俩|两位).+[吧呀呗][！!]?$/u.test(line) ||
        /^(?:愿不愿意|能不能|可不可以|要不要|想不想)?(?:(?:跟|和)我)?(?:一起|一块)(?:去|来|走|回|坐|吃|看|聊|等|玩|出发|过去|留下).*(?:吧|呀|呗|吗|么|？|\?)[！!]?$/u.test(line);
      const direct = /^(?:请|麻烦)?(?:你们俩|你们|你俩|你二位|两位|大家|咱们|我们)/u.test(line);
      const request = /^(?:请|麻烦)(?:你们俩|你们|你俩|你|两位|大家)?(?:回答|告诉|帮|过来|等一下|等我|跟我|和我)/u.test(line);
      if (addressed.length || question || invitation || request) {
        if (addressed.length) addressed.forEach(id => targets.add(id));
        else if (invitation || direct) cast.forEach(({char}) => targets.add(char.id));
      }
      addressed = [];
    }
    return [...targets];
  }

  // Read the public transcript, so retry, temporary exit and regeneration use the same floor.
  function floorMode(row, cast) {
    if (!row || Array.isArray(row.storyUserAudience)) return 'stage';
    if (['speak','listen','stage'].includes(row.sceneFloor)) return row.sceneFloor;
    const text = String(row.content || '').trim();
    if (userReplyTargets(text,cast).length) return 'speak';
    if (/^(?:那|嗯|好|没事|，|,|\s)*(?:你们(?:俩)?(?:先|接着|继续)(?:说|聊|谈)|我(?:就|先|只想|想先|在旁边)(?:听|旁听|看看)|不用管我|先别问我|我不插话)/u.test(text)
        && !/[?？]/u.test(text)) return 'listen';
    if (!text || /^(?:（[^）]*）|\([^)]*\))$/u.test(text)) return 'stage';
    if (/[?？]|[吗呢么][。！!]?$/u.test(text)) return 'speak';
    const clauses = text.split(/[，,。；;！!\n]+/u).map(c=>c.trim()).filter(Boolean);
    if (clauses.length && clauses.every(content=>Object.values(sceneFrame([{role:'user',content}])).some(Boolean))) return 'stage';
    const first = clauses[0] || '';
    if (cast.some(({char}) => [char.nick,char.name,char.wechatName].some(name =>
      name && first.startsWith(name) && first !== name && !/^(?:你|请|别|快|帮|听|等)/u.test(first.slice(name.length)))) &&
      !clauses.slice(1).some(c=>/^(?:我|你|咱)/u.test(c))) return 'stage';
    return 'speak';
  }

  function floorFor(rows, current, cast) {
    const mode = current ? floorMode(current,cast) : 'continue';
    if (mode === 'speak' || mode === 'listen') return mode;
    let lastPublic;
    for (let i=rows.length-1;i>=0;i--) {
      const row=rows[i];
      if (row.role === 'user') {
        const previous=floorMode(row,cast);
        if (previous === 'listen') return 'listen';
        if (previous === 'speak') break;
      } else if (!lastPublic) {
        const lines=(storedTurns(row)||[]).flatMap(t=>t.lines).filter(l=>
          ['speech','action'].includes(l.kind) && !Array.isArray(l.privateTo));
        if (lines.length) lastPublic=lines;
      }
    }
    return mode === 'continue' && lastPublic && !lastPublic.some(l=>l.toUser) ? 'include' : 'stage';
  }

  function attitudes(values, actorId, roster) {
    const byTarget = new Map();
    for (const v of Array.isArray(values) ? values : []) {
      if (!v || v.targetId === actorId) continue;
      const person=roster.find(r=>r.id === v.targetId);
      const feeling=clean(v.feeling,120);
      if (feeling && (v.targetId === null || person)) {
        byTarget.set(v.targetId,{targetId:v.targetId,name:person?.name || '用户',feeling});
      }
    }
    return [...byTarget.values()];
  }

  function carryFor(rows, actorId, roster, date) {
    let last;
    const people=new Map();
    for (const row of rows.slice(-48)) {
      if (!storedTurns(row)?.some(t=>t.speakerId === actorId) ||
          (row.presentCharIds && !row.presentCharIds.includes(actorId))) continue;
      const brief=row.sceneBriefs?.find(b=>b.actorId === actorId);
      if (!brief) continue;
      const recordedAt=date(row.createdAt);
      last={recordedAt,stance:clean(brief.stance,180),intent:clean(brief.next,240)};
      for (const v of attitudes(brief.people,actorId,roster)) people.set(v.targetId,{...v,recordedAt});
    }
    return last ? {last,people:[...people.values()]} : null;
  }

  function canHear(line, turn, actorId) {
    if (turn.speakerId === actorId) return true;
    if (line.kind === 'thought') return false;
    return !Array.isArray(line.privateTo) || line.privateTo.includes(actorId);
  }

  function cueFor(turn, recipientId) {
    return turn.lines.filter(line => ['speech','action'].includes(line.kind) && canHear(line,turn,recipientId))
      .map(line => line.text).join('\n');
  }

  // Only public directions set the shared scene. Memories, questions and private dialogue cannot move it.
  function sceneFrame(rows) {
    const frame = {location:null,timeOfDay:null};
    for (const row of rows) {
      if (row.role !== 'user' || Array.isArray(row.storyUserAudience)) continue;
      const content = String(row.content || '');
      if (/^[“「]/.test(content.trim())) continue;
      let recalling = false;
      for (const clause of content.split(/[，,。；;！!？?\n]/u)) {
        const part = clause.trim().replace(/^[(（]|[)）]$/g,'').trim();
        recalling ||= /回忆|想起|记得|当时|曾经|昨天|那天|上次|梦里/.test(part);
        if (recalling) continue;
        const time = /^(?:(?:场景时间|时间)\s*[：:]|(?:现在|此刻)(?:已经|正)?(?:是|到)?)[ \t]*(早上|清晨|上午|中午|午后|下午|傍晚|晚上|夜里|深夜|凌晨)(?:了)?$/u.exec(part);
        if (time) frame.timeOfDay = time[1];
        const place = /^(?:(?:地点|场景地点)\s*[：:]|(?:现在|此刻)?(?:我们|三人|两人|大家|所有人)(?:都)?(?:来到了?|走到了?|到了|在|位于)|(?:现在|此刻)(?:都)?在)([^：:“”「」?？]{1,45})$/u.exec(part);
        if (place && !/(?:吗|么|哪里|哪儿|何处|是不是|是否|的人|还是)/u.test(place[1]) && !/[？?]/u.test(content)) {
          frame.location = place[1].trim();
        }
      }
    }
    return frame;
  }

  function serialize(turns) { return transcript(turns); }

  const hasPublicAction = turn => turn.lines.some(line => line.kind === 'speech' || line.kind === 'action');

  function outgoingTurn(turns, index) {
    const turn = turns[index];
    if (!Number.isInteger(index) || !turn || turn.speakerId === null || turn.targetId == null || !hasPublicAction(turn)) return null;
    if (turns.slice(index + 1).some(later => later.speakerId === turn.targetId && hasPublicAction(later))) return null;
    return turn;
  }

  function openQuestion(turns) {
    for (let i=turns.length-1;i>=0;i--) {
      const turn=outgoingTurn(turns,i);
      if (turn && turn.lines.some(l=>l.kind === 'speech' && !l.toUser &&
          canHear(l,turn,turn.targetId) && /[?？]|(?:吗|呢)[。！!]?$/.test(l.text))) return i;
    }
    return null;
  }

  // Only an actor's own current tie to this identity can give them priority.
  function familiarVoice(cast,edges,owner,lastSeen) {
    const closest=edges.filter(e=>e.from?.kind === 'character' &&
      cast.some(({char})=>char.id === e.from.id) && e.to?.kind === 'user' && String(e.to.id) === String(owner) &&
      Number(e.affinity)>=70 && e.status !== 'past' && e.visibility !== 'private' &&
      (!e.facets?.length || e.facets.some(f=>f.status !== 'past' && f.visibility !== 'private')));
    closest.sort((a,b)=>b.affinity-a.affinity || (lastSeen.get(a.from.id)??-1)-(lastSeen.get(b.from.id)??-1));
    return closest[0]?.from.id;
  }

  function pendingExchange(row, cast) {
    const turns = storedTurns(row);
    if (!turns) return null;
    const turn = outgoingTurn(turns, row.sceneHandoff);
    if (!turn || !cast.some(c => c.char.id === turn.speakerId) || !cast.some(c => c.char.id === turn.targetId)) return null;
    return {
      from:turn.speakerId,
      to:turn.targetId,
      cue:turn.lines.filter(line => (line.kind === 'speech' || line.kind === 'action') && canHear(line,turn,turn.targetId))
        .map(line => line.text).join('\n').slice(-1200)
    };
  }

  function interactionPrompt(autonomous, pending) {
    let text = '\n【角色接力】发起对话或做出动作的角色写 targetId（另一位在场角色的原始 ID）。' +
      '如果该段回应本轮较早的一段，replyTo 写那段在 turns 中从 0 开始的序号。' +
      '新的发起段可以省略 replyTo。叙述、独白或对用户说话应省略 targetId 和 replyTo。' +
      '只在某个动作或请求确实留给对方下一轮处理时，用顶层 handoff 指向那段序号。没有悬而未决的接力就省略。';
    if (pending) {
      text += '\n上一轮待回应的可见动作或台词：' + JSON.stringify(pending) +
        '。若本轮继续这件事，由 to 角色对 from 角色回应，replyTo 写 "previous"。' +
        '可以回避、拒绝、谈条件、接过东西或离开，具体行为要承接 cue。';
    }
    if (autonomous) {
      text += pending
        ? '\n本轮由角色自主推进，必须在可见台词或动作中处理之前留下的接力。'
        : '\n本轮由角色自主推进，必须至少有一次角色对角色的发起与回应，两段各自有可见台词或动作，方向相反，replyTo 指向对应的发起段。';
      text += '来回应有具体后果：信息被确认或质疑、行动被接住或阻止、位置改变、约定被接受或拒绝。问候、两人各自对用户说话、互不相干的段落不算。按当前场合写，可以合作、试探、拆台或暂时搁置。';
    } else {
      text += '\n用户已经发言，优先顺着用户的剧情意图；只有自然发生的角色互动才填这些字段。';
    }
    return text;
  }

  function validReply(turn, index, turns, pending) {
    if (turn.targetId == null || !hasPublicAction(turn)) return false;
    if (turn.replyTo === 'previous') return pending && turn.speakerId === pending.to && turn.targetId === pending.from;
    if (!Number.isInteger(turn.replyTo) || turn.replyTo < 0 || turn.replyTo >= index) return false;
    const source = turns[turn.replyTo];
    return source.speakerId === turn.targetId && source.targetId === turn.speakerId && hasPublicAction(source);
  }

  function prompt(cast, needsPremise, saved, interaction) {
    const roster = cast.map(({char}) => ({ id: char.id, name: nameOf(char) }));
    const a = roster[0]?.id ?? 1;
    let instruction = '【群像演出规则】\n' +
      '先逐对核对在场角色的关系、经历和各自知道的事。保留 A 对 B、B 对 A 的不同态度。记录时间不等于旧事发生的时间；区分过去、当下及尚未证实的推测。\n' +
      '让角色按自己的目标行动。只要有两位或更多角色在场，优先推进他们彼此的因果链：一人直接向另一人说话、采取行动或设下界限，另一人作出可辨认的回应，包括反驳、回避、沉默或戒备。用户可以参与，但不是每段互动的对象或裁判；不代写用户。\n' +
      '已有强烈敌意、背叛或未解决的感情冲突时，开场就让它影响双方的选择、距离、称呼和动作。表面克制可以有明确的目的；不能无缘无故表现成友善、坦诚或已经和解。也不能凭空升级冲突或捏造旧事。\n' +
      '最新实际剧情优先于旧记忆和前情提纲。每人只用自己知道的事；私人心声、私聊和误解不自动变成他人的知识。\n';
    if (needsPremise) instruction += '先写 premise 作为本次群像的内部场景前提，再按它演出 turns。situation 交代此刻在哪里、为何碰面和待推进的矛盾。stances 分别写在场各角色对另一人的态度（stance）、眼下目标（goal）、支持这个态度的旧事（basis）。无依据写未知，不能把自己的推测写为既成事实。前提是导演笔记，不要作为台词复述。\n';
    if (saved) instruction += '【本次群像的开场前情，仅供导演参考】\n' + JSON.stringify(saved) + '\n';
    instruction += '只返回 JSON。turns 按剧情顺序排列，谁实际说话、行动或思考才有一段，可交替 A→B→A，不强制所有人轮流围着用户说话。每段只写 speakerId 对应角色自己的内容，回应请另起该角色段落。环境旁白用 speakerId:null，只能写 narration。角色发言、动作、心声分别用 speech、action、thought。返回的 ID 类型和值必须与在场名单完全一致。\n在场名单：' + JSON.stringify(roster);
    if (interaction) instruction += interactionPrompt(interaction.autonomous, interaction.pending);
    const example = { turns: [{speakerId: a, lines:[{kind:'action',text:'他挡住去路。'}, {kind:'speech',text:'你还欠我一个解释。'}]}] };
    if (interaction?.pending && interaction.autonomous) {
      const { from, to } = interaction.pending;
      example.turns = [{speakerId:to, targetId:from, replyTo:'previous', lines:[{kind:'action',text:'他把对方递来的钥匙推回去。'}]}];
    } else if (interaction?.autonomous) {
      const b = roster[1].id;
      example.turns[0].targetId = b;
      example.turns.push({speakerId:b,targetId:a,replyTo:0,lines:[{kind:'speech',text:'我会解释，但你先让我过去。'}]});
    }
    if (needsPremise) example.premise = { situation: '当前处境', stances: roster.map(person => ({
      from:person.id, to:roster.find(other => other.id !== person.id)?.id ?? null,
      basis:'已知旧事或未知', stance:'当前态度', goal:'眼下目标'
    })) };
    return instruction + '\n结构示例：' + JSON.stringify(example);
  }

  function parse(raw, cast, needsPremise, interaction) {
    const json = String(raw).trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
    const data = JSON.parse(json);
    const people = new Map(cast.map(({char}) => [char.id, char]));
    if (!Array.isArray(data?.turns) || data.turns.length > 40) throw Error('群像回复缺少有效的发言段落');
    const turns = data.turns.map(turn => {
      const id = turn?.speakerId;
      const char = people.get(id);
      if (id !== null && !char) throw Error('群像回复包含无法确认的发言者');
      if (!Array.isArray(turn.lines) || !turn.lines.length || turn.lines.length > 24) throw Error('群像发言段落格式有误');
      const lines = turn.lines.map(line => {
        const text = clean(line?.text, 4000);
        // Prefix-free continuation lines cannot turn into a second speaker heading.
        if (!text || (id === null ? line.kind !== 'narration' : !Object.hasOwn(labels, line.kind))) {
          throw Error('群像发言类型有误');
        }
        const ownLine = { kind:line.kind, text };
        if (line.toUser === true && ['speech','action'].includes(line.kind)) ownLine.toUser = true;
        if (['speech','action'].includes(line.kind) && Object.hasOwn(line,'privateTo')) {
          if (!Array.isArray(line.privateTo) || line.privateTo.some(recipient => !people.has(recipient))) {
            throw Error('无法确认私下行动的知情范围');
          }
          ownLine.privateTo = [...new Set(line.privateTo)];
        }
        return ownLine;
      });
      const item = { speakerId: id, name: char ? nameOf(char) : '场景旁白', lines };
      if (interaction && char && people.has(turn.targetId) && turn.targetId !== id && hasPublicAction(item)) {
        item.targetId = turn.targetId;
        item.replyTo = turn.replyTo;
      }
      return item;
    });
    if (!turns.some(turn => turn.speakerId !== null)) throw Error('群像回复没有在场角色发言或行动');
    let hasExchange = false;
    for (const [index, turn] of turns.entries()) {
      const responds = validReply(turn, index, turns, interaction?.pending);
      if (responds && (!interaction?.pending || turn.replyTo === 'previous')) hasExchange = true;
      if (!responds) delete turn.replyTo;
    }
    if (interaction?.autonomous && !hasExchange) {
      throw Error(interaction.pending ? '这轮没有接住上一段互动，请再点一次续写' : '这轮缺少角色之间的回应，请再点一次续写');
    }
    let premise = null;
    if (needsPremise) {
      const situation = clean(data.premise?.situation, 900);
      const stances = Array.isArray(data.premise?.stances) ? data.premise.stances.filter(s =>
        s && people.has(s.from) && (s.to === null || people.has(s.to) && s.to !== s.from)
      ).slice(0, 24).map(s => ({
        from:s.from, to:s.to, basis:clean(s.basis, 300), stance:clean(s.stance, 240), goal:clean(s.goal, 240)
      })) : [];
      if (!situation || !Array.from(people.keys()).every(id => stances.some(s => s.from === id && s.stance && s.goal && (people.size === 1 || s.to !== null)))) {
        throw Error('群像回复缺少各角色的开场处境或目标');
      }
      premise = { cast: castKey(cast), situation, stances };
    }
    return {
      content: transcript(turns), sceneTurns: turns, scenePremise: premise,
      sceneHandoff: interaction && outgoingTurn(turns, data.handoff) ? data.handoff : null,
      sceneAutonomous: interaction?.autonomous === true
    };
  }

  // Prefer a literal peer name or a typed participant ID; never use user-chat recency alone.
  function mentionsPeer(value, peer) {
    return peer.aliases.some(alias => {
      if (!/^[a-z0-9_ ]+$/i.test(alias)) return value.includes(alias);
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp('(?:^|[^a-z0-9_])' + escaped + '(?:$|[^a-z0-9_])', 'i').test(value);
    });
  }

  function peerMatches(memory, peer) {
    return (Array.isArray(memory.participants) && memory.participants.includes(peer.id)) ||
      mentionsPeer([memory.title, memory.content, ...(Array.isArray(memory.keywords) ? memory.keywords : [])].join(' '), peer);
  }

  function selectMemories(scored, limit, peers) {
    const selected = new Set();
    for (const peer of peers) {
      const matches = scored.filter(item => peerMatches(item.memory, peer));
      for (const item of matches.slice(0, 2)) selected.add(item);
    }
    // Leave the character's normal retrieval slots for recent or currently relevant events.
    for (const item of scored.slice(0, limit)) selected.add(item);
    return [...selected];
  }

  const intimateCue = /暧昧|示爱|表白|调情|亲吻|接吻|吻了|吻上|吻住|亲了|搂住|搂着|牵起|牵住|牵手|十指相扣|(?:握住|拉起|挽住).{0,8}的(?:手|胳膊)|靠在.{0,8}肩上|贴得.{0,4}近|超出朋友|超过朋友|越界|靠在.{0,8}怀里/u;

  function relationshipWatcher(cast, edges, used, pair, visibleCue, owner) {
    if (pair.length !== 2 || new Set(pair).size !== 2) return null;
    const core = root.RelationshipCore;
    const scores = new Map();
    for (const {char} of cast) {
      if (used.has(char.id) || pair.includes(char.id) || !visibleCue(char.id)) continue;
      const labels = [
        ...edges.filter(e => e.from.kind === 'character' && e.from.id === char.id && e.visibility !== 'private' &&
          (e.to.kind === 'character' && pair.includes(e.to.id) ||
            pair.includes(null) && e.to.kind === 'user' && owner != null && String(e.to.id) === String(owner)))
          .flatMap(e => core.facetsOf(e).filter(f => f.status !== 'past' && f.visibility !== 'private').map(f => f.label)),
        ...(Array.isArray(char.relations) ? char.relations : []).filter(r => r.charId != null && pair.includes(r.charId)).flatMap(r => [r.type,r.label])
      ];
      const score = labels.some(label => core?.identityMatches(label,'情侣')) ? 2 :
        Number(labels.some(label => ['暗恋','喜欢','情敌','暧昧'].some(kind => core?.identityMatches(label,kind))));
      if (score) scores.set(char.id,score);
    }
    return [...scores].sort((a,b) => b[1]-a[1])[0]?.[0] ?? null;
  }

  function readBrief(raw, sources) {
    const focus = clean(raw?.focus,240);
    const next = clean(raw?.next,240);
    const stance = clean(raw?.stance,180);
    const byId = new Map(sources.map(source => [source.id,source]));
    const evidence = [...new Set(Array.isArray(raw?.evidence) ? raw.evidence : [])].filter(id => byId.has(id)).slice(0,3).map(id => byId.get(id));
    if (!focus || !next || !stance) throw Error('角色未给出本轮重点、态度和下一步');
    if (Array.isArray(raw.evidence) && raw.evidence.length && !evidence.length) throw Error('角色引用的本轮依据无法核对');
    return {focus,stance,next,evidence};
  }

  root.EnsembleScene = {wordLimits,wordCount,wordBudget,checkWords,serialize,userAudience,userReplyTargets,canHear,cueFor,sceneFrame,floorFor,openQuestion,familiarVoice,attitudes,carryFor,castKey,prompt,parse,storedTurns,pendingExchange,mentionsPeer,selectMemories,intimateCue,relationshipWatcher,readBrief,labels};
})(window);
