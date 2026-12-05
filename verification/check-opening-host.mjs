import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('index.html', 'utf8');
const source = fs.readFileSync('js/opening-code.js', 'utf8');
const opening = html.slice(html.indexOf('<div id="loading"'), html.indexOf('js/opening-code.js'));
assert.match(opening, /id="opening-seed"/);
assert.match(opening, /<video id="opening-movie" playsinline/);
assert.match(opening, /<canvas id="opening-canvas"/);
assert.match(opening, /id="opening-sound" type="button" hidden/);
assert.match(opening, /aria-label="轻触进入小手机"[^>]*><\/button>/);
assert.doesNotMatch(opening, /\bcontrols\b/);
assert.doesNotMatch(html.slice(0, html.indexOf('<div id="loading"')), /rel="stylesheet"/);
assert.match(html, /<script async fetchpriority="high" src="js\/opening-code\.js/);
assert.ok(html.indexOf('js/opening-code.js') < html.indexOf('js/db.js'));
for (const file of ['css/xinge-fix.css', 'css/xinge-ext.css']) {
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /@import.*https:/);
}

const settle = () => new Promise(resolve => setImmediate(resolve));

function fixture({ blocked = false, ready = true, fail = false, reduced = false, denied = false,
  stalled = false, seedTime = 0 } = {}) {
  const handlers = {};
  const videoEvents = {};
  const classes = new Set();
  const frames = new Map();
  const timers = new Map();
  const drawn = [];
  let id = 0, starts = 0, reloads = 0, removed = false, script;
  let activated = false, plays = 0;
  const host = {
    clientWidth: 390, clientHeight: 844,
    classList: { add: name => classes.add(name) },
    remove() { removed = true; }
  };
  const button = {
    disabled: false, dataset: {},
    addEventListener(_name, handler) { this.click = handler; },
    setAttribute(_name, value) { this.label = value; }
  };
  const status = { textContent: '' };
  const sound = { hidden: true, addEventListener(_name, handler) { this.click = handler; } };
  const canvas = { hidden: true, getContext: () => ({}) };
  const seed = { getAnimations: () => [{ currentTime: seedTime }] };
  const video = {
    muted: false, currentTime: 0, paused: true, duration: 23.2,
    addEventListener(name, handler) { videoEvents[name] = handler; },
    removeAttribute() { delete this.src; },
    load() {},
    pause() { this.paused = true; },
    play() {
      plays++;
      if (stalled) return new Promise(() => {});
      if (denied && !this.muted && !activated) {
        return Promise.reject(Object.assign(new Error('Gesture needed'), { name: 'NotAllowedError' }));
      }
      this.paused = false;
      videoEvents.playing?.();
      return Promise.resolve();
    }
  };
  const nodes = { loading: host, 'opening-enter': button, 'opening-status': status,
    'opening-canvas': canvas, 'opening-seed': seed, 'opening-movie': video, 'opening-sound': sound };
  const window = {
    _openingAppReady: ready,
    addEventListener(name, handler) { handlers[name] = handler; },
    removeEventListener(name) { delete handlers[name]; },
    matchMedia: () => ({ matches: reduced }),
    requestAnimationFrame(handler) { frames.set(++id, handler); return id; },
    cancelAnimationFrame(frame) { frames.delete(frame); },
    location: { reload() { reloads++; } },
    async startWanWanApp() { starts++; if (fail) throw Error('fixture startup failure'); },
    YueyueAtlas: { duration: 23.2, createScene: () => ({ draw: time => drawn.push(time) }) }
  };
  const document = {
    getElementById: name => nodes[name],
    createElement: () => ({}),
    head: { appendChild(element) { script = element; if (!blocked) element.onload(); } }
  };
  vm.runInNewContext(source, {
    window, document, console: { warn() {}, error() {} },
    setTimeout(fn, delay) { timers.set(++id, {fn,delay}); return id; },
    clearTimeout(timer) { timers.delete(timer); }
  });
  function step(time) {
    const pendingFrames = [...frames.values()];
    frames.clear();
    for (const callback of pendingFrames) callback(time);
  }
  function fire(delay) {
    for (const [timer, item] of timers) {
      if (item.delay === delay) {
        timers.delete(timer);
        item.fn();
      }
    }
  }
  return {
    window, button, canvas, status, handlers, classes, video, videoEvents, sound, step, fire, drawn,
    permitSound() { activated = true; sound.click(); },
    get script() { return script; },
    stats: () => ({ starts, reloads, removed, plays, scheduled: frames.size })
  };
}

