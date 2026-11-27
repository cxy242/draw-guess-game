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
 let calls=0,received;f.root.callAI=async(messages,opts)=>{calls++;received=JSON.parse(messages[0].content);assert.equal(opts.maxTokens,12000);return JSON.stringify(output());};
 const result=await f.root.RelationshipGeneration.generate('11',actor,{force:true});
 assert.equal(calls,1);assert.equal(result.memoryCount,2);assert.ok(received.sources.some(x=>x.id==='memory:20'));assert.ok(!JSON.stringify(received).includes('别人的秘密'));assert.ok(!JSON.stringify(received).includes('另一个人的秘密'));assert.ok(!JSON.stringify(received).includes('用户私有秘密'));assert.ok(!JSON.stringify(received).includes('未来秘密'));
 const lin=f.data.npcCharacters.find(x=>x.name==='林夏');assert.ok(lin);assert.equal(f.data.relationships.find(x=>x.targetId===lin.id).affinity,72);
 const K=f.root.RelationshipKnowledge,views=await K.perspectives('11',actor);assert.equal(views.entries[0].portrait,'我记得林夏陪我练琴。');assert.deepEqual(Array.from(views.entries[0].sourceIds),['memory:20']);
 await f.root.RelationshipGeneration.generate('11',actor);assert.equal(calls,1);
 const stamp=f.data.config.find(x=>x.key.startsWith('relmap:seed:'));stamp.value.updatedAt=Date.now()-3*864e5;
 f.root.callAI=async()=>{calls++;return JSON.stringify(output('自动刷新不应该改写这一份认识'));};await f.root.RelationshipGeneration.refreshDue('11');assert.equal(calls,2);assert.equal((await K.perspectives('11',actor)).entries[0].portrait,'我记得林夏陪我练琴。');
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
