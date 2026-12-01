/* Actor-owned evidence for relation generation. Reading never recalls or rewrites memories. */
(function(root){
  'use strict';
  const C=root.RelationshipCore,s=x=>String(x??''),key=p=>C.personKey(p);
  const hash=text=>{let n=2166136261;for(const ch of text)n=Math.imul(n^ch.charCodeAt(0),16777619);return(n>>>0).toString(16);};
  const signature=m=>hash(JSON.stringify([m.ownerUid,m.charId,m.title,m.content,m.summary,m.text,m.sourceAt,m.sourceEndTime,m.createdAt,m.visibility,m.timeMode,m.chronology?.events,m.status==='archived',m.deleted,m.isDeleted,m.replacedAt]));
  const active=uid=>{if(s(root._wechatUid)!==s(uid))throw Error('微信账号已切换');};
  const dimensions=['我知道的基本情况','鲜明性格','说话和表达方式','日常习惯与行为特点','已知喜好','厌恶和禁忌','我欣赏和喜欢的地方','我反感、警惕或不信任的地方','能力、目标和在意的事','他对我及对别人的区别','相处方式与边界','形成认识的关键经历','目前的整体印象','尚不了解、存疑与曾经误解'];
  const viewsKey=(uid,actor)=>'relmap:views:'+uid+':'+key(actor);
  async function collect(uid,actor,state){
    active(uid);const db=root.db,person=state.people.find(p=>key(p)===key(actor));
    if(!person||actor.kind!=='character')throw Error('请选择角色档案');
    const profile=await db.characters.get(person.id);if(!profile||profile.deleted||profile.isDeleted||profile.ownerUid!=null&&s(profile.ownerUid)!==s(uid))throw Error('角色档案不可用');
    let lore='';
    const sources=[];
    let profileText=[profile.description,profile.personality,profile.scenario,profile.role,lore].filter(Boolean).join('\n').slice(0,36000);

    let memories=[];if(db.memories?.where){const ids=[person.id];if(typeof person.id==='number')ids.push(s(person.id));memories=await db.memories.where('charId').anyOf(ids).toArray();}else memories=await db.memories?.toArray()||[];
    active(uid);const now=root.TimeWorld?.getNow?.()??Date.now();
    const ambiguousActor=state.people.filter(p=>p.kind==='character'&&s(p.id)===s(person.id)).length>1;
    memories=memories.filter(m=>(m.charId===person.id||!ambiguousActor&&s(m.charId)===s(person.id))&&s(m.ownerUid)===s(uid)&&s(m.charId)===s(person.id)&&!m.deleted&&!m.isDeleted&&m.status!=='archived'&&m.visibility!=='private'&&(!m.replacedAt||Number(m.replacedAt)>now)&&Number(m.sourceEndTime||m.sourceAt||m.createdAt||0)<=(m.timeMode==='real'?Date.now():now));
    if(root.getLorebookContext)lore=s(await root.getLorebookContext(person.id,[{role:'user',content:profileText+'\n'+memories.slice(-20).map(m=>s(m.title)+' '+s(m.content||m.summary)).join('\n').slice(0,10000)}]));active(uid);
    profileText=[profileText,lore].filter(Boolean).join('\n').slice(0,48000);
    if(profileText.trim())sources.push({id:'profile:'+key(actor),kind:'profile',text:profileText});
    const aliases=state.people.filter(p=>key(p)!==key(actor)).map(p=>[p.name,...(p.aliases||[])].filter(Boolean));
    const text=m=>[m.title,m.content||m.summary||m.text].filter(Boolean).join('\n');
    const score=m=>Math.min(10,Number(m.importance)||0)+aliases.filter(a=>a.some(n=>text(m).includes(n))).length*5;
    // Spread the budget across named people before filling with the most relevant recent memories.
    const ordered=[],seen=new Set(),sorted=memories.slice().sort((a,b)=>score(b)-score(a)||Number(b.sourceAt||b.createdAt)-Number(a.sourceAt||a.createdAt));
    for(const names of aliases){const m=sorted.find(m=>names.some(n=>text(m).includes(n)));if(m&&!seen.has(s(m.id))){seen.add(s(m.id));ordered.push(m);}}
    for(const m of sorted)if(!seen.has(s(m.id))){seen.add(s(m.id));ordered.push(m);}
    let budget=42000;for(const m of ordered){if(budget<100)break;const content=text(m).slice(0,Math.min(6000,budget));if(!content.trim())continue;budget-=content.length;sources.push({id:'memory:'+s(m.id),kind:'memory',at:m.sourceEndTime||m.sourceAt||null,chronology:root.MemoryChronology?{clock:root.MemoryChronology.info(m).clock,sourceRange:root.MemoryChronology.info(m).sourceRange,events:root.MemoryChronology.info(m).events.slice(0,16).map(e=>({occurredOn:e.occurredOn,recordedAt:e.recordedAt,clock:e.clock,kind:e.kind,sourceIndex:e.sourceIndex,quote:s(e.quote).slice(0,240)}))}:undefined,timeMode:m.timeMode||'virtual',sourceType:m.sourceType||'memory',participants:m.participants||[],text:content});}
    return{profile,person,sources,memoryRows:memories.filter(m=>sources.some(x=>x.id==='memory:'+s(m.id))).map(m=>({id:m.id,signature:signature(m)})),profileText,memoryCount:sources.filter(x=>x.kind==='memory').length,totalMemories:memories.length,fingerprint:hash(JSON.stringify({profileText,memories:memories.map(m=>[typeof m.id+":"+s(m.id),signature(m)]).sort((a,b)=>a[0].localeCompare(b[0]))}))};
  }
  function evidence(input,sources){
    const quote=s(input?.quote??input?.evidence).trim(),ids=input?.sourceIds||input?.sources;
    if(quote.length<2)return null;
    const source=sources.find(x=>(!Array.isArray(ids)||ids.includes(x.id))&&x.text.includes(quote));
    return source?{quote,sourceIds:[source.id]}:null;
  }
  async function perspectives(uid,actor){active(uid);return(await root.db.config.get(viewsKey(uid,actor)))?.value||{entries:[]};}
  root.RelationshipKnowledge={collect,evidence,perspectives,viewsKey,hash,signature,active,dimensions};
})(window);
