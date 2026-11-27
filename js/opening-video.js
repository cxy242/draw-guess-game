/* 仅接管开屏；主应用初始化仍由 main.js 管理。 */
(function () {
  'use strict';
  var loading = document.getElementById('loading');
  var video = document.getElementById('splash-video');
  if (!loading || !video) return;
  var sound = document.getElementById('splash-sound');
  var skip = document.getElementById('splash-skip');
  var play = document.getElementById('splash-play');
  var enter = document.getElementById('splash-tap');
  var status = document.getElementById('splash-status');
  var entering = false;
  var enterPending = false;
  var complete = false;
  var lastProgress = Date.now();
  var lastTime = 0;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  // 部分手机的 play() 会一直 pending，既不播放也不 reject。
  var watchdog = setInterval(function () {
    if (entering || complete) { clearInterval(watchdog); return; }
    if (document.visibilityState === 'hidden') { lastProgress = Date.now(); return; }
    if (video.currentTime > lastTime + .02) {
      lastTime = video.currentTime; lastProgress = Date.now();
    } else if (Date.now() - lastProgress > 8000) {
      play.hidden = false;
      status.textContent = '视频加载较慢，可轻触播放或点右上角跳过。';
      video.controls = true;
    }
  }, 1000);

  function enterApp() {
    if (entering) return;
    if (!window._openingAppReady) {
      enterPending = true;
      status.textContent = '小手机正在准备，请稍候…';
      return;
    }
    entering = true;
    clearInterval(watchdog);
    video.pause();
    loading.classList.add('hidden');
    Promise.resolve().then(function () {
      if (!window.startWanWanApp) throw new Error('小手机入口尚未加载');
      return window.startWanWanApp();
    }).then(function () {
      setTimeout(function () { loading.remove(); }, 600);
    }).catch(function (error) {
      console.error('[开屏] 无法进入小手机', error);
      entering = false;
      loading.classList.remove('hidden');
      enter.hidden = false;
      enter.textContent = '重新加载小手机';
      enter.onclick = function () { window.location.reload(); };
      status.textContent = '启动失败，请重新加载。';
    });
  }

  function finishVideo(message) {
    if (complete || entering) return;
    complete = true;
    clearInterval(watchdog);
    video.pause();
    play.hidden = true;
    skip.hidden = true;
    sound.hidden = true;
    enter.hidden = false;
    status.textContent = message || '';
  }

  window._enterApp = enterApp;
  window.addEventListener('wanwan:opening-ready', function () {
    if (enterPending) enterApp();
  });
  skip.addEventListener('click', enterApp);
  enter.addEventListener('click', enterApp);
  video.addEventListener('ended', function () { finishVideo(''); });
  video.addEventListener('error', function () { finishVideo('视频暂时无法播放，可以直接进入小手机。'); });
  video.querySelector('source')?.addEventListener('error', function () { finishVideo('开屏资源加载失败，可以直接进入小手机。'); });
  video.addEventListener('playing', function () {
    if (complete || entering) return;
    lastProgress = Date.now(); play.hidden = true; status.textContent = '';
  });
  sound.addEventListener('click', function () {
    video.muted = !video.muted;
    sound.textContent = video.muted ? '开启声音' : '关闭声音';
    sound.setAttribute('aria-label', sound.textContent);
    if (video.paused && !complete) video.play().catch(function () { play.hidden = false; });
  });
  play.addEventListener('click', function () {
    // 首次解锁播放仍保持静音，原声由独立声音按钮启用。
    lastProgress = Date.now();
    sound.textContent = video.muted ? '开启声音' : '关闭声音';
    sound.setAttribute('aria-label', sound.textContent);
    video.play().then(function () {
      play.hidden = true;
      status.textContent = '';
    }).catch(function () {
      finishVideo('此浏览器无法播放视频，可以直接进入小手机。');
    });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && !complete && !entering && video.paused && play.hidden) {
      video.play().catch(function () { play.hidden = false; });
    }
  });
  video.play().catch(function () {
    if (!complete && !entering) play.hidden = false;
  });
})();
