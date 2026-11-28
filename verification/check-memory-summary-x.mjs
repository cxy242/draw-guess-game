import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const posts=[
  {id:'x1',ownerUid:11,authorId:'11',content:'今天给花浇水',createdAt:new Date(1000).toISOString()},
  {id:'x2',ownerUid:11,authorId:'anon_x2',realAuthorId:'11',isAnonymous:true,content:'匿名内容',createdAt:new Date(1100).toISOString()},
  {id:'x3',ownerUid:22,authorId:'22',content:'别的账号',createdAt:new Date(1200).toISOString()},
  {id:'x4',ownerUid:11,authorId:'11',content:'未来内容',createdAt:new Date(9000).toISOString()}
];
const msgs=[{id:1,chatId:5,role:'user',content:'你好',createdAt:2000}];
const memories=[],runs=[],config=new Map(),people=[{id:11,type:'user',name:'我'},{id:7,type:'char',ownerUid:11,name:'月月'},{id:8,type:'char',ownerUid:11,name:'星星'}];
const db={
  config:{get:async k=>config.get(k),put:async r=>config.set(r.key,structuredClone(r)),delete:async k=>config.delete(k)},
  chats:{get:async id=>String(id)==='5'?{id:5,ownerUid:11,charId:7}:String(id)==='6'?{id:6,ownerUid:11,charId:8}:null},
  characters:{get:async id=>people.find(p=>String(p.id)===String(id))},
  messages:{where:()=>({equals:id=>({sortBy:async()=>structuredClone(msgs.filter(m=>String(m.chatId)===String(id)))})})},
  xPosts:{where:k=>({anyOf:ids=>({toArray:async()=>structuredClone(posts.filter(p=>ids.map(String).includes(String(p[k]))))})}),get:async id=>posts.find(p=>p.id===id)},
  memories:{where:index=>({equals:key=>({filter:fn=>({toArray:async()=>structuredClone(memories.filter(m=>index==='[ownerUid+charId]'?String(m.ownerUid)===String(key[0])&&String(m.charId)===String(key[1]):true).filter(fn))})})}),bulkAdd:async rows=>rows.map(r=>{const id=memories.length+1;memories.push({...r,id});return id}),add:async r=>{const id=memories.length+1;memories.push({...r,id});return id},get:async id=>memories.find(m=>m.id===id),update:async(id,patch)=>Object.assign(memories.find(m=>m.id===id),patch)},
  memoryRuns:{add:async r=>{runs.push(r);return runs.length},get:async id=>runs[id-1],update:async(id,patch)=>Object.assign(runs[id-1],patch)},
  transaction:async(_mode,...args)=>args.pop()()
};
const window={_wechatUid:'11',WanWanRuntime:{now:()=>3000,withLock:async(_k,fn)=>fn()},getAITemperaturePreset:async()=>0.5};
const context={window,db,console,Date,Math,Set,fetch:async()=>({}),sessionStorage:{getItem:()=>null},localStorage:{getItem:()=>null}};
vm.runInNewContext(fs.readFileSync('js/memory.js','utf8'),context);
let prompts=[];window.callMemoryAI=async messages=>{prompts.push(messages[0].content);return JSON.stringify({memories:[{title:'聊天',content:'2026年11月14日上午9点00分我和月月聊天。'}]})};
const api=window.WanWanMemory;
let result=await api.summarizeNow(5,7,11);
assert.equal(result.ok,true);assert.match(prompts[0],/今天给花浇水/);assert.doesNotMatch(prompts[0],/匿名内容|别的账号|未来内容/);
assert.equal(memories.filter(m=>m.sourceType==='x').length,1);assert.equal(memories.find(m=>m.sourceType==='x').sourceId,'x1');
assert.equal(config.get('chatLongMemory_5').value.lastSeenXPost.id,'x1');
assert.ok(config.has('memoryLastSummaryAt:11'));assert.ok(!config.has('memoryLastSummaryAt'));
msgs.push({id:10,chatId:6,role:'user',content:'星星你好',createdAt:3000});
result=await api.summarizeNow(6,8,11);assert.equal(result.ok,true);
assert.equal(memories.filter(m=>m.sourceId==='x1'&&m.charId===8).length,1);
assert.equal(config.get('chatLongMemory_6').value.lastSeenXPost.id,'x1');
msgs.push({id:2,chatId:5,role:'user',content:'又聊了',createdAt:5000});
result=await api.summarizeNow(5,7,11);assert.equal(result.ok,true);assert.equal(memories.filter(m=>m.sourceType==='x'&&m.charId===7).length,1);
posts.push({id:'x5',ownerUid:11,authorId:'11',content:'新帖子',createdAt:new Date(6000).toISOString()});
msgs.push({id:3,chatId:5,role:'user',content:'再聊',createdAt:7000});
window.callMemoryAI=async()=>{throw Error('API 失败')};
result=await api.summarizeNow(5,7,11);assert.equal(result.ok,false);assert.equal(config.get('chatLongMemory_5').value.lastSeenXPost.id,'x1');
const failedRunId=runs.length;
memories.push({id:memories.length+1,ownerUid:22,charId:8,content:'不属于当前账号'});
await assert.rejects(api.retrySummary(failedRunId,memories.length),/目标记忆/);
window.callMemoryAI=async()=>{window._wechatUid='22';return JSON.stringify({memories:[{title:'重算',content:'有效'}]})};
await assert.rejects(api.retrySummary(failedRunId),/账号已切换/);
assert.equal(runs[failedRunId-1].status,'failed');
window._wechatUid='11';window.callMemoryAI=async()=>JSON.stringify({memories:[{title:'成功重试',content:'2026年11月14日上午9点00分我与月月聊天。'}]});
result=await api.retrySummary(failedRunId);assert.equal(result.ok,true);
assert.equal(runs[failedRunId-1].status,'success');assert.equal(config.get('chatLongMemory_5').value.lastSeenXPost.id,'x5');
assert.equal(memories.filter(m=>m.sourceId==='x5').length,1);
posts.push({id:'x6',ownerUid:11,authorId:'11',content:'会被删除',createdAt:new Date(8000).toISOString()});
msgs.push({id:4,chatId:5,role:'user',content:'继续聊',createdAt:10000});
window.callMemoryAI=async()=>{posts.splice(posts.findIndex(p=>p.id==='x6'),1);return JSON.stringify({memories:[{title:'过期',content:'2026年11月14日上午9点00分聊天。'}]})};
await assert.rejects(api.summarizeNow(5,7,11),/帖子已修改/);
assert.equal(config.get('chatLongMemory_5').value.lastSummarizedMessageId,3);
assert.equal(memories.filter(m=>m.sourceId==='x6').length,0);
window._wechatUid='22';await assert.rejects(api.summarizeNow(5,7,11),/账号/);assert.equal(config.get('chatLongMemory_5').value.lastSeenXPost.id,'x5');
console.log('PASS 用户公开 X 帖分别进入两角色的下一次总结及记忆；匿名/其他账号/未来隔离；重复、失败与重试写入安全');
