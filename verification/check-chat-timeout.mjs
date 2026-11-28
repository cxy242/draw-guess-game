import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = fs.readFileSync('js/settings.js', 'utf8');
const start = source.indexOf('async function performTrackedChatCompletion(');
const end = source.indexOf('\nwindow.runTrackedChatCompletion', start);
const fn = source.slice(start, end);

function harness(fetchImpl) {
  let now = 0, sequence = 0;
  const timers = new Map();
  const window = { _pendingAPIcalls: 2 };
  const context = {
    window, AbortController, console, Math,
    Date: class extends Date { static now() { return now; } },
    setTimeout: (callback, ms) => { const id = ++sequence; timers.set(id, { at: now + ms, callback }); return id; },
    clearTimeout: id => timers.delete(id),
    fetch: fetchImpl,
    getApiConsoleErrorMessage: (_parsed, raw, fallback) => raw || fallback
  };
  vm.runInNewContext(fn + '\nthis.run = performTrackedChatCompletion;', context);
  return {
    window, timers,
    run: signal => context.run({ url: 'https://test.invalid', key: 'test', model: 'test' }, {}, 'test', false, signal),
    advance: async ms => {
      now += ms;
      for (const [id, timer] of timers) if (timer.at <= now) { timers.delete(id); timer.callback(); }
      for (let n = 0; n < 5; n++) await Promise.resolve();
    }
  };
}
const abortable = signal => new Promise((_resolve, reject) => {
  signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
});

// A reasoning model can finish after the old one-minute limit.
let finish, signal;
const slow = harness((_url, opts) => { signal = opts.signal; return new Promise(resolve => { finish = resolve; }); });
const slowResult = slow.run();
await slow.advance(180000);
assert.equal(signal.aborted, false);
assert.equal(slow.window._pendingAPIcalls, 3);
finish({ ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: '完成' } }] }) });
assert.equal((await slowResult).choices[0].message.content, '完成');
assert.equal(slow.window._pendingAPIcalls, 2);
assert.equal(slow.timers.size, 0);

// Headers and response bodies share the original 240-second deadline.
for (const phase of ['headers', 'body']) {
  let observedSignal;
  const test = harness(async (_url, opts) => {
    observedSignal = opts.signal;
    if (phase === 'headers') return abortable(opts.signal);
    return { ok: true, status: 200, text: () => abortable(opts.signal) };
  });
  const result = test.run().then(() => null, error => error);
  await test.advance(239999);
  assert.equal(observedSignal.aborted, false, phase);
  assert.equal(test.window._pendingAPIcalls, 3);
  await test.advance(1);
  const error = await result;
  assert.equal(error.name, 'TimeoutError', phase);
  assert.match(error.message, /240 秒/);
  assert.equal(test.window._pendingAPIcalls, 2);
  assert.equal(test.timers.size, 0);
}
for (const [ok, status, body] of [[false, 503, '{"error":"busy"}'], [true, 200, 'bad json'], [true, 200, '']]) {
  const test = harness(async () => ({ ok, status, text: async () => body }));
  await assert.rejects(test.run());
  assert.equal(test.window._pendingAPIcalls, 2, 'failed requests release only their own pending count');
  assert.equal(test.timers.size, 0);
}
console.log('PASS 回复等待超过一分钟仍可成功；等待头/读取正文均在240秒才中断；所有失败路径释放计数');

// A page or account can cancel either response headers or the response body immediately.
for (const phase of ['headers','body']) {
 const test=harness(async(_url,opts)=>phase==='headers'?abortable(opts.signal):{ok:true,status:200,text:()=>abortable(opts.signal)});
 const controller=new AbortController();const result=test.run(controller.signal).catch(e=>e);
 await test.advance(1);controller.abort();const error=await result;
 assert.equal(error.name,'AbortError');assert.equal(test.window._pendingAPIcalls,2);assert.equal(test.timers.size,0);
}
console.log('PASS 关闭页面/切换账号可取消等待头与读取正文，释放计时器和API计数');
