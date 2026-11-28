/* ==========================================================================
   game-hall-addon.js — 无侵入式接入月月小手机游戏大厅 (js/game-hall.js)
   1. 在游戏大厅自动注入「随机模仿者塔防」「调香工坊」「寻霖塘垂钓」三张全自绘矢量卡片
   2. 零 Emoji、零外部图片，点击秒开对应小游戏
   3. 附带小游戏静态图片异步解码优化
   ========================================================================== */
(function () {
  'use strict';

  var SVG_IMITATOR_CARD =
    '<span class="gh-custom-svg-art" aria-hidden="true">' +
      '<svg viewBox="0 0 48 48" width="44" height="44">' +
        '<defs>' +
          '<linearGradient id="ghItdBg" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#3c6638"/><stop offset="100%" stop-color="#1e361d"/>' +
          '</linearGradient>' +
          '<radialGradient id="ghItdBulb" cx="38%" cy="32%" r="65%">' +
            '<stop offset="0%" stop-color="#f5f3ee"/><stop offset="65%" stop-color="#b7b4bd"/><stop offset="100%" stop-color="#686470"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect width="48" height="48" rx="12" fill="url(#ghItdBg)"/>' +
        '<circle cx="24" cy="24" r="16" fill="none" stroke="#d8c8f0" stroke-width="1.3" stroke-dasharray="3.5 2.5" opacity="0.85"/>' +
        '<ellipse cx="24" cy="36" rx="12" ry="3.5" fill="rgba(10,20,10,0.4)"/>' +
        '<path d="M24 11 C31 11 35 18 33.5 26 C32.5 32 28.5 35 24 35 C19.5 35 15.5 32 14.5 26 C13 18 17 11 24 11 Z" fill="url(#ghItdBulb)" stroke="#3f3c45" stroke-width="1.2"/>' +
        '<circle cx="20.5" cy="22" r="1.4" fill="#2d2b33"/><circle cx="27.5" cy="22" r="1.4" fill="#2d2b33"/>' +
        '<path d="M21 27 Q24 29.5 27 27" fill="none" stroke="#2d2b33" stroke-width="1.3" stroke-linecap="round"/>' +
      '</svg>' +
    '</span>';

  var SVG_TIAOXIANG_CARD =
    '<span class="gh-custom-svg-art" aria-hidden="true">' +
      '<svg viewBox="0 0 48 48" width="44" height="44">' +
        '<defs>' +
          '<linearGradient id="ghTxBg" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#fbf4e8"/><stop offset="100%" stop-color="#e3d0b5"/>' +
          '</linearGradient>' +
          '<linearGradient id="ghTxLiq" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#e8c376"/><stop offset="100%" stop-color="#b57738"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="48" height="48" rx="12" fill="url(#ghTxBg)"/>' +
        '<rect x="19.5" y="7" width="9" height="6.5" rx="1.6" fill="#2b1e14"/>' +
        '<rect x="18" y="13.5" width="12" height="3.5" rx="1" fill="#c9a05d"/>' +
        '<rect x="12" y="17.5" width="24" height="23.5" rx="4" fill="rgba(255,255,255,0.6)" stroke="#9a7545" stroke-width="1.3"/>' +
        '<path d="M13.5 26 Q24 24.5 34.5 26 L34.5 39.2 C34.5 39.8 34 40 33.4 40 L14.6 40 C14 40 13.5 39.8 13.5 39.2 Z" fill="url(#ghTxLiq)" opacity="0.88"/>' +
        '<rect x="16.5" y="24.5" width="15" height="10" rx="1.2" fill="#fffdf8" stroke="#c9a05d" stroke-width="0.8"/>' +
        '<line x1="19.5" y1="28.5" x2="28.5" y2="28.5" stroke="#4f3720" stroke-width="1.1"/>' +
      '</svg>' +
    '</span>';

  var SVG_RAINHOLM_CARD =
    '<span class="gh-custom-svg-art" aria-hidden="true">' +
      '<svg viewBox="0 0 48 48" width="44" height="44">' +
        '<defs>' +
          '<linearGradient id="ghRfBg" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#1d3545"/><stop offset="100%" stop-color="#0f202b"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="48" height="48" rx="12" fill="url(#ghRfBg)"/>' +
        '<circle cx="34" cy="13" r="4.2" fill="#f2edd8" opacity="0.9"/>' +
        '<ellipse cx="24" cy="34" rx="14" ry="4" fill="none" stroke="#7ec7c4" stroke-width="1.1" opacity="0.65"/>' +
        '<path d="M12 31 Q20 24 32 30 Q24 36 12 31 Z" fill="#8fd6d0" opacity="0.85"/>' +
        '<polygon points="31,30 37,26 36,34" fill="#6ab5b0"/>' +
        '<line x1="18" y1="10" x2="18" y2="26" stroke="#dceeed" stroke-width="1" opacity="0.7"/>' +
        '<ellipse cx="18" cy="26" rx="2.4" ry="3.8" fill="#e65c49"/>' +
      '</svg>' +
    '</span>';

  function injectNewGamesIntoHall(page) {
    if (!page) return;
    var grid = page.querySelector('.game-hall-grid');
    if (!grid || grid.querySelector('[data-game="imitator-td"]')) return;

    var cardsHtml =
      '<button class="game-card game-card-imitator" type="button" data-game="imitator-td">' +
        '<span class="game-card-icon" aria-hidden="true">' + SVG_IMITATOR_CARD + '</span>' +
        '<span class="game-card-copy">' +
          '<span class="game-card-title">随机模仿者塔防</span>' +
          '<span class="game-card-meta">16植物 · 除草机 · 传送带 · AI共玩</span>' +
        '</span>' +
        '<span class="game-card-status">立即进入</span>' +
      '</button>' +
      '<button class="game-card game-card-tiaoxiang" type="button" data-game="tiaoxiang">' +
        '<span class="game-card-icon" aria-hidden="true">' + SVG_TIAOXIANG_CARD + '</span>' +
        '<span class="game-card-copy">' +
          '<span class="game-card-title">调香工坊</span>' +
          '<span class="game-card-meta">前中后调 · 委任 · 藏香柜 · AI共调</span>' +
        '</span>' +
        '<span class="game-card-status">立即进入</span>' +
      '</button>' +
      '<button class="game-card game-card-rainholm" type="button" data-game="rainholm-fish">' +
        '<span class="game-card-icon" aria-hidden="true">' + SVG_RAINHOLM_CARD + '</span>' +
        '<span class="game-card-copy">' +
          '<span class="game-card-title">寻霖塘垂钓</span>' +
          '<span class="game-card-meta">十一钓点 · 潜水图鉴 · 并肩同钓</span>' +
        '</span>' +
        '<span class="game-card-status">立即进入</span>' +
      '</button>';

    grid.insertAdjacentHTML('afterbegin', cardsHtml);

    var tdBtn = grid.querySelector('[data-game="imitator-td"]');
    if (tdBtn) tdBtn.addEventListener('click', function () {
      if (typeof window.showImitatorTdPage === 'function') window.showImitatorTdPage();
    });
    var txBtn = grid.querySelector('[data-game="tiaoxiang"]');
    if (txBtn) txBtn.addEventListener('click', function () {
      if (typeof window.showTiaoxiangPage === 'function') window.showTiaoxiangPage();
    });
    var rfBtn = grid.querySelector('[data-game="rainholm-fish"]');
    if (rfBtn) rfBtn.addEventListener('click', function () {
      if (typeof window.showRainholmFishPage === 'function') window.showRainholmFishPage();
    });
  }

  function hookGameHall() {
    if (typeof window.showGameHallPage !== 'function' || window.showGameHallPage.__yueyueMinigamesHooked) return;
    var origShow = window.showGameHallPage;
    var wrapped = function () {
      var ret = origShow.apply(this, arguments);
      injectNewGamesIntoHall(document.getElementById('game-hall-page'));
      return ret;
    };
    wrapped.__yueyueMinigamesHooked = true;
    window.showGameHallPage = wrapped;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookGameHall);
  else hookGameHall();
  setTimeout(hookGameHall, 120);

  try {
    var obs = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var nodes = muts[i].addedNodes;
        for (var j = 0; j < nodes.length; j++) {
          var n = nodes[j];
          if (n.nodeType !== 1) continue;
          if (n.tagName === 'IMG') n.decoding = 'async';
          else if (n.querySelectorAll) {
            var imgs = n.querySelectorAll('img');
            for (var k = 0; k < imgs.length; k++) imgs[k].decoding = 'async';
          }
        }
      }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();
