import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const copy=x=>x==null?x:structuredClone(x);let uid=11,now=7000,apiCalls=0,choice='direct';const notices=[],events={};
const data={characters:[{id:11,type:'user',name:'月汐'},{id:12,type:'user',name:'面具身份'},{id:7,type:'char',ownerUid:11,name:'艾因'},{id:8,type:'char',ownerUid:11,name:'温景然'}],chats:[{id:5,ownerUid:11,charId:7},{id:6,ownerUid:11,charId:8}],offlineChats:[],config:[]};
const db={};let nextId=1,failAdd=false,failUpdate=false;
for(const [name,rows] of Object.entries(data)){
 const key=name==='config'?'key':'id';function query(index){let out=rows.slice();const q={equals(id){out=out.filter(r=>r[index]===id);return q},anyOf(ids){out=out.filter(r=>ids.some(id=>r[index]===id));return q},filter(fn){out=out.filter(fn);return q},toArray:async()=>copy(out),first:async()=>copy(out[0])};return q}
 db[name]={get:async id=>copy(rows.find(r=>r[key]===id)),toArray:async()=>copy(rows),where:query,async add(row){if(failAdd && name==='offlineChats'){failAdd=false;throw Error('磁盘写入失败')}const r=copy(row);if(r[key]==null)r[key]=name==='offlineChats'?nextId++:rows.length+1;rows.push(r);return r[key]},async update(id,patch){if(failUpdate && name==='offlineChats'){failUpdate=false;throw Error('磁盘写入失败')}const i=rows.findIndex(r=>r[key]===id);if(i<0)return 0;rows[i]={...rows[i],...copy(patch)};return 1},async put(row){const i=rows.findIndex(r=>r[key]===row[key]);if(i<0)rows.push(copy(row));else rows[i]=copy(row)},async bulkDelete(ids){for(let i=rows.length-1;i>=0;i--)if(ids.includes(rows[i][key]))rows.splice(i,1)},async delete(id){await db[name].bulkDelete([id])}};
}
db.transaction=async(_mode,...args)=>{const old=copy(data);try{return await args.at(-1)()}catch(e){for(const k of Object.keys(data))data[k].splice(0,data[k].length,...old[k]);throw e}};
const document={addEventListener:(name,fn)=>events[name]=fn,getElementById:()=>null,querySelectorAll:()=>[]};
const window={db,toast:t=>notices.push(t),getCharacter:async id=>db.characters.get(Number(id)||id),TimeWorld:{getNow:()=>now,isEnabled:()=>true},getAITemperaturePreset:async()=>.5,closePage(){},_wechatCallHelpers:{buildUnifiedChatTimeline:async(_c,_a,_l,_o,opts)=>{lastTimelineOptions=opts;return {textHistory:[{role:'user',content:'看雨'}],loreMessages:[]}}}};
let lastTimelineOptions;Object.defineProperty(window,'_wechatUid',{get:()=>uid});
const context=vm.createContext({window,db,document,console,Date,Set,Map,WeakMap,Math,confirm:()=>true});
let script=fs.readFileSync('js/miss-you.js','utf8'),end=script.lastIndexOf('})()');
script=script.slice(0,end)+`\nwindow.testMissDeep={getOfflineMessages,addOfflineMessage,buildMeetingSummaryMessages,parseMissStatus,generateStatusRegex,generateOfflineReply,saveGeneratedReply,regenerateMissEntry,redoMissEntry,startOfflineAIReply,endCurrentMeet,getMeetRecords,markMeetSummary,updateOpenMessage,archiveMeetRows,isBusy,buildRelatedNpcBlock};\nrefreshOfflineChat=async()=>{};applyMissPending=()=>{};buildOfflineSystemPrompt=async()=> '线下见面';getChatHistoryLimit=async()=>10;showMeetEndModal=async()=>choose();\n`+script.slice(end);
context.choose=()=>typeof choice==='function'?choice():choice;
vm.runInContext(script,context);const api=window.testMissDeep;const chat=data.chats[0],state={view:'chat',ownerUid:11,chat,mode:'meet'},page={_missState:state};
window.callAI=async()=>{apiCalls++;return '新的角色回复'};
function reset(){data.offlineChats.length=0;nextId=1;now=7000;uid=11;notices.length=0;choice='direct'}
function seed(content='看雨',role='user',extra={}){const r={id:nextId++,ownerUid:11,chatId:5,charId:7,mode:'meet',role,content,createdAt:now,realCreatedAt:Date.now(),...extra};data.offlineChats.push(r);return copy(r)}
const settings={statusFormat:'[Place|{{地点}}]\n[Feeling|{{心情}}]',statusFields:['Place','Feeling'],statusRegex:''};
let parsed=api.parseMissStatus('<status>\n[Place|窗边]\n[Feeling|平静]\n</status>\n一起看雨',settings);assert.equal(parsed.text,'一起看雨');assert.equal(parsed.status.fields[0].value,'窗边');
let row=seed('<status>[Place|窗边][Feeling|平静]</status>一起看雨','assistant',{createdAt:1234,speakerName:'艾因',sessionMaskUserId:12,statusFormat:settings.statusFormat,statusFields:settings.statusFields});
let summaries=api.buildMeetingSummaryMessages([row],{});assert.equal(summaries[0].createdAt,1234);assert.equal(summaries[0].speakerName,'艾因');assert.equal(summaries[0].content,'一起看雨');assert.equal(summaries[0].ownerUid,11);
// Imported strings and virtual rewinds must neither hide nor reorder the conversation.
reset();seed('先发','user',{createdAt:9000});seed('后发','assistant',{ownerUid:'11',chatId:'5',charId:'7',createdAt:1000});seed('别的账号','user',{ownerUid:22});seed('群像','assistant',{mode:'ensemble'});let visible=await api.getOfflineMessages(11,5,7,'meet');assert.deepEqual(Array.from(visible,m=>m.content),['先发','后发']);
// Regeneration has no delete-before-network interval. Failed or interrupted calls retain text.
reset();seed('问题');const old=seed('旧回复','assistant');seed('后续问题');const before=copy(data.offlineChats);let resolveAI;window.callAI=()=>new Promise(r=>resolveAI=r);const flight=api.redoMissEntry(page,old);await new Promise(r=>setImmediate(r));assert.ok(resolveAI,notices.join(' | '));assert.deepEqual(data.offlineChats,before);await assert.rejects(api.addOfflineMessage(11,5,7,'meet','user','抢发'),/正在处理/);resolveAI('新的角色回复');await flight;assert.deepEqual(data.offlineChats.map(m=>m.content),['问题','新的角色回复']);assert.deepEqual(Array.from(lastTimelineOptions.excludeOfflineIds),['2','3']);
reset();seed('问题');const old2=seed('旧回复','assistant');window.callAI=async()=>{throw Error('断线')};await api.redoMissEntry(page,old2);assert.deepEqual(data.offlineChats.map(m=>m.content),['问题','旧回复']);
reset();seed('问题');const old3=seed('旧回复','assistant');window.callAI=async()=>{failAdd=true;return '新回复'};await api.redoMissEntry(page,old3);assert.deepEqual(data.offlineChats.map(m=>m.content),['问题','旧回复'],'transaction rolls back deletion if insert fails');
reset();seed('问题');const old4=seed('旧回复','assistant');window.callAI=async()=>{data.offlineChats[0].content='另一个窗口修改';return '新回复'};await api.redoMissEntry(page,old4);assert.deepEqual(data.offlineChats.map(m=>m.content),['另一个窗口修改','旧回复']);
// Cancel releases the operation lock; a modal never permits simultaneous send/continue.
reset();seed();let releaseChoice;choice=()=>new Promise(r=>releaseChoice=r);const ending=api.endCurrentMeet(page);await new Promise(r=>setImmediate(r));assert.ok(releaseChoice,notices.join(' | '));await assert.rejects(api.addOfflineMessage(11,5,7,'meet','user','抢发'),/正在处理/);assert.equal(api.startOfflineAIReply(page),undefined);releaseChoice(null);await ending;assert.equal(api.isBusy(11,5,'meet'),false);assert.ok(!data.offlineChats[0].endedAt);
// Archive before calling AI, keep exact source times, and don't retry an entire failed batch again.
reset();seed('早一点','user',{createdAt:6000});seed('晚一点','assistant',{createdAt:6500});let summaryArgs,summaryCalls=0;choice='summary';window.WanWanMemory={summarizeMeeting:async(...args)=>{summaryCalls++;summaryArgs=args;assert.ok(data.offlineChats.every(m=>m.endedAt&&m.sessionId),'archive is durable before request');return {ok:false,reason:'API断线'}}};
await api.endCurrentMeet(page);assert.equal(summaryCalls,1);assert.equal(summaryArgs[4][0].createdAt,6000);assert.equal(summaryArgs[4][1].createdAt,6500);assert.ok(summaryArgs[6].sourceSnapshot.length===2);assert.ok(data.offlineChats.every(m=>m.meetSummaryStatus==='unsummarized'));assert.ok(notices.some(t=>t.includes('总结失败')));
const firstSession=data.offlineChats[0].sessionId;seed('下一次');choice='direct';await api.endCurrentMeet(page);assert.notEqual(data.offlineChats.at(-1).sessionId,firstSession,'fixed virtual time must not merge meetings');
let records=await api.getMeetRecords(11,5,7,'meet');assert.equal(records.length,2);assert.equal(records[0].messages.at(-1).content,'下一次');
data.offlineChats.forEach(m=>m.realEndedAt=777);records=await api.getMeetRecords(11,5,7,'meet');assert.equal(records[0].messages.at(-1).content,'下一次','same real millisecond must fall back to original message order');
// A failed disk write cannot trigger an API or partially mark a batch ended.
reset();seed();choice='summary';failUpdate=true;summaryCalls=0;await api.endCurrentMeet(page);assert.equal(summaryCalls,0);assert.ok(!data.offlineChats[0].endedAt);assert.equal(api.isBusy(11,5,'meet'),false);
// Summary status updates never recreate deleted or stale source rows.
reset();const saved=seed('已经结束','assistant',{sessionId:'s',endedAt:5000});data.offlineChats.length=0;await assert.rejects(api.markMeetSummary(state,[saved],{ok:true}),/已变更/);assert.equal(data.offlineChats.length,0);
reset();const editable=seed();uid=22;await assert.rejects(api.updateOpenMessage(state,editable,{content:'串账号'}),/账号/);assert.equal(data.offlineChats[0].content,'看雨');uid=11;
// Editing a row while AI is in flight cannot silently overwrite that row.
window.callAI=async()=>{data.offlineChats[0].content='生成期间的新文本';return '过期回复'};await api.startOfflineAIReply(page);assert.equal(data.offlineChats.length,1);assert.equal(data.offlineChats[0].content,'生成期间的新文本');
console.log('PASS 想见你全面流程：原消息时间/面具署名/自定义状态、导入ID、时钟回拨、原文不预删、重回成功与断线/写盘回滚/并发、结束锁/取消/先归档/失败提示/场次唯一、历史原文防复活及跨账号编辑保护');

