(function () {
  'use strict';
  var host = document.getElementById('loading');
  if (!host) return;

  var seed = document.getElementById('opening-seed');
  var canvas = document.getElementById('opening-canvas');
  var enter = document.getElementById('opening-enter');
  var status = document.getElementById('opening-status');
  var scene, duration, animation, sound, startedAt, width, height, pixelRatio;
  var revision = '?v=6.13.9&atlas=5';
  var time = 0;
  var pending = false, entering = false, reloadRequired = false, closed = false;

  function draw() {
    scene.draw(time, width, height, pixelRatio);
  }

  function resize() {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    draw();
  }

  function startSound() {
    if (!window.Audio || entering || pending) return;
    var audio = new window.Audio('assets/opening/v16/atlas-lunae.mp3' + revision);
    sound = audio;
    audio.volume = .78;
    audio.addEventListener('playing', function () {
      if (time > .12 && time < duration) audio.currentTime = time;
    }, {once: true});
    audio.play().catch(function () {
      if (sound === audio) sound = undefined;
    });
  }

  function stopSound() {
    if (sound) sound.pause();
    sound = undefined;
  }

  function animate(now) {
    if (startedAt === undefined) {
      startedAt = now - time * 1000;
      startSound();
    }
    time = Math.min(duration, (now - startedAt) / 1000);
    draw();
    if (time < duration) animation = window.requestAnimationFrame(animate);
    else stopSound();
  }

  function enterApp() {
    if (entering || closed) return;
    if (reloadRequired) {
      window.location.reload();
      return;
    }
    if (!window._openingAppReady) {
      pending = true;
      status.textContent = '小手机正在准备，请稍候。';
      return;
    }

    pending = false;
    entering = true;
    stopSound();
    enter.disabled = true;
    status.textContent = '正在进入小手机。';
    Promise.resolve().then(function () {
      return window.startWanWanApp();
    }).then(function () {
      closed = true;
      window.cancelAnimationFrame(animation);
      window.removeEventListener('resize', resize);
      host.classList.add('hidden');
      setTimeout(function () { host.remove(); }, 600);
    }).catch(function (error) {
      console.error('[开屏] 手机启动失败', error);
      entering = false;
      enter.disabled = false;
      reloadRequired = true;
      enter.setAttribute('aria-label', '重新加载小手机');
      status.textContent = '启动未完成。再次轻触可重新加载小手机。';
    });
  }

  window._enterApp = enterApp;
  window.addEventListener('pagehide', stopSound, {once: true});
  enter.addEventListener('click', enterApp);
  window.addEventListener('wanwan:opening-ready', function () {
    if (pending) enterApp();
  });
  if (enter.dataset.pending === 'true') enterApp();

  function sceneFailed(error) {
    if (closed) return;
    console.warn('[开屏] 画面载入失败', error);
    host.classList.add('opening-failed');
    if (!pending && !entering) status.textContent = '画面载入失败，仍可轻触进入小手机。';
  }

  var script = document.createElement('script');
  script.src = 'assets/opening/v16/scene.js' + revision;
  script.fetchPriority = 'high';
  script.onerror = sceneFailed;
  script.onload = function () {
    if (closed || entering) return;
    try {
      var atlas = window.YueyueAtlas;
      var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      duration = atlas.duration;
      var seedTime = seed.getAnimations?.()[0]?.currentTime || 0;
      time = still ? duration : Math.max(0, Math.min(seedTime / 1000, .83));
      scene = atlas.createScene(canvas.getContext('2d', {alpha: false}));
      resize();
      canvas.hidden = false;
      window.addEventListener('resize', resize);
      if (still) {
        host.classList.add('opening-live');
      } else {
        animation = window.requestAnimationFrame(function (now) {
          host.classList.add('opening-live');
          animate(now);
        });
      }
    } catch (error) {
      sceneFailed(error);
    }
  };
  document.head.appendChild(script);
})();
