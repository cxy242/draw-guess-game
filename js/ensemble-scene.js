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

  function storedTurns(row) {
    if (Array.isArray(row?.sceneTurns) && row.sceneTurns.every(t => t && Array.isArray(t.lines)) &&
        transcript(row.sceneTurns) === row.content) return row.sceneTurns;
    return null;
  }

  function prompt(cast, needsPremise, saved) {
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
    const example = { turns: [{speakerId: a, lines:[{kind:'action',text:'他挡住去路。'}, {kind:'speech',text:'你还欠我一个解释。'}]}] };
    if (needsPremise) example.premise = { situation: '当前处境', stances: roster.map(person => ({
      from:person.id, to:roster.find(other => other.id !== person.id)?.id ?? null,
      basis:'已知旧事或未知', stance:'当前态度', goal:'眼下目标'
    })) };
    return instruction + '\n结构示例：' + JSON.stringify(example);
  }

  function parse(raw, cast, needsPremise) {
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
        return { kind: line.kind, text };
      });
      return { speakerId: id, name: char ? nameOf(char) : '场景旁白', lines };
    });
    if (!turns.some(turn => turn.speakerId !== null)) throw Error('群像回复没有在场角色发言或行动');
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
    return { content: transcript(turns), sceneTurns: turns, scenePremise: premise };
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

  root.EnsembleScene = {castKey, prompt, parse, storedTurns, mentionsPeer, selectMemories, labels};
})(window);
