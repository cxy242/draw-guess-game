// The invitation-only entry point must never fall back to anonymous access.
process.env.WW_PRIVATE = '1'
if (!process.env.WW_ORIGIN) throw Error('请先设置 WW_ORIGIN、WW_ACCOUNT_DB、WW_OWNER 和验证码服务')
require('./server.js')
