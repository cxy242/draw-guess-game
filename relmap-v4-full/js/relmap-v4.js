/* relmap-v4.js - 月月小手机「关系网」V4+ 完整 22 页 + 3 弹层核心视图与交互引擎
 * 1:1 复刻历史高赞复古植物拼贴手账风（34916.jpg）：
 * - 内置男女双基础默认肖像头像（当角色/NPC未上传专属头像时自动按性别套用）
 * - 全套 CSS/SVG 精致线性导航与卡片图标（零简单方块/圆圈占位，底部 5 栏水彩笔触高亮 / 4 栏墨绿横条高亮）
 * - 统一复古撕边旧纸横幅标题 + 蕾丝铃兰/邮票/蝴蝶结/火漆信封/古典石廊/玫瑰水彩画框背景（P01-P20 全覆盖）
 */
(function (global) {
  'use strict';

  const S = () => global.RelMapStore;
  const B = () => global.RelMapBridge;

  /* ==================== 1. 全套精致 SVG/CSS 线性图标系统 ==================== */
  const REL_ICONS = {
    // 底部 5 栏图标 (首页 / 共同回忆 / 相处边界 / 关系印象 / 未来计划)
    nav5_home: `<svg viewBox="0 0 22 22"><path d="M3.5 10.2L11 3.8l7.5 6.4"/><path d="M5.8 9.2v8.3a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1V9.2"/><path d="M9.4 18.5v-4.8h3.2v4.8"/></svg>`,
    nav5_memories: `<svg viewBox="0 0 22 22"><rect x="3.5" y="5.5" width="15" height="12" rx="2"/><circle cx="11" cy="11.5" r="3.1"/><path d="M7.5 5.5l1.1-1.8h4.8l1.1 1.8"/><circle cx="15.6" cy="8.2" r="0.8" fill="currentColor"/></svg>`,
    nav5_boundary: `<svg viewBox="0 0 22 22"><path d="M11 3.5l6.5 2.6v4.8c0 4.3-2.8 6.9-6.5 8.1-3.7-1.2-6.5-3.8-6.5-8.1V6.1L11 3.5z"/><path d="M8.8 11.2l1.6 1.6 3.1-3.2"/></svg>`,
    nav5_impression: `<svg viewBox="0 0 22 22"><path d="M11 18.2s-6.4-3.9-6.4-8.4A3.7 3.7 0 0 1 11 7.3a3.7 3.7 0 0 1 6.4 2.5c0 4.5-6.4 8.4-6.4 8.4z"/><path d="M8.5 10.5c.6-.7 1.5-.7 2.1 0"/></svg>`,
    nav5_plan: `<svg viewBox="0 0 22 22"><rect x="3.8" y="5" width="14.4" height="13.5" rx="2"/><path d="M7.5 3.5v3M14.5 3.5v3M3.8 9h14.4"/><path d="M8.2 13.2l2 2 3.8-3.8"/></svg>`,

    // 底部 4 栏图标 (首页 / 关系网 / 人物 / 我的)
    nav4_home: `<svg viewBox="0 0 22 22"><path d="M3.5 10.2L11 3.8l7.5 6.4"/><path d="M5.8 9.2v8.3a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1V9.2"/><path d="M9.4 18.5v-4.8h3.2v4.8"/></svg>`,
    nav4_network: `<svg viewBox="0 0 22 22"><circle cx="11" cy="6" r="2.3"/><circle cx="5.8" cy="15.8" r="2.3"/><circle cx="16.2" cy="15.8" r="2.3"/><path d="M9.7 8l-2.7 5.8M12.3 8l2.7 5.8M8.1 15.8h5.8"/></svg>`,
    nav4_char: `<svg viewBox="0 0 22 22"><circle cx="11" cy="7.8" r="3.2"/><path d="M5.2 18.2c0-3.1 2.6-5.2 5.8-5.2s5.8 2.1 5.8 5.2"/></svg>`,
    nav4_me: `<svg viewBox="0 0 22 22"><path d="M11 18.2s-6.4-3.9-6.4-8.4A3.7 3.7 0 0 1 11 7.3a3.7 3.7 0 0 1 6.4 2.5c0 4.5-6.4 8.4-6.4 8.4z"/></svg>`,

    // 卡片标题精致线性图标
    butterfly: `<svg viewBox="0 0 18 18"><path d="M9 5.5c-1.8-2.6-5.5-2.8-6.2-.3-.6 2.1 1.8 3.9 3.8 4.2-1.8.6-3.2 2.4-2.3 3.9.9 1.5 3.4.9 4.7-1.4 1.3 2.3 3.8 2.9 4.7 1.4.9-1.5-.5-3.3-2.3-3.9 2-.3 4.4-2.1 3.8-4.2-.7-2.5-4.4-2.3-6.2.3z"/><path d="M9 4.2v9.8"/></svg>`,
    lock: `<svg viewBox="0 0 18 18"><rect x="4.2" y="8" width="9.6" height="7.2" rx="1.6"/><path d="M6.3 8V5.8a2.7 2.7 0 0 1 5.4 0V8"/><circle cx="9" cy="11.6" r="1"/></svg>`,
    heart: `<svg viewBox="0 0 18 18"><path d="M9 14.8s-5.2-3.1-5.2-6.8A3 3 0 0 1 9 6a3 3 0 0 1 5.2 2c0 3.7-5.2 6.8-5.2 6.8z"/></svg>`,
    flower: `<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="1.8"/><path d="M9 3.3a2.2 2.2 0 0 1 1.9 3.3 2.2 2.2 0 0 1 3.3 1.9 2.2 2.2 0 0 1-1.9 3.3 2.2 2.2 0 0 1-3.3 1.9 2.2 2.2 0 0 1-3.3-1.9 2.2 2.2 0 0 1-1.9-3.3 2.2 2.2 0 0 1 3.3-1.9A2.2 2.2 0 0 1 9 3.3z"/></svg>`,
    tag: `<svg viewBox="0 0 18 18"><path d="M3.5 9.2V4.2h5l6 6-5 5-6-6z"/><circle cx="6.5" cy="6.8" r="1" fill="currentColor"/></svg>`,
    quill: `<svg viewBox="0 0 18 18"><path d="M14.5 3.5c-3.8.3-6.8 2.6-8.3 6.2L4.2 14.5l4.8-2c3.6-1.5 5.2-4.5 5.5-9z"/><path d="M4.2 14.5l5.6-5.6"/></svg>`,
    calendar: `<svg viewBox="0 0 18 18"><rect x="3.2" y="4.2" width="11.6" height="10.8" rx="1.6"/><path d="M6.2 2.8v2.6M11.8 2.8v2.6M3.2 7.4h11.6"/></svg>`,
    clock: `<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="6"/><path d="M9 5.6v3.6l2.4 1.5"/></svg>`,
    spark: `<svg viewBox="0 0 18 18"><path d="M9 2.6l1.6 4.4 4.4 1.6-4.4 1.6L9 14.6 7.4 10.2 3 8.6 7.4 7z"/></svg>`,
    shield: `<svg viewBox="0 0 18 18"><path d="M9 2.8l5.2 2.1v3.9c0 3.5-2.2 5.6-5.2 6.6-3-1-5.2-3.1-5.2-6.6V4.9L9 2.8z"/></svg>`,
    scroll: `<svg viewBox="0 0 18 18"><path d="M5.2 3.5h8.2a1.6 1.6 0 0 1 1.6 1.6v8.2a1.6 1.6 0 0 1-1.6 1.6H4.8a1.6 1.6 0 0 1-1.6-1.6V5.1a1.6 1.6 0 0 1 2-1.6z"/><path d="M6.2 6.8h5.6M6.2 9.4h5.6M6.2 12h3.6"/></svg>`,
    users: `<svg viewBox="0 0 18 18"><circle cx="6.8" cy="6.8" r="2.3"/><circle cx="11.8" cy="7.4" r="1.9"/><path d="M3.2 14.2c0-2.1 1.6-3.5 3.6-3.5s3.6 1.4 3.6 3.5"/><path d="M10.6 14.2c.2-1.5 1.3-2.6 2.8-2.6 1.2 0 2.2.8 2.6 2.6"/></svg>`,
    camera: `<svg viewBox="0 0 18 18"><rect x="2.8" y="4.8" width="12.4" height="9.6" rx="1.6"/><circle cx="9" cy="9.6" r="2.4"/><path d="M6.2 4.8l.9-1.5h3.8l.9 1.5"/></svg>`,
    chart: `<svg viewBox="0 0 18 18"><path d="M3.5 14.5h11"/><path d="M5.5 14.5V9.5M9 14.5V6.2M12.5 14.5V4.2"/></svg>`
  };

  function iconHtml(name, cls = 'rel-bsu-card-icon') {
    return `<span class="${cls}">${REL_ICONS[name] || REL_ICONS.spark}</span>`;
  }

  /* ==================== 2. 运行时状态管理 ==================== */
  const UIState = {
    currentPage: 'P01',
    currentModal: null,
    selectedCategory: 'all',
    selectedPair: ['char_su', 'char_luo'],
    selectedNodeId: 'char_luo',
    editingEdge: { from: 'char_su', to: 'char_luo' },
    activeMemoryFilter: 'all',
    activeTimelineFilter: 'all',
    activePlanFilter: 'all',
    activeCandidateFilter: 'pending',
    searchKeyword: '',
    editingEventId: null,
    analysis: null,
    analysisLoading: false,
    analysisError: '',
    analysisRequest: 0,
    graphDrag: { active: false, nodeId: null, startX: 0, startY: 0 },
    toastTimer: null,
    historyStack: ['P01']
  };

  const PAGE_META = {
    P01: { id: 'P01', code: 'P01', title: '关系网总览首页', group: 'core' },
    P02: { id: 'P02', code: 'P02', title: '动态关系族谱与核心图谱', group: 'core' },
    P03: { id: 'P03', code: 'P03', title: '视角切换与关系筛选中心', group: 'core' },
    P04: { id: 'P04', code: 'P04', title: '双人关系详情主档案', group: 'detail' },
    P05: { id: 'P05', code: 'P05', title: '双向评价与关系维度调节', group: 'detail' },
    P06: { id: 'P06', code: 'P06', title: '相处模式与边界设定', group: 'detail' },
    P07: { id: 'P07', code: 'P07', title: '主观感受与私密笔记', group: 'detail' },
    P08: { id: 'P08', code: 'P08', title: 'AI 自动认知与手动覆写对比', group: 'detail' },
    P09: { id: 'P09', code: 'P09', title: '双人共同回忆相册与筛选', group: 'memory' },
    P10: { id: 'P10', code: 'P10', title: '回忆详情与温度回溯', group: 'memory' },
    P11: { id: 'P11', code: 'P11', title: '关系事件时间轴与来源回跳', group: 'memory' },
    P12: { id: 'P12', code: 'P12', title: '关系未来计划与约定管理', group: 'plan' },
    P13: { id: 'P13', code: 'P13', title: '共同回忆时间线 (贴图手账版)', group: 'sticker' },
    P14: { id: 'P14', code: 'P14', title: '相处边界与底线 (贴图手账版)', group: 'sticker' },
    P15: { id: 'P15', code: 'P15', title: '关系印象标签与好感 (贴图手账版)', group: 'sticker' },
    P16: { id: 'P16', code: 'P16', title: '未来计划与心愿单 (贴图手账版)', group: 'sticker' },
    P17A: { id: 'P17A', code: 'P17A', title: 'AI 关系顾问与健康检查总控', group: 'ai' },
    P17B: { id: 'P17B', code: 'P17B', title: '关系双人总览卡 (抹茶手账版)', group: 'sticker' },
    P18A: { id: 'P18A', code: 'P18A', title: '关系网分域归属管理台', group: 'admin' },
    P18B: { id: 'P18B', code: 'P18B', title: '关系网人物六宫格 (森林手账版)', group: 'sticker' },
    P19: { id: 'P19', code: 'P19', title: '待入网候选池与 X 防顶替护栏', group: 'admin' },
    P20: { id: 'P20', code: 'P20', title: '批量导入导出与快照管理', group: 'admin' }
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function catLabel(cat) {
    const map = { family: '亲人', friend: '朋友', colleague: '同事', stranger: '陌生人' };
    return map[cat] || '朋友';
  }

  function catColor(cat) {
    const map = {
      family: '#c46666',
      friend: '#56809c',
      colleague: '#5f8a58',
      stranger: '#8c8c8c'
    };
    return map[cat] || '#56809c';
  }

  /**
   * 渲染人物肖像头像：
   * 若该角色或 NPC 尚未上传自定义头像，自动按性别套用内置的男/女手绘默认基础头像
   */
  function avatarInnerHtml(person, sizePx = 44) {
    const p = typeof person === 'string' ? S().getNode(person) : person;
    const avatarInfo = S().resolvePersonAvatar(p);
    const genderCls = avatarInfo.gender === 'male' ? 'is-male' : 'is-female';
    const altName = esc(p ? p.name : '角色');
    return `<img class="rel-portrait-img ${genderCls}" src="${esc(avatarInfo.url)}" alt="${altName}" loading="eager" onerror="this.style.display='none'" />`;
  }

  function ensurePair() {
    const state = S().getState();
    const centerId = state.perspectiveId || 'char_su';
    let targetId = UIState.selectedPair[1];
    if (!targetId || targetId === centerId || !S().getNode(targetId)) {
      const other = state.nodes.find((n) => n.id !== centerId);
      targetId = other ? other.id : 'char_luo';
    }
    UIState.selectedPair = [centerId, targetId];
    UIState.selectedNodeId = targetId;
    return [centerId, targetId];
  }

  /* ==================== 3. 统一复古手账外框与导航渲染器 ==================== */

  function renderBsuTopbar() {
    return `
      <div class="rel-bsu-topbar">
        <button class="rel-bsu-icon-btn" data-action="go-back" title="返回上一页">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#2f3a2b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 4L6.5 9l5 5"/></svg>
        </button>
        <div class="rel-bsu-top-brand" data-action="nav-page" data-page="P01" style="cursor:pointer;pointer-events:auto;">
          <span class="zh">关系网络</span>
          <span class="en">Relationship Network</span>
        </div>
        <button class="rel-bsu-icon-btn" data-action="open-page-switcher" title="全部22页速览">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="#2f3a2b"><circle cx="4" cy="9" r="1.4"/><circle cx="9" cy="9" r="1.4"/><circle cx="14" cy="9" r="1.4"/></svg>
        </button>
      </div>
    `;
  }

  function renderHeroBanner(titleZh, titleEn, subtitleText, isLeftShifted = false) {
    return `
      <div class="rel-hero-banner-overlay ${isLeftShifted ? 'is-left-shifted' : ''}">
        <div class="rel-hero-banner-title-zh">${esc(titleZh)}</div>
        <div class="rel-hero-banner-title-en">${esc(titleEn)}</div>
      </div>
      <div class="rel-hero-subtitle-line">—— ${esc(subtitleText)} ——</div>
    `;
  }

  function renderBsuNav5(activeTab) {
    const items = [
      { id: 'home', label: '首页', page: 'P17B', icon: 'nav5_home' },
      { id: 'memories', label: '共同回忆', page: 'P13', icon: 'nav5_memories' },
      { id: 'boundary', label: '相处边界', page: 'P14', icon: 'nav5_boundary' },
      { id: 'impression', label: '关系印象', page: 'P15', icon: 'nav5_impression' },
      { id: 'plan', label: '未来计划', page: 'P16', icon: 'nav5_plan' }
    ];
    return `
      <div class="rel-bsu-nav5-bar">
        ${items
          .map(
            (it) => `
          <div class="rel-bsu-nav5-item ${activeTab === it.id ? 'active' : ''}" data-action="nav-page" data-page="${it.page}">
            <div class="rel-bsu-nav5-icon">${REL_ICONS[it.icon]}</div>
            <div class="rel-bsu-nav5-label">${it.label}</div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  function renderBsuNav4(activeTab) {
    const items = [
      { id: 'home', label: '首页', page: 'P01', icon: 'nav4_home' },
      { id: 'network', label: '关系网', page: 'P02', icon: 'nav4_network' },
      { id: 'char', label: '人物', page: 'P18B', icon: 'nav4_char' },
      { id: 'me', label: '我的', page: 'P07', icon: 'nav4_me' }
    ];
    return `
      <div class="rel-bsu-nav4-bar">
        ${items
          .map(
            (it) => `
          <div class="rel-bsu-nav4-item ${activeTab === it.id ? 'active' : ''}" data-action="nav-page" data-page="${it.page}">
            <div class="rel-bsu-nav4-icon">${REL_ICONS[it.icon]}</div>
            <div class="rel-bsu-nav4-label">${it.label}</div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  function bsuShell(bgFile, innerHtml, navHtml) {
    return `
      <div class="rel-bsu-stage" style="background-image:url('assets/backgrounds_B/${bgFile}');">
        ${renderBsuTopbar()}
        ${innerHtml}
        ${navHtml}
      </div>
    `;
  }


  function renderTransparentTopbar() {
    return `
      <div class="rel-bsu-topbar" style="background:transparent;">
        <button class="rel-bsu-icon-btn" data-action="go-back" title="返回上一页" style="opacity:0;"></button>
        <div style="width:200px;height:40px;cursor:pointer;" data-action="nav-page" data-page="P01"></div>
        <button class="rel-bsu-icon-btn" data-action="open-page-switcher" title="全部22页速览" style="opacity:0;"></button>
      </div>
    `;
  }

  function renderTransparentNav5() {
    const tabs = ['P17B', 'P13', 'P14', 'P15', 'P16'];
    return `
      <div style="position:absolute;left:0;top:782px;width:390px;height:62px;z-index:35;display:grid;grid-template-columns:repeat(5,1fr);">
        ${tabs.map((p) => `<div style="cursor:pointer;" data-action="nav-page" data-page="${p}"></div>`).join('')}
      </div>
    `;
  }

  function renderTransparentNav4() {
    const tabs = ['P01', 'P02', 'P18B', 'P07'];
    return `
      <div style="position:absolute;left:0;top:772px;width:390px;height:72px;z-index:35;display:grid;grid-template-columns:repeat(4,1fr);">
        ${tabs.map((p) => `<div style="cursor:pointer;" data-action="nav-page" data-page="${p}"></div>`).join('')}
      </div>
    `;
  }

  function origBsuShell(bgFile, innerHtml, transparentNavHtml) {
    return `
      <div class="rel-bsu-stage" style="background-image:url('assets/backgrounds_B/${bgFile}');">
        ${renderTransparentTopbar()}
        ${innerHtml}
        ${transparentNavHtml}
      </div>
    `;
  }

  /* ==================== 4. 22 个独立页面完整渲染 ==================== */

  /* ---------- P01: 关系网总览首页 ---------- */
  function renderP01() {
    const state = S().getState();
    const [aId, bId] = ensurePair();
    const center = S().getNode(aId);
    const edgesFromCenter = S().getEdgesForCenter(aId, 'all');
    const pendingCandidates = state.candidates.filter((c) => c.status === 'pending');

    const bodyHtml = `
      ${renderHeroBanner('关系总览', 'Relationship Hub', '记录每一段羁绊的温度、边界与回响')}
      <div class="rel-stage-body">
        <!-- 卡片1：当前主视角与核心入口 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="rel-bsu-avatar-ring" style="width:52px;height:52px;">
                ${avatarInnerHtml(center, 52)}
              </div>
              <div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <span style="font-size:14.5px;font-weight:800;color:#2c3627;">${esc(center.name)}</span>
                  <span class="rel-pill active" style="padding:1px 7px;font-size:10px;">当前主视角</span>
                </div>
                <div style="font-size:11px;color:#5a6552;margin-top:2px;">${esc(center.roleTitle || '人物档案')} · 已建档 ${state.nodes.length} 人 / ${state.edges.length} 条向</div>
                <div style="font-size:10px;color:#78846f;margin-top:2px;">默认肖像护栏：未设专属头像时按性别自动套用男/女手绘肖像</div>
              </div>
            </div>
            <button class="rel-bsu-pill-btn" style="padding:5px 10px;font-size:11px;" data-action="nav-page" data-page="P03">切换视角</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:9px;padding-top:8px;border-top:1px dashed rgba(135,148,125,0.28);">
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:4px 4px;" data-action="nav-page" data-page="P02">动态图谱 P02</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:4px 4px;" data-action="nav-page" data-page="P18B">人物六宫格</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:4px 4px;" data-action="nav-page" data-page="P17B">双人手账卡</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:4px 4px;" data-action="nav-page" data-page="P19">候选池(${pendingCandidates.length})</button>
          </div>
        </div>

        <!-- 卡片2：核心羁绊人物速览 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('heart')}
            <span>核心羁绊速览 (${edgesFromCenter.length} 位在网关联)</span>
            <span style="margin-left:auto;font-size:10.5px;color:#516843;cursor:pointer;" data-action="open-modal" data-modal="ModalA">+ 新增/编辑边</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${edgesFromCenter
              .slice(0, 4)
              .map(({ other, outEdge, inEdge }) => {
                const edge = outEdge || inEdge;
                const aff = S().normalizeAffinity(edge ? edge.affinity : 0);
                const cColor = catColor(edge ? edge.category : 'friend');
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 8px;background:rgba(246,243,234,0.82);border:1px solid rgba(135,148,125,0.25);border-radius:8px;cursor:pointer;" data-action="select-pair-and-go" data-target="${other.id}" data-page="P04">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <div class="rel-bsu-avatar-ring" style="width:36px;height:36px;border-color:${cColor};">
                        ${avatarInnerHtml(other, 36)}
                      </div>
                      <div>
                        <div style="display:flex;align-items:center;gap:5px;">
                          <span style="font-size:12.5px;font-weight:700;color:#2c3627;">${esc(other.name)}</span>
                          <span style="font-size:10px;padding:1px 6px;border-radius:99px;background:${cColor}1f;color:${cColor};border:1px solid ${cColor}55;font-weight:700;">${esc(edge ? edge.title : '待定义')}</span>
                        </div>
                        <div style="font-size:10.5px;color:#626e59;margin-top:1px;">${esc((edge && edge.summary) ? edge.summary.slice(0, 22) + '…' : '点击查看双人关系详情')}</div>
                      </div>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-size:12.5px;font-weight:800;color:${cColor};">${aff}%</div>
                      <div style="font-size:9.5px;color:#7a8670;">亲密度</div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <!-- 卡片3：全模块矩阵快捷导航 -->
        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('spark')}
            <span>手账分卷与系统护栏总控</span>
            <span style="margin-left:auto;font-size:10px;color:#6e7b65;">22 个界面 · 业务联通待核对</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P04">双人档案 P04</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P07">私密笔记 P07</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P09">回忆相册 P09</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P11">事件时间轴 P11</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P17A">AI顾问 P17A</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P20">快照备份 P20</button>
          </div>
        </div>
      </div>
    `;
    return bsuShell('B11_P01_home_bg.png', bodyHtml, renderBsuNav4('home'));
  }

  /* ---------- P02: 动态关系族谱与核心图谱 (1:1 复刻 34916.jpg 倒数第二屏古典石廊图谱) ---------- */
  function renderP02() {
    const state = S().getState();
    const centerId = state.perspectiveId || 'char_su';
    const center = S().getNode(centerId);
    const relList = S().getEdgesForCenter(centerId, UIState.selectedCategory);

    // 计算放射状节点坐标 (中心 195, 232，外圈半径 106..148px 确保绝不重叠中心头像)
    const cx = 195;
    const cy = 232;
    const presetCoords = [
      { dx: -102, dy: -66 }, // 左上节点
      { dx: 104,  dy: -58 }, // 右上：艾维里安
      { dx: -96,  dy: 82  }, // 左下：林月
      { dx: 98,   dy: 86  }, // 右下：沈清
      { dx: 0,    dy: -134 } // 正上远圈：伊莎贝拉
    ];

    const positionedNodes = relList.map((item, idx) => {
      const edge = item.outEdge || item.inEdge || { affinity: 50, category: 'friend', title: '相识' };
      const geom = S().computeEdgeGeometry(edge.affinity, 98, 148);
      const slot = presetCoords[idx % presetCoords.length];
      let nx = cx + slot.dx;
      let ny = cy + slot.dy;
      if (item.other.graphPos && item.other.graphPos[centerId]) {
        nx = item.other.graphPos[centerId].x;
        ny = item.other.graphPos[centerId].y;
      }
      nx = Math.max(58, Math.min(332, nx));
      ny = Math.max(56, Math.min(395, ny));
      return {
        other: item.other,
        outEdge: item.outEdge,
        inEdge: item.inEdge,
        edge,
        geom,
        x: Math.round(nx),
        y: Math.round(ny)
      };
    });

    const svgLines = positionedNodes
      .map((item) => {
        const strokeColor = catColor(item.edge.category);
        const mx = Math.round((cx + item.x) / 2);
        const my = Math.round((cy + item.y) / 2);
        const labelText = item.edge.title || catLabel(item.edge.category);
        return `
          <g class="rel-graph-edge-group" data-action="select-pair-and-go" data-target="${item.other.id}" data-page="P04" style="cursor:pointer;">
            <line x1="${cx}" y1="${cy}" x2="${item.x}" y2="${item.y}"
              stroke="${strokeColor}"
              stroke-width="${item.geom.strokeWidth}"
              stroke-opacity="${item.geom.opacity}"
              stroke-dasharray="${item.edge.category === 'stranger' ? '5 4' : 'none'}" />
            <rect x="${mx - 24}" y="${my - 9}" width="48" height="17" rx="8.5"
              fill="rgba(253, 250, 243, 0.94)" stroke="${strokeColor}" stroke-width="1" />
            <text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#2c3627">${esc(labelText)}</text>
          </g>
        `;
      })
      .join('');

    const innerHtml = `
      <!-- 拱门内主标题 -->
      <div style="position:absolute;left:50px;top:76px;width:290px;text-align:center;z-index:18;pointer-events:none;">
        <div style="font-size:21px;font-weight:800;color:#2c3627;letter-spacing:1.5px;text-shadow:0 1px 0 rgba(255,255,255,0.85);">动态关系图谱</div>
        <div style="font-family:Georgia,serif;font-style:italic;font-size:11.5px;color:#5a6650;margin-top:1px;">Relationship Graph</div>
      </div>

      <!-- 视角切换胶囊 + 四色圈层图例 -->
      <div style="position:absolute;left:46px;top:138px;width:298px;z-index:20;display:flex;flex-direction:column;align-items:center;gap:6px;">
        <div style="display:inline-flex;align-items:center;gap:8px;padding:4px 12px;border-radius:999px;background:rgba(252,249,242,0.92);border:1px solid rgba(120,136,110,0.38);box-shadow:0 2px 6px rgba(40,52,32,0.08);">
          <span style="font-size:11px;color:#586550;">当前主视角：<strong style="color:#2b3525;">${esc(center.name)}</strong></span>
          <span style="color:#b5beae;">|</span>
          <span style="font-size:11px;color:#4d6338;font-weight:700;cursor:pointer;" data-action="cycle-perspective">[切换视角 ▾]</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;">
          ${[
            { id: 'all', label: '全部', color: '#4d6338' },
            { id: 'family', label: '亲人', color: '#c46666' },
            { id: 'friend', label: '朋友', color: '#56809c' },
            { id: 'colleague', label: '同事', color: '#5f8a58' },
            { id: 'stranger', label: '陌生人', color: '#8c8c8c' }
          ]
            .map(
              (c) => `
              <button class="rel-pill ${UIState.selectedCategory === c.id ? 'active' : ''}"
                style="padding:2px 8px;font-size:10px;gap:4px;"
                data-action="filter-category" data-cat="${c.id}">
                <span style="width:7px;height:7px;border-radius:50%;background:${c.color};display:inline-block;"></span>
                ${c.label}
              </button>
            `
            )
            .join('')}
        </div>
      </div>

      <!-- 核心图谱舞台 (210..670px) -->
      <div class="rel-graph-stage" id="relGraphStage" style="position:absolute;left:0;top:205px;width:390px;height:460px;z-index:16;">
        <!-- 四圈层轨道 -->
        <div class="rel-orbit-ring ring-1" style="width:98px;height:98px;border:1px dashed rgba(196,102,102,0.42);"></div>
        <div class="rel-orbit-ring ring-2" style="width:176px;height:176px;border:1px dashed rgba(86,128,156,0.38);"></div>
        <div class="rel-orbit-ring ring-3" style="width:248px;height:248px;border:1px dashed rgba(95,138,88,0.36);"></div>
        <div class="rel-orbit-ring ring-4" style="width:312px;height:312px;border:1px dashed rgba(140,140,140,0.32);"></div>

        <!-- SVG 关系连线与称谓胶囊 -->
        <svg viewBox="0 0 390 460" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
          ${svgLines}
        </svg>

        <!-- 中心主视角节点 (64px 金色双圈肖像) -->
        <div class="rel-node is-center" style="left:${cx}px;top:${cy}px;" data-action="nav-page" data-page="P03">
          <div class="rel-node-avatar" style="width:64px;height:64px;border:3px solid #c5a66c;box-shadow:0 0 0 4px rgba(197,166,108,0.22),0 6px 16px rgba(35,48,28,0.22);">
            ${avatarInnerHtml(center, 64)}
          </div>
          <div class="rel-node-label" style="background:#3e5332;color:#fff;border-color:#2c3d22;font-size:11.5px;padding:2px 9px;">${esc(center.name)}</div>
        </div>

        <!-- 外圈关联节点 (44px 四色圈层肖像，名字统一在下方) -->
        ${positionedNodes
          .map((item) => {
            const cColor = catColor(item.edge.category);
            const aff = S().normalizeAffinity(item.edge.affinity);
            return `
              <div class="rel-node" style="left:${item.x}px;top:${item.y}px;"
                data-node-id="${item.other.id}"
                data-action="select-pair-and-go" data-target="${item.other.id}" data-page="P04">
                <div class="rel-node-avatar" style="width:46px;height:46px;border:2.5px solid ${cColor};">
                  ${avatarInnerHtml(item.other, 46)}
                </div>
                <div class="rel-node-label" style="border-color:${cColor}66;">
                  ${esc(item.other.name)} <span style="color:${cColor};font-weight:800;">${aff}%</span>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>

      <!-- 底部操作提示条 -->
      <div style="position:absolute;left:55px;top:698px;width:280px;z-index:20;display:flex;flex-direction:column;align-items:center;gap:6px;">
        <div style="display:flex;gap:8px;">
          <button class="rel-bsu-pill-btn" style="padding:5px 14px;font-size:11px;" data-action="open-modal" data-modal="ModalA">+ 新增/编辑关系边</button>
          <button class="rel-pill" style="background:rgba(253,250,243,0.92);font-size:11px;" data-action="nav-page" data-page="P04">查看双人档案</button>
        </div>
        <div style="padding:4px 14px;border-radius:999px;background:rgba(248,244,234,0.92);border:1px solid rgba(135,148,125,0.35);font-size:10.5px;color:#586550;box-shadow:0 2px 6px rgba(0,0,0,0.05);">
          拖拽节点可微调布局 · 点击节点或连线进入双人详情
        </div>
      </div>
    `;

    return bsuShell('B12_P02_graph_bg.png', innerHtml, renderBsuNav5('home'));
  }

  /* ---------- P03: 视角切换与关系筛选中心 ---------- */
  function renderP03() {
    const state = S().getState();
    const centerId = state.perspectiveId || 'char_su';
    const kw = (UIState.searchKeyword || '').trim().toLowerCase();

    const filteredNodes = state.nodes.filter((n) => {
      if (!kw) return true;
      return (
        n.name.toLowerCase().includes(kw) ||
        (n.roleTitle || '').toLowerCase().includes(kw) ||
        (n.tags || []).some((t) => t.toLowerCase().includes(kw))
      );
    });

    const bodyHtml = `
      ${renderHeroBanner('视角与筛选', 'Perspective & Filter', '切换任意中心角色，观察不同视野下的关系网')}
      <div class="rel-stage-body">
        <!-- 卡片1：搜索与圈层快筛 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('spark')}
            <span>检索人物与圈层筛选</span>
          </div>
          <div style="display:flex;gap:6px;">
            <input type="text" class="rel-input" id="relSearchInput" placeholder="输入姓名、身份或印象标签搜索…" value="${esc(UIState.searchKeyword)}" style="padding:6px 10px;font-size:11.5px;" />
            <button class="rel-bsu-pill-btn" style="padding:6px 12px;font-size:11px;white-space:nowrap;" data-action="apply-search">筛选</button>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px;">
            ${[
              { id: 'all', label: '全部圈层' },
              { id: 'family', label: '亲人圈' },
              { id: 'friend', label: '朋友圈' },
              { id: 'colleague', label: '同事圈' },
              { id: 'stranger', label: '陌生人圈' }
            ]
              .map(
                (c) => `
                <button class="rel-pill ${UIState.selectedCategory === c.id ? 'active' : ''}" style="font-size:10.5px;padding:3px 9px;" data-action="filter-category" data-cat="${c.id}">
                  ${c.label}
                </button>
              `
              )
              .join('')}
          </div>
        </div>

        <!-- 卡片2：选择中心视角人物 (含男女默认头像展示) -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('users')}
            <span>点击人物切换为图谱中心 (${filteredNodes.length} 人)</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
            ${filteredNodes
              .map((n) => {
                const isCenter = n.id === centerId;
                const gInfo = S().resolvePersonAvatar(n);
                return `
                  <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:10px;background:${isCenter ? 'rgba(77,99,56,0.13)' : 'rgba(247,244,235,0.85)'};border:1.5px solid ${isCenter ? '#4d6338' : 'rgba(135,148,125,0.28)'};cursor:pointer;" data-action="set-perspective" data-node-id="${n.id}">
                    <div class="rel-bsu-avatar-ring" style="width:40px;height:40px;flex-shrink:0;">
                      ${avatarInnerHtml(n, 40)}
                    </div>
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;justify-content:space-between;">
                        <span style="font-size:12.5px;font-weight:800;color:#2c3627;">${esc(n.name)}</span>
                        <span style="font-size:9.5px;color:#5a6850;">${gInfo.gender === 'male' ? '男像' : '女像'}</span>
                      </div>
                      <div style="font-size:10px;color:#66735d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(n.roleTitle || '在网角色')}</div>
                      <div style="font-size:9.5px;color:${isCenter ? '#3f5730' : '#7a8670'};font-weight:700;margin-top:1px;">
                        ${isCenter ? '● 当前主视角' : '点击设为中心 →'}
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <!-- 卡片3：默认男/女基础头像规则说明 -->
        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:5px;padding-bottom:4px;">
            ${iconHtml('shield')}
            <span>内置男女默认基础肖像护栏</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="rel-bsu-avatar-ring" style="width:36px;height:36px;"><img class="rel-portrait-img" src="${S().DEFAULT_FEMALE_AVATAR}" alt="默认女像"/></div>
              <div class="rel-bsu-avatar-ring" style="width:36px;height:36px;"><img class="rel-portrait-img" src="${S().DEFAULT_MALE_AVATAR}" alt="默认男像"/></div>
              <div style="font-size:10.5px;color:#55624d;line-height:1.4;">新建 PC 或 NPC 未设专属AI头像时，系统自动按性别匹配上述两张手绘默认头像。</div>
            </div>
          </div>
        </div>
      </div>
    `;
    return bsuShell('B13_P03_detail_bg.png', bodyHtml, renderBsuNav4('network'));
  }

  /* ---------- P04: 双人关系详情主档案 ---------- */
  function renderP04() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || { title: '未建立正向边', category: 'stranger', affinity: 0, trust: null, tension: null, summary: '暂无记录' };
    const ba = S().getEdge(bId, aId) || { title: '未建立反向边', category: 'stranger', affinity: 0, trust: null, tension: null, summary: '暂无记录' };

    const bodyHtml = `
      ${renderHeroBanner('双人关系档案', 'Dual Relationship Dossier', `${a.name} 与 ${b.name} 的双向认知与羁绊全貌`)}
      <div class="rel-stage-body">
        <!-- 卡片1：双人肖像对视卡 -->
        <div class="rel-bsu-card" style="padding:11px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;flex-direction:column;align-items:center;width:88px;">
              <div class="rel-bsu-avatar-ring" style="width:54px;height:54px;">${avatarInnerHtml(a, 54)}</div>
              <div style="font-size:12.5px;font-weight:800;color:#2c3627;margin-top:4px;">${esc(a.name)}</div>
              <div style="font-size:10px;color:#68745f;">${esc(a.roleTitle || '中心视角')}</div>
            </div>

            <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;">
              <div style="padding:3px 10px;border-radius:99px;background:rgba(77,99,56,0.12);border:1px solid rgba(77,99,56,0.3);font-size:11px;font-weight:800;color:#3d522c;">
                ${esc(ab.title)} ⇄ ${esc(ba.title)}
              </div>
              <div style="width:100%;height:1.5px;background:linear-gradient(90deg,transparent,#516843,transparent);"></div>
              <div style="font-size:10.5px;color:#5a6650;">圈层：<strong style="color:${catColor(ab.category)};">${catLabel(ab.category)}</strong> · 亲密均值 <strong>${Math.round((S().normalizeAffinity(ab.affinity) + S().normalizeAffinity(ba.affinity)) / 2)}%</strong></div>
              <button class="rel-pill" style="font-size:10px;padding:2px 9px;" data-action="cycle-target-person">切换另一位关联人 ▾</button>
            </div>

            <div style="display:flex;flex-direction:column;align-items:center;width:88px;">
              <div class="rel-bsu-avatar-ring" style="width:54px;height:54px;border-color:${catColor(ab.category)};">${avatarInnerHtml(b, 54)}</div>
              <div style="font-size:12.5px;font-weight:800;color:#2c3627;margin-top:4px;">${esc(b.name)}</div>
              <div style="font-size:10px;color:#68745f;">${esc(b.roleTitle || '关联对象')}</div>
            </div>
          </div>
        </div>

        <!-- 卡片2：A→B 与 B→A 双向独立指标对比 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('chart')}
            <span>双向非对称关系维度 (A→B 与 B→A 独立存储)</span>
            <span style="margin-left:auto;font-size:10.5px;color:#4d6338;cursor:pointer;" data-action="nav-page" data-page="P05">调节 ▸</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="padding:7px 9px;border-radius:8px;background:rgba(246,243,234,0.9);border:1px solid rgba(135,148,125,0.28);">
              <div style="font-size:11px;font-weight:800;color:#2c3627;">${esc(a.name)} → ${esc(b.name)}</div>
              <div style="font-size:10.5px;color:#4d6338;margin-top:2px;">称谓：${esc(ab.title)} (${S().normalizeAffinity(ab.affinity)}%)</div>
              <div class="rel-bsu-progress-track" style="margin:4px 0;"><div class="rel-bsu-progress-fill" style="width:${S().normalizeAffinity(ab.affinity)}%;"></div></div>
              <div style="font-size:10px;color:#63705a;line-height:1.35;">${esc(ab.summary)}</div>
            </div>
            <div style="padding:7px 9px;border-radius:8px;background:rgba(246,243,234,0.9);border:1px solid rgba(135,148,125,0.28);">
              <div style="font-size:11px;font-weight:800;color:#2c3627;">${esc(b.name)} → ${esc(a.name)}</div>
              <div style="font-size:10.5px;color:#56809c;margin-top:2px;">称谓：${esc(ba.title)} (${S().normalizeAffinity(ba.affinity)}%)</div>
              <div class="rel-bsu-progress-track" style="margin:4px 0;"><div class="rel-bsu-progress-fill" style="width:${S().normalizeAffinity(ba.affinity)}%;background:#56809c;"></div></div>
              <div style="font-size:10px;color:#63705a;line-height:1.35;">${esc(ba.summary)}</div>
            </div>
          </div>
        </div>

        <!-- 卡片3：档案子卷深度入口 -->
        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('scroll')}
            <span>双人专项手账子卷</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P05">双向评价 P05</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P06">相处边界 P06</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P07">私密笔记 P07</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P08">AI覆写对比 P08</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P09">回忆相册 P09</button>
            <button class="rel-pill" style="justify-content:center;font-size:10.5px;padding:5px 4px;" data-action="nav-page" data-page="P12">未来约定 P12</button>
          </div>
        </div>
      </div>
    `;
    return bsuShell('B14_P04_story_bg.png', bodyHtml, renderBsuNav5('home'));
  }

  /* ---------- P05: 双向评价与关系维度调节 ---------- */
  function renderP05() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || { title: '认识', category: 'stranger', affinity: 0, trust: 0, tension: 0, manualLocked: false, summary: '' };
    const ba = S().getEdge(bId, aId) || { title: '认识', category: 'stranger', affinity: 0, trust: 0, tension: 0, manualLocked: false, summary: '' };

    const bodyHtml = `
      ${renderHeroBanner('双向评价调节', 'Bidirectional Evaluation', '精细刻度支持 0 与 0.5，正向反向独立设定', true)}
      <div class="rel-stage-body">
        <!-- 卡片1：A → B 维度滑杆与手动锁 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('quill')}
            <span>正向边：${esc(a.name)} → ${esc(b.name)}</span>
            <span class="rel-pill ${ab.manualLocked ? 'active' : ''}" style="margin-left:auto;font-size:9.5px;padding:1px 7px;" data-action="toggle-edge-lock" data-from="${aId}" data-to="${bId}">
              ${ab.manualLocked ? '已开启手动覆写锁' : '未开启手动锁'}
            </span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px;">
            <div>
              <div style="font-size:10.5px;color:#5a6650;margin-bottom:2px;">关系称谓</div>
              <input type="text" class="rel-input" id="p05AbTitle" value="${esc(ab.title)}" style="padding:5px 8px;font-size:11.5px;" />
            </div>
            <div>
              <div style="font-size:10.5px;color:#5a6650;margin-bottom:2px;">所属圈层</div>
              <select class="rel-select" id="p05AbCat" style="padding:5px 8px;font-size:11.5px;">
                ${['family', 'friend', 'colleague', 'stranger']
                  .map((c) => `<option value="${c}" ${ab.category === c ? 'selected' : ''}>${catLabel(c)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;">
              <span>亲密度 (支持 0 / 0.5 精度)</span>
              <strong id="p05AbAffVal" style="color:#4d6338;">${S().normalizeAffinity(ab.affinity)}%</strong>
            </div>
            <input type="range" min="0" max="100" step="0.5" value="${S().normalizeAffinity(ab.affinity)}" id="p05AbAffRange" style="accent-color:#4d6338;" />
            <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#626f58;">
              <span>信任度：<strong>${ab.trust ?? 80}%</strong></span>
              <span>张力值：<strong>${ab.tension ?? 15}%</strong></span>
            </div>
          </div>
        </div>

        <!-- 卡片2：B → A 反向认知独立设定 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('heart')}
            <span>反向边：${esc(b.name)} → ${esc(a.name)}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px;">
            <div>
              <div style="font-size:10.5px;color:#5a6650;margin-bottom:2px;">对方视角称谓</div>
              <input type="text" class="rel-input" id="p05BaTitle" value="${esc(ba.title)}" style="padding:5px 8px;font-size:11.5px;" />
            </div>
            <div>
              <div style="font-size:10.5px;color:#5a6650;margin-bottom:2px;">反向亲密度 (<span id="p05BaAffVal">${S().normalizeAffinity(ba.affinity)}%</span>)</div>
              <input type="range" min="0" max="100" step="0.5" value="${S().normalizeAffinity(ba.affinity)}" id="p05BaAffRange" style="accent-color:#56809c;width:100%;margin-top:6px;" />
            </div>
          </div>
          <div style="font-size:10.5px;color:#5d6954;">对方主观评价：${esc(ba.summary || '未记录')}</div>
        </div>

        <!-- 卡片3：保存与弹窗高级编辑 -->
        <div style="display:flex;gap:8px;">
          <button class="rel-bsu-pill-btn" style="flex:1;padding:9px;" data-action="save-p05-edges" data-a="${aId}" data-b="${bId}">保存双向维度修改</button>
          <button class="rel-pill" style="padding:9px 14px;background:rgba(253,250,243,0.92);" data-action="open-modal" data-modal="ModalA">打开完整编辑弹层</button>
        </div>
      </div>
    `;
    return bsuShell('B15_P05_timeline_bg.png', bodyHtml, renderBsuNav5('impression'));
  }

  /* ---------- P06: 相处模式与边界设定 ---------- */
  function renderP06() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || {};
    const bnd = ab.boundaries || { mode:'未记录', publicAttitude:'未记录', redLines:[], safeTopics:[], forbiddenActions:[] };

    const bodyHtml = `
      ${renderHeroBanner('相处模式与边界', 'Interaction & Boundaries', `${a.name} 对 ${b.name} 的分寸感、雷区与默契守则`)}
      <div class="rel-stage-body">
        <!-- 卡片1：核心相处模式 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('butterfly')}
            <span>日常相处基调与分寸刻度</span>
            <span style="margin-left:auto;font-size:10px;color:#4d6338;cursor:pointer;" data-action="nav-page" data-page="P14">切换贴图手账版 P14 ▸</span>
          </div>
          <div style="font-size:12.5px;font-weight:800;color:#2c3627;margin-bottom:4px;">当前基调：${esc(bnd.mode || '未记录')}</div>
          <div style="font-size:11px;color:#5a6650;line-height:1.45;">公开场合表现：${esc(bnd.publicAttitude || '未记录')}</div>
          <div style="display:flex;gap:6px;margin-top:8px;">
            <button class="rel-pill" style="font-size:10px;padding:2px 8px;" data-action="open-modal" data-modal="ModalBoundary">编辑相处边界</button>
          </div>
        </div>

        <!-- 卡片2：绝对雷区与不可触碰底线 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('lock')}
            <span>不可触碰的相处底线 (Red Lines)</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${(bnd.redLines || [])
              .map(
                (line, idx) => `
                <div style="display:flex;align-items:center;gap:7px;padding:5px 8px;border-radius:7px;background:rgba(196,102,102,0.08);border:1px solid rgba(196,102,102,0.25);font-size:11px;color:#5a3535;">
                  <span style="font-weight:800;color:#c46666;">0${idx + 1}</span>
                  <span>${esc(line)}</span>
                </div>
              `
              )
              .join('') || '<span>尚无已保存的相处底线。</span>'}
          </div>
        </div>

        <!-- 卡片3：舒适话题与跨模块注入说明 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('flower')}
            <span>高频舒适区与跨模块对话护栏</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">
            ${(bnd.safeTopics || [])
              .map((t) => `<span class="rel-pill" style="font-size:10px;padding:2px 8px;"># ${esc(t)}</span>`)
              .join('') || '<span>尚无已保存的舒适话题。</span>'}
          </div>
          <div style="font-size:10.5px;color:#63705a;line-height:1.4;">
            本页只展示已保存的记录；跨模块注入需单独验证。
          </div>
        </div>
      </div>
    `;
    return bsuShell('B16_P06_global_album_bg.png', bodyHtml, renderBsuNav5('boundary'));
  }

  /* ---------- P07: 主观感受与秘密 (1:1 复刻 34916.jpg 最后一屏干枯玫瑰水彩页) ---------- */
  function renderP07() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || {};
    const secret = ab.secret || { publicTags:[], privateFeeling:'', hiddenNote:'' };

    const innerHtml = `
      <!-- 顶部撕边旧纸横幅 (主观感受与秘密) -->
      <div class="rel-torn-paper-banner">
        <div class="rel-torn-title-zh">主观感受与秘密</div>
        <div class="rel-torn-title-en">Feelings &amp; Secrets</div>
      </div>
      <div style="position:absolute;left:36px;top:145px;width:318px;text-align:center;font-size:10.5px;color:#6d5858;letter-spacing:0.6px;z-index:18;">
        —— 外界眼中的分寸，与无人知晓的心底回响 ——
      </div>

      <!-- 三张撕边卡片主体 -->
      <div style="position:absolute;left:30px;top:172px;width:330px;bottom:78px;z-index:18;display:flex;flex-direction:column;gap:10px;">
        <!-- 卡片 1: 公开态度 (Public Attitude) -->
        <div class="rel-bsu-card" style="padding:10px 12px;border-color:rgba(180,140,140,0.32);">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;color:#4a3535;">
            ${iconHtml('tag')}
            <span>1. 公开态度 (Public Attitude)</span>
            <span style="margin-left:auto;font-size:10px;color:#8a6d6d;">${esc(a.name)} → ${esc(b.name)}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:5px;">
            ${(secret.publicTags || [])
              .map(
                (t) => `
                <span style="padding:2px 9px;border-radius:99px;background:rgba(196,130,130,0.12);border:1px solid rgba(196,130,130,0.35);font-size:10.5px;color:#5e3a3a;font-weight:700;">
                  ${esc(t)}
                </span>
              `
              )
              .join('') || '<span>尚无已保存的公开标签。</span>'}
          </div>
          <div style="font-size:10.5px;color:#625252;line-height:1.4;">
            社交平台的私密内容过滤仍需在实际生成链路中逐项核对。
          </div>
        </div>

        <!-- 卡片 2: 主观私下感受 (Private Monologue) -->
        <div class="rel-bsu-card" style="padding:10px 12px;border-color:rgba(180,140,140,0.32);">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;color:#4a3535;">
            ${iconHtml('heart')}
            <span>2. 主观私下感受 (Private Monologue)</span>
          </div>
          <div style="padding:7px 10px;border-radius:8px;background:rgba(249,243,240,0.85);border-left:3px solid #b87b7b;font-size:11px;color:#463636;line-height:1.5;">
            ${esc(secret.privateFeeling || '尚未记录私下感受。')}
          </div>
        </div>

        <!-- 卡片 3: 角色未公开秘密 / 私有笔记 (含 S09 火漆印章) -->
        <div class="rel-bsu-card" style="padding:10px 12px;border-color:rgba(180,140,140,0.32);display:flex;flex-direction:column;gap:8px;">
          <div class="rel-bsu-card-header" style="margin-bottom:2px;padding-bottom:4px;color:#4a3535;">
            ${iconHtml('lock')}
            <span>3. 角色未公开秘密 / 私有笔记</span>
            <span style="margin-left:auto;font-size:9.5px;color:#9b5b5b;font-weight:700;">[防外泄护栏保护]</span>
          </div>

          <div style="position:relative;padding:12px 12px;border-radius:9px;background:rgba(245,239,232,0.94);border:1px dashed rgba(155,115,115,0.48);text-align:center;">
            <img src="assets/stickers_S/S09_seal_wax_secret.png" alt="火漆封印" style="width:42px;height:42px;object-fit:contain;margin:0 auto 6px;display:block;filter:drop-shadow(0 2px 5px rgba(45,58,35,0.28));" />
            <div style="font-size:11px;font-weight:700;color:#3d2f2f;line-height:1.5;">
              ${esc(secret.hiddenNote || '尚未记录私有笔记。')}
            </div>
            <div style="font-size:10px;color:#7a5c5c;margin-top:6px;">
              可见范围：仅当前微信账号；X / IG 的实际隐私过滤仍需验证。
            </div>
            <div style="margin-top:8px;display:flex;justify-content:center;gap:8px;">
              <button class="rel-pill" style="font-size:10px;padding:3px 12px;" data-action="open-modal" data-modal="ModalSecret">编辑私密笔记</button>
              <button class="rel-pill" style="font-size:10px;padding:3px 12px;" data-action="nav-page" data-page="P08">查看AI覆写锁 ▸</button>
            </div>
          </div>

          <!-- 卡片 4: 情绪温度与秘密解锁条件 -->
          <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:8px;background:rgba(196,130,130,0.1);border:1px solid rgba(180,140,140,0.28);font-size:10.5px;color:#4e3838;">
            <span>● 私密内容仅在当前账号下查看；未记录的心境不作推断。</span>
            <span style="color:#8c5252;font-weight:700;cursor:pointer;" data-action="open-modal" data-modal="ModalC">生成脱敏分享卡 ▸</span>
          </div>
        </div>
      </div>
    `;

    return bsuShell('B17_P07_secret_bg.png', innerHtml, renderBsuNav4('me'));
  }

  /* ---------- P08: AI 自动认知与手动覆写对比 ---------- */
  function renderP08() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || { title: '暂无关系', affinity: 0, manualLocked: false };

    const bodyHtml = `
      ${renderHeroBanner('AI认知与覆写', 'AI vs Manual Override', '用户手动锁定的关系定义拥有最高优先级', true)}
      <div class="rel-stage-body">
        <!-- 卡片1：手动覆写锁状态 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('shield')}
            <span>覆写锁状态：${esc(a.name)} → ${esc(b.name)}</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:8px;background:rgba(77,99,56,0.1);border:1px solid rgba(77,99,56,0.3);">
            <div>
              <div style="font-size:12px;font-weight:800;color:#2c3627;">手动锁定优先护栏 (Manual Lock)</div>
              <div style="font-size:10.5px;color:#5a6650;margin-top:2px;">AI 健康检查尚未接通；手动关系边可独立保存</div>
            </div>
            <div class="rel-bsu-toggle ${ab.manualLocked ? 'on' : ''}" data-action="toggle-edge-lock" data-from="${aId}" data-to="${bId}"></div>
          </div>
        </div>

        <!-- 卡片2：用户设定值 vs AI 推演值对比 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('spark')}
            <span>当前生效值 vs AI 近期剧情推演对比</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="padding:8px 9px;border-radius:8px;background:#fdfbf6;border:1.5px solid #4d6338;">
              <div style="font-size:10px;color:#4d6338;font-weight:800;">● 当前最终生效 (用户设定)</div>
              <div style="font-size:13px;font-weight:800;color:#2c3627;margin-top:4px;">${esc(ab.title)}</div>
              <div style="font-size:11px;color:#586550;margin-top:2px;">亲密度：<strong>${S().normalizeAffinity(ab.affinity)}%</strong></div>
              <div style="font-size:10px;color:#6c7863;margin-top:4px;">圈层：${catLabel(ab.category)}</div>
            </div>
            <div style="padding:8px 9px;border-radius:8px;background:rgba(244,241,232,0.85);border:1px dashed rgba(120,135,110,0.45);">
              <div style="font-size:10px;color:#6e7b65;font-weight:700;">◌ AI 剧情推演建议 (待审)</div>
              <div style="font-size:13px;font-weight:800;color:#4c5845;margin-top:4px;">尚无经核对的 AI 建议</div>
              <div style="font-size:10px;color:#6c7863;margin-top:4px;">需要真实事件与明确来源后才能生成。</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button class="rel-bsu-pill-btn" disabled style="flex:1;padding:6px;font-size:11px;" data-action="accept-ai-suggestion" data-from="${aId}" data-to="${bId}">暂无可采纳建议</button>
            <button class="rel-pill" style="flex:1;justify-content:center;font-size:11px;" data-action="keep-manual-override">保持我的手动设定</button>
          </div>
        </div>

        <!-- 卡片3：冲突审计日志 -->
        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:4px;padding-bottom:3px;">
            ${iconHtml('clock')}
            <span>最近一次健康检查拦截记录</span>
          </div>
          <div style="font-size:10.5px;color:#5a6650;line-height:1.45;">
            当前没有可核对的健康检查记录。
          </div>
        </div>
      </div>
    `;
    return bsuShell('B18_P08_conflict_bg.png', bodyHtml, renderBsuNav5('impression'));
  }

  /* ---------- P09: 双人共同回忆相册与筛选 ---------- */
  function renderP09() {
    const state = S().getState();
    const [aId, bId] = ensurePair();
    const a=S().getNode(aId),b=S().getNode(bId);
    const memories = (state.memories || []).filter(m=>
      (m.charId===a?.refId&&m.targetId===b?.refId||m.charId===b?.refId&&m.targetId===a?.refId) &&
      (UIState.activeMemoryFilter === 'all' || m.category === UIState.activeMemoryFilter));

    const bodyHtml = `
      ${renderHeroBanner('共同回忆相册', 'Shared Memories Album', '定格每一次心动、赠礼与并肩走过的光景', true)}
      <div class="rel-stage-body">
        <!-- 筛选胶囊栏 -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div style="display:flex;gap:5px;">
            ${[
              { id: 'all', label: '全部回忆' },
              { id: 'milestone', label: '重要节点' },
              { id: 'gift', label: '拾礼信物' },
              { id: 'daily', label: '日常温存' }
            ]
              .map(
                (f) => `
                <button class="rel-pill ${UIState.activeMemoryFilter === f.id ? 'active' : ''}" style="font-size:10px;padding:3px 8px;" data-action="filter-memory" data-filter="${f.id}">
                  ${f.label}
                </button>
              `
              )
              .join('')}
          </div>
          <button class="rel-pill" style="font-size:10px;padding:3px 8px;" data-action="nav-page" data-page="P13">贴图版 P13 ▸</button>
        </div>

        <!-- 拍立得回忆卡片列表 -->
        ${memories
          .slice(0, 3)
          .map(
            (m, idx) => `
            <div class="rel-bsu-card" style="padding:9px 11px;display:flex;gap:10px;align-items:center;cursor:pointer;" data-action="nav-page" data-page="P10">
              <div style="width:68px;height:68px;border-radius:6px;background:#fff;padding:4px 4px 10px;box-shadow:0 2px 7px rgba(0,0,0,0.12);flex-shrink:0;transform:rotate(${idx % 2 === 0 ? '-2deg' : '2deg'});">
                ${m.photo ? `<img src="${esc(m.photo)}" style="width:100%;height:100%;object-fit:cover;border-radius:3px;" alt="${esc(m.title)}" />` : '<span style="font-size:10px;color:#68745f">暂无照片</span>'}
              </div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span style="font-size:12.5px;font-weight:800;color:#2c3627;">${esc(m.title)}</span>
                  <span style="font-size:10px;color:#4d6338;font-weight:700;">${m.temp == null ? '温度未记录' : '温度 '+esc(m.temp)+'°'}</span>
                </div>
                <div style="font-size:10px;color:#78846f;margin-top:1px;">${esc(m.date)} · 来源：${esc(m.sourceModule || '未记录')}</div>
                <div style="font-size:10.5px;color:#55624d;margin-top:3px;line-height:1.35;">${esc(m.summary)}</div>
              </div>
            </div>
          `
          )
          .join('')}

        <div style="display:flex;justify-content:center;">
          <button class="rel-bsu-pill-btn" style="padding:6px 18px;font-size:11px;" data-action="nav-page" data-page="P10">查看回忆温度回溯详情 (P10)</button>
        </div>
      </div>
    `;
    return bsuShell('B19_P09_boundary_overview_bg.png', bodyHtml, renderBsuNav5('memories'));
  }

  /* ---------- P10: 回忆详情与温度回溯 ---------- */
  function renderP10() {
    const state = S().getState();
    const [aId,bId]=ensurePair(),a=S().getNode(aId),b=S().getNode(bId);
    const m = state.memories?.find(x=>x.charId===a?.refId&&x.targetId===b?.refId||x.charId===b?.refId&&x.targetId===a?.refId) || {
      title: '尚无共同回忆', date: '未记录', sourceModule: '暂无来源',
      summary: '请先在小手机中产生并保存真实互动记录。', deltaAffinity: '未记录'
    };

    const bodyHtml = `
      ${renderHeroBanner('回忆温度回溯', 'Memory Detail & Warmth', '重温当时的心跳刻度与双人关系转折')}
      <div class="rel-stage-body">
        <!-- 卡片1：拍立得主视觉与标题 -->
        <div class="rel-bsu-card" style="padding:11px 12px;">
          <div style="display:flex;gap:12px;align-items:center;">
            <div style="width:84px;height:88px;background:#fff;padding:5px 5px 14px;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,0.14);transform:rotate(-1.8deg);flex-shrink:0;">
              ${m.photo ? '<img src="'+esc(m.photo)+'" style="width:100%;height:100%;object-fit:cover;" alt="回忆相片">' : '<span style="color:#68745f">暂无照片</span>'}
            </div>
            <div style="flex:1;">
              <div style="font-size:14px;font-weight:800;color:#2c3627;">${esc(m.title)}</div>
              <div style="font-size:10.5px;color:#68745f;margin-top:3px;">记录时间：${esc(m.date)}</div>
              <div style="font-size:10.5px;color:#4d6338;font-weight:700;margin-top:2px;">触发来源：${esc(m.sourceModule || '群像剧场')}</div>
              <div style="display:flex;gap:6px;margin-top:6px;">
                <span class="rel-pill active" style="font-size:10px;padding:2px 8px;">${m.temp == null ? '情感温度未记录' : '情感温度 '+esc(m.temp)}</span>
                <span class="rel-pill" style="font-size:10px;padding:2px 8px;">亲密变动 ${esc(m.deltaAffinity || '未记录')}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 卡片2：完整手账叙事与当时心境 -->
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('quill')}
            <span>场景纪实与双向心境快照</span>
          </div>
          <div style="font-size:11px;color:#3d4936;line-height:1.55;padding:6px 8px;background:rgba(246,243,234,0.85);border-radius:7px;">
            ${esc(m.summary)}
          </div>
          <div style="margin-top:8px;font-size:10.5px;color:#68745f;">未记录双方明确表达的心境，不推测人物内心。</div>
        </div>

        <!-- 卡片3：溯源回跳与时间轴联动 -->
        <div style="display:flex;gap:8px;">
          <button class="rel-bsu-pill-btn" style="flex:1;padding:8px;font-size:11px;" data-action="nav-page" data-page="P11">查看完整关系事件时间轴 (P11)</button>
          <button class="rel-pill" style="padding:8px 12px;background:rgba(253,250,243,0.92);font-size:11px;" data-action="nav-page" data-page="P13">返回回忆录</button>
        </div>
      </div>
    `;
    return bsuShell('B20_P10_impression_overview_bg.png', bodyHtml, renderBsuNav5('memories'));
  }

  /* ---------- P11: 关系事件时间轴与来源回跳 ---------- */
  function renderP11() {
    const state = S().getState();
    const [aId,bId]=ensurePair(),a=S().getNode(aId),b=S().getNode(bId);
    const events = (state.timelineEvents || []).filter(ev=>ev.from&&ev.to&&
      (ev.from===a?.refId&&ev.to===b?.refId||ev.from===b?.refId&&ev.to===a?.refId));

    const bodyHtml = `
      ${renderHeroBanner('关系事件时间轴', 'Relationship Timeline', '当前双人已保存的事件')}
      <div class="rel-stage-body">
        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('clock')}
            <span>当前双人事件记录</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${events
              .map(
                (ev) => `
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:8px;background:rgba(246,243,234,0.88);border-left:3px solid #4d6338;">
                  <div>
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span style="font-size:10px;padding:1px 6px;border-radius:99px;background:rgba(77,99,56,0.14);color:#3e5332;font-weight:700;">${esc(ev.module)}</span>
                      <span style="font-size:10px;color:#78846f;">${esc(ev.date)}</span>
                    </div>
                    <div style="font-size:11.5px;font-weight:700;color:#2c3627;margin-top:3px;">${esc(ev.title)}</div>
                  </div>
                  <div style="text-align:right;flex-shrink:0;">
                    <div style="font-size:11.5px;font-weight:800;color:#4d6338;">${esc(ev.delta||'')}</div>
                    <div style="font-size:9.5px;color:#6d7a64;">已落库</div>
                    ${String(ev.id).startsWith('event:')?`<button class="rel-pill" data-action="edit-event" data-id="${esc(ev.id)}">编辑</button><button class="rel-pill" data-action="delete-event" data-id="${esc(ev.id)}">删除</button>`:''}
                  </div>
                </div>
              `
              )
              .join('') || '<p>目前没有可核对的已确认事件。</p>'}
          </div>
        </div>

        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:4px;padding-bottom:3px;">
            ${iconHtml('shield')}
            <span>防超前记忆护栏 (V4 Committed-Only Rule)</span>
          </div>
          <div style="font-size:10.5px;color:#5a6650;line-height:1.42;">
            本页只显示能明确关联当前两人的已保存事件。其他模块未提供双人关联标识的记录不会被猜测归因。
          </div>
        </div>
      </div>
    `;
    return bsuShell('B21_P11_pair_album_bg.png', bodyHtml, renderBsuNav5('memories'));
  }

  /* ---------- P12: 关系未来计划与约定管理 ---------- */
  function renderP12() {
    const state = S().getState();
    const [aId,bId]=ensurePair();
    const plans = (state.plans || []).filter(p=>p.from===aId&&p.to===bId);

    const bodyHtml = `
      ${renderHeroBanner('未来约定管理', 'Future Plans & Promises', '把每一次期许写进手账，等待花开落定')}
      <div class="rel-stage-body">
        <div class="rel-bsu-card" style="padding:10px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:6px;padding-bottom:4px;">
            ${iconHtml('calendar')}
            <span>双人未来计划与心愿进度 (${plans.length} 项)</span>
            <span style="margin-left:auto;font-size:10px;color:#4d6338;cursor:pointer;" data-action="nav-page" data-page="P16">贴图手账版 P16 ▸</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${plans
              .map(
                (p) => `
                <div style="padding:7px 9px;border-radius:8px;background:rgba(246,243,234,0.9);border:1px solid rgba(135,148,125,0.28);">
                  <div style="display:flex;align-items:center;justify-content:space-between;">
                    <span style="font-size:12px;font-weight:800;color:#2c3627;">${esc(p.title)}</span>
                    <span class="rel-pill ${p.status === 'done' ? 'active' : ''}" style="font-size:9.5px;padding:1px 7px;" data-action="toggle-plan-status" data-plan-id="${p.id}">
                      ${p.status === 'done' ? '已完成' : p.status === 'in_progress' ? '推进中' : '待开启'}
                    </span>
                  </div>
                  <div style="font-size:10px;color:#68745f;margin-top:2px;">目标日期：${esc(p.targetDate)} · ${esc(p.note)}</div>
                  <div class="rel-bsu-progress-track" style="margin-top:5px;">
                    <div class="rel-bsu-progress-fill" style="width:${Number(p.progress)||0}%;"></div>
                  </div>
                </div>
              `
              )
              .join('') || '<p>还没有保存的关系约定。</p>'}
          </div>
        </div>

        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div class="rel-bsu-card-header" style="margin-bottom:5px;padding-bottom:3px;">
            ${iconHtml('quill')}
            <span>快速登记新约定</span>
          </div>
          <div style="display:flex;gap:6px;">
            <input type="text" class="rel-input" id="newPlanTitleInput" placeholder="输入新的双人约定或心愿…" style="padding:5px 9px;font-size:11.5px;" />
            <button class="rel-bsu-pill-btn" style="padding:5px 12px;font-size:11px;white-space:nowrap;" data-action="add-new-plan">+ 许下约定</button>
          </div>
        </div>
      </div>
    `;
    return bsuShell('B22_P12_plan_manager_bg.png', bodyHtml, renderBsuNav5('plan'));
  }

  /* ---------- P13: 共同回忆时间线 (严格对齐 B01 原图精确坐标) ---------- */
  function renderP13() {
    const state = S().getState();
    const [aId,bId]=ensurePair(),a=S().getNode(aId),b=S().getNode(bId);
    const memories = (state.memories || []).filter(m=>
      (m.charId===a?.refId&&m.targetId===b?.refId||m.charId===b?.refId&&m.targetId===a?.refId) &&
      (UIState.activeMemoryFilter === 'all' || m.category === UIState.activeMemoryFilter)).slice(0, 3);
    const cardYs = [286, 442, 598];

    const innerHtml = `
      <!-- 4个透明分类筛选热区对齐原图 Tab (y: 240px) -->
      ${[
        { id: 'all', x: 68 },
        { id: 'daily', x: 138 },
        { id: 'travel', x: 208 },
        { id: 'special', x: 278 }
      ].map((t) => `<div style="position:absolute;left:${t.x}px;top:235px;width:64px;height:44px;z-index:20;cursor:pointer;" data-action="filter-memory" data-filter="${t.id}"></div>`).join('')}

      <!-- 3张卡片右侧留白动态文本区 (严格避开左侧背景拍立得与右侧枝叶) -->
      ${memories.map((m, idx) => {
        const cy = cardYs[idx];
        return `
          <div style="position:absolute;left:175px;top:${cy + 19}px;width:150px;z-index:18;cursor:pointer;" data-action="nav-page" data-page="P10">
            <div style="display:inline-block;padding:2px 8px;border-radius:99px;background:rgba(128,144,114,0.18);color:#4d5d43;font-size:10px;font-weight:700;">
              ${esc(m.date.slice(0, 10).replace(/-/g, '.'))}
            </div>
            <div style="font-size:13.5px;font-weight:800;color:#2b3525;margin-top:5px;line-height:1.25;">
              ${esc(m.title)}
            </div>
            <div style="font-size:11px;color:#55624d;margin-top:4px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">
              ${esc(m.summary)}
            </div>
          </div>
        `;
      }).join('')}

      <!-- 底部「+ 添加回忆」透明热区 (142, 738) -->
      <div style="position:absolute;left:142px;top:736px;width:118px;height:38px;z-index:20;cursor:pointer;" data-action="nav-page" data-page="P19" title="添加回忆"></div>
    `;
    return origBsuShell('B01_P13_shared_memories_bg.png', innerHtml, renderTransparentNav5());
  }

  /* ---------- P14: 相处边界与底线 (严格对齐 B02 原图精确坐标) ---------- */
  function renderP14() {
    const [aId,bId]=ensurePair(), edge=S().getEdge(aId,bId);
    const b=edge?.boundaries||{};
    const body='<div style="position:absolute;left:48px;top:290px;width:300px;z-index:18;background:#f7f4e9;padding:15px;line-height:1.7;color:#344431;">'
      +'<h3>当前相处边界</h3><p>公开态度：'+esc(b.publicAttitude||'未记录')+'</p>'
      +'<p>舒适话题：'+esc((b.safeTopics||[]).join('、')||'未记录')+'</p>'
      +'<p>明确避开的事项：'+esc((b.redLines||[]).join('、')||'未记录')+'</p>'
      +'<p>边界设置需有明确来源；当前页面不会把默认勾选当作已授权。</p></div>';
    return origBsuShell('B02_P14_interaction_boundaries_bg.png',body,renderTransparentNav5());
  }

  /* ---------- P15: 关系印象标签与好感 (严格对齐 B03 原图精确坐标 + S04镂空花框 + S05蝴蝶结) ---------- */
  function renderP15() {
    const [aId, bId] = ensurePair();
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || { affinity: 0, trust: 0 };
    const aff = S().normalizeAffinity(ab.affinity);

    const innerHtml = `
      <!-- 卡片1 关键词印象 + 右上角 S05 蝴蝶结 -->
      <img src="assets/stickers_S/S05_bow_ribbon_green.png" style="position:absolute;left:298px;top:230px;width:68px;height:52px;z-index:22;pointer-events:none;" alt="" />
      <div style="position:absolute;left:50px;top:274px;width:308px;min-height:70px;background:#f3eee1;padding:4px;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start;z-index:18;">
        <span class="rel-pill" style="font-size:10.5px;padding:3px 10px;">${esc(ab.title||'关系未记录')}</span>
        <span class="rel-pill" style="font-size:10.5px;padding:3px 10px;">${esc(ab.category||'待分类')}</span>
      </div>

      <!-- 卡片2 情感概览：左侧 S04 镂空椭圆花框 + 居中人物头像 -->
      <div style="position:absolute;left:52px;top:396px;width:82px;height:108px;z-index:18;">
        <img src="${esc(S().resolvePersonAvatar(b).url)}" alt="${esc(b.name)}"
          style="position:absolute;left:12px;top:16px;width:58px;height:76px;border-radius:50%;object-fit:cover;object-position:center top;z-index:1;" />
        <img src="assets/stickers_S/S04_frame_oval_floral.png" alt=""
          style="position:absolute;inset:0;width:82px;height:108px;z-index:2;pointer-events:none;" />
      </div>

      <!-- 卡片2 右侧 4 条指标进度条 -->
      <div style="position:absolute;left:142px;top:404px;width:216px;background:#f3eee1;padding:2px 4px;display:flex;flex-direction:column;gap:7px;z-index:18;">
        ${[
          { label: '信任感', val: ab.trust },
          { label: '舒适度', val: ab.comfort },
          { label: '支持感', val: ab.support },
          { label: '亲密度', val: aff }
        ].map((r) => `
          <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#374430;">
            <span style="width:40px;font-weight:700;">${r.label}</span>
            <div class="rel-bsu-progress-track" style="flex:1;height:7px;"><div class="rel-bsu-progress-fill" style="width:${r.val??0}%;"></div></div>
            <strong style="width:52px;text-align:right;font-size:10.5px;color:#4d6338;">${r.val==null?'未记录':r.val+'%'}</strong>
          </div>
        `).join('')}
      </div>

      <!-- 卡片3 关系特质胶囊 -->
      <div style="position:absolute;left:50px;top:560px;width:308px;min-height:36px;background:#f3eee1;padding:3px;display:flex;flex-wrap:wrap;gap:6px;z-index:18;">
        <span class="rel-pill" style="font-size:10.5px;padding:3px 9px;">${esc(ab.type||'依据现有关系记录')}</span>
      </div>

      <!-- 卡片4 印象总结文本 -->
      <div style="position:absolute;left:54px;top:654px;width:292px;height:82px;background:#f2ece0;padding:4px 6px;font-size:11.5px;color:#414e39;line-height:1.5;z-index:18;">
        ${esc(ab.summary||'尚无已保存的关系印象说明。')}
      </div>
    `;
    return origBsuShell('B03_P15_relationship_impressions_bg.png', innerHtml, renderTransparentNav5());
  }

  /* ---------- P16: 未来计划与心愿单 (严格对齐 B04 原图精确坐标 + 独立胶片照片 + S01 + S06) ---------- */
  function renderP16() {
    const plans=(S().getState().plans||[]).filter(p=>p.from===UIState.selectedPair[0]&&p.to===UIState.selectedPair[1]);
    const innerHtml = `
      <!-- 卡片1 左侧共同计划 Checklist -->
      <div style="position:absolute;left:54px;top:274px;width:182px;height:94px;background:#f3eee1;padding:3px;display:flex;flex-direction:column;gap:6px;font-size:11px;color:#36432e;z-index:18;">
        ${plans.slice(0,3).map(p=>'<div>'+(p.status==='done'?'☑':'☐')+' '+esc(p.title)+'</div>').join('')||'<div>还没有已保存的约定。</div>'}
      </div>
      <button class="rel-pill" style="position:absolute;left:58px;top:366px;height:26px;font-size:10px;padding:2px 10px;z-index:18;" data-action="nav-page" data-page="P12">+ 添加计划</button>

      <!-- 卡片1 右侧拍立得（纯CSS白框 + 干净无框胶片风景照片 + S01格子胶带） -->
      <div style="position:absolute;left:242px;top:262px;width:110px;height:126px;background:#fdfbf7;padding:7px 7px 22px;border-radius:3px;box-shadow:0 3px 10px rgba(0,0,0,0.14);transform:rotate(4deg);z-index:18;">
        <img src="assets/photos/photo_forest.png" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:2px;" alt="森林小径" />
        <img src="assets/stickers_S/S01_tape_check_green.png" style="position:absolute;top:-9px;left:50%;width:64px;height:19px;transform:translateX(-50%) rotate(2deg);z-index:3;pointer-events:none;" alt="" />
      </div>

      <!-- 卡片2 近期安排 3 个槽位 -->
      ${plans.slice(0,3).map((p,i) => ({x:52+i*105,date:p.targetDate||'待定',title:p.title})).map((s) => `
        <div style="position:absolute;left:${s.x}px;top:458px;width:96px;height:66px;padding:7px;border-radius:8px;background:rgba(248,244,235,0.92);border:1px solid rgba(135,148,125,0.32);text-align:center;z-index:18;">
          <div style="font-size:10px;color:#4d6338;font-weight:800;">${esc(s.date)}</div>
          <div style="font-size:11px;font-weight:700;color:#2c3627;margin-top:4px;">${esc(s.title.slice(0,10))}</div>
        </div>
      `).join('')}

      <!-- 卡片3 未来的愿望信封卡 (S06) -->
      <div style="position:absolute;left:28px;top:552px;width:334px;height:208px;background:url('assets/stickers_S/S06_card_wish_envelope_bg.png') no-repeat center / 100% 100%;z-index:18;">
        <div style="position:absolute;left:70px;top:24px;font-size:13px;font-weight:800;color:#2c3627;">未来的愿望</div>
        <textarea readonly placeholder="在完整计划页添加愿望" style="position:absolute;left:24px;top:62px;width:228px;height:76px;border:none;background:transparent;resize:none;font-family:inherit;font-size:11px;line-height:1.5;color:#3d4936;outline:none;">${esc(plans[0]?.title||'')}</textarea>
      </div>
    `;
    return origBsuShell('B04_P16_future_plans_bg.png', innerHtml, renderTransparentNav5());
  }

  /* ---------- P17A: AI 关系顾问与健康检查总控 (B10) ---------- */
  function renderP17A() {
    const state = S().getState();
    const innerHtml = `
      <div class="rel-torn-paper-banner" style="top:96px;">
        <div class="rel-torn-title-zh">AI 关系顾问总控</div>
        <div class="rel-torn-title-en">AI Relationship Advisor</div>
      </div>

      <div class="rel-stage-body" style="top:186px;">
        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div>
              <div style="font-size:12px;font-weight:800;color:#2c3627;">1. AI 健康检查</div>
              <div style="font-size:10px;color:#5f6c56;margin-top:2px;">事件归因与 AI 分析尚未接通</div>
            </div>
            <div class="rel-bsu-toggle" data-action="run-health-check"></div>
          </div>
          <div style="margin-top:6px;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:10px;color:#74806b;">上次检查：${esc(state.lastHealthCheckDate || '尚未验证')}</span>
            <button class="rel-pill" style="font-size:10px;padding:2px 8px;" data-action="open-modal" data-modal="ModalB">立即执行健康检查 ▸</button>
          </div>
        </div>

        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div>
              <div style="font-size:12px;font-weight:800;color:#2c3627;">2. 手动锁定优先级护栏 (Manual Lock)</div>
              <div style="font-size:10px;color:#5f6c56;margin-top:2px;">手动锁定的关系边会保存；自动建议尚未接通</div>
            </div>
            <div class="rel-bsu-toggle ${state.edges.some(e=>e.manualLocked)?'on':''}"></div>
          </div>
        </div>

        <div class="rel-bsu-card" style="padding:9px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div>
              <div style="font-size:12px;font-weight:800;color:#2c3627;">3. X 社交公共评论防顶替 &amp; 私密笔记隔离</div>
              <div style="font-size:10px;color:#5f6c56;margin-top:2px;">当前页面不对外发布私密记录；跨模块评论需另行实测</div>
            </div>
            <div class="rel-bsu-toggle"></div>
          </div>
          <div style="margin-top:6px;display:flex;justify-content:flex-end;">
            <button class="rel-pill" style="font-size:10px;padding:2px 8px;" data-action="nav-page" data-page="P17B">查看 AI 关系分析 P17B ▸</button>
          </div>
        </div>

        <div class="rel-bsu-card" style="padding:8px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;">
            <span style="font-weight:800;color:#3d522c;">跨模块联通仍需逐项验证</span>
            <button class="rel-pill" style="font-size:10px;padding:2px 8px;" data-action="run-bridge-audit">重新自检</button>
          </div>
        </div>
      </div>
    `;
    return origBsuShell('B10_P20_network_settings_bg.png', innerHtml, renderTransparentNav4());
  }

  /* ---------- P17B: AI 关系分析 (严格对齐 B06_P17B_ai_analysis_bg.png 原版抹茶图精确坐标) ---------- */
  function renderP17B() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const analysis=UIState.analysis;
    const current=analysis&&analysis.from===aId&&analysis.to===bId&&analysis.ownerUid===global.__REL_REAL_SNAPSHOT__?.uid;
    const message=UIState.analysisLoading?'正在核对已保存的双人资料并生成分析…':UIState.analysisError||(
      current?`${analysis.summary}\n建议：${analysis.suggestion}`:`${a.name}与${b.name}尚无经核对的 AI 分析结果。请选择生成。`);

    const innerHtml = `
      <!-- 补齐第3个维度 Tab「趋势预测」并挂载4个Tab热区 (y: 266px) -->
      <div style="position:absolute;left:206px;top:266px;width:84px;height:34px;display:flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:700;color:#3d4a35;z-index:18;cursor:pointer;">
        趋势预测
      </div>

      <!-- 分析结论右侧透明留白区文本 (left: 168px; top: 360px; width: 192px; height: 82px;) -->
      <div style="position:absolute;left:168px;top:360px;width:192px;height:82px;font-size:11.5px;line-height:1.52;color:#374330;z-index:18;overflow-y:auto;">
        ${esc(message)}
      </div>
      <button class="rel-pill" style="position:absolute;left:210px;top:446px;z-index:20;font-size:11px;" data-action="analyze-pair">${current?'重新分析':'生成关系分析'}</button>
      ${current?`<div style="position:absolute;left:168px;top:477px;width:192px;font-size:9px;z-index:18;color:#62705b;">更新于 ${esc(new Date(analysis.updatedAt).toLocaleString('zh-CN'))}</div>`:''}

      <!-- 中段「关系结构图」左侧双人居中头像 + 双向箭头 (left: 28 / 130, top: 506px) -->
      <div style="position:absolute;left:28px;top:506px;width:66px;text-align:center;z-index:18;">
        <div class="rel-bsu-avatar-ring" style="width:66px;height:66px;">${avatarInnerHtml(a, 66)}</div>
        <div style="font-size:11px;font-weight:800;color:#2c3627;margin-top:4px;">${esc(a.name)}</div>
      </div>
      <div style="position:absolute;left:100px;top:528px;width:26px;text-align:center;font-size:18px;font-weight:800;color:#4d6338;z-index:18;">⇄</div>
      <div style="position:absolute;left:130px;top:506px;width:66px;text-align:center;z-index:18;">
        <div class="rel-bsu-avatar-ring" style="width:66px;height:66px;">${avatarInnerHtml(b, 66)}</div>
        <div style="font-size:11px;font-weight:800;color:#2c3627;margin-top:4px;">${esc(b.name)}</div>
      </div>
    `;
    return origBsuShell('B06_P17B_ai_analysis_bg.png', innerHtml, renderTransparentNav4());
  }

  /* ---------- P18A: 关系网分域归属管理台 (严格对齐 B07 原图精确坐标) ---------- */
  function renderP18A() {
    const innerHtml = `
      <!-- 撕边横幅补齐英文副标题 Network Management (left: 116, top: 232) -->
      <div style="position:absolute;left:116px;top:232px;width:192px;height:20px;text-align:center;font-family:Georgia,serif;font-style:italic;font-size:12px;color:#4a5844;z-index:18;">
        Network Management
      </div>

      <!-- 4 张路由卡片透明热区 -->
      ${[
        { top: 272, page: 'P01' },
        { top: 354, page: 'P18B' },
        { top: 436, page: 'P19' },
        { top: 518, page: 'P20' }
      ].map((r) => `<div style="position:absolute;left:18px;top:${r.top}px;width:354px;height:72px;z-index:20;cursor:pointer;" data-action="nav-page" data-page="${r.page}"></div>`).join('')}
    `;
    return origBsuShell('B07_P18A_network_management_bg.png', innerHtml, renderTransparentNav4());
  }

  /* ---------- P18B: 选择人物六宫格 (严格对齐 B05_P17A_choose_character_bg.png 精确坐标 + S10选中对勾) ---------- */
  function renderP18B() {
    const state = S().getState();
    const nodes = state.nodes.slice(0, 6);

    const innerHtml = `
      <!-- 3×2 动态角色拍立得网格 (left: 26, top: 338, width: 344, height: 344) -->
      <div style="position:absolute;left:26px;top:338px;width:344px;height:344px;z-index:18;display:grid;grid-template-columns:repeat(3,106px);gap:12px;align-content:start;">
        ${nodes.map((n) => {
          const isSelected = n.id === UIState.selectedNodeId;
          return `
            <div style="position:relative;width:106px;height:158px;background:#fdfbf7;padding:7px 7px 10px;border-radius:4px;box-shadow:0 3px 10px rgba(0,0,0,0.14);cursor:pointer;border:${isSelected ? '2px solid #4d6338' : '1px solid rgba(135,148,125,0.3)'};"
              data-action="select-pair-and-go" data-target="${n.id}" data-page="P04">
              <img src="${esc(S().resolvePersonAvatar(n).url)}" alt="${esc(n.name)}"
                style="width:92px;height:112px;object-fit:cover;object-position:center top;border-radius:2px;display:block;" />
              <div style="margin-top:6px;text-align:center;font-size:13px;font-weight:800;color:#2c3627;">${esc(n.name)}</div>
              ${isSelected ? `<img src="assets/stickers_S/S10_badge_check_selected.png" style="position:absolute;top:-5px;right:-5px;width:28px;height:28px;z-index:3;pointer-events:none;" alt="选中" />` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <!-- 底部「进入关系网 →」按钮热区 (left: 96, top: 698, width: 198, height: 46) -->
      <div style="position:absolute;left:96px;top:698px;width:198px;height:46px;z-index:22;cursor:pointer;" data-action="nav-page" data-page="P02"></div>
    `;
    return origBsuShell('B05_P17A_choose_character_bg.png', innerHtml, renderTransparentNav4());
  }

  /* ---------- P19: 关系事件编辑 & 待入网候选池入口 (严格对齐 B09_P19_edit_event_bg.png 精确坐标) ---------- */
  function renderP19() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const editing=(S().getState().timelineEvents||[]).find(e=>e.id===UIState.editingEventId&&String(e.id).startsWith('event:'));

    const innerHtml = `
      <!-- 1. 事件标题输入框 -->
      <input id="relEventTitle" type="text" class="rel-input" placeholder="事件标题" value="${esc(editing?.title||'')}" style="position:absolute;left:32px;top:306px;width:326px;height:30px;padding:0 10px;font-size:12px;background:rgba(255,253,248,0.88);z-index:18;" />

      <!-- 2. 关联人物横向圆头像列表 (54x54 居中男女头像) -->
      <div style="position:absolute;left:42px;top:368px;width:310px;height:70px;background:#f4efe2;padding:0 6px;display:flex;align-items:center;gap:14px;z-index:18;">
        <div class="rel-bsu-avatar-ring" style="width:54px;height:54px;">${avatarInnerHtml(a, 54)}</div>
        <div class="rel-bsu-avatar-ring" style="width:54px;height:54px;">${avatarInnerHtml(b, 54)}</div>
        <div style="width:48px;height:48px;border-radius:50%;border:1.5px dashed #7e8a75;display:flex;align-items:center;justify-content:center;font-size:11px;color:#586550;cursor:pointer;" data-action="nav-page" data-page="P18B">+ 添加</div>
      </div>

      <!-- 3. 事件时间 -->
      <input id="relEventDate" type="datetime-local" class="rel-input" value="${esc(editing?.date||'')}" style="position:absolute;left:166px;top:460px;width:184px;height:28px;padding:0 8px;font-size:11.5px;background:rgba(255,253,248,0.88);z-index:18;" />

      <!-- 4. 事件类型 6 选 1 胶囊 -->
      <div style="position:absolute;left:30px;top:514px;width:330px;height:56px;background:#f4efe2;padding:4px;display:flex;flex-wrap:wrap;gap:5px;align-content:center;z-index:18;">
        <select id="relEventType" aria-label="事件类型" class="rel-input" style="width:100%;height:42px;background:#fffaf2;z-index:20;">
          ${['初次相遇', '重要转折', '共同经历', '冲突事件', '和解修复', '其他'].map(t=>`<option ${editing?.type===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>

      <!-- 5. 事件描述 + 右上角 S07 金属回形针 -->
      <textarea id="relEventDescription" class="rel-textarea" placeholder="写下真实发生的事情" style="position:absolute;left:32px;top:604px;width:324px;height:54px;padding:6px 10px;font-size:11px;background:rgba(255,253,248,0.88);z-index:18;">${esc(editing?.summary||'')}</textarea>
      <img src="assets/stickers_S/S07_clip_metal_silver.png" style="position:absolute;left:334px;top:574px;width:32px;height:54px;transform:rotate(28deg);z-index:22;pointer-events:none;" alt="" />

      <!-- 6. 添加回忆照片上传区 (独立干净胶片照片) -->
      <div style="position:absolute;left:30px;top:688px;width:214px;height:58px;background:#f4efe2;padding:2px;display:flex;align-items:center;gap:8px;z-index:18;">
        <input id="relEventPhoto" type="file" accept="image/png,image/jpeg,image/webp" aria-label="选择事件照片" style="width:190px;font-size:10px;" />
      </div>
      ${editing?.photo?'<div style="position:absolute;left:30px;top:744px;font-size:10px;color:#4d6338;z-index:19;">已有照片；不选新照片则保留</div>':''}

      <!-- 底部按钮与右下角 S08 拍立得相机 -->
      <button class="rel-pill" style="position:absolute;left:24px;top:762px;width:100px;height:38px;justify-content:center;z-index:20;" data-action="go-back">取消</button>
      <button class="rel-bsu-pill-btn" data-action="save-event" style="position:absolute;left:138px;top:762px;width:136px;height:38px;z-index:20;">${editing?'保存修改':'保存事件'}</button>
      <img src="assets/stickers_S/S08_deco_polaroid_camera.png" style="position:absolute;left:248px;top:698px;width:132px;height:122px;z-index:22;pointer-events:none;" alt="" />
    `;
    return origBsuShell('B09_P19_edit_event_bg.png', innerHtml, '');
  }

  /* ---------- P20: 关系网设置 (严格对齐 B10_P20_network_settings_bg.png 精确坐标) ---------- */
  function renderP20() {
    const innerHtml = `
      <!-- 1. 云端同步行 (补齐无痕擦除错字位置) -->
      <div style="position:absolute;left:84px;top:350px;width:216px;height:34px;z-index:18;">
        <div style="font-size:13.5px;font-weight:800;color:#2f3a2b;">云端同步</div>
        <div style="font-size:10.5px;color:#6b7565;">在多设备间同步关系数据（暂未开放）</div>
      </div>
      <div class="rel-bsu-toggle" style="position:absolute;left:310px;top:354px;opacity:0.55;z-index:18;" title="暂未开放"></div>

      <!-- 2. 本地备份行 (修正「生系网」错字) -->
      <div style="position:absolute;left:84px;top:384px;width:250px;height:34px;z-index:18;cursor:pointer;" data-action="export-snapshot">
        <div style="font-size:13.5px;font-weight:800;color:#2f3a2b;">本地备份</div>
        <div style="font-size:10.5px;color:#6b7565;">导出关系网数据到本地 JSON 快照</div>
      </div>

      <!-- 3. 敏感信息保护开关 -->
      <div class="rel-bsu-toggle on" style="position:absolute;left:312px;top:489px;z-index:18;"></div>
      <!-- 清理缓存与关于版本透明交互热区 -->
      <div style="position:absolute;left:32px;top:626px;width:326px;height:32px;z-index:18;cursor:pointer;" title="清理临时缓存"></div>
      <div style="position:absolute;left:32px;top:660px;width:326px;height:28px;z-index:18;cursor:pointer;" title="当前版本 v6.8.3"></div>
    `;
    return origBsuShell('B10_P20_network_settings_bg.png', innerHtml, renderTransparentNav4());
  }

  /* ==================== 5. 三个核心弹层渲染 (ModalA / ModalB / ModalC) ==================== */

  /* ---------- ModalA: 编辑关系边全屏手账页 (B09，复刻 34916.jpg 第 8 屏) ---------- */
  function renderModalA() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || { title: '认识', category: 'stranger', affinity: 0, summary: '' };

    return `
      <div class="rel-modal-mask" style="background:rgba(25,32,22,0.52);padding:0;">
        <div class="rel-bsu-stage" style="background-image:url('assets/backgrounds_B/B08_P18B_edit_relationship_bg.png');">
          ${renderBsuTopbar()}
          <!-- 撕边标题：编辑关系边 -->
          <div class="rel-torn-paper-banner" style="top:102px;left:58px;width:190px;">
            <div class="rel-torn-title-zh" style="font-size:17px;">编辑关系边</div>
            <div class="rel-torn-title-en">Edit Relationship Edge</div>
          </div>

          <!-- 双人肖像对视卡 -->
          <div class="rel-bsu-card" style="position:absolute;left:34px;top:192px;width:322px;padding:10px 14px;z-index:20;">
            <div style="display:flex;align-items:center;justify-content:space-around;">
              <div style="text-align:center;">
                <div class="rel-bsu-avatar-ring" style="width:52px;height:52px;margin:0 auto;">${avatarInnerHtml(a, 52)}</div>
                <div style="font-size:12px;font-weight:800;margin-top:4px;">${esc(a.name)}</div>
              </div>
              <div style="font-size:18px;font-weight:800;color:#4d6338;">━━▸</div>
              <div style="text-align:center;">
                <div class="rel-bsu-avatar-ring" style="width:52px;height:52px;margin:0 auto;">${avatarInnerHtml(b, 52)}</div>
                <div style="font-size:12px;font-weight:800;margin-top:4px;">${esc(b.name)}</div>
              </div>
            </div>
          </div>

          <!-- 表单主体 -->
          <div class="rel-bsu-card" style="position:absolute;left:34px;top:308px;width:322px;padding:12px 14px;z-index:20;display:flex;flex-direction:column;gap:9px;">
            <div>
              <div style="font-size:11px;font-weight:700;color:#4e5c45;margin-bottom:4px;">1. 圈层归属 (四色系统)</div>
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
                ${['family', 'friend', 'colleague', 'stranger']
                  .map(
                    (c) => `
                    <button class="rel-pill ${ab.category === c ? 'active' : ''}" style="justify-content:center;font-size:10.5px;padding:4px;" data-action="modal-a-cat" data-cat="${c}">
                      ${catLabel(c)}
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <div>
              <div style="font-size:11px;font-weight:700;color:#4e5c45;margin-bottom:4px;">2. 专属关系称谓</div>
              <input type="text" class="rel-input" id="modalATitleInput" value="${esc(ab.title)}" style="padding:6px 10px;font-size:12px;" />
            </div>

            <div>
              <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:#4e5c45;">
                <span>3. 亲密度刻度 (0–100，支持 0.5)</span>
                <strong id="modalAAffLabel" style="color:#4d6338;">${S().normalizeAffinity(ab.affinity)}%</strong>
              </div>
              <input type="range" min="0" max="100" step="0.5" value="${S().normalizeAffinity(ab.affinity)}" id="modalAAffInput" style="width:100%;accent-color:#4d6338;margin-top:4px;" />
            </div>

            <div>
              <div style="font-size:11px;font-weight:700;color:#4e5c45;margin-bottom:4px;">4. 主观关系注解</div>
              <textarea class="rel-textarea" id="modalASummaryInput" style="min-height:54px;padding:6px 10px;font-size:11px;">${esc(ab.summary)}</textarea>
            </div>

            <div style="display:flex;gap:8px;margin-top:4px;">
              <button class="rel-pill" style="flex:1;justify-content:center;padding:8px;" data-action="close-modal">取消返回</button>
              <button class="rel-bsu-pill-btn" style="flex:1.4;padding:8px;" data-action="save-modal-a" data-from="${aId}" data-to="${bId}">保存关系边设定</button>
            </div>
          </div>

          ${renderBsuNav4('network')}
        </div>
      </div>
    `;
  }

  /* ---------- ModalB: 每日登录 AI 关系健康检查报告 ---------- */
  function renderModalB() {
    return '<div class="rel-modal-mask" data-action="close-modal"><div class="rel-bsu-card" style="width:min(90vw,350px);margin:30vh auto;padding:22px;position:relative;z-index:25"><h2>关系变化核对</h2><p>当前没有完成跨模块事件的自动归因与可撤销审计。需要以已经保存的事件为依据，不能凭样例给关系加分。</p><button class="rel-bsu-pill-btn" data-action="close-modal">返回</button></div></div>';
  }

  function renderModalSecret() {
    const [from,to]=ensurePair(),edge=S().getEdge(from,to),secret=edge?.secret||{};
    return `<div class="rel-modal-mask"><div class="rel-bsu-card" style="position:relative;z-index:25;width:min(90vw,350px);max-height:76vh;overflow:auto;margin:12vh auto;padding:18px;display:grid;gap:10px">
      <h2>当前视角的私密笔记</h2><label>公开标签（用逗号分开）<input class="rel-input" id="secretTags" value="${esc((secret.publicTags||[]).join('，'))}"></label>
      <label>私下感受<textarea class="rel-textarea" id="secretFeeling">${esc(secret.privateFeeling||'')}</textarea></label>
      <label>仅当前账号查看的笔记<textarea class="rel-textarea" id="secretNote">${esc(secret.hiddenNote||'')}</textarea></label>
      <p>私密内容不会加入公开分享卡；跨模块的实际生成内容仍需单独核验。</p>
      <button class="rel-bsu-pill-btn" data-action="save-secret" data-from="${from}" data-to="${to}">保存到当前账号</button><button class="rel-pill" data-action="close-modal">取消</button>
    </div></div>`;
  }

  function renderModalBoundary() {
    const [from,to]=ensurePair(),b=S().getEdge(from,to)?.boundaries||{};
    return `<div class="rel-modal-mask"><div class="rel-bsu-card" style="position:relative;z-index:25;width:min(90vw,350px);max-height:76vh;overflow:auto;margin:12vh auto;padding:18px;display:grid;gap:10px">
      <h2>相处边界</h2><label>相处基调<input class="rel-input" id="boundaryMode" value="${esc(b.mode||'')}"></label>
      <label>公开场合表现<input class="rel-input" id="boundaryPublic" value="${esc(b.publicAttitude||'')}"></label>
      <label>明确避开的事项（每行一项）<textarea class="rel-textarea" id="boundaryRed">${esc((b.redLines||[]).join('\n'))}</textarea></label>
      <label>舒适话题（每行一项）<textarea class="rel-textarea" id="boundarySafe">${esc((b.safeTopics||[]).join('\n'))}</textarea></label>
      <button class="rel-bsu-pill-btn" data-action="save-boundary" data-from="${from}" data-to="${to}">保存边界</button><button class="rel-pill" data-action="close-modal">取消</button>
    </div></div>`;
  }

  /* ---------- ModalC: 手账印章分享海报预览 (B10，复刻 34916.jpg 第 9 屏) ---------- */
  function renderModalC() {
    const [aId, bId] = ensurePair();
    const a = S().getNode(aId);
    const b = S().getNode(bId);
    const ab = S().getEdge(aId, bId) || { title: '暂无关系', affinity: 0 };

    return `
      <div class="rel-modal-mask" style="background:rgba(25,32,22,0.52);padding:0;">
        <div class="rel-bsu-stage" style="background-image:url('assets/backgrounds_B/B09_P19_edit_event_bg.png');">
          ${renderBsuTopbar()}

          <!-- 顶部撕边标题：关系手账分享卡 -->
          <div class="rel-torn-paper-banner" style="top:86px;left:64px;width:230px;">
            <div class="rel-torn-title-zh" style="font-size:17px;">手账印章分享卡</div>
            <div class="rel-torn-title-en">Relationship Share Sheet</div>
          </div>

          <!-- 海报主体卡 -->
          <div class="rel-bsu-card" style="position:absolute;left:34px;top:178px;width:322px;padding:12px 14px;z-index:20;display:flex;flex-direction:column;gap:9px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <div style="display:flex;align-items:center;gap:8px;">
                <div class="rel-bsu-avatar-ring" style="width:42px;height:42px;">${avatarInnerHtml(a, 42)}</div>
                <span style="font-weight:800;color:#4d6338;">⇄</span>
                <div class="rel-bsu-avatar-ring" style="width:42px;height:42px;">${avatarInnerHtml(b, 42)}</div>
                <div>
                  <div style="font-size:12.5px;font-weight:800;color:#2c3627;">${esc(a.name)} &amp; ${esc(b.name)}</div>
                  <div style="font-size:10px;color:#5f6c56;">羁绊称谓：${esc(ab.title)} · 亲密 ${S().normalizeAffinity(ab.affinity)}%</div>
                </div>
              </div>
              <img src="assets/stickers_S/S09_seal_wax_secret.png" alt="火漆章" style="width:34px;height:34px;object-fit:contain;" />
            </div>

            <div style="padding:8px 10px;border-radius:8px;background:rgba(246,243,234,0.9);font-size:10.5px;color:#495642;line-height:1.45;">
              “在月月小手机的泛黄纸页间，记录下属于我们的第 108 次心动回响。”
            </div>

            <div>
              <div style="font-size:10.5px;font-weight:700;color:#4e5c45;margin-bottom:5px;">选择分享范围（默认脱敏私密笔记）</div>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
                <button class="rel-pill active" style="justify-content:center;font-size:10px;padding:4px;">仅公开印象</button>
                <button class="rel-pill" style="justify-content:center;font-size:10px;padding:4px;">含共同回忆</button>
                <button class="rel-pill" style="justify-content:center;font-size:10px;padding:4px;">隐藏私密心事</button>
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;padding-top:6px;border-top:1px dashed rgba(135,148,125,0.3);">
              <div style="display:flex;gap:6px;align-items:center;">
                <img src="assets/photos/photo_camellia.png" style="width:38px;height:38px;object-fit:contain;" alt="贴纸1" />
                <img src="assets/photos/photo_forest.png" style="width:46px;height:34px;object-fit:contain;" alt="贴纸2" />
              </div>
              <div style="display:flex;gap:6px;">
                <button class="rel-pill" style="font-size:10.5px;padding:5px 10px;" data-action="close-modal">关闭</button>
                <button class="rel-bsu-pill-btn" disabled style="font-size:10.5px;padding:5px 12px;">长图导出待实现</button>
              </div>
            </div>
          </div>

          ${renderBsuNav4('me')}
        </div>
      </div>
    `;
  }

  /* ---------- 22 页全矩阵快速跳页抽屉 ---------- */
  function renderPageSwitcherModal() {
    const pages = Object.values(PAGE_META);
    return `
      <div class="rel-modal-mask" data-action="close-modal">
        <div class="rel-modal-sheet" style="max-width:366px;max-height:82vh;background:#fcfaf3;" onclick="event.stopPropagation()">
          <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:6px;border-bottom:1px solid rgba(135,148,125,0.3);">
            <span class="rel-modal-title" style="font-size:14.5px;">关系网 V4+ 全 22 页 &amp; 3 弹层速览</span>
            <button class="rel-pill" style="font-size:10px;padding:2px 8px;" data-action="close-modal">关闭 ✕</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px;overflow-y:auto;padding:4px 0;">
            ${pages
              .map(
                (p) => `
                <button class="rel-pill ${UIState.currentPage === p.id ? 'active' : ''}"
                  style="justify-content:flex-start;padding:5px 8px;font-size:10.5px;text-align:left;"
                  data-action="nav-page" data-page="${p.id}">
                  <strong style="margin-right:4px;">${p.code}</strong> ${esc(p.title.slice(0, 9))}
                </button>
              `
              )
              .join('')}
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding-top:6px;border-top:1px dashed rgba(135,148,125,0.3);">
            <button class="rel-bsu-pill-btn" style="padding:5px;font-size:10.5px;" data-action="open-modal" data-modal="ModalA">弹层A 编辑边</button>
            <button class="rel-bsu-pill-btn" style="padding:5px;font-size:10.5px;" data-action="open-modal" data-modal="ModalB">弹层B 健康检查</button>
            <button class="rel-bsu-pill-btn" style="padding:5px;font-size:10.5px;" data-action="open-modal" data-modal="ModalC">弹层C 分享卡</button>
          </div>
        </div>
      </div>
    `;
  }

  /* ==================== 6. 主挂载与事件路由 ==================== */

  function renderCurrentPageHtml() {
    if((S().getState().nodes||[]).length<2 && /^(P04|P05|P06|P07|P08|P09|P10|P11|P12|P13|P14|P15|P16|P17B|P19)$/.test(UIState.currentPage)){
      return bsuShell('B20_P10_impression_overview_bg.png',
        `${renderHeroBanner('先添加人物','Add a Character','双人页面需要至少两位人物')}<div class="rel-stage-body"><div class="rel-bsu-card" style="padding:18px;line-height:1.7">当前账号尚未有足够的人物档案。请先在小手机的人物档案中添加角色，再返回关系网。<br><button class="rel-pill" data-action="nav-page" data-page="P01">返回总览</button></div></div>`,renderBsuNav4('network'));
    }
    switch (UIState.currentPage) {
      case 'P01': return renderP01();
      case 'P02': return renderP02();
      case 'P03': return renderP03();
      case 'P04': return renderP04();
      case 'P05': return renderP05();
      case 'P06': return renderP06();
      case 'P07': return renderP07();
      case 'P08': return renderP08();
      case 'P09': return renderP09();
      case 'P10': return renderP10();
      case 'P11': return renderP11();
      case 'P12': return renderP12();
      case 'P13': return renderP13();
      case 'P14': return renderP14();
      case 'P15': return renderP15();
      case 'P16': return renderP16();
      case 'P17A': return renderP17A();
      case 'P17B': return renderP17B();
      case 'P18A': return renderP18A();
      case 'P18B': return renderP18B();
      case 'P19': return renderP19();
      case 'P20': return renderP20();
      default: return renderP01();
    }
  }

  function renderCurrentModalHtml() {
    if (!UIState.currentModal) return '';
    if (UIState.currentModal === 'ModalA') return renderModalA();
    if (UIState.currentModal === 'ModalB') return renderModalB();
    if (UIState.currentModal === 'ModalC') return renderModalC();
    if (UIState.currentModal === 'ModalSecret') return renderModalSecret();
    if (UIState.currentModal === 'ModalBoundary') return renderModalBoundary();
    if (UIState.currentModal === 'PageSwitcher') return renderPageSwitcherModal();
    return '';
  }

  function renderApp() {
    const root = document.getElementById('relmap-app-root');
    if (!root) return;
    root.innerHTML = `
      <div class="rel-page-container" data-current-page="${UIState.currentPage}">
        <div class="rel-main-viewport">
          ${renderCurrentPageHtml()}
          ${renderCurrentModalHtml()}
        </div>
        <div class="rel-toast" id="relToast"></div>
      </div>
    `;
    bindInteractiveSliderListeners();
  }

  function showToast(msg) {
    const el = document.getElementById('relToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(UIState.toastTimer);
    UIState.toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 2000);
  }

  function bindInteractiveSliderListeners() {
    const abRange = document.getElementById('p05AbAffRange');
    const abVal = document.getElementById('p05AbAffVal');
    if (abRange && abVal) {
      abRange.addEventListener('input', () => {
        abVal.textContent = `${abRange.value}%`;
      });
    }
    const baRange = document.getElementById('p05BaAffRange');
    const baVal = document.getElementById('p05BaAffVal');
    if (baRange && baVal) {
      baRange.addEventListener('input', () => {
        baVal.textContent = `${baRange.value}%`;
      });
    }
    const maRange = document.getElementById('modalAAffInput');
    const maLabel = document.getElementById('modalAAffLabel');
    if (maRange && maLabel) {
      maRange.addEventListener('input', () => {
        maLabel.textContent = `${maRange.value}%`;
      });
    }
  }

  async function refreshPairAnalysis(force) {
    if((S().getState().nodes||[]).length<2)return;
    const token=++UIState.analysisRequest,uid=global.__REL_REAL_SNAPSHOT__?.uid;
    const [from,to]=ensurePair();
    UIState.analysisLoading=true;UIState.analysisError='';renderApp();
    try {
      const result=await global.parent.RelmapFullAdapter.analyzePair(uid,from,to,force);
      if(token!==UIState.analysisRequest||global.__REL_REAL_SNAPSHOT__?.uid!==uid)return;
      UIState.analysis=result;
    } catch(error) {
      if(token!==UIState.analysisRequest)return;
      UIState.analysisError='分析未完成：'+(error?.message||error);
    } finally {
      if(token===UIState.analysisRequest){UIState.analysisLoading=false;if(UIState.currentPage==='P17B')renderApp();}
    }
  }

  async function handleActionClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');

    try { switch (action) {
      case 'nav-page': {
        const targetPage = btn.getAttribute('data-page');
        if (targetPage && PAGE_META[targetPage]) {
          if(targetPage==='P19')UIState.editingEventId=null;
          UIState.currentModal = null;
          if (UIState.currentPage !== targetPage) {
            UIState.historyStack.push(targetPage);
          }
          UIState.currentPage = targetPage;
          renderApp();
          if(targetPage==='P17B')void refreshPairAnalysis(false);
        }
        break;
      }
      case 'analyze-pair': {
        if(!UIState.analysisLoading)void refreshPairAnalysis(true);
        break;
      }
      case 'edit-event': {
        const id=btn.getAttribute('data-id');
        const ev=(S().getState().timelineEvents||[]).find(x=>x.id===id&&String(x.id).startsWith('event:'));
        if(!ev)throw Error('事件已经失效');
        UIState.editingEventId=id;UIState.currentPage='P19';UIState.historyStack.push('P19');renderApp();
        break;
      }
      case 'delete-event': {
        const id=btn.getAttribute('data-id');
        if(!global.confirm('确定删除这条手动事件吗？删除后无法恢复。'))break;
        const uid=global.__REL_REAL_SNAPSHOT__?.uid;
        await global.parent.RelmapFullAdapter.deleteEvent(uid,id);
        const fresh=await global.parent.RelmapFullAdapter.snapshot();
        if(fresh.uid!==uid)throw Error('账号已切换');
        const live=S().getState();live.timelineEvents=fresh.ui.timelineEvents;live.memories=fresh.ui.memories;
        renderApp();showToast('事件已删除');break;
      }
      case 'go-back': {
        if (UIState.currentModal) {
          UIState.currentModal = null;
          renderApp();
          return;
        }
        if (UIState.historyStack.length > 1) {
          UIState.historyStack.pop();
          UIState.currentPage = UIState.historyStack[UIState.historyStack.length - 1] || 'P01';
        } else {
          global.parent.closeRelationshipV4?.();
          return;
        }
        renderApp();
        break;
      }
      case 'open-page-switcher': {
        UIState.currentModal = 'PageSwitcher';
        renderApp();
        break;
      }
      case 'open-modal': {
        UIState.currentModal = btn.getAttribute('data-modal');
        renderApp();
        break;
      }
      case 'close-modal': {
        UIState.currentModal = null;
        renderApp();
        break;
      }
      case 'filter-category': {
        UIState.selectedCategory = btn.getAttribute('data-cat') || 'all';
        renderApp();
        break;
      }
      case 'cycle-perspective': {
        const state = S().getState();
        const idx = state.nodes.findIndex((n) => n.id === state.perspectiveId);
        const next = state.nodes[(idx + 1) % state.nodes.length];
        if (next) {
          S().setPerspective(next.id);
          ensurePair();
          renderApp();
          showToast(`已切换主视角为：${next.name}`);
        }
        break;
      }
      case 'set-perspective': {
        const nodeId = btn.getAttribute('data-node-id');
        if (nodeId) {
          S().setPerspective(nodeId);
          ensurePair();
          renderApp();
          showToast('中心视角已更新');
        }
        break;
      }
      case 'select-pair-and-go': {
        const targetId = btn.getAttribute('data-target');
        const page = btn.getAttribute('data-page') || 'P04';
        const state = S().getState();
        if (targetId && targetId !== state.perspectiveId) {
          UIState.selectedPair = [state.perspectiveId, targetId];
          UIState.selectedNodeId = targetId;
        }
        UIState.currentModal = null;
        UIState.currentPage = page;
        UIState.historyStack.push(page);
        renderApp();
        break;
      }
      case 'cycle-target-person': {
        const state = S().getState();
        const others = state.nodes.filter((n) => n.id !== state.perspectiveId);
        const curIdx = others.findIndex((n) => n.id === UIState.selectedPair[1]);
        const next = others[(curIdx + 1) % others.length];
        if (next) {
          UIState.selectedPair = [state.perspectiveId, next.id];
          UIState.selectedNodeId = next.id;
          renderApp();
          showToast(`已切换关联对象为：${next.name}`);
        }
        break;
      }
      case 'toggle-edge-lock': {
        const from = btn.getAttribute('data-from');
        const to = btn.getAttribute('data-to');
        const edge = S().getEdge(from, to);
        if (edge) {
          const nextLock = !edge.manualLocked;
          await S().upsertEdge(from, to, { manualLocked: nextLock });
          renderApp();
          showToast(nextLock ? '已开启手动覆写锁' : '已解除手动锁定');
        }
        break;
      }
      case 'save-p05-edges': {
        const aId = btn.getAttribute('data-a');
        const bId = btn.getAttribute('data-b');
        const abTitle = document.getElementById('p05AbTitle')?.value.trim() || '';
        const abCat = document.getElementById('p05AbCat')?.value || 'friend';
        const abAff = Number(document.getElementById('p05AbAffRange')?.value);
        const baTitle = document.getElementById('p05BaTitle')?.value.trim() || '';
        const baAff = Number(document.getElementById('p05BaAffRange')?.value);

        await S().upsertPair([
          {from:aId,to:bId,patch:{title:abTitle,category:abCat,affinity:abAff}},
          {from:bId,to:aId,patch:{title:baTitle,affinity:baAff}}
        ]);
        renderApp();
        showToast('双向维度已独立保存');
        break;
      }
      case 'modal-a-cat': {
        const [aId, bId] = ensurePair();
        const cat = btn.getAttribute('data-cat');
        await S().upsertEdge(aId, bId, { category: cat });
        renderApp();
        break;
      }
      case 'save-modal-a': {
        const from = btn.getAttribute('data-from');
        const to = btn.getAttribute('data-to');
        const title = document.getElementById('modalATitleInput')?.value.trim() || '';
        const aff = Number(document.getElementById('modalAAffInput')?.value);
        const summary = document.getElementById('modalASummaryInput')?.value || '';
        await S().upsertEdge(from, to, { title, affinity: aff, summary, manualLocked: true });
        UIState.currentModal = null;
        renderApp();
        showToast('关系边已保存并锁定保护');
        break;
      }
      case 'save-secret': {
        const get=id=>document.getElementById(id)?.value||'';
        const tags=get('secretTags').split(/[,，]/).map(x=>x.trim()).filter(Boolean);
        await S().upsertEdge(btn.getAttribute('data-from'),btn.getAttribute('data-to'),{
          publicTags:tags,privateFeeling:get('secretFeeling'),hiddenNote:get('secretNote')
        });
        UIState.currentModal=null;renderApp();showToast('私密笔记已保存');break;
      }
      case 'save-boundary': {
        const get=id=>document.getElementById(id)?.value||'';
        await S().upsertEdge(btn.getAttribute('data-from'),btn.getAttribute('data-to'),{
          mode:get('boundaryMode'),publicAttitude:get('boundaryPublic'),
          redLines:get('boundaryRed').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),
          safeTopics:get('boundarySafe').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
        });
        UIState.currentModal=null;renderApp();showToast('相处边界已保存');break;
      }
      case 'apply-health-check': {
        UIState.currentModal = null;
        renderApp();
        showToast('没有可归档的真实建议');
        break;
      }
      case 'confirm-share-card': {
        UIState.currentModal = null;
        renderApp();
        showToast('长图导出尚未实现');
        break;
      }
      case 'approve-candidate': {
        const candId = btn.getAttribute('data-cand-id');
        if (S().approveCandidate) {
          S().approveCandidate(candId);
        }
        renderApp();
        showToast('已批准入网并自动分配性别默认头像');
        break;
      }
      case 'reject-candidate': {
        const candId = btn.getAttribute('data-cand-id');
        if (S().rejectCandidate) {
          S().rejectCandidate(candId);
        }
        renderApp();
        showToast('已忽略该临时候选人');
        break;
      }
      case 'run-bridge-audit': {
        showToast('跨模块联通尚未完成逐项实测');
        break;
      }

      case 'apply-search': {
        const inp = document.getElementById('relSearchInput');
        UIState.searchKeyword = inp ? inp.value : '';
        renderApp();
        showToast(UIState.searchKeyword ? `已按「${UIState.searchKeyword}」筛选` : '已显示全部人物');
        break;
      }
      case 'filter-memory': {
        UIState.activeMemoryFilter = btn.getAttribute('data-filter') || 'all';
        renderApp();
        break;
      }
      case 'accept-ai-suggestion': {
        const from = btn.getAttribute('data-from');
        const to = btn.getAttribute('data-to');
        const edge = S().getEdge(from, to);
        if (edge) {
          await S().upsertEdge(from, to, {
            title: edge.aiSuggestedTitle || edge.title,
            affinity: edge.aiSuggestedAffinity ?? edge.affinity,
            manualLocked: false
          });
          renderApp();
          showToast('已采纳 AI 推演建议并同步图谱');
        }
        break;
      }
      case 'keep-manual-override': {
        const [aId, bId] = ensurePair();
        await S().upsertEdge(aId, bId, { manualLocked: true });
        renderApp();
        showToast('已保留您的手动锁定设定');
        break;
      }
      case 'toggle-plan-status': {
        const planId = btn.getAttribute('data-plan-id');
        const state = S().getState();
        const plan = (state.plans || []).find((p) => p.id === planId);
        if (plan) {
          const next=state.plans.map(p=>p.id===planId?{...p,status:p.status==='done'?'in_progress':'done',progress:p.status==='done'?0:100}:p);
          state.plans=await global.parent.RelmapFullAdapter.savePlans(global.__REL_REAL_SNAPSHOT__.uid,next);
          renderApp();
          showToast(`约定「${plan.title}」状态已更新`);
        }
        break;
      }
      case 'add-new-plan': {
        const inp = document.getElementById('newPlanTitleInput');
        const title = inp ? inp.value.trim() : '';
        if (!title) {
          showToast('请先输入约定内容');
          break;
        }
        const state = S().getState();
        state.plans = state.plans || [];
        const nextPlan={
          id: 'pl_' + Date.now(),
          from:UIState.selectedPair[0],to:UIState.selectedPair[1],
          title,
          targetDate: '',
          status: 'in_progress',
          progress: 0,
          note: ''
        };
        state.plans=await global.parent.RelmapFullAdapter.savePlans(global.__REL_REAL_SNAPSHOT__.uid,[nextPlan,...state.plans]);
        renderApp();
        showToast('已添加新约定并保存');
        break;
      }
      case 'save-event': {
        const [from,to]=ensurePair(),get=id=>document.getElementById(id)?.value||'';
        const old=(S().getState().timelineEvents||[]).find(x=>x.id===UIState.editingEventId);
        let photo=old?.photo||'';const file=document.getElementById('relEventPhoto')?.files?.[0];
        if(file){
          if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8e6)throw Error('请选择 8MB 以内的照片');
          const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas'),scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
          canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
          canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
          photo=canvas.toDataURL('image/jpeg',.72);
          if(photo.length>350000)throw Error('照片压缩后仍过大，请换一张');
        }
        await global.parent.RelmapFullAdapter.saveEvent(global.__REL_REAL_SNAPSHOT__.uid,{
          id:UIState.editingEventId,
          from:old?.from||S().getNode(from)?.refId,to:old?.to||S().getNode(to)?.refId,
          title:get('relEventTitle'),date:get('relEventDate'),type:get('relEventType'),summary:get('relEventDescription'),photo
        });
        const refreshed=await global.parent.RelmapFullAdapter.snapshot();
        const live=S().getState();live.timelineEvents=refreshed.ui.timelineEvents;live.memories=refreshed.ui.memories;
        UIState.editingEventId=null;UIState.currentPage='P11';UIState.historyStack.push('P11');renderApp();showToast('事件已保存到当前账号');
        break;
      }
      case 'run-health-check': {
        UIState.currentModal = 'ModalB';
        renderApp();
        break;
      }
      case 'export-snapshot': {
        const dataStr = JSON.stringify(await global.parent.RelmapFullAdapter.snapshot(), null, 2);
        const blob=new Blob([dataStr],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
        a.href=url;a.download='relmap-v4-snapshot.json';document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),10000);
        showToast('已开始下载当前账号关系数据');
        break;
      }

      default:
        break;
    }} catch (error) { showToast('操作未保存：'+(error?.message||error)); }
  }

  /* ==================== 7. 对外暴露 API ==================== */
  const RelMapApp = {
    init(containerId = 'relmap-app-root') {
      let root = document.getElementById(containerId);
      if (!root) {
        root = document.createElement('div');
        root.id = containerId;
        document.body.appendChild(root);
      }
      const live = S().getState();
      UIState.selectedPair = [live.perspectiveId, live.nodes.find(n => n.id !== live.perspectiveId)?.id || ''];
      UIState.selectedNodeId = UIState.selectedPair[1];
      UIState.editingEdge = {from:UIState.selectedPair[0],to:UIState.selectedPair[1]};
      document.removeEventListener('click', handleActionClick);
      document.addEventListener('click', handleActionClick);
      if (B() && B().installHostHooks) {
        B().installHostHooks();
      }
      renderApp();
      return this;
    },
    goToPage(pageId) {
      if (PAGE_META[pageId]) {
        if(pageId==='P19')UIState.editingEventId=null;
        UIState.currentModal = null;
        UIState.currentPage = pageId;
        renderApp();
        if(pageId==='P17B')void refreshPairAnalysis(false);
      }
    },
    openModal(modalId) {
      UIState.currentModal = modalId;
      renderApp();
    },
    closeModal() {
      UIState.currentModal = null;
      renderApp();
    },
    getPageList() {
      return Object.keys(PAGE_META);
    },
    getUIState() {
      return UIState;
    },
    renderApp
  };

  global.RelMapApp = RelMapApp;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => RelMapApp.init());
    } else {
      RelMapApp.init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
