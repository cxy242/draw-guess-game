import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const people=[{id:11,type:'user',name:'我'},{id:1,type:'char',ownerUid:11,name:'阿月'},{id:2,type:'char',ownerUid:11,name:'小星'}];
const memories=[],runs=[], config=new Map();
const db={
 characters:{get:async id=>people.find(c=>String(c.id)===String(id)),toArray:async()=>people},
 chats:{get:async id=>({id,ownerUid:11,charId:id===21?1:2})},
 config:{get:async k=>config.get(k),put:async r=>config.set(r.key,r),delete:async k=>config.delete(k)},
 memories:{where:()=>({equals:()=>({filter:()=>({toArray:async()=>[]})})}),bulkAdd:async rows=>rows.map((r,i)=>{memories.push(r);return i+1})},
 memoryRuns:{where:()=>({equals:()=>({filter:()=>({first:async()=>null})})}),add:async r=>runs.push(r)},
 transaction:async(_mode,...args)=>args.pop()()
};
const window={_wechatUid:'11',WanWanRuntime:{withLock:async(_k,fn)=>fn()},getAITemperaturePreset:async()=>0.5};
const context={window,db,console,Date,Math,Set,Map,fetch:async()=>({}),localStorage:{getItem:()=>null},sessionStorage:{getItem:()=>null}};
vm.runInNewContext(fs.readFileSync('js/memory.js','utf8'),context);
const prompts=[];
window.callMemoryAI=async messages=>{prompts.push(messages[0].content);return JSON.stringify({memories:[{title:'见面',content:'【当前状态】阿月和小星在场。'}]})};
const source=[
 {id:1,ownerUid:11,role:'user',speakerName:'我',content:'你们好',createdAt:1000,presentCharIds:[1,2]},
 {id:2,ownerUid:11,role:'assistant',content:'阿月\n（心）喜欢雨\n（言）你好\n小星\n（心）藏着礼物\n（动）挥手\n未知旁白\n（言）不应归属\n阿月\n（动）开门',createdAt:1200,presentCharIds:[1,2]},
 {id:3,ownerUid:11,role:'assistant',content:'小星\n（言）再见',createdAt:1400,presentCharIds:[2]},
 {id:4,ownerUid:22,role:'assistant',content:'阿月\n（心）隔壁账号秘密',createdAt:1500,presentCharIds:[1,2]},
 {id:5,ownerUid:11,role:'assistant',content:'阿月\n（心）未来秘密',createdAt:8000,presentCharIds:[1,2]}
];
let result=await window.WanWanMemory.summarizeMeeting(21,1,11,'session-a',source,2000,{sourceType:'ensemble'});
assert.equal(result.ok,true);assert.match(prompts[0],/喜欢雨|开门/);
assert.doesNotMatch(prompts[0],/藏着礼物|再见|不应归属|隔壁账号秘密|未来秘密/);
assert.ok(memories.some(m=>m.sourceType==='ensemble'&&m.charId===1));
result=await window.WanWanMemory.summarizeMeeting(22,2,11,'session-b',source,2000,{sourceType:'ensemble'});
assert.equal(result.ok,true);assert.match(prompts[1],/藏着礼物|再见/);
assert.doesNotMatch(prompts[1],/喜欢雨|未来秘密/);
window.callMemoryAI=async()=>{window._wechatUid='22';return JSON.stringify({memories:[{title:'错误',content:'错误'}]})};
await assert.rejects(()=>window.WanWanMemory.summarizeMeeting(21,1,11,'session-switch',source,2000,{sourceType:'ensemble'}),/账号已切换/);
assert.equal(memories.length,2);
const ensembleContext=vm.createContext({window:{},document:{addEventListener:()=>{}},console});
vm.runInContext(fs.readFileSync('js/ensemble.js','utf8'),ensembleContext);
const parsed=ensembleContext.parseNarrationSegments('未署名的开场\n阿月\n（言）我在这里',[{char:people[1]}]);
assert.equal(parsed[0].name,'未归属叙述');
assert.equal(parsed[1].name,'阿月');
console.log('PASS 群像双角色私有心声、在场时间、旁白、跨账号及生成中切号隔离');

