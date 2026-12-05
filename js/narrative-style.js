/* Shared literary direction for long-form scenes. Only the selected profile is injected. */
(function () {
  'use strict';
  const profiles = [
    {id:'sensory',name:'细腻拉扯',tag:'近景 · 留白 · 试探',color:'#a56a73',description:'贴近细小的停顿、距离和触感，让关系在动作中缓慢变化。',rules:'用具体的温度、声音、衣料触感与停顿呈现关系变化。动作有过程，情绪强弱随人物和场景变化。对白自然，避免油腻的审视、强制亲近和机械堆砌身体反应。保持人物边界，不代写用户的感受或同意。',sample:'他把杯子推近，杯底擦过木纹，发出一声轻响。\n\n“还热。”\n\n你的手停在杯沿。他已经松开手，却把桌角那盏灯往你这边挪了些。'},
    {id:'mint',name:'薄荷·自然日常',tag:'人物 · 松弛 · 自主',color:'#517e72',description:'普通生活也有分量。人物保有自己的判断，允许沉默、笨拙和自然的分歧。',rules:'以自然可信的日常因果推进。人物有独立生活、喜好和判断，反应遵循关系与已知信息。允许普通互动和沉默，不强行浪漫化每个动作，不替用户发言、做决定或解释沉默。以清楚的动作与口语对白承接现场。',sample:'雨还没停，他收了阳台上的衣服，给你留出窗边那张椅子。\n\n“饭要晚十分钟。你先坐，我把锅洗了。”\n\n水龙头开得很小。他忽然回头，问你今天是不是又忘了带伞。'},
    {id:'cinema',name:'留白·电影切片',tag:'镜头 · 动词 · 克制',color:'#657587',description:'以光线、物件和动作传递情绪，用有意义的停顿代替说明。',rules:'采用电影特写的观察方式，优先精准动词与可观察细节。让物件的变化、空间和停顿承担情绪，减少解释性心理旁白、套路比喻和概念化总结。句子有节奏，留白保持完整语义。',sample:'门开了一条缝。\n\n他手里的车票已经对折，折痕压过目的地。他把票放上桌，指尖在边缘停了一下。\n\n“明早走。”\n\n窗外的车灯划过墙面，水壶响了。谁也没去关。'},
    {id:'mist',name:'霜骨·雾中暖意',tag:'水汽 · 通感 · 绵密',color:'#827a98',description:'潮润细密的感官层次，冷意中藏着暖，镜头近远交替。',rules:'描写有温度、湿度与声音层次，选择有叙事意义的感官。用动作和物件呈现情绪，长短句交替，段首灵活，镜头移动有目的。对白贴合人物，旁白不评判、不翻译潜台词。通感须准确，避免反复同一意象或总结性收尾。',sample:'窗上的水汽薄了一层，街灯从玻璃深处透进来，落在他半湿的袖口。热茶搁在你手边，杯口的暖先碰到手背。\n\n他拧干毛巾，铺在椅背上。\n\n“再坐一会儿。”\n\n雨声填进这句话留下的空隙。'},
    {id:'baimiao',name:'白描·舒展呼吸',tag:'实物 · 空行 · 推进',color:'#957952',description:'清楚写下具体的事，让长短段落随动作、人物和对白自然换气。',rules:'使用清晰质朴的白描，物件材质符合世界观。每一轮有真实的新变化，不反复日常动作凑字数。叙事主体、感官焦点和说话者变化时自然空行。长段后留短段，对白独立，避免碎诗式断句、解释性转折和哲理总结。',sample:'他蹲下拧紧椅脚的螺丝。木头裂了一道新缝，昨天垫进去的纸已经压平。\n\n你递来胶水。\n\n“这个要等一晚。”他擦掉指头上的木屑，把椅子搬到墙边，“今晚坐我的。”'},
    {id:'patina',name:'锈金·长句回响',tag:'长句 · 记忆 · 内在',color:'#9a743e',description:'层叠的长句承载感官与记忆，以简短对白和收束句留下重量。',rules:'用层叠但易读的长句，由眼前感官递进到角色自身的记忆、判断与情感，以短句收束。叙述可自然贴近角色意识，对白保持简短口语。暗喻用来增加理解，需感官锚点，适度运用文化回响，避免堆砌修饰、重复前置词和空泛哲理。只使用上下文已建立的记忆。',sample:'在钥匙终于转动之前，他在门外站了片刻，楼道里那股旧木头的气味从雨水浸湿的外套上升起来，许多个迟归的夜晚因此有了相同的轮廓，而屋内这一次留着灯。\n\n“回来了。”\n\n他把钥匙放下，声音比金属落在桌上还轻。'}
  ];
  const key = () => 'narrative-style:' + String(window._wechatUid || 'device');
  const current = () => {try {return profiles.find(p=>p.id===localStorage.getItem(key())) || null;}catch (_) {return null;}};
  function select(id) {
    if (id && !profiles.some(p=>p.id===id)) return;
    localStorage.setItem(key(), id || '');
    window.dispatchEvent(new CustomEvent('narrative-style-change'));
  }
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function row() {
    return '<button type="button" class="literary-row" data-literary-open><span class="literary-icon" aria-hidden="true"><span></span></span><span class="literary-row-label"><strong>文风选择</strong><small data-literary-name>'+esc(current()?.name || '跟随原有设定')+'</small></span><span class="literary-chevron" aria-hidden="true"></span></button>';
  }

  function preview(page, animate = false) {
    const profile = current();
    const section = page.querySelector('.literary-preview');
    const sample = page.querySelector('.literary-sample');
    page.querySelector('[data-preview-name]').textContent = profile?.name || '跟随原有设定';
    page.querySelector('[data-preview-description]').textContent = profile?.description || '沿用各功能中已有的人设、世界书与写作设定。选择上方文风后，这里会显示相应示例。';
    sample.hidden = !profile;
    sample.textContent = profile?.sample || '';
    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      section.animate([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'ease-out'});
    }
  }

  function open() {
    document.getElementById('literary-picker')?.remove();
    const page = document.createElement('section');
    page.id = 'literary-picker';
    page.className = 'full-page sub-page literary-picker';
    page.innerHTML = '<header class="page-header"><button type="button" class="header-back" aria-label="返回"><span class="literary-back" aria-hidden="true"></span></button><span class="header-title">文风选择</span></header>' +
      '<div class="settings-scroll literary-scroll"><p class="literary-intro">选择故事的表达方式。想见你、群像与剧本、书城小说正文和任意门共用当前账号的选择。</p>' +
      '<div class="setting-section literary-options" role="group" aria-label="叙事文风">' +
      '<button type="button" class="literary-option literary-default" data-style=""><span class="literary-option-copy"><strong>跟随原有设定</strong><small>使用各功能的现有写作设定</small></span><span class="literary-check" aria-hidden="true"></span></button>' +
      profiles.map(p => '<button type="button" class="literary-option literary-card" data-style="'+p.id+'"><span class="literary-option-copy"><strong>'+esc(p.name)+'</strong><small>'+esc(p.tag)+'</small></span><span class="literary-check" aria-hidden="true"></span></button>').join('') +
      '</div><p class="literary-section-caption">文风特色与示例</p><section class="setting-section literary-preview" aria-live="polite"><h2 data-preview-name></h2><p data-preview-description></p><div class="literary-sample"></div></section><p class="literary-footnote">选择后立即生效，并同步到软件设置、见面设置和群像设置。</p></div>';
    page.querySelector('header button').onclick = () => page.remove();
    page.querySelectorAll('[data-style]').forEach(button => {
      button.onclick = () => {
        try {
          select(button.dataset.style);
          preview(page, true);
        } catch (_) {
          window.toast?.('文风未保存，请检查存储空间');
        }
      };
    });
    document.getElementById('app').appendChild(page);
    sync();
    preview(page);
  }

  function sync() {
    const profile = current();
    document.querySelectorAll('[data-literary-name]').forEach(node => {node.textContent = profile?.name || '跟随原有设定';});
    document.querySelectorAll('#literary-picker [data-style]').forEach(button => {
      const active = button.dataset.style === (profile?.id || '');
      button.setAttribute('aria-pressed', String(active));
    });
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-literary-open]'))open();});
  window.addEventListener('narrative-style-change',sync);
  document.addEventListener('wanwan-wechat-identity-changed',()=>{document.getElementById('literary-picker')?.remove();sync();});
  window.NarrativeStyle={profiles,current,row,open, prompt:()=>{const p=current();return p?'\n\n<literary_style>\n当前文风：'+p.name+'。以下规则控制表达，人物设定、已知事实、隐私归属与所需 JSON/HTML 结构保持优先。\n'+p.rules+'\n保持完整剧情与自然段落，风格质量通过提示改善，正文不因文风或长度被删除。\n</literary_style>':'';}};
})();
