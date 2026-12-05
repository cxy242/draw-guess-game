const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../../relmap-v4-full/core.js'),{fixture}=require('./fixture.cjs');
const actor={kind:'character',id:2},user={kind:'user',id:11};
function setup(){const f=fixture();
 for(const name of ['chats','messages','offlineChats','groupMessages','smsMessages']){f.data[name]=[];f.db[name]={toArray:async()=>structuredClone(f.data[name]),get:async id=>structuredClone(f.data[name].find(x=>x.id===id))};}
 class CustomEvent extends Event{constructor(type,{detail}={}){super(type);this.detail=detail}}
 const ctx=vm.createContext({window:f.root,console,Date,Map,Set,CustomEvent});
 for(const name of ['relationship-knowledge','relationship-dynamics','relationship-context-router','relationship-generation'])vm.runInContext(fs.readFileSync('js/'+name+'.js','utf8'),ctx);
 f.data.npcCharacters=[];f.data.relationships[0].manualLock=false;return f;
}
const output=(portrait='我记得林夏陪我练琴。')=>({people:[{key:'lin',name:'林夏',gender:'female',evidence:'林夏陪我练琴，我越来越信任她。'}],relations:[{from:actor,to:{npcKey:'lin'},facets:[{label:'朋友',visibility:'participants'},{label:'喜欢',visibility:'actor'}],affinity:72,description:'一起练琴后更信任她',evidence:'林夏陪我练琴，我越来越信任她。',sourceIds:['memory:20'],perspective:{portrait,knownFacts:['她会弹琴，愿意陪我练习'],unknowns:['她没有说过自己的家庭'],evidence:'林夏陪我练琴，我越来越信任她。'}}]});
test('one call combines persona and actor-owned memories, generates scored relations and permanent subjective profiles',async()=>{
 const f=setup();f.data.characters[2].description='阿月是一个喜欢钢琴的人。';
 f.data.memories.push({id:20,ownerUid:'11',charId:2,status:'active',sourceAt:123456,content:'林夏陪我练琴，我越来越信任她。'}, {id:21,ownerUid:'11',charId:'02',content:'另一个人的秘密',createdAt:123}, {id:22,ownerUid:'11',charId:2,visibility:'private',content:'用户私有秘密',createdAt:123}, {id:23,ownerUid:'11',charId:2,content:'未来秘密',sourceAt:99999999999999});
 let calls=0,received;f.root.callAI=async(messages,opts)=>{calls++;received=JSON.parse(messages[0].content);assert.equal(opts.maxTokens,24000);return JSON.stringify(output());};
 const result=await f.root.RelationshipGeneration.generate('11',actor,{force:true});
 assert.equal(calls,1);assert.equal(result.memoryCount,2);assert.equal(JSON.stringify(received).split('林夏陪我练琴，我越来越信任她。').length-1,1,'memory evidence is sent once, without duplicating the entire source body');assert.ok(received.sources.some(x=>x.id==='memory:20'));assert.ok(!JSON.stringify(received).includes('别人的秘密'));assert.ok(!JSON.stringify(received).includes('另一个人的秘密'));assert.ok(!JSON.stringify(received).includes('用户私有秘密'));assert.ok(!JSON.stringify(received).includes('未来秘密'));
 const lin=f.data.npcCharacters.find(x=>x.name==='林夏');assert.ok(lin);assert.equal(f.data.relationships.find(x=>x.targetId===lin.id).affinity,72);
 const K=f.root.RelationshipKnowledge,views=await K.perspectives('11',actor);assert.equal(views.entries[0].portrait,'我记得林夏陪我练琴。');assert.deepEqual(Array.from(views.entries[0].sourceIds),['memory:20']);
 await f.root.RelationshipGeneration.generate('11',actor);assert.equal(calls,1);
 const stamp=f.data.config.find(x=>x.key.startsWith('relmap:seed:'));stamp.value.updatedAt=Date.now()-3*864e5;
 f.root.callAI=async()=>{calls++;return JSON.stringify(output('自动刷新不应该改写这一份认识'));};await f.root.RelationshipGeneration.refreshDue('11');assert.equal(calls,1,'two days elapsed without changed evidence must not call API');assert.equal((await K.perspectives('11',actor)).entries[0].portrait,'我记得林夏陪我练琴。');
 await f.root.RelationshipGeneration.generate('11',actor,{force:true});assert.equal((await K.perspectives('11',actor)).entries[0].portrait,'自动刷新不应该改写这一份认识');
 const chat=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'林夏今天怎么样？'}],{charId:2});assert.ok(chat.system.includes('自动刷新不应该改写这一份认识'));
 const pub=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'林夏今天怎么样？'}],{charId:2,relationshipScene:'x'});assert.ok(!pub.system.includes('自动刷新不应该改写这一份认识'));
});
test('memory edited/deleted during generation cannot commit stale profiles or relationships; disk failure rolls everything back',async()=>{
 const f=setup();f.data.memories.push({id:20,ownerUid:'11',charId:2,content:'林夏陪我练琴，我越来越信任她。',createdAt:123});
 f.root.callAI=async()=>{f.data.memories=f.data.memories.filter(x=>x.id!==20);return JSON.stringify(output());};
 await assert.rejects(f.root.RelationshipGeneration.generate('11',actor,{force:true}),/记忆已修改或移除/);assert.equal(f.data.npcCharacters.length,0);
});
test('reply metadata is stripped, never changes relations before persistence, then changes next request and stays idempotent',async()=>{
 const f=setup(),D=f.root.RelationshipDynamics;f.data.chats.push({id:5,ownerUid:'11',charId:2});f.data.messages.push({id:1,chatId:5,role:'assistant',content:'谢谢你陪着我，我更信任你了。'});
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'我会陪你。'}],{charId:2,shiliChatId:5});assert.ok(opts.system.includes('relationshipUpdates'));
 const metadata={from:actor,to:user,delta:2,reason:'陪伴使信任提升',evidence:'谢谢你陪着我，我更信任你了。',addLabels:['挚友'],removeLabels:[]};
 const clean=await D.capture(JSON.stringify({reply:'谢谢你陪着我，我更信任你了。',relationshipUpdates:[metadata]}),opts);
 assert.equal(JSON.parse(clean).reply,metadata.evidence);assert.ok(!clean.includes('relationshipUpdates'));assert.equal(await D.flush('11'),0,'an old identical message is not proof of this reply');assert.equal(f.data.relationships[0].affinity,0);
 f.data.messages.push({id:2,chatId:5,role:'assistant',content:metadata.evidence});
 const next=await f.root.RelationshipContextRouter.prepare(f.db,[],{charId:2,shiliChatId:5});assert.equal(f.data.relationships[0].affinity,2);assert.ok(next.system.includes('挚友'));assert.equal(await D.flush('11'),0);
 const state=await f.host.createStorage(C).get('11');assert.equal(state.history.at(-1).sourceId,'2');assert.equal(state.history.at(-1).before,0);assert.equal(state.history.at(-1).after,2);
});
test('failed writes, locked relations, fabricated proof, another actor and account changes cannot overwrite a relation',async()=>{
 const f=setup(),D=f.root.RelationshipDynamics;f.data.chats.push({id:5,ownerUid:'11',charId:2});
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[],{charId:2,shiliChatId:5});
 const u={from:actor,to:user,delta:5,reason:'信任',evidence:'我愿意把这件事告诉你。',addLabels:[]};
 await D.capture('我愿意把这件事告诉你。<relationship-updates>'+JSON.stringify([u,{...u,from:{kind:'character',id:3}},{...u,evidence:'捏造的话从未说过'}])+'</relationship-updates>',opts);
 f.data.messages.push({id:2,chatId:5,role:'assistant',content:u.evidence});f.fail();await assert.rejects(D.flush('11'),/quota/);assert.equal(f.data.relationships[0].affinity,0);
 f.data.relationships[0].manualLock=true;assert.equal(await D.flush('11'),0);assert.equal(f.data.relationships[0].affinity,0);
 f.root._wechatUid='22';await assert.rejects(D.capture('reply',opts),/切换/);
});
test('actual strict JSON chat transport requests metadata legally and strips it before the original chat parser',async()=>{
 const f=setup();f.data.chats.push({id:5,charId:2,ownerUid:'11'});
 const source=fs.readFileSync('js/settings.js','utf8'),start=source.indexOf('async function fetchAI(cfg, messages, opts)'),end=source.indexOf('function readApiFormConfig',start);let sent;
 const schema={name:'test_reply',schema:{type:'object',properties:{reply:{type:'string'}},required:['reply'],additionalProperties:false}};
 f.root.runTrackedChatCompletion=async(_cfg,body)=>{sent=body;return{choices:[{message:{content:JSON.stringify({reply:'谢谢你，我现在很信任你。',relationshipUpdates:[{from:actor,to:user,delta:2,reason:'表达信任',evidence:'谢谢你，我现在很信任你。',addLabels:[],removeLabels:[]}]})}}]};};
 const ctx=vm.createContext({window:f.root,console,getToolSession:()=>({cache:{}}),getChatCompletionMessage:x=>x.choices[0].message,readAIResponseText:x=>x.choices[0].message.content});vm.runInContext(source.slice(start,end),ctx);
 const out=await ctx.fetchAI({url:'https://mock.invalid',key:'test'},[],{charId:2,shiliChatId:5,responseJsonSchema:schema});
 assert.ok(sent.response_format.json_schema.schema.required.includes('relationshipUpdates'));assert.equal(schema.schema.properties.relationshipUpdates,undefined);assert.deepEqual(JSON.parse(out),{reply:'谢谢你，我现在很信任你。'});
 f.data.messages.push({id:1,chatId:5,role:'assistant',content:JSON.parse(out).reply});await f.root.RelationshipDynamics.flush('11');assert.equal(f.data.relationships[0].affinity,2);
});
test('format retries describing the same saved sentence cannot apply intimacy twice',async()=>{
 const f=setup(),D=f.root.RelationshipDynamics;f.data.chats.push({id:5,ownerUid:'11',charId:2});
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[],{charId:2,shiliChatId:5});const u={from:actor,to:user,delta:2,reason:'表达信任',evidence:'谢谢你，我现在很信任你。',addLabels:[],removeLabels:[]};
 const raw=JSON.stringify({reply:u.evidence,relationshipUpdates:[u]});await D.capture(raw,opts);await D.capture(raw,opts);
 f.data.messages.push({id:1,chatId:5,role:'assistant',content:u.evidence});assert.equal(await D.flush('11'),1);assert.equal(f.data.relationships[0].affinity,2);
});
test('two-day refresh cannot replace fresh chat with an older memory, but a later memory can update that relationship',async()=>{
 const f=setup();const lin={id:'lin',ownerUid:'11',name:'林夏',gender:'female'};f.data.npcCharacters.push(lin);
 f.data.relationships.push({id:5,ownerUid:'11',charId:2,targetId:'lin',sourceRef:actor,targetRef:{kind:'npc',id:'lin'},type:'朋友',facets:[{label:'朋友',visibility:'participants'}],affinity:75,source:'relationship-chat',relationshipAt:500,visibility:'participants'});
 const stamp='relmap:seed:11:'+C.personKey(actor);f.data.config.push({key:stamp,value:{status:'done',updatedAt:Date.now()-3*864e5}});
 f.data.memories.push({id:20,ownerUid:'11',charId:2,sourceAt:100,content:'林夏陪我练琴，我越来越信任她。'});f.root.callAI=async()=>JSON.stringify(output());
 await f.root.RelationshipGeneration.refreshDue('11');assert.equal(f.data.relationships.find(r=>r.id===5).affinity,75);
 f.data.config.find(r=>r.key===stamp).value.updatedAt=Date.now()-3*864e5;f.data.memories.find(m=>m.id===20).sourceAt=600;
 await f.root.RelationshipGeneration.refreshDue('11');assert.equal(f.data.relationships.find(r=>r.id===5).affinity,72);
});