let f = fixture();
await settle();
assert.match(f.video.src, /atlas-lunae-mobile\.mp4/);
assert.equal(f.video.muted, false);
assert.ok(f.classes.has('opening-video'));
assert.equal(f.sound.hidden, true);
assert.equal(f.canvas.hidden, true);
f.button.click();
f.button.click();
await settle();
f.fire(550);
assert.equal(f.stats().starts, 1);
assert.equal(f.stats().removed, true);
assert.equal(f.video.paused, true);

f = fixture({ denied: true });
await settle();
assert.equal(f.video.muted, true);
assert.equal(f.sound.hidden, false);
f.permitSound();
await settle();
assert.equal(f.video.muted, false);
assert.equal(f.sound.hidden, true);
assert.equal(f.stats().starts, 0);

f = fixture({ stalled: true, seedTime: 30000 });
f.fire(1550);
assert.match(f.script.src, /assets\/opening\/v16\/scene\.js/);
assert.equal(f.drawn.at(-1), 3.7);
f.step(31000);
f.step(50500);
assert.ok(Math.abs(f.drawn.at(-1) - 23.2) < .001);
f.step(51500);
assert.ok(Math.abs(f.drawn.at(-1) - 24.2) < .001);
assert.equal(f.stats().scheduled, 1);
f.button.click();
await settle();
assert.equal(f.stats().scheduled, 0);

f = fixture();
await settle();
f.video.currentTime = 23.2;
f.videoEvents.ended();
await settle();
assert.equal(f.video.currentTime, 23.2);
assert.equal(f.video.paused, true);
assert.equal(f.drawn.at(-1), 23.2);
assert.ok(f.classes.has('opening-live'));
f.step(2020);
f.step(3020);
assert.equal(f.drawn.at(-1), 24.2);
assert.equal(f.sound.hidden, true);
assert.equal(f.stats().starts, 0);
f.button.click();
await settle();
assert.equal(f.stats().starts, 1);

f = fixture();
await settle();
f.video.currentTime = 6.2;
f.videoEvents.waiting();
f.fire(850);
assert.equal(f.drawn.at(-1), 6.2, 'fallback keeps the current shot');
assert.ok(f.classes.has('opening-live'));

f = fixture({ reduced: true });
assert.equal(f.stats().plays, 0);
assert.deepEqual(f.drawn, [23.2]);
assert.equal(f.stats().scheduled, 0);

f = fixture({ ready: false, stalled: true, blocked: true });
f.button.click();
f.fire(650);
f.fire(1550);
f.fire(7500);
assert.match(f.status.textContent, /轻触重试/);
assert.ok(f.classes.has('opening-waiting'));
f.window._openingAppReady = true;
f.handlers['wanwan:opening-ready']();
await settle();
f.fire(550);
f.script.onload();
assert.equal(f.canvas.hidden, true, 'late scene must stay off the desktop');
assert.equal(f.stats().starts, 1);
assert.equal(f.stats().removed, true);

f = fixture({ fail: true });
f.button.click();
await settle();
assert.equal(f.button.disabled, false);
assert.match(f.status.textContent, /轻触重试/);
f.button.click();
assert.equal(f.stats().reloads, 1);
assert.equal(f.stats().starts, 1);
console.log('PASS 有声播放、浏览器手势开声、慢速媒体续播、减少动态、等待和启动重试');