reset();seed('问题');window.callAI=async()=>'<status>[Location|窗边][Mood|76][Mind|等她开口]</status>';await api.startOfflineAIReply(page);assert.equal(data.offlineChats.length,1);assert.ok(notices.some(t=>t.includes('没有正文')));
console.log('PASS R4：仅状态栏、无正文的模型返回不落成空白消息');

// Rewriting one message preserves later messages and excludes them from the rewrite context.
reset();seed('先前问题');const rewriteTarget=seed('旧消息','assistant');seed('后续问题');
window.callAI=async()=> '重新生成的正文';
await api.regenerateMissEntry(page,rewriteTarget);
assert.deepEqual(data.offlineChats.map(m=>m.content),['先前问题','重新生成的正文','后续问题']);
assert.equal(data.offlineChats[1].id,rewriteTarget.id);
assert.deepEqual(Array.from(lastTimelineOptions.excludeOfflineIds),['2','3']);
reset();seed('问题');const failedTarget=seed('原文','assistant');seed('后续');
window.callAI=async()=>{throw Error('断线')};await api.regenerateMissEntry(page,failedTarget);
assert.deepEqual(data.offlineChats.map(m=>m.content),['问题','原文','后续']);
console.log('PASS 单条重新生成保留后续记录，排除未来上下文，失败保留原文');

// A completed response remains visible if its database write fails, and saving can be retried without another API call.
reset();seed('问题');let recoveryCalls=0;
const pre={textContent:''},retry={hidden:false,disabled:false},removeButton={};
let shownCard=null;
const card={querySelector:selector=>selector==='pre'?pre:selector==='[data-retry]'?retry:removeButton,remove(){shownCard=null}};
const log={querySelector:()=>null,appendChild:node=>{shownCard=node},scrollTop:0,scrollHeight:100};
const recoveryPage={_missState:state,querySelector:selector=>selector==='#miss-chat-log'?log:null};
document.createElement=()=>card;
window.callAI=async()=>{recoveryCalls++;failAdd=true;return '这条生成已经完成，请保留完整正文。'};
await api.startOfflineAIReply(recoveryPage);
assert.equal(data.offlineChats.length,1);assert.ok(shownCard);assert.match(pre.textContent,/完整正文/);assert.equal(retry.hidden,false);
await retry.onclick();
assert.equal(recoveryCalls,1);assert.equal(data.offlineChats.length,2);assert.equal(data.offlineChats[1].content,pre.textContent);assert.equal(shownCard,null);
console.log('PASS 线下正文保存失败时显示原文，重试保存不重复调用 AI');