test('detailed familiarity dossier retains grounded sections and named-person tail beyond the old 1500-character limit',async()=>{
 const f=setup(),quote='林夏陪我练琴，我越来越信任她。';f.data.memories.push({id:20,ownerUid:'11',charId:2,sourceAt:100,content:quote});
 const portrait='我眼里的林夏。'.repeat(240)+'【长档案末尾：她愿意陪我练习】';
 f.root.callAI=async(messages)=>{const prompt=JSON.parse(messages[0].content);assert.match(prompt.perspectiveGuide.lengthGuide,/600–1000/);const o=output(portrait);Object.assign(o.relations[0].perspective,{familiarity:'熟悉',sections:[{title:'相处与习惯',content:'她会陪我练琴，我因此越来越信任她。',evidence:quote,sourceIds:['memory:20']},{title:'伪造私密信息',content:'这是没有证据的秘密',evidence:'不存在的证据'}]});return JSON.stringify(o);};
 await f.root.RelationshipGeneration.generate('11',actor,{force:true});const views=await f.root.RelationshipKnowledge.perspectives('11',actor);assert.equal(views.entries[0].familiarity,'熟悉');assert.equal(views.entries[0].sections.length,1);assert.equal(views.entries[0].portrait,portrait);
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'林夏是什么样的人？'}],{charId:2});assert.ok(opts.system.includes('【长档案末尾：她愿意陪我练习】'));assert.ok(opts.system.includes('相处与习惯'));assert.ok(!opts.system.includes('没有证据的秘密'));
 const pub=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'林夏是什么样的人？'}],{charId:2,relationshipScene:'x'});assert.ok(!pub.system.includes('长档案末尾'));
});

