/* Evidence-bound dates. Source timestamps describe a record, never silently date its contents. */
(function(root){
 'use strict';
 const stamp=v=>{if(v==null||v==='')return null;const n=typeof v==='number'?v:/^\d+$/.test(String(v))?Number(v):Date.parse(v);return Number.isFinite(n)&&n>0?n:null;};
 const zone=z=>{if(!z)return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';try{new Intl.DateTimeFormat('en',{timeZone:z}).format();return z;}catch{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}};
 function day(t,z){if(stamp(t)==null)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:zone(z),year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(t));return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');}
 function date(t,z){return stamp(t)==null?'未知时间':new Intl.DateTimeFormat('zh-CN',{timeZone:zone(z),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(t));}
 const rules='先确定当前时间，再按事件发生日期理解经历。记录、总结、修改、回忆的日期均不等于事情发生日期。旧记录里的今天/昨天/明天只相对于该条原文的日期；跨天摘要不得合并成今天。sourceRange只证明何时记录或提及，未核实的发生日期保持未知。计划、约定和回忆不是当前已完成事件。先后冲突时引用日期和原文，不能猜。';
 function resolveQuote(quote,recordedAt,z,recordedDay){
  const refs=[];let m;const re=/(\d{4})[年\/-](\d{1,2})[月\/-](\d{1,2})(?:日|号)?/g;
  while((m=re.exec(quote))){const d=[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-');if(Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d)refs.push(d);}
  const relative=[...quote.matchAll(/大前天|前天|昨天|今天|后天|明天/g)].map(x=>x[0]);
  if(relative.length&&(recordedDay||stamp(recordedAt)!=null)){const base=Date.parse((recordedDay||day(recordedAt,z))+'T00:00:00Z');for(const word of relative)refs.push(new Date(base+({'大前天':-3,'前天':-2,'昨天':-1,'今天':0,'明天':1,'后天':2}[word])*864e5).toISOString().slice(0,10));}
  const unique=[...new Set(refs)];return unique.length===1?unique[0]:null;
 }
 function bind(raw,source,clock,z){
  const clocks=[...new Set((source||[]).map(m=>m.timeMode).filter(Boolean))];clock=clock||(clocks.length===1?clocks[0]:'unverified');
  const anchors=(source||[]).map((m,index)=>({index,messageId:m.id??null,recordedAt:stamp(m.createdAt??m.timestamp),recordedDay:m.recordedDay||null,clock:m.timeMode||clock,text:String(m.content||'')}));
  const times=anchors.map(a=>a.recordedAt).filter(t=>t!=null),events=[],seen=new Set();
  for(const e of Array.isArray(raw?.events)?raw.events.slice(0,64):[]){const a=anchors[Number(e.sourceIndex)],quote=String(e.quote||'').trim();if(!Number.isInteger(e.sourceIndex)||!a||quote.length<2||!a.text.includes(quote)||seen.has(a.index+':'+quote))continue;seen.add(a.index+':'+quote);
   const occurredOn=resolveQuote(quote,a.recordedAt,z,a.recordedDay);events.push({text:quote.slice(0,2400),quote:quote.slice(0,2400),sourceIndex:a.index,clock:a.clock,messageId:a.messageId,recordedAt:a.recordedAt,recordedDay:a.recordedDay,occurredOn,certainty:occurredOn?'source-anchored-day':'unknown',kind:/计划|打算|约定|将要|明天|后天/.test(quote)?'plan':'reported'});
  }
  return {version:1,clock,timeZone:zone(z),sourceRange:{start:times.length?Math.min(...times):null,end:times.length?Math.max(...times):null},events,summaryGeneratedAt:Date.now()};
 }
 function parseTranscript(text){
  const out=[];for(const line of String(text||'').split(/\r?\n/)){
   const match=/^\[(\d{4})[年\/-](\d{1,2})[月\/-](\d{1,2})(?:日|号)?[^\]]*\]\s*([^：:]+)[：:]\s*(.*)$/.exec(line);
   if(match){const recordedDay=resolveQuote(match[1]+'-'+match[2]+'-'+match[3],null);if(recordedDay)out.push({recordedDay,createdAt:null,speakerName:match[4],content:match[5],timeMode:'unverified'});}
   else if(out.length)out[out.length-1].content+='\n'+line;
  }return out;
 }
 function info(m){const c=m.chronology;return {clock:c?.clock||m.timeMode||'virtual',sourceRange:{start:stamp(c?.sourceRange?.start)??stamp(m.sourceStartTime??m.sourceAt),end:stamp(c?.sourceRange?.end)??stamp(m.sourceEndTime??m.sourceAt)},events:c?.events||[],certainty:c?'evidence-bound':'legacy-unverified'};}
 function render(m,now,z,queryDay){const i=info(m),r=i.sourceRange;return '【时间核对｜时钟='+i.clock+'｜记录/提及区间='+date(r.start,z)+' → '+date(r.end,z)+'｜当前='+date(now,z)+'】\n'+(i.events.length?i.events.slice().sort((a,b)=>Number(b.occurredOn===queryDay)-Number(a.occurredOn===queryDay)).slice(0,16).map(e=>'时钟='+e.clock+'；发生日期='+(e.occurredOn||'未知')+'；类型='+e.kind+'；原文记录于='+(e.recordedDay||date(e.recordedAt,z))+'；依据='+e.quote.slice(0,240)).join('\n')+(i.events.length>16?'\n本条另有已存事件，本轮仅提供与查询日期优先匹配的16条，未提供的细节不得补造。':''):'发生日期尚未逐事件核实；不能把记录或总结日期当成发生日期。')+'\n';}
 async function continuity(db,charId,ownerUid,options={}){
  if(!db.offlineChats||!ownerUid)return'';
  const valid=()=>{if(String(root._wechatUid)!==String(ownerUid))throw Error('读取剧情续接时账号已切换');};valid();
  const now=stamp(options.atTime)??root.TimeWorld?.getNow?.()??Date.now();
  const owners = String(ownerUid)===String(Number(ownerUid))?[String(ownerUid),Number(ownerUid)]:[ownerUid];
  const all=options.ensemblePeers?.length&&db.offlineChats.where
   ?await db.offlineChats.where('ownerUid').anyOf(owners).toArray():await db.offlineChats.toArray();
  valid();
  const eligible=all.filter(r=>String(r.ownerUid)===String(ownerUid)&&!r.deleted&&!r.isDeleted&&
   r.visibility!=='private'&&(!options.ensembleSession||r.ended||r.sessionId!==options.ensembleSession)&&
   stamp(r.createdAt)!=null&&stamp(r.createdAt)<=(r.timeMode==='real'?Date.now():now)&&
   (r.mode==='ensemble'?(r.presentCharIds||[]).includes(charId):r.charId===charId))
   .sort((a,b)=>stamp(a.createdAt)-stamp(b.createdAt)||Number(a.id)-Number(b.id));
  const shared=options.ensemblePeers?.flatMap(peer=>eligible.filter(r=>r.mode==='ensemble'&&
   (r.presentCharIds||[]).includes(peer.id)).slice(-6))||[];
  const rows=[...new Set([...shared,...eligible.slice(-12)])].sort((a,b)=>stamp(a.createdAt)-stamp(b.createdAt));
  const parts=[];
  for(const row of rows){
   if(row.mode==='ensemble'){
    const evidence=await root.WanWanMemory?.getEnsembleEvidence?.([row],charId,ownerUid,row.timeMode==='real'?Date.now():now)||[];
    for(const e of evidence)parts.push({label:'过往群像 · '+e.speakerName,text:e.content,recordedAt:e.createdAt});
   }else if(row.role==='user'||row.role==='assistant')parts.push({label:'线下见面 · '+(row.speakerName||row.role),text:String(row.content||'').slice(-2400),recordedAt:row.createdAt});
  }
  valid();
  const selected=parts.slice(options.ensemblePeers?.length?-100:-48);
  for(const source of selected.slice(-8)) options.onEnsembleEvidence?.(source);
  return selected.length?'【该角色亲历的最近线下原文，按记录时间排列；只作续接依据，不能把旧场景当成当前场景。与当前会话无关时不要强行续写】\n'+selected.map(e=>'['+date(e.recordedAt,options.timeZone)+'] '+e.label+'：'+e.text).join('\n'):'';
 }
 function prepare(messages,opts={}){
  if(opts.noTimeDiary||opts.noChronologyContext)return {messages,opts};
  const narrative=opts.charId!=null||opts.actorId!=null||opts.shiliActorIds?.length||opts.relationshipActorRefs?.length;
  if(!narrative)return {messages,opts};
  const now=stamp(opts.shiliAtTime??opts.relationshipAtTime)??root.TimeWorld?.getNow?.()??Date.now(),z=zone(opts.timeZone);
  const base=String(opts.system||'').replace(/<story-clock>[\s\S]*?<\/story-clock>/g,'').trim();
  const copy=(messages||[]).map(m=>{const t=stamp(m.createdAt??m.timestamp);return t!=null&&typeof m.content==='string'&&m.role!=='system'?{...m,content:'【本条原文记录于 '+date(t,z)+'；其中相对日期以本条日期为基准】\n'+m.content}:m;});
  return {messages:copy,opts:{...opts,system:base+'\n<story-clock>\n当前剧情时钟='+(typeof root.TimeWorld?.isEnabled==='function'?(root.TimeWorld.isEnabled()?'virtual':'real'):'unverified')+'；当前剧情时间='+date(now,z)+'；时区='+z+'；实际系统时间='+date(Date.now(),z)+'。以剧情时间决定当前情节，不以系统日期替代。\n'+rules+'\n</story-clock>'}};
 }
 root.MemoryChronology={stamp,day,date,resolveQuote,bind,info,render,prepare,continuity,parseTranscript,rules};
})(window);
