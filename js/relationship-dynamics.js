/* Relationship changes ride the existing reply API; commit only after matching dialogue is saved. */
(function(root){
  'use strict';
  const C=root.RelationshipCore,s=x=>String(x??''),key=p=>C.personKey(p),ref=p=>({kind:p.kind,id:p.id});
  const pendingKey=uid=>'relmap:pending:'+uid,active=uid=>{if(s(root._wechatUid)!==s(uid))throw Error('微信账号已切换');};
  let queue=Promise.resolve();
  const serialized=fn=>{const task=queue.catch(()=>{}).then(fn);queue=task;return task;};
  function replyText(raw){try{const parts=[];const walk=x=>{if(typeof x==='string')parts.push(x);else if(Array.isArray(x))x.forEach(walk);else if(x&&typeof x==='object')Object.values(x).forEach(walk);};walk(JSON.parse(raw));return parts.join('\n');}catch{return raw;}}
  function decorate(opts,facts){
    if(opts.noRelationshipUpdates||opts.noRelationshipContext||!facts.roleKnowledge.length||!['chat','story','group','ensemble','sms'].includes(facts.scene)||opts.shiliAllowBackground||opts.relationshipAtTime!=null||opts.shiliAtTime!=null)return opts;
    opts.relationshipUpdateContext={ownerUid:facts.ownerUid,actors:facts.roleKnowledge.map(x=>x.actor),startedAt:Date.now(),chatId:opts.shiliChatId??opts.chatId,groupId:opts.shiliGroupId};
    if(opts.responseJsonSchema?.schema?.type==='object'){
      const schema=JSON.parse(JSON.stringify(opts.responseJsonSchema.schema));
      const person={type:'object',properties:{kind:{type:'string',enum:['character','npc','user']},id:{anyOf:[{type:'string'},{type:'number'}]}},required:['kind','id'],additionalProperties:false};
      schema.properties={...schema.properties,relationshipUpdates:{type:'array',items:{type:'object',properties:{from:person,to:person,delta:{type:'number'},reason:{type:'string'},evidence:{type:'string'},addLabels:{type:'array',items:{type:'string'}},removeLabels:{type:'array',items:{type:'string'}}},required:['from','to','delta','reason','evidence','addLabels','removeLabels'],additionalProperties:false}}};
      schema.required=[...new Set([...(schema.required||[]),'relationshipUpdates'])];
      opts.responseJsonSchema={...opts.responseJsonSchema,schema};
    }

    opts.system+='\n【关系随本轮互动变化】在正常回复中自然推进剧情。仅当本轮实际表达或行动使关系发生变化，附 relationshipUpdates 数组：每项 {from:{kind,id},to:{kind,id},delta:-5到5,reason:"变化原因",evidence:"本轮最终可见的reply或speech正文中的原句，不能引用chain、thought或状态栏",addLabels:["新增身份"],removeLabels:["结束的身份"]}。from 必须是当前实际发言角色，to 使用关系资料中的身份。没有变化返回空数组。温和正向互动可增加1到2，明显信任/冲突按证据增减，不因单纯时间流逝机械扣分。不得自动推断互相喜欢/情侣或传播其他人的秘密。若正常回复格式为JSON，将 relationshipUpdates 作为顶层附加字段；若为纯正文，在末尾添加 <relationship-updates>JSON数组</relationship-updates>。保持原回复结构，附加数据不写入用户可见正文。';
    return opts;
  }
  async function markBoundary(opts){
    const ctx=opts.relationshipUpdateContext;if(!ctx)return;
    ctx.boundaries={};for(const n of ['messages','offlineChats','groupMessages','smsMessages']){const t=root.db[n];if(!t)continue;let last;if(t.orderBy)last=await t.orderBy('id').last();else last=(await t.toArray()).at(-1);ctx.boundaries[n]=Number(last?.id)||0;}
    active(ctx.ownerUid);
  }
  async function capture(raw,opts){
    if(!opts.relationshipUpdateContext)return raw;
    const ctx=opts.relationshipUpdateContext,uid=s(ctx.ownerUid);active(uid);
    let clean=s(raw),updates=[];
    clean=clean.replace(/<relationship-updates>\s*([\s\S]*?)\s*<\/relationship-updates>/gi,(_all,json)=>{try{const p=JSON.parse(json);if(Array.isArray(p))updates.push(...p);}catch{}return '';}).trim();
    try{const p=JSON.parse(clean);if(p&&typeof p==='object'&&!Array.isArray(p)&&Object.hasOwn(p,'relationshipUpdates')){if(Array.isArray(p.relationshipUpdates))updates.push(...p.relationshipUpdates);delete p.relationshipUpdates;clean=JSON.stringify(p);}}catch{}
    if(!updates.length)return clean;
    const state=await root.RelationshipGardenHost.createStorage(C).get(uid);active(uid);
    const actors=new Set(ctx.actors.map(key)),visible=replyText(clean),normalized=[];
    for(const u of updates.slice(0,24)){
      try{
        if(!u||!actors.has(key(u.from)))continue;
        const from=state.people.find(p=>key(p)===key(u.from));
        let to=u.to&&state.people.find(p=>key(p)===key(u.to));
        if(!to&&u.targetName){const matches=state.people.filter(p=>[p.name,...(p.aliases||[])].includes(s(u.targetName)));if(matches.length===1)to=matches[0];}
        const evidence=s(u.evidence).trim(),reason=s(u.reason).trim();
        if(!from||!to||key(from)===key(to)||evidence.length<4||!visible.includes(evidence)||!reason)continue;
        const delta=Math.max(-5,Math.min(5,Number(u.delta)||0));
        const labels=arr=>Array.isArray(arr)?[...new Set(arr.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().slice(0,60)))].slice(0,8):[];
        const addLabels=labels(u.addLabels),removeLabels=labels(u.removeLabels);
        if(!delta&&!addLabels.length&&!removeLabels.length)continue;
        normalized.push({from:ref(from),to:ref(to),delta,reason:reason.slice(0,600),evidence,addLabels,removeLabels});
      }catch{}
    }
    if(normalized.length)try{await serialized(async()=>{
      active(uid);const cfg=pendingKey(uid),prior=(await root.db.config.get(cfg))?.value||[];
      await root.db.config.put({key:cfg,value:[...prior.filter(p=>Date.now()-p.startedAt<864e5),{...ctx,id:C.uid(),updates:normalized}].slice(-30)});active(uid);
    });}catch(error){active(uid);console.warn('[关系变化暂存]',error.message);}
    return clean;
  }
  async function storedDialogue(uid){
    const db=root.db,out=[];const chats=await db.chats?.toArray()||[];
    const allowed=new Map(chats.filter(c=>s(c.ownerUid)===uid).map(c=>[s(c.id),c]));
    const groups=new Map((await db.groups?.toArray()||[]).filter(g=>s(g.ownerUid)===uid).map(g=>[s(g.id),g]));
    const sms=new Map((await db.smsConversations?.toArray()||[]).filter(c=>s(c.ownerUid)===uid).map(c=>[s(c.id),c]));
    for(const tableName of ['messages','offlineChats','groupMessages','smsMessages']){
      const table=db[tableName];if(!table)continue;
      let rows;if(table.orderBy)rows=await table.orderBy('id').reverse().limit(300).toArray();else rows=(await table.toArray()).slice(-300);
      for(const row of rows){
        if(row.deleted||row.isDeleted||row.role==='user'||row.direction==='outgoing')continue;
        const chat=allowed.get(s(row.chatId));
        const group=groups.get(s(row.groupId)),conversation=sms.get(s(row.conversationId));
        if(row.ownerUid!=null?s(row.ownerUid)!==uid:!chat&&!group&&!conversation)continue;
        let charId=row.charId??row.senderId??chat?.charId??conversation?.charId;
        if(charId==null&&row.direction==='incoming'&&db.smsConversations){const c=await db.smsConversations.get(row.conversationId);if(s(c?.ownerUid)!==uid)continue;charId=c.charId;}
        if(charId==null)continue;
        if(tableName==='offlineChats' && row.mode==='ensemble') {
          if (row.ensembleDraft) continue;
          if(!root.WanWanMemory?.getEnsembleEvidence)continue;
          for(const actorId of new Set(row.presentCharIds||[])){
            const scoped=await root.WanWanMemory.getEnsembleEvidence([row],actorId,uid,root.TimeWorld?.getNow?.()??Date.now());
            if(scoped.length)out.push({table:tableName,id:row.id,charId:actorId,chatId:row.chatId,groupId:row.groupId,createdAt:row.realCreatedAt||row.createdAt,text:scoped.filter(x=>(x.speakerId===undefined||x.speakerId===actorId)&&!/^[(（]心[)）]/.test(x.content)).map(x=>x.content).join('\n'),row});
          }
          continue;
        }
        out.push({table:tableName,id:row.id,charId,chatId:row.chatId,groupId:row.groupId,createdAt:row.realCreatedAt||row.createdAt,text:replyText(s(row.content||row.text)),row});
      }
    }
    active(uid);return out;
  }
  async function applyPending(uid){
    active(uid);const db=root.db,pk=pendingKey(uid),pending=(await db.config.get(pk))?.value||[];if(!pending.length)return 0;
    const messages=await storedDialogue(uid);if(!messages.length)return 0;
    const state=await root.RelationshipGardenHost.createStorage(C).get(uid);active(uid);
    let changed=0;
    await db.transaction('rw',db.config,db.relationships,db.characters,...(db.npcCharacters?[db.npcCharacters]:[]),...['messages','offlineChats','groupMessages','smsMessages'].map(n=>db[n]).filter(Boolean),async()=>{
      active(uid);const current=(await db.config.get(pk))?.value||[],remaining=[],cfgKey='relmap:garden:'+uid;
      const garden=(await db.config.get(cfgKey))?.value||C.empty(uid),rows=(await db.relationships.toArray()).filter(e=>s(e.ownerUid)===uid);
      const currentPeople=new Set((await db.characters.toArray()).filter(p=>!p.deleted&&!p.isDeleted&&(p.type==='user'?s(p.id)===uid:p.ownerUid==null||s(p.ownerUid)===uid)).map(p=>key({kind:p.type==='user'?'user':p.type==='npc'?'npc':'character',id:p.id})));
      for(const p of await db.npcCharacters?.toArray()||[])if(s(p.ownerUid)===uid&&!p.deleted&&!p.isDeleted)currentPeople.add(key({kind:'npc',id:p.id}));
      const history=[...(garden.history||[])],snapshots=[...(garden.snapshots||[])],before=state.edges;
      for(const task of current){
        if(Date.now()-task.startedAt>864e5)continue;
        const unresolved=[];
        for(const u of task.updates){
          if(!currentPeople.has(key(u.from))||!currentPeople.has(key(u.to)))continue;
          const proof=messages.find(m=>Number(m.id)>(task.boundaries?.[m.table]??Number.MAX_SAFE_INTEGER)&&(m.charId===u.from.id||state.people.filter(p=>p.kind==='character'&&s(p.id)===s(u.from.id)).length===1&&s(m.charId)===s(u.from.id))&&(task.chatId==null||s(m.chatId)===s(task.chatId))&&(task.groupId==null||s(m.groupId)===s(task.groupId))&&m.text.includes(u.evidence));
          if(!proof){unresolved.push(u);continue;}
          const fresh=await db[proof.table].get(proof.id);if(!fresh||fresh.deleted||!replyText(s(fresh.content||fresh.text)).includes(u.evidence))continue;
          if(proof.table==='offlineChats' && fresh.mode==='ensemble'){
            if (fresh.ensembleDraft) continue;
            const scoped=await root.WanWanMemory?.getEnsembleEvidence?.([fresh],u.from.id,uid,root.TimeWorld?.getNow?.()??Date.now())||[];
            if(!scoped.filter(x=>(x.speakerId===undefined||x.speakerId===u.from.id)&&!/^[(（]心[)）]/.test(x.content)).map(x=>x.content).join('\n').includes(u.evidence))continue;
            const target=state.people.find(p=>key(p)===key(u.to));
            if(new Set(fresh.presentCharIds||[]).size>2 && ![target?.name,...(target?.aliases||[])].filter(Boolean).some(n=>u.evidence.includes(n)))continue;
          }
          const eventId='chat:'+proof.table+':'+s(proof.id)+':'+key(u.from)+':'+key(u.to);
          if(history.some(h=>h.id===eventId))continue;
          let row=rows.find(e=>e.sourceRef&&e.targetRef?key(e.sourceRef)===key(u.from)&&key(e.targetRef)===key(u.to):s(e.charId)===s(u.from.id)&&s(e.targetId)===s(u.to.id));
          if(row?.manualLock||row?.visibility==='private')continue;
          if(!state.people.some(p=>key(p)===key(u.to)))continue;
          const facets=C.normalizeFacets(row?.facets??row?.labels,row?.visibility||'participants',row?.type||'认识');
          for(const f of facets)if(u.removeLabels.includes(f.label))f.status='past';
          for(const label of u.addLabels){const old=facets.find(f=>f.label===label);if(old)old.status='active';else facets.push(...C.normalizeFacets([label],'participants'));}
          if(facets.length>20)continue;
          const oldAffinity=Number(row?.affinity)||0,affinity=Math.max(0,Math.min(100,oldAffinity+u.delta));
          row={...(row||{}),ownerUid:uid,charId:u.from.id,targetId:u.to.id,sourceRef:u.from,targetRef:u.to,targetName:state.people.find(p=>key(p)===key(u.to)).name,type:facets.filter(f=>f.status!=='past').map(f=>f.label).join(' · ')||'认识',category:C.inferCategory(facets),facets,labels:facets.map(f=>f.label),affinity,desc:'最新变化：'+u.reason+(row?.desc?'\n\n此前记录：'+s(row.desc).slice(0,1400):''),visibility:row?.visibility||'participants',manualLock:false,source:'relationship-chat',evidence:u.evidence,sourceTable:proof.table,sourceMessageId:proof.id,relationshipAt:Number(fresh.createdAt)||root.TimeWorld?.getNow?.()||Date.now(),relationshipTimeMode:fresh.timeMode||'virtual',createdAt:row?.createdAt||Date.now(),updatedAt:Date.now()};
          const newRow=!row.id;row.id=await db.relationships.put(row);if(newRow)rows.push(row);
          const at=new Date(root.TimeWorld?.getNow?.()??Date.now()).toISOString();
          history.push({id:eventId,from:u.from,to:u.to,before:oldAffinity,after:affinity,reason:u.reason,at,timeMode:'virtual',evidence:u.evidence,source:proof.table,sourceId:s(proof.id)});changed++;
        }
        if(unresolved.length)remaining.push({...task,updates:unresolved});
      }
      if(changed){
        if(!snapshots.length)snapshots.push({id:C.uid(),at:new Date(root.TimeWorld?.getNow?.()??Date.now()).toISOString(),timeMode:'virtual',edges:before});
        await db.config.put({key:cfgKey,value:{...garden,history:history.slice(-1000),snapshots:snapshots.slice(-100),revision:(garden.revision||0)+1}});
      }
      await db.config.put({key:pk,value:remaining});active(uid);
    });
    if(changed)root.dispatchEvent(new CustomEvent('relmap:changed',{detail:{ownerUid:uid}}));return changed;
  }
  function flush(uid=s(root._wechatUid)){return serialized(()=>applyPending(s(uid)));}
  function install(){
    const db=root.db;if(!db)return;
    for(const name of ['messages','offlineChats','groupMessages','smsMessages']){
      const table=db[name];if(!table?.hook||table._relationshipHook)continue;table._relationshipHook=true;
      table.hook('creating',function(_id,_row,tx){const owner=s(root._wechatUid);const after=()=>{root.setTimeout?.(()=>flush(owner).catch(e=>console.warn('[关系变化]',e.message)),0);};tx?.on?.('complete',after);});
    }
  }
  root.RelationshipDynamics={decorate,markBoundary,capture,flush,install};
  root.waitForDB?.().then?.(install).catch?.(()=>{});
})(window);