test('long dossiers share one request budget across actors without changing the saved full profiles',async()=>{
 const f=setup(),other={kind:'character',id:7},target={kind:'npc',id:'lin'};
 f.data.characters.push({id:7,type:'char',ownerUid:'11',name:'小北'});
 f.data.npcCharacters.push({id:'lin',ownerUid:'11',name:'林夏'});
 const entry={to:target,portrait:'长认识'.repeat(4000),knownFacts:['已知事实'.repeat(200)],unknowns:['未知'.repeat(250)],sections:Array.from({length:10},(_,i)=>({title:'维度'+i,content:'相处细节'.repeat(1000),evidence:'原句'.repeat(700)})),generatedAt:Date.now()};
 for(const a of [actor,other])f.data.config.push({key:f.root.RelationshipKnowledge.viewsKey('11',a),value:{entries:[structuredClone(entry)]}});
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'林夏来找你们。'}],{relationshipActorRefs:[actor,other],relationshipScene:'ensemble'});
 const facts=JSON.parse(opts.system.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);
 assert.equal(facts.roleKnowledge.length,2);
 assert.ok(facts.roleKnowledge.every(r=>r.subjectiveProfiles.length===1));
 assert.ok(facts.roleKnowledge.reduce((n,r)=>n+JSON.stringify(r.subjectiveProfiles).length,0)<=32000);
 assert.ok(facts.roleKnowledge.every(r=>r.subjectiveProfiles[0].portrait.length>1500));
 assert.equal((await f.root.RelationshipKnowledge.perspectives('11',actor)).entries[0].sections.length,10);
});

