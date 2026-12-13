const actorRoles = ['user', 'assistant', 'both']
const maxTitle = 100
const maxProof = 220
const normalize = (value) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '')

export const actorLabels = { user: '小窝里的我', assistant: '屏幕外玩家', both: '我们一起' }

export function validLedger(items) {
  const proof = (x) =>
    x && typeof x.messageId === 'string' && typeof x.quote === 'string' && x.quote.length <= maxProof
  return (
    new Set(items.map((x) => x?.id)).size === items.length &&
    items.every(
      (x) =>
        x &&
        typeof x.id === 'string' &&
        /^[\w-]{1,80}$/.test(x.id) &&
        typeof x.title === 'string' &&
        !!x.title.trim() &&
        x.title.length <= maxTitle &&
        actorRoles.includes(x.actor) &&
        Number.isFinite(x.createdAt) &&
        (x.dueAt === null || Number.isFinite(x.dueAt)) &&
        Number.isSafeInteger(x.revision) &&
        x.revision >= 0 &&
        (x.source === null || proof(x.source)) &&
        (x.status === 'pending'
          ? x.completion === null
          : x.status === 'done' &&
            Number.isFinite(x.completion?.at) &&
            (x.completion.kind === 'manual' || (x.completion.kind === 'dialogue' && proof(x.completion)))),
    )
  )
}

function dueFromQuote(text, ts) {
  const date = new Date(ts)
  const relative = text.match(/今天|今晚|明早|明晚|明天|后天/)
  const clock = text.match(
    /(凌晨|早上|上午|中午|下午|晚上)?\s*([01]?\d|2[0-3])(?::([0-5]\d)|点(?:([0-5]?\d)分)?)/,
  )
  if (!relative || !clock) return null
  let hour = Number(clock[2])
  const minutes = Number(clock[3] || clock[4] || 0)
  if ((/下午|晚上|中午/.test(clock[1] || '') || (!clock[1] && /晚/.test(relative[0]))) && hour < 12)
    hour += 12
  date.setDate(date.getDate() + (relative[0] === '后天' ? 2 : /明/.test(relative[0]) ? 1 : 0))
  date.setHours(hour, minutes, 0, 0)
  return date.getTime()
}

export function addTodo(items, title, actor, createdAt, dueAt = null, source = null) {
  title = typeof title === 'string' ? title.trim().slice(0, maxTitle) : ''
  if (!normalize(title) || !actorRoles.includes(actor)) return false
  const sameSource = (x) =>
    source &&
    x.source?.messageId === source.messageId &&
    (normalize(x.source.quote) === normalize(source.quote) || normalize(x.title) === normalize(title))
  const samePending = (x) =>
    x.status === 'pending' && x.actor === actor && normalize(x.title) === normalize(title)
  if (items.some((x) => sameSource(x) || samePending(x))) return false
  items.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : crypto.getRandomValues(new Uint32Array(3)).join('-'),
    title,
    actor,
    status: 'pending',
    createdAt,
    dueAt,
    source,
    completion: null,
    revision: 0,
  })
  return true
}

export function toggleTodo(item, time) {
  const complete = item.status !== 'done'
  item.status = complete ? 'done' : 'pending'
  item.completion = complete ? { at: time, kind: 'manual' } : null
  item.revision++
}

function groundedQuote(value, message) {
  const quote = typeof value === 'string' ? value.trim() : ''
  return quote.length >= 3 && quote.length <= maxProof && message?.text.includes(quote) ? quote : ''
}

function scopeOfQuote(text, quote) {
  // Check the surrounding sentence too. "如果我练完琴" cannot be evidence for "我练完琴".
  const index = text.indexOf(quote)
  const boundary = /[。！？!?；;\n]/
  const before = text.slice(0, index).split(boundary).at(-1)
  const after = text.slice(index + quote.length).split(boundary)[0]
  const question = /^[？?]/.test(text.slice(index + quote.length + after.length))
  return question ? '' : before + quote + after
}

function ownerFromQuote(quote, role) {
  if (/我们|咱们|一起/.test(quote)) return 'both'
  if (/^(?:(?:今天|今晚|明天|后天|刚才)\s*)?你|^答应我/.test(quote))
    return role === 'user' ? 'assistant' : 'user'
  return role
}

export function capturePromise(items, proposal, message) {
  const quote = groundedQuote(proposal?.quote, message)
  const sentence = quote && scopeOfQuote(message.text, quote)
  if (
    !sentence ||
    message.task ||
    typeof proposal.title !== 'string' ||
    !related(proposal.title, quote) ||
    /已经|还没|不打算|不准备|不用|取消|如果|假如|要是|可能|也许|要不要|记得我喜欢/.test(sentence) ||
    !/要|会|答应|约好|说好|计划|记得|别忘|准备|打算|一起/.test(sentence)
  )
    return null
  return addTodo(
    items,
    proposal.title,
    ownerFromQuote(sentence.trim(), message.role),
    message.ts,
    dueFromQuote(sentence, message.ts),
    { messageId: message.id, quote },
  )
}