vm.runInContext(fs.readFileSync('js/ensemble-scene.js','utf8'),context);
const scene=window.EnsembleScene;
const sameNameCast=[{char:{id:1,name:'同名',avatar:'/a.png'}},{char:{id:2,name:'同名',avatar:'/b.png'}}];
const raw=JSON.stringify({turns:[{speakerId:2,lines:[{kind:'speech',text:'这段只有我在说话。'},{kind:'thought',text:'只有小星知道的内心话'}]}]});
const turn=scene.parse(raw,sameNameCast,false);
assert.equal(turn.sceneTurns[0].speakerId,2);
assert.throws(()=>scene.parse(raw.replace('"speakerId":2','"speakerId":"2"'),sameNameCast,false),/发言者/);
assert.throws(()=>scene.parse(raw,sameNameCast,true),/开场处境/);
window._wechatUid='11';
const scoped=await window.WanWanMemory.getEnsembleEvidence([{...turn,id:8,ownerUid:11,role:'assistant',createdAt:1200,presentCharIds:[1,2]}],1,11,2000);
assert.equal(scoped.length,1);assert.equal(scoped[0].speakerId,2);
assert.doesNotMatch(scoped[0].content,/内心话/);
assert.equal(scene.storedTurns({...turn,content:'手动编辑后'}),null);
console.log('PASS 群像同名角色按类型化ID区分、缺失前情及错误ID不落库、记忆沿用实际发言人');

const autonomous={autonomous:true,pending:null};
const lead={speakerId:1,targetId:2,lines:[{kind:'action',text:'把钥匙递给对方。'}]};
const response={speakerId:2,targetId:1,replyTo:0,lines:[{kind:'speech',text:'钥匙你留着，我不去了。'}]};
const encode=(...turns)=>JSON.stringify({turns});
assert.throws(()=>scene.parse(encode(lead,{...response,lines:[{kind:'thought',text:'不想回答。'}]}),sameNameCast,false,autonomous),/缺少角色之间的回应/);
assert.throws(()=>scene.parse(encode({...lead,targetId:1},response),sameNameCast,false,autonomous),/缺少角色之间的回应/);
assert.equal(scene.parse(encode(lead,response),sameNameCast,false,autonomous).sceneTurns[1].replyTo,0);
const open=scene.parse(JSON.stringify({turns:[lead],handoff:0}),sameNameCast,false,{autonomous:false});
assert.equal(open.sceneHandoff,0);
const pending=scene.pendingExchange(open,sameNameCast);
assert.equal(pending.from,1);assert.equal(pending.to,2);assert.match(pending.cue,/递给对方/);
assert.equal(scene.pendingExchange(open,[sameNameCast[0]]),null);
assert.equal(scene.pendingExchange({...open,content:'重写后的原文'},sameNameCast),null);
assert.throws(()=>scene.parse(encode(lead,response),sameNameCast,false,{autonomous:true,pending}),/没有接住/);
assert.equal(scene.parse(encode({...response,replyTo:'previous'}),sameNameCast,false,{autonomous:true,pending}).sceneTurns[0].replyTo,'previous');
console.log('PASS 群像接力需要可见的双向动作或台词、续写真正待回应原文、离场和编辑失效');

