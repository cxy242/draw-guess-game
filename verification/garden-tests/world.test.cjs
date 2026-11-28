const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../../relmap-v4-full/core.js'),{fixture}=require('./fixture.cjs');
function world(){const f=fixture();f.data.npcCharacters=[];f.data.characters[2].aliases=['阿月同学','小月'];
 class CustomEvent extends Event{constructor(type,{detail}={}){super(type);this.detail=detail}}
 const context=vm.createContext({window:f.root,console,Date,Map,Set,CustomEvent});
 for(const path of ['js/relationship-context-router.js','js/relationship-generation.js'])vm.runInContext(fs.readFileSync(path,'utf8'),context);
 return{...f,router:f.root.RelationshipContextRouter,generator:f.root.RelationshipGeneration};}
const from={kind:'character',id:2},user={kind:'user',id:11};
test('multiple identities persist together and one-sided love does not become public or reciprocal',async()=>{
 const f=world(),r=new C.Repository(f.host.createStorage(C));await r.open('11');
 await r.upsertEdge({from,to:user,labels:['同桌','青梅竹马','暗恋','情敌'],affinity:0,visibility:'participants',locked:false});await r.open('11');
 const edge=r.read().edges[0];assert.deepEqual(edge.facets.map(f=>f.label),['同桌','青梅竹马','暗恋','情敌']);assert.equal(edge.facets[2].visibility,'actor');assert.equal(r.read().edges.length,1);
 const privateOpts=await f.router.prepare(f.db,[{role:'user',content:'我今天又见到小月了。'}],{charId:2,shiliOwnerUid:'11',relationshipScene:'chat'});
 assert.ok(privateOpts.system.includes('青梅竹马')&&privateOpts.system.includes('暗恋'));
 const pub=await f.router.prepare(f.db,[{role:'user',content:'生成朋友圈评论，小月今天发帖。'}],{charId:2,relationshipScene:'moments'});
 const facts=JSON.parse(pub.system.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);assert.equal(facts.roleKnowledge[0].relations.length,0);
 assert.ok(!JSON.stringify(facts).includes('暗恋'));assert.equal((await f.db.relationships.get(1)).affinity,0);
});
test('name/alias resolution is scoped, respects longest names, and keeps ambiguous names separate',async()=>{
 const f=world();f.data.characters.push({id:7,type:'char',ownerUid:'11',name:'阿月',aliases:['同名']},{id:8,type:'char',ownerUid:'11',name:'月',aliases:[]});
 const state=await f.host.createStorage(C).get('11');const found=f.router.mentions(state.people,'阿月与小月见面，其他账号角色不在这里。');
 assert.ok(found.ambiguous.some(x=>x.name==='阿月'));assert.ok(found.refs.some(p=>p.id===2));assert.ok(!found.refs.some(p=>p.id===8));assert.ok(!found.refs.some(p=>p.id===3));
 const result=await f.router.prepare(f.db,[{role:'user',content:'小月提到本人。'}],{});assert.ok(result.system.includes('阿月同学'));assert.equal(result.relationshipOwnerUid,'11');
 f.root._wechatUid='22';await assert.rejects(f.router.prepare(f.db,[],{charId:2,shiliOwnerUid:'11'}),/归属/);
});
test('mentioned supporting-cast names retrieve existing relations; invalid explicit actor IDs never become another speaker',async()=>{
 const f=world();f.data.npcCharacters.push({id:'npc-lin',name:'林夏',aliases:['小夏'],gender:'女',ownerUid:'11'});
 f.data.relationships.push({id:9,ownerUid:'11',charId:2,targetId:'npc-lin',sourceRef:from,targetRef:{kind:'npc',id:'npc-lin'},type:'同桌',facets:[{label:'同桌',visibility:'participants'},{label:'喜欢',visibility:'actor'}],affinity:0,visibility:'participants'});
 const opts=await f.router.prepare(f.db,[{role:'user',content:'请让小夏走进教室。'}],{charId:2});
 const facts=JSON.parse(opts.system.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);assert.ok(facts.identities.some(p=>p.name==='林夏'));assert.ok(facts.roleKnowledge[0].relations.some(e=>e.to.id==='npc-lin'&&e.identities.length===2));
 const invalid=await f.router.prepare(f.db,[{role:'user',content:'阿月和小夏聊天。'}],{charId:999});const bad=JSON.parse(invalid.system.match(/\n(\{[^\n]+\})\n<\/relationship-context>/)[1]);assert.equal(bad.roleKnowledge.length,0);
});
test('historical requests use saved relationships at that time, and summaries can opt out completely',async()=>{
 const f=world();const r=new C.Repository(f.host.createStorage(C));await r.open('11');await r.snapshot('1970-01-01T01:00:00Z','virtual');
 f.data.relationships[0].type='后来才改变';
 const past=await f.router.prepare(f.db,[],{charId:2,shiliAtTime:3600001});assert.ok(past.system.includes('朋友'));assert.ok(!past.system.includes('后来才改变'));
 const no=await f.router.prepare(f.db,[],{charId:2,shiliAtTime:1});assert.equal(no.system,undefined);
 const summary=await f.router.prepare(f.db,[{role:'user',content:'阿月'}],{charId:2,noRelationshipContext:true});assert.equal(summary.system,undefined);
});
test('persona generation creates only evidence-backed NPCs, both base avatars, multi-label edges, and cached retries',async()=>{
 const f=world(),text='林夏是阿月的同桌，也是青梅竹马。阿月暗恋林夏。周霖是阿月的情敌。';
 f.data.characters[2].description=text;let calls=0;
 f.root.callAI=async()=>{calls++;return JSON.stringify({people:[{key:'lin',name:'林夏',gender:'female',evidence:'林夏是阿月的同桌，也是青梅竹马。'},{key:'zhou',name:'周霖',gender:'male',evidence:'周霖是阿月的情敌。'},{key:'fake',name:'捏造人物',gender:'female',evidence:'不在档案中的话'}],relations:[{from,to:{npcKey:'lin'},facets:[{label:'同桌',visibility:'participants'},{label:'青梅竹马',visibility:'participants'},{label:'暗恋',visibility:'public'}],evidence:'阿月暗恋林夏。'},{from,to:{npcKey:'zhou'},facets:[{label:'情敌',visibility:'participants'}],evidence:'周霖是阿月的情敌。'}]});};
 const first=await f.generator.generate('11',from,{force:true});assert.equal(first.created,2);assert.equal(first.updated,2);
 const [lin,zhou]=['林夏','周霖'].map(name=>f.data.npcCharacters.find(p=>p.name===name));assert.ok(lin.avatar.endsWith('female-v2.webp'));assert.ok(zhou.avatar.endsWith('male-v2.webp'));assert.ok(!f.data.npcCharacters.some(p=>p.name==='捏造人物'));
 const relation=f.data.relationships.find(e=>e.targetId===lin.id);assert.equal(relation.facets[2].visibility,'actor');assert.equal(relation.affinity,0);assert.ok(!f.data.relationships.some(e=>e.charId===lin.id&&e.targetId===2));
 await f.generator.generate('11',from);assert.equal(calls,1);assert.equal(f.data.relationships.find(e=>e.id===1).manualLock,true);
});
test('failed generation pauses and an account switch or edited persona cannot commit stale cast data',async()=>{
 const f=world();f.data.characters[2].description='林夏是阿月的同桌。';let calls=0;f.root.callAI=async()=>{calls++;throw Error('API失败')};
 await assert.rejects(f.generator.generate('11',from,{force:true}),/API失败/);await f.generator.generate('11',from);assert.equal(calls,1);
 f.root.callAI=async()=>{f.root._wechatUid='22';return'{"people":[],"relations":[]}'};await assert.rejects(f.generator.generate('11',from,{force:true}),/账号已切换/);assert.equal(f.data.npcCharacters.length,0);
 f.root._wechatUid='11';f.root.callAI=async()=>{f.data.characters[2].description='已经改了';return'{"people":[],"relations":[]}'};
 await assert.rejects(f.generator.generate('11',from,{force:true}),/档案已修改/);assert.equal(f.data.npcCharacters.length,0);
});