export function localPromises(message) {
  if (message.task) return []
  const pattern =
    /^(?:(今天|今晚|明早|明晚|明天|后天)[^，。！；]{0,12}?)?(我|我们|咱们|你)?(?:还要|要记得|说好|约好|答应你|答应我|打算|准备|会|要|记得|别忘)(.{2,65})$/
  return message.text
    .split(/[。！；\n]/)
    .map((sentence) => sentence.trim())
    .flatMap((quote) => {
      const match = quote.match(pattern)
      return match ? [{ title: match[3].trim(), quote }] : []
    })
    .slice(0, 4)
}

const incomplete =
  /准备|打算|计划|将要|以后|待会|还没|尚未|并未|没能|没有|未完成|如果|假如|要是|明天|后天|才开始|正在|只是想|以为|没做|没练|没写|没交|吗[？?]?$/
const completed = /结束了|完了|完毕|完成|做好了|做完|练完|写完|看完|听完|发了|交了|交给了|带来了|送到了|付了/
function actionWords(text) {
  return normalize(
    text
      .replace(
        /这次|我们|你们|一起|那个|这件事|答应|已经|刚刚|刚才|今天|明天|终于|确实|完成|完毕|结束|正在|好了|准备|练完|写完|做完|了/g,
        (part) => (['练完', '写完', '做完'].includes(part) ? part[0] : ''),
      )
      .replace(/完/g, ''),
  )
}
function related(title, sentence) {
  const key = actionWords(title)
  const text = actionWords(sentence)
  if (key.length < 2) return false
  if (text.includes(key)) return true
  if (key.length === 2 && text.includes(key[1] + key[0])) return true
  const words = Array.from(key.slice(1), (_, i) => key.slice(i, i + 2))
  return words.some((word) => text.includes(word) && !/^(练习|一下|一次|我的|你的|去把|把它)$/.test(word))
}

function completionQuote(item, evidence, message) {
  const quote = groundedQuote(evidence, message)
  const sentence = quote && scopeOfQuote(message.text, quote)
  if (
    !sentence ||
    message.task ||
    incomplete.test(sentence) ||
    /^(转述|引用|比如|假装)|[“「『]/.test(sentence) ||
    !completed.test(sentence) ||
    !related(item.title, sentence)
  )
    return ''
  if (item.actor !== 'both' && ownerFromQuote(sentence.trim(), message.role) !== item.actor) return ''
  return quote
}

export function availableTodos(items, query, now) {
  const score = (x) => Number(related(x.title, query))
  const visible = items.filter((x) => x.createdAt <= now)
  const pending = visible
    .filter((x) => x.status === 'pending' || x.completion.at > now)
    .sort(
      (a, b) =>
        score(b) - score(a) || (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) || b.createdAt - a.createdAt,
    )
    .slice(0, 20)
    .map((x) => ({ ...x, status: 'pending' }))
  const done = visible
    .filter((x) => x.status === 'done' && x.completion.at <= now)
    .sort((a, b) => score(b) - score(a) || b.completion.at - a.completion.at)
    .slice(0, 8)
  return [...pending, ...done]
}

export function localCompletions(items, message) {
  if (!message || message.task) return []
  const quotes = message.text
    .split(/[。！？!?；;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
  return items
    .filter((item) => item.status === 'pending')
    .flatMap((item) => {
      const evidence = quotes.find((quote) => completionQuote(item, quote, message))
      return evidence ? [{ id: item.id, status: 'done', evidence }] : []
    })
}

export function applyLedgerReply(items, offered, input, reply, proposals, updates) {
  const result = []
  const suggestions = [...updates, ...localCompletions(offered, input), ...localCompletions(offered, reply)]
  for (const change of suggestions) {
    if (change?.status !== 'done') continue
    const before = offered.find((x) => x.id === change.id && x.status === 'pending')
    const item = before && items.find((x) => x.id === before.id && x.revision === before.revision)
    if (item?.status !== 'pending') continue
    for (const message of [input, reply]) {
      const quote = message && completionQuote(item, change.evidence, message)
      if (!quote) continue
      item.status = 'done'
      item.revision++
      item.completion = { kind: 'dialogue', at: message.ts, messageId: message.id, quote }
      result.push(item.title)
      break
    }
  }
  for (const message of [input, reply]) {
    if (!message) continue
    for (const proposal of [...localPromises(message), ...proposals.slice(0, 8)])
      capturePromise(items, proposal, message)
  }
  return result
}