vm.runInContext(fs.readFileSync('js/memory-chronology.js','utf8'),context);
vm.runInContext(fs.readFileSync('js/actor-story.js','utf8'),context);
const story=window.ActorStory;
const timeZone='Asia/Shanghai';
const evening=Date.parse('2026-12-01T21:00:00+08:00'), morning=Date.parse('2026-12-02T08:00:00+08:00');
const loggedPlan={id:21,table:'wechat',content:'我觉得小星今天没说实话。明早准备试探一下他。',createdAt:evening,timeMode:'virtual'};
const [plan]=story.plansFrom(loggedPlan,1,[{id:2,aliases:['小星']}],timeZone);
assert.equal(plan.targetId,2);
assert.equal(story.planPhase(plan,{story:evening,real:morning,timeZone}),'waiting');
assert.equal(story.planPhase(plan,{story:morning,real:evening,timeZone}),'ready');
assert.equal(story.planPhase(plan,{story:morning+720e5,real:morning,timeZone}),'overdue');
assert.equal(story.plansFrom(loggedPlan,1,[],timeZone).length,0,'an absent target leaves the source intact and cannot trigger this cast');
assert.equal(story.plansFrom({...loggedPlan,content:'小星跟我说：“我明早准备试探小星。”'},1,[{id:2,aliases:['小星']}],timeZone).length,0,'retelling does not create a personal plan');
const answer='昨晚你从哪边进的门？';
const status={id:plan.id,status:'attempted',evidence:answer};
assert.equal(story.ownOutcome(status,plan,{speakerId:1,targetId:2,lines:[{kind:'thought',text:answer}]},timeZone,morning),null);
assert.equal(story.ownOutcome(status,plan,{speakerId:1,targetId:2,lines:[{kind:'speech',text:answer,privateTo:[]}]},timeZone,morning),null);
assert.equal(story.ownOutcome(status,plan,{speakerId:1,targetId:2,lines:[{kind:'speech',text:answer}]},timeZone,morning).status,'attempted');
const defer='等到明天上午再找小星。';
assert.equal(story.ownOutcome({id:plan.id,status:'deferred',evidence:defer},plan,{speakerId:1,lines:[{kind:'thought',text:defer}]},timeZone,morning).reschedule.day,'2026-12-03');
console.log('PASS 个人计划按原话日期和虚拟时钟到期、对象缺席不触发、真实尝试需要目标可感知、改期保留');

assert.deepEqual(Array.from(scene.userAudience('我悄悄对小星说：这一句只给你。',[{char:people[1]},{char:people[2]}])),[2]);
assert.throws(()=>scene.userAudience('我悄悄对同名说：保密',sameNameCast),/无法确认/);
assert.throws(()=>scene.parse(encode({speakerId:1,lines:[{kind:'action',text:'把信藏进柜子。',privateTo:'2'}]}),sameNameCast,false),/知情范围/);

const sameScene=scene.sceneFrame([
 {role:'user',content:'地点：教室。'},
 {role:'user',content:'现在是早上。'},
 {role:'user',content:'我记得上次我们在礼堂。'},
 {role:'user',content:'地点：图书馆。',storyUserAudience:[1]}
]);
assert.equal(sameScene.location,'教室');
assert.equal(sameScene.timeOfDay,'早上');
assert.equal(scene.sceneFrame([{role:'user',content:'我们到了图书馆。'}]).location,'图书馆');
assert.equal(scene.sceneFrame([{role:'user',content:'我们在礼堂吗？'}]).location,null);
const privateCue={speakerId:1,lines:[{kind:'thought',text:'此处是心声'},{kind:'speech',text:'悄悄话',privateTo:[2]},{kind:'action',text:'推开门'}]};
assert.equal(scene.cueFor(privateCue,3),'推开门');
assert.equal(scene.cueFor(privateCue,2),'悄悄话\n推开门');
console.log('PASS 群像共享地点与时段，回忆和悄悄话不换场，接话只携带角色能感知的内容');

const meetingCast=['阿月','小北','阿南'].map((name,i)=>({char:{id:i+1,name}}));
for (const [utterance,ids] of [
  ['那我们一起去吧。',[1,2,3]],
  ['小北、阿月，那我们一起去吧。',[2,1]],
  ['阿月，你记得上次在礼堂发生的事吗？',[1]],
  ['小北你愿意和我一起去吗？',[2]],
  ['接下来我们去哪儿？',[1,2,3]],
  ['能不能一起去呀？',[1,2,3]],
  ['大家觉得怎么样',[1,2,3]],
  ['现在是早上。',[]],
  ['你们继续说。',[]],
  ['我记得他说过“那我们一起去吧”。',[]]
]) assert.deepEqual(Array.from(scene.userReplyTargets(utterance,meetingCast)),ids,utterance);
assert.deepEqual([...scene.userReplyTargets('阿月，我有点担心小北。',meetingCast)],[1]);
const floor = (text,rows=[],mode) => scene.floorFor(rows,text==null ? null :
  {role:'user',content:text,sceneFloor:mode}, meetingCast);
