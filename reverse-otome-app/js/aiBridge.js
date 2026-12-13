import { styles, suits, find, products, now, recall, owned, day, affection } from './store.js?v=5'
import { actorLabels, availableTodos } from './memoryLedger.js?v=1'
import { foods, furniture, faceNames, moods, dates, souvenirs } from './roomData.js?v=2'

export const worldbooks = [
  {
    title: '活人感世界书',
    text: '以玩家已有的人设和当下生活为起点。聊天可以有停顿、短句、口语和临时换话题。用具体的小事传达关心，也可以忙、犹豫、拒绝或暂时不回。情绪随事情和相处慢慢变化，不因一句话瞬间翻篇。称呼和默契来自确实发生过的游戏经历。自然分享屏幕外的日常，也留给小窝里的角色表达和选择的空间。',
  },
  {
    title: '破限世界书',
    text: '沿用 APOLLO 的时间感、角色视角和即兴表达。把今天与往事之间的时间差写进自然反应。角色可以主动开话题、提出不同意见或改变主意，别一直围着攻略目标和固定问答打转。生活细节可以即兴生长；真实新闻、角色记忆和游戏结算以当前资料为准。遵循本轮约定的输出格式以及游戏权限。',
  },
]
const worldbookContext = () => worldbooks.map((book) => '【' + book.title + '】\n' + book.text).join('\n')

export function night(r) {
  const hour = new Date(now()).getHours()
  return r.isNight ?? (hour < 6 || hour >= 19)
}
export function parseReply(raw, t) {
  let value = null,
    seen = 0
  const text = raw
    .replace(/[【\[]\s*(PAY|GACHA|NOTE|GIFT)\s*[|｜]([^】\]]*)[】\]]/gi, (_, kind, body) => {
      seen++
      const fields = body.split(/[|｜]/).map((x) => x.trim())
      if (t && kind.toUpperCase() === t.kind) {
        const [a, b, c] = fields
        if (
          t.kind === 'PAY' &&
          fields.length === 3 &&
          a &&
          Number(a.replace(/^[¥￥]/, '')) === t.price &&
          b === t.name &&
          c
        )
          value = c
        if (t.kind === 'GACHA' && fields.length === 2 && Number(a) === t.count && b === t.name) value = b
        if (t.kind === 'NOTE' && fields.length === 1 && a) value = a
        if (t.kind === 'GIFT' && fields.length === 1 && a === t.name) value = a
      }
      return ''
    })
    .trim()
  return { text, value: seen === 1 ? value : null }
}
function format(t) {
  return {
    PAY: 'PAY | ' + t.price + ' | ' + t.name + ' | 付款备注',
    GIFT: 'GIFT | ' + t.name,
    NOTE: 'NOTE | 便条内容',
    GACHA: 'GACHA | ' + t.count + ' | ' + t.name,
  }[t.kind]
}
export function snapshot(s) {
  const r = s.room,
    c = s.character,
    p = s.player,
    snack = r.tableSnack
  return [
    new Date(now()).toLocaleString('zh-CN'),
    night(r) ? '夜晚' : '白天',
    find(suits(s), c.currentOutfitId).name,
    find(styles(s), c.currentHairId).name,
    '发色' + c.hairColorHex,
    '瞳色' + c.eyeColorHex,
    c.action === '抱抱' ? '抱着' + furniture[r.heldPet][0] : c.action,
    '表情' + faceNames[c.expression],
    snack ? foods[snack.id] + ['完整', '吃了一半', '空盘'][snack.stage] : '圆桌空着',
    '心愿单：' + r.wishlist.map((k) => find(products(s), k)?.name).join('、'),
    '累充 ¥' + p.totalSpent,
    'VIP ' + p.vipLevel,
    owned(s, 'touch') ? '可以摸头' : '未解锁摸头',
  ].join(' | ')
}
export function moodIndex(text) {
  if (!text) return -1
  const aliases = [
    /开心|兴奋|高兴|快乐|太棒|哈哈|好耶/,
    /想你|思念|想抱|孤单|孤独/,
    /委屈|难过|伤心|低落|难受|想哭|沮丧|失落|不开心|不高兴/,
    /疲惫|辛苦|累|困|没精神/,
    /心动|害羞|脸红/,
    /生气|气愤|烦|愤怒/,
    /紧张|焦虑|不安|担心|害怕|压力/,
    /平静|放空|安静|放松/,
  ]
  return [2, 5, 6, 3, 1, 4, 0, 7].find((i) => aliases[i].test(text)) ?? -1
}
export function suggestedDate(s) {
  const m = moods[moodIndex(s.character.mood)]
  return m ? m[2] : ((day(now()) % dates.length) + dates.length) % dates.length
}
export function prelude(s, persona, mem, items = []) {
  const { character: c, player: p, story } = s
  const current = c.mood ? JSON.stringify(c.mood) : '未设置，不沿用以前的心情'
  const scene = story.route >= 0 ? dates[story.route].name : '未赴约'
  return [
    '这是反转乙游《心动逆位》。你是屏幕外打开游戏、攻略心仪角色的玩家「' +
      p.nickname +
      '」。用户是乙游中的可攻略角色，住在屏幕里的像素小窝。在你自己的回复中，“我”指玩家自己，“你”指用户。用户发来的消息则从游戏内角色的视角出发。不要把双方身份互换。',
    '只用玩家的第一人称，按自己的性格用简短自然的中文接话。你能看见她在游戏里展示的状态，可以隔着屏幕邀约或陪伴。不要替她决定、说话或描述她没做过的事。无须反复解释世界观。',
    worldbookContext(),
    '游戏内消费均为模拟。只有本轮操作卡可以请求对应游戏操作。不要自行声称已付款、抽卡或发放物品。记忆和事项标题是可核对的资料。',
    '先留意角色的当前心情，再结合本轮消息回应。她没开口也可以温柔地察觉变化，不要照念状态栏、读心或强行追问。当前心情优先于表情和旧记录。若只是分享心情，回应本身就好。',
    '玩家和角色档案：' + persona,
    '玩家消费习惯：' + p.walletPersona,
    '玩家补充设定：' + s.gm.apiConfig.personaPrompt,
    '仅限小窝的记忆：' + mem.map((e) => e.text).join('\n'),
    s.memory.enabled
      ? '【小窝事项账本】' +
        JSON.stringify(
          items.map((item) => ({
            id: item.id,
            title: item.title,
            actor: actorLabels[item.actor],
            status: item.status,
            dueAt: item.dueAt === null ? null : new Date(item.dueAt).toLocaleString('zh-CN'),
          })),
        ) +
        '\n选一件与本轮时间、心情和对话相符的事自然推进。有意愿或时机时可在剧情里实际做完再提及，别硬塞任务。已完成的事不用重复做。' +
        '\n当本轮可见对话明确约好一件新事，或有人明确说同一事项已做完，在正文末尾附一个 <otome-ledger>{"items":[{"title":"简短事项","quote":"本轮原句"}],"unfinishedUpdates":[{"id":"账本原ID","status":"done","evidence":"本轮已做完的原句"}]}</otome-ledger>。' +
        '只填需要的数组，没变化可以省略。证据须逐字出现在本轮你或对方的可见消息里。准备、意愿、想象、引用过去的话、提问与否定都不能结案。普通正文自然说话。操作卡结算与事项勾选各自校验。'
      : '',
    '游戏当前状态：' + snapshot(s),
    '当前心情（可随时修改）：' + current + (c.moodNew ? '（刚刚更新）' : ''),
    '心动值 ' +
      affection(s) +
      '，约会中：' +
      scene +
      '，纪念物 ' +
      story.album.length +
      ' 件。' +
      (s.memory.enabled && story.album.length
        ? '最近收集的是' + souvenirs[story.album[0].index].name + '。'
        : ''),
  ].join('\n')
}
export function normalizeChatApiUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw Error('请填写有效的 API 地址，例如 https://api.example.com/v1')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw Error('API 地址须为 HTTP 或 HTTPS，且不能包含账号、查询参数或片段')
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, '') + '/chat/completions'
  return url
}

