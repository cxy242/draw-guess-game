/* ==========================================================================
   随机模仿者塔防 (Random Imitator TD · 豪华拟真花园版 V2) — 适配月月小手机
   · 零 Emoji · 全自绘拟真植物园沙盘 Canvas + 16 种精绘矢量植物 · 本地渲染
   · 真正植物大战僵尸级玩法：
     1. 16 种经典植物 + 8 格大卡槽（新增双子向日葵、三线射手、火炬树桩火焰豌豆、
        西瓜投手高空溅射、高坚果拦撑杆、大嘴花秒吞无视护甲）
     2. 5 台拟真金属除草机每行保底清场 + 自动收集阳光开关，节奏舒爽不再易输
     3. 植物营养液（能量豆大招）系统：击退金光丧尸/开空投获取，释放全屏大招
     4. 3 种模式：标准随机(8槽) / 传送带快打(0阳光爽玩) / 特殊无尽(模仿者盛宴)
     5. 单人游玩 / 与小手机 AI 搭档共玩（只读最近聊天与记忆库，游戏外零记忆）
   ========================================================================== */
(function () {
  'use strict';

  var ROWS = 5;
  var COLS = 9;
  var MAX_SLOTS = 8;
  var PAGE_ID = 'imitator-td-page';

  /* ---------- 16 种经典拟真植物定义 ---------- */
  var PLANTS = {
    imitator: { id: 'imitator', name: '模仿者', cost: 50, cd: 5.0, hp: 320, role: 'random' },
    sunflower: { id: 'sunflower', name: '向日葵', cost: 50, cd: 5.5, hp: 320, role: 'sun', interval: 10.0, sunVal: 25 },
    twin_sunflower: { id: 'twin_sunflower', name: '双子葵', cost: 125, cd: 9.0, hp: 340, role: 'sun', interval: 10.5, sunVal: 50 },
    peashooter: { id: 'peashooter', name: '豌豆射手', cost: 100, cd: 5.0, hp: 320, role: 'shooter', dmg: 28, interval: 1.38, proj: 'pea' },
    snow_pea: { id: 'snow_pea', name: '寒冰射手', cost: 175, cd: 6.5, hp: 320, role: 'shooter', dmg: 28, interval: 1.42, proj: 'ice' },
    repeater: { id: 'repeater', name: '双发射手', cost: 200, cd: 6.5, hp: 340, role: 'shooter', dmg: 28, interval: 1.38, shots: 2, proj: 'pea' },
    threepeater: { id: 'threepeater', name: '三线射手', cost: 300, cd: 7.5, hp: 340, role: 'threepeater', dmg: 26, interval: 1.5, proj: 'pea' },
    split_pea: { id: 'split_pea', name: '双向射手', cost: 125, cd: 6.0, hp: 320, role: 'shooter', dmg: 28, interval: 1.42, split: true, proj: 'pea' },
    torchwood: { id: 'torchwood', name: '火炬树桩', cost: 175, cd: 7.0, hp: 900, role: 'torch' },
    melon_pult: { id: 'melon_pult', name: '西瓜投手', cost: 300, cd: 7.5, hp: 360, role: 'melon', dmg: 90, splash: 42, interval: 2.35 },
    wallnut: { id: 'wallnut', name: '坚果墙', cost: 50, cd: 12.0, hp: 4200, role: 'wall' },
    tallnut: { id: 'tallnut', name: '高坚果', cost: 125, cd: 16.0, hp: 8200, role: 'wall', blocksVault: true },
    chomper: { id: 'chomper', name: '大嘴花', cost: 150, cd: 8.0, hp: 420, role: 'chomper', chewTime: 14.0 },
    potato_mine: { id: 'potato_mine', name: '土豆雷', cost: 25, cd: 11.0, hp: 300, role: 'mine', armTime: 5.0, dmg: 1800 },
    squash: { id: 'squash', name: '窝瓜', cost: 50, cd: 12.0, hp: 320, role: 'squash', dmg: 1800 },
    cherry_bomb: { id: 'cherry_bomb', name: '樱桃炸弹', cost: 150, cd: 18.0, hp: 9999, role: 'cherry', dmg: 1800 }
  };

  var PLANT_ORDER = [
    'imitator', 'sunflower', 'twin_sunflower', 'peashooter',
    'snow_pea', 'repeater', 'threepeater', 'split_pea',
    'torchwood', 'melon_pult', 'wallnut', 'tallnut',
    'chomper', 'potato_mine', 'squash', 'cherry_bomb'
  ];

  var ZOMBIES = {
    normal: { id: 'normal', name: '普通丧尸', hp: 190, armor: 0, speed: 12.5, dmg: 32 },
    flag: { id: 'flag', name: '旗帜丧尸', hp: 210, armor: 0, speed: 15.0, dmg: 34 },
    conehead: { id: 'conehead', name: '路障丧尸', hp: 190, armor: 380, speed: 12.5, dmg: 32 },
    buckethead: { id: 'buckethead', name: '铁桶丧尸', hp: 200, armor: 980, speed: 12.0, dmg: 35 },
    pole_vaulting: { id: 'pole_vaulting', name: '撑杆丧尸', hp: 310, armor: 0, speed: 20.5, dmg: 36, canVault: true },
    newspaper: { id: 'newspaper', name: '读报丧尸', hp: 220, armor: 160, speed: 12.5, dmg: 36, enrage: true },
    jack_in_the_box: { id: 'jack_in_the_box', name: '小丑丧尸', hp: 440, armor: 0, speed: 16.0, dmg: 40, fuse: 13 },
    football: { id: 'football', name: '橄榄球丧尸', hp: 280, armor: 1180, speed: 18.0, dmg: 45 }
  };

  var IMITATOR_PLANT_POOL = [
    { id: 'peashooter', w: 14 }, { id: 'sunflower', w: 12 }, { id: 'twin_sunflower', w: 10 },
    { id: 'wallnut', w: 10 }, { id: 'tallnut', w: 8 }, { id: 'snow_pea', w: 13 },
    { id: 'repeater', w: 13 }, { id: 'threepeater', w: 9 }, { id: 'torchwood', w: 10 },
    { id: 'melon_pult', w: 9 }, { id: 'chomper', w: 9 }, { id: 'squash', w: 9 },
    { id: 'potato_mine', w: 8 }, { id: 'cherry_bomb', w: 8 }
  ];

  var CONVEYOR_POOL = [
    { id: 'imitator', w: 18 }, { id: 'peashooter', w: 14 }, { id: 'repeater', w: 14 },
    { id: 'snow_pea', w: 13 }, { id: 'torchwood', w: 12 }, { id: 'threepeater', w: 10 },
    { id: 'melon_pult', w: 11 }, { id: 'tallnut', w: 11 }, { id: 'chomper', w: 10 },
    { id: 'squash', w: 10 }, { id: 'cherry_bomb', w: 9 }
  ];

  var IMITATOR_ZOMBIE_POOL = [
    { id: 'normal', w: 36 }, { id: 'conehead', w: 28 }, { id: 'newspaper', w: 16 },
    { id: 'pole_vaulting', w: 12 }, { id: 'buckethead', w: 8 }
  ];

  /* ---------- Web Audio 轻量拟真音效 ---------- */
  var audioCtx = null;
  var soundMuted = false;

  function playTone(type) {
    if (soundMuted) return;
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'sun') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(1040, now + 0.13);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now); osc.stop(now + 0.17);
      } else if (type === 'plant') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now); osc.stop(now + 0.11);
      } else if (type === 'pea') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.start(now); osc.stop(now + 0.07);
      } else if (type === 'boom' || type === 'mower') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(type === 'mower' ? 180 : 135, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.32);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now); osc.stop(now + 0.35);
      } else if (type === 'morph' || type === 'pf') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(380, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.22);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now); osc.stop(now + 0.26);
      } else if (type === 'crate') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(860, now + 0.12);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now); osc.stop(now + 0.15);
      }
    } catch (e) {}
  }

  /* ---------- 16 种零 Emoji 精绘矢量卡面图标 ---------- */
  function getPlantSvg(id) {
    switch (id) {
      case 'imitator':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<circle cx="18" cy="18" r="15" fill="none" stroke="#c8b6e2" stroke-width="1.2" stroke-dasharray="3 2.5"/>' +
          '<path d="M18 7 C25 7 28 13 27 20 C26 26 22 29 18 29 C14 29 10 26 9 20 C8 13 11 7 18 7 Z" fill="#c7c4c0" stroke="#4c4a4e" stroke-width="1.1"/>' +
          '<path d="M13 17 Q15 15 17 17 M19 17 Q21 15 23 17" fill="none" stroke="#3c3a40" stroke-width="1.3" stroke-linecap="round"/>' +
          '<path d="M15 22 Q18 24.5 21 22" fill="none" stroke="#3c3a40" stroke-width="1.2" stroke-linecap="round"/></svg>';
      case 'sunflower':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M18 21 L18 33" stroke="#4d8a3f" stroke-width="2.6" stroke-linecap="round"/>' +
          '<g fill="#f2bd38" stroke="#c98515" stroke-width="0.6">' +
          '<ellipse cx="18" cy="7" rx="2.6" ry="5"/><ellipse cx="18" cy="23" rx="2.6" ry="5"/>' +
          '<ellipse cx="10" cy="15" rx="5" ry="2.6"/><ellipse cx="26" cy="15" rx="5" ry="2.6"/>' +
          '<ellipse cx="12.3" cy="9.3" rx="2.5" ry="4.5" transform="rotate(-45 12.3 9.3)"/>' +
          '<ellipse cx="23.7" cy="20.7" rx="2.5" ry="4.5" transform="rotate(-45 23.7 20.7)"/>' +
          '<ellipse cx="23.7" cy="9.3" rx="2.5" ry="4.5" transform="rotate(45 23.7 9.3)"/>' +
          '<ellipse cx="12.3" cy="20.7" rx="2.5" ry="4.5" transform="rotate(45 12.3 20.7)"/></g>' +
          '<circle cx="18" cy="15" r="5.5" fill="#5c3919" stroke="#8a5a26" stroke-width="1.1"/></svg>';
      case 'twin_sunflower':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M18 33 Q14 25 12 18 M18 33 Q22 25 24 18" stroke="#4d8a3f" stroke-width="2.2" fill="none"/>' +
          '<circle cx="12" cy="14" r="7" fill="#f2bd38" stroke="#c98515" stroke-width="0.8"/>' +
          '<circle cx="12" cy="14" r="3.6" fill="#5c3919"/>' +
          '<circle cx="24" cy="15" r="7" fill="#f7ca48" stroke="#c98515" stroke-width="0.8"/>' +
          '<circle cx="24" cy="15" r="3.6" fill="#5c3919"/></svg>';
      case 'peashooter':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M15 21 Q14 28 16 32" stroke="#3f7c34" stroke-width="2.8" fill="none"/>' +
          '<ellipse cx="16" cy="32" rx="7" ry="2.2" fill="#4f9440"/>' +
          '<circle cx="16" cy="15" r="8" fill="#63b549" stroke="#366b28" stroke-width="1.1"/>' +
          '<path d="M22 11 L30 10 L30 19 L22 18 Z" fill="#5aa842" stroke="#366b28" stroke-width="1"/>' +
          '<ellipse cx="30" cy="14.5" rx="2" ry="4.2" fill="#23471b"/>' +
          '<circle cx="19" cy="13.5" r="1.4" fill="#172913"/></svg>';
      case 'snow_pea':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M15 21 Q14 28 16 32" stroke="#3a7d87" stroke-width="2.8" fill="none"/>' +
          '<circle cx="16" cy="15" r="8" fill="#77d0ec" stroke="#2d6e87" stroke-width="1.1"/>' +
          '<polygon points="9,12 5,9 10,15 6,19 11,18" fill="#c7f2ff"/>' +
          '<path d="M22 11 L30 10 L30 19 L22 18 Z" fill="#68c4e2" stroke="#2d6e87" stroke-width="1"/>' +
          '<ellipse cx="30" cy="14.5" rx="2" ry="4.2" fill="#1b4f66"/></svg>';
      case 'repeater':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M15 21 Q14 28 16 32" stroke="#2d6827" stroke-width="2.8" fill="none"/>' +
          '<polygon points="7,10 13,13 8,17 13,19 7,21" fill="#3a7d31"/>' +
          '<circle cx="16.5" cy="15" r="8.2" fill="#48993a" stroke="#23541d" stroke-width="1.1"/>' +
          '<path d="M23 10.5 L31 9.5 L31 19.5 L23 18.5 Z" fill="#3f8b32" stroke="#23541d" stroke-width="1"/>' +
          '<ellipse cx="31" cy="14.5" rx="2" ry="4.6" fill="#183814"/></svg>';
      case 'threepeater':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M16 32 Q12 24 10 14 M16 32 L18 12 M16 32 Q22 25 25 18" stroke="#36752c" stroke-width="2" fill="none"/>' +
          '<circle cx="10" cy="12" r="4.5" fill="#64b84a" stroke="#285920" stroke-width="0.9"/>' +
          '<circle cx="19" cy="10" r="4.8" fill="#70c754" stroke="#285920" stroke-width="0.9"/>' +
          '<circle cx="25" cy="18" r="4.5" fill="#5aa842" stroke="#285920" stroke-width="0.9"/></svg>';
      case 'split_pea':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M18 21 L18 32" stroke="#3c7a32" stroke-width="2.6"/>' +
          '<path d="M12 12 L5 11 L5 18 L12 17 Z" fill="#4f9a3e" stroke="#2a5a21" stroke-width="0.9"/>' +
          '<path d="M24 12 L31 11 L31 18 L24 17 Z" fill="#5db049" stroke="#2a5a21" stroke-width="0.9"/>' +
          '<circle cx="18" cy="14.5" r="7.4" fill="#63b549" stroke="#2a5a21" stroke-width="1.1"/></svg>';
      case 'torchwood':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M11 18 L11 32 L25 32 L25 18 Z" fill="#7c4e2a" stroke="#472811" stroke-width="1.2"/>' +
          '<path d="M18 4 C24 9 26 15 24 19 L12 19 C10 15 12 9 18 4 Z" fill="#f07b2b"/>' +
          '<path d="M18 8 C21 12 22 16 20 19 L16 19 C14 16 15 12 18 8 Z" fill="#ffe173"/></svg>';
      case 'melon_pult':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<ellipse cx="18" cy="27" rx="11" ry="6" fill="#4b8f39" stroke="#25521b" stroke-width="1.1"/>' +
          '<path d="M18 21 Q13 12 22 9" stroke="#3a752b" stroke-width="2.2" fill="none"/>' +
          '<circle cx="24" cy="11" r="6.5" fill="#5cb043" stroke="#245218" stroke-width="1.1"/>' +
          '<path d="M21 6 Q24 11 21 16 M26 6 Q24 11 27 16" stroke="#245218" stroke-width="1" fill="none"/></svg>';
      case 'wallnut':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M18 6 C25 6 29 12 28 21 C27 28 23 31 18 31 C13 31 9 28 8 21 C7 12 11 6 18 6 Z" fill="#b27e43" stroke="#4c3013" stroke-width="1.2"/>' +
          '<circle cx="14.5" cy="16" r="1.4" fill="#2c1908"/><circle cx="21.5" cy="16" r="1.4" fill="#2c1908"/></svg>';
      case 'tallnut':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M18 3 C25 3 28 9 27 21 C26 30 23 33 18 33 C13 33 10 30 9 21 C8 9 11 3 18 3 Z" fill="#9c6a34" stroke="#3e250c" stroke-width="1.3"/>' +
          '<path d="M12 12 L16 14 M24 12 L20 14" stroke="#2c1908" stroke-width="1.4" stroke-linecap="round"/>' +
          '<circle cx="14.5" cy="16" r="1.4" fill="#2c1908"/><circle cx="21.5" cy="16" r="1.4" fill="#2c1908"/></svg>';
      case 'chomper':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M14 32 Q12 24 15 19" stroke="#3d8033" stroke-width="2.8" fill="none"/>' +
          '<path d="M12 12 C18 6 28 8 29 15 L19 17 L29 20 C27 26 17 26 12 20 Z" fill="#7d3b87" stroke="#3e1845" stroke-width="1.1"/>' +
          '<polygon points="20,13 23,15 26,13" fill="#fff7ea"/>' +
          '<polygon points="20,21 23,19 26,21" fill="#fff7ea"/></svg>';
      case 'potato_mine':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<ellipse cx="18" cy="27" rx="12" ry="5" fill="#5e432c"/>' +
          '<path d="M9 26 C9 17 13 14 18 14 C23 14 27 17 27 26 Z" fill="#b78a53" stroke="#5c3e1e" stroke-width="1.1"/>' +
          '<line x1="18" y1="14" x2="18" y2="8" stroke="#c4b89b" stroke-width="1.6"/>' +
          '<circle cx="18" cy="7" r="3" fill="#d94538" stroke="#7a1b14" stroke-width="0.9"/></svg>';
      case 'squash':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M18 8 C23 8 27 15 28 24 C29 29 24 31 18 31 C12 31 7 29 8 24 C9 15 13 8 18 8 Z" fill="#5b9c46" stroke="#2d5920" stroke-width="1.2"/>' +
          '<path d="M13 18 L17 20 M23 18 L19 20" stroke="#1e3616" stroke-width="1.6" stroke-linecap="round"/></svg>';
      case 'cherry_bomb':
        return '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">' +
          '<path d="M12 20 Q15 9 20 7 Q24 11 25 21" fill="none" stroke="#4c7d36" stroke-width="1.8"/>' +
          '<circle cx="12" cy="23" r="6.8" fill="#b82528" stroke="#631113" stroke-width="1.1"/>' +
          '<circle cx="24" cy="24" r="6.6" fill="#c92c30" stroke="#631113" stroke-width="1.1"/></svg>';
      default:
        return '';
    }
  }

  function pickWeighted(pool) {
    var total = 0;
    for (var i = 0; i < pool.length; i++) total += pool[i].w;
    var r = Math.random() * total;
    for (var j = 0; j < pool.length; j++) {
      r -= pool[j].w;
      if (r <= 0) return pool[j].id;
    }
    return pool[0].id;
  }

  var activeInstance = null;

  function createGame(container) {
    var state = {
      destroyed: false,
      matchSerial: 0,
      running: false,
      paused: false,
      gameOver: false,
      victory: false,
      speedMult: 1,
      mode: 'standard', // standard | conveyor | special
      chaos: 'airdrop', // airdrop | off
      playMode: 'ai',   // ai | solo
      autoSun: true,
      buddies: [],
      buddy: null,
      aiBusy: false,
      deck: ['imitator', 'sunflower', 'peashooter', 'snow_pea', 'torchwood', 'melon_pult', 'tallnut', 'cherry_bomb'],
      conveyorCards: [],
      conveyorTimer: 2.0,
      selectedSlot: -1,
      shovelMode: false,
      pfMode: false,
      plantFood: 1,
      maxPlantFood: 3,
      sun: 225,
      wave: 1,
      maxWaves: 10,
      waveTimer: 7.5,
      waveSpawnsLeft: 0,
      spawnTicker: 0,
      skySunTimer: 5.5,
      airdropTimer: 12.0,
      time: 0,
      kills: 0,
      morphCount: 0,
      grid: [],
      mowers: [],
      zombies: [],
      projectiles: [],
      suns: [],
      airdrops: [],
      particles: [],
      pollen: [],
      floatTexts: [],
      slotCooldowns: [],
      shake: 0,
      rafId: null,
      lastTs: 0,
      rect: { x: 26, y: 18, w: 296, h: 180, cellW: 32, cellH: 36 }
    };

    function resetGridAndMowers() {
      state.grid = [];
      state.mowers = [];
      for (var r = 0; r < ROWS; r++) {
        state.grid[r] = [];
        for (var c = 0; c < COLS; c++) state.grid[r][c] = null;
        state.mowers.push({ row: r, active: false, used: false, x: 0 });
      }
      state.pollen = [];
      for (var i = 0; i < 16; i++) {
        state.pollen.push({
          x: Math.random() * 340,
          y: Math.random() * 320,
          r: 1 + Math.random() * 1.6,
          vx: 4 + Math.random() * 6,
          vy: -2 + Math.random() * 4,
          a: 0.25 + Math.random() * 0.4
        });
      }
    }
    resetGridAndMowers();

    /* ---------- 构建 DOM（零 Emoji） ---------- */
    container.innerHTML =
      '<header class="itd-topbar">' +
        '<button type="button" class="itd-back-btn" data-itd="back">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>' +
          '<span>大厅</span>' +
        '</button>' +
        '<div class="itd-title-wrap">' +
          '<div class="itd-title-main">随机模仿者塔防</div>' +
          '<div class="itd-title-sub">Botanical PvZ · Deluxe</div>' +
        '</div>' +
        '<div class="itd-top-actions">' +
          '<button type="button" class="itd-icon-btn" data-itd="speed" title="倍速">1x</button>' +
          '<button type="button" class="itd-icon-btn" data-itd="pause" title="暂停">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>' +
          '</button>' +
          '<button type="button" class="itd-icon-btn" data-itd="mute" title="音效">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>' +
          '</button>' +
          '<button type="button" class="itd-icon-btn" data-itd="setup" title="重开配置">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>' +
          '</button>' +
        '</div>' +
      '</header>' +

      '<section class="itd-hud">' +
        '<div class="itd-sun-pill">' +
          '<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="5" fill="#ffd966" stroke="#d9971a" stroke-width="1.2"/>' +
            '<g stroke="#ffd966" stroke-width="1.8" stroke-linecap="round">' +
              '<line x1="12" y1="2" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22"/>' +
              '<line x1="2" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22" y2="12"/>' +
            '</g>' +
          '</svg>' +
          '<span class="itd-sun-val" data-itd-el="sun">225</span>' +
        '</div>' +
        '<div class="itd-wave-box">' +
          '<div class="itd-wave-row">' +
            '<span data-itd-el="waveText">第 1 / 10 波</span>' +
            '<span data-itd-el="killText">击退 0</span>' +
          '</div>' +
          '<div class="itd-wave-track"><div class="itd-wave-fill" data-itd-el="waveBar"></div></div>' +
        '</div>' +
        '<button type="button" class="itd-autosun-pill is-on" data-itd="autoSun">自动收光</button>' +
      '</section>' +

      '<section class="itd-seed-bar is-8slots" data-itd-el="seedBar"></section>' +

      '<main class="itd-stage-wrap">' +
        '<div class="itd-canvas-frame">' +
          '<canvas class="itd-canvas" data-itd-el="canvas"></canvas>' +
          '<div class="itd-overlay" data-itd-el="setupOverlay">' +
            '<div class="itd-modal">' +
              '<div class="itd-modal-head">' +
                '<div class="itd-modal-kicker">Botanical Defense · 16 Plants & Lawn Mowers</div>' +
                '<h2 class="itd-modal-title">植物园拟真防线</h2>' +
                '<p class="itd-modal-desc">配备 5 台金属除草机保底、16 种经典植物与能量豆大招；可选传送带 0 阳光爽玩或与小手机搭档并肩作战。</p>' +
              '</div>' +
              '<div class="itd-opt-group">' +
                '<div class="itd-opt-label"><span>游玩方式（番外零记忆）</span></div>' +
                '<div class="itd-seg-row">' +
                  '<button type="button" class="itd-seg-btn is-active" data-itd-play="ai">与 AI 搭档共玩</button>' +
                  '<button type="button" class="itd-seg-btn" data-itd-play="solo">单人独自游玩</button>' +
                '</div>' +
              '</div>' +
              '<div class="itd-opt-group" data-itd-el="buddyGroup">' +
                '<div class="itd-opt-label"><span>选择小手机搭档</span><span data-itd-el="apiHint">读取角色中...</span></div>' +
                '<div class="itd-buddy-picker" data-itd-el="buddyPicker"></div>' +
              '</div>' +
              '<div class="itd-opt-group">' +
                '<div class="itd-opt-label"><span>玩法模式</span></div>' +
                '<div class="itd-seg-row-3">' +
                  '<button type="button" class="itd-seg-btn is-active" data-itd-mode="standard">经典8槽</button>' +
                  '<button type="button" class="itd-seg-btn" data-itd-mode="conveyor">传送带快打</button>' +
                  '<button type="button" class="itd-seg-btn" data-itd-mode="special">模仿者无尽</button>' +
                '</div>' +
              '</div>' +
              '<div class="itd-opt-group">' +
                '<div class="itd-opt-label"><span>空投盲盒事件 (chaos)</span></div>' +
                '<div class="itd-seg-row">' +
                  '<button type="button" class="itd-seg-btn is-active" data-itd-chaos="airdrop">开启空投盲盒</button>' +
                  '<button type="button" class="itd-seg-btn" data-itd-chaos="off">纯净关闭</button>' +
                '</div>' +
              '</div>' +
              '<div class="itd-opt-group" data-itd-el="deckGroup">' +
                '<div class="itd-opt-label"><span>自选 8 格卡槽（点击增减）</span><span data-itd-el="deckCount">8 / 8</span></div>' +
                '<div class="itd-deck-grid-4" data-itd-el="deckPicker"></div>' +
              '</div>' +
              '<button type="button" class="itd-primary-btn" data-itd="start">开启庭院防线</button>' +
            '</div>' +
          '</div>' +
          '<div class="itd-overlay is-hidden" data-itd-el="endOverlay">' +
            '<div class="itd-modal">' +
              '<div class="itd-modal-head">' +
                '<div class="itd-modal-kicker" data-itd-el="endKicker">Battle Report</div>' +
                '<h2 class="itd-modal-title" data-itd-el="endTitle">庭院守卫成功</h2>' +
                '<p class="itd-modal-desc" data-itd-el="endDesc"></p>' +
              '</div>' +
              '<div class="itd-stat-grid">' +
                '<div class="itd-stat-card"><div class="itd-stat-num" data-itd-el="statWave">1</div><div class="itd-stat-lbl">抵御波次</div></div>' +
                '<div class="itd-stat-card"><div class="itd-stat-num" data-itd-el="statKills">0</div><div class="itd-stat-lbl">击退丧尸</div></div>' +
                '<div class="itd-stat-card"><div class="itd-stat-num" data-itd-el="statMorphs">0</div><div class="itd-stat-lbl">模仿变身</div></div>' +
              '</div>' +
              '<button type="button" class="itd-primary-btn" data-itd="restart">再来一局</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</main>' +

      '<footer class="itd-footer">' +
        '<div class="itd-ai-bar" data-itd-el="aiBar">' +
          '<span data-itd-el="aiAvatar"></span>' +
          '<div class="itd-ai-bubble">' +
            '<div class="itd-ai-name" data-itd-el="aiName">搭档</div>' +
            '<div class="itd-ai-text" data-itd-el="aiText">选好卡槽就开局吧，我在旁边替你盯着防线。</div>' +
          '</div>' +
          '<button type="button" class="itd-ai-act-btn" data-itd="aiMove">让 TA 出招</button>' +
        '</div>' +
        '<div class="itd-log-bar">' +
          '<span class="itd-log-dot"></span>' +
          '<span class="itd-log-text" data-itd-el="logText">豌豆穿过火炬树桩会变成双倍火焰球；点能量豆再点植物可放全屏大招！</span>' +
        '</div>' +
        '<form class="itd-cmd-row" data-itd-el="cmdForm">' +
          '<input class="itd-cmd-input" type="text" data-itd-el="cmdInput" placeholder="输入指令（种 模仿者 3-4）或直接和搭档聊战术" autocomplete="off" />' +
          '<button type="submit" class="itd-cmd-btn">发送</button>' +
        '</form>' +
      '</footer>';

    var els = {
      sun: container.querySelector('[data-itd-el="sun"]'),
      waveText: container.querySelector('[data-itd-el="waveText"]'),
      killText: container.querySelector('[data-itd-el="killText"]'),
      waveBar: container.querySelector('[data-itd-el="waveBar"]'),
      autoSunBtn: container.querySelector('[data-itd="autoSun"]'),
      seedBar: container.querySelector('[data-itd-el="seedBar"]'),
      canvas: container.querySelector('[data-itd-el="canvas"]'),
      setupOverlay: container.querySelector('[data-itd-el="setupOverlay"]'),
      endOverlay: container.querySelector('[data-itd-el="endOverlay"]'),
      deckGroup: container.querySelector('[data-itd-el="deckGroup"]'),
      deckPicker: container.querySelector('[data-itd-el="deckPicker"]'),
      deckCount: container.querySelector('[data-itd-el="deckCount"]'),
      logText: container.querySelector('[data-itd-el="logText"]'),
      cmdForm: container.querySelector('[data-itd-el="cmdForm"]'),
      cmdInput: container.querySelector('[data-itd-el="cmdInput"]'),
      endKicker: container.querySelector('[data-itd-el="endKicker"]'),
      endTitle: container.querySelector('[data-itd-el="endTitle"]'),
      endDesc: container.querySelector('[data-itd-el="endDesc"]'),
      statWave: container.querySelector('[data-itd-el="statWave"]'),
      statKills: container.querySelector('[data-itd-el="statKills"]'),
      statMorphs: container.querySelector('[data-itd-el="statMorphs"]'),
      speedBtn: container.querySelector('[data-itd="speed"]'),
      pauseBtn: container.querySelector('[data-itd="pause"]'),
      muteBtn: container.querySelector('[data-itd="mute"]'),
      buddyGroup: container.querySelector('[data-itd-el="buddyGroup"]'),
      buddyPicker: container.querySelector('[data-itd-el="buddyPicker"]'),
      apiHint: container.querySelector('[data-itd-el="apiHint"]'),
      aiBar: container.querySelector('[data-itd-el="aiBar"]'),
      aiAvatar: container.querySelector('[data-itd-el="aiAvatar"]'),
      aiName: container.querySelector('[data-itd-el="aiName"]'),
      aiText: container.querySelector('[data-itd-el="aiText"]'),
      aiMoveBtn: container.querySelector('[data-itd="aiMove"]')
    };

    var ctx = els.canvas.getContext('2d');

    function log(msg) { els.logText.textContent = msg; }
    function setAiLine(msg) { if (els.aiText) els.aiText.textContent = msg; }

    function addFloatText(x, y, text, color) {
      state.floatTexts.push({ x: x, y: y, text: text, color: color || '#ffe89c', life: 1.4, maxLife: 1.4 });
    }

    function addParticles(x, y, color, count, speed) {
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * Math.PI * 2;
        var sp = (0.3 + Math.random() * 0.7) * (speed || 70);
        state.particles.push({
          x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 16,
          r: 2 + Math.random() * 3.2, color: color, life: 0.45 + Math.random() * 0.35, maxLife: 0.8
        });
      }
    }

    function cellCenter(r, c) {
      return {
        x: state.rect.x + (c + 0.5) * state.rect.cellW,
        y: state.rect.y + (r + 0.5) * state.rect.cellH
      };
    }

    /* ---------- 选卡与搭档选择器 ---------- */
    function renderDeckPicker() {
      var counts = {};
      state.deck.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
      els.deckCount.textContent = state.deck.length + ' / ' + MAX_SLOTS;
      els.deckPicker.innerHTML = PLANT_ORDER.map(function (id) {
        var p = PLANTS[id];
        var cnt = counts[id] || 0;
        return '<button type="button" class="itd-deck-chip' + (cnt > 0 ? ' is-picked' : '') + '" data-pick="' + id + '">' +
          (cnt > 0 ? '<span class="itd-deck-count">' + cnt + '</span>' : '') +
          getPlantSvg(id) +
          '<span>' + p.name + '</span>' +
        '</button>';
      }).join('');

      els.deckPicker.querySelectorAll('[data-pick]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pid = btn.getAttribute('data-pick');
          if (state.deck.length < MAX_SLOTS) {
            state.deck.push(pid);
          } else {
            var idx = state.deck.lastIndexOf(pid);
            if (idx !== -1) state.deck.splice(idx, 1);
            else { state.deck.shift(); state.deck.push(pid); }
          }
          renderDeckPicker();
        });
      });
    }

    function syncSetupButtons() {
      container.querySelectorAll('[data-itd-mode]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-itd-mode') === state.mode);
      });
      container.querySelectorAll('[data-itd-chaos]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-itd-chaos') === state.chaos);
      });
      container.querySelectorAll('[data-itd-play]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-itd-play') === state.playMode);
      });
      if (els.buddyGroup) els.buddyGroup.style.display = state.playMode === 'ai' ? '' : 'none';
      if (els.deckGroup) els.deckGroup.style.display = state.mode === 'conveyor' ? 'none' : '';
      if (els.aiBar) els.aiBar.classList.toggle('is-hidden', state.playMode !== 'ai');
    }

    function renderBuddyPicker() {
      var bridge = window.YueyueMiniGameAI;
      if (!els.buddyPicker) return;
      if (els.apiHint) {
        els.apiHint.textContent = (bridge && bridge.hasLiveGameApi()) ? 'AI 通过游戏 API 设置按需调用' : '请配置游戏 API 并选择角色';
      }
      els.buddyPicker.innerHTML = state.buddies.map(function (b) {
        var active = state.buddy && state.buddy.id === b.id;
        var av = bridge ? bridge.renderAvatarHtml(b, 20) : '';
        return '<button type="button" class="itd-buddy-chip' + (active ? ' is-active' : '') + '" data-itd-buddy="' + b.id + '">' +
          av + '<span>' + window.YueyueMiniGameAI.escapeHtml(b.name) + '</span></button>';
      }).join('');
      els.buddyPicker.querySelectorAll('[data-itd-buddy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-itd-buddy');
          state.buddy = state.buddies.filter(function (x) { return x.id === id; })[0] || null;
        window.YueyueMiniGameAI.clearHistory();
          if (bridge) bridge.saveBuddyId('imitator', state.buddy.id);
          renderBuddyPicker();
          syncAiBar();
        });
      });
    }

    function syncAiBar() {
      if (!state.buddy) { els.aiText.textContent = '请先在微信登录并建立角色档案；也可选择单人游玩。'; }
      else if (els.aiText.textContent.indexOf('请先在微信登录') >= 0) els.aiText.textContent='已选择搭档；点击出招或发送消息后请求 AI。';
      var bridge = window.YueyueMiniGameAI;
      if (!state.buddy || !els.aiName) return;
      els.aiName.textContent = state.buddy.name + ' · 战术搭档';
      els.aiAvatar.innerHTML = bridge ? bridge.renderAvatarHtml(state.buddy, 28) : '';
    }

    /* ---------- 顶部卡槽 / 传送带 + 能量豆 + 铁铲 ---------- */
    function renderSeedBar() {
      var cards = state.mode === 'conveyor' ? state.conveyorCards : state.deck;
      var html = cards.map(function (id, idx) {
        var p = PLANTS[id];
        var cd = state.mode === 'conveyor' ? 0 : (state.slotCooldowns[idx] || 0);
        var ratio = cd > 0 ? Math.min(1, cd / p.cd) : 0;
        var disabled = state.mode !== 'conveyor' && (state.sun < p.cost || cd > 0);
        var sel = !state.shovelMode && !state.pfMode && state.selectedSlot === idx;
        return '<button type="button" class="itd-seed-card' + (sel ? ' is-selected' : '') + (disabled ? ' is-disabled' : '') + '" data-slot="' + idx + '">' +
          (ratio > 0 ? '<span class="itd-seed-cd" style="transform:scaleY(' + ratio.toFixed(3) + ')"></span>' : '') +
          '<span class="itd-seed-svg">' + getPlantSvg(id) + '</span>' +
          '<span class="itd-seed-name">' + p.name + '</span>' +
          '<span class="itd-seed-cost">' + (state.mode === 'conveyor' ? '免费' : p.cost) + '</span>' +
        '</button>';
      }).join('');

      // 能量豆大招按钮
      html += '<button type="button" class="itd-pf-btn' + (state.pfMode ? ' is-selected' : '') + (state.plantFood <= 0 ? ' is-empty' : '') + '" data-itd="pf">' +
        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
          '<path d="M12 2C7 7 6 13 9 18c2 3 6 3 8 0 3-5 2-11-5-16z" fill="rgba(124,240,142,0.35)"/>' +
          '<path d="M12 7v9"/>' +
        '</svg>' +
        '<span>养料 ' + state.plantFood + '</span>' +
      '</button>';

      // 铁铲
      html += '<button type="button" class="itd-shovel-btn' + (state.shovelMode ? ' is-selected' : '') + '" data-itd="shovel">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M14 4l6 6"/><path d="M4 20l7-7"/><path d="M11 13l5-5 3 3-5 5z"/>' +
        '</svg>' +
        '<span>铁铲</span>' +
      '</button>';

      els.seedBar.innerHTML = html;

      els.seedBar.querySelectorAll('[data-slot]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = parseInt(btn.getAttribute('data-slot'), 10);
          state.shovelMode = false;
          state.pfMode = false;
          state.selectedSlot = (state.selectedSlot === idx) ? -1 : idx;
          renderSeedBar();
        });
      });
      var pfBtn = els.seedBar.querySelector('[data-itd="pf"]');
      if (pfBtn) {
        pfBtn.addEventListener('click', function () {
          if (state.plantFood <= 0) {
            log('暂无植物营养液，击退金光丧尸或开启空投可获得');
            return;
          }
          state.pfMode = !state.pfMode;
          state.shovelMode = false;
          if (state.pfMode) {
            state.selectedSlot = -1;
            log('请点击草坪上任意一株植物，释放能量豆大招！');
          }
          renderSeedBar();
        });
      }
      var shovel = els.seedBar.querySelector('[data-itd="shovel"]');
      if (shovel) {
        shovel.addEventListener('click', function () {
          state.shovelMode = !state.shovelMode;
          state.pfMode = false;
          if (state.shovelMode) state.selectedSlot = -1;
          renderSeedBar();
        });
      }
    }

    function updateHud() {
      els.sun.textContent = state.mode === 'conveyor' ? 'FREE' : Math.floor(state.sun);
      els.waveText.textContent = state.mode === 'special'
        ? ('无尽第 ' + state.wave + ' 波')
        : ('第 ' + state.wave + ' / ' + state.maxWaves + ' 波');
      els.killText.textContent = '击退 ' + state.kills;
      var pct = state.mode === 'special'
        ? Math.min(100, (state.wave % 10) * 10 || 100)
        : Math.min(100, (state.wave / state.maxWaves) * 100);
      els.waveBar.style.width = pct + '%';
    }

    /* ---------- 释放能量豆全屏大招 ---------- */
    function triggerPlantFood(p) {
      if (state.plantFood <= 0 || !p) return;
      state.plantFood--;
      state.pfMode = false;
      playTone('pf');
      var pt = cellCenter(p.row, p.col);
      addParticles(pt.x, pt.y, '#92ff9f', 20, 110);

      if (p.id === 'sunflower' || p.id === 'twin_sunflower') {
        state.sun += 150;
        addFloatText(pt.x, pt.y - 16, '大招: 黄金太阳 +150', '#ffe87c');
        log(PLANTS[p.id].name + ' 释放养料大招，瞬间产出 150 阳光！');
      } else if (p.id === 'wallnut' || p.id === 'tallnut') {
        p.hp = p.maxHp + 3500;
        p.maxHp = p.hp;
        p.armored = true;
        addFloatText(pt.x, pt.y - 16, '精钢重甲 +3500', '#d8ecff');
        log(PLANTS[p.id].name + ' 披上精钢重甲，防线稳如泰山！');
      } else if (p.id === 'melon_pult') {
        // 全屏西瓜流星雨
        state.zombies.forEach(function (z) {
          damageZombie(z, 260, false);
          addParticles(z.x, cellCenter(z.row, 0).y, '#6cd14b', 8, 80);
        });
        state.shake = 0.3;
        addFloatText(pt.x, pt.y - 16, '西瓜流星雨!', '#a9ff8c');
        log('西瓜投手释放大招：全屏西瓜雨轰炸所有丧尸！');
      } else if (p.id === 'torchwood') {
        p.blueFire = true;
        explodeArea(pt.x, pt.y, p.row, p.col, 1.5, 900);
        addFloatText(pt.x, pt.y - 16, '苍蓝圣火觉醒!', '#8ce6ff');
        log('火炬树桩觉醒苍蓝圣火，火焰弹伤害提升至 2.5 倍！');
      } else {
        // 射手/大嘴花/其它：狂射 14 连发强化弹幕
        for (var i = 0; i < 14; i++) {
          state.projectiles.push({
            row: p.row,
            x: pt.x + 8 + i * 7,
            y: pt.y - 4 + (Math.random() - 0.5) * 6,
            vx: 250,
            dmg: 45,
            ice: p.id === 'snow_pea',
            fire: false,
            blueFire: false
          });
        }
        addFloatText(pt.x, pt.y - 16, '狂暴连射弹幕!', '#b8ff9e');
        log(PLANTS[p.id].name + ' 释放营养液大招，倾泻强化弹幕！');
      }
      updateHud();
      renderSeedBar();
    }

    /* ---------- 种植与模仿者变身 ---------- */
    function plantAt(r, c, plantId, slotIdx, free) {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
      if (state.grid[r][c]) {
        log('第 ' + (r + 1) + ' 行 ' + (c + 1) + ' 列已有植物');
        return false;
      }
      var def = PLANTS[plantId];
      if (!def) return false;
      var isConveyor = state.mode === 'conveyor';
      if (!free && !isConveyor) {
        if (state.sun < def.cost) {
          log('阳光不足，需要 ' + def.cost + ' 点阳光');
          return false;
        }
        if (slotIdx >= 0 && state.slotCooldowns[slotIdx] > 0) {
          log(def.name + ' 冷却中');
          return false;
        }
        state.sun -= def.cost;
        if (slotIdx >= 0) state.slotCooldowns[slotIdx] = def.cd;
      } else if (!free && isConveyor && slotIdx >= 0) {
        state.conveyorCards.splice(slotIdx, 1);
      }

      var pObj = {
        id: plantId,
        row: r,
        col: c,
        hp: def.hp,
        maxHp: def.hp,
        timer: def.role === 'sun' ? 4.0 : (plantId === 'potato_mine' ? def.armTime : 0.65),
        armed: plantId !== 'potato_mine',
        morphTimer: plantId === 'imitator' ? 1.05 : 0,
        chewTimer: 0,
        armored: false,
        blueFire: false,
        animPhase: Math.random() * 6.28,
        recoil: 0
      };
      state.grid[r][c] = pObj;
      var pt = cellCenter(r, c);
      addParticles(pt.x, pt.y + 8, '#7eb565', 8, 52);
      playTone('plant');

      if (plantId === 'cherry_bomb') pObj.timer = 0.5;
      updateHud();
      renderSeedBar();
      return true;
    }

    function resolveImitator(pObj) {
      var r = pObj.row, c = pObj.col;
      var pt = cellCenter(r, c);
      state.morphCount += 1;
      playTone('morph');
      addParticles(pt.x, pt.y, '#d6c4f2', 16, 85);

      var roll = Math.random();
      if (roll < 0.80) {
        var newId = pickWeighted(IMITATOR_PLANT_POOL);
        state.grid[r][c] = null;
        plantAt(r, c, newId, -1, true);
        addFloatText(pt.x, pt.y - 14, '化身 ' + PLANTS[newId].name, '#c9f5b3');
        log('模仿者(' + (r + 1) + '-' + (c + 1) + ') 化身为 ' + PLANTS[newId].name);
      } else if (roll < 0.92) {
        state.grid[r][c] = null;
        state.sun += 100;
        addFloatText(pt.x, pt.y - 14, '阳光喷泉 +100', '#ffe57f');
        log('模仿者(' + (r + 1) + '-' + (c + 1) + ') 绽放为阳光喷泉 (+100)');
        updateHud();
      } else {
        state.grid[r][c] = null;
        var zId = pickWeighted(IMITATOR_ZOMBIE_POOL);
        spawnZombie(zId, r, pt.x + 8);
        addFloatText(pt.x, pt.y - 14, '拟态失控: ' + ZOMBIES[zId].name, '#ff9c8a');
        log('模仿者(' + (r + 1) + '-' + (c + 1) + ') 意外变出 ' + ZOMBIES[zId].name);
      }
    }

    function spawnZombie(zId, row, customX) {
      var def = ZOMBIES[zId] || ZOMBIES.normal;
      var r = (typeof row === 'number') ? row : Math.floor(Math.random() * ROWS);
      var dropsPf = Math.random() < 0.16;
      state.zombies.push({
        id: def.id,
        name: def.name,
        row: r,
        x: (typeof customX === 'number') ? customX : (state.rect.x + state.rect.w + 18 + Math.random() * 24),
        hp: def.hp,
        maxHp: def.hp,
        armor: def.armor || 0,
        maxArmor: def.armor || 0,
        speed: def.speed,
        dmg: def.dmg,
        slowTimer: 0,
        canVault: !!def.canVault,
        vaulted: false,
        enrage: !!def.enrage,
        enraged: false,
        fuse: def.fuse || 0,
        dropsPf: dropsPf,
        hitFlash: 0,
        walkPhase: Math.random() * 6.28
      });
    }

    function spawnSun(x, y, targetY, value) {
      state.suns.push({ x: x, y: y, targetY: targetY, value: value || 25, life: 12, bob: Math.random() * 6.28 });
    }

    function spawnAirdrop() {
      var empties = [];
      for (var r = 0; r < ROWS; r++) {
        for (var c = 1; c < COLS - 1; c++) {
          if (!state.grid[r][c]) empties.push({ r: r, c: c });
        }
      }
      if (!empties.length) return;
      var pick = empties[Math.floor(Math.random() * empties.length)];
      var pt = cellCenter(pick.r, pick.c);
      state.airdrops.push({ row: pick.r, col: pick.c, x: pt.x, y: state.rect.y - 24, targetY: pt.y, landed: false, sway: Math.random() * 6.28 });
      log('空投盲盒降落至 ' + (pick.r + 1) + '-' + (pick.c + 1) + '，点击或等待触发');
    }

    function openAirdrop(box, byZombie) {
      var pt = cellCenter(box.row, box.col);
      playTone('crate');
      addParticles(pt.x, pt.y, '#e3be74', 14, 75);
      var roll = Math.random();
      if (roll < 0.56 && !state.grid[box.row][box.col]) {
        var pid = pickWeighted(IMITATOR_PLANT_POOL);
        plantAt(box.row, box.col, pid, -1, true);
        addFloatText(pt.x, pt.y - 16, '盲盒: ' + PLANTS[pid].name, '#c9f5b3');
        log((byZombie ? '丧尸撞开' : '开启') + '空投盲盒：获得 ' + PLANTS[pid].name);
      } else if (roll < 0.78) {
        state.sun += 75;
        addFloatText(pt.x, pt.y - 16, '盲盒阳光 +75', '#ffe57f');
        log('空投盲盒补给：+75 阳光');
        updateHud();
      } else if (roll < 0.92 && state.plantFood < state.maxPlantFood) {
        state.plantFood++;
        addFloatText(pt.x, pt.y - 16, '获得植物养料 +1', '#99ffaa');
        log('空投盲盒开出 1 瓶植物营养液（能量豆）！');
        renderSeedBar();
      } else {
        var zid = pickWeighted(IMITATOR_ZOMBIE_POOL);
        spawnZombie(zid, box.row, pt.x + 4);
        addFloatText(pt.x, pt.y - 16, '盲盒伏兵: ' + ZOMBIES[zid].name, '#ff9c8a');
        log('空投盲盒藏着 ' + ZOMBIES[zid].name + '！');
      }
    }

    /* ---------- 波次推进 ---------- */
    function startWave(w) {
      state.wave = w;
      state.waveSpawnsLeft = 3 + Math.floor(w * 1.25);
      state.spawnTicker = w === 1 ? 6.0 : 1.5;
      if (w >= 3) spawnZombie('flag', Math.floor(Math.random() * ROWS));
      log('第 ' + w + ' 波丧尸正在靠近庭院，部署你的植物防线吧！');
      updateHud();
    }

    function pickWaveZombie(w) {
      var pool = [{ id: 'normal', w: 42 }];
      if (w >= 2) pool.push({ id: 'conehead', w: 26 });
      if (w >= 3) pool.push({ id: 'newspaper', w: 15 });
      if (w >= 4) pool.push({ id: 'pole_vaulting', w: 13 });
      if (w >= 5) pool.push({ id: 'buckethead', w: 14 });
      if (w >= 7) pool.push({ id: 'jack_in_the_box', w: 8 });
      if (w >= 8) pool.push({ id: 'football', w: 10 });
      return pickWeighted(pool);
    }

    function findPlantIdByName(token) {
      var t = String(token || '').trim().toLowerCase();
      for (var k in PLANTS) {
        if (PLANTS[k].name === String(token || '').trim() || k === t) return k;
      }
      if (t.indexOf('模仿') !== -1) return 'imitator';
      if (t.indexOf('双子') !== -1) return 'twin_sunflower';
      if (t.indexOf('葵') !== -1) return 'sunflower';
      if (t.indexOf('冰') !== -1) return 'snow_pea';
      if (t.indexOf('三线') !== -1) return 'threepeater';
      if (t.indexOf('双发') !== -1) return 'repeater';
      if (t.indexOf('双向') !== -1) return 'split_pea';
      if (t.indexOf('豌豆') !== -1) return 'peashooter';
      if (t.indexOf('火炬') !== -1) return 'torchwood';
      if (t.indexOf('西瓜') !== -1) return 'melon_pult';
      if (t.indexOf('高坚果') !== -1) return 'tallnut';
      if (t.indexOf('坚果') !== -1) return 'wallnut';
      if (t.indexOf('大嘴') !== -1 || t.indexOf('食人') !== -1) return 'chomper';
      if (t.indexOf('土豆') !== -1) return 'potato_mine';
      if (t.indexOf('窝瓜') !== -1) return 'squash';
      if (t.indexOf('樱桃') !== -1) return 'cherry_bomb';
      return null;
    }

    function usableSlot(cards,pid) {
      var idx=cards.findIndex(function(id,i){return id===pid && (state.mode==='conveyor' || (state.slotCooldowns[i]||0)<=0);});
      return idx>=0 ? idx : cards.indexOf(pid);
    }

    function runTextCommands(raw) {
      if (!state.running || state.gameOver || state.paused) return;
      var parts = raw.split(/[;；\n]+/);
      var executed = 0;
      parts.forEach(function (part) {
        var s = part.trim();
        if (!s) return;
        if (s === '下一波' || s === 'next') {
          if (state.waveSpawnsLeft <= 0) { state.waveTimer = 0.2; executed++; }
          return;
        }
        var shovelMatch = s.match(/^铲\s*(\d)\s*[-,\s]\s*(\d)$/);
        if (shovelMatch) {
          var sr = parseInt(shovelMatch[1], 10) - 1;
          var sc = parseInt(shovelMatch[2], 10) - 1;
          if (sr >= 0 && sr < ROWS && sc >= 0 && sc < COLS && state.grid[sr][sc]) {
            state.grid[sr][sc] = null;
            log('已铲除 ' + (sr + 1) + '-' + (sc + 1));
            executed++;
          }
          return;
        }
        var plantMatch = s.match(/^(?:种|plant)\s+(\S+)\s+(\d)\s*[-,\s]\s*(\d)$/i);
        if (plantMatch) {
          var pid = findPlantIdByName(plantMatch[1]);
          var pr = parseInt(plantMatch[2], 10) - 1;
          var pc = parseInt(plantMatch[3], 10) - 1;
          var cards = state.mode === 'conveyor' ? state.conveyorCards : state.deck;
          if (pid) {
            var slotIdx = usableSlot(cards,pid);
            if (slotIdx === -1) log('当前卡槽未携带 ' + PLANTS[pid].name);
            else if (plantAt(pr, pc, pid, slotIdx, false)) executed++;
          } else {
            log('未识别植物：' + plantMatch[1]);
          }
        }
      });
      if (!executed && raw.trim()) {
        log('指令示例：种 模仿者 3-4; 种 火炬树桩 2-5; 铲 3-4');
      }
    }

    /* ---------- AI 搭档共玩决策 ---------- */
    async function requestAiTactic(userMsg) {
      if (state.playMode !== 'ai' || !state.buddy || state.aiBusy) return;
      var bridge = window.YueyueMiniGameAI;
      if (!bridge) return;
      var requestBuddy = state.buddy, requestMatch = state.matchSerial;
      state.aiBusy = true;
      if (els.aiMoveBtn) els.aiMoveBtn.disabled = true;
      setAiLine('正在观察草坪局势...');

      var zombieSummary = state.zombies.slice(0, 6).map(function (z) {
        var colEst = Math.max(1, Math.min(COLS, Math.floor((z.x - state.rect.x) / state.rect.cellW) + 1));
        return (z.row + 1) + '行' + colEst + '列:' + z.name;
      }).join('、') || '暂无逼近丧尸';

      var cards = state.mode === 'conveyor' ? state.conveyorCards : state.deck;
      var affordable = [];
      cards.forEach(function (pid, idx) {
        if (state.mode === 'conveyor' || (state.sun >= PLANTS[pid].cost && (state.slotCooldowns[idx] || 0) <= 0)) {
          if (affordable.indexOf(PLANTS[pid].name) === -1) affordable.push(PLANTS[pid].name);
        }
      });

      var sysPrompt =
        '你正在和玩家一起玩「随机模仿者塔防」(5行9列草坪，有除草机、火炬树桩、西瓜投手、能量豆)。' +
        '你必须只返回严格 JSON：{"say":"35字以内的自然口语回复，绝不用emoji","action":"plant|airdrop|cheer","plant":"卡槽里可种的植物中文名","row":1到5的整数,"col":1到9的整数}。' +
        '若阳光不足或只想聊天，action 设为 "cheer"。say使用打算/建议语气，动作是否成功以游戏实际结算为准。';

      var gridSummary=[];state.grid.forEach(function(row,r){row.forEach(function(p,c){if(p)gridSummary.push((r+1)+'-'+(c+1)+':'+PLANTS[p.id].name+'(生命'+Math.ceil(p.hp)+')');});});
      var prompt =
        '对局状态='+(!state.running?'尚未开局/已结束':state.paused?'暂停':'进行中')+'，已占用格=['+gridSummary.join('、')+']；其余格可用。\n当前第' + state.wave + '波，阳光=' + (state.mode === 'conveyor' ? '免费传送带' : Math.floor(state.sun)) +
        '，可立刻种植的植物=[' + (affordable.join(',') || '无') + ']' +
        '，草坪空投箱=' + state.airdrops.length + '，丧尸=[' + zombieSummary + ']。' +
        (userMsg ? ('\n玩家对你说：「' + userMsg + '」') : '\n请你主动帮玩家出一招，或点评阵型。');

      var res = await bridge.askBuddy(state.buddy, sysPrompt, prompt);

      state.aiBusy = false;
      if (els.aiMoveBtn) els.aiMoveBtn.disabled = false;
      if (state.destroyed || !container.isConnected || state.buddy !== requestBuddy || state.playMode !== 'ai' || state.matchSerial !== requestMatch) return;
      var d = (res && res.data) || {};
      if (!res || !res.ok) { setAiLine(d.say || 'AI 未回复，请重试'); return; }
      if (d.say) setAiLine(d.say);

      if (state.running && !state.paused && !state.gameOver) {
        if (d.action === 'airdrop' && state.airdrops.length > 0) {
          openAirdrop(state.airdrops.shift(), false);
          setAiLine((d.say||'')+'（空投已打开：'+els.logText.textContent+'）');
        } else if (d.action === 'plant') {
          var pid = findPlantIdByName(d.plant || '');
          var r = Number(d.row) - 1, c = Number(d.col) - 1;
          var activeCards = state.mode === 'conveyor' ? state.conveyorCards : state.deck;
          var sIdx = usableSlot(activeCards,pid);
          var valid = pid && Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < ROWS && c >= 0 && c < COLS && sIdx >= 0;
          var placed = valid && plantAt(r, c, pid, sIdx, false);
          setAiLine((d.say || '') + (placed ? '（已种植：' + PLANTS[pid].name + '，' + (r+1) + '行' + (c+1) + '列）' : '（未执行种植：请检查卡槽、坐标、阳光、冷却和空地）'));
        } else if (d.action === 'airdrop') {
          setAiLine((d.say || '') + '（当前没有可打开的空投）');
        }
      } else if (d.action === 'plant' || d.action === 'airdrop') { setAiLine((d.say || '') + '（未执行：请先开局或解除暂停）'); }
      if (d.action === 'plant' || d.action === 'airdrop') bridge.recordAction(requestBuddy,els.aiText.textContent);
    }

    /* ---------- 伤害与范围溅射 ---------- */
    function damageZombie(z, dmg, isIce) {
      var rem = dmg;
      if (z.armor > 0) {
        var absorbed = Math.min(z.armor, rem);
        z.armor -= absorbed;
        rem -= absorbed;
        if (z.armor <= 0 && z.enrage && !z.enraged) {
          z.enraged = true;
          z.speed *= 1.75;
          addFloatText(z.x, cellCenter(z.row, 0).y - 18, '狂暴冲刺!', '#ff9678');
        }
      }
      if (rem > 0) z.hp -= rem;
      z.hitFlash = 0.12;
      if (isIce) z.slowTimer = 4.0;
    }

    function explodeArea(cx, cy, rCenter, cCenter, radiusCells, dmg) {
      playTone('boom');
      state.shake = 0.32;
      addParticles(cx, cy, '#ff7b4a', 20, 125);
      addParticles(cx, cy, '#ffd978', 12, 90);
      state.zombies.forEach(function (z) {
        var zc = (z.x - state.rect.x) / state.rect.cellW - 0.5;
        if (Math.abs(z.row - rCenter) <= radiusCells && Math.abs(zc - cCenter) <= radiusCells + 0.55) {
          damageZombie(z, dmg, false);
        }
      });
    }

    /* ---------- 主循环更新 ---------- */
    function update(dt) {
      if (!state.running || state.paused || state.gameOver) return;
      var sDt = dt * state.speedMult;
      state.time += sDt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

      // 飘浮金色光尘
      state.pollen.forEach(function (p) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x > state.rect.x + state.rect.w + 20) p.x = 0;
        if (p.y < 0) p.y = state.rect.y + state.rect.h;
        if (p.y > state.rect.y + state.rect.h + 10) p.y = 0;
      });

      // 传送带模式源源不断送卡
      if (state.mode === 'conveyor') {
        state.conveyorTimer -= sDt;
        if (state.conveyorTimer <= 0) {
          state.conveyorTimer = 3.2;
          if (state.conveyorCards.length < MAX_SLOTS) {
            state.conveyorCards.push(pickWeighted(CONVEYOR_POOL));
            renderSeedBar();
          }
        }
      } else {
        var cdChanged = false;
        for (var i = 0; i < state.slotCooldowns.length; i++) {
          if (state.slotCooldowns[i] > 0) {
            state.slotCooldowns[i] = Math.max(0, state.slotCooldowns[i] - sDt);
            cdChanged = true;
          }
        }
        if (cdChanged && Math.floor(state.time * 5) !== Math.floor((state.time - sDt) * 5)) renderSeedBar();
      }

      // 天空阳光
      if (state.mode !== 'conveyor') {
        state.skySunTimer -= sDt;
        if (state.skySunTimer <= 0) {
          state.skySunTimer = 6.4;
          var sx = state.rect.x + 24 + Math.random() * (state.rect.w - 48);
          var sy = state.rect.y + 30 + Math.random() * (state.rect.h - 50);
          spawnSun(sx, state.rect.y - 12, sy, 25);
        }
      }

      // 空投盲盒
      if (state.chaos === 'airdrop') {
        state.airdropTimer -= sDt;
        if (state.airdropTimer <= 0) {
          state.airdropTimer = 14.5;
          spawnAirdrop();
        }
      }

      // 波次刷怪
      if (state.waveSpawnsLeft > 0) {
        state.spawnTicker -= sDt;
        if (state.spawnTicker <= 0) {
          state.waveSpawnsLeft--;
          state.spawnTicker = Math.max(1.5, 4.4 - state.wave * 0.24);
          spawnZombie(pickWaveZombie(state.wave));
        }
      } else if (state.zombies.length === 0) {
        if (state.mode !== 'special' && state.wave >= state.maxWaves) {
          finishGame(true);
          return;
        }
        state.waveTimer -= sDt;
        if (state.waveTimer <= 0) {
          startWave(state.wave + 1);
          state.waveTimer = 5.5;
        }
      }

      // 更新植物
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var p = state.grid[r][c];
          if (!p) continue;
          p.animPhase += sDt * 3.2;
          if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - sDt * 4);
          var def = PLANTS[p.id];
          var pt = cellCenter(r, c);

          if (p.id === 'imitator') {
            p.morphTimer -= sDt;
            if (p.morphTimer <= 0) resolveImitator(p);
            continue;
          }

          if (def.role === 'sun') {
            p.timer -= sDt;
            if (p.timer <= 0) {
              p.timer = def.interval;
              spawnSun(pt.x + (Math.random() - 0.5) * 14, pt.y - 6, pt.y + 8, def.sunVal || 25);
            }
          } else if (p.id === 'cherry_bomb') {
            p.timer -= sDt;
            if (p.timer <= 0) {
              explodeArea(pt.x, pt.y, r, c, 1.2, def.dmg);
              state.grid[r][c] = null;
            }
          } else if (p.id === 'potato_mine') {
            if (!p.armed) {
              p.timer -= sDt;
              if (p.timer <= 0) { p.armed = true; addFloatText(pt.x, pt.y - 12, '已就绪', '#ffd6a1'); }
            } else {
              for (var zi = 0; zi < state.zombies.length; zi++) {
                var zb = state.zombies[zi];
                if (zb.row === r && Math.abs(zb.x - pt.x) < state.rect.cellW * 0.55) {
                  explodeArea(pt.x, pt.y, r, c, 0.6, def.dmg);
                  state.grid[r][c] = null;
                  break;
                }
              }
            }
          } else if (p.id === 'squash') {
            for (var sj = 0; sj < state.zombies.length; sj++) {
              var zs = state.zombies[sj];
              if (zs.row === r && Math.abs(zs.x - pt.x) < state.rect.cellW * 0.95) {
                explodeArea(zs.x, pt.y, r, c, 0.7, def.dmg);
                addFloatText(zs.x, pt.y - 18, '重压 -1800', '#c8f09c');
                state.grid[r][c] = null;
                break;
              }
            }
          } else if (p.id === 'chomper') {
            if (p.chewTimer > 0) {
              p.chewTimer = Math.max(0, p.chewTimer - sDt);
            } else {
              for (var cj = 0; cj < state.zombies.length; cj++) {
                var zc = state.zombies[cj];
                if (zc.row === r && zc.x >= pt.x - 4 && zc.x <= pt.x + state.rect.cellW * 1.15) {
                  zc.hp = 0;
                  zc.armor = 0;
                  p.chewTimer = def.chewTime;
                  playTone('plant');
                  addParticles(zc.x, pt.y, '#9f52ad', 12, 70);
                  addFloatText(pt.x, pt.y - 16, '一口秒吞!', '#e4b3ff');
                  break;
                }
              }
            }
          } else if (def.role === 'threepeater') {
            p.timer -= sDt;
            if (p.timer <= 0) {
              var needShoot = false;
              for (var tk = 0; tk < state.zombies.length; tk++) {
                if (Math.abs(state.zombies[tk].row - r) <= 1 && state.zombies[tk].x >= pt.x - 8) {
                  needShoot = true; break;
                }
              }
              if (needShoot) {
                p.timer = def.interval;
                p.recoil = 1;
                playTone('pea');
                [-1, 0, 1].forEach(function (dr) {
                  var nr = r + dr;
                  if (nr >= 0 && nr < ROWS) {
                    state.projectiles.push({
                      row: nr, x: pt.x + 10, y: cellCenter(nr, c).y - 4,
                      vx: 205, dmg: def.dmg, ice: false, fire: false, blueFire: false
                    });
                  }
                });
              }
            }
          } else if (def.role === 'melon') {
            p.timer -= sDt;
            if (p.timer <= 0) {
              var targetZ = null;
              for (var mk = 0; mk < state.zombies.length; mk++) {
                var mz = state.zombies[mk];
                if (mz.row === r && mz.x >= pt.x - 8) {
                  if (!targetZ || mz.x < targetZ.x) targetZ = mz;
                }
              }
              if (targetZ) {
                p.timer = def.interval;
                p.recoil = 1;
                playTone('pea');
                state.projectiles.push({
                  row: r, kind: 'melon',
                  startX: pt.x + 4, startY: pt.y - 10,
                  targetX: targetZ.x, targetY: pt.y,
                  x: pt.x + 4, y: pt.y - 10,
                  t: 0, dur: 0.72, dmg: def.dmg, splash: def.splash
                });
              }
            }
          } else if (def.role === 'shooter') {
            p.timer -= sDt;
            if (p.timer <= 0) {
              var hasAhead = false, hasBehind = false;
              for (var k = 0; k < state.zombies.length; k++) {
                if (state.zombies[k].row === r) {
                  if (state.zombies[k].x >= pt.x - 8) hasAhead = true;
                  if (state.zombies[k].x < pt.x) hasBehind = true;
                }
              }
              if (hasAhead || (def.split && hasBehind)) {
                p.timer = def.interval;
                p.recoil = 1;
                playTone('pea');
                if (hasAhead) {
                  state.projectiles.push({ row: r, x: pt.x + 10, y: pt.y - 4, vx: 205, dmg: def.dmg, ice: def.proj === 'ice', fire: false, blueFire: false });
                  if (def.shots === 2) {
                    state.projectiles.push({ row: r, x: pt.x - 4, y: pt.y - 4, vx: 205, dmg: def.dmg, ice: false, fire: false, blueFire: false });
                  }
                }
                if (def.split && hasBehind) {
                  state.projectiles.push({ row: r, x: pt.x - 10, y: pt.y - 4, vx: -205, dmg: def.dmg, ice: false, fire: false, blueFire: false });
                }
              }
            }
          }
        }
      }

      // 更新金属除草机（每行保底！）
      state.mowers.forEach(function (mw) {
        if (!mw.active) return;
        mw.x += 235 * sDt;
        addParticles(mw.x - 8, cellCenter(mw.row, 0).y + 6, '#87c966', 1, 40);
        state.zombies.forEach(function (z) {
          if (z.row === mw.row && Math.abs(z.x - mw.x) < 20) {
            z.hp = 0;
            z.armor = 0;
          }
        });
        if (mw.x > state.rect.x + state.rect.w + 32) {
          mw.active = false;
          mw.used = true;
        }
      });

      // 更新空投
      for (var ai = state.airdrops.length - 1; ai >= 0; ai--) {
        var box = state.airdrops[ai];
        box.sway += sDt * 2.6;
        if (!box.landed) {
          box.y += 38 * sDt;
          if (box.y >= box.targetY) { box.y = box.targetY; box.landed = true; }
        } else {
          for (var az = 0; az < state.zombies.length; az++) {
            var zbox = state.zombies[az];
            if (zbox.row === box.row && Math.abs(zbox.x - box.x) < state.rect.cellW * 0.42) {
              state.airdrops.splice(ai, 1);
              openAirdrop(box, true);
              break;
            }
          }
        }
      }

      // 更新子弹（含火炬树桩点燃 + 西瓜抛物线溅射！）
      for (var pi = state.projectiles.length - 1; pi >= 0; pi--) {
        var pr = state.projectiles[pi];
        if (pr.kind === 'melon') {
          pr.t += sDt / pr.dur;
          var u = Math.min(1, pr.t);
          pr.x = pr.startX + (pr.targetX - pr.startX) * u;
          pr.y = pr.startY + (pr.targetY - pr.startY) * u - Math.sin(u * Math.PI) * 48;
          if (pr.t >= 1) {
            addParticles(pr.x, pr.y, '#6cd14b', 10, 75);
            state.zombies.forEach(function (zm) {
              if (Math.abs(zm.row - pr.row) <= 1 && Math.abs(zm.x - pr.x) <= state.rect.cellW * 1.15) {
                var isDirect = zm.row === pr.row && Math.abs(zm.x - pr.x) < 18;
                damageZombie(zm, isDirect ? pr.dmg : pr.splash, false);
              }
            });
            state.projectiles.splice(pi, 1);
          }
          continue;
        }

        pr.x += pr.vx * sDt;
        if (pr.x > state.rect.x + state.rect.w + 26 || pr.x < state.rect.x - 20) {
          state.projectiles.splice(pi, 1);
          continue;
        }

        // 检查是否穿过火炬树桩：普通豌豆点燃成火焰豌豆（2倍/2.5倍伤害）！
        var pCol = Math.floor((pr.x - state.rect.x) / state.rect.cellW);
        if (pCol >= 0 && pCol < COLS && pr.vx > 0) {
          var cellP = state.grid[pr.row][pCol];
          if (cellP && cellP.id === 'torchwood' && !pr.fire && !pr.blueFire) {
            if (pr.ice) {
              pr.ice = false; // 寒冰过火融化为普通豌豆
            } else {
              pr.fire = !cellP.blueFire;
              pr.blueFire = !!cellP.blueFire;
              pr.dmg = Math.round(pr.dmg * (cellP.blueFire ? 2.5 : 2.0));
              addParticles(pr.x, pr.y, cellP.blueFire ? '#85e8ff' : '#ff9944', 5, 45);
            }
          }
        }

        var hit = false;
        for (var pz = 0; pz < state.zombies.length; pz++) {
          var zm = state.zombies[pz];
          if (zm.row === pr.row && Math.abs(zm.x - pr.x) < 14) {
            damageZombie(zm, pr.dmg, pr.ice);
            if (pr.fire || pr.blueFire) {
              // 火焰微溅射
              state.zombies.forEach(function (oz) {
                if (oz !== zm && oz.row === pr.row && Math.abs(oz.x - pr.x) < 28) {
                  damageZombie(oz, Math.round(pr.dmg * 0.35), false);
                }
              });
            }
            addParticles(pr.x, pr.y, pr.blueFire ? '#7ce8ff' : (pr.fire ? '#ff8838' : (pr.ice ? '#9ae8ff' : '#7ed957')), 5, 52);
            hit = true;
            break;
          }
        }
        if (hit) state.projectiles.splice(pi, 1);
      }

      // 更新丧尸
      for (var zIdx = state.zombies.length - 1; zIdx >= 0; zIdx--) {
        var z = state.zombies[zIdx];
        if (z.hp <= 0) {
          var zpt = cellCenter(z.row, 0);
          addParticles(z.x, zpt.y, '#6d7a66', 10, 62);
          if (z.dropsPf && state.plantFood < state.maxPlantFood) {
            state.plantFood++;
            addFloatText(z.x, zpt.y - 16, '掉落植物养料 +1', '#99ffaa');
            renderSeedBar();
          }
          state.zombies.splice(zIdx, 1);
          state.kills += 1;
          updateHud();
          continue;
        }
        if (z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - sDt);
        if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - sDt);

        if (z.id === 'jack_in_the_box' && z.fuse > 0 && z.x < state.rect.x + state.rect.w - 22) {
          z.fuse -= sDt;
          if (z.fuse <= 0) {
            var jCol = Math.max(0, Math.min(COLS - 1, Math.floor((z.x - state.rect.x) / state.rect.cellW)));
            playTone('boom');
            state.shake = 0.28;
            addParticles(z.x, cellCenter(z.row, jCol).y, '#f28b50', 18, 100);
            for (var dr = -1; dr <= 1; dr++) {
              for (var dc = -1; dc <= 1; dc++) {
                var nr = z.row + dr, nc = jCol + dc;
                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) state.grid[nr][nc] = null;
              }
            }
            addFloatText(z.x, cellCenter(z.row, jCol).y - 16, '小丑盒自爆!', '#ff8c73');
            state.zombies.splice(zIdx, 1);
            continue;
          }
        }

        var colIdx = Math.floor((z.x - state.rect.x) / state.rect.cellW);
        var blocker = (colIdx >= 0 && colIdx < COLS) ? state.grid[z.row][colIdx] : null;
        var spd = z.speed * (z.slowTimer > 0 ? 0.5 : 1);

        if (blocker && blocker.id !== 'cherry_bomb') {
          if (z.canVault && !z.vaulted) {
            z.vaulted = true;
            if (PLANTS[blocker.id] && PLANTS[blocker.id].blocksVault) {
              z.speed = 12.5;
              addFloatText(z.x, cellCenter(z.row, colIdx).y - 16, '高坚果拦截!', '#ffe29c');
            } else {
              z.x -= state.rect.cellW * 1.08;
              z.speed = 12.5;
              addFloatText(z.x, cellCenter(z.row, colIdx).y - 16, '撑杆飞跃', '#d6e3ff');
            }
          } else {
            blocker.hp -= z.dmg * sDt;
            if (blocker.hp <= 0) state.grid[z.row][colIdx] = null;
          }
        } else {
          z.x -= spd * sDt;
          z.walkPhase += sDt * (z.slowTimer > 0 ? 2.5 : 5.0);
        }

        // 触发本行除草机保底，或二次突破判负
        if (z.x < state.rect.x - 4) {
          var mw = state.mowers[z.row];
          if (mw && !mw.used && !mw.active) {
            mw.active = true;
            mw.x = state.rect.x - 10;
            playTone('mower');
            addFloatText(state.rect.x + 28, cellCenter(z.row, 0).y - 14, '除草机紧急清场!', '#ffe48c');
            log('第 ' + (z.row + 1) + ' 行金属除草机启动，碾压清场！');
          } else if (!mw || mw.used) {
            finishGame(false);
            return;
          }
        }
      }

      // 更新阳光（支持自动拾取！）
      for (var si = state.suns.length - 1; si >= 0; si--) {
        var s = state.suns[si];
        s.bob += sDt * 3.5;
        s.life -= sDt;
        if (s.y < s.targetY) s.y = Math.min(s.targetY, s.y + 44 * sDt);
        if (state.autoSun && s.y >= s.targetY - 4 && s.life < 11.2) {
          state.sun += s.value;
          playTone('sun');
          addFloatText(s.x, s.y - 8, '+' + s.value, '#ffe885');
          state.suns.splice(si, 1);
          updateHud();
          renderSeedBar();
          continue;
        }
        if (s.life <= 0) state.suns.splice(si, 1);
      }

      // 粒子与浮字
      for (var k2 = state.particles.length - 1; k2 >= 0; k2--) {
        var ptc = state.particles[k2];
        ptc.x += ptc.vx * dt; ptc.y += ptc.vy * dt; ptc.vy += 120 * dt; ptc.life -= dt;
        if (ptc.life <= 0) state.particles.splice(k2, 1);
      }
      for (var f2 = state.floatTexts.length - 1; f2 >= 0; f2--) {
        var ft = state.floatTexts[f2];
        ft.y -= 18 * dt; ft.life -= dt;
        if (ft.life <= 0) state.floatTexts.splice(f2, 1);
      }
    }

    function finishGame(win) {
      state.running = false;
      state.gameOver = true;
      state.victory = win;
      els.endKicker.textContent = win ? 'Garden Secured' : 'Defense Breached';
      els.endTitle.textContent = win ? '庭院防线大获全胜' : '防线被丧尸突破';
      els.endDesc.textContent = win
        ? '你守住了全部波次，植物园重归阳光与生机。'
        : '丧尸突破了无除草机保护的防线，试试火炬树桩配双发或传送带模式吧。';
      els.statWave.textContent = state.wave;
      els.statKills.textContent = state.kills;
      els.statMorphs.textContent = state.morphCount;
      els.endOverlay.classList.remove('is-hidden');
    }

    /* ---------- 豪华拟真花园 Canvas 渲染 ---------- */
    function resizeCanvas() {
      var frame = els.canvas.parentElement;
      if (!frame) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = frame.clientWidth || 350;
      var h = frame.clientHeight || 380;
      els.canvas.width = Math.round(w * dpr);
      els.canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var padLeft = 24, padRight = 14, padY = 18;
      var usableW = w - padLeft - padRight;
      var usableH = h - padY * 2;
      state.rect.x = padLeft;
      state.rect.y = padY;
      state.rect.w = usableW;
      state.rect.h = usableH;
      state.rect.cellW = usableW / COLS;
      state.rect.cellH = usableH / ROWS;
    }

    function drawLawn(w, h) {
      var bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#2a3d27');
      bgGrad.addColorStop(1, '#182617');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      var rx = state.rect.x, ry = state.rect.y, rw = state.rect.w, rh = state.rect.h;
      var cw = state.rect.cellW, ch = state.rect.cellH;

      // 左侧红砖花房石阶
      var brickGrad = ctx.createLinearGradient(0, 0, rx, 0);
      brickGrad.addColorStop(0, '#4f3526');
      brickGrad.addColorStop(0.75, '#6e4c36');
      brickGrad.addColorStop(1, '#8c694d');
      ctx.fillStyle = brickGrad;
      ctx.fillRect(0, ry - 6, rx, rh + 12);

      // 右侧鹅卵石与铜栅栏边缘
      ctx.fillStyle = '#3b3c36';
      ctx.fillRect(rx + rw, ry - 4, w - (rx + rw), rh + 8);
      ctx.strokeStyle = 'rgba(218, 192, 134, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx + rw + 1, ry - 4);
      ctx.lineTo(rx + rw + 1, ry + rh + 4);
      ctx.stroke();

      // 交替草坪条纹（带阳光立体感）
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var tx = rx + c * cw, ty = ry + r * ch;
          var light = (r + c) % 2 === 0;
          var g = ctx.createLinearGradient(tx, ty, tx, ty + ch);
          if (light) { g.addColorStop(0, '#558e45'); g.addColorStop(1, '#477b39'); }
          else { g.addColorStop(0, '#477a3a'); g.addColorStop(1, '#3c6a31'); }
          ctx.fillStyle = g;
          ctx.fillRect(tx, ty, cw + 0.5, ch + 0.5);

          ctx.strokeStyle = 'rgba(255,255,220,0.07)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(tx + cw * 0.24, ty + ch * 0.72); ctx.lineTo(tx + cw * 0.28, ty + ch * 0.56);
          ctx.moveTo(tx + cw * 0.72, ty + ch * 0.36); ctx.lineTo(tx + cw * 0.77, ty + ch * 0.22);
          ctx.stroke();
        }
      }

      // 石材行线与列坐标
      ctx.strokeStyle = 'rgba(20, 35, 18, 0.24)';
      ctx.lineWidth = 1;
      for (var r2 = 0; r2 <= ROWS; r2++) {
        ctx.beginPath(); ctx.moveTo(rx, ry + r2 * ch); ctx.lineTo(rx + rw, ry + r2 * ch); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(242, 232, 206, 0.5)';
      ctx.font = '600 9px -apple-system, sans-serif';
      for (var c3 = 0; c3 < COLS; c3++) {
        ctx.fillText(String(c3 + 1), rx + (c3 + 0.42) * cw, ry - 5);
      }

      // 斜射日光与飘浮光尘
      var sunRay = ctx.createLinearGradient(0, 0, w * 0.65, h * 0.75);
      sunRay.addColorStop(0, 'rgba(255, 244, 198, 0.14)');
      sunRay.addColorStop(1, 'rgba(255, 244, 198, 0)');
      ctx.fillStyle = sunRay;
      ctx.fillRect(rx, ry, rw, rh);

      state.pollen.forEach(function (pl) {
        ctx.fillStyle = 'rgba(255, 245, 196, ' + pl.a.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill();
      });
    }

    function drawMowers() {
      state.mowers.forEach(function (mw) {
        if (mw.used) return;
        var y = cellCenter(mw.row, 0).y + 4;
        var x = mw.active ? mw.x : (state.rect.x - 11);
        ctx.save();
        ctx.translate(x, y);
        // 阴影
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(0, 8, 9, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        // 机身红铜金属壳
        ctx.fillStyle = '#b5392c';
        ctx.strokeStyle = '#e8c488';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(-8, -3, 15, 9, 3); ctx.fill(); ctx.stroke();
        // 推杆
        ctx.strokeStyle = '#d4d8dc';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(-10, -11); ctx.stroke();
        // 轮子
        ctx.fillStyle = '#222426';
        ctx.beginPath(); ctx.arc(-4, 6, 3.2, 0, Math.PI * 2); ctx.arc(4, 6, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }

    function drawPlantEntity(p) {
      var pt = cellCenter(p.row, p.col);
      var scale = Math.min(state.rect.cellW, state.rect.cellH) / 46;
      var sway = Math.sin(p.animPhase) * 1.4;
      var recoilX = -p.recoil * 3.5;

      ctx.save();
      ctx.translate(pt.x + recoilX, pt.y + 4 * scale);
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(12, 24, 10, 0.35)';
      ctx.beginPath(); ctx.ellipse(0, 12, 13, 5, 0, 0, Math.PI * 2); ctx.fill();

      if (p.id === 'imitator') {
        var spin = (1.05 - p.morphTimer) * 6;
        ctx.strokeStyle = 'rgba(220, 202, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, -2, 16 + Math.sin(spin * 2) * 2, spin, spin + Math.PI * 1.4); ctx.stroke();
        var ig = ctx.createRadialGradient(-4, -8, 2, 0, -2, 15);
        ig.addColorStop(0, '#f3f1ed'); ig.addColorStop(0.65, '#aba8b0'); ig.addColorStop(1, '#5e5b64');
        ctx.fillStyle = ig;
        ctx.beginPath(); ctx.ellipse(0, -1, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.id === 'sunflower' || p.id === 'twin_sunflower') {
        var heads = p.id === 'twin_sunflower' ? [-6, 6] : [0];
        heads.forEach(function (hx) {
          ctx.save();
          ctx.strokeStyle = '#3f7f32'; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(0, 11); ctx.quadraticCurveTo(hx * 0.4, 2, hx + sway * 0.7, -7); ctx.stroke();
          ctx.translate(hx + sway * 0.7, -8);
          var rScale = p.id === 'twin_sunflower' ? 0.76 : 1;
          ctx.scale(rScale, rScale);
          for (var i = 0; i < 12; i++) {
            ctx.save(); ctx.rotate((i * Math.PI) / 6);
            ctx.fillStyle = i % 2 === 0 ? '#f6c53b' : '#e4a721';
            ctx.beginPath(); ctx.ellipse(0, -10.5, 3, 5.5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = '#5c3919';
          ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        });
      } else if (p.id === 'torchwood') {
        // 火焰光晕
        var glow = ctx.createRadialGradient(0, -10, 2, 0, -10, 22);
        glow.addColorStop(0, p.blueFire ? 'rgba(110, 232, 255, 0.65)' : 'rgba(255, 165, 65, 0.6)');
        glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, -10, 22, 0, Math.PI * 2); ctx.fill();
        // 树桩本体
        ctx.fillStyle = '#754826';
        ctx.strokeStyle = '#42250f';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(-10, -4, 20, 16, 4); ctx.fill(); ctx.stroke();
        // 摇曳火焰
        var flk = Math.sin(state.time * 14 + p.animPhase) * 2.5;
        ctx.fillStyle = p.blueFire ? '#44c2ff' : '#f27824';
        ctx.beginPath(); ctx.moveTo(-9, -4); ctx.quadraticCurveTo(-8, -16, flk, -23); ctx.quadraticCurveTo(9, -15, 9, -4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = p.blueFire ? '#d4f8ff' : '#ffe478';
        ctx.beginPath(); ctx.moveTo(-5, -4); ctx.quadraticCurveTo(-3, -12, flk * 0.6, -17); ctx.quadraticCurveTo(4, -11, 5, -4); ctx.closePath(); ctx.fill();
      } else if (p.id === 'melon_pult') {
        ctx.fillStyle = '#4a8c38';
        ctx.beginPath(); ctx.ellipse(0, 6, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#336b24'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-2, 1); ctx.quadraticCurveTo(-6, -10, 4, -12); ctx.stroke();
        var mg = ctx.createRadialGradient(4, -14, 1.5, 6, -12, 8.5);
        mg.addColorStop(0, '#88d66b'); mg.addColorStop(1, '#397828');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(6, -12, 7.5, 0, Math.PI * 2); ctx.fill();
      } else if (p.id === 'chomper') {
        ctx.strokeStyle = '#3a7a30'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-4, 11); ctx.quadraticCurveTo(-7, 2, -2, -5); ctx.stroke();
        ctx.fillStyle = p.chewTimer > 0 ? '#683070' : '#893e94';
        ctx.strokeStyle = '#3d1742'; ctx.lineWidth = 1.2;
        var mouth = p.chewTimer > 0 ? Math.abs(Math.sin(state.time * 8)) * 3 : 6;
        ctx.beginPath();
        ctx.arc(2, -7, 11, 0.25 + mouth * 0.04, Math.PI * 2 - (0.25 + mouth * 0.04));
        ctx.lineTo(2, -7);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (p.id === 'wallnut' || p.id === 'tallnut') {
        var hRad = p.id === 'tallnut' ? 18.5 : 14;
        var wg = ctx.createRadialGradient(-4, -6, 2, 0, -2, hRad + 2);
        wg.addColorStop(0, p.armored ? '#e2eef7' : '#deb072');
        wg.addColorStop(0.65, p.armored ? '#8fa8bd' : '#9d6a36');
        wg.addColorStop(1, p.armored ? '#4a5f73' : '#593818');
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.ellipse(0, p.id === 'tallnut' ? -5 : -1, 12.5, hRad, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = p.armored ? '#d4e8f7' : '#472a0f'; ctx.lineWidth = 1.3; ctx.stroke();
      } else if (p.id === 'potato_mine') {
        ctx.fillStyle = '#5c4128'; ctx.beginPath(); ctx.ellipse(0, 8, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        if (p.armed) {
          ctx.fillStyle = '#b78a53'; ctx.beginPath(); ctx.arc(0, 3, 9.5, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = '#d4c9af'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -13); ctx.stroke();
          ctx.fillStyle = Math.sin(state.time * 8) > 0 ? '#ff4f42' : '#9c2219';
          ctx.beginPath(); ctx.arc(0, -14, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.id === 'squash') {
        ctx.fillStyle = '#579c43'; ctx.beginPath(); ctx.ellipse(0, -1, 11.5, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1b3813'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-1, 0); ctx.moveTo(6, -2); ctx.lineTo(1, 0); ctx.stroke();
      } else if (p.id === 'cherry_bomb') {
        var pulse = 1 + Math.sin(state.time * 24) * 0.1; ctx.scale(pulse, pulse);
        ctx.strokeStyle = '#4f8536'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-6, 1); ctx.quadraticCurveTo(0, -14, 6, 2); ctx.stroke();
        ctx.fillStyle = '#c42428';
        ctx.beginPath(); ctx.arc(-6.5, 4, 7.5, 0, Math.PI * 2); ctx.arc(6.5, 5, 7.5, 0, Math.PI * 2); ctx.fill();
      } else {
        // 各类豌豆射手
        var isIce = p.id === 'snow_pea';
        var isRep = p.id === 'repeater' || p.id === 'threepeater';
        ctx.strokeStyle = isIce ? '#32788a' : (isRep ? '#296324' : '#3a7c31'); ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(0, 11); ctx.quadraticCurveTo(-2, 3, sway * 0.6, -5); ctx.stroke();
        ctx.translate(sway * 0.6, -7);
        ctx.fillStyle = isIce ? '#67c6e3' : (isRep ? '#3e8c33' : '#5bb347');
        ctx.beginPath(); ctx.roundRect(4, -5, 12, 9, 3); ctx.fill();
        if (p.id === 'split_pea') { ctx.beginPath(); ctx.roundRect(-16, -5, 12, 9, 3); ctx.fill(); }
        var hg = ctx.createRadialGradient(-3, -4, 1.5, 0, 0, 10);
        if (isIce) { hg.addColorStop(0, '#c2f3ff'); hg.addColorStop(1, '#2a6f8a'); }
        else { hg.addColorStop(0, '#9be57a'); hg.addColorStop(1, '#2a6320'); }
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 9.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#142611'; ctx.beginPath(); ctx.arc(3.5, -1.5, 1.5, 0, Math.PI * 2); ctx.fill();
      }

      if (p.hp < p.maxHp && p.maxHp < 9000) {
        var hpPct = Math.max(0, p.hp / p.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(-13, -21, 26, 3.2);
        ctx.fillStyle = hpPct > 0.4 ? '#7fd668' : '#e86850'; ctx.fillRect(-13, -21, 26 * hpPct, 3.2);
      }
      ctx.restore();
    }

    function drawZombieEntity(z) {
      var y = cellCenter(z.row, 0).y + 4;
      var scale = Math.min(state.rect.cellW, state.rect.cellH) / 46;
      var bob = Math.abs(Math.sin(z.walkPhase)) * 2.2;

      ctx.save();
      ctx.translate(z.x, y - bob);
      ctx.scale(scale, scale);

      // 金光能量豆携带光环
      if (z.dropsPf) {
        ctx.strokeStyle = 'rgba(130, 248, 148, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(0, 12 + bob, 14, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
      }

      ctx.fillStyle = 'rgba(10, 18, 10, 0.36)';
      ctx.beginPath(); ctx.ellipse(0, 13 + bob, 11, 4.2, 0, 0, Math.PI * 2); ctx.fill();

      var coatColor = z.id === 'football' ? '#7b222a' : (z.slowTimer > 0 ? '#4d6f82' : '#4a4742');
      ctx.fillStyle = coatColor;
      ctx.beginPath(); ctx.roundRect(-7, -5, 14, 16, 4); ctx.fill();

      ctx.strokeStyle = z.slowTimer > 0 ? '#79b2c9' : '#85967a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(-14, 1); ctx.stroke();

      ctx.fillStyle = z.hitFlash > 0 ? '#ffffff' : (z.slowTimer > 0 ? '#84bfd6' : '#96a888');
      ctx.beginPath(); ctx.arc(0, -11, 7.5, 0, Math.PI * 2); ctx.fill();

      if (z.id === 'conehead' && z.armor > 0) {
        ctx.fillStyle = '#e07a2f';
        ctx.beginPath(); ctx.moveTo(-8, -15); ctx.lineTo(0, -29); ctx.lineTo(8, -15); ctx.closePath(); ctx.fill();
      } else if (z.id === 'buckethead' && z.armor > 0) {
        ctx.fillStyle = '#9ea8b0';
        ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-6.5, -26); ctx.lineTo(6.5, -26); ctx.lineTo(8, -14); ctx.closePath(); ctx.fill();
      } else if (z.id === 'football' && z.armor > 0) {
        ctx.fillStyle = '#992832'; ctx.beginPath(); ctx.arc(0, -12, 9.2, Math.PI, 0); ctx.fill();
      } else if (z.id === 'flag') {
        ctx.strokeStyle = '#7c5b3b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(-11, -24); ctx.stroke();
        ctx.fillStyle = '#b8322c'; ctx.beginPath(); ctx.moveTo(-11, -24); ctx.lineTo(3, -20); ctx.lineTo(-11, -15); ctx.closePath(); ctx.fill();
      } else if (z.id === 'pole_vaulting' && !z.vaulted) {
        ctx.strokeStyle = '#d8c7a3'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-19, 8); ctx.lineTo(14, -12); ctx.stroke();
      } else if (z.id === 'newspaper' && z.armor > 0) {
        ctx.fillStyle = '#ece6d8'; ctx.fillRect(-15, -7, 8, 12);
      }

      var totalMax = z.maxHp + z.maxArmor;
      var totalCur = Math.max(0, z.hp + z.armor);
      if (totalCur < totalMax) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-11, -30, 22, 3);
        ctx.fillStyle = z.armor > 0 ? '#e8b95b' : '#e05848'; ctx.fillRect(-11, -30, 22 * (totalCur / totalMax), 3);
      }
      ctx.restore();
    }

    function drawAirdropBox(box) {
      ctx.save(); ctx.translate(box.x, box.y);
      if (!box.landed) {
        ctx.strokeStyle = 'rgba(240,232,214,0.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-5, -2); ctx.moveTo(10, -14); ctx.lineTo(5, -2); ctx.stroke();
        ctx.fillStyle = '#e8dec8'; ctx.beginPath(); ctx.arc(0, -14, 12, Math.PI, 0); ctx.fill();
      }
      ctx.fillStyle = '#8f6234'; ctx.strokeStyle = '#e3c078'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(-10, -8, 20, 17, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f7df99'; ctx.font = '800 10px -apple-system, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('?', 0, 4);
      ctx.restore();
    }

    function drawSunOrb(s) {
      var y = s.y + Math.sin(s.bob) * 2.5;
      ctx.save(); ctx.translate(s.x, y);
      var rg = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
      rg.addColorStop(0, '#fff7cc'); rg.addColorStop(0.5, '#ffd24d'); rg.addColorStop(1, 'rgba(255,198,46,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe57f'; ctx.beginPath(); ctx.arc(0, 0, 7.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function render() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = els.canvas.width / dpr, h = els.canvas.height / dpr;
      ctx.save();
      if (state.shake > 0) {
        var amp = state.shake * 10;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }
      drawLawn(w, h);
      drawMowers();

      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          if (state.grid[r][c]) drawPlantEntity(state.grid[r][c]);
        }
      }
      state.airdrops.forEach(drawAirdropBox);
      state.zombies.forEach(drawZombieEntity);

      state.projectiles.forEach(function (pr) {
        ctx.save();
        if (pr.kind === 'melon') {
          ctx.fillStyle = '#4da83a'; ctx.strokeStyle = '#204d16'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(pr.x, pr.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
          var rad = (pr.fire || pr.blueFire) ? 6.5 : 5;
          var pg = ctx.createRadialGradient(pr.x - 1.5, pr.y - 1.5, 1, pr.x, pr.y, rad);
          if (pr.blueFire) { pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.5, '#6ce6ff'); pg.addColorStop(1, '#1a75d1'); }
          else if (pr.fire) { pg.addColorStop(0, '#fff4b8'); pg.addColorStop(0.55, '#ff8828'); pg.addColorStop(1, '#b82814'); }
          else if (pr.ice) { pg.addColorStop(0, '#e3fbff'); pg.addColorStop(0.6, '#6ad2f5'); pg.addColorStop(1, '#26789c'); }
          else { pg.addColorStop(0, '#d6ffad'); pg.addColorStop(0.6, '#6cd14b'); pg.addColorStop(1, '#2e751d'); }
          ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(pr.x, pr.y, rad, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      state.suns.forEach(drawSunOrb);

      state.particles.forEach(function (ptc) {
        ctx.globalAlpha = Math.max(0, ptc.life / ptc.maxLife);
        ctx.fillStyle = ptc.color;
        ctx.beginPath(); ctx.arc(ptc.x, ptc.y, ptc.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      ctx.textAlign = 'center';
      ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      state.floatTexts.forEach(function (ft) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = 'rgba(10,16,10,0.75)'; ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
      });
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function loop(ts) {
      if (state.destroyed || !container.isConnected || document.hidden) { state.rafId = null; return; }
      if (!state.lastTs) state.lastTs = ts;
      var dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      update(dt);
      render();
      state.rafId = requestAnimationFrame(loop);
    }

    /* ---------- 画布点击交互 ---------- */
    els.canvas.addEventListener('pointerdown', function (e) {
      if (!state.running || state.paused || state.gameOver) return;
      var bounds = els.canvas.getBoundingClientRect();
      var x = e.clientX - bounds.left, y = e.clientY - bounds.top;

      for (var i = state.suns.length - 1; i >= 0; i--) {
        var s = state.suns[i];
        if (Math.hypot(s.x - x, s.y - y) <= 24) {
          state.sun += s.value; state.suns.splice(i, 1);
          playTone('sun'); addFloatText(s.x, s.y - 8, '+' + s.value, '#ffe885');
          updateHud(); renderSeedBar(); return;
        }
      }
      for (var j = state.airdrops.length - 1; j >= 0; j--) {
        var b = state.airdrops[j];
        if (Math.hypot(b.x - x, b.y - y) <= 24) {
          state.airdrops.splice(j, 1); openAirdrop(b, false); return;
        }
      }

      var c = Math.floor((x - state.rect.x) / state.rect.cellW);
      var r = Math.floor((y - state.rect.y) / state.rect.cellH);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;

      if (state.pfMode) {
        if (state.grid[r][c]) triggerPlantFood(state.grid[r][c]);
        return;
      }
      if (state.shovelMode) {
        if (state.grid[r][c]) {
          state.grid[r][c] = null; state.shovelMode = false;
          log('已铲除 ' + (r + 1) + '-' + (c + 1)); renderSeedBar();
        }
        return;
      }
      if (state.selectedSlot >= 0) {
        var cards = state.mode === 'conveyor' ? state.conveyorCards : state.deck;
        var pid = cards[state.selectedSlot];
        if (pid && plantAt(r, c, pid, state.selectedSlot, false)) {
          state.selectedSlot = -1; renderSeedBar();
        }
      }
    });

    /* ---------- 控件绑定 ---------- */
    container.querySelector('[data-itd="back"]').addEventListener('click', function () {
      destroy();
      if (typeof window.closePage === 'function') window.closePage(PAGE_ID);
      else container.remove();
    });

    els.speedBtn.addEventListener('click', function () {
      state.speedMult = state.speedMult === 1 ? 2 : 1;
      els.speedBtn.textContent = state.speedMult + 'x';
      els.speedBtn.classList.toggle('is-active', state.speedMult === 2);
    });

    els.pauseBtn.addEventListener('click', function () {
      if (!state.running) return;
      state.paused = !state.paused;
      els.pauseBtn.classList.toggle('is-active', state.paused);
      log(state.paused ? '已暂停作战' : '继续作战');
    });

    els.muteBtn.addEventListener('click', function () {
      soundMuted = !soundMuted;
      els.muteBtn.classList.toggle('is-active', soundMuted);
    });

    els.autoSunBtn.addEventListener('click', function () {
      state.autoSun = !state.autoSun;
      els.autoSunBtn.classList.toggle('is-on', state.autoSun);
      els.autoSunBtn.textContent = state.autoSun ? '自动收光' : '手动收光';
    });

    container.querySelector('[data-itd="setup"]').addEventListener('click', function () {
      state.running = false;
      els.endOverlay.classList.add('is-hidden');
      els.setupOverlay.classList.remove('is-hidden');
      renderDeckPicker();
    });

    container.querySelectorAll('[data-itd-play]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.playMode = btn.getAttribute('data-itd-play');
        syncSetupButtons();
      });
    });

    container.querySelectorAll('[data-itd-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.mode = btn.getAttribute('data-itd-mode');
        if (state.mode === 'special') {
          state.deck = ['imitator', 'imitator', 'imitator', 'imitator', 'imitator', 'imitator', 'twin_sunflower', 'cherry_bomb'];
        } else if (state.mode === 'standard') {
          state.deck = ['imitator', 'sunflower', 'peashooter', 'snow_pea', 'torchwood', 'melon_pult', 'tallnut', 'cherry_bomb'];
        }
        syncSetupButtons();
        renderDeckPicker();
      });
    });

    container.querySelectorAll('[data-itd-chaos]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.chaos = btn.getAttribute('data-itd-chaos');
        syncSetupButtons();
      });
    });

    function startNewMatch() {
      state.matchSerial++; window.YueyueMiniGameAI.clearHistory();
      if (state.deck.length === 0) {
        state.deck = ['imitator', 'sunflower', 'peashooter', 'snow_pea', 'torchwood', 'melon_pult', 'tallnut', 'cherry_bomb'];
      }
      resetGridAndMowers();
      state.zombies = [];
      state.projectiles = [];
      state.suns = [];
      state.airdrops = [];
      state.particles = [];
      state.floatTexts = [];
      state.slotCooldowns = state.deck.map(function () { return 0; });
      state.conveyorCards = state.mode === 'conveyor' ? ['peashooter', 'torchwood', 'imitator', 'tallnut'] : [];
      state.conveyorTimer = 2.5;
      state.selectedSlot = -1;
      state.shovelMode = false;
      state.pfMode = false;
      state.plantFood = 1;
      state.sun = state.mode === 'special' ? 300 : 225;
      state.kills = 0;
      state.morphCount = 0;
      state.wave = 1;
      state.waveTimer = 6.0;
      state.skySunTimer = 5.0;
      state.airdropTimer = 9.0;
      state.gameOver = false;
      state.victory = false;
      state.paused = false;
      state.running = true;

      els.setupOverlay.classList.add('is-hidden');
      els.endOverlay.classList.add('is-hidden');
      els.pauseBtn.classList.remove('is-active');

      startWave(1);
      renderSeedBar();
      updateHud();
    }

    container.querySelector('[data-itd="start"]').addEventListener('click', startNewMatch);
    container.querySelector('[data-itd="restart"]').addEventListener('click', function () {
      els.endOverlay.classList.add('is-hidden');
      els.setupOverlay.classList.remove('is-hidden');
      renderDeckPicker();
    });

    if (els.aiMoveBtn) els.aiMoveBtn.addEventListener('click', function () { requestAiTactic(''); });

    els.cmdForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = els.cmdInput.value.trim();
      els.cmdInput.value = '';
      if (!val) return;
      if (/^(种|铲|plant|下一波|next)/i.test(val)) runTextCommands(val);
      else if (state.playMode === 'ai') requestAiTactic(val);
      else runTextCommands(val);
    });

    function onResize() { resizeCanvas(); }
    window.addEventListener('resize', onResize);

    function onVisibility() {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = null; state.lastTs = 0;
      if (!document.hidden && !state.destroyed && container.isConnected) state.rafId = requestAnimationFrame(loop);
    }
    document.addEventListener('visibilitychange', onVisibility);
    function destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (state.rafId) cancelAnimationFrame(state.rafId);
      window.removeEventListener('resize', onResize);
      if (activeInstance && activeInstance.destroy === destroy) activeInstance = null;
    }

    renderDeckPicker();
    renderSeedBar();
    updateHud();
    syncSetupButtons();
    resizeCanvas();

    if (window.YueyueMiniGameAI) {
      Promise.all([
        window.YueyueMiniGameAI.getBuddies(),
        window.YueyueMiniGameAI.loadBuddyId('imitator')
      ]).then(function (pair) {
        if (state.destroyed || !container.isConnected) return;
        state.buddies = pair[0] || [];
        var savedId = pair[1];
        state.buddy = state.buddies.filter(function (x) { return x.id === savedId; })[0] || state.buddies[0] || null;
        renderBuddyPicker();
        syncAiBar();
      });
    }

    state.rafId = requestAnimationFrame(loop);
    return { destroy: destroy };
  }

  window.showImitatorTdPage = function () {
    if (activeInstance) activeInstance.destroy();
    var old = document.getElementById(PAGE_ID);
    if (old) old.remove();
    var page = document.createElement('div');
    page.id = PAGE_ID;
    page.className = 'full-page itd-page';
    if (typeof window.openPage === 'function') window.openPage(page);
    else (document.getElementById('app') || document.body).appendChild(page);
    activeInstance = createGame(page);
    return activeInstance;
  };
})();