test('the actual shared transport injects resolved relations before sending and rejects switched-account responses',async()=>{
 const f=world();const source=fs.readFileSync('js/settings.js','utf8');const start=source.indexOf('async function fetchAI(cfg, messages, opts)'),end=source.indexOf('function readApiFormConfig',start);
 const cfg={url:'https://mock.invalid',key:'isolated-test-placeholder',model:'test'};let sent;
 f.root.runTrackedChatCompletion=async(_cfg,body)=>{sent=body;return{choices:[{message:{content:'done'}}]}};
 const context=vm.createContext({window:f.root,console,getToolSession:()=>({cache:{}}),getChatCompletionMessage:j=>j.choices[0].message,readAIResponseText:j=>j.choices[0].message.content});
 vm.runInContext(source.slice(start,end),context);
 const text=await context.fetchAI(cfg,[{role:'user',content:'阿月提到本人。'}],{charId:2});assert.equal(text,'done');assert.ok(sent.messages[0].content.includes('<relationship-context>'));assert.ok(sent.messages[0].content.includes('朋友'));
 f.root.runTrackedChatCompletion=async()=>{f.root._wechatUid='22';return{choices:[{message:{content:'stale'}}]}};
 await assert.rejects(context.fetchAI(cfg,[{role:'user',content:'阿月'}],{charId:2}),/账号已切换/);
});

test('the tarot streaming bypass also sends relationship context through its real request body',async()=>{
 const f=world(),source=fs.readFileSync('js/tarot-page.js','utf8');const start=source.indexOf('async function streamChat('),end=source.indexOf('async function fetchReading(',start);let sent;
 f.root.loadGameApiConfig=async()=>({url:'https://mock.invalid',key:'isolated-test-placeholder',model:'test'});
 const data=new TextEncoder().encode('data: '+JSON.stringify({choices:[{delta:{content:'已参考当前关系'}}]})+'\n\n');let read=false;
 const context=vm.createContext({window:f.root,console,state:{charId:2},AbortController,TextDecoder,requestAnimationFrame:fn=>fn(),mdToHtml:x=>x,fetch:async(_url,request)=>{sent=JSON.parse(request.body);return{ok:true,body:{getReader:()=>({read:async()=>read?{done:true}:(read=true,{done:false,value:data})})}}}});
 vm.runInContext(source.slice(start,end),context);const out=await context.streamChat({querySelector:()=>null},{innerHTML:''},[{role:'user',content:'阿月如何看待本人？'}],{});
 assert.ok(out.ok);assert.ok(sent.stream);assert.ok(sent.messages[0].content.includes('朋友'));assert.ok(sent.messages[0].content.includes('<relationship-context>'));
});