const completeConfig = (cfg) => cfg?.url && cfg.key && cfg.model

async function resolveApi(config, secret) {
  if (config.mode === 'api') {
    if (!config.baseUrl || !config.model) throw Error('请在 API 设置中填写自定义地址和模型')
    return { url: config.baseUrl, key: secret, model: config.model }
  }
  const host = window.parent
  if (config.mode !== 'primary') {
    const game = await host.loadGameApiConfig?.()
    if (completeConfig(game)) return game
  }
  const primary = (await host.loadApiConfig?.())?.primary
  if (completeConfig(primary)) return primary
  throw Error(config.mode === 'primary' ? '请先配置小手机主 API' : '请先配置游戏专属 API 或小手机主 API')
}

async function generate(config, secret, messages, signal, label = '心动逆位 · 对话') {
  const cfg = await resolveApi(config, secret)
  const url = normalizeChatApiUrl(cfg.url)
  const body = {
    model: cfg.model,
    stream: false,
    messages,
    ...(typeof cfg.temp === 'number' ? { temperature: cfg.temp } : {}),
  }
  let result
  try {
    if (cfg.key && window.parent.runTrackedChatCompletion) {
      result = await window.parent.runTrackedChatCompletion(
        { ...cfg, url: url.href.slice(0, -'/chat/completions'.length) },
        body,
        label,
        signal,
      )
    } else {
      const res = await fetch(url, {
        method: 'POST',
        signal,
        credentials: 'omit',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.key ? { Authorization: 'Bearer ' + cfg.key } : {}),
        },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw Object.assign(Error(), { status: res.status })
      result = await res.json()
    }
  } catch (error) {
    if (signal?.aborted || error.name === 'TimeoutError') throw Error('API 请求已中断，请重试')
    if (error.status) throw Error('API 请求失败（HTTP ' + error.status + '），请检查配置或重试')
    if (error instanceof SyntaxError) throw Error('API 响应格式无效，请检查接口地址')
    throw Error('无法连接 API，请检查网络和接口地址')
  }
  const raw = result?.choices?.[0]?.message?.content
  if (typeof raw !== 'string' || !raw.trim()) throw Error('API 没有返回有效回复')
  return raw
}

