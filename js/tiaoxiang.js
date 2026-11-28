/* ==========================================================================
   调香工坊 (Atelier de Parfum · 调香) — 适配月月小手机
   · 零 Emoji · 全自绘拟真格拉斯调香风琴台、水晶切面香水瓶与动态折光液面
   · 零外部图片依赖 · 本地渲染 · Web Audio 拟真滴管与喷雾音效
   · 支持：高定委任调香、自由创香（浓度/瓶型/酒标定制）、实时喷雾与香谱藏柜
   ========================================================================== */
(function () {
  'use strict';

  var PAGE_ID = 'tiaoxiang-page';
  var STORAGE_KEY = 'yueyue_tiaoxiang_cabinet_v1';
  var MAX_DROPS = 20;

  /* ---------- 24 味精选天然与高定香料库（前/中/后调） ---------- */
  var ESSENCES = [
    // 前调 Top Notes
    { id: 'bergamot', name: '佛手柑', tier: 'top', fam: '柑橘', color: '#e8d06b', tint: [232, 208, 107], note: '清冽微苦的意式阳光果皮' },
    { id: 'petitgrain', name: '苦橙叶', tier: 'top', fam: '绿叶', color: '#9cc26e', tint: [156, 194, 110], note: '揉碎青枝与微涩柑叶' },
    { id: 'pink_pepper', name: '粉红胡椒', tier: 'top', fam: '辛香', color: '#d87a78', tint: [216, 122, 120], note: '轻盈跳脱的暖辣浆果辛意' },
    { id: 'sicilian_lemon', name: '西西里柠檬', tier: 'top', fam: '柑橘', color: '#f2e07c', tint: [242, 224, 124], note: '明亮气泡感果皮清香' },
    { id: 'white_tea', name: '白茶芽', tier: 'top', fam: '茶韵', color: '#cfd9b8', tint: [207, 217, 184], note: '晨露未散的纤细茶毫气息' },
    { id: 'silver_fir', name: '冷杉针叶', tier: 'top', fam: '松木', color: '#6b9478', tint: [107, 148, 120], note: '雪后林间凛冽松针清气' },
    { id: 'cassis', name: '黑加仑芽', tier: 'top', fam: '果香', color: '#8f4d6d', tint: [143, 77, 109], note: '酸甜微涩的深紫浆果枝叶' },
    { id: 'sea_salt', name: '海盐微风', tier: 'top', fam: '水生', color: '#9ec4d1', tint: [158, 196, 209], note: '潮汐拍岸后的矿物咸风' },

    // 中调 Heart Notes
    { id: 'damask_rose', name: '大马士革玫瑰', tier: 'heart', fam: '花香', color: '#c95c6e', tint: [201, 92, 110], note: '丝绒般丰润深邃的古典花瓣' },
    { id: 'grasse_jasmine', name: '格拉斯茉莉', tier: 'heart', fam: '白花', color: '#ede3be', tint: [237, 227, 190], note: '夜色中盛放的蜜意白花' },
    { id: 'orris', name: '鸢尾根脂', tier: 'heart', fam: '粉感', color: '#a89bc4', tint: [168, 155, 196], note: '冷冽脂粉与羊绒般的优雅质感' },
    { id: 'neroli', name: '橙花油', tier: 'heart', fam: '白花', color: '#f0cf89', tint: [240, 207, 137], note: '温暖明净的地中海白色花蕊' },
    { id: 'fig_leaf', name: '无花果叶', tier: 'heart', fam: '绿意', color: '#7ea668', tint: [126, 166, 104], note: '青翠枝叶间流淌的微甜乳汁' },
    { id: 'osmanthus', name: '桂花原精', tier: 'heart', fam: '花果', color: '#e6a64c', tint: [230, 166, 76], note: '秋夜微风里的杏桃金桂蜜香' },
    { id: 'lily_valley', name: '铃兰', tier: 'heart', fam: '白花', color: '#dce8cf', tint: [220, 232, 207], note: '玲珑通透的林间露水小花' },
    { id: 'smoked_tea', name: '烟熏红茶', tier: 'heart', fam: '茶韵', color: '#8f5236', tint: [143, 82, 54], note: '松木焙火与醇厚茶汤余韵' },

    // 后调 Base Notes
    { id: 'sandalwood', name: '迈索尔檀香', tier: 'base', fam: '木质', color: '#b58453', tint: [181, 132, 83], note: '温润奶感且宁神的古寺檀木' },
    { id: 'atlas_cedar', name: '大西洋雪松', tier: 'base', fam: '木质', color: '#9c754d', tint: [156, 117, 77], note: '干爽铅笔屑与旧书架木香' },
    { id: 'ambergris', name: '龙涎香', tier: 'base', fam: '琥珀', color: '#c49d6a', tint: [196, 157, 106], note: '微咸暖煦的肌肤贴合留香' },
    { id: 'white_musk', name: '白麝香', tier: 'base', fam: '麝香', color: '#ddd4c8', tint: [221, 212, 200], note: '晒过太阳的洁净亚麻与体香' },
    { id: 'vanilla', name: '香草豆荚', tier: 'base', fam: '美食', color: '#cfa052', tint: [207, 160, 82], note: '绵密焦糖与柔和木质香草' },
    { id: 'oud', name: '沉香木', tier: 'base', fam: '木质', color: '#6b4229', tint: [107, 66, 41], note: '深邃烟熏与珍稀树脂暗香' },
    { id: 'vetiver', name: '岩兰草', tier: 'base', fam: '木质', color: '#788052', tint: [120, 128, 82], note: '雨后泥土与清苦草根沉稳感' },
    { id: 'benzoin', name: '安息香脂', tier: 'base', fam: '琥珀', color: '#b8763b', tint: [184, 118, 59], note: '融化琥珀般的温暖甜树脂' }
  ];

  var ESSENCE_MAP = {};
  ESSENCES.forEach(function (e) { ESSENCE_MAP[e.id] = e; });

  /* ---------- 6 个高定调香委任 ---------- */
  var COMMISSIONS = [
    {
      id: 'rainy_bookshop',
      title: '雨后旧书店的松木茶香',
      client: '委托人 · 林屿',
      brief: '希望还原暴雨停歇后推开木门的气息：前调带一丝冷杉或茶芽清气，中调有烟熏红茶的温热，尾调落在大西洋雪松与岩兰草的沉静木质上。',
      preferred: ['silver_fir', 'white_tea', 'smoked_tea', 'atlas_cedar', 'vetiver'],
      targetConc: 'EDP',
      idealRatio: { top: 25, heart: 35, base: 40 },
      tags: ['木质茶香', '建议 EDP 18%', '沉静书卷感']
    },
    {
      id: 'velvet_rose',
      title: '午夜天鹅绒玫瑰',
      client: '委托人 · 沈知微',
      brief: '不要甜腻的少女花果，而是带一点粉红胡椒辛香的大马士革玫瑰，深处藏着沉香木与安息香脂的幽暗暖意。',
      preferred: ['pink_pepper', 'bergamot', 'damask_rose', 'oud', 'benzoin'],
      targetConc: 'Extrait',
      idealRatio: { top: 20, heart: 40, base: 40 },
      tags: ['暗夜花香', '建议 Extrait 28%', '馥郁高级']
    },
    {
      id: 'white_shirt_sea',
      title: '海风盐粒与白衬衫',
      client: '委托人 · 陆迟',
      brief: '夏日傍晚靠海阳台的清爽体香：海盐与佛手柑开场，中段衔一丝白茶或橙花，最后贴肤留下一层洁净白麝香与龙涎香。',
      preferred: ['sea_salt', 'bergamot', 'neroli', 'white_musk', 'ambergris'],
      targetConc: 'EDT',
      idealRatio: { top: 35, heart: 30, base: 35 },
      tags: ['伪体香', '建议 EDT 12%', '清透洁净']
    },
    {
      id: 'autumn_osmanthus',
      title: '秋日桂影温檀',
      client: '委托人 · 苏晚',
      brief: '像十月庭院飘落的金桂：清甜不过火，以白茶或无花果叶中和蜜感，再由迈索尔檀香托起温润余韵。',
      preferred: ['white_tea', 'osmanthus', 'fig_leaf', 'sandalwood', 'white_musk'],
      targetConc: 'EDP',
      idealRatio: { top: 25, heart: 40, base: 35 },
      tags: ['东方花木', '建议 EDP 18%', '温柔克制']
    },
    {
      id: 'frost_iris',
      title: '冷冽雪松与鸢尾',
      client: '委托人 · 顾清言',
      brief: '克制、清冷、极具建筑线条感的沙龙香：苦橙叶与冷杉切开冷空气，鸢尾根脂带来羊绒粉感，尾韵归于雪松与岩兰草。',
      preferred: ['petitgrain', 'silver_fir', 'orris', 'atlas_cedar', 'vetiver'],
      targetConc: 'EDP',
      idealRatio: { top: 25, heart: 35, base: 40 },
      tags: ['冷感木质', '建议 EDP 18%', '沙龙极简']
    },
    {
      id: 'amber_hearth',
      title: '琥珀暖炉与香草烟',
      client: '委托人 · 谢闻舟',
      brief: '冬夜壁炉旁的微醺氛围：前调一抹粉红胡椒与佛手柑，中调是烘焙红茶，后调用香草豆荚、安息香脂与沉香收尾。',
      preferred: ['pink_pepper', 'smoked_tea', 'vanilla', 'benzoin', 'oud'],
      targetConc: 'Extrait',
      idealRatio: { top: 15, heart: 30, base: 55 },
      tags: ['东方树脂', '建议 Extrait 28%', '暖煦留香']
    }
  ];

  var CONCS = [
    { id: 'EDC', label: 'EDC', pct: '5%', longevity: '2-3 小时' },
    { id: 'EDT', label: 'EDT', pct: '12%', longevity: '4-5 小时' },
    { id: 'EDP', label: 'EDP', pct: '18%', longevity: '6-8 小时' },
    { id: 'Extrait', label: 'Extrait', pct: '28%', longevity: '10-14 小时' }
  ];

  var SHAPES = [
    { id: 'square', label: '经典方瓶' },
    { id: 'octagon', label: '巴黎切面' },
    { id: 'round', label: '复古圆瓶' }
  ];

  /* ---------- Web Audio 拟真调香音效 ---------- */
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

      if (kind === 'drop') {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.085);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.13);
      } else if (kind === 'spray') {
        var bufSize = Math.floor(audioCtx.sampleRate * 0.24);
        var buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
        }
        var src = audioCtx.createBufferSource();
        src.buffer = buf;
        var filter = audioCtx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 2600;
        var ng = audioCtx.createGain();
        ng.gain.setValueAtTime(0.11, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        src.connect(filter); filter.connect(ng); ng.connect(audioCtx.destination);
        src.start(now);
      } else if (kind === 'seal') {
        var o2 = audioCtx.createOscillator();
        var g2 = audioCtx.createGain();
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(190, now);
        o2.frequency.exponentialRampToValueAtTime(92, now + 0.16);
        g2.gain.setValueAtTime(0.12, now);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        o2.connect(g2); g2.connect(audioCtx.destination);
        o2.start(now); o2.stop(now + 0.19);
      }
    } catch (e) {}
  }

  /* ---------- 零 Emoji 拟真棕色试剂瓶 SVG ---------- */
  function buildVialSvg(color) {
    return '<svg viewBox="0 0 36 44" width="28" height="34" aria-hidden="true">' +
      '<rect x="14" y="2" width="8" height="5" rx="1.5" fill="#2c2017"/>' +
      '<rect x="13" y="7" width="10" height="3" rx="1" fill="#b9935a"/>' +
      '<path d="M14 10 L14 14 L8 19 L8 39 C8 40.7 9.3 42 11 42 L25 42 C26.7 42 28 40.7 28 39 L28 19 L22 14 L22 10 Z" fill="#f7f2e9" stroke="#8a6c49" stroke-width="1.2"/>' +
      '<path d="M9.5 23 L26.5 23 L26.5 38.8 C26.5 39.8 25.8 40.5 24.8 40.5 L11.2 40.5 C10.2 40.5 9.5 39.8 9.5 38.8 Z" fill="' + color + '" opacity="0.86"/>' +
      '<rect x="11" y="26" width="14" height="9" rx="1.2" fill="#fffdf8" opacity="0.9"/>' +
      '<line x1="13" y1="29.5" x2="23" y2="29.5" stroke="#8a6c49" stroke-width="0.9"/>' +
      '<line x1="14.5" y1="32.2" x2="21.5" y2="32.2" stroke="#b59770" stroke-width="0.8"/>' +
      '<path d="M11 19 L11 38" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.45"/>' +
    '</svg>';
  }

  function buildMiniFlaconSvg(hexColor, shape) {
    var body = shape === 'round'
      ? '<circle cx="28" cy="40" r="18" fill="rgba(255,255,255,0.5)" stroke="#9a784c" stroke-width="1.3"/>' +
        '<path d="M12 42 A16 16 0 0 0 44 42 Z" fill="' + hexColor + '" opacity="0.82"/>'
      : '<rect x="11" y="22" width="34" height="36" rx="' + (shape === 'octagon' ? '8' : '4') + '" fill="rgba(255,255,255,0.5)" stroke="#9a784c" stroke-width="1.3"/>' +
        '<rect x="13" y="34" width="30" height="22" rx="3" fill="' + hexColor + '" opacity="0.82"/>';
    return '<svg viewBox="0 0 56 64" width="54" height="62" aria-hidden="true">' +
      '<rect x="22" y="5" width="12" height="10" rx="2" fill="#322317"/>' +
      '<rect x="20" y="15" width="16" height="5" rx="1.5" fill="#c7a063"/>' +
      body +
      '<rect x="17" y="33" width="22" height="14" rx="1.5" fill="#fffdf8" stroke="#c7a063" stroke-width="0.8"/>' +
      '<line x1="21" y1="38.5" x2="35" y2="38.5" stroke="#5c442d" stroke-width="1"/>' +
      '<line x1="23" y1="42" x2="33" y2="42" stroke="#a6875c" stroke-width="0.8"/>' +
    '</svg>';
  }

  function loadCabinet() {
    try {
      var raw = localStorage.getItem(window.YueyueMiniGameAI.storageKey(STORAGE_KEY));
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(function(r) { return r && typeof r.name === 'string' && /^#[0-9a-f]{6}$/i.test(r.hex) && ['round','octagon','square'].indexOf(r.shape) >= 0 && ['EDT','EDP','Extrait'].indexOf(r.conc) >= 0 && ['S','A','B','C'].indexOf(r.grade) >= 0; }).slice(0,30) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCabinet(list) {
    try {
      localStorage.setItem(window.YueyueMiniGameAI.storageKey(STORAGE_KEY), JSON.stringify(list.slice(0, 30)));
      return true;
    } catch (e) { return false; }
  }

  var activeAtelier = null;

  function createAtelier(container) {
    var state = {
      destroyed: false,
      tab: 'commission', // commission | free | cabinet
      playMode: 'ai', // ai | solo
      buddies: [],
      buddy: null,
      aiBusy: false,
      aiWish: '',
      commissionIdx: 0,
      activeTier: 'top',
      conc: 'EDP',
      shape: 'square',
      perfumeName: '雨后松木茶',
      drops: {}, // essenceId -> count
      dropHistory: [],
      cabinet: loadCabinet(),
      // 动态瓶内液面与滴管/喷雾粒子
      liquidLevel: 0,
      targetLevel: 0,
      wavePhase: 0,
      pipetteAnim: 0,
      pipetteColor: '#d9b56c',
      fallingDrops: [],
      sprayMists: [],
      bubbles: [],
      rafId: null
    };

    function totalDrops() {
      var sum = 0;
      for (var k in state.drops) sum += state.drops[k];
      return sum;
    }

    function computeLiquidRgb() {
      var r = 0, g = 0, b = 0, n = 0;
      for (var k in state.drops) {
        var cnt = state.drops[k];
        if (!cnt) continue;
        var e = ESSENCE_MAP[k];
        if (!e) continue;
        r += e.tint[0] * cnt;
        g += e.tint[1] * cnt;
        b += e.tint[2] * cnt;
        n += cnt;
      }
      if (!n) return [236, 214, 168];
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    }

    function rgbToHex(rgb) {
      return '#' + rgb.map(function (v) {
        var h = Math.max(0, Math.min(255, v)).toString(16);
        return h.length === 1 ? '0' + h : h;
      }).join('');
    }

    function computeTierBreakdown() {
      var counts = { top: 0, heart: 0, base: 0 };
      var total = 0;
      for (var k in state.drops) {
        var c = state.drops[k];
        if (!c || !ESSENCE_MAP[k]) continue;
        counts[ESSENCE_MAP[k].tier] += c;
        total += c;
      }
      if (!total) return { top: 0, heart: 0, base: 0, total: 0 };
      return {
        top: Math.round((counts.top / total) * 100),
        heart: Math.round((counts.heart / total) * 100),
        base: Math.round((counts.base / total) * 100),
        total: total
      };
    }

    /* ---------- 构建界面 DOM（零 Emoji） ---------- */
    container.innerHTML =
      '<header class="tx-topbar">' +
        '<button type="button" class="tx-back-btn" data-tx="back">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>' +
          '<span>大厅</span>' +
        '</button>' +
        '<div class="tx-brand">' +
          '<div class="tx-brand-title">调香工坊</div>' +
          '<div class="tx-brand-sub">Atelier de Parfum</div>' +
        '</div>' +
        '<div class="tx-top-actions">' +
          '<button type="button" class="tx-pill-btn" data-tx="mute">音效</button>' +
        '</div>' +
      '</header>' +

      '<div class="tx-playmode-bar">' +
        '<div class="tx-mode-switch">' +
          '<button type="button" class="tx-mode-opt is-active" data-tx-play="ai">与 AI 一起调</button>' +
          '<button type="button" class="tx-mode-opt" data-tx-play="solo">单人调香</button>' +
        '</div>' +
        '<select class="tx-buddy-select" data-tx-el="buddySelect" aria-label="选择调香搭档"></select>' +
      '</div>' +
      '<nav class="tx-tabs">' +
        '<button type="button" class="tx-tab is-active" data-tx-tab="commission">高定委任</button>' +
        '<button type="button" class="tx-tab" data-tx-tab="free">自由创香</button>' +
        '<button type="button" class="tx-tab" data-tx-tab="cabinet">香谱藏柜</button>' +
      '</nav>' +

      '<main class="tx-body" data-tx-el="body">' +
        '<section class="tx-ai-panel" data-tx-el="aiPanel">' +
          '<div class="tx-ai-head">' +
            '<span data-tx-el="aiAvatar"></span>' +
            '<div class="tx-ai-speech">' +
              '<div class="tx-ai-who" data-tx-el="aiWho">调香搭档</div>' +
              '<div class="tx-ai-line" data-tx-el="aiLine">今天想调一支怎样的香？我可以告诉你我喜欢的气息，也可以亲手帮你滴一味原精。</div>' +
            '</div>' +
          '</div>' +
          '<div class="tx-ai-btns">' +
            '<button type="button" class="tx-ai-mini-btn" data-tx="aiWish">请 TA 描述想要的香</button>' +
            '<button type="button" class="tx-ai-mini-btn is-primary" data-tx="aiDrop">让 TA 亲手添一滴</button>' +
          '</div>' +
          '<form class="tx-ai-chat-row" data-tx-el="aiChatForm">' +
            '<input class="tx-ai-chat-input" type="text" data-tx-el="aiChatInput" placeholder="和 TA 聊聊前中后调搭配..." autocomplete="off" />' +
            '<button type="submit" class="tx-ai-chat-send">发送</button>' +
          '</form>' +
        '</section>' +
        '<section class="tx-order-card" data-tx-el="orderCard"></section>' +

        '<section class="tx-bench" data-tx-el="benchSection">' +
          '<div class="tx-flacon-stage">' +
            '<canvas class="tx-flacon-canvas" data-tx-el="flaconCanvas"></canvas>' +
            '<button type="button" class="tx-spray-btn" data-tx="spray">试喷雾化</button>' +
          '</div>' +
          '<div class="tx-bench-info">' +
            '<input class="tx-name-input" type="text" maxlength="16" data-tx-el="nameInput" value="雨后松木茶" placeholder="为这支香命名" />' +
            '<div class="tx-conc-row" data-tx-el="concRow"></div>' +
            '<div class="tx-pyramid">' +
              '<div class="tx-pyr-row"><span class="tx-pyr-lbl">前调</span><div class="tx-pyr-bar"><div class="tx-pyr-fill" data-tx-el="barTop" style="background:linear-gradient(90deg,#d8be67,#e8d483)"></div></div><span class="tx-pyr-val" data-tx-el="valTop">0%</span></div>' +
              '<div class="tx-pyr-row"><span class="tx-pyr-lbl">中调</span><div class="tx-pyr-bar"><div class="tx-pyr-fill" data-tx-el="barHeart" style="background:linear-gradient(90deg,#c96e7a,#dfa0a7)"></div></div><span class="tx-pyr-val" data-tx-el="valHeart">0%</span></div>' +
              '<div class="tx-pyr-row"><span class="tx-pyr-lbl">后调</span><div class="tx-pyr-bar"><div class="tx-pyr-fill" data-tx-el="barBase" style="background:linear-gradient(90deg,#94643b,#bd8f5e)"></div></div><span class="tx-pyr-val" data-tx-el="valBase">0%</span></div>' +
            '</div>' +
            '<div class="tx-drops-meta">' +
              '<span data-tx-el="dropCounter">已滴入 0 / 20 滴</span>' +
              '<span data-tx-el="longevityText">留香 6-8 小时</span>' +
            '</div>' +
            '<div class="tx-shape-row" data-tx-el="shapeRow"></div>' +
          '</div>' +
        '</section>' +

        '<section class="tx-formula-chips" data-tx-el="formulaChips"></section>' +

        '<section class="tx-organ-card" data-tx-el="organSection">' +
          '<div class="tx-tier-bar">' +
            '<button type="button" class="tx-tier-btn is-active" data-tx-tier="top">前调 · Top</button>' +
            '<button type="button" class="tx-tier-btn" data-tx-tier="heart">中调 · Heart</button>' +
            '<button type="button" class="tx-tier-btn" data-tx-tier="base">后调 · Base</button>' +
          '</div>' +
          '<div class="tx-vial-grid" data-tx-el="vialGrid"></div>' +
        '</section>' +

        '<section class="tx-action-bar" data-tx-el="actionSection">' +
          '<button type="button" class="tx-ghost-btn" data-tx="undo">撤回一滴</button>' +
          '<button type="button" class="tx-ghost-btn" data-tx="clear">洗瓶重调</button>' +
          '<button type="button" class="tx-seal-btn" data-tx="seal">火漆封瓶 · 鉴香</button>' +
        '</section>' +

        '<section class="tx-cabinet-list" data-tx-el="cabinetSection" style="display:none"></section>' +
      '</main>' +

      '<div class="tx-modal-mask is-hidden" data-tx-el="certModal">' +
        '<div class="tx-cert" data-tx-el="certBody"></div>' +
      '</div>';

    var els = {
      orderCard: container.querySelector('[data-tx-el="orderCard"]'),
      benchSection: container.querySelector('[data-tx-el="benchSection"]'),
      organSection: container.querySelector('[data-tx-el="organSection"]'),
      actionSection: container.querySelector('[data-tx-el="actionSection"]'),
      cabinetSection: container.querySelector('[data-tx-el="cabinetSection"]'),
      flaconCanvas: container.querySelector('[data-tx-el="flaconCanvas"]'),
      nameInput: container.querySelector('[data-tx-el="nameInput"]'),
      concRow: container.querySelector('[data-tx-el="concRow"]'),
      shapeRow: container.querySelector('[data-tx-el="shapeRow"]'),
      barTop: container.querySelector('[data-tx-el="barTop"]'),
      barHeart: container.querySelector('[data-tx-el="barHeart"]'),
      barBase: container.querySelector('[data-tx-el="barBase"]'),
      valTop: container.querySelector('[data-tx-el="valTop"]'),
      valHeart: container.querySelector('[data-tx-el="valHeart"]'),
      valBase: container.querySelector('[data-tx-el="valBase"]'),
      dropCounter: container.querySelector('[data-tx-el="dropCounter"]'),
      longevityText: container.querySelector('[data-tx-el="longevityText"]'),
      formulaChips: container.querySelector('[data-tx-el="formulaChips"]'),
      vialGrid: container.querySelector('[data-tx-el="vialGrid"]'),
      certModal: container.querySelector('[data-tx-el="certModal"]'),
      certBody: container.querySelector('[data-tx-el="certBody"]'),
      muteBtn: container.querySelector('[data-tx="mute"]'),
      buddySelect: container.querySelector('[data-tx-el="buddySelect"]'),
      aiPanel: container.querySelector('[data-tx-el="aiPanel"]'),
      aiAvatar: container.querySelector('[data-tx-el="aiAvatar"]'),
      aiWho: container.querySelector('[data-tx-el="aiWho"]'),
      aiLine: container.querySelector('[data-tx-el="aiLine"]'),
      aiWishBtn: container.querySelector('[data-tx="aiWish"]'),
      aiDropBtn: container.querySelector('[data-tx="aiDrop"]'),
      aiChatForm: container.querySelector('[data-tx-el="aiChatForm"]'),
      aiChatInput: container.querySelector('[data-tx-el="aiChatInput"]')
    };

    var ctx = els.flaconCanvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    els.flaconCanvas.width = Math.round(148 * dpr);
    els.flaconCanvas.height = Math.round(204 * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* ---------- 渲染委任卡片 ---------- */
    function renderOrderCard() {
      if (state.tab !== 'commission') {
        els.orderCard.style.display = 'none';
        return;
      }
      els.orderCard.style.display = '';
      var ord = COMMISSIONS[state.commissionIdx];
      els.orderCard.innerHTML =
        '<div class="tx-order-top">' +
          '<div class="tx-order-title">' + ord.title + ' · ' + ord.client + '</div>' +
          '<button type="button" class="tx-order-switch" data-tx="nextOrder">切换委任</button>' +
        '</div>' +
        '<p class="tx-order-brief">' + ord.brief + '</p>' +
        '<div class="tx-order-tags">' +
          ord.tags.map(function (t) { return '<span class="tx-tag">' + t + '</span>'; }).join('') +
        '</div>';

      els.orderCard.querySelector('[data-tx="nextOrder"]').addEventListener('click', function () {
        state.commissionIdx = (state.commissionIdx + 1) % COMMISSIONS.length;
        var next = COMMISSIONS[state.commissionIdx];
        state.perfumeName = next.title.slice(0, 8);
        els.nameInput.value = state.perfumeName;
        renderOrderCard();
      });
    }

    function renderConcAndShape() {
      els.concRow.innerHTML = CONCS.map(function (c) {
        return '<button type="button" class="tx-conc-btn' + (state.conc === c.id ? ' is-active' : '') + '" data-conc="' + c.id + '">' + c.label + '</button>';
      }).join('');
      els.concRow.querySelectorAll('[data-conc]').forEach(function (b) {
        b.addEventListener('click', function () {
          state.conc = b.getAttribute('data-conc');
          renderConcAndShape();
          renderStats();
        });
      });

      els.shapeRow.innerHTML = SHAPES.map(function (s) {
        return '<button type="button" class="tx-shape-btn' + (state.shape === s.id ? ' is-active' : '') + '" data-shape="' + s.id + '">' + s.label + '</button>';
      }).join('');
      els.shapeRow.querySelectorAll('[data-shape]').forEach(function (b) {
        b.addEventListener('click', function () {
          state.shape = b.getAttribute('data-shape');
          renderConcAndShape();
        });
      });
    }

    function renderStats() {
      var br = computeTierBreakdown();
      els.barTop.style.width = br.top + '%';
      els.barHeart.style.width = br.heart + '%';
      els.barBase.style.width = br.base + '%';
      els.valTop.textContent = br.top + '%';
      els.valHeart.textContent = br.heart + '%';
      els.valBase.textContent = br.base + '%';
      els.dropCounter.textContent = '已滴入 ' + br.total + ' / ' + MAX_DROPS + ' 滴';
      var concObj = CONCS.filter(function (x) { return x.id === state.conc; })[0] || CONCS[2];
      els.longevityText.textContent = '留香 ' + concObj.longevity;
      state.targetLevel = br.total / MAX_DROPS;

      // 配方胶囊
      var chips = [];
      for (var k in state.drops) {
        if (!state.drops[k]) continue;
        var e = ESSENCE_MAP[k];
        chips.push(
          '<button type="button" class="tx-fchip" data-rem="' + k + '" title="点击减少一滴">' +
            '<span class="tx-fchip-dot" style="background:' + e.color + '"></span>' +
            '<span>' + e.name + ' ×' + state.drops[k] + '</span>' +
          '</button>'
        );
      }
      els.formulaChips.innerHTML = chips.join('');
      els.formulaChips.querySelectorAll('[data-rem]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-rem');
          if (state.drops[id] > 0) {
            state.drops[id]--;
            if (state.drops[id] === 0) delete state.drops[id];
            renderVials();
            renderStats();
          }
        });
      });
    }

    function renderVials() {
      var list = ESSENCES.filter(function (e) { return e.tier === state.activeTier; });
      els.vialGrid.innerHTML = list.map(function (e) {
        var cnt = state.drops[e.id] || 0;
        return '<button type="button" class="tx-vial-btn' + (cnt > 0 ? ' has-drops' : '') + '" data-ess="' + e.id + '">' +
          (cnt > 0 ? '<span class="tx-vial-count">' + cnt + '</span>' : '') +
          buildVialSvg(e.color) +
          '<span class="tx-vial-name">' + e.name + '</span>' +
          '<span class="tx-vial-fam">' + e.fam + '</span>' +
        '</button>';
      }).join('');

      els.vialGrid.querySelectorAll('[data-ess]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (totalDrops() >= MAX_DROPS) {
            if (window.toast) window.toast('已达 20 滴满瓶配比，可火漆封瓶或减少香料');
            return;
          }
          var id = b.getAttribute('data-ess');
          var e = ESSENCE_MAP[id];
          state.drops[id] = (state.drops[id] || 0) + 1;
          state.dropHistory.push(id);
          state.pipetteAnim = 1.0;
          state.pipetteColor = e.color;
          state.fallingDrops.push({ x: 74, y: 46, vy: 28, color: e.color });
          for (var i = 0; i < 4; i++) {
            state.bubbles.push({
              x: 48 + Math.random() * 52,
              y: 168 - Math.random() * 14,
              r: 1.2 + Math.random() * 2,
              vy: 14 + Math.random() * 16,
              alpha: 0.75
            });
          }
          playSfx('drop');
          renderVials();
          renderStats();
        });
      });
    }

    function renderCabinet() {
      if (!state.cabinet.length) {
        els.cabinetSection.innerHTML = '<div class="tx-empty-note">藏柜尚空，完成第一支火漆封瓶香水后将珍藏于此。</div>';
        return;
      }
      els.cabinetSection.innerHTML = state.cabinet.map(function (item) {
        return '<article class="tx-cabinet-card">' +
          '<div>' + buildMiniFlaconSvg(item.hex, item.shape) + '</div>' +
          '<div class="tx-cabinet-meta">' +
            '<div class="tx-cabinet-head">' +
              '<span class="tx-cabinet-name">' + window.YueyueMiniGameAI.escapeHtml(item.name) + '</span>' +
              '<span class="tx-cabinet-grade">' + item.grade + ' · ' + window.YueyueMiniGameAI.escapeHtml(item.score) + '分</span>' +
            '</div>' +
            '<div class="tx-cabinet-notes">' + window.YueyueMiniGameAI.escapeHtml(item.conc) + ' · ' + window.YueyueMiniGameAI.escapeHtml(item.summary) + '</div>' +
            '<div class="tx-cabinet-notes" style="color:#8a7257">' + window.YueyueMiniGameAI.escapeHtml(item.date) + '</div>' +
          '</div>' +
        '</article>';
      }).join('');
    }

    function addDropById(id) {
      if (totalDrops() >= MAX_DROPS) {
        if (window.toast) window.toast('已达 20 滴满瓶配比，可火漆封瓶或减少香料');
        return false;
      }
      var e = Object.prototype.hasOwnProperty.call(ESSENCE_MAP,id) ? ESSENCE_MAP[id] : null;
      if (!e) return false;
      state.drops[id] = (state.drops[id] || 0) + 1;
      state.dropHistory.push(id);
      state.pipetteAnim = 1.0;
      state.pipetteColor = e.color;
      state.fallingDrops.push({ x: 74, y: 46, vy: 28, color: e.color });
      for (var i = 0; i < 4; i++) {
        state.bubbles.push({
          x: 48 + Math.random() * 52,
          y: 168 - Math.random() * 14,
          r: 1.2 + Math.random() * 2,
          vy: 14 + Math.random() * 16,
          alpha: 0.75
        });
      }
      playSfx('drop');
      renderVials();
      renderStats();
      return true;
    }

    function syncPlayModeUi() {
      if (!state.buddy) { els.aiLine.textContent = '请先在微信登录并建立角色档案；也可选择单人调香。'; }
      container.querySelectorAll('[data-tx-play]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-tx-play') === state.playMode);
      });
      var isAi = state.playMode === 'ai';
      if (els.buddySelect) els.buddySelect.style.display = isAi ? '' : 'none';
      if (els.aiPanel) els.aiPanel.classList.toggle('is-hidden', !isAi || state.tab === 'cabinet');
      if (state.buddy && els.aiLine.textContent.indexOf('请先在微信登录') >= 0) els.aiLine.textContent='已选择调香搭档；点击按钮或发送消息后请求 AI。';
      if (state.buddy && els.aiWho) {
        var bridge = window.YueyueMiniGameAI;
        var apiTag = (bridge && bridge.hasLiveGameApi()) ? ' · 按需请求 AI' : ' · 请配置游戏 API';
        els.aiWho.textContent = state.buddy.name + apiTag;
        els.aiAvatar.innerHTML = bridge ? bridge.renderAvatarHtml(state.buddy, 30) : '';
      }
    }

    function currentFormulaSummary() {
      var list = [];
      for (var k in state.drops) {
        if (state.drops[k] && ESSENCE_MAP[k]) {
          list.push(ESSENCE_MAP[k].name + '×' + state.drops[k]);
        }
      }
      return list.join('、') || '空瓶';
    }

    async function askAiPerfume(kind, userText) {
      if (state.playMode !== 'ai' || !state.buddy || state.aiBusy) return;
      var bridge = window.YueyueMiniGameAI;
      if (!bridge) return;
      var requestBuddy = state.buddy;
      var requestFormula = JSON.stringify([state.drops,state.conc,state.shape,els.nameInput.value]);
      state.aiBusy = true;
      if (els.aiWishBtn) els.aiWishBtn.disabled = true;
      if (els.aiDropBtn) els.aiDropBtn.disabled = true;
      els.aiLine.textContent = state.buddy.name + ' 正在细嗅试香纸...';

      var essenceNames = ESSENCES.map(function (e) { return e.id + '(' + e.name + ')'; }).join(', ');
      var sysPrompt =
        '你正在和玩家一起在格拉斯调香工坊调配香水。' +
        '只返回严格 JSON：{"say":"55字以内的自然口语，绝不用emoji","essenceId":"可选，从给定香料id里选一个","perfumeName":"可选，6字内香水名"}。';
      var prompt = '当前香水名：' + state.perfumeName + '，浓度：' + state.conc + '，瓶内已有：' + currentFormulaSummary() + '。\n';
      if (kind === 'wish') {
        prompt += '请用你的人设描述一支你想和对方一起调制、或者想送给对方的专属香气画面，并起一个好听的中文香水名。';
      } else if (kind === 'drop') {
        prompt += '请从以下24味香料中亲自选一味最适合此刻滴入瓶中的原精，返回其 essenceId 并说明理由：' + essenceNames;
      } else {
        prompt += '玩家对你说：「' + userText + '」，请自然回应并给出调香建议。';
      }

      var res = await bridge.askBuddy(state.buddy, sysPrompt, prompt);

      state.aiBusy = false;
      if (els.aiWishBtn) els.aiWishBtn.disabled = false;
      if (els.aiDropBtn) els.aiDropBtn.disabled = false;
      if (state.destroyed || !container.isConnected || state.buddy !== requestBuddy || state.playMode !== 'ai') return;

      var d = (res && res.data) || {};
      if (!res || !res.ok) { els.aiLine.textContent = d.say || 'AI 未回复，请重试'; return false; }
      if (d.say) els.aiLine.textContent = d.say;
      if ((kind === 'wish' || kind === 'drop') && requestFormula !== JSON.stringify([state.drops,state.conc,state.shape,els.nameInput.value])) { els.aiLine.textContent += '（配方已变更，本次建议未应用，请按新配方重试）'; bridge.recordAction(requestBuddy,'配方已变更，未应用本次建议'); return; }
      if (kind === 'wish') {
        state.aiWish = d.say || '';
        if (d.perfumeName) {
          state.perfumeName = String(d.perfumeName).slice(0, 12);
          els.nameInput.value = state.perfumeName;
        }
      }
      if (kind === 'drop') {
        var eid = typeof d.essenceId === 'string' && Object.prototype.hasOwnProperty.call(ESSENCE_MAP,d.essenceId) ? d.essenceId : null;
        if (!eid) { els.aiLine.textContent += '（未加入：AI 没有选出有效香料）'; bridge.recordAction(requestBuddy,'未加入香料，ID无效'); return; }
        if (!addDropById(eid)) { els.aiLine.textContent += '（瓶已满，本次没有加入）'; bridge.recordAction(requestBuddy,'瓶已满，未加入香料'); }
        else { els.aiLine.textContent += '（已加入一滴'+ESSENCE_MAP[eid].name+'）'; bridge.recordAction(requestBuddy,'已加入一滴'+ESSENCE_MAP[eid].name); }
      }
      return true;
    }

    function switchTab(tab) {
      state.tab = tab;
      container.querySelectorAll('[data-tx-tab]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-tx-tab') === tab);
      });
      var isCabinet = tab === 'cabinet';
      els.benchSection.style.display = isCabinet ? 'none' : '';
      els.formulaChips.style.display = isCabinet ? 'none' : '';
      els.organSection.style.display = isCabinet ? 'none' : '';
      els.actionSection.style.display = isCabinet ? 'none' : '';
      els.cabinetSection.style.display = isCabinet ? '' : 'none';
      renderOrderCard();
      syncPlayModeUi();
      if (isCabinet) renderCabinet();
    }

    /* ---------- 游戏内配比评分（不是现实香水测量） ---------- */
    function evaluatePerfume() {
      var br = computeTierBreakdown();
      if (br.total < 3) {
        if (window.toast) window.toast('请至少滴入 3 滴原精再进行封瓶鉴香');
        return;
      }
      var sealKey = JSON.stringify([state.drops, state.conc, state.shape, els.nameInput.value, state.tab, state.commissionIdx]);
      if (state.lastSealKey === sealKey) { window.toast?.('这一配方已收入藏柜，修改后可再封瓶'); return; }
      playSfx('seal');
      var score = 62;
      var harmony = 55;
      var matchScore = 80;

      // 三段金字塔黄金结构分（理想范围：前 15-35%，中 30-50%，后 25-45%）
      if (br.top >= 15 && br.top <= 38) harmony += 15;
      if (br.heart >= 25 && br.heart <= 52) harmony += 15;
      if (br.base >= 22 && br.base <= 50) harmony += 15;
      if (br.top > 0 && br.heart > 0 && br.base > 0) score += 14;

      var reviewLines = [];
      if (state.tab === 'commission') {
        var ord = COMMISSIONS[state.commissionIdx];
        var hitCount = 0;
        ord.preferred.forEach(function (pid) {
          if (state.drops[pid] > 0) hitCount++;
        });
        matchScore = Math.min(100, 52 + hitCount * 12 + (state.conc === ord.targetConc ? 10 : 0));
        score = Math.round(harmony * 0.45 + matchScore * 0.55);
        reviewLines.push(ord.client + ' 轻嗅试香纸后评价：');
        if (hitCount >= 3) {
          reviewLines.push('「前中后调过渡极为顺滑，精准捕捉到了委任里想要的氛围层次。」');
        } else if (hitCount >= 1) {
          reviewLines.push('「主调方向已经贴近，若再添一两味核心木质或茶花香调会更惊艳。」');
        } else {
          reviewLines.push('「这是一支极具个人风格的作品，虽然与原始委任有所不同，却别有韵味。」');
        }
      } else {
        var uniqueCount = Object.keys(state.drops).length;
        matchScore = Math.min(98, 72 + Math.min(6, uniqueCount) * 4);
        score = Math.round(harmony * 0.52 + matchScore * 0.48);
        reviewLines.push('游戏配比手记：'+(br.top?'已有前调。':'尚未加入前调。')+(br.heart?'已有中调。':'尚未加入中调。')+(br.base?'已有后调。':'尚未加入后调。')+'可比较三调比例，再决定是否继续调整。');
      }

      score = Math.max(58, Math.min(99, score));
      var grade = score >= 92 ? 'S' : (score >= 84 ? 'A' : (score >= 74 ? 'B' : 'C'));

      var topNames = [], heartNames = [], baseNames = [];
      for (var k in state.drops) {
        if (!state.drops[k]) continue;
        var e = ESSENCE_MAP[k];
        if (e.tier === 'top') topNames.push(e.name);
        else if (e.tier === 'heart') heartNames.push(e.name);
        else baseNames.push(e.name);
      }
      var summary = '前调 ' + (topNames.join('、') || '无') + ' / 中调 ' + (heartNames.join('、') || '无') + ' / 后调 ' + (baseNames.join('、') || '无');
      var hex = rgbToHex(computeLiquidRgb());
      var finalName = (els.nameInput.value || '').trim() || '未命名高定香';
      var now = new Date();
      var dateStr = now.getFullYear() + '.' + String(now.getMonth() + 1).padStart(2, '0') + '.' + String(now.getDate()).padStart(2, '0');

      var record = {
        name: finalName,
        drops: Object.assign({}, state.drops),
        conc: state.conc,
        shape: state.shape,
        hex: hex,
        score: score,
        grade: grade,
        summary: summary,
        date: dateStr
      };
      var previousCabinet=state.cabinet.slice();
      state.cabinet.unshift(record);
      state.cabinet=state.cabinet.slice(0,30);
      if (!saveCabinet(state.cabinet)) { state.cabinet=previousCabinet; window.toast?.('保存失败，存储空间可能不足，请清理后重试'); return; }
      state.lastSealKey = sealKey;

      els.certBody.innerHTML =
        '<div class="tx-cert-head">' +
          '<div>' +
            '<div style="font-size:10px;letter-spacing:0.18em;color:#8c6e4a;text-transform:uppercase;">Certificat de Parfum</div>' +
            '<div style="font-size:17px;font-weight:800;margin-top:2px;">' + window.YueyueMiniGameAI.escapeHtml(finalName) + '</div>' +
            '<div style="font-size:11px;color:#785f44;margin-top:1px;">' + state.conc + ' · ' + dateStr + '</div>' +
          '</div>' +
          '<div class="tx-cert-grade">' + grade + '</div>' +
        '</div>' +
        '<div class="tx-cert-metrics">' +
          '<div class="tx-cert-m"><div class="tx-cert-mv">' + score + '</div><div class="tx-cert-ml">游戏配比分</div></div>' +
          '<div class="tx-cert-m"><div class="tx-cert-mv">' + harmony + '</div><div class="tx-cert-ml">三调配比分</div></div>' +
          '<div class="tx-cert-m"><div class="tx-cert-mv">' + matchScore + '</div><div class="tx-cert-ml">意境契合度</div></div>' +
        '</div>' +
        '<div class="tx-cert-review">' +
          '<div style="font-weight:700;margin-bottom:4px;">香调构成</div>' +
          '<div style="font-size:11px;color:#6c543c;margin-bottom:6px;">' + summary + '</div>' +
          '<div>' + reviewLines.join('') + '</div>' +
        '</div>' +
        '<button type="button" class="tx-seal-btn" style="width:100%" data-tx="closeCert">收入香谱藏柜</button>';

      els.certModal.classList.remove('is-hidden');
      els.certBody.querySelector('[data-tx="closeCert"]').addEventListener('click', function () {
        els.certModal.classList.add('is-hidden');
      });

      if (state.playMode === 'ai' && state.buddy && window.YueyueMiniGameAI) {
        var reviewBox = els.certBody.querySelector('.tx-cert-review');
        if (reviewBox) {
          var aiNoteEl = document.createElement('div');
          aiNoteEl.style.cssText = 'margin-top:8px;padding-top:7px;border-top:1px dashed rgba(154,121,78,0.35);font-weight:600;color:#5c3d1e;';
          aiNoteEl.textContent = state.buddy.name + ' 正在试香写评语...';
          reviewBox.appendChild(aiNoteEl);
          var reviewBuddy = state.buddy;
          window.YueyueMiniGameAI.askBuddy(
            state.buddy,
            '你刚刚试喷了玩家封瓶的香水，请以你的人设写一句45字以内的真实试香评语，返回JSON：{"say":"评语，绝不用emoji"}。',
            '香水名「' + finalName + '」，浓度 ' + state.conc + '，构成：' + summary + '，综合评分 ' + score + ' 分（' + grade + '级）。',
            null
          ).then(function (r) {
            if (state.destroyed || !container.isConnected || state.buddy !== reviewBuddy) return;
            var txt = (r && r.data && r.data.say) || '评语未生成，请稍后重试。';
            aiNoteEl.textContent = state.buddy.name + ' 试香评语：' + txt;
          });
        }
      }
    }

    /* ---------- 拟真水晶切面香水瓶实时 Canvas 渲染 ---------- */
    function defineBottlePath(ctx2, shape) {
      ctx2.beginPath();
      if (shape === 'round') {
        ctx2.arc(74, 134, 46, 0, Math.PI * 2);
      } else if (shape === 'octagon') {
        ctx2.moveTo(46, 86);
        ctx2.lineTo(102, 86);
        ctx2.lineTo(118, 102);
        ctx2.lineTo(118, 166);
        ctx2.lineTo(102, 182);
        ctx2.lineTo(46, 182);
        ctx2.lineTo(30, 166);
        ctx2.lineTo(30, 102);
        ctx2.closePath();
      } else {
        ctx2.roundRect(30, 86, 88, 96, 10);
      }
    }

    function renderFlacon() {
      if (state.destroyed || !container.isConnected || document.hidden) { state.rafId = null; return; }
      state.wavePhase += 0.055;
      state.liquidLevel += (state.targetLevel - state.liquidLevel) * 0.1;
      if (state.pipetteAnim > 0) state.pipetteAnim = Math.max(0, state.pipetteAnim - 0.035);

      ctx.clearRect(0, 0, 148, 204);

      // 桌面大理石柔和投影
      var shadow = ctx.createRadialGradient(74, 188, 6, 74, 188, 48);
      shadow.addColorStop(0, 'rgba(66, 46, 24, 0.28)');
      shadow.addColorStop(1, 'rgba(66, 46, 24, 0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(74, 188, 48, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 喷雾雾化粒子
      for (var mi = state.sprayMists.length - 1; mi >= 0; mi--) {
        var m = state.sprayMists[mi];
        m.x += m.vx;
        m.y += m.vy;
        m.r += 0.32;
        m.alpha -= 0.022;
        if (m.alpha <= 0) {
          state.sprayMists.splice(mi, 1);
          continue;
        }
        ctx.fillStyle = 'rgba(' + m.rgb[0] + ',' + m.rgb[1] + ',' + m.rgb[2] + ',' + m.alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 金属颈圈与瓶盖（滴管动画时略微抬起）
      var capLift = state.pipetteAnim * 16;
      // 香槟金喷头与颈环
      var goldGrad = ctx.createLinearGradient(58, 68, 90, 68);
      goldGrad.addColorStop(0, '#9e7942');
      goldGrad.addColorStop(0.38, '#f0d8a2');
      goldGrad.addColorStop(0.7, '#b58d52');
      goldGrad.addColorStop(1, '#7a592d');
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.roundRect(62, 69, 24, 17, 3);
      ctx.fill();

      // 漆黑胡桃木/黑曜石瓶盖
      if (state.pipetteAnim < 0.08) {
        var capGrad = ctx.createLinearGradient(56, 36, 92, 36);
        capGrad.addColorStop(0, '#1e1610');
        capGrad.addColorStop(0.4, '#473629');
        capGrad.addColorStop(1, '#1a120c');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.roundRect(57, 38 - capLift, 34, 31, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(236, 206, 152, 0.38)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else {
        // 玻璃滴管悬浮滴液
        ctx.save();
        ctx.translate(74, 24 + (1 - state.pipetteAnim) * 6);
        ctx.fillStyle = '#332419';
        ctx.beginPath();
        ctx.roundRect(-7, -14, 14, 16, 6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.strokeStyle = 'rgba(130,104,74,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-4, 2); ctx.lineTo(4, 2); ctx.lineTo(2, 22); ctx.lineTo(-2, 22);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = state.pipetteColor;
        ctx.beginPath();
        ctx.arc(0, 24, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 瓶内导液细管
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(74, 86);
      ctx.quadraticCurveTo(75, 134, 71, 174);
      ctx.stroke();

      // 水晶外瓶身底色与折光
      defineBottlePath(ctx, state.shape);
      var glassBg = ctx.createLinearGradient(30, 86, 118, 182);
      glassBg.addColorStop(0, 'rgba(255, 254, 250, 0.72)');
      glassBg.addColorStop(0.5, 'rgba(244, 236, 224, 0.34)');
      glassBg.addColorStop(1, 'rgba(218, 201, 176, 0.58)');
      ctx.fillStyle = glassBg;
      ctx.fill();

      // 裁剪绘制动态香水液体与微气泡
      ctx.save();
      defineBottlePath(ctx, state.shape);
      ctx.clip();

      var rgb = computeLiquidRgb();
      var fillH = 8 + state.liquidLevel * 76;
      var topY = 178 - fillH;

      var liqGrad = ctx.createLinearGradient(30, topY, 118, 182);
      liqGrad.addColorStop(0, 'rgba(' + Math.min(255, rgb[0] + 28) + ',' + Math.min(255, rgb[1] + 24) + ',' + Math.min(255, rgb[2] + 18) + ',0.78)');
      liqGrad.addColorStop(0.55, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.86)');
      liqGrad.addColorStop(1, 'rgba(' + Math.max(0, rgb[0] - 36) + ',' + Math.max(0, rgb[1] - 34) + ',' + Math.max(0, rgb[2] - 28) + ',0.92)');
      ctx.fillStyle = liqGrad;
      ctx.beginPath();
      ctx.moveTo(24, 186);
      ctx.lineTo(24, topY);
      for (var x = 24; x <= 124; x += 6) {
        var wy = topY + Math.sin(state.wavePhase + x * 0.08) * (1.8 + state.pipetteAnim * 2.4);
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(124, 186);
      ctx.closePath();
      ctx.fill();

      // 下落液滴
      for (var di = state.fallingDrops.length - 1; di >= 0; di--) {
        var d = state.fallingDrops[di];
        d.y += d.vy * 0.14;
        d.vy += 4;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        if (d.y >= topY) state.fallingDrops.splice(di, 1);
      }

      // 液内上浮微气泡
      for (var bi = state.bubbles.length - 1; bi >= 0; bi--) {
        var b = state.bubbles[bi];
        b.y -= b.vy * 0.04;
        b.alpha -= 0.012;
        if (b.alpha <= 0 || b.y < topY + 2) {
          state.bubbles.splice(bi, 1);
          continue;
        }
        ctx.fillStyle = 'rgba(255,255,255,' + b.alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 厚玻璃底折射层
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(28, 173, 92, 10);
      ctx.restore();

      // 瓶身切面高光与边框
      defineBottlePath(ctx, state.shape);
      ctx.strokeStyle = 'rgba(138, 106, 68, 0.62)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 左侧竖向镜面反光
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.roundRect(37, 98, 6, 68, 3);
      ctx.fill();

      // 棉纸高定贴标
      ctx.fillStyle = 'rgba(255, 252, 245, 0.92)';
      ctx.strokeStyle = 'rgba(176, 138, 86, 0.72)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(45, 114, 58, 44, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8b6d48';
      ctx.textAlign = 'center';
      ctx.font = '600 6.5px -apple-system, sans-serif';
      ctx.fillText('ATELIER', 74, 124);

      ctx.fillStyle = '#2b1e13';
      ctx.font = '700 9.5px "Songti SC", Georgia, serif';
      var lbl = (state.perfumeName || '未命名香').slice(0, 6);
      ctx.fillText(lbl, 74, 138);

      ctx.fillStyle = '#7e6343';
      ctx.font = '600 7px -apple-system, sans-serif';
      ctx.fillText(state.conc + ' · ' + totalDrops() + 'D', 74, 150);

      state.rafId = requestAnimationFrame(renderFlacon);
    }

    /* ---------- 交互绑定 ---------- */
    container.querySelector('[data-tx="back"]').addEventListener('click', function () {
      destroy();
      if (typeof window.closePage === 'function') {
        window.closePage(PAGE_ID);
      } else {
        container.remove();
      }
    });

    els.muteBtn.addEventListener('click', function () {
      soundMuted = !soundMuted;
      els.muteBtn.classList.toggle('is-active', soundMuted);
      els.muteBtn.textContent = soundMuted ? '静音' : '音效';
    });

    container.querySelectorAll('[data-tx-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        switchTab(b.getAttribute('data-tx-tab'));
      });
    });

    container.querySelectorAll('[data-tx-tier]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.activeTier = b.getAttribute('data-tx-tier');
        container.querySelectorAll('[data-tx-tier]').forEach(function (x) {
          x.classList.toggle('is-active', x === b);
        });
        renderVials();
      });
    });

    els.nameInput.addEventListener('input', function () {
      state.perfumeName = els.nameInput.value;
    });

    container.querySelector('[data-tx="spray"]').addEventListener('click', function () {
      playSfx('spray');
      var rgb = computeLiquidRgb();
      for (var i = 0; i < 18; i++) {
        var ang = -Math.PI * 0.72 + Math.random() * Math.PI * 0.44;
        var sp = 1.4 + Math.random() * 2.6;
        state.sprayMists.push({
          x: 74, y: 46,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          r: 2 + Math.random() * 3.5,
          rgb: rgb,
          alpha: 0.48
        });
      }
    });

    container.querySelector('[data-tx="undo"]').addEventListener('click', function () {
      var last = state.dropHistory.pop();
      if (!last) return;
      if (state.drops[last] > 0) {
        state.drops[last]--;
        if (state.drops[last] === 0) delete state.drops[last];
      }
      renderVials();
      renderStats();
    });

    container.querySelector('[data-tx="clear"]').addEventListener('click', function () {
      state.drops = {};
      state.dropHistory = [];
      renderVials();
      renderStats();
    });

    container.querySelector('[data-tx="seal"]').addEventListener('click', evaluatePerfume);

    function onVisibility() {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = null; state.lastTs = 0;
      if (!document.hidden && !state.destroyed && container.isConnected) state.rafId = requestAnimationFrame(renderFlacon);
    }
    document.addEventListener('visibilitychange', onVisibility);
    function destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (state.rafId) cancelAnimationFrame(state.rafId);
      if (activeAtelier && activeAtelier.destroy === destroy) activeAtelier = null;
    }

    container.querySelectorAll('[data-tx-play]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.playMode = b.getAttribute('data-tx-play');
        syncPlayModeUi();
      });
    });

    if (els.buddySelect) {
      els.buddySelect.addEventListener('change', function () {
        var id = els.buddySelect.value;
        state.buddy = state.buddies.filter(function (x) { return x.id === id; })[0] || null;
        window.YueyueMiniGameAI.clearHistory();
        if (window.YueyueMiniGameAI && state.buddy) {
          window.YueyueMiniGameAI.saveBuddyId('tiaoxiang', state.buddy.id);
        }
        syncPlayModeUi();
      });
    }

    if (els.aiWishBtn) els.aiWishBtn.addEventListener('click', function () { askAiPerfume('wish', ''); });
    if (els.aiDropBtn) els.aiDropBtn.addEventListener('click', function () { askAiPerfume('drop', ''); });
    if (els.aiChatForm) {
      els.aiChatForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var txt = els.aiChatInput.value.trim();
        if (!txt || state.aiBusy || !state.buddy) { if (!state.buddy) window.toast?.('请先登录微信并选择角色'); return; }
        els.aiChatInput.value = '';
        askAiPerfume('chat', txt).then(function(ok){if(!ok && !state.destroyed && !els.aiChatInput.value)els.aiChatInput.value=txt;});
      });
    }

    renderOrderCard();
    renderConcAndShape();
    renderVials();
    renderStats();
    syncPlayModeUi();

    if (window.YueyueMiniGameAI) {
      Promise.all([
        window.YueyueMiniGameAI.getBuddies(),
        window.YueyueMiniGameAI.loadBuddyId('tiaoxiang')
      ]).then(function (pair) {
        if (state.destroyed || !container.isConnected) return;
        state.buddies = pair[0] || [];
        var savedId = pair[1];
        state.buddy = state.buddies.filter(function (x) { return x.id === savedId; })[0] || state.buddies[0] || null;
        if (els.buddySelect) {
          els.buddySelect.innerHTML = state.buddies.map(function (b) {
            return '<option value="' + window.YueyueMiniGameAI.escapeHtml(b.id) + '"' + (state.buddy && state.buddy.id === b.id ? ' selected' : '') + '>' + window.YueyueMiniGameAI.escapeHtml(b.name) + '</option>';
          }).join('');
        }
        syncPlayModeUi();
      });
    }
    state.rafId = requestAnimationFrame(renderFlacon);

    return { destroy: destroy };
  }

  /* ---------- 挂载至月月小手机全局路由 ---------- */
  window.showTiaoxiangPage = function () {
    if (activeAtelier) activeAtelier.destroy();
    var old = document.getElementById(PAGE_ID);
    if (old) old.remove();

    var page = document.createElement('div');
    page.id = PAGE_ID;
    page.className = 'full-page tx-page';

    if (typeof window.openPage === 'function') {
      window.openPage(page);
    } else {
      var host = document.getElementById('app') || document.body;
      host.appendChild(page);
    }
    activeAtelier = createAtelier(page);
    return activeAtelier;
  };
})();