test('historical graph requests cannot borrow a character dossier learned later',async()=>{
 const f=setup(),r=new C.Repository(f.host.createStorage(C));await r.open('11');await r.snapshot('1970-01-01T01:00:00Z','virtual');
 f.data.config.push({key:f.root.RelationshipKnowledge.viewsKey('11',actor),value:{entries:[{to:user,portrait:'未来才知道的经历',generatedAt:Date.now()}]}});
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[],{charId:2,shiliAtTime:3600001});
 assert.ok(opts.system.includes('朋友'));assert.ok(!opts.system.includes('未来才知道的经历'));
});

test('reusing request options does not treat a previously injected name as a fresh mention or speaker',async()=>{
 const f=setup();
 const first=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'阿月今天怎么样？'}],{});
 assert.ok(first.system.includes('阿月'));
 const next=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'今天的天气如何？'}],{system:first.system});
 assert.ok(!next.system.includes('<relationship-context>'));
});

test('ensemble HTTP request carries A-to-B and A-to-C feelings plus B-owned reverse knowledge, never swaps dossiers',async()=>{
 const f=setup(),b={kind:'character',id:7},c={kind:'character',id:9};
 f.data.characters.push({id:7,type:'char',ownerUid:'11',name:'小北'},{id:9,type:'char',ownerUid:'11',name:'阿南'});
 for(const [who,entries]of [[actor,[{to:b,portrait:'我不信任小北，仍反感他之前的挑衅。',knownFacts:[],unknowns:[],sections:[]},{to:c,portrait:'我欣赏阿南的体贴。',knownFacts:[],unknowns:[],sections:[]}]],[b,[{to:actor,portrait:'我对阿月仍有敌意，不愿向她坦白。',knownFacts:[],unknowns:[],sections:[]}]]])f.data.config.push({key:f.root.RelationshipKnowledge.viewsKey('11',who),value:{entries}});
 const chronology=vm.createContext({window:f.root,Intl,Date});vm.runInContext(fs.readFileSync('js/memory-chronology.js','utf8'),chronology);
 const source=fs.readFileSync('js/settings.js','utf8'),start=source.indexOf('async function fetchAI(cfg, messages, opts)'),end=source.indexOf('function readApiFormConfig',start);let sent;
 f.root.runTrackedChatCompletion=async(_cfg,body)=>{sent=body;return{choices:[{message:{content:'各人仍保持自己的态度。'}}]}};
 const ctx=vm.createContext({window:f.root,console,getToolSession:()=>({cache:{}}),getChatCompletionMessage:x=>x.choices[0].message,readAIResponseText:x=>x.choices[0].message.content});vm.runInContext(source.slice(start,end),ctx);
 await ctx.fetchAI({url:'https://mock.invalid',key:'test'},[{role:'system',content:'多人场景。阿月、小北、阿南在场。'},{role:'user',content:'小北来了，阿南也在。'}],{shiliActorIds:[2,7],shiliOwnerUid:'11',relationshipScene:'ensemble'});
 assert.equal(sent.messages.filter(m=>m.role==='system').length,1);const sys=sent.messages[0].content;assert.ok(sys.includes('我不信任小北'));assert.ok(sys.includes('我欣赏阿南'));assert.ok(sys.includes('我对阿月仍有敌意'));assert.ok(sys.includes('<story-clock>'));
 const facts=JSON.parse(sys.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);assert.ok(facts.roleKnowledge.find(r=>r.actor.id===2).subjectiveProfiles.every(p=>!p.portrait.includes('我对阿月仍有敌意')));
});