for (const text of ['我有点难过','怎么了？','等一下','那我呢','好啊','小北，我想和阿月谈谈']) assert.equal(floor(text),'speak');
for (const text of ['现在是早上。','阿南走到窗边。','时间：中午。地点：礼堂。','（大家坐下）']) assert.equal(floor(text),'stage');
for (const text of ['我先听一下','你们继续说','不用管我']) assert.equal(floor(text),'listen');
assert.equal(floor('我有点难过',[],'stage'),'stage');
const pairTurns=[{speakerId:1,name:'阿月',targetId:2,lines:[{kind:'speech',text:'稍等。'}]},
  {speakerId:2,name:'小北',targetId:1,lines:[{kind:'speech',text:'你想等谁？'}]}];
const hand=scene.openQuestion(pairTurns);
const paired={role:'assistant',sceneHandoff:hand,sceneTurns:pairTurns,content:scene.serialize(pairTurns),
  createdAt:1,sceneBriefs:[{actorId:2,stance:'着急',next:'等人',people:[{targetId:1,feeling:'戒备'},
    {targetId:null,feeling:'想依靠'},{targetId:'1',feeling:'无效ID'},{targetId:2,feeling:'自己'}]}]};
assert.equal(hand,1);
assert.equal(scene.pendingExchange(paired,meetingCast).to,1);
assert.equal(scene.openQuestion([{...pairTurns[1],lines:[{kind:'speech',text:'你呢？',toUser:true}]}]),null);
assert.equal(floor(null,[paired]),'include');
assert.equal(floor(null,[{role:'user',content:'我先听'},paired,{role:'user',storyUserAudience:[1],content:'帮我'}]),'listen');
const roster=meetingCast.map(c=>c.char);
const carry=scene.carryFor([paired],2,roster,String);
assert.equal(carry.people.length,2);
assert.equal(carry.people[0].feeling,'戒备');
assert.equal(carry.people[1].feeling,'想依靠');
assert.equal(scene.carryFor([paired],1,roster,String),null);
assert.equal(scene.carryFor([{...paired,content:'已修改'}],2,roster,String),null);
const edge=(id,owner,affinity)=>({from:{kind:'character',id},to:{kind:'user',id:owner},affinity});
assert.equal(scene.familiarVoice(meetingCast,[edge(2,7,98),edge(3,8,90),edge(1,8,72)],8,new Map()),3);
console.log('PASS 群像点名与话题区分、旁听与重新参与、对人态度隔离和跨轮接问');
for (const [min,max] of [[0,100],[70,60],[50.5,100],[50,6001],['',100],[NaN,100]]) {
  assert.throws(()=>scene.wordLimits(min,max),/字数/);
}
const exact=scene.wordLimits(50,50);
const sample=[{lines:[{text:'中 文。\nA B😀'}]}];
assert.equal(scene.wordCount(sample),6);
assert.equal(scene.wordCount([{name:'不计姓名',lines:[{text:'文',kind:'thought'}]}]),1);
assert.throws(()=>scene.checkWords(sample,exact),e=>e.ensembleLength===true);
assert.equal(scene.checkWords([{lines:[{text:'文'.repeat(50)}]}],exact),50);
assert.throws(()=>scene.checkWords([{lines:[{text:'文'.repeat(51)}]}],exact),/51/);
console.log('PASS 群像正文计数、上下限验证、整轮上下限检查');
const answerTurn=scene.parse(encode({speakerId:1,lines:[{kind:'action',text:'朝用户点头。',toUser:true}]}),meetingCast,false);
assert.equal(answerTurn.sceneTurns[0].lines[0].toUser,true);
const innerTurn=scene.parse(encode({speakerId:1,lines:[{kind:'thought',text:'心里同意。',toUser:true}]}),meetingCast,false);
assert.equal(innerTurn.sceneTurns[0].lines[0].toUser,undefined);
console.log('PASS 群像辨别集体邀请、点名提问、场景说明与转述，心声不能当作对用户的回答');

// Editorial requirements guide the prompt, but do not erase returned prose.
const prose='他望向窗外，暂时没有开口。'.repeat(450);
const preserved=scene.parse(JSON.stringify({turns:[{speakerId:1,lines:[{kind:'action',text:prose}]}]}),sameNameCast,false,{autonomous:true,acceptProse:true});
assert.equal(preserved.sceneTurns[0].lines[0].text,prose);
console.log('PASS 无接话的有效动作保留，长正文不在四千字处截断');
