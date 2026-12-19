'use strict'
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const scrypt = require('node:util').promisify(crypto.scrypt)
const random = () => crypto.randomBytes(32).toString('base64url')
const digest = (s) => crypto.createHash('sha256').update(s).digest('hex')
const minute = 60000,
  day = 1440 * minute
function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}
function contact(value) {
  const raw = String(value ?? '')
    .trim()
    .toLowerCase()
  if (raw.length <= 254 && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(raw)) return raw
  const number = raw.replace(/[\s()-]/g, '')
  if (/^1[3-9]\d{9}$/.test(number)) return '+86' + number
  if (/^\+[1-9]\d{7,14}$/.test(number)) return number
  fail(400, '请输入有效的邮箱或带国际区号的手机号')
}
function method(to) {
  return to.includes('@') ? 'email' : 'sms'
}
function mask(to) {
  const [name, domain] = to.split('@')
  return domain ? name.slice(0, 2) + '•••@' + domain : to.slice(0, 3) + '••••' + to.slice(-4)
}
function providers(env) {
  const send = {}
  if (env.RESEND_API_KEY && env.WW_MAIL_FROM)
    send.email = async (to, code) => {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
        headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.WW_MAIL_FROM,
          to: [to],
          subject: '月月小手机 · 验证码',
          text:
            '你的验证码为 ' + code + '，5 分钟内有效。请勿转发给任何人。如果不是你本人操作，请忽略此邮件。',
        }),
      })
      if (!r.ok) throw Error('email')
    }
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM)
    send.sms = async (to, code) => {
      const sid = env.TWILIO_ACCOUNT_SID
      const r = await fetch(
        'https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(sid) + '/Messages.json',
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(12000),
          headers: {
            Authorization: 'Basic ' + Buffer.from(sid + ':' + env.TWILIO_AUTH_TOKEN).toString('base64'),
          },
          body: new URLSearchParams({
            To: to,
            From: env.TWILIO_FROM,
            Body: '【月月小手机】验证码 ' + code + '，5 分钟内有效，切勿转发。',
          }),
        },
      )
      if (!r.ok) throw Error('sms')
    }
  return send
}
function openStore(file) {
  if (!file || !path.isAbsolute(file)) throw Error('WW_ACCOUNT_DB 必须是网站目录外的绝对路径')
  const root = fs.realpathSync(__dirname)
  const folder = path.dirname(file)
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 })
  if (
    !path.relative(root, fs.realpathSync(folder)).startsWith('..' + path.sep) &&
    path.relative(root, fs.realpathSync(folder)) !== '..'
  )
    throw Error('账号库不可放进网站目录')
  if (fs.existsSync(file) && fs.lstatSync(file).isSymbolicLink()) throw Error('账号库不能使用符号链接')
  const db = new DatabaseSync(file)
  fs.chmodSync(file, 0o600)
  db.exec(`PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,address TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,secret TEXT NOT NULL,created INTEGER,disabled INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS invites(id INTEGER PRIMARY KEY,hash TEXT UNIQUE NOT NULL,hint TEXT,expires INTEGER,used TEXT,revoked INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS challenges(address TEXT PRIMARY KEY,purpose TEXT,invite TEXT,nonce TEXT,proof TEXT,expires INTEGER,tries INTEGER);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,account TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS limits(id TEXT PRIMARY KEY,count INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS keys(name TEXT PRIMARY KEY,value TEXT);`)
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function issue() {
    const code = 'YY-' + crypto.randomBytes(12).toString('hex').toUpperCase().match(/.{4}/g).join('-')
    const expires = Date.now() + 7 * day
    run('INSERT INTO invites(hash,hint,expires) VALUES (?,?,?)', digest(code), code.slice(-4), expires)
    return { code, expires }
  }
  return { db, get, run, transaction, issue }
}
function makeAccess(env = process.env, send = providers(env)) {
  if (!env.WW_ORIGIN) throw Error('请先设置 WW_ORIGIN、WW_ACCOUNT_DB、WW_OWNER 和验证码服务')
  const origin = new URL(env.WW_ORIGIN)
  const secure = origin.protocol === 'https:'
  if (origin.origin !== env.WW_ORIGIN || (!secure && !['localhost', '127.0.0.1'].includes(origin.hostname)))
    throw Error('WW_ORIGIN 需填写完整 HTTPS 站点来源，不带结尾斜线')
  const owner = contact(env.WW_OWNER)
  if (!send[method(owner)]) throw Error('请先配置站主所用的验证码通道')
  const { db, get, run, transaction, issue } = openStore(env.WW_ACCOUNT_DB)
  run("INSERT OR IGNORE INTO keys VALUES('otp',?)", random())
  const key = get("SELECT value FROM keys WHERE name='otp'").value
  const proof = (nonce, otp) =>
    crypto
      .createHmac('sha256', key)
      .update(nonce + ':' + otp)
      .digest('hex')
  const cookie = secure ? '__Host-ww_session' : 'ww_development'
  const cookieValue = (token, ttl) =>
    cookie + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + ttl + (secure ? '; Secure' : '')
  const sessionHash = (req) =>
    digest(
      (req.headers.cookie || '')
        .split(/;\s*/)
        .find((v) => v.startsWith(cookie + '='))
        ?.slice(cookie.length + 1) || '',
    )
  const user = (req) =>
    get(
      'SELECT u.* FROM sessions s JOIN users u ON u.id=s.account WHERE s.hash=? AND s.expires>? AND u.disabled=0',
      sessionHash(req),
      Date.now(),
    )
  const info = (u) => (u ? { id: u.id, name: mask(u.address), owner: u.address === owner } : null)
  const activeInvite = (hash) =>
    get(
      'SELECT id FROM invites WHERE hash=? AND used IS NULL AND revoked=0 AND (expires IS NULL OR expires>?)',
      hash,
      Date.now(),
    )
  function limit(name, max, period) {
    const now = Date.now()
    const row = get(
      `INSERT INTO limits(id,count,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET
    count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,
    expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count`,
      digest(name),
      now + period,
      now,
      now,
    )
    if (row.count > max) fail(429, '请求过于频繁，请稍后重试')
  }
  let running = 0
  async function password(value, salt) {
    if (typeof value !== 'string' || value.length < 10 || value.length > 128)
      fail(400, '密码长度需为 10 至 128 位')
    if (running >= 3) fail(429, '登录繁忙，请稍后重试')
    running++
    try {
      return (await scrypt(value, salt, 64, { N: 65536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 })).toString(
        'hex',
      )
    } finally {
      running--
    }
  }
  async function read(req) {
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) fail(415, '请求格式无效')
    let data = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      data += chunk
      if (data.length > 4096) fail(413, '请求过长')
    }
    try {
      const body = JSON.parse(data)
      if (body && typeof body === 'object' && !Array.isArray(body)) return body
    } catch {}
    fail(400, '请求格式无效')
  }
  async function api(req, res, endpoint, u) {
    const reply = (value, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(value))
    }
    if (req.method === 'GET' && endpoint === 'me')
      return reply({ user: info(u), channels: Object.keys(send) })
    if (req.method === 'GET' && endpoint === 'list' && u?.address === owner) {
      return reply({
        invites: db
          .prepare(
            'SELECT id,hint,expires,revoked,used IS NOT NULL AS used FROM invites ORDER BY id DESC',
          )
          .all(),
        members: db
          .prepare('SELECT id,address,created,disabled FROM users WHERE address<>? ORDER BY created DESC')
          .all(owner)
          .map((v) => ({ ...v, address: mask(v.address) })),
      })
    }
    if (req.method !== 'POST' || req.headers.origin !== origin.origin) fail(403, '请求来源无效')
    const body = await read(req)
    if (endpoint === 'logout') {
      run('DELETE FROM sessions WHERE hash=?', sessionHash(req))
      res.setHeader('Set-Cookie', cookieValue('', 0))
      return reply({ ok: true })
    }
    const ip =
      env.WW_PROXY === '1' ? req.headers['x-real-ip'] || req.socket.remoteAddress : req.socket.remoteAddress
    limit('all:' + ip, 100, minute)
    if (['issue', 'import', 'revoke', 'member'].includes(endpoint)) {
      if (u?.address !== owner || user(req)?.address !== owner) fail(403, '仅站主可操作')
      if (endpoint === 'issue') return reply(issue())
      if (endpoint === 'import') {
        const codes = body.codes
        if (
          !Array.isArray(codes) || !codes.length || codes.length > 100 ||
          codes.some((code) => typeof code !== 'string' || !/^YY(?:-[0-9A-F]{4}){6}$/.test(code))
        ) fail(400, '请选择 1 至 100 枚完整的月月邀请码')
        const expires = null // Imported invitations never expire.
        const added = transaction(() => {
          // Never replace an earlier redemption, revocation or expiry.
          const insert = db.prepare(
            'INSERT INTO invites(hash,hint,expires) VALUES (?,?,?) ON CONFLICT(hash) DO NOTHING',
          )
          let count = 0
          for (const code of codes) count += insert.run(digest(code), code.slice(-4), expires).changes
          return count
        })
        return reply({ added, skipped: codes.length - added, expires })
      }
      if (endpoint === 'revoke')
        run('UPDATE invites SET revoked=1 WHERE id=? AND used IS NULL', Number(body.id))
      if (endpoint === 'member')
        transaction(() => {
          const id = String(body.id)
          if (id === u.id) fail(400, '不能停用站主')
          run('UPDATE users SET disabled=? WHERE id=? AND address<>?', body.disabled ? 1 : 0, id, owner)
          run('DELETE FROM sessions WHERE account=?', id)
        })
      return reply({ ok: true })
    }
    if (!['send', 'register', 'login', 'reset'].includes(endpoint)) fail(404, '无此操作')
    const address = contact(body.address)
    const channel = method(address)
    const invite = digest(
      String(body.invite || '')
        .trim()
        .toUpperCase(),
    )
    const now = Date.now()
    const account = get('SELECT * FROM users WHERE address=?', address)
    if (endpoint === 'send') {
      const action = body.purpose
      if (!send[channel]) fail(503, '该验证通道尚未开通')
      if (!['register', 'reset'].includes(action)) fail(400, '请选择验证码用途')
      limit('send-ip:' + ip, 20, 60 * minute)
      if (action === 'register') {
        if (!activeInvite(invite)) fail(400, '邀请码无效、已过期或已被使用')
        limit('invite:' + invite, 6, 60 * minute)
      }
      limit('once:' + address, 1, minute)
      limit('daily:' + address, 8, day)
      const answer = {
        ok: true,
        message: action === 'register' ? '验证码已发送，5 分钟有效。' : '若账号可用，将收到验证码。',
      }
      if (action === 'reset' && (!account || account.disabled)) return reply(answer)
      if (action === 'register' && account) fail(409, '该账号已注册，请登录')
      const nonce = random(),
        code = String(crypto.randomInt(1000000)).padStart(6, '0')
      run(
        'INSERT OR REPLACE INTO challenges VALUES(?,?,?,?,?,?,0)',
        address,
        action,
        action === 'register' ? invite : '',
        nonce,
        proof(nonce, code),
        now + 5 * minute,
      )
      try {
        await send[channel](address, code)
      } catch {
        run('DELETE FROM challenges WHERE nonce=?', nonce)
        fail(503, '发送未成功，请稍后重试或联系站主')
      }
      return reply(answer)
    }
    limit('attempts:' + ip, 45, 15 * minute)
    limit(endpoint + ':' + address, 10, 15 * minute)
    const token = random()
    let id
    if (endpoint === 'login') {
      const hash = await password(body.password, account?.salt || random())
      const live = get('SELECT * FROM users WHERE address=?', address)
      if (!live || live.disabled || !crypto.timingSafeEqual(Buffer.from(live.secret), Buffer.from(hash)))
        fail(401, '账号或密码错误，或账号已停用')
      id = live.id
    } else {
      const record = get('SELECT * FROM challenges WHERE address=?', address)
      if (
        !record ||
        record.tries >= 5 ||
        record.expires <= now ||
        record.purpose !== endpoint ||
        (endpoint === 'register' && record.invite !== invite)
      )
        fail(400, '请重新获取验证码')
      if (
        !crypto.timingSafeEqual(
          Buffer.from(record.proof),
          Buffer.from(proof(record.nonce, String(body.code))),
        )
      ) {
        run('UPDATE challenges SET tries=tries+1 WHERE nonce=?', record.nonce)
        fail(400, '验证码错误或已失效')
      }
      const salt = random(),
        secret = await password(body.password, salt)
      id = transaction(() => {
        if (
          !run('DELETE FROM challenges WHERE nonce=? AND expires>? AND tries<5', record.nonce, Date.now())
            .changes
        )
          fail(400, '验证码已失效')
        if (endpoint === 'reset') {
          if (
            !account ||
            !run('UPDATE users SET salt=?,secret=? WHERE id=? AND disabled=0', salt, secret, account.id)
              .changes
          )
            fail(400, '账号不可用')
          run('DELETE FROM sessions WHERE account=?', account.id)
          return account.id
        }
        const uid = crypto.randomUUID()
        if (
          !run(
            'UPDATE invites SET used=? WHERE hash=? AND used IS NULL AND revoked=0 AND (expires IS NULL OR expires>?)',
            uid,
            invite,
            Date.now(),
          ).changes
        )
          fail(409, '邀请码已失效')
        run(
          'INSERT INTO users(id,address,salt,secret,created) VALUES(?,?,?,?,?)',
          uid,
          address,
          salt,
          secret,
          Date.now(),
        )
        return uid
      })
    }
    run('DELETE FROM sessions WHERE hash=?', sessionHash(req))
    run('INSERT INTO sessions VALUES(?,?,?)', digest(token), id, Date.now() + 7 * day)
    res.setHeader('Set-Cookie', cookieValue(token, 7 * 86400))
    return reply({ ok: true })
  }
  function cleanup() {
    for (const table of ['limits', 'sessions', 'challenges'])
      run('DELETE FROM ' + table + ' WHERE expires<=?', Date.now())
  }
  cleanup()
  const timer = setInterval(cleanup, 10 * minute)
  timer.unref()
  const publicFiles = {
    '/access/': ['access/index.html', 'text/html; charset=utf-8'],
    '/access/style.css': ['access/style.css', 'text/css'],
    '/access/client.js': ['access/client.js', 'application/javascript'],
    '/assets/blue-margin.png': ['assets/blue-margin.png', 'image/png'],
    '/xinge/assets/fonts/serif.woff2': ['xinge/assets/fonts/serif.woff2', 'font/woff2'],
    '/xinge/assets/fonts/pinyon-script.woff2': ['xinge/assets/fonts/pinyon-script.woff2', 'font/woff2'],
  }
  function gate(req, res, next) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    const route = req.url.split('?')[0]
    if (req.headers.host !== origin.host) {
      res.writeHead(403)
      res.end()
      return
    }
    if (route === '/access') {
      res.writeHead(302, { Location: '/access/' })
      res.end()
      return
    }
    if (Object.hasOwn(publicFiles, route)) {
      const [filename, type] = publicFiles[route]
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      )
      res.writeHead(200, { 'Content-Type': type })
      res.end(fs.readFileSync(path.join(__dirname, filename)))
      return
    }
    // Disable only the public asset cache in private mode. Keep streaming exports and heartbeat.
    if (route === '/sw.js' || route === '/service.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript' })
      const script = fs.readFileSync(path.join(__dirname, route.slice(1)), 'utf8')
      res.end('self.wwPrivate=true;\n' + script)
      return
    }
    const u = user(req)
    if (route.startsWith('/access/')) {
      api(req, res, route.slice(8), u).catch((err) => {
        res.writeHead(err.status || 500, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ error: err.status ? err.message : '账号服务暂不可用' }))
      })
      return
    }
    if (!u) {
      if (
        req.method === 'GET' &&
        (route === '/' || route.endsWith('.html') || req.headers['sec-fetch-mode'] === 'navigate')
      )
        res.writeHead(302, { Location: '/access/' })
      else res.writeHead(401)
      res.end()
      return
    }
    // These legacy services have a single shared account or memory store.
    if (
      u.address !== owner &&
      (route === '/_owner_check' || route === '/api/music-cookie' || route.startsWith('/api/memory/'))
    ) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ ok: false, msg: '此服务仅限站主使用' }))
      return
    }
    if (route === '/_account_check' || route === '/_owner_check') {
      res.writeHead(204)
      res.end()
      return
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin !== origin.origin) {
      res.writeHead(403)
      res.end()
      return
    }
    const head = res.writeHead
    res.writeHead = function (status, headers = {}) {
      headers['Cache-Control'] = 'private, no-store'
      delete headers['Access-Control-Allow-Origin']
      return head.call(this, status, headers)
    }
    req.wwAccount = info(u)
    next(req, res)
  }
  return {
    gate,
    close: () => {
      clearInterval(timer)
      db.close()
    },
  }
}
module.exports = { makeAccess, openStore }
if (require.main === module) {
  if (process.argv[2] !== 'invite') throw Error('使用 node phone-access.cjs invite 创建一枚邀请码')
  const store = openStore(process.env.WW_ACCOUNT_DB)
  console.log(store.issue().code)
  store.db.close()
}