test('saved group reply can update a non-first participant relationship only from their scoped evidence',async()=>{
 const f=setup(),b={kind:'character',id:7};f.data.characters.push({id:7,type:'char',ownerUid:'11',name:'小北'});
 f.root.WanWanMemory={getEnsembleEvidence:async([row],id)=>[{content:id===7?'（言）我不再信任你。':'（言）我知道了。'}]};
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[],{shiliActorIds:[2,7],relationshipScene:'ensemble'});
 const raw='小北\n（言）我不再信任你。<relationship-updates>'+JSON.stringify([{from:b,to:actor,delta:-3,reason:'明确不信任',evidence:'我不再信任你。',addLabels:['戒备'],removeLabels:[]}])+'</relationship-updates>';
 await f.root.RelationshipDynamics.capture(raw,opts);f.data.offlineChats.push({id:12,ownerUid:'11',charId:2,mode:'ensemble',presentCharIds:[2,7],role:'assistant',content:'阿月\n（言）我知道了。\n小北\n（言）我不再信任你。',createdAt:100});
 await f.root.RelationshipDynamics.flush('11');const edge=f.data.relationships.find(e=>e.sourceRef?.id===7&&e.targetRef?.id===2);assert.ok(edge);assert.ok(edge.facets.some(f=>f.label==='戒备'));
});

