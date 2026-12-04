(function () {
  'use strict';
  var host = document.getElementById('loading');
  if (!host) return;

  var seed = document.getElementById('opening-seed');
  var video = document.getElementById('opening-movie');
  var canvas = document.getElementById('opening-canvas');
  var enter = document.getElementById('opening-enter');
  var enableSound = document.getElementById('opening-sound');
  var status = document.getElementById('opening-status');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revision = '?v=6.13.9&atlas=8';
  var mode = 'waiting';
  var scene, duration, animation, sound, startedAt, lastDraw, width, height;
  var mediaTimer, waitTimer, retryTimer;
  var time = 0;
  var finaleStart = Number(video.dataset.finaleStart);
  var ambient = false;
  var pending = false, entering = false, reloadRequired = false, closed = false;

  function seedTime() {
    var elapsed = Number(seed.getAnimations?.()[0]?.currentTime) || 0;
    return Math.max(0, Math.min(elapsed / 1000, 3.70));
  }

  function resize() {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    // Native playback handles the normal high-density path. Keep fallback drawing light.
    canvas.width = width;
    canvas.height = height;
    scene.draw(time, width, height);
  }

  function requestSound(media) {
    return media.play().then(function () {
      if (!closed && !entering) enableSound.hidden = true;
    }).catch(function (error) {
      if (!closed && !entering && error.name === 'NotAllowedError') enableSound.hidden = false;
      throw error;
    });
  }

  function startCanvasSound() {
    if (!window.Audio || entering) return;
    if (!sound) {
      sound = new window.Audio('assets/opening/v16/atlas-lunae.mp3' + revision);
      sound.addEventListener('playing', function () {
        if (sound && Math.abs(sound.currentTime - time) > .12 && time < duration) sound.currentTime = time;
      }, {once: true});
    }
    requestSound(sound).catch(function () {});
  }

  function stopSound() {
    if (sound) sound.pause();
    video.pause();
    enableSound.hidden = true;
  }

  enableSound.addEventListener('click', function () {
    if (ambient) return;
    if (mode === 'canvas') {
      startCanvasSound();
    } else {
      video.muted = false;
      requestSound(video).catch(function () {});
    }
  });

  function animate(now) {
    if (startedAt === undefined) {
      startedAt = now - time * 1000;
      if (!ambient) startCanvasSound();
    }
    var elapsed = (now - startedAt) / 1000;
    if (!ambient && elapsed >= duration) {
      ambient = true;
      stopSound();
    }
    time = ambient ? finaleStart + (elapsed - finaleStart) % (duration - finaleStart) : elapsed;
    if (lastDraw === undefined || now - lastDraw >= (ambient ? 42 : 30)) {
      scene.draw(time, width, height);
      lastDraw = now;
    }
    animation = window.requestAnimationFrame(animate);
  }

  function playCanvas(offset) {
    if (mode === 'canvas' || closed || entering) return;
    var replacingVideo = mode === 'video';
    mode = 'canvas';
    clearTimeout(mediaTimer);
    video.pause();
    if (!replacingVideo) {
      video.removeAttribute('src');
      video.load();
    }
    enableSound.hidden = true;
    var script = document.createElement('script');
    script.src = 'assets/opening/v16/scene.js' + revision;
    script.onerror = function () {
      if (!closed && !pending && !entering) status.textContent = '画面暂未载入，仍可轻触进入小手机。';
    };
    script.onload = function () {
      if (closed || entering) return;
      try {
        var atlas = window.YueyueAtlas;
        duration = atlas.duration;
        finaleStart = atlas.finaleStart;
        time = still ? duration : Math.min(duration, Math.max(ambient ? finaleStart : 0, offset ?? seedTime()));
        scene = atlas.createScene(canvas.getContext('2d', {alpha: false}));
        resize();
        canvas.hidden = false;
        window.addEventListener('resize', resize);
        host.classList.add('opening-live');
        if (replacingVideo) {
          setTimeout(function () {
            video.removeAttribute('src');
            video.load();
          }, 150);
        }
        if (!still) animation = window.requestAnimationFrame(animate);
      } catch (error) {
        console.warn('[开屏] 备用动画无法绘制', error);
      }
    };
    document.head.appendChild(script);
  }

  function playVideo() {
    video.addEventListener('loadedmetadata', function () {
      if (mode === 'waiting') video.currentTime = Math.min(seedTime(), 1.46);
    }, {once: true});
    video.addEventListener('playing', function () {
      if (mode === 'canvas' || closed || entering) return;
      mode = 'video';
      clearTimeout(mediaTimer);
      host.classList.add('opening-video');
      enableSound.hidden = ambient || !video.muted;
    });
    video.addEventListener('waiting', function () {
      if (mode !== 'video' || entering || video.ended) return;
      clearTimeout(mediaTimer);
      mediaTimer = setTimeout(function () { playCanvas(video.currentTime); }, 850);
    });
    video.addEventListener('error', function () { playCanvas(video.currentTime || undefined); });
    video.addEventListener('ended', function () {
      enableSound.hidden = true;
      if (closed || entering || mode !== 'video' || !(video.duration > finaleStart)) return;
      ambient = true;
      video.muted = true;
      video.currentTime = finaleStart;
      video.play().catch(function () { playCanvas(finaleStart); });
    });
    mediaTimer = setTimeout(playCanvas, 1550);
    video.src = 'assets/opening/v16/atlas-lunae-mobile.mp4' + revision;
    requestSound(video).catch(function (error) {
      if (mode === 'canvas' || closed || entering) return;
      if (error.name !== 'NotAllowedError') {
        playCanvas();
        return;
      }
      enableSound.hidden = true;
      video.muted = true;
      video.play().catch(function () { playCanvas(); });
    });
  }

  function clearEntryTimers() {
    clearTimeout(waitTimer);
    clearTimeout(retryTimer);
  }

  function showRetry() {
    if (closed) return;
    reloadRequired = true;
    enter.disabled = false;
    enter.setAttribute('aria-label', '重新加载小手机');
    status.textContent = '小手机启动较慢，轻触重试';
    host.classList.add('opening-waiting');
  }

  function enterApp() {
    if (entering || closed) return;
    if (!pending) {
      pending = true;
      waitTimer = setTimeout(function () { host.classList.add('opening-waiting'); }, 650);
      retryTimer = setTimeout(showRetry, 7500);
    }
    status.textContent = '正在准备小手机…';
    if (!window._openingAppReady) return;

    entering = true;
    enter.disabled = !reloadRequired;
    clearTimeout(mediaTimer);
    window.cancelAnimationFrame(animation);
    stopSound();
    Promise.resolve().then(function () {
      return window.startWanWanApp();
    }).then(function () {
      closed = true;
      clearEntryTimers();
      window.removeEventListener('resize', resize);
      host.classList.add('hidden');
      setTimeout(function () { host.remove(); }, still ? 0 : 550);
    }).catch(function (error) {
      console.error('[开屏] 手机启动失败', error);
      entering = false;
      clearEntryTimers();
      showRetry();
    });
  }

  function tap() {
    if (closed) return;
    if (reloadRequired) window.location.reload();
    else enterApp();
  }

  window._enterApp = tap;
  window.addEventListener('pagehide', stopSound, {once: true});
  enter.addEventListener('click', tap);
  window.addEventListener('wanwan:opening-ready', function () {
    if (pending) enterApp();
  });
  if (enter.dataset.pending === 'true') enterApp();
  if (!entering) {
    if (still) playCanvas();
    else playVideo();
  }
})();