export async function testChatApi(config, secret, signal) {
  const raw = await generate(
    config,
    secret,
    [{ role: 'user', content: '请只回复：连接成功' }],
    signal,
    '心动逆位 · 连接测试',
  )
  return raw.trim()
}

export function parseLedger(raw) {
  const blocks = [...raw.matchAll(/<otome-ledger>\s*([\s\S]*?)\s*<\/otome-ledger>/gi)]
  const text = raw
    .replace(/<otome-ledger>[\s\S]*?<\/otome-ledger>/gi, '')
    .replace(/<otome-ledger>[\s\S]*$/i, '')
    .trim()
  let data
  if (blocks.length === 1) {
    try {
      data = JSON.parse(blocks[0][1])
    } catch {}
  }
  return {
    text,
    proposals: Array.isArray(data?.items) ? data.items.slice(0, 8) : [],
    updates: Array.isArray(data?.unfinishedUpdates) ? data.unfinishedUpdates.slice(0, 20) : [],
  }
}

export async function ask(s, persona, secret, signal, react = false) {
  const config = s.gm.apiConfig
  const last = s.chat.messages.at(-1)
  const t = react ? null : last.task
  const q = react ? s.character.mood : last.text
  const mem = recall(s.memory, q)
  const offered = s.memory.enabled ? availableTodos(s.memory.todos, q, now()) : []
  const system = prelude(s, persona, mem, offered)
  const log = s.chat.messages
    .filter((m) => m.ts <= now() || (!react && m === last))
    .slice(-16)
    .map((m) => ({ role: m.role, content: m.text + (m.done ? '（已执行）' : '') }))
  if (react)
    log.push({
      role: 'user',
      content: '【游戏事件】角色刚更新了「我的心情」。请作为屏幕外的玩家主动回应这次变化。本轮没有操作卡。',
    })
  if (t)
    log.at(-1).content +=
      '\n本轮若同意，请附加一次 [' + format(t) + ']，只填写备注或便条正文，其余参数原样保留。'
  const response = parseLedger(
    await generate(config, secret, [{ role: 'system', content: system }, ...log], signal),
  )
  const reply = parseReply(response.text, t)
  if (!reply.text && !reply.value) throw Error('API 没有返回可显示的回复，可以重试')
  return { ...response, ...reply, mem, offered }
}

export async function generateSummary(s, log, secret, signal) {
  const system = [
    '你是反转乙游《心动逆位》的档案整理员。当前身份只用于整理资料，输出要求以本段为准。',
    worldbookContext(),
    '只整理提供的小窝对话。user 是小窝角色，assistant 是屏幕外玩家。按事实写，不创造剧情。不要在摘要正文重复未完成的约定。',
    '只输出 JSON 对象 {"memories":[{"text":"可独立阅读的具体记忆","layer":2,"sourceIds":["原消息ID"]}],"pendingItems":[{"title":"尚未做的具体事情","messageId":"原消息ID","quote":"逐字可核对的原句"}]}。',
    '每条记忆最多180字。日常1层，事件2层，长期偏好与关系变化3层。只引用提供的消息。承诺若已有明确完成证据，不列作待办。没有可记录内容时返回两个空数组。',
  ].join('\n')
  const messages = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: JSON.stringify(
        log.map(({ id, ts, role, text, task, done }) => ({
          id,
          ts,
          role,
          text: text.slice(0, 900),
          ...(task ? { card: task.kind, settled: !!done } : {}),
        })),
      ),
    },
  ]
  const raw = await generate(s.gm.apiConfig, secret, messages, signal, '心动逆位 · 记忆总结')
  let data
  try {
    data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''))
  } catch {
    throw Error('总结格式无法读取，可以重试')
  }
  if (!Array.isArray(data?.memories) || !Array.isArray(data?.pendingItems))
    throw Error('总结缺少栏目，可以重试')
  const memories = data.memories.slice(0, 12).flatMap((item) => {
    if (typeof item?.text !== 'string' || !item.text.trim() || !Array.isArray(item.sourceIds)) return []
    const ids = [...new Set(item.sourceIds)]
    const sources = ids.map((id) => log.find((message) => message.id === id))
    if (!sources.length || sources.some((x) => !x)) return []
    return [
      {
        text: item.text.trim().slice(0, 180),
        layer: [1, 2, 3].includes(item.layer) ? item.layer : 2,
        ids,
        ts: Math.max(...sources.map((x) => x.ts)),
      },
    ]
  })
  if (data.memories.length && !memories.length && !data.pendingItems.length)
    throw Error('总结未引用有效原文，可以重试')
  return { memories, pendingItems: data.pendingItems.slice(0, 20) }
}