test('each named person keeps a dossier when two long portraits compete for the same request budget',async()=>{
 const f=setup();f.data.npcCharacters.push({id:'b',ownerUid:'11',name:'小乙'},{id:'c',ownerUid:'11',name:'小丙'});
 const entries=['b','c'].map(id=>({to:{kind:'npc',id},portrait:(id==='b'?'我很反感乙。':'我信任丙。').repeat(4000),knownFacts:[],unknowns:[],sections:[{title:'态度',content:id==='b'?'戒备':'亲近'}]}));f.data.config.push({key:f.root.RelationshipKnowledge.viewsKey('11',actor),value:{entries}});
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:'小乙和小丙都在这里。'}],{charId:2});const facts=JSON.parse(opts.system.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);const views=facts.roleKnowledge[0].subjectiveProfiles;assert.equal(views.length,2);assert.ok(views.every(v=>v.sections.length===1&&v.portrait));assert.ok(JSON.stringify(views).length<=32000);assert.ok((await f.root.RelationshipKnowledge.perspectives('11',actor)).entries.every(e=>e.portrait.length>16000));
});

test('new evidence refreshes an existing impression, retaining older supported dimensions',async()=>{
 const f=setup(),K=f.root.RelationshipKnowledge;f.data.memories.push({id:20,ownerUid:'11',charId:2,sourceAt:100,content:'林夏陪我练琴，我越来越信任她。'});f.root.callAI=async()=>JSON.stringify(output('我知道她会陪我练琴。'));await f.root.RelationshipGeneration.generate('11',actor,{force:true});
 const before=await K.perspectives('11',actor);before.entries[0].sections=[{title:'已知喜好',content:'喜欢钢琴',evidence:'林夏陪我练琴，我越来越信任她。'}];await f.db.config.put({key:K.viewsKey('11',actor),value:before});
 f.data.memories.push({id:21,ownerUid:'11',charId:2,sourceAt:200,content:'林夏陪我练琴，我越来越信任她。后来她也解释了争执。'});f.data.config.find(x=>x.key.startsWith('relmap:seed:')).value.updatedAt=Date.now()-3*864e5;f.root.callAI=async()=>JSON.stringify(output('我仍知道她喜欢钢琴，也听过她解释争执。'));await f.root.RelationshipGeneration.refreshDue('11');const after=await K.perspectives('11',actor);assert.ok(after.entries[0].portrait.includes('解释争执'));assert.equal(after.entries[0].sections[0].content,'喜欢钢琴');assert.equal(after.entries[0].previousImpressions.length,1);
});

