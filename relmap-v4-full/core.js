(function (root) {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const text = (value, max = 20000) => String(value ?? '').trim().slice(0, max);
  const TYPES = ['romantic','family','friend','school','work','rival','acquaintance','colleague','stranger'];
  const COMMON_LABELS=['情侣','恋人','夫妻','暧昧','暗恋','喜欢','前任','情敌','朋友','挚友','青梅竹马','同桌','同学','室友','师生','同事','搭档','竞争对手','家人','兄妹','姐弟','父母','子女','认识'];
  const concealed=label=>/暗恋|单恋|喜欢|嫉妒|秘密|隐瞒/.test(label);
  function normalizeFacets(input,visibility='participants',legacyLabel=''){
    const list=Array.isArray(input)?input:legacyLabel?[legacyLabel]:[];const seen=new Set(),out=[];
    for(const item of list){const p=typeof item==='string'?{label:item}:item;if(!p||typeof p!=='object')throw Error('关系标签无效');const label=text(p.label,60);if(!label||seen.has(label))continue;seen.add(label);
      const v=p.visibility??(visibility==='private'?'private':concealed(label)?'actor':visibility);
      if(!['public','participants','actor','private'].includes(v))throw Error('标签知情范围无效');
      out.push({label,visibility:v,status:p.status==='past'?'past':'active'});if(out.length>20)throw Error('每个方向最多保存20个身份标签');}
    return out;
  }
  function facetsOf(edge){return normalizeFacets(edge.facets??edge.labels,edge.visibility,edge.label||'认识');}
  function identityMatches(label,filter){if(label===filter)return true;const groups={情侣:['恋人','男女朋友','男朋友','女朋友','爱人','伴侣','夫妻','丈夫','妻子'],暗恋:['单恋','单相思'],喜欢:['爱慕','互相喜欢'],情敌:['恋爱竞争者']};return(groups[filter]||[]).includes(label);}
  function inferCategory(labels){const s=(Array.isArray(labels)?labels.map(x=>typeof x==='string'?x:x.label):[labels]).join(' ');if(/情敌|宿敌|敌对|竞争|对手/.test(s))return'rival';if(/情侣|恋人|夫妻|伴侣|暧昧|暗恋|单恋|喜欢|前任|爱人|丈夫|妻子/.test(s))return'romantic';if(/父|母|子女|儿子|女儿|兄|弟|姐|妹|亲人|家人/.test(s))return'family';if(/同桌|同学|师生|老师|学生|校友|学长|学姐/.test(s))return'school';if(/同事|老板|上司|下属|合作|搭档/.test(s))return'work';if(/朋友|挚友|好友|闺蜜|竹马|发小|室友/.test(s))return'friend';return'acquaintance';}
  function normalizeGender(value){return /^(female|woman|女|女性|女生)$/i.test(text(value))?'female':/^(male|man|男|男性|男生)$/i.test(text(value))?'male':'unknown';}
  function defaultAvatar(gender,base='assets/'){return base+'npc-default-'+normalizeGender(gender)+(normalizeGender(gender)==='unknown'?'':'-v2')+'.webp';}
  const idKey = id => `${typeof id}:${String(id)}`;
  function personKey(p) {
    if (!p || !['user', 'character', 'npc'].includes(p.kind) || !['string', 'number'].includes(typeof p.id) || String(p.id).trim() === '' || (typeof p.id === 'number' && !Number.isFinite(p.id))) throw Error('人物身份无效');
    return JSON.stringify([p.kind, idKey(p.id)]);
  }
  function edgeKey(from, to) { return JSON.stringify([personKey(from), personKey(to)]); }
  const empty = ownerUid => ({ schemaVersion: 1, ownerUid, revision: 0, people: [], edges: [], events: [], history: [], plans: [], media: [], boundaries: [], snapshots: [], settings: { timeMode: 'virtual', autoAnalysis: false }, checkpoint: { baselineDay: null, lastDay: null, processedEventIds: [] } });
  function validDate(value) { if (typeof value !== 'string' || !value.trim() || !Number.isFinite(Date.parse(value))) throw Error('请填写有效时间'); return value; }
  function validate(state, ownerUid) {
    if (state?.schemaVersion !== 1 || state.ownerUid !== ownerUid) throw Error('数据版本或账号不匹配');
    for (const key of ['people','edges','events','history','plans','media','boundaries','snapshots']) if (!Array.isArray(state[key])) throw Error(`缺少数据：${key}`);
    const people = new Set();
    for (const p of state.people) { const k = personKey(p); if (people.has(k) || !text(p.name, 120)) throw Error('重复或无名人物'); people.add(k); }
    const edges = new Set();
    for (const e of state.edges) {
      const key = edgeKey(e.from, e.to);
      if (edges.has(key) || personKey(e.from) === personKey(e.to) || !people.has(personKey(e.from)) || !people.has(personKey(e.to))) throw Error('关系身份冲突');
      if (!TYPES.includes(e.type) || !Number.isFinite(e.affinity) || e.affinity < 0 || e.affinity > 100) throw Error('关系类型或亲密度无效');
      if (!['public', 'participants', 'private'].includes(e.visibility)) throw Error('关系隐私无效');
      facetsOf(e);
      edges.add(key);
    }
    const ids = new Set();
    for (const e of state.events) { if (!text(e.id) || ids.has(e.id)) throw Error('事件ID重复'); ids.add(e.id); validDate(e.at); if (!['real','virtual'].includes(e.timeMode) || !Array.isArray(e.people) || e.people.some(p => !people.has(personKey(p)))) throw Error('事件人物或时间无效'); if (!['public','participants','private'].includes(e.visibility)) throw Error('事件隐私无效'); if (!Array.isArray(e.knownBy) || e.knownBy.some(p => !people.has(personKey(p)))) throw Error('事件知情者无效'); }
    const mediaIds = new Set();
    for (const m of state.media) { if (!m.id || mediaIds.has(m.id) || !ids.has(m.eventId) || !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(m.url)) throw Error('相册图片或事件无效'); mediaIds.add(m.id); }
    for (const p of state.plans) { if (!p.id || !text(p.title) || !['planned','done'].includes(p.status) || !['real','virtual'].includes(p.timeMode) || !Array.isArray(p.people) || !p.people.length || p.people.some(ref=>!people.has(personKey(ref)))) throw Error('计划无效'); validDate(p.at); if (p.status === 'done' && !ids.has(p.completedEventId)) throw Error('计划缺少完成事件'); }
    return state;
  }
  class MemoryStorage { constructor() { this.map = new Map(); } async get(owner) { return copy(this.map.get(owner) ?? empty(owner)); } async put(owner, state) { this.map.set(owner, copy(state)); } }
  class IndexedStorage {
    async db() {
      if (!this.promise) this.promise = new Promise((resolve, reject) => {
        const req = indexedDB.open('yueyue-relmap-preview-stage1', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('accounts');
        req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
        req.onblocked = () => reject(Error('请关闭其他关系网预览窗口后重试'));
      });
      return this.promise;
    }
    async get(owner) { const db = await this.db(); return new Promise((resolve,reject) => { const tx = db.transaction('accounts'); const q = tx.objectStore('accounts').get(owner); q.onsuccess = () => resolve(q.result ?? empty(owner)); q.onerror = () => reject(q.error); }); }
    async put(owner, state, expectedRevision) { const db = await this.db(); return new Promise((resolve,reject) => { const tx = db.transaction('accounts','readwrite'); const store = tx.objectStore('accounts'); const q = store.get(owner); let conflict = false; q.onsuccess = () => { if ((q.result?.revision ?? 0) !== expectedRevision) { conflict = true; tx.abort(); } else store.put(state,owner); }; tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(conflict ? Error('另一个窗口已修改数据，请重新连接后再试') : (tx.error ?? Error('保存中断'))); }); }
  }
  class Repository {
    constructor(storage = new IndexedStorage()) { this.storage = storage; this.state = null; this.epoch = 0; this.queue = Promise.resolve(); }
    async open(ownerUid) { if (typeof ownerUid !== 'string' || !ownerUid.trim()) throw Error('请先登录'); const epoch = ++this.epoch; this.state = null; const data = validate(await this.storage.get(ownerUid),ownerUid); if (epoch !== this.epoch) throw Error('登录身份已变化'); this.state = copy(data); return this.read(); }
    close() { ++this.epoch; this.state = null; }
    read() { if (!this.state) throw Error('请先连接账号'); return copy(this.state); }
    mutate(fn) {
      const epoch = this.epoch;
      const action = this.queue.catch(() => {}).then(async () => {
        if (epoch !== this.epoch || !this.state) throw Error('登录身份已变化');
        const next = this.read(); const revision = next.revision; const result = fn(next); next.revision++;
        validate(next,next.ownerUid);
        await this.storage.put(next.ownerUid,next,revision);
        if (epoch !== this.epoch) throw Error('登录身份已变化');
        this.state = next; return result;
      });
      this.queue = action; return action;
    }
    addPerson(person) { return this.mutate(s => { const key = personKey(person); if (s.people.some(p => personKey(p) === key)) throw Error('人物已存在'); s.people.push({ kind: person.kind, id: person.id, name: text(person.name,120), avatar: text(person.avatar,1000000),gender:normalizeGender(person.gender),aliases:Array.isArray(person.aliases)?person.aliases.map(x=>text(x,60)).slice(0,12):[] }); }); }
    upsertEdge(input) {
      return this.mutate(s => {
        const key = edgeKey(input.from,input.to); const existing = s.edges.find(e => edgeKey(e.from,e.to) === key);
        const visibility=input.visibility??'participants',facets=normalizeFacets(input.facets??input.labels,visibility,input.label||existing?.label||'认识');
        const edge = { from: copy(input.from), to: copy(input.to), type: input.type??inferCategory(facets), label: text(input.label,100)||facets.map(f=>f.label).join(' · '),facets, description: text(input.description), affinity: Number(input.affinity), visibility, locked: Boolean(input.locked), updatedAt: new Date().toISOString() };
        if (!Number.isFinite(edge.affinity)) throw Error('亲密度必须为0–100');
        if (existing) s.edges[s.edges.indexOf(existing)] = edge; else s.edges.push(edge);
        s.history.push({ id: uid(), at: edge.updatedAt, timeMode:'real', from: edge.from, to: edge.to, before: existing?.affinity ?? null, after: edge.affinity, reason: '手动维护关系', source:'manual' });
      });
    }
    removeEdge(from,to) { return this.mutate(s => { const key = edgeKey(from,to); const old = s.edges.find(e => edgeKey(e.from,e.to) === key); if (!old) return; s.edges = s.edges.filter(e => edgeKey(e.from,e.to) !== key); s.history.push({ id:uid(),at:new Date().toISOString(),timeMode:'real',from,to,before:old.affinity,after:null,reason:'手动移除关系',source:'manual' }); }); }
    recordEvent(input) {
      return this.mutate(s => {
        if (!text(input.id)) throw Error('缺少来源事件ID');
        if (s.events.some(e => e.id === input.id)) return { duplicate:true };
        const event = { id: input.id, title: text(input.title,200), body: text(input.body), at: validDate(input.at), timeMode: input.timeMode, source: text(input.source,80), sourceId: text(input.sourceId,200), visibility: input.visibility ?? 'participants', people: copy(input.people ?? []), knownBy: copy(input.knownBy ?? []), confirmed:true };
        if (!event.title || event.people.length < 1 || !event.sourceId) throw Error('请填写事件标题、人物和来源ID');
        s.events.push(event); return { duplicate:false };
      });
    }
    applyEventDelta(eventId, from, to, delta) {
      return this.mutate(s => {
        const event = s.events.find(e => e.id === eventId); if (!event) throw Error('事件尚未成功保存');
        const key = edgeKey(from,to); if (!event.people.some(p=>personKey(p)===personKey(from)) || !event.people.some(p=>personKey(p)===personKey(to))) throw Error('关系人物不在事件中');
        const dedup = JSON.stringify([eventId,key]); if (s.history.some(h => h.dedup === dedup)) return false;
        const edge = s.edges.find(e => edgeKey(e.from,e.to) === key); if (!edge || edge.locked) return false;
        if (typeof delta !== 'number' || !Number.isFinite(delta) || Math.abs(delta)>5) throw Error('变化幅度须在-5到5之间，大幅变化需人工审查');
        const before=edge.affinity; edge.affinity=Math.max(0,Math.min(100,before+delta));
        s.history.push({ id:uid(),dedup,at:event.at,timeMode:event.timeMode,from,to,before,after:edge.affinity,eventId,reason:event.title,source:event.source }); return true;
      });
    }
    updateManualEvent(id,input) { return this.mutate(s=>{const e=s.events.find(e=>e.id===id);if(!e||e.source!=='manual')throw Error('只能修改本账号的手动记录');Object.assign(e,{title:text(input.title,200),body:text(input.body),at:validDate(input.at),timeMode:input.timeMode,visibility:input.visibility,people:copy(input.people),knownBy:[]});if(!e.title||!e.people.length)throw Error('请填写事件标题与参与者');for(const p of s.plans)if(p.completedEventId===id&&(p.timeMode!==e.timeMode||p.people.some(r=>!e.people.some(q=>personKey(q)===personKey(r))))){p.status='planned';delete p.completedEventId;}}); }
    removeManualEvent(id) { return this.mutate(s=>{const e=s.events.find(e=>e.id===id);if(!e||e.source!=='manual')throw Error('只能移除本账号的手动记录');s.events=s.events.filter(e=>e.id!==id);s.media=s.media.filter(m=>m.eventId!==id);for(const p of s.plans)if(p.completedEventId===id){p.status='planned';delete p.completedEventId;}}); }
    loginDay(day) { return this.mutate(s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('登录日期无效'); const c=s.checkpoint; if (!c.baselineDay) { c.baselineDay=day; c.lastDay=day; c.processedEventIds=s.events.map(e=>e.id); return { baseline:true,pending:[] }; } const changed=c.lastDay!==day; c.lastDay=day; return { baseline:false,pending:changed?s.events.filter(e=>!c.processedEventIds.includes(e.id)):[] }; }); }
    addPlan(input) { return this.mutate(s => { s.plans.push({ id:uid(),title:text(input.title,300),at:validDate(input.at),timeMode:input.timeMode,people:copy(input.people??[]),status:'planned' }); }); }
    completePlan(id, eventId) { return this.mutate(s => { const p=s.plans.find(p=>p.id===id); const e=s.events.find(e=>e.id===eventId); if (!p || !e) throw Error('请选择真实完成事件'); if(p.timeMode!==e.timeMode || p.people.some(ref=>!e.people.some(person=>personKey(person)===personKey(ref))))throw Error('完成事件的人物或时间体系与计划不一致'); p.status='done'; p.completedEventId=eventId; }); }
    addMedia(input) { return this.mutate(s => { s.media.push({ id:uid(),eventId:input.eventId,url:input.url,caption:text(input.caption,300) }); }); }
    removeMedia(id) { return this.mutate(s => { s.media=s.media.filter(m=>m.id!==id); }); }
    setBoundary(ref, data) { return this.mutate(s => { const k=personKey(ref); if(!s.people.some(p=>personKey(p)===k))throw Error('人物不存在'); const item={ref:copy(ref),comfortable:text(data.comfortable),avoid:text(data.avoid),privacy:'private',pace:Math.max(0,Math.min(100,Number(data.pace)))}; s.boundaries=s.boundaries.filter(x=>personKey(x.ref)!==k); s.boundaries.push(item); }); }
    setSettings(data) { return this.mutate(s=> { if (data.timeMode && !['real','virtual'].includes(data.timeMode))throw Error('时间体系无效'); s.settings={...s.settings,...data,autoAnalysis:false}; }); }
    setPrivateNote(from,to,value) { return this.mutate(s=>{const k=edgeKey(from,to);if(!s.people.some(p=>personKey(p)===personKey(from))||!s.people.some(p=>personKey(p)===personKey(to)))throw Error('人物不存在');s.privateNotes=(s.privateNotes||[]).filter(n=>edgeKey(n.from,n.to)!==k);s.privateNotes.push({from:copy(from),to:copy(to),text:text(value,5000)});}); }
    snapshot(at,timeMode) { return this.mutate(s => { validDate(at); if(!['real','virtual'].includes(timeMode))throw Error('时间体系无效'); s.snapshots.push({ id:uid(),at,timeMode,edges:copy(s.edges) }); }); }
    async importBackup(input) { const s=this.read(); validate(input,s.ownerUid); return this.mutate(next => { const revision=next.revision; const recovery=copy(next); delete recovery.recovery; Object.assign(next,copy(input),{revision,recovery}); }); }
    async restoreRecovery() { const current=this.read(); if(!current.recovery)throw Error('没有可恢复的导入前备份'); validate(current.recovery,current.ownerUid); return this.mutate(next=>{const revision=next.revision;const recovery=copy(next);delete recovery.recovery;Object.assign(next,copy(current.recovery),{revision,recovery});}); }
    diagnostics() { const s=this.read(); validate(s,s.ownerUid); return { people:s.people.length,edges:s.edges.length,events:s.events.length,revision:s.revision,ownerUid:s.ownerUid }; }
    context(speaker, options={}) {
      const s=this.read(); const k=personKey(speaker); if(!s.people.some(p=>personKey(p)===k))throw Error('说话人物不存在');
      const isPublic=options.scene==='public';
      const edges=s.edges.filter(e=>personKey(e.from)===k&&e.visibility!=='private').map(e=>{const facets=facetsOf(e).filter(f=>f.visibility!=='private'&&(!isPublic||f.visibility==='public'));return facets.length?{target:copy(e.to),name:s.people.find(p=>personKey(p)===personKey(e.to))?.name,label:facets.map(f=>f.label).join(' · '),facets,affinity:e.affinity,description:!isPublic||e.visibility==='public'?e.description:''}:null;}).filter(Boolean);
      const events=s.events.filter(e=>e.visibility==='public' || (!isPublic && e.visibility==='participants' && (e.people.some(p=>personKey(p)===k)||e.knownBy.some(p=>personKey(p)===k)))).map(e=>({ id:e.id,title:e.title,body:e.body,at:e.at,timeMode:e.timeMode,source:e.source,sourceId:e.sourceId }));
      return { ownerUid:s.ownerUid,speaker:copy(speaker),scene:options.scene??'private',relations:edges,events };
    }
  }
  function demoState() {
    const s=empty('preview:demo');
    const names=['月汐','艾因','温景然','林知夏','许澄','陆遥','顾予安','季宁','苏禾'];
    s.people=names.map((name,i)=>({kind:i===0?'user':'character',id:`demo-${i}`,name,avatar:'',demo:true}));
    const ref=i=>({kind:s.people[i].kind,id:s.people[i].id});
    s.edges=s.people.slice(1).flatMap((p,i)=>[{from:ref(0),to:ref(i+1),label:['同桌','青梅竹马','好友','同学'][i%4],type:i<3?'friend':i<6?'colleague':'stranger',affinity:[82,91,76,62,58,49,35,28][i],visibility:'participants',description:'这是一条用于检查页面排版与交互的示例关系。正式接入后，称谓、数值、经历和来源均从当前账号的真实记录读取。',locked:false},{from:ref(i+1),to:ref(0),label:i===0?'在意的人':i===1?'重要的人':'朋友',type:'friend',affinity:[86,94,74,60,61,50,40,33][i],visibility:'participants',description:'反向感受单独保存，不复制对方的称谓或数值。',locked:false}]);
    s.events=[{id:'demo-event-1',title:'一起复习的傍晚',body:'【示例】放学后在图书馆整理错题。这段记录只供查看事件与图谱如何互相关联，不会写进正式角色记忆。',at:'2026-11-24T09:30:00Z',timeMode:'virtual',source:'demo',sourceId:'example-1',people:[ref(0),ref(1)],knownBy:[],visibility:'participants',confirmed:true},{id:'demo-event-2',title:'一次认真倾听',body:'【示例】一条已经记录的双人互动。',at:'2026-11-25T12:00:00Z',timeMode:'virtual',source:'demo',sourceId:'example-2',people:[ref(0),ref(2)],knownBy:[],visibility:'participants',confirmed:true}];
    s.history=[{id:'demo-history-1',at:s.events[0].at,timeMode:'virtual',from:ref(0),to:ref(1),before:80,after:82,reason:'一起复习的傍晚',eventId:'demo-event-1',source:'demo'}];
    s.plans=[{id:'demo-plan-1',title:'一起去一次旧书店',at:'2026-12-01T07:00:00Z',timeMode:'virtual',people:[ref(0),ref(1)],status:'planned'}];
    s.snapshots=[{id:'demo-snapshot-1',at:'2026-11-24T09:30:00Z',timeMode:'virtual',edges:copy(s.edges).map(e=>({...e,affinity:e.affinity===82?80:e.affinity}))}];
    return s;
  }
  const api={Repository,IndexedStorage,MemoryStorage,personKey,edgeKey,empty,validate,demoState,uid,TYPES,COMMON_LABELS,normalizeFacets,facetsOf,inferCategory,normalizeGender,defaultAvatar,identityMatches};
  root.RelationshipCore=api; if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
