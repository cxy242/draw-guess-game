/* ==========================================================================
   寻霖塘 (Rainholm Pond · 垂钓) — 适配月月小手机
   改编自 wuxuyun0606-collab/rainholm-fish：
   · 零 Emoji · 全自绘烟雨湖面 Canvas + 11 大钓点 + 四季轮转 + 潜水藏宝图
   · 6 级稀有度图鉴 (C/U/R/E/L/M) + 幸运连击(一分为三/热潮/河神祝福) + 商店鱼护
   · 单人垂钓 / 与小手机 AI 搭档并肩同钓（只读最近聊天与记忆库，游戏外零记忆）
   ========================================================================== */
(function () {
  'use strict';

  var PAGE_ID = 'rainholm-fish-page';
  var STORAGE_KEY = 'yueyue_rainholm_fish_v1';

  /* ---------- 11 个钓点（忠实还原 wuxuyun0606-collab/rainholm-fish LOCATIONS） ---------- */
  var LOCATIONS = [
    { id: 'reed_river', name: '芦苇河', cost: 0, seasons: ['spring','summer','autumn','winter'], fragsNeed: 3, junk: 0.12, tags: ['freshwater'], sky: ['#273b46','#3a5661'], water: ['#1f4552','#122933'], desc: '微风拂过芦苇荡，淡水鱼群最常栖息于此。' },
    { id: 'moonlit_pond', name: '月光池塘', cost: 0, seasons: ['spring','summer','autumn','winter'], fragsNeed: 3, junk: 0.10, tags: ['freshwater','nocturnal'], sky: ['#162038','#283a5c'], water: ['#182d48','#0e1b2e'], desc: '月影落进静水，夜行鱼类与萤光鱼群出没。' },
    { id: 'whispering_mire', name: '耳语沼泽', cost: 200, seasons: ['spring','summer','autumn'], fragsNeed: 3, junk: 0.11, tags: ['swamp','nocturnal'], sky: ['#223029','#32473d'], water: ['#1d362d','#10211c'], desc: '薄雾缭绕的古老湿地，藏着隐秘沼泽生灵。' },
    { id: 'abyssal_trench', name: '深渊海沟', cost: 300, seasons: ['spring','summer','autumn','winter'], fragsNeed: 4, junk: 0.08, tags: ['deepsea','glowing'], sky: ['#0c1524','#172840'], water: ['#0d2038','#07111f'], desc: '幽蓝深水之下闪烁着冷光，常有深海巨物。' },
    { id: 'mangrove_shoal', name: '红树林浅滩', cost: 320, seasons: ['spring','summer','autumn'], fragsNeed: 4, junk: 0.10, tags: ['brackish','armored'], sky: ['#2d413e','#425e57'], water: ['#224a48','#132d2c'], desc: '咸淡水交汇的红树气根间，甲壳与滩涂鱼群繁盛。' },
    { id: 'geyser_falls', name: '间歇泉瀑布', cost: 400, seasons: ['spring','summer','autumn','winter'], fragsNeed: 4, junk: 0.10, tags: ['fire','mineral'], sky: ['#3b3633','#5a4c42'], water: ['#2a4d54','#193036'], desc: '温热矿泉与飞瀑交织，栖息着耐热与矿晶鱼类。' },
    { id: 'starry_delta', name: '星河三角洲', cost: 480, seasons: ['spring','summer','autumn'], fragsNeed: 4, junk: 0.09, tags: ['glowing','migratory'], sky: ['#151b38','#2a3061'], water: ['#192a54','#0d1836'], desc: '倒映星轨的入海口，洄游珍稀鱼群必经之地。' },
    { id: 'lava_spring', name: '熔岩温泉', cost: 550, seasons: ['summer'], fragsNeed: 5, junk: 0.10, tags: ['fire'], sky: ['#3d1e1c','#632f25'], water: ['#54261c','#2e120d'], desc: '仅在夏季开放的炽热泉眼，孕育火元素传说鱼。' },
    { id: 'floating_lake', name: '浮空之湖', cost: 600, seasons: ['spring','summer','autumn'], fragsNeed: 5, junk: 0.09, tags: ['fantasy','wind'], sky: ['#2e4b66','#537894'], water: ['#2d5e7a','#18384d'], desc: '云端之上的天镜湖泊，偶有乘风而行的奇幻鱼影。' },
    { id: 'sunken_ruins', name: '沉没遗迹', cost: 650, seasons: ['autumn','winter'], fragsNeed: 5, junk: 0.08, tags: ['ancient','deepsea'], sky: ['#1c2733','#304252'], water: ['#1a3545','#0e1f29'], desc: '秋冬退潮方显的古代石柱水域，满载远古遗珍。' },
    { id: 'crystal_cave', name: '水晶洞', cost: 800, seasons: ['spring','summer','autumn','winter'], fragsNeed: 5, junk: 0.07, tags: ['crystal','glowing'], sky: ['#1f1c3b','#393066'], water: ['#243463','#131c3b'], desc: '折射七彩灵光的地下晶洞，神话级晶鱼的故乡。' }
  ];

  var SEASONS = [
    { id: 'spring', name: '春 · 细雨', bonusTag: 'freshwater', desc: '水暖花开，淡水鱼群活跃' },
    { id: 'summer', name: '夏 · 骤晴', bonusTag: 'fire', desc: '熔岩温泉开放，火元素水域沸腾' },
    { id: 'autumn', name: '秋 · 晚风', bonusTag: 'nocturnal', desc: '水温转凉，夜行与洄游鱼群增多' },
    { id: 'winter', name: '冬 · 微雪', bonusTag: 'deepsea', desc: '万物沉静，深海霜冷生灵浮现' }
  ];

  var BAITS = [
    { id: 'basic_worm', name: '普通蚯蚓', cost: 10, junkMult: 1.0, rareMult: 1.0 },
    { id: 'glow_bait', name: '夜光饵', cost: 35, junkMult: 0.8, rareMult: 1.5 },
    { id: 'golden_lure', name: '黄金亮片', cost: 80, junkMult: 0.7, rareMult: 2.2 }
  ];

  var RARITY_META = {
    C: { label: '常见', weight: 1000, mult: 1.0 },
    U: { label: '少见', weight: 350, mult: 1.4 },
    R: { label: '稀有', weight: 90, mult: 2.2 },
    E: { label: '史诗', weight: 22, mult: 3.6 },
    L: { label: '传说', weight: 5, mult: 6.5 },
    M: { label: '神话', weight: 1.5, mult: 12.0 }
  };

  /* ---------- 精选鱼类图鉴（含水面鱼与潜水专属鱼、拉丁学名与风物志） ---------- */
  var FISH_LIST = [
    { id: 'silver_carp', name: '银鳞鲫', latin: 'Carassius argenteus', r: 'C', min: 14, max: 32, val: 28, dive: false, tags: ['freshwater'], note: '芦苇影里最温顺的银色小鱼。' },
    { id: 'reed_loach', name: '青苇泥鳅', latin: 'Misgurnus arundo', r: 'C', min: 12, max: 24, val: 24, dive: false, tags: ['freshwater','swamp'], note: '雨前喜欢贴着水面吐细小水泡。' },
    { id: 'moon_minnow', name: '月影鲦', latin: 'Opsariichthys luna', r: 'C', min: 10, max: 22, val: 32, dive: false, tags: ['freshwater','nocturnal'], note: '鳞片在月光下泛着微蓝冷辉。' },
    { id: 'jade_perch', name: '碧玉鲈', latin: 'Lateolabrax viridis', r: 'U', min: 28, max: 56, val: 58, dive: false, tags: ['freshwater','brackish'], note: '肉质紧实，拉竿时劲道十足。' },
    { id: 'mist_catfish', name: '雾须鲶', latin: 'Silurus nebula', r: 'U', min: 40, max: 85, val: 66, dive: false, tags: ['swamp','nocturnal'], note: '长须能感知百步外落水的细雨。' },
    { id: 'lantern_goby', name: '提灯虾虎', latin: 'Gobius lucerna', r: 'U', min: 11, max: 25, val: 62, dive: false, tags: ['glowing','nocturnal'], note: '背鳍末端悬着一点暖黄微光。' },
    { id: 'crimson_koi', name: '绯云锦鲤', latin: 'Cyprinus nubis', r: 'R', min: 35, max: 72, val: 125, dive: false, tags: ['freshwater','fantasy'], note: '游过池面时拖出如晚霞般的长尾。' },
    { id: 'iron_sturgeon', name: '玄甲鲟', latin: 'Acipenser ferrum', r: 'R', min: 70, max: 145, val: 148, dive: false, tags: ['armored','brackish'], note: '披着古铜骨板的慢行水下骑士。' },
    { id: 'ember_trout', name: '赤焰虹鳟', latin: 'Oncorhynchus ignis', r: 'R', min: 32, max: 66, val: 140, dive: false, tags: ['fire','mineral'], note: '在间歇泉暖流里逆水跃起的火色身影。' },
    { id: 'star_salmon', name: '星轨鲑', latin: 'Salmo astralis', r: 'E', min: 52, max: 102, val: 260, dive: false, tags: ['migratory','glowing'], note: '体侧排布着与秋季星图一致的银点。' },
    { id: 'cloud_ray', name: '御风鳐', latin: 'Mobula ventus', r: 'E', min: 85, max: 165, val: 310, dive: false, tags: ['fantasy','wind'], note: '偶尔会跃出浮空湖面滑翔数丈。' },
    { id: 'prism_tetra', name: '棱镜晶脂鱼', latin: 'Hyphessobrycon prisma', r: 'E', min: 15, max: 30, val: 290, dive: false, tags: ['crystal','glowing'], note: '通体透明，能将洞窟微光折射成虹。' },
    { id: 'abyss_oarfish', name: '幽渊皇带鱼', latin: 'Regalecus abyssus', r: 'L', min: 220, max: 460, val: 620, dive: false, tags: ['deepsea','glowing'], note: '宛如飘荡在深海海沟中的银色丝绸。' },
    { id: 'phoenix_arowana', name: '焚炎龙鱼', latin: 'Scleropages phoenix', r: 'L', min: 65, max: 120, val: 680, dive: false, tags: ['fire'], note: '仅在盛夏熔岩温泉显露的炽金灵鱼。' },
    { id: 'rainholm_dragon', name: '寻霖青龙鱼', latin: 'Draco rainholmi', r: 'M', min: 110, max: 210, val: 1380, dive: false, tags: ['freshwater','crystal','fantasy'], note: '寻霖塘建塘传说里的守护神鱼，见者诸事顺遂。' },
    // 潜水专属鱼类
    { id: 'pearl_nautilus', name: '珠母鹦鹉螺', latin: 'Nautilus margarita', r: 'R', min: 18, max: 34, val: 175, dive: true, tags: ['deepsea','ancient'], note: '【潜水专属】螺壳内壁流转着柔和珍珠光晕。' },
    { id: 'glass_jelly', name: '琉璃月水母', latin: 'Aurelia vitrea', r: 'E', min: 22, max: 48, val: 340, dive: true, tags: ['glowing','crystal'], note: '【潜水专属】伞盖开合间像一盏沉入水底的琉璃灯。' },
    { id: 'relic_coelacanth', name: '遗迹腔棘鱼', latin: 'Latimeria antiqua', r: 'L', min: 120, max: 195, val: 760, dive: true, tags: ['ancient','deepsea'], note: '【潜水专属】穿梭于沉没石柱间的活化石。' },
    { id: 'celestial_whalelet', name: '星汐幼鲸', latin: 'Cetacea stellata', r: 'M', min: 160, max: 290, val: 1680, dive: true, tags: ['glowing','crystal','deepsea'], note: '【潜水专属】只在水下深处与有缘人擦肩的微缩星鲸。' }
  ];

  var JUNKS = ['旧雨靴', '生锈铁罐', '缠结旧鱼线', '青花碎瓷片', '褪色塑料小鸭'];
  var TREASURES = [
    { name: '珊瑚珠', val: 150 },
    { name: '海渊龙涎香', val: 500 },
    { name: '沉船古金币', val: 240 },
    { name: '星纹蓝宝石', val: 380 }
  ];

  /* ---------- Web Audio 湖畔水声与音效 ---------- */
  var audioCtx = null;
  var soundMuted = false;

  function playSfx(kind) {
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
      var g = audioCtx.createGain();
      osc.connect(g); g.connect(audioCtx.destination);
      if (kind === 'cast') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
        g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now); osc.stop(now + 0.19);
      } else if (kind === 'bite') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
        g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now); osc.stop(now + 0.15);
      } else if (kind === 'catch') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.08);
        osc.frequency.setValueAtTime(784, now + 0.16);
        g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now); osc.stop(now + 0.29);
      }
    } catch (e) {}
  }

  function loadSave() {
    var defaults = {pts:1000,turn:0,locId:'reed_river',unlocked:['reed_river','moonlit_pond'],frags:{},diveUnlocked:[],baits:{basic_worm:12,glow_bait:3,golden_lure:1,oxygen:2},bag:[],dex:{},fever:0,freeBait:0};
    try {
      var parsed = JSON.parse(localStorage.getItem(window.YueyueMiniGameAI.storageKey(STORAGE_KEY)) || 'null');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
      var ids = LOCATIONS.map(function(l){return l.id;});
      ['pts','turn','fever','freeBait'].forEach(function(k){defaults[k]=Math.max(0,Math.min(100000000,Math.floor(Number(parsed[k])||0)));});
      defaults.unlocked = Array.isArray(parsed.unlocked) ? parsed.unlocked.filter(function(id){return ids.indexOf(id)>=0;}) : defaults.unlocked;
      if (defaults.unlocked.indexOf('reed_river')<0) defaults.unlocked.unshift('reed_river');
      defaults.locId = defaults.unlocked.indexOf(parsed.locId)>=0 ? parsed.locId : 'reed_river';
      defaults.diveUnlocked = Array.isArray(parsed.diveUnlocked) ? parsed.diveUnlocked.filter(function(id){return ids.indexOf(id)>=0;}) : [];
      ['frags','baits'].forEach(function(k){if(parsed[k] && typeof parsed[k]==='object' && !Array.isArray(parsed[k])) {defaults[k]={};Object.keys(parsed[k]).forEach(function(id){if(id!=='__proto__'&&id!=='constructor')defaults[k][id]=Math.max(0,Math.min(100000000,Number(parsed[k][id])||0));});}});
      if (parsed.dex && typeof parsed.dex==='object') FISH_LIST.forEach(function(f){var rec=parsed.dex[f.id];if(rec && Number(rec.count)>0)defaults.dex[f.id]={count:Math.max(1,Math.floor(Number(rec.count))),bestSize:Math.min(f.max,Math.max(f.min,Number(rec.bestSize)||f.min))};});
      defaults.bag = Array.isArray(parsed.bag) ? parsed.bag.filter(function(f){return f && (FISH_LIST.some(function(def){return def.id===f.id;}) || f.isTreasure && TREASURES.some(function(t){return t.name===f.name;})) && Number.isFinite(f.val) && f.val>=0;}).slice(-2000) : [];
    } catch(e) { window.toast?.('垂钓存档暂时无法读取，已使用初始状态'); }
    return defaults;
  }

  function persistSave(save) {
    try { localStorage.setItem(window.YueyueMiniGameAI.storageKey(STORAGE_KEY), JSON.stringify(save)); } catch (e) { window.toast?.('垂钓进度保存失败，请检查存储空间'); }
  }

  var activePond = null;

  function createPond(container) {
    var save = loadSave();
    var state = {
      destroyed: false,
      tab: 'pond', // pond | spots | shop | dex
      playMode: 'ai', // ai | solo
      buddies: [],
      buddy: null,
      aiBusy: false,
      selectedBait: 'basic_worm',
      diving: false,
      phase: 'idle', // idle | waiting | biting
      waitTimer: 0,
      qtePos: 0,
      qteDir: 1,
      ripples: [],
      raindrops: [],
      swimmers: [],
      bobberY: 0,
      aiBobberSplash: 0,
      rafId: null,
      lastTs: 0
    };

    for (var i = 0; i < 36; i++) {
      state.raindrops.push({ x: Math.random() * 360, y: Math.random() * 218, len: 7 + Math.random() * 7, spd: 140 + Math.random() * 90 });
    }
    for (var j = 0; j < 4; j++) {
      state.swimmers.push({ x: Math.random() * 340, y: 125 + Math.random() * 75, vx: (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 14), sz: 7 + Math.random() * 7 });
    }

    function curLoc() {
      return LOCATIONS.filter(function (l) { return l.id === save.locId; })[0] || LOCATIONS[0];
    }

    function curSeason() {
      return SEASONS[Math.floor(save.turn / 12) % SEASONS.length];
    }

    /* ---------- DOM 结构（零 Emoji） ---------- */
    container.innerHTML =
      '<header class="rf-topbar">' +
        '<button type="button" class="rf-back-btn" data-rf="back">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>' +
          '<span>大厅</span>' +
        '</button>' +
        '<div class="rf-brand">' +
          '<div class="rf-brand-title">寻霖塘</div>' +
          '<div class="rf-brand-sub">Rainholm Pond</div>' +
        '</div>' +
        '<div class="rf-top-right">' +
          '<span class="rf-jade-pill"><span data-rf-el="pts">1000</span> 仙玉</span>' +
          '<button type="button" class="rf-mute-btn" data-rf="mute" title="音效">' +
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>' +
          '</button>' +
        '</div>' +
      '</header>' +

      '<div class="rf-mode-bar">' +
        '<div class="rf-mode-switch">' +
          '<button type="button" class="rf-mode-opt is-active" data-rf-play="ai">与 AI 同钓</button>' +
          '<button type="button" class="rf-mode-opt" data-rf-play="solo">单人独钓</button>' +
        '</div>' +
        '<select class="rf-buddy-select" data-rf-el="buddySelect" aria-label="选择垂钓搭档"></select>' +
      '</div>' +

      '<nav class="rf-tabs">' +
        '<button type="button" class="rf-tab is-active" data-rf-tab="pond">湖畔垂钓</button>' +
        '<button type="button" class="rf-tab" data-rf-tab="spots">十一钓点</button>' +
        '<button type="button" class="rf-tab" data-rf-tab="shop">鱼护商店</button>' +
        '<button type="button" class="rf-tab" data-rf-tab="dex">鱼类图鉴</button>' +
      '</nav>' +

      '<main class="rf-body">' +
        '<div data-rf-panel="pond" style="display:flex;flex-direction:column;gap:9px;">' +
          '<section class="rf-scene-card">' +
            '<canvas class="rf-canvas" data-rf-el="canvas"></canvas>' +
            '<span class="rf-loc-badge" data-rf-el="locBadge">芦苇河 · 水面</span>' +
            '<span class="rf-weather-badge" data-rf-el="weatherBadge">春 · 细雨</span>' +
            '<div class="rf-buff-strip" data-rf-el="buffStrip"></div>' +
          '</section>' +

          '<section class="rf-qte-wrap is-hidden" data-rf-el="qteWrap">' +
            '<div class="rf-qte-head"><span>鱼儿咬钩了！指针进金区点击提竿</span><span>Perfect 稀有加成</span></div>' +
            '<div class="rf-qte-track"><div class="rf-qte-zone"></div><div class="rf-qte-cursor" data-rf-el="qteCursor"></div></div>' +
          '</section>' +

          '<section class="rf-control-card">' +
            '<div class="rf-bait-row" data-rf-el="baitRow"></div>' +
            '<div class="rf-cast-row">' +
              '<button type="button" class="rf-cast-btn" data-rf="cast">抛竿入水</button>' +
              '<button type="button" class="rf-dive-btn" data-rf="dive">下潜模式</button>' +
            '</div>' +
          '</section>' +

          '<section class="rf-catch-banner" data-rf-el="catchBanner">寻霖塘细雨微澜，选好鱼饵即可抛竿；集齐藏宝图碎片可解锁水下潜水。</section>' +

          '<section class="rf-ai-card" data-rf-el="aiCard">' +
            '<div class="rf-ai-head">' +
              '<span data-rf-el="aiAvatar"></span>' +
              '<div style="flex:1;min-width:0;">' +
                '<div class="rf-ai-who" data-rf-el="aiWho">塘边搭档</div>' +
                '<div class="rf-ai-line" data-rf-el="aiLine">雨落在水面上真安静，今天我们就在这里并肩钓一会儿吧。</div>' +
              '</div>' +
            '</div>' +
            '<form class="rf-ai-row" data-rf-el="aiForm">' +
              '<input class="rf-ai-input" type="text" data-rf-el="aiInput" placeholder="在塘边和 TA 闲聊一句..." autocomplete="off" />' +
              '<button type="button" class="rf-ai-btn" data-rf="aiCast">让 TA 甩竿</button>' +
              '<button type="submit" class="rf-ai-btn">发送</button>' +
            '</form>' +
          '</section>' +
        '</div>' +

        '<section class="rf-list" data-rf-panel="spots" style="display:none"></section>' +
        '<section class="rf-list" data-rf-panel="shop" style="display:none"></section>' +
        '<section class="rf-list" data-rf-panel="dex" style="display:none"></section>' +
      '</main>';

    var els = {
      pts: container.querySelector('[data-rf-el="pts"]'),
      canvas: container.querySelector('[data-rf-el="canvas"]'),
      locBadge: container.querySelector('[data-rf-el="locBadge"]'),
      weatherBadge: container.querySelector('[data-rf-el="weatherBadge"]'),
      buffStrip: container.querySelector('[data-rf-el="buffStrip"]'),
      qteWrap: container.querySelector('[data-rf-el="qteWrap"]'),
      qteCursor: container.querySelector('[data-rf-el="qteCursor"]'),
      baitRow: container.querySelector('[data-rf-el="baitRow"]'),
      castBtn: container.querySelector('[data-rf="cast"]'),
      diveBtn: container.querySelector('[data-rf="dive"]'),
      catchBanner: container.querySelector('[data-rf-el="catchBanner"]'),
      buddySelect: container.querySelector('[data-rf-el="buddySelect"]'),
      aiCard: container.querySelector('[data-rf-el="aiCard"]'),
      aiAvatar: container.querySelector('[data-rf-el="aiAvatar"]'),
      aiWho: container.querySelector('[data-rf-el="aiWho"]'),
      aiLine: container.querySelector('[data-rf-el="aiLine"]'),
      aiForm: container.querySelector('[data-rf-el="aiForm"]'),
      aiInput: container.querySelector('[data-rf-el="aiInput"]'),
      aiCastBtn: container.querySelector('[data-rf="aiCast"]'),
      muteBtn: container.querySelector('[data-rf="mute"]')
    };

    var ctx = els.canvas.getContext('2d');

    function resizeCanvas() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = els.canvas.clientWidth || 346;
      var h = 218;
      els.canvas.width = Math.round(w * dpr);
      els.canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function syncTopHud() {
      var loc = curLoc();
      var sea = curSeason();
      els.pts.textContent = save.pts;
      els.locBadge.textContent = loc.name + (state.diving ? ' · 水下潜水' : ' · 水面');
      els.weatherBadge.textContent = sea.name;

      var buffs = [];
      if (save.fever > 0) buffs.push('渔获热潮 ×' + save.fever);
      if (save.freeBait > 0) buffs.push('河神免饵 ×' + save.freeBait);
      els.buffStrip.innerHTML = buffs.map(function (b) { return '<span class="rf-buff-tag">' + b + '</span>'; }).join('');

      var diveReady = save.diveUnlocked.indexOf(loc.id) !== -1;
      var curFrags = save.frags[loc.id] || 0;
      els.diveBtn.classList.toggle('is-active', state.diving);
      els.diveBtn.textContent = state.diving ? '返回水面' : (diveReady ? '下潜垂钓' : ('碎片 ' + curFrags + '/' + loc.fragsNeed));

      // 鱼饵行
      var baitHtml = BAITS.map(function (b) {
        var cnt = save.baits[b.id] || 0;
        var act = !state.diving && state.selectedBait === b.id;
        return '<button type="button" class="rf-bait-btn' + (act ? ' is-active' : '') + '" data-bait="' + b.id + '">' +
          '<span>' + window.YueyueMiniGameAI.escapeHtml(b.name) + '</span><span style="color:#8cd6ce">×' + cnt + '</span></button>';
      }).join('');
      baitHtml += '<button type="button" class="rf-bait-btn' + (state.diving ? ' is-active' : '') + '" data-bait="oxygen">' +
        '<span>氧气瓶</span><span style="color:#9ad8ff">×' + (save.baits.oxygen || 0) + '</span></button>';
      els.baitRow.innerHTML = baitHtml;
      els.baitRow.querySelectorAll('[data-bait]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (state.phase !== 'idle') { window.toast?.('请先完成当前这一竿'); return; }
          var bid = btn.getAttribute('data-bait');
          if (bid === 'oxygen') {
            toggleDive();
          } else {
            state.diving = false;
            state.selectedBait = bid;
            syncTopHud();
          }
        });
      });
    }

    function toggleDive() {
      if (state.phase !== 'idle') { window.toast?.('请先完成当前这一竿'); return; }
      var loc = curLoc();
      if (state.diving) {
        state.diving = false;
        syncTopHud();
        return;
      }
      if (save.diveUnlocked.indexOf(loc.id) === -1) {
        if (window.toast) window.toast('集齐 ' + loc.fragsNeed + ' 片藏宝图碎片即可解锁该钓点潜水');
        return;
      }
      if ((save.baits.oxygen || 0) <= 0) {
        if (window.toast) window.toast('氧气瓶不足，请先在鱼护商店购买');
        return;
      }
      state.diving = true;
      syncTopHud();
    }

    function rollFish(quality, isDiving) {
      var loc = curLoc();
      var sea = curSeason();
      var baitObj = BAITS.filter(function (b) { return b.id === state.selectedBait; })[0] || BAITS[0];

      var pool = FISH_LIST.filter(function (f) { return !!f.dive === !!isDiving && f.tags.some(function(t){return loc.tags.indexOf(t)!==-1;}) && (f.id!=='phoenix_arowana' || loc.id==='lava_spring' && sea.id==='summer'); });
      if (!pool.length) pool = FISH_LIST.filter(function(f){return f.id === (isDiving?'pearl_nautilus':'silver_carp');});
      if (!pool.length) pool = [FISH_LIST[0]];
      var weights = pool.map(function (f) {
        var w = RARITY_META[f.r].weight;
        if (f.r !== 'C' && f.r !== 'U') w *= baitObj.rareMult;
        if (quality === 'perfect' && f.r !== 'C') w *= 1.65;
        f.tags.forEach(function (t) {
          if (loc.tags.indexOf(t) !== -1) w *= 1.55;
          if (sea.bonusTag === t) w *= 1.3;
        });
        return w;
      });
      var sum = weights.reduce(function (a, b) { return a + b; }, 0);
      var r = Math.random() * sum;
      for (var i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) return pool[i];
      }
      return pool[0];
    }

    function resolveCatch(quality, byBuddy) {
      var loc = curLoc();
      var baitObj = BAITS.filter(function (b) { return b.id === state.selectedBait; })[0] || BAITS[0];
      save.turn += 1;

      if (state.diving || save.freeBait > 0 || (save.baits[state.selectedBait] || 0) > 0) {
        if (state.diving) {
          save.baits.oxygen = Math.max(0, (save.baits.oxygen || 0) - 1);
        } else if (save.freeBait > 0) {
          save.freeBait--;
        } else {
          save.baits[state.selectedBait] = Math.max(0, (save.baits[state.selectedBait] || 0) - 1);
        }
      }

      // 随机奇遇宝物
      if (!state.diving && Math.random() < 0.08) {
        var tr = TREASURES[Math.floor(Math.random() * TREASURES.length)];
        save.bag.push({ name: tr.name, r: 'R', size: 0, val: tr.val, isTreasure: true });
        persistSave(save);
        syncTopHud();
        return { text: (byBuddy ? (state.buddy.name + ' 顺手捞起一只漂流木匣，开出 ') : '奇遇！捞起珍稀宝物 ') + '【' + tr.name + '】（估价 ' + tr.val + ' 仙玉）！', fish: null, treasure: tr };
      }

      // 空军/杂物
      if (!state.diving && Math.random() < loc.junk * baitObj.junkMult * (quality === 'perfect' ? 0.45 : 1)) {
        var jk = JUNKS[Math.floor(Math.random() * JUNKS.length)];
        persistSave(save);
        syncTopHud();
        return { text: (byBuddy ? (state.buddy.name + ' 轻轻提竿，却钩起一件 ') : '水面微微一沉，只钓起一件 ') + '「' + jk + '」。', fish: null };
      }

      var fish = rollFish(quality, state.diving);
      var size = Math.min(fish.max, Math.round((fish.min + Math.random() * (fish.max - fish.min) * (quality === 'perfect' ? 1.08 : 0.92)) * 10) / 10);
      var val = Math.round(fish.val * (0.88 + (size / fish.max) * 0.35));
      var count = (save.fever > 0 && !byBuddy) ? 2 : 1;
      if (save.fever > 0 && !byBuddy) save.fever--;

      var extraNotes = [];
      for (var n = 0; n < count; n++) {
        save.bag.push({ id: fish.id, name: fish.name, r: fish.r, size: size, val: val });
      }
      if (!save.dex[fish.id]) {
        save.dex[fish.id] = { bestSize: size, count: count };
        save.pts += 20;
        extraNotes.push('首次解锁图鉴 +20 仙玉');
      } else {
        save.dex[fish.id].count += count;
        if (size > save.dex[fish.id].bestSize) save.dex[fish.id].bestSize = size;
      }

      // 15% 掉落藏宝图碎片
      if (!state.diving && save.diveUnlocked.indexOf(loc.id) === -1 && Math.random() < 0.22) {
        save.frags[loc.id] = (save.frags[loc.id] || 0) + 1;
        if (save.frags[loc.id] >= loc.fragsNeed) {
          save.diveUnlocked.push(loc.id);
          extraNotes.push('集齐碎片，解锁「' + loc.name + '」潜水模式！');
        } else {
          extraNotes.push('拾得藏宝图碎片(' + save.frags[loc.id] + '/' + loc.fragsNeed + ')');
        }
      }

      // 8% 触发幸运事件
      if (!byBuddy && Math.random() < 0.08) {
        if (Math.random() < 0.5) {
          save.fever += 3;
          extraNotes.push('幸运触发：渔获热潮(3竿双倍)！');
        } else {
          save.freeBait += 3;
          extraNotes.push('幸运触发：河神祝福(3竿免饵)！');
        }
      }

      persistSave(save);
      syncTopHud();
      var qLabel = quality === 'perfect' ? '【完美提竿】' : '';
      var prefix = byBuddy ? (state.buddy.name + ' 稳稳提竿，钓上 ') : (qLabel + '钓上 ');
      return {
        fish: fish,
        text: prefix + '[' + RARITY_META[fish.r].label + '] ' + fish.name + '（' + size + ' cm · 估价 ' + val + ' 仙玉' + (count > 1 ? ' ×2' : '') + '）。' + (extraNotes.length ? ' ' + extraNotes.join('，') : '')
      };
    }

    function handleCastClick() {
      if (state.aiBusy) return;
      if (curLoc().seasons.indexOf(curSeason().id) === -1) { window.toast?.('该钓点本季未开放，请切换钓点'); return; }
      if (state.phase === 'idle') {
        if (state.diving) {
          if ((save.baits.oxygen || 0) <= 0) {
            if (window.toast) window.toast('氧气瓶不足，请先在鱼护商店购买');
            return;
          }
        } else if (save.freeBait <= 0 && (save.baits[state.selectedBait] || 0) <= 0) {
          if (window.toast) window.toast('当前鱼饵用尽，请切换鱼饵或在商店补货');
          return;
        }
        state.phase = 'waiting';
        state.waitTimer = 1.4 + Math.random() * 1.4;
        els.castBtn.textContent = '静候咬钩...';
        playSfx('cast');
        state.ripples.push({ x: 135, y: 126, r: 4, maxR: 32, a: 0.7 });
      } else if (state.phase === 'biting') {
        var inGold = state.qtePos >= 36 && state.qtePos <= 64;
        var quality = inGold ? 'perfect' : 'good';
        state.phase = 'idle';
        els.qteWrap.classList.add('is-hidden');
        els.castBtn.classList.remove('is-bite');
        els.castBtn.textContent = '抛竿入水';
        playSfx('catch');
        var res = resolveCatch(quality, false);
        els.catchBanner.textContent = res.text;
        state.ripples.push({ x: 135, y: 126, r: 6, maxR: 48, a: 0.9 });
      }
    }

    /* ---------- AI 塘边同钓与闲聊 ---------- */
    function syncPlayModeUi() {
      if (!state.buddy) { els.aiLine.textContent = '请先在微信登录并建立角色档案；也可选择单人独钓。'; }
      container.querySelectorAll('[data-rf-play]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-rf-play') === state.playMode);
      });
      var isAi = state.playMode === 'ai';
      els.buddySelect.style.display = isAi ? '' : 'none';
      els.aiCard.classList.toggle('is-hidden', !isAi);
      if (state.buddy && els.aiLine.textContent.indexOf('请先在微信登录') >= 0) els.aiLine.textContent='已选择垂钓搭档；甩竿或发送消息后请求 AI。';
      if (state.buddy) {
        var bridge = window.YueyueMiniGameAI;
        var tag = (bridge && bridge.hasLiveGameApi()) ? ' · 同塘共钓 · 按需请求 AI' : ' · 请配置游戏 API';
        els.aiWho.textContent = state.buddy.name + tag;
        els.aiAvatar.innerHTML = bridge ? bridge.renderAvatarHtml(state.buddy, 28) : '';
      }
    }

    async function askPondBuddy(mode, userText) {
      if (state.playMode !== 'ai' || !state.buddy || state.aiBusy) return;
      var bridge = window.YueyueMiniGameAI;
      if (!bridge) return;
      var requestBuddy = state.buddy;
      state.aiBusy = true;
      els.aiCastBtn.disabled = true;

      var catchInfo = '';
      if (mode === 'cast') {
        if (state.phase !== 'idle' || curLoc().seasons.indexOf(curSeason().id) === -1 || state.diving && (save.baits.oxygen || 0) <= 0 || !state.diving && save.freeBait <= 0 && (save.baits[state.selectedBait] || 0) <= 0) { state.aiBusy = false; els.aiCastBtn.disabled = false; window.toast?.('请先完成当前一竿，并确认钓点开放且饵料充足'); return; }
        state.phase = 'buddy';
        state.aiBobberSplash = 1.0;
        state.ripples.push({ x: 228, y: 130, r: 5, maxR: 38, a: 0.85 });
        playSfx('cast');
        var r = resolveCatch('good', true);
        els.catchBanner.textContent = r.text;
        catchInfo = r.text;
      }

      els.aiLine.textContent = state.buddy.name + ' 看着浮漂轻声开口...';
      var loc = curLoc(), sea = curSeason();
      var sysPrompt =
        '你正和玩家并肩坐在「寻霖塘」(' + loc.name + '，' + sea.name + ') 一起钓鱼。' +
        '只返回严格 JSON：{"say":"50字以内的自然温柔口语，绝不用emoji"}。';
      var prompt = mode === 'cast'
        ? ('你刚刚在 ' + loc.name + ' 甩了一竿，结果是：' + catchInfo + '。请用你的人设自然说一句话。')
        : ('当前在 ' + loc.name + '，' + sea.name + '。玩家在塘边对你说：「' + userText + '」。请自然接话。');

      var res = await bridge.askBuddy(state.buddy, sysPrompt, prompt);

      state.aiBusy = false; if (mode === 'cast') state.phase = 'idle';
      els.aiCastBtn.disabled = false;
      if (state.destroyed || !container.isConnected || state.buddy !== requestBuddy || state.playMode !== 'ai') return;
      if (res && res.data && res.data.say) els.aiLine.textContent = res.data.say;
      return !!res?.ok;
    }

    /* ---------- 渲染钓点 / 商店 / 图鉴面板 ---------- */
    function renderSpots() {
      var sea = curSeason();
      var panel = container.querySelector('[data-rf-panel="spots"]');
      panel.innerHTML = LOCATIONS.map(function (l) {
        var unlocked = save.unlocked.indexOf(l.id) !== -1;
        var inSeason = l.seasons.indexOf(sea.id) !== -1;
        var isCur = save.locId === l.id;
        var btnHtml = isCur
          ? '<span style="font-size:11px;color:#8ce0d6;font-weight:700;">当前钓点</span>'
          : (unlocked
            ? (inSeason ? '<button type="button" class="rf-small-btn" data-go="' + l.id + '">前往</button>' : '<span style="font-size:10.5px;color:#8fa6aa;">非本季开放</span>')
            : '<button type="button" class="rf-small-btn" data-unlock="' + l.id + '">解锁 ' + l.cost + '</button>');
        return '<div class="rf-item-card' + (isCur ? ' is-current' : '') + '">' +
          '<div><div class="rf-item-title">' + l.name + '</div><div class="rf-item-sub">' + l.desc + '</div></div>' +
          btnHtml + '</div>';
      }).join('');

      panel.querySelectorAll('[data-go]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (state.phase !== 'idle') { window.toast?.('请先完成当前这一竿'); return; }
          save.locId = b.getAttribute('data-go');
          state.diving = false;
          persistSave(save);
          syncTopHud();
          switchTab('pond');
        });
      });
      panel.querySelectorAll('[data-unlock]').forEach(function (b) {
        b.addEventListener('click', function () {
          var lid = b.getAttribute('data-unlock');
          var loc = LOCATIONS.filter(function (x) { return x.id === lid; })[0];
          if (!loc) return;
          if (save.pts < loc.cost) {
            if (window.toast) window.toast('仙玉不足，先卖掉鱼护里的渔获吧');
            return;
          }
          save.pts -= loc.cost;
          save.unlocked.push(lid);
          if (state.phase === 'idle' && loc.seasons.indexOf(curSeason().id) !== -1) save.locId = lid;
          else window.toast?.('钓点已解锁，开放季节且收竿后可前往');
          persistSave(save);
          syncTopHud();
          renderSpots();
        });
      });
    }

    function renderShop() {
      var panel = container.querySelector('[data-rf-panel="shop"]');
      var bagVal = save.bag.reduce(function (s, x) { return s + (x.val || 0); }, 0);
      var html =
        '<div class="rf-item-card is-current">' +
          '<div><div class="rf-item-title">当前鱼护（' + save.bag.length + ' 件渔获）</div><div class="rf-item-sub">一键出售可获得 ' + bagVal + ' 仙玉</div></div>' +
          '<button type="button" class="rf-small-btn" data-shop="sell">全部出售</button>' +
        '</div>';

      BAITS.forEach(function (b) {
        html += '<div class="rf-item-card">' +
          '<div><div class="rf-item-title">' + window.YueyueMiniGameAI.escapeHtml(b.name) + '（现有 ' + (save.baits[b.id] || 0) + '）</div><div class="rf-item-sub">单价 ' + b.cost + ' 仙玉 · 5 份享 8 折</div></div>' +
          '<div style="display:flex;gap:5px;">' +
            '<button type="button" class="rf-small-btn" data-buy="' + b.id + '" data-qty="1">买1</button>' +
            '<button type="button" class="rf-small-btn" data-buy="' + b.id + '" data-qty="5">买5(' + Math.round(b.cost * 5 * 0.8) + ')</button>' +
          '</div></div>';
      });
      html += '<div class="rf-item-card">' +
        '<div><div class="rf-item-title">潜水氧气瓶（现有 ' + (save.baits.oxygen || 0) + '）</div><div class="rf-item-sub">单价 45 仙玉 · 解锁水下专属鱼类</div></div>' +
        '<div style="display:flex;gap:5px;">' +
          '<button type="button" class="rf-small-btn" data-buy="oxygen" data-qty="1">买1</button>' +
          '<button type="button" class="rf-small-btn" data-buy="oxygen" data-qty="5">买5(180)</button>' +
        '</div></div>';

      if (save.pts < 10 && save.bag.length === 0) {
        html += '<div class="rf-item-card">' +
          '<div><div class="rf-item-title">河神破产救济</div><div class="rf-item-sub">仙玉见底时可领取 200 仙玉重整钓具</div></div>' +
          '<button type="button" class="rf-small-btn" data-shop="relief">领取救济</button>' +
        '</div>';
      }

      panel.innerHTML = html;
      var sellBtn = panel.querySelector('[data-shop="sell"]');
      if (sellBtn) {
        sellBtn.addEventListener('click', function () {
          if (!save.bag.length) return;
          save.pts += bagVal;
          save.bag = [];
          persistSave(save);
          syncTopHud();
          renderShop();
          if (window.toast) window.toast('已售出全部渔获，入账 ' + bagVal + ' 仙玉');
        });
      }
      var relBtn = panel.querySelector('[data-shop="relief"]');
      if (relBtn) {
        relBtn.addEventListener('click', function () {
          save.pts += 200;
          persistSave(save);
          syncTopHud();
          renderShop();
        });
      }
      panel.querySelectorAll('[data-buy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-buy');
          var qty = parseInt(btn.getAttribute('data-qty'), 10) || 1;
          var unit = id === 'oxygen' ? 45 : (BAITS.filter(function (x) { return x.id === id; })[0].cost);
          var total = Math.round(unit * qty * (qty >= 5 ? 0.8 : 1));
          if (save.pts < total) {
            if (window.toast) window.toast('仙玉不足');
            return;
          }
          save.pts -= total;
          save.baits[id] = (save.baits[id] || 0) + qty;
          persistSave(save);
          syncTopHud();
          renderShop();
        });
      });
    }

    function renderDex() {
      var panel = container.querySelector('[data-rf-panel="dex"]');
      var got = Object.keys(save.dex).length;
      var html = '<div class="rf-item-card is-current"><div class="rf-item-title">寻霖塘鱼类图鉴进度：' + got + ' / ' + FISH_LIST.length + '</div><div class="rf-item-sub">首次解锁每条新鱼额外奖励 20 仙玉</div></div>';
      FISH_LIST.forEach(function (f) {
        var rec = save.dex[f.id];
        html += '<div class="rf-item-card">' +
          '<div>' +
            '<div class="rf-item-title"><span class="rf-rarity-tag rf-r-' + f.r + '">' + RARITY_META[f.r].label + '</span>' + (rec ? f.name : '未发现的鱼影') + '</div>' +
            '<div class="rf-item-sub">' + (rec ? (f.latin + ' · ' + f.note) : '尚未捕获，试试切换钓点、季节或潜水模式') + '</div>' +
          '</div>' +
          '<span style="font-size:10.5px;color:#9ed4ce;white-space:nowrap;">' + (rec ? (rec.bestSize + 'cm · ' + rec.count + '条') : '???') + '</span>' +
        '</div>';
      });
      panel.innerHTML = html;
    }

    function switchTab(tab) {
      state.tab = tab;
      container.querySelectorAll('[data-rf-tab]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-rf-tab') === tab);
      });
      ['pond', 'spots', 'shop', 'dex'].forEach(function (k) {
        var el = container.querySelector('[data-rf-panel="' + k + '"]');
        if (el) el.style.display = (k === tab) ? (k === 'pond' ? 'flex' : 'flex') : 'none';
      });
      if (tab === 'spots') renderSpots();
      if (tab === 'shop') renderShop();
      if (tab === 'dex') renderDex();
    }

    /* ---------- 烟雨湖面实景 Canvas 渲染 ---------- */
    function renderScene(ts) {
      if (state.destroyed || !container.isConnected || document.hidden) { state.rafId = null; return; }
      if (!state.lastTs) state.lastTs = ts;
      var dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;

      // 更新咬钩与 QTE 指针
      if (state.phase === 'waiting') {
        state.waitTimer -= dt;
        if (state.waitTimer <= 0) {
          state.phase = 'biting';
          state.qtePos = 10;
          state.qteDir = 1;
          els.qteWrap.classList.remove('is-hidden');
          els.castBtn.classList.add('is-bite');
          els.castBtn.textContent = '立刻提竿！';
          playSfx('bite');
          state.ripples.push({ x: 135, y: 126, r: 4, maxR: 38, a: 0.9 });
        }
      } else if (state.phase === 'biting') {
        state.qtePos += state.qteDir * 115 * dt;
        if (state.qtePos >= 96) { state.qtePos = 96; state.qteDir = -1; }
        if (state.qtePos <= 2) { state.qtePos = 2; state.qteDir = 1; }
        els.qteCursor.style.left = state.qtePos.toFixed(1) + '%';
      }

      if (state.aiBobberSplash > 0) state.aiBobberSplash = Math.max(0, state.aiBobberSplash - dt * 1.4);

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = els.canvas.width / dpr, h = els.canvas.height / dpr;
      var loc = curLoc();
      var horizon = state.diving ? 0 : 88;

      // 天空 / 水下背景
      if (!state.diving) {
        var skyG = ctx.createLinearGradient(0, 0, 0, horizon);
        skyG.addColorStop(0, loc.sky[0]); skyG.addColorStop(1, loc.sky[1]);
        ctx.fillStyle = skyG; ctx.fillRect(0, 0, w, horizon);

        // 远山剪影
        ctx.fillStyle = 'rgba(12, 22, 28, 0.36)';
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        ctx.quadraticCurveTo(w * 0.22, horizon - 34, w * 0.48, horizon - 12);
        ctx.quadraticCurveTo(w * 0.76, horizon - 42, w, horizon - 10);
        ctx.lineTo(w, horizon); ctx.closePath(); ctx.fill();

        // 微朦月影/天光
        var moonG = ctx.createRadialGradient(w * 0.74, 34, 2, w * 0.74, 34, 28);
        moonG.addColorStop(0, 'rgba(248, 244, 225, 0.85)');
        moonG.addColorStop(1, 'rgba(248, 244, 225, 0)');
        ctx.fillStyle = moonG; ctx.beginPath(); ctx.arc(w * 0.74, 34, 28, 0, Math.PI * 2); ctx.fill();
      }

      // 湖水层
      var watG = ctx.createLinearGradient(0, horizon, 0, h);
      watG.addColorStop(0, loc.water[0]); watG.addColorStop(1, loc.water[1]);
      ctx.fillStyle = watG; ctx.fillRect(0, horizon, w, h - horizon);

      // 水下游鱼剪影
      state.swimmers.forEach(function (sw) {
        sw.x += sw.vx * dt;
        if (sw.x > w + 20) sw.x = -20;
        if (sw.x < -20) sw.x = w + 20;
        ctx.save();
        ctx.translate(sw.x, sw.y);
        if (sw.vx < 0) ctx.scale(-1, 1);
        ctx.fillStyle = state.diving ? 'rgba(148, 224, 228, 0.28)' : 'rgba(8, 18, 22, 0.26)';
        ctx.beginPath();
        ctx.ellipse(0, 0, sw.sz, sw.sz * 0.42, 0, 0, Math.PI * 2);
        ctx.moveTo(-sw.sz * 0.8, 0); ctx.lineTo(-sw.sz * 1.45, -sw.sz * 0.4); ctx.lineTo(-sw.sz * 1.45, sw.sz * 0.4);
        ctx.fill();
        ctx.restore();
      });

      // 水面涟漪
      for (var ri = state.ripples.length - 1; ri >= 0; ri--) {
        var rp = state.ripples[ri];
        rp.r += 24 * dt; rp.a -= 0.55 * dt;
        if (rp.a <= 0 || rp.r >= rp.maxR) { state.ripples.splice(ri, 1); continue; }
        ctx.strokeStyle = 'rgba(204, 236, 236, ' + rp.a.toFixed(2) + ')';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
      }

      // 底部木质栈桥与并肩双钓竿（玩家 + AI 搭档！）
      if (!state.diving) {
        ctx.fillStyle = '#3b2c22';
        ctx.fillRect(0, h - 22, w, 22);
        ctx.fillStyle = 'rgba(255,232,198,0.12)';
        ctx.fillRect(0, h - 22, w, 2);

        // 玩家钓竿（左）
        var dip = state.phase === 'biting' ? Math.sin(ts * 0.025) * 4 : 0;
        ctx.strokeStyle = '#c4a26c'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(76, h - 10); ctx.quadraticCurveTo(106, h - 68, 134, 96 + dip); ctx.stroke();
        ctx.strokeStyle = 'rgba(235, 245, 245, 0.55)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(134, 96 + dip); ctx.lineTo(135, 126 + dip); ctx.stroke();
        // 玩家浮漂
        ctx.fillStyle = '#e85d4a'; ctx.beginPath(); ctx.ellipse(135, 126 + dip, 3.2, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#faf6ee'; ctx.fillRect(133, 122 + dip, 4, 2.2);

        // AI 搭档并肩钓竿（右，仅在 AI 共钓模式显示）
        if (state.playMode === 'ai') {
          var aiDip = state.aiBobberSplash * 6;
          ctx.strokeStyle = '#9bc0ba'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(w - 72, h - 10); ctx.quadraticCurveTo(w - 102, h - 64, 228, 99 + aiDip); ctx.stroke();
          ctx.strokeStyle = 'rgba(218, 242, 240, 0.5)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(228, 99 + aiDip); ctx.lineTo(228, 130 + aiDip); ctx.stroke();
          ctx.fillStyle = '#6ec8c4'; ctx.beginPath(); ctx.ellipse(228, 130 + aiDip, 3, 5.2, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 细雨丝或水下气泡
      state.raindrops.forEach(function (rd) {
        if (state.diving) {
          rd.y -= rd.spd * 0.25 * dt;
          if (rd.y < 0) { rd.y = h; rd.x = Math.random() * w; }
          ctx.strokeStyle = 'rgba(198, 244, 248, 0.35)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.arc(rd.x, rd.y, 1.8, 0, Math.PI * 2); ctx.stroke();
        } else {
          rd.y += rd.spd * dt; rd.x -= rd.spd * 0.14 * dt;
          if (rd.y > h) { rd.y = -10; rd.x = Math.random() * (w + 30); }
          ctx.strokeStyle = 'rgba(205, 228, 232, 0.22)'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(rd.x, rd.y); ctx.lineTo(rd.x - 1.5, rd.y + rd.len); ctx.stroke();
        }
      });

      state.rafId = requestAnimationFrame(renderScene);
    }

    /* ---------- 交互绑定 ---------- */
    container.querySelector('[data-rf="back"]').addEventListener('click', function () {
      destroy();
      if (typeof window.closePage === 'function') window.closePage(PAGE_ID);
      else container.remove();
    });

    els.muteBtn.addEventListener('click', function () {
      soundMuted = !soundMuted;
      els.muteBtn.classList.toggle('is-active', soundMuted);
    });

    container.querySelectorAll('[data-rf-tab]').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-rf-tab')); });
    });

    container.querySelectorAll('[data-rf-play]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.playMode = b.getAttribute('data-rf-play');
        syncPlayModeUi();
      });
    });

    els.buddySelect.addEventListener('change', function () {
      var id = els.buddySelect.value;
      state.buddy = state.buddies.filter(function (x) { return x.id === id; })[0] || null;
        window.YueyueMiniGameAI.clearHistory();
      if (window.YueyueMiniGameAI && state.buddy) window.YueyueMiniGameAI.saveBuddyId('rainholm', state.buddy.id);
      syncPlayModeUi();
    });

    els.castBtn.addEventListener('click', handleCastClick);
    els.diveBtn.addEventListener('click', toggleDive);
    els.aiCastBtn.addEventListener('click', function () { askPondBuddy('cast', ''); });
    els.aiForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = els.aiInput.value.trim();
      if (!t || state.aiBusy || !state.buddy) { if (!state.buddy) window.toast?.('请先登录微信并选择角色'); return; }
      els.aiInput.value = '';
      askPondBuddy('chat', t).then(function(ok){if(!ok && !state.destroyed && !els.aiInput.value)els.aiInput.value=t;});
    });

    function onResize() { resizeCanvas(); }
    window.addEventListener('resize', onResize);

    function onVisibility() {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = null; state.lastTs = 0;
      if (!document.hidden && !state.destroyed && container.isConnected) state.rafId = requestAnimationFrame(renderScene);
    }
    document.addEventListener('visibilitychange', onVisibility);
    function destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (state.rafId) cancelAnimationFrame(state.rafId);
      window.removeEventListener('resize', onResize);
      if (activePond && activePond.destroy === destroy) activePond = null;
    }

    resizeCanvas();
    syncTopHud();
    syncPlayModeUi();

    if (window.YueyueMiniGameAI) {
      Promise.all([
        window.YueyueMiniGameAI.getBuddies(),
        window.YueyueMiniGameAI.loadBuddyId('rainholm')
      ]).then(function (pair) {
        if (state.destroyed || !container.isConnected) return;
        state.buddies = pair[0] || [];
        var savedId = pair[1];
        state.buddy = state.buddies.filter(function (x) { return x.id === savedId; })[0] || state.buddies[0] || null;
        els.buddySelect.innerHTML = state.buddies.map(function (b) {
          return '<option value="' + window.YueyueMiniGameAI.escapeHtml(b.id) + '"' + (state.buddy && state.buddy.id === b.id ? ' selected' : '') + '>' + window.YueyueMiniGameAI.escapeHtml(b.name) + '</option>';
        }).join('');
        syncPlayModeUi();
      });
    }

    state.rafId = requestAnimationFrame(renderScene);
    return { destroy: destroy };
  }

  window.showRainholmFishPage = function () {
    if (activePond) activePond.destroy();
    var old = document.getElementById(PAGE_ID);
    if (old) old.remove();
    var page = document.createElement('div');
    page.id = PAGE_ID;
    page.className = 'full-page rf-page';
    if (typeof window.openPage === 'function') window.openPage(page);
    else (document.getElementById('app') || document.body).appendChild(page);
    activePond = createPond(page);
    return activePond;
  };
})();