test('dense ensemble dossiers compact per actor instead of blocking generation, and saved full profiles stay intact',async()=>{
 const f=setup();
 const actors=Array.from({length:6},(_,i)=>({kind:'character',id:100+i}));
 const targets=Array.from({length:10},(_,i)=>({kind:'npc',id:'target-'+i}));
 for(const a of actors)f.data.characters.push({id:a.id,type:'char',ownerUid:'11',name:'在场角色'+a.id});
 for(const [i,to]of targets.entries())f.data.npcCharacters.push({id:to.id,ownerUid:'11',name:'认识对象'+i});
 for(const a of actors){
  const entries=targets.map((to,i)=>({to,portrait:('角色'+a.id+'对对象'+i+'保持戒备。').repeat(500),
   knownFacts:['一条特别长的已知事实'.repeat(1000)],unknowns:['未确认的事情'.repeat(1000)],
   sections:Array.from({length:12},(_,j)=>({title:j===0?'当前态度':'维度'+j,content:'角色'+a.id+'对对象'+i+'保持戒备。',sourceIds:Array.from({length:100},(_,k)=>'来源'+k)}))}));
  f.data.config.push({key:f.root.RelationshipKnowledge.viewsKey('11',a),value:{entries}});
 }
 const saved=structuredClone(f.data.config);
 const opts=await f.root.RelationshipContextRouter.prepare(f.db,[{role:'user',content:targets.map((_,i)=>'认识对象'+i).join('、')+'都在场。'}],{relationshipActorRefs:actors,relationshipScene:'ensemble'});
 const facts=JSON.parse(opts.system.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);
 assert.equal(facts.roleKnowledge.length,actors.length);
 for(const role of facts.roleKnowledge){
  assert.equal(role.subjectiveProfiles.length,targets.length);
  for(const entry of role.subjectiveProfiles){assert.ok(entry.contextTruncated);assert.ok(entry.portrait.includes('角色'+role.actor.id));assert.ok(entry.portrait.includes('戒备'));}
 }
 assert.ok(facts.roleKnowledge.reduce((sum,r)=>sum+JSON.stringify(r.subjectiveProfiles).length,0)<=32000);
 assert.deepEqual(f.data.config,saved);
});

test('profile budget exhaustion still reaches the normal HTTP generation entry',async()=>{
 const f=setup();
 const actors=Array.from({length:24},(_,i)=>({kind:'character',id:100+i}));
 const targets=Array.from({length:24},(_,i)=>({kind:'npc',id:'target-'+i}));
 for(const a of actors)f.data.characters.push({id:a.id,type:'char',ownerUid:'11',name:'演员'+a.id});
 for(const [i,to]of targets.entries())f.data.npcCharacters.push({id:to.id,ownerUid:'11',name:'对象'+i});
 for(const a of actors)f.data.config.push({key:f.root.RelationshipKnowledge.viewsKey('11',a),value:{entries:targets.map(to=>({to,portrait:'已有自己的判断和戒备',knownFacts:[],unknowns:[],sections:[]}))}});
 const source=fs.readFileSync('js/settings.js','utf8'),start=source.indexOf('async function fetchAI(cfg, messages, opts)'),end=source.indexOf('function readApiFormConfig',start);
 let sent,calls=0;
 f.root.runTrackedChatCompletion=async(_cfg,body)=>{sent=body;calls++;return{choices:[{message:{content:'角色继续当前剧情。'}}]}};
 const ctx=vm.createContext({window:f.root,console,getToolSession:()=>({cache:{}}),getChatCompletionMessage:x=>x.choices[0].message,readAIResponseText:x=>x.choices[0].message.content});
 vm.runInContext(source.slice(start,end),ctx);
 const reply=await ctx.fetchAI({url:'https://mock.invalid',key:'test'},[{role:'user',content:targets.map((_,i)=>'对象'+i).join('、')+'都在场。'}],{relationshipActorRefs:actors,relationshipScene:'ensemble'});
 assert.equal(calls,1);assert.equal(reply,'角色继续当前剧情。');
 const facts=JSON.parse(sent.messages[0].content.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);
 assert.ok(facts.roleKnowledge.some(role=>role.subjectiveProfilesStatus));
 assert.ok(!sent.messages[0].content.includes('请减少本轮在场角色'));
 assert.equal(f.root.RelationshipContextRouter.fitProfile({to:actor,portrait:'态度',sections:[],knownFacts:[],unknowns:[]},1),null);
});
