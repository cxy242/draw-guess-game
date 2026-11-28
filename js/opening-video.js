/* 开屏先于手机模块启动；不等待数据库、字体或其余应用脚本。 */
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
  var entering = false, enterPending = false, complete = false;
  var lastProgress = Date.now(), lastTime = Number(video.currentTime) || 0;
  var started = false, pendingPlay = false, soundWanted = false;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = 'auto';

  function soundLabel() {
    sound.textContent = video.muted ? '轻触开启原声' : '关闭声音';
    sound.setAttribute('aria-label', sound.textContent);
  }
  function playingHint() {
    status.textContent = video.muted ? '轻触画面，开启原声' : '';
  }
  function requestPlay(withSound) {
    if (complete || entering) return;
    // Unmute and play synchronously inside the same user gesture on mobile.
    if (withSound) { soundWanted = true; video.muted = false; video.volume = 1; }
    else if (pendingPlay) return;
    soundLabel();
    pendingPlay = true;
    var result;
    try { result = video.play(); } catch(e) { result = Promise.reject(e); }
    return Promise.resolve(result).then(function () {
      pendingPlay = false;
      if (complete || entering) { video.pause(); return; }
      started = true; lastProgress = Date.now();
      play.hidden = true; soundLabel(); playingHint();
    }).catch(function () {
      pendingPlay = false;
      if (complete || entering) return;
      if (withSound) { video.muted = true; soundWanted = false; }
      soundLabel(); play.hidden = false;
      status.textContent = '轻触播放开屏，或点右上角跳过';
    });
  }

  var watchdog = setInterval(function () {
    if (entering || complete) { clearInterval(watchdog); return; }
    if (document.visibilityState === 'hidden') { lastProgress = Date.now(); return; }
    if (video.currentTime > lastTime + .02) {
      lastTime = video.currentTime; lastProgress = Date.now(); started = true;
      play.hidden = true;
    } else if (Date.now() - lastProgress > (started ? 4000 : 1500)) {
      play.hidden = false;
      status.textContent = started ? '播放暂时停住，可轻触继续或跳过' : '开屏正在加载，轻触开启原声或跳过';
      // Keep native controls available for devices whose play promise never settles.
      video.controls = true;
    }
  }, 500);

  function enterApp() {
    if (entering) return;
    if (!window._openingAppReady) {
      enterPending = true;
      status.textContent = '小手机正在准备，请稍候…';
      return;
    }
    entering = true; clearInterval(watchdog); video.pause();
    loading.classList.add('hidden');
    Promise.resolve().then(function () {
      if (!window.startWanWanApp) throw new Error('小手机入口尚未加载');
      return window.startWanWanApp();
    }).then(function () {
      setTimeout(function () { loading.remove(); }, 600);
    }).catch(function (error) {
      console.error('[开屏] 无法进入小手机', error);
      entering = false; loading.classList.remove('hidden');
      enter.hidden = false; enter.textContent = '重新加载小手机';
      enter.onclick = function () { window.location.reload(); };
      status.textContent = '启动失败，请重新加载。';
    });
  }
  function finishVideo(message) {
    if (complete || entering) return;
    complete = true; clearInterval(watchdog); video.pause();
    play.hidden = true; skip.hidden = true; sound.hidden = true;
    enter.hidden = false; status.textContent = message || '';
  }
  window._enterApp = enterApp;
  window.addEventListener('wanwan:opening-ready', function () { if (enterPending) enterApp(); });
  skip.addEventListener('click', enterApp);
  enter.addEventListener('click', enterApp);
  video.addEventListener('ended', function () { finishVideo(''); });
  video.addEventListener('error', function () { finishVideo('视频暂时无法播放，可以直接进入小手机。'); });
  video.querySelector('source')?.addEventListener('error', function () { finishVideo('开屏资源加载失败，可以直接进入小手机。'); });
  video.addEventListener('playing', function () {
    if (complete || entering) return;
    started = true; lastProgress = Date.now(); play.hidden = true;
    soundLabel(); playingHint();
  });
  video.addEventListener('canplay', function () { if (!started && !pendingPlay) requestPlay(false); });
  video.addEventListener('volumechange', function () { soundLabel(); if (started && !complete) playingHint(); });
  sound.addEventListener('click', function () {
    if (video.muted) requestPlay(true);
    else { video.muted = true; soundWanted = false; soundLabel(); playingHint(); }
  });
  video.addEventListener('click', function () { requestPlay(true); });
  play.addEventListener('click', function () { lastProgress = Date.now(); requestPlay(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && !complete && !entering && video.paused && play.hidden) {
      // A resumed page cannot assume its old gesture still unlocks audio.
      if (soundWanted) { video.muted = true; soundLabel(); }
      requestPlay(false);
    }
  });
  soundLabel();
  requestPlay(false);
})();
