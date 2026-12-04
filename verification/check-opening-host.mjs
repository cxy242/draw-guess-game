import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('index.html', 'utf8');
const source = fs.readFileSync('js/opening-code.js', 'utf8');
const opening = html.slice(html.indexOf('<div id="loading"'), html.indexOf('js/opening-code.js'));
assert.match(opening, /<canvas id="opening-canvas"/);
assert.match(opening, /id="opening-seed"/);
assert.doesNotMatch(html.slice(0, html.indexOf('<div id="loading"')), /rel="stylesheet"/);
assert.match(html, /<script async fetchpriority="high" src="js\/opening-code\.js/);
assert.match(opening, /aria-label="轻触进入小手机"[^>]*><\/button>/);
assert.equal([...opening.matchAll(/<button/g)].length, 1);
assert.doesNotMatch(opening, /<video|<audio|controls|data-act/);
assert.ok(html.indexOf('js/opening-code.js') < html.indexOf('js/db.js'));

const settle = () => new Promise(resolve => setImmediate(resolve));

function fixture({ blocked = false, ready = true, fail = false, reduced = false, audio = false, seedTime = 0, pendingTap = false } = {}) {
  const handlers = {};
  const classes = new Set();
  const frames = new Map();
  const drawn = [];
  const sounds = { played: 0, stopped: 0 };
  let id = 0, starts = 0, reloads = 0, removed = false, script;
  const host = {
    clientWidth: 390, clientHeight: 844,
    classList: { add: name => classes.add(name) },
    remove() { removed = true; }
  };
  const button = {
    disabled: false,
    dataset: pendingTap ? { pending: 'true' } : {},
    addEventListener(_name, handler) { this.click = handler; },
    setAttribute(_name, value) { this.label = value; }
  };
  const status = { textContent: '' };
  const canvas = { hidden: true, getContext: () => ({}) };
  const seed = { getAnimations: () => [{ currentTime: seedTime }] };
  const nodes = {
    loading: host, 'opening-enter': button, 'opening-status': status, 'opening-canvas': canvas, 'opening-seed': seed
  };
  const window = {
    _openingAppReady: ready,
    addEventListener(name, handler) { handlers[name] = handler; },
    removeEventListener(name) { delete handlers[name]; },
    matchMedia: () => ({ matches: reduced }),
    requestAnimationFrame(handler) { frames.set(++id, handler); return id; },
    cancelAnimationFrame(frame) { frames.delete(frame); },
    location: { reload() { reloads++; } },
    async startWanWanApp() { starts++; if (fail) throw Error('fixture startup failure'); },
    YueyueAtlas: { duration: 9.2, createScene: () => ({ draw: time => drawn.push(time) }) }
  };
  if (audio) window.Audio = class {
    addEventListener() {}
    play() { sounds.played++; return Promise.resolve(); }
    pause() { sounds.stopped++; }
  };
  const document = {
    getElementById: name => nodes[name],
    createElement: () => ({}),
    head: { appendChild(element) { script = element; if (!blocked) element.onload(); } }
  };
  vm.runInNewContext(source, { window, document, console: { warn() {}, error() {} }, setTimeout: fn => fn() });
  function step(time) {
    const pending = [...frames.values()];
    frames.clear();
    for (const callback of pending) callback(time);
  }
  return {
    window, button, canvas, status, handlers, classes, script, step, drawn, sounds,
    stats: () => ({ starts, reloads, removed, scheduled: frames.size })
  };
}

let f = fixture({ blocked: true, ready: false });
f.button.click();
assert.equal(f.stats().starts, 0);
f.window._openingAppReady = true;
f.handlers['wanwan:opening-ready']();
await settle();
assert.equal(f.stats().removed, true);
f.script.onload();
assert.equal(f.canvas.hidden, true, 'late scene must not open on top of the desktop');
f.button.click();
assert.equal(f.stats().starts, 1);

f = fixture();
assert.match(f.script.src, /assets\/opening\/v16\/scene\.js/);
assert.equal(f.canvas.hidden, false);
f.step(100);
f.step(9300);
assert.equal(f.drawn.at(-1), 9.2);
assert.equal(f.stats().scheduled, 0);
assert.equal(f.stats().starts, 0, 'finishing holds the frame until the user taps');
f.handlers.resize();
assert.equal(f.drawn.at(-1), 9.2);
f.button.click();
f.button.click();
await settle();
assert.equal(f.stats().starts, 1);
assert.equal(f.stats().removed, true);

f = fixture({ audio: true });
f.step(0);
f.step(1000);
assert.equal(f.sounds.played, 1);
f.button.click();
await settle();
assert.equal(f.stats().scheduled, 0);
assert.equal(f.stats().removed, true);
assert.equal(f.sounds.stopped, 1, 'the opening score stops when the user enters');

f = fixture({ seedTime: 30000 });
assert.equal(f.drawn.at(-1), .83, 'the scene resumes at the seed after a slow fetch');
f.step(31000);
assert.ok(f.classes.has('opening-live'));
assert.ok(Math.abs(f.drawn.at(-1) - .83) < .001);
f.step(32000);
assert.ok(Math.abs(f.drawn.at(-1) - 1.83) < .001);

f = fixture({ ready: false, pendingTap: true });
f.window._openingAppReady = true;
f.handlers['wanwan:opening-ready']();
await settle();
assert.equal(f.stats().removed, true);

f = fixture({ reduced: true, audio: true });
assert.deepEqual(f.drawn, [9.2]);
assert.equal(f.stats().scheduled, 0);
assert.equal(f.sounds.played, 0);

f = fixture({ blocked: true });
f.script.onerror();
assert.ok(f.classes.has('opening-failed'));
f.button.click();
await settle();
assert.equal(f.stats().removed, true);

f = fixture({ fail: true });
f.button.click();
await settle();
assert.equal(f.stats().removed, false);
assert.equal(f.button.disabled, false);
assert.match(f.status.textContent, /重新加载/);
f.button.click();
assert.equal(f.stats().reloads, 1);
assert.equal(f.stats().starts, 1);
console.log('PASS 纯画面开屏、播放中和播完轻触进入、素材阻塞、DB 延迟、减弱动态和启动失败恢复');
