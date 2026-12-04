/* Account-scoped unfinished ledger and forgotten shelf. Completion rides a saved story reply. */
(function(root){
 'use strict';
 const S=x=>String(x??''),esc=x=>S(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),now=()=>root.TimeWorld?.getNow?.()??Date.now();
 const key=u=>'memory-journal:'+S(u),pendingKey=u=>key(u)+':pending',active=u=>{if(S(root._wechatUid)!==S(u))throw Error('微信账号已切换');};
 const norm=t=>S(t).normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
 const hash=t=>root.RelationshipKnowledge?.hash(S(t))||Array.from(S(t)).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261).toString(16);
 const heading=/【(?:未完成的悬念|未完成的事情|未完成事项|待办事项)】\s*([\s\S]*?)(?=【[^】]+】|$)/g;
 function extract(text){return [...S(text).matchAll(new RegExp(heading))].flatMap(m=>m[1].split(/\n|；/).map(t=>t.replace(/^\s*(?:[-•]\s*|\d+[.、）)]\s*)/,'').trim()).filter(t=>t&&!/^(无|暂无|未提及|无待办|已全部完成|没有未完成事项)[。！!\s]*$/.test(t))).slice(0,40);}
 function hasGroundedPending(parsed,source){return Array.isArray(parsed?.pendingItems)&&parsed.pendingItems.some(p=>p&&S(p.title).trim()&&Number.isInteger(p.sourceIndex)&&S(p.quote).trim().length>=2&&S(source?.[p.sourceIndex]?.content).includes(S(p.quote)));}
 function withoutPending(text){return S(text).replace(new RegExp(heading),'').trim();}
 let queue=Promise.resolve();const serial=fn=>{const t=queue.catch(()=>{}).then(fn);queue=t;return t;};
 const read=async u=>(await root.db.config.get(key(u)))?.value||{items:[],seen:{}};
 const owned=async(table,u)=>(await table?.toArray()||[]).filter(r=>S(r.ownerUid)===S(u));
 const stamp=x=>root.MemoryChronology?.stamp(x)??null;
 const date=t=>root.MemoryChronology?.date(t)||'时间未知';
 function clockOf(text){const number=x=>{if(/^\d+$/.test(x))return Number(x);const n={'零':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};if(x==='十')return 10;if(x.includes('十')){const [a,b]=x.split('十');return (a?n[a]:1)*10+(b?n[b]:0);}return n[x];};const times=[];
  for(const m of S(text).matchAll(/(上午|下午|晚上|中午|凌晨|早上)?\s*(\d{1,2}|[一二两三四五六七八九十]{1,3})[:：点时]\s*(\d{1,2}|[一二两三四五六七八九十]{1,3})?(?:分)?/g)){let h=number(m[2]),min=m[3]?number(m[3]):0;if(['下午','晚上','中午'].includes(m[1])&&h<12)h+=12;if(h>=0&&h<=23&&min>=0&&min<60)times.push(h*60+min);}
  const unique=[...new Set(times)];return unique.length===1?unique[0]:null;
 }
 async function sync(u){return serial(async()=>{
  active(u);const db=root.db,state=await read(u),memories=await owned(db.memories,u),runs=await owned(db.memoryRuns,u);const actors=new Set((await db.characters.toArray()).filter(c=>c.type==='char'&&!c.deleted&&!c.isDeleted&&(c.ownerUid==null||S(c.ownerUid)===S(u))).map(c=>c.id));active(u);
  const add=(raw,source,actorId,link,sourceKey,legacy)=>{
   const title=S(raw.title||raw.text).trim().slice(0,300);if(!title)return;
   const quote=S(raw.quote||'').trim(),index=raw.sourceIndex,record=Number.isInteger(index)?source[index]:null;
   if(!legacy&&(!record||quote.length<2||!S(record.content).includes(quote)))return;
   const at=stamp(record?.createdAt)??stamp(link.at),day=legacy?null:root.MemoryChronology?.resolveQuote(quote,at,undefined,record?.recordedDay);
   const trace=record?S(link.session||link.runId)+':'+S(record.id||record.createdAt||record.recordedDay)+':'+S(record.speakerName)+':'+norm(quote):null;
   const normalized=norm(title);let item=state.items.find(i=>trace&&i.links.some(l=>l.trace===trace)||norm(i.title)===normalized&&i.actorIds.some(id=>id===actorId)&&(i.status!=='done'||at==null||at<=i.completedAt));
   if(!item){item={id:'todo:'+hash(S(u)+':'+sourceKey+':'+normalized),title,ownerUid:S(u),actorIds:[actorId],createdAt:at,createdDay:at?root.MemoryChronology?.day(at):record?.recordedDay||null,dueDay:day||null,dueTime:day&&clockOf(quote)!=null?String(Math.floor(clockOf(quote)/60)).padStart(2,'0')+':'+String(clockOf(quote)%60).padStart(2,'0'):'',dueMinutes:day?clockOf(quote):null,status:'pending',links:[],needsReview:!!legacy};state.items.push(item);}
   if(!legacy&&day&&item.status!=='done'){item.dueDay=day;item.dueMinutes=clockOf(quote);item.dueTime=item.dueMinutes!=null?String(Math.floor(item.dueMinutes/60)).padStart(2,'0')+':'+String(item.dueMinutes%60).padStart(2,'0'):'';item.needsReview=false;}
   if(!item.actorIds.includes(actorId))item.actorIds.push(actorId);
   if(!item.links.some(l=>l.key===sourceKey))item.links.push({...link,trace,key:sourceKey,quote:quote||title});
   if(raw.status==='done'&&record){const done=source[raw.completedSourceIndex],proof=S(raw.completedQuote||'');if(done&&proof.length>=4&&S(done.content).includes(proof)&&!futureOnly(proof)){item.status='done';item.completedAt=stamp(done.createdAt)??now();item.completion={kind:'summary',runId:link.runId,memoryId:link.memoryId,quote:proof};}}
  };
  for(const run of runs){if(!actors.has(run.charId))continue;const sig=hash(JSON.stringify([run.status,run.pendingItems,run.memoryIds,run.originalText,run.sourceRecords]));const sk='run:'+run.id;if(state.seen[sk]===sig)continue;
   if(run.status==='success'&&Array.isArray(run.pendingItems))for(const raw of run.pendingItems)add(raw,run.sourceRecords||[],run.charId,{runId:run.id,session:run.sourceType==='ensemble'?run.sourceSessionId:null,memoryId:run.memoryIds?.[0],at:run.sourceStartTime||run.sourceAt},sk,false);
   state.seen[sk]=sig;
  }
  for(const m of memories){if(!actors.has(m.charId)||m.deleted||m.isDeleted||m.visibility==='private')continue;const sk='memory:'+m.id,sig=hash(JSON.stringify([m.content,m.pendingExtract,m.sourceRunId]));if(state.seen[sk]===sig)continue;
   for(const title of [...extract(m.content),...(m.pendingExtract||[])])add({title},[],m.charId,{memoryId:m.id,runId:m.sourceRunId,at:m.sourceStartTime||m.sourceAt},sk,true);state.seen[sk]=sig;
  }
  active(u);await db.config.put({key:key(u),value:state});return state;
 });}
 function futureOnly(text){return /(?:准备|打算|计划|将要|以后|等会|还没|尚未|并未|没有完成|未完成|如果|假如|明天|后天)/.test(text);}
 function visible(raw){raw=S(raw).replace(/<relationship-updates>[\s\S]*?<\/relationship-updates>/gi,'');try{const p=JSON.parse(raw);const walk=x=>typeof x==='string'?x:Array.isArray(x)?x.map(walk).join('\n'):x&&typeof x==='object'&&x.kind!=='thought'?['reply','speech','text','content','messages','dialogue','narration','turns','lines'].filter(k=>k in x).map(k=>walk(x[k])).join('\n'):'';return walk(p);}catch{return S(raw);}}
 async function prepare(db,messages,opts){
  if(opts.relationshipScene && !['chat','story','ensemble'].includes(opts.relationshipScene))return opts;
  if(opts.noTimeDiary||opts.noMemoryJournal||opts.shiliAllowBackground||['x','public','moments','ig'].includes(opts.relationshipScene))return opts;
  const u=S(opts.relationshipOwnerUid??opts.shiliOwnerUid??root._wechatUid);if(!u||!root._wechatUid)return opts;active(u);
  const actorIds=[...(opts.shiliActorIds||opts.relationshipActorIds||[]),...(opts.relationshipActorRefs||[]).map(a=>a.id),...(opts.charId!=null?[opts.charId]:[])];if(!actorIds.length)return opts;
  await sync(u);const state=await flush(u),query=norm((messages||[]).filter(m=>m.role==='user').slice(-1)[0]?.content),relevance=i=>{const t=norm(i.title);let hits=0;for(let n=0;n<t.length-1;n++)if(query.includes(t.slice(n,n+2)))hits++;return hits;},items=state.items.filter(i=>i.actorIds.some(id=>actorIds.includes(id))).sort((a,b)=>relevance(b)-relevance(a)||Number(a.status==='done')-Number(b.status==='done')||(b.createdAt||0)-(a.createdAt||0)).slice(0,40);if(!items.length)return opts;
  const context={ownerUid:u,actorIds,chatId:opts.shiliChatId??opts.chatId,boundaries:{},versions:{},input:visible(JSON.stringify((messages||[]).filter(m=>m.role==='user').slice(-1)))};
  for(const n of ['messages','offlineChats']){const rows=await ownedDialogue(n,u);context.boundaries[n]=rows.reduce((v,r)=>Math.max(v,Number(r.id)||0),0);context.versions[n]=Object.fromEntries(rows.filter(r=>(r.mode==='ensemble'?r.presentCharIds||[]:[r.charId]).some(id=>actorIds.includes(id))).map(r=>[S(r.id),hash(r.content)]));}
  opts={...opts,memoryJournalContext:context};
  if(opts.responseJsonSchema?.schema?.type==='object'){const schema=JSON.parse(JSON.stringify(opts.responseJsonSchema.schema));schema.properties={...schema.properties,unfinishedUpdates:{type:'array',items:{type:'object',properties:{id:{type:'string'},status:{type:'string',enum:['done']},evidence:{type:'string'}},required:['id','status','evidence'],additionalProperties:false}}};schema.required=[...new Set([...(schema.required||[]),'unfinishedUpdates'])];opts.responseJsonSchema={...opts.responseJsonSchema,schema};}
  opts.system=S(opts.system)+'\n【集中事项账本】'+JSON.stringify(items.map(i=>({id:i.id,title:i.title,actorIds:i.actorIds,status:i.status,dueDay:i.dueDay,completedAt:i.completedAt})))+'\n已完成的事情不要误当成待办重复准备。仅当本轮可见正文或用户明确陈述实际完成时，附 unfinishedUpdates:[{id:"账本原ID",status:"done",evidence:"可逐字核对的已完成原句"}]；准备、打算、未来计划、假设、否定、心声都不算完成。没有完成返回空数组。JSON回复加顶层字段，纯正文末尾加 <unfinished-updates>JSON数组</unfinished-updates>。不在正常正文重复待办清单。';active(u);return opts;
 }
 async function capture(raw,opts){const ctx=opts.memoryJournalContext;if(!ctx)return raw;active(ctx.ownerUid);let clean=S(raw),updates=[];
  clean=clean.replace(/<unfinished-updates>\s*([\s\S]*?)\s*<\/unfinished-updates>/gi,(_,v)=>{try{const a=JSON.parse(v);if(Array.isArray(a))updates.push(...a);}catch{}return'';});
  try{const p=JSON.parse(clean);if(p&&Array.isArray(p.unfinishedUpdates)){updates.push(...p.unfinishedUpdates);delete p.unfinishedUpdates;clean=JSON.stringify(p);}}catch{}
  const body=visible(clean);updates=updates.filter(x=>x&&x.status==='done'&&S(x.evidence).trim().length>=4&&!futureOnly(S(x.evidence))&&(body.includes(x.evidence)||ctx.input.includes(x.evidence))).slice(0,40);
  if(updates.length)await serial(async()=>{active(ctx.ownerUid);const old=(await root.db.config.get(pendingKey(ctx.ownerUid)))?.value||[];await root.db.config.put({key:pendingKey(ctx.ownerUid),value:[...old,{...ctx,updates}].slice(-30)});});return clean.trim();
 }
 async function ownedDialogue(table,u){const rows=await root.db[table]?.toArray()||[];if(table==='offlineChats')return rows.filter(r=>S(r.ownerUid)===S(u)&&r.mode!=='script'&&!r.ensembleDraft&&!r.deleted&&!r.isDeleted);
  const chats=await root.db.chats?.toArray()||[],allowed=new Set(chats.filter(c=>S(c.ownerUid)===S(u)).map(c=>c.id));return rows.filter(r=>allowed.has(r.chatId)&&!r.deleted&&!r.isDeleted).map(r=>({...r,charId:chats.find(c=>c.id===r.chatId)?.charId}));
 }
 async function flush(u=S(root._wechatUid)){return serial(async()=>{
  active(u);const db=root.db,state=await read(u),pending=(await db.config.get(pendingKey(u)))?.value||[],keep=[];
  if(!pending.length)return state;
  for(const task of pending){const remain=[];for(const update of task.updates){const item=state.items.find(i=>i.id===update.id&&i.status!=='done'&&i.actorIds.some(id=>task.actorIds.includes(id)));if(!item)continue;let proof=null;
    for(const table of ['messages','offlineChats']){for(const row of await ownedDialogue(table,u)){
      if(task.chatId!=null&&S(row.chatId)!==S(task.chatId))continue;
      const ids=row.mode==='ensemble'?row.presentCharIds||[]:[row.charId];if(!ids.some(id=>item.actorIds.includes(id)&&task.actorIds.includes(id)))continue;
      const bound=task.boundaries[table]||0;const input=row.role==='user'&&Number(row.id)===bound&&task.input.includes(update.evidence);if(!(row.role==='assistant'&&(Number(row.id)>bound||task.versions?.[table]?.[S(row.id)]&&task.versions[table][S(row.id)]!==hash(row.content))||input))continue;
      let text=visible(S(row.content));if(row.mode==='ensemble'){text=(await root.WanWanMemory?.getEnsembleEvidence?.([row],item.actorIds.find(id=>ids.includes(id)),u,now())||[]).filter(e=>!/^[(（]心[)）]/.test(e.content)).map(e=>e.content).join('\n');}
      if(text.includes(update.evidence)&&!futureOnly(update.evidence)){proof={table,id:row.id,quote:update.evidence,createdAt:row.createdAt};break;}
    }if(proof)break;}
    if(proof){item.status='done';item.completedAt=stamp(proof.createdAt)??now();item.completion=proof;}else remain.push(update);
   }if(remain.length)keep.push({...task,updates:remain});}
  active(u);await db.transaction('rw',db.config,async()=>{await db.config.put({key:key(u),value:state});await db.config.put({key:pendingKey(u),value:keep});});return state;
 });}
 async function observe(table,row,u){active(u);const rows=await ownedDialogue(table,u),live=rows.find(r=>r.id===row.id);if(!live||!['user','assistant'].includes(live.role))return;
  for(const actorId of live.mode==='ensemble'?live.presentCharIds||[]:[live.charId]){let text=visible(S(live.content));if(live.mode==='ensemble')text=(await root.WanWanMemory?.getEnsembleEvidence?.([live],actorId,u,now())||[]).filter(e=>!/^[(（]心[)）]/.test(e.content)).map(e=>e.content).join('\n');await root.WanWanMemory?.autoRecallMemories(live.mode==='ensemble'?null:live.chatId,actorId,u,text);}
  await flush(u);
 }
 function install(){for(const name of ['messages','offlineChats']){const table=root.db?.[name];if(!table?.hook||table._memoryJournalHook)continue;table._memoryJournalHook=true;table.hook('creating',function(_key,row,tx){const u=S(root._wechatUid);this.onsuccess=id=>{const after=()=>root.setTimeout(()=>observe(name,{...row,id},u).catch(e=>console.warn('[记忆账本]',e.message)),0);tx?.on?.('complete',after);};});table.hook('updating',function(changes,id,row,tx){if(!Object.prototype.hasOwnProperty.call(changes,'content')||changes.content===row.content)return;const u=S(root._wechatUid);this.onsuccess=()=>{tx?.on?.('complete',()=>root.setTimeout(()=>observe(name,{...row,...changes,id},u).catch(e=>console.warn('[记忆账本]',e.message)),0));};});}}
 async function forgotten(u){active(u);return (await owned(root.db.memories,u)).filter(m=>!m.deleted&&!m.isDeleted&&m.status!=='archived'&&root.WanWanMemory.getDecayPercent(m)<=0).sort((a,b)=>(a.sourceStartTime||a.sourceAt||0)-(b.sourceStartTime||b.sourceAt||0));}
 async function entries(u){if(S(u)!==S(root._wechatUid))return'';const state=await sync(u),old=await forgotten(u);return '<div class="memory-journal-entries"><button class="memory-journal-entry" data-memory-journal="pending"><strong>未完成的事</strong><span>'+state.items.filter(i=>i.status!=='done').length+' 件待完成 · 时间与原文</span></button><button class="memory-journal-entry" data-memory-journal="forgotten"><strong>沉入记忆深处</strong><span>'+old.length+' 条衰减至零 · 可唤回</span></button></div>';}
 async function toggle(u,id){return serial(async()=>{active(u);const state=await read(u),item=state.items.find(i=>i.id===id);if(!item)throw Error('事项已移除');item.status=item.status==='done'?'pending':'done';item.completedAt=item.status==='done'?now():null;item.completion=item.status==='done'?{kind:'manual',quote:'手动确认'}:null;await root.db.config.put({key:key(u),value:state});});}
 async function source(u,item){active(u);for(const link of item.links||[]){
  if(link.memoryId!=null){const memory=await root.db.memories.get(link.memoryId);active(u);if(memory&&S(memory.ownerUid)===S(u)){const result=await root.WanWanMemory.showOriginal(memory.id);if(result?.ok)return result;}}
  if(link.runId!=null){const run=await root.db.memoryRuns.get(link.runId);active(u);if(run&&S(run.ownerUid)===S(u))return root.WanWanMemory.showRunOriginal(run.id);}
 }throw Error('原文已移除，事项仍保留');}
 async function completionSource(u,item){
  active(u);const proof=item.completion;if(!proof||proof.kind==='manual'){root.toast('这条事项由你手动确认完成');return;}
  if(proof.kind==='summary')return source(u,{links:[{runId:proof.runId,memoryId:proof.memoryId}]});
  const row=(await ownedDialogue(proof.table,u)).find(r=>r.id===proof.id);active(u);
  if(!row||!visible(row.content).includes(proof.quote))throw Error('完成原文已修改或移除，保留的核对片段：'+proof.quote);
  const overlay=document.createElement('div');overlay.className='sheet-overlay memory-original-overlay';
  const modal=document.createElement('div');modal.className='center-modal memory-original-modal';modal.innerHTML='<div class="sheet-title">完成依据</div><div class="memory-original-info">'+esc(date(row.createdAt))+'</div><div class="memory-original-text">'+esc(row.content)+'</div><div class="sheet-actions"><button class="btn-ghost btn-full">关闭</button></div>';
  document.getElementById('app').append(overlay,modal);requestAnimationFrame(()=>{overlay.classList.add('show');modal.classList.add('show');});const close=()=>{overlay.remove();modal.remove();};overlay.onclick=close;modal.querySelector('button').onclick=close;
 }
 async function show(kind,u){active(u);const old=document.getElementById('memory-journal-page');old?.remove();const page=document.createElement('div');page.id='memory-journal-page';page.className='full-page memory-page';page.innerHTML='<div class="page-header"><button class="header-back" aria-label="返回">‹</button><span class="header-title">'+(kind==='forgotten'?'沉入记忆深处':'未完成的事')+'</span></div><div class="memory-scroll memory-journal-body"></div>';root.openPage(page);page.querySelector('.header-back').onclick=()=>{root.closePage(page.id);document.getElementById('memory-page')?._refreshMemory?.();};let tab='pending';
  const render=async()=>{active(u);const chars=await root.db.characters.toArray(),names=id=>chars.find(c=>c.id===id)?.nick||chars.find(c=>c.id===id)?.name||'角色';let rows=kind==='forgotten'?await forgotten(u):(await sync(u)).items.filter(i=>tab==='all'||(tab==='done'?i.status==='done':i.status!=='done')).sort((a,b)=>S(a.dueDay||a.createdDay||'9999').localeCompare(S(b.dueDay||b.createdDay||'9999'))||(a.dueMinutes??9999)-(b.dueMinutes??9999)||(a.createdAt||0)-(b.createdAt||0));active(u);if(!page.isConnected)return;
   page.querySelector('.memory-journal-body').innerHTML=(kind==='pending'?'<div class="memory-journal-tabs">'+[['pending','待完成'],['done','已完成'],['all','全部']].map(([k,label])=>'<button class="btn-ghost btn-sm '+(tab===k?'is-selected':'')+'" data-tab="'+k+'">'+label+'</button>').join('')+'</div>':'<p class="memory-panel-sub">衰减为零仍保留原文；再次被提起或手动唤回后恢复到 80%。</p>')+'<div class="memory-journal-timeline">'+(rows.map((r,index)=>kind==='pending'?'<article class="memory-journal-item '+(r.status==='done'?'is-done':'')+'"><time>'+(r.dueDay?'约定 '+esc(r.dueDay)+' '+esc(r.dueTime):'记录 '+esc(r.createdAt?date(r.createdAt):r.createdDay||'日期待核对'))+'</time><div class="memory-journal-line"><button class="memory-journal-check" data-toggle="'+index+'" aria-label="'+(r.status==='done'?'重新打开':'标记完成')+'">'+(r.status==='done'?'✓':'○')+'</button><strong>'+esc(r.title)+'</strong></div><p>'+esc(r.actorIds.map(names).join('、'))+(r.needsReview?' · 来自旧摘要，时间待核对':'')+'</p>'+(r.status==='done'?'<p>完成记录 '+esc(date(r.completedAt))+' · '+esc(r.completion?.quote)+'</p>':'')+'<button class="btn-ghost btn-sm" data-source="'+index+'">定位原文</button>'+(r.status==='done'?'<button class="btn-ghost btn-sm" data-proof="'+index+'">完成依据</button>':'')+'</article>':'<article class="memory-journal-item"><time>'+esc(date(r.sourceStartTime||r.sourceAt))+'</time><strong>'+esc(r.title)+'</strong><p>'+esc(withoutPending(r.content).slice(0,160))+'</p><p>'+esc(names(r.charId))+'</p><button class="btn-ghost btn-sm" data-recall="'+index+'">唤回到80%</button> <button class="btn-ghost btn-sm" data-source="'+index+'">定位原文</button></article>').join('')||'<div class="memory-empty">这里暂时没有记录</div>')+'</div>';
   page.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render().catch(e=>root.toast(e.message));});
   page.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>toggle(u,rows[Number(b.dataset.toggle)].id).then(render).catch(e=>root.toast(e.message)));
   page.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>{const r=rows[Number(b.dataset.source)];Promise.resolve(kind==='forgotten'?root.WanWanMemory.showOriginal(r.id):source(u,r)).catch(e=>root.toast(e.message));});
   page.querySelectorAll('[data-proof]').forEach(b=>b.onclick=()=>completionSource(u,rows[Number(b.dataset.proof)]).catch(e=>root.toast(e.message)));
   page.querySelectorAll('[data-recall]').forEach(b=>b.onclick=async()=>{try{active(u);const m=await root.db.memories.get(rows[Number(b.dataset.recall)].id);if(S(m?.ownerUid)!==S(u))throw Error('记忆归属已变化');active(u);root.WanWanMemory.recallMemory(m);await root.db.memories.update(m.id,{decayPercent:80,lastRecalledAt:m.lastRecalledAt,status:m.status});await render();}catch(e){root.toast(e.message);}});
  };await render();
 }
 // Called inside the encounter deletion transaction, alongside its original rows.
 async function removeEnsembleSources(owner,rows,runs,memories) {
  active(owner);
  const state=await read(owner);
  for (const item of state.items) {
   item.links=item.links.filter(link=>!runs.has(link.runId)&&!memories.has(link.memoryId));
   const completion=item.completion;
   if (completion && (completion.table==='offlineChats'&&rows.has(completion.id) ||
     runs.has(completion.runId) || memories.has(completion.memoryId))) {
    item.status='pending';
    delete item.completion;
    delete item.completedAt;
   }
  }
  state.items=state.items.filter(item=>item.manual || item.links.length);
  for (const id of runs) delete state.seen['run:'+id];
  for (const id of memories) delete state.seen['memory:'+id];
  await root.db.config.put({key:key(owner),value:state});
 }
 root.MemoryJournal={removeEnsembleSources,sync,entries,show,prepare,capture,flush,observe,extract,hasGroundedPending,withoutPending,futureOnly,visible,clockOf,read,forgotten,toggle,install};
 root.document?.addEventListener('wanwan-wechat-identity-changed',()=>document.getElementById('memory-journal-page')?.remove());root.waitForDB?.().then?.(install).catch?.(()=>{});
})(window);
