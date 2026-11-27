const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../../relmap-v4-full/core.js'),{fixture}=require('./fixture.cjs');
test('native typed refs, ambiguous old IDs quarantined, zero and privacy retained',async()=>{
  const f=fixture(),r=new C.Repository(f.host.createStorage(C));await r.open('11');
  // Character 2 and NPC 2 are distinct. An untyped legacy source 2 is not guessed.
  assert.equal(r.read().diagnostics.ambiguousEdges,1);assert.equal(r.read().edges.length,0);
  f.data.relationships[0].sourceRef={kind:'character',id:2};f.data.relationships[0].targetRef={kind:'user',id:11};
  await r.open('11');assert.equal(r.read().edges[0].affinity,0);assert.equal(r.read().people.length,4);
  await r.upsertEdge({...r.read().edges[0],label:'挚友'});
  assert.equal(f.data.relationships[0].trust,75);assert.equal(f.data.relationships[0].privateFeeling,'不得注入');assert.equal(f.data.relationships[0].hiddenNote,'私密笔记');assert.equal(f.data.relationships[1].type,'另一账号秘密');
  assert.equal((await f.db.characters.get(2)).relations[0].type,'挚友');
  const raw=JSON.stringify(await f.host.actorContext(2));assert.ok(!raw.includes('不得注入')&&!raw.includes('另一账号秘密')&&!raw.includes('匿名内容'));
  assert.ok(r.read().events.some(e=>e.source==='拾礼'&&e.timeMode==='virtual'));assert.ok(!JSON.stringify(r.read()).includes('未确认礼物'));
});
test('forward/reverse independence, repeated reopen, stale writes and quota rollback',async()=>{
  const f=fixture();f.data.npcCharacters=[];const a=new C.Repository(f.host.createStorage(C)),b=new C.Repository(f.host.createStorage(C));await a.open('11');await b.open('11');
  const from={kind:'character',id:2},to={kind:'user',id:11};
  await a.upsertEdge({from:to,to:from,type:'friend',label:'反向',affinity:10,visibility:'private',locked:true});
  await assert.rejects(b.setSettings({timeMode:'real'}),/其他页面/);
  await a.removeEdge(from,to);assert.ok(f.data.relationships.some(e=>e.sourceRef?.kind==='user'));assert.ok(!f.data.relationships.some(e=>e.ownerUid==='11'&&e.charId===2));
  assert.deepEqual((await f.db.characters.get(2)).relations,[]);
  await a.open('11');assert.equal(a.read().edges.length,1);
  f.fail();const rev=a.read().revision;await assert.rejects(a.setSettings({timeMode:'real'}),/quota/);assert.equal(a.read().revision,rev);await a.setSettings({timeMode:'real'});
  f.data.relationships.find(e=>e.ownerUid==='11').affinity=12;await assert.rejects(a.setSettings({timeMode:'virtual'}),/其他页面变更/);
});
test('same-name/native string IDs, session changes, profiles round trip and deletion',async()=>{
  const f=fixture();f.data.npcCharacters=[];const r=new C.Repository(f.host.createStorage(C));await r.open('11');
  await f.host.saveProfile(await f.db.characters.get(2),{...(await f.db.characters.get(2)),relations:[{charId:11,type:'同桌',desc:'档案中修改'}]});
  await r.open('11');assert.equal(r.read().edges[0].label,'同桌');assert.equal(r.read().edges[0].affinity,0);
  assert.ok(r.read().people.some(p=>p.id==='02'));assert.equal(typeof r.read().people.find(p=>p.id==='02').id,'string');
  await f.host.saveProfile(await f.db.characters.get(2),{...(await f.db.characters.get(2)),relations:[]});await r.open('11');assert.equal(r.read().edges.length,0);
  f.root._wechatUid='22';await assert.rejects(r.setSettings({timeMode:'real'}),/账号已切换/);await r.open('22');assert.equal(r.read().people.length,2);assert.ok(!JSON.stringify(r.read()).includes('档案中修改'));
});
test('external sources read only, manual records durable, real/virtual clock and analysis cache',async()=>{
  const f=fixture();f.data.npcCharacters=[];const r=new C.Repository(f.host.createStorage(C));await r.open('11');
  const event={id:'manual:a',title:'两人见面',body:'真实的手动记录',at:'2020-01-01T00:00:00Z',timeMode:'real',source:'manual',sourceId:'a',people:[{kind:'character',id:2},{kind:'user',id:11}],knownBy:[],visibility:'participants'};
  await r.recordEvent(event);await r.open('11');assert.equal(r.read().events.filter(e=>e.id===event.id).length,1);
  const ctx=r.context({kind:'character',id:2});let calls=0;f.root.callAI=async(m,o)=>{calls++;assert.equal(o.noRelationshipContext,true);return'{"summary":"仅依据事实","suggestion":"继续记录"}'};
  await f.host.analyze(ctx);await f.host.analyze(ctx);assert.equal(calls,1);
  const group=await f.host.enrichOptions(f.db,{charId:2,shiliGroupId:4,shiliOwnerUid:'11'});assert.ok(!group.system.includes('真实的手动记录'));
  const priv=await f.host.enrichOptions(f.db,{charId:2,shiliOwnerUid:'11'});assert.ok(priv.system.includes('真实的手动记录'));
  const past=await f.host.enrichOptions(f.db,{charId:2,shiliAtTime:123});assert.equal(past.system,undefined);
  assert.equal((await f.host.getTime('virtual')).at,new Date(9999999).toISOString());assert.equal((await f.host.getTime('real')).timeMode,'real');
});
test('NPC creation cannot collide with native numeric IDs; private notes never become AI facts',async()=>{
  const f=fixture();f.data.npcCharacters=[];const npc=await f.host.createPerson('11',{name:'新人物'});assert.equal(typeof npc.id,'string');assert.ok(npc.id.startsWith('garden-npc-'));
  const r=new C.Repository(f.host.createStorage(C));await r.open('11');assert.equal(r.read().edges.length,1);
  const from={kind:'character',id:2},to={kind:'user',id:11};
  assert.ok(r.read().privateNotes[0].text.includes('私密笔记'));
  await r.setPrivateNote(from,to,'永不注入的用户笔记');await r.open('11');assert.equal(r.read().privateNotes[0].text,'永不注入的用户笔记');
  assert.ok(!JSON.stringify(r.context(from)).includes('永不注入'));assert.ok(!(await f.host.actorContext(2)).includes('永不注入'));
});
test('profile writes roll back atomically; deleted actors and switched-account AI results cannot leak',async()=>{
  const f=fixture();f.data.npcCharacters=[];f.fail();const char=await f.db.characters.get(2);
  await assert.rejects(f.host.saveProfile(char,{...char,name:'不应落盘',relations:[{charId:11,type:'新称谓'}]}),/quota/);
  assert.equal((await f.db.characters.get(2)).name,'阿月');assert.equal((await f.db.relationships.get(1)).type,'朋友');
  const r=new C.Repository(f.host.createStorage(C));await r.open('11');f.root.callAI=async()=>{f.root._wechatUid='22';return'{"summary":"过期的分析"}'};
  await assert.rejects(f.host.analyze(r.context({kind:'character',id:2})),/账号已切换/);assert.ok(!f.data.config.some(x=>x.key.startsWith('relmap:garden-analysis:')));
  f.root._wechatUid='11';await f.db.characters.delete(2);assert.equal(await f.host.actorContext(2),'');
});
test('legacy profile-only relations remain editable; deleting the final canonical edge does not resurrect them',async()=>{
 const f=fixture();f.data.npcCharacters=[];f.data.relationships=f.data.relationships.filter(e=>e.ownerUid!=='11');
 const char=await f.db.characters.get(2);char.relations=[{charId:11,type:'档案旧关系',affinity:0}];await f.db.characters.put(char);
 assert.equal((await f.host.profileRelations(2))[0].type,'档案旧关系');
 await f.host.saveProfile(char,{...char,relations:await f.host.profileRelations(2)});
 const r=new C.Repository(f.host.createStorage(C));await r.open('11');assert.equal(r.read().edges[0].affinity,0);
 await r.removeEdge({kind:'character',id:2},{kind:'user',id:11});assert.equal((await f.host.profileRelations(2)).length,0);
});
test('manual event editing/removal preserves source facts and repairs dependent plans/media',async()=>{
 const f=fixture();f.data.npcCharacters=[];const r=new C.Repository(f.host.createStorage(C));await r.open('11');
 const people=[{kind:'character',id:2},{kind:'user',id:11}],e={id:'manual:edit',title:'旧标题',body:'记录',at:'2020-01-01T00:00:00Z',timeMode:'real',source:'manual',sourceId:'edit',visibility:'participants',people,knownBy:[]};
 await r.recordEvent(e);await r.addPlan({title:'一起行动',at:e.at,timeMode:e.timeMode,people});const p=r.read().plans[0];await r.completePlan(p.id,e.id);
 await r.updateManualEvent(e.id,{...e,title:'新标题',timeMode:'virtual'});assert.equal(r.read().plans[0].status,'planned');
 await r.open('11');assert.equal(r.read().events.find(x=>x.id===e.id).title,'新标题');
 await assert.rejects(r.removeManualEvent('拾礼:9'),/只能/);await r.removeManualEvent(e.id);await r.open('11');assert.ok(!r.read().events.some(x=>x.id===e.id));assert.ok(r.read().events.some(x=>x.id==='拾礼:9'));
});
