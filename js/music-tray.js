(function () {
  'use strict';

  let frame, media, observer;
  let actions = {};
  let reportedSong = null;
  let controlState = null;
  let liking = false;
  let modeBusy = false;
  let lastSongKey = null;
  let gesture = null;
  let reveal = 0;
  let closeTimer;
  let lastFocus;
  let suppressPullClick = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const icon = name => '<span class="music-icon music-icon--' + name + '" aria-hidden="true"></span>';
  const waveform = '<span class="music-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';

  const pull = document.createElement('button');
  pull.type = 'button';
  pull.className = 'music-pull';
  pull.hidden = true;
  pull.setAttribute('aria-label', '下拉音乐控制');
  pull.setAttribute('aria-expanded', 'false');
  pull.setAttribute('aria-controls', 'music-control-tray');
  pull.innerHTML = '<span class="music-mini-cover" aria-hidden="true"></span>';

  const tray = document.createElement('div');
  tray.id = 'music-control-tray';
  tray.className = 'music-tray';
  tray.hidden = true;
  tray.style.setProperty('--music-reveal', 0);
  tray.innerHTML = '<section class="music-panel" role="dialog" aria-modal="true" aria-label="音乐控制" tabindex="-1">' +
    '<div class="music-grab" aria-hidden="true"><span></span></div>' +
    '<button type="button" class="music-dismiss" data-close aria-label="收起音乐控制">' + icon('close') + '</button>' +
    '<button type="button" class="music-track" aria-label="进入网易云音乐">' +
      '<span class="music-track-art" aria-hidden="true"></span>' +
      '<span class="music-track-copy"><strong>网易云音乐</strong><small>选择一首歌，继续聆听</small></span>' + waveform + '</button>' +
    '<div class="music-timeline"><input type="range" min="0" max="1000" value="0" aria-label="播放进度">' +
      '<div class="music-time"><span data-elapsed>0:00</span><span data-duration>0:00</span></div></div>' +
    '<div class="music-controls"><button type="button" class="music-like" aria-label="喜欢这首歌" aria-pressed="false" disabled>' + icon('heart') + '</button><button type="button" data-command="previoustrack" aria-label="上一首">' + icon('previous') + '</button>' +
      '<button type="button" class="music-toggle" data-command="play" aria-label="播放">' + icon('play') + '</button>' +
      '<button type="button" data-command="nexttrack" aria-label="下一首">' + icon('next') + '</button><button type="button" class="music-mode" aria-label="选择播放模式" aria-expanded="false" aria-controls="music-mode-options" disabled>' + icon('repeat') + '</button></div>' +
    '<div id="music-mode-options" class="music-mode-options" role="group" aria-label="播放模式" hidden><button type="button" data-mode="one">' + icon('repeat') + '<span>单曲循环</span><span class="music-choice-check" aria-hidden="true"></span></button><button type="button" data-mode="shuffle">' + icon('shuffle') + '<span>随机播放</span><span class="music-choice-check" aria-hidden="true"></span></button><button type="button" data-mode="order" hidden>' + icon('list') + '<span>列表播放</span><span class="music-choice-check" aria-hidden="true"></span></button></div>' +
    '<button type="button" class="music-source">网易云音乐<span class="music-source-chevron" aria-hidden="true"></span></button>' +
    '<p class="music-panel-message" role="status" hidden></p></section>';
  document.body.append(pull, tray);
  const panel = tray.querySelector('.music-panel');
  const slider = tray.querySelector('input');
  const play = tray.querySelector('[data-command=play]');
  const art = tray.querySelector('.music-track-art');
  const miniArt = pull.querySelector('.music-mini-cover');
  const likeButton = tray.querySelector('.music-like');
  const modeButton = tray.querySelector('.music-mode');
  const modeOptions = tray.querySelector('.music-mode-options');

  function progress(value) {
    reveal = Math.max(0, Math.min(1, value));
    tray.style.setProperty('--music-reveal', reveal.toFixed(4));
  }

  function settle(open) {
    clearTimeout(closeTimer);
    tray.classList.remove('is-dragging');
    if (open) {
      if (tray.hidden) lastFocus = document.activeElement;
      tray.hidden = false;
      tray.inert = false;
      // Establish the resting transform before asking CSS to reveal the card.
      tray.getBoundingClientRect();
      progress(1);
      pull.setAttribute('aria-expanded', 'true');
      sync();
      tray.querySelector('[data-close]').focus({preventScroll:true});
    } else {
      progress(0);
      modeOptions.hidden = true;
      modeButton.setAttribute('aria-expanded','false');
      pull.setAttribute('aria-expanded', 'false');
      tray.inert = true;
      if (tray.contains(document.activeElement)) {
        (lastFocus?.isConnected ? lastFocus : pull).focus({preventScroll:true});
      }
      closeTimer = setTimeout(() => {tray.hidden = true;}, reducedMotion.matches ? 0 : 360);
    }
  }
  const closeTray = () => settle(false);
  const openTray = () => settle(true);

  function beginGesture(y, opening, fromPull = false) {
    clearTimeout(closeTimer);
    lastFocus = document.activeElement;
    gesture = {start:y, opening, fromPull, moved:false};
  }
  function moveGesture(y) {
    if (!gesture) return;
    const distance = y - gesture.start;
    if (!gesture.moved && Math.abs(distance) < 6) return;
    if (gesture.opening && distance < 0) return;
    gesture.moved = true;
    tray.hidden = false;
    tray.inert = false;
    tray.classList.add('is-dragging');
    progress((gesture.opening ? 0 : 1) + distance / 190);
  }
  function finishGesture(cancelled = false) {
    if (!gesture) return;
    const previous = gesture;
    suppressPullClick = previous.fromPull && previous.moved;
    gesture = null;
    if (cancelled) {settle(!previous.opening);return;}
    if (previous.moved) settle(reveal > (previous.opening ? .25 : .72));
  }

  // Pointer capture keeps the card attached to the finger until release.
  pull.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    beginGesture(event.clientY, true, true);
    pull.setPointerCapture(event.pointerId);
  });
  pull.addEventListener('pointermove', event => moveGesture(event.clientY));
  pull.addEventListener('pointerup', () => finishGesture());
  pull.addEventListener('pointercancel', () => finishGesture(true));
  pull.onclick = () => {
    if (suppressPullClick) {suppressPullClick = false;return;}
    if (reveal < 1) openTray();
  };
  const grab = tray.querySelector('.music-grab');
  grab.addEventListener('pointerdown', event => {
    beginGesture(event.clientY, false);
    grab.setPointerCapture(event.pointerId);
  });
  grab.addEventListener('pointermove', event => moveGesture(event.clientY));
  grab.addEventListener('pointerup', () => finishGesture());
  grab.addEventListener('pointercancel', () => finishGesture(true));

  // A downward swipe from the phone's top edge works from any underlying app.
  document.addEventListener('touchstart', event => {
    const touch = event.touches[0];
    if (!pull.hidden && tray.hidden && touch.clientY < 44 && !event.target.closest('.music-pull,button,input,a')) {
      beginGesture(touch.clientY, true);
    }
  }, {passive:true});
  document.addEventListener('touchmove', event => {
    if (!gesture || event.target.closest('.music-pull,.music-grab')) return;
    moveGesture(event.touches[0].clientY);
    if (gesture.moved && event.cancelable) event.preventDefault();
  }, {passive:false});
  document.addEventListener('touchend', event => {
    if (!event.target.closest('.music-pull,.music-grab')) finishGesture();
  }, {passive:true});
  document.addEventListener('touchcancel', () => finishGesture(true), {passive:true});

  tray.querySelector('[data-close]').onclick = closeTray;
  tray.onclick = event => {if (event.target === tray) closeTray();};
  document.addEventListener('keydown', event => {
    if (tray.hidden || tray.inert) return;
    if (event.key === 'Escape') closeTray();
    if (event.key === 'Tab') {
      const buttons = [...tray.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(button => button.getClientRects().length);
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {last.focus();event.preventDefault();}
      else if (!event.shiftKey && document.activeElement === last) {first.focus();event.preventDefault();}
    }
  });
  function openPlayer() {closeTray();window.showMusicPage?.();}
  tray.querySelector('.music-track').onclick = openPlayer;
  tray.querySelector('.music-source').onclick = openPlayer;
  const clock = value => Number.isFinite(value) ? Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0') : '0:00';

  function frameDoc() {try {return frame?.contentDocument;} catch (_) {return null;}}
  function trackButton(action) {
    const pattern = action === 'nexttrack' ? /下一首|next(?:track|[-_ ]song)?/i : /上一首|previous|prev(?:track|[-_ ]song)?/i;
    return [...(frameDoc()?.querySelectorAll('button,[role=button]') || [])].find(button =>
      !button.disabled && pattern.test([button.getAttribute('aria-label'),button.title,button.dataset.action,button.id,button.className,button.textContent].join(' ')));
  }

  function bridge() {
    try {return frame?.contentWindow.WanWanMusicBridge;} catch (_) {return null;}
  }

  function updateCover(element, cover) {
    if (element.dataset.src === cover) return;
    element.replaceChildren();
    element.dataset.src = cover;
    element.classList.remove('has-cover');
    if (!cover) return;
    const image = document.createElement('img');
    image.alt = '';
    image.onload = () => {if (element.dataset.src === cover) element.classList.add('has-cover');};
    image.onerror = () => {if (element.dataset.src === cover) {image.remove();element.classList.remove('has-cover');}};
    image.src = cover;
    element.appendChild(image);
  }

  function sync() {
    const doc = frameDoc();
    try {controlState = bridge()?.read() || null;} catch (_) {controlState = null;}
    const candidates = [...(doc?.querySelectorAll('audio:not([data-wanwan-ignore]),video:not([data-wanwan-ignore])') || [])];
    media = controlState?.media || candidates.find(candidate => !candidate.paused) || (candidates.includes(media) ? media : candidates[0]);
    let metadata;
    try {metadata = frame?.contentWindow.navigator.mediaSession?.metadata;} catch (_) {}
    const song = controlState ? controlState.song : reportedSong;
    const authoritativeSong = Boolean(controlState || reportedSong);
    const title = authoritativeSong ? song?.name : metadata?.title || doc?.querySelector('[data-song-name],.song-name,.song-title,.player-title')?.textContent?.trim();
    const artist = authoritativeSong ? song?.artist : metadata?.artist || doc?.querySelector('[data-song-artist],.song-artist,.player-artist')?.textContent?.trim();
    const key = song?.songId != null ? String(song.songId) : title || '';
    if (lastSongKey !== key) {
      lastSongKey = key;
      modeOptions.hidden = true;
      modeButton.setAttribute('aria-expanded','false');
      tray.querySelector('[role=status]').hidden = true;
    }
    tray.querySelector('strong').textContent = title || '尚未选择歌曲';
    tray.querySelector('small').textContent = artist || (title ? '歌手信息暂未提供' : '打开网易云音乐选择歌曲');
    pull.setAttribute('aria-label', title ? title + (artist ? '，' + artist : '') + '，下拉音乐控制' : '下拉音乐控制');
    let cover = authoritativeSong ? song?.cover : metadata?.artwork?.[0]?.src || doc?.querySelector('[data-song-cover],.player-cover img,.album-cover img')?.getAttribute('src');
    try {
      const url = cover ? new URL(cover, frame?.src || location.href) : null;
      cover = url && /^(https?:|blob:)$/.test(url.protocol) ? url.href : '';
    } catch (_) {cover = '';}
    updateCover(art,cover || '');
    updateCover(miniArt,cover || '');
    pull.hidden = !(title || cover);
    likeButton.disabled = liking || !controlState?.canLike;
    likeButton.setAttribute('aria-pressed', String(Boolean(controlState?.liked)));
    likeButton.setAttribute('aria-label', controlState?.liked ? '取消喜欢这首歌' : '喜欢这首歌');
    modeButton.disabled = modeBusy || !controlState?.song;
    const mode = controlState?.mode;
    const modeNames = {one:'单曲循环',shuffle:'随机播放',order:'列表播放'};
    modeButton.querySelector('.music-icon').className = 'music-icon music-icon--' + ({one:'repeat',shuffle:'shuffle',order:'list'}[mode] || 'repeat');
    modeButton.setAttribute('aria-label','播放模式：' + (modeNames[mode] || '选择播放模式'));
    tray.querySelector('[data-mode=order]').hidden = !controlState?.playlist;
    for (const option of modeOptions.querySelectorAll('[data-mode]')) {
      option.disabled = modeBusy;
      option.setAttribute('aria-pressed', String(option.dataset.mode === mode));
    }
    const playing = Boolean(media && !media.paused && !media.ended);
    tray.classList.toggle('is-playing', playing);
    pull.classList.toggle('is-playing', playing);
    play.querySelector('.music-icon').className = 'music-icon music-icon--' + (playing ? 'pause' : 'play');
    play.setAttribute('aria-label', playing ? '暂停' : '播放');
    play.disabled = !media && !actions.play && !actions.pause;
    for (const action of ['nexttrack','previoustrack']) {
      tray.querySelector('[data-command=' + action + ']').disabled = !bridge() && !actions[action] && !trackButton(action);
    }
    slider.disabled = !media || !Number.isFinite(media.duration) || media.duration <= 0;
    if (document.activeElement !== slider) slider.value = !slider.disabled ? Math.round(media.currentTime / media.duration * 1000) : 0;
    slider.style.setProperty('--music-position', (Number(slider.value) / 10) + '%');
    tray.querySelector('[data-elapsed]').textContent = clock(media?.currentTime || 0);
    const remaining = media && Number.isFinite(media.duration) ? Math.max(0, media.duration - media.currentTime) : 0;
    tray.querySelector('[data-duration]').textContent = remaining ? '−' + clock(remaining) : '0:00';
  }
  slider.oninput = () => {
    if (media && Number.isFinite(media.duration)) media.currentTime = media.duration * Number(slider.value) / 1000;
    slider.style.setProperty('--music-position', (Number(slider.value) / 10) + '%');
    sync();
  };
  tray.querySelectorAll('[data-command]').forEach(button => {button.onclick = async () => {
    const command = button.dataset.command;
    const status = tray.querySelector('[role=status]');
    try {
      if (command === 'play') {
        const intent = media && !media.paused ? 'pause' : 'play';
        if (actions[intent]) await actions[intent]();
        else if (media) await media[intent]();
      } else if (bridge()) await bridge()[command === 'nexttrack' ? 'next' : 'previous']();
      else if (actions[command]) await actions[command]();
      else trackButton(command)?.click();
      status.hidden = true;
      sync();
    } catch (_) {
      status.textContent = '暂时无法播放，请打开网易云查看歌曲状态。';
      status.hidden = false;
    }
  };});

  function showControlError(error) {
    const status = tray.querySelector('[role=status]');
    status.textContent = error?.message || '操作未完成，请打开网易云查看。';
    status.hidden = false;
  }
  likeButton.onclick = async () => {
    if (liking || !bridge()?.read().canLike) return;
    liking = true;
    sync();
    try {await bridge().toggleLike();} catch (error) {showControlError(error);}
    finally {liking = false;sync();}
  };
  modeButton.onclick = () => {
    modeOptions.hidden = !modeOptions.hidden;
    modeButton.setAttribute('aria-expanded', String(!modeOptions.hidden));
  };
  modeOptions.querySelectorAll('[data-mode]').forEach(button => {
    button.onclick = async () => {
      if (modeBusy) return;
      modeBusy = true;
      sync();
      try {
        await bridge().setMode(button.dataset.mode);
        modeOptions.hidden = true;
        modeButton.setAttribute('aria-expanded','false');
      } catch (error) {showControlError(error);}
      finally {modeBusy = false;sync();}
    };
  });

  window.addEventListener('message', event => {
    if (!frame || event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data?.type === 'music:song') {
      reportedSong = event.data.song || null;
      sync();
    }
    if (event.data?.type === 'music:tick') sync();
  });

  function attach(iframe) {
    frame = iframe;
    reportedSong = null;
    controlState = null;
    lastSongKey = null;
    function connect() {
      actions = {};
      reportedSong = null;
      observer?.disconnect();
      const doc = frameDoc();
      if (!doc) return;
      iframe.contentWindow.postMessage({type:'music:ask'}, location.origin);
      if (!doc.getElementById('wanwan-music-player-bridge')) {
        const adapter = doc.createElement('script');
        adapter.id = 'wanwan-music-player-bridge';
        adapter.src = new URL('js/music-player-bridge.js?v=6.13.9&music=3',location.href).href;
        adapter.onload = sync;
        doc.head.appendChild(adapter);
      }
      const session = iframe.contentWindow.navigator.mediaSession;
      if (session && !session._wanwanBridge) {
        const original = session.setActionHandler.bind(session);
        session.setActionHandler = (name, handler) => {
          if (handler) actions[name] = handler;
          else delete actions[name];
          return original(name, handler);
        };
        session._wanwanBridge = true;
      }
      observer = new MutationObserver(sync);
      observer.observe(doc.documentElement || doc, {childList:true,subtree:true});
      for (const event of ['play','pause','loadedmetadata','durationchange','timeupdate','emptied']) doc.addEventListener(event, sync, true);
      sync();
    }
    iframe.addEventListener('load', connect);
    connect();
  }
  setInterval(() => {if (frame?.isConnected) sync();else pull.hidden = true;}, 1200);
  window.WanWanMusic = {attach,closeTray,openTray};
})();
