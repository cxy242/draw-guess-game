import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const notices=[];
let failWrite=true;
const db={offlineChats:{add:async()=>{if(failWrite)throw Error('磁盘暂不可用');return 1;}},config:{put:async()=>{throw Error('暂存也失败');}}};
const root={_wechatUid:11,toast:text=>notices.push(text)};
const context=vm.createContext({window:root,db,document:{addEventListener(){}},console:{log(){},warn(){},error(){}}});
vm.runInContext(fs.readFileSync('js/ensemble-scene.js','utf8'),context);
vm.runInContext(fs.readFileSync('js/ensemble.js','utf8'),context);
const cast=[{char:{id:2,name:'阿月'}},{char:{id:7,name:'小北'}}];
const state={uid:11,chars:cast,current:cast,sessionId:'session',userName:'我',pendingWrites:[],minWords:200,maxWords:600};
context._state=state;
await assert.rejects(context.saveChatMsg('user','待发送'),/磁盘/);
assert.equal(state.pendingWrites.length,0,'a rejected write must not poison future generations');
failWrite=false;
await context.saveChatMsg('user','重新发送');
assert.equal(state.pendingWrites.length,0);assert.equal(state.saveError,null);
let rejectWrite;
db.offlineChats.add=()=>new Promise((_resolve,reject)=>rejectWrite=reject);
const stale=context.saveChatMsg('user','旧账号的请求');
context._state={uid:22,pendingWrites:[]};root._wechatUid=22;
rejectWrite(Error('旧请求保存失败'));await assert.rejects(stale);
assert.equal(context._state.saveError,undefined,'failed old writes cannot alter the new scene');
context._state=state;root._wechatUid=11;
let displayed='';context.renderSceneDraft=(_page,_key,text)=>{displayed=text;};
await context.preserveSceneDraft({},state,{generatedText:'完整生成原文'});
assert.equal(displayed,'完整生成原文','failed backup writes must still leave the response readable');

root.ActorStory={collect:async()=>new Map(cast.map(({char})=>[char.id,{knowledge:[],plans:[]}])),eligible:()=>[]};
root.WanWanMemory={getEnsembleEvidence:async()=>[]};
context.buildGroupPrompt=async()=> '已知的人设与场景';
const args={owner:11,session:'session',cast,preceding:[],text:'继续',interaction:{autonomous:true},assertScene(){}};
const firstText='{"turns":[{"speakerId":2,"lines":[{"kind":"speech","text":"已经返回的长段原文';
let calls=0;
root.callAI=async(_messages,opts)=>{
 calls++;
 if(calls===2)throw Error('重试时断网');
 try{opts.validateEnsembleTurn(firstText);}catch(error){error.generatedText=firstText;throw error;}
};
await assert.rejects(context.requestSceneRound(args),error=>error.message==='重试时断网'&&error.generatedText===firstText);
assert.equal(calls,2,'format repair is bounded, and a failed retry retains the earlier response');
root.callAI=async(_messages,opts)=>{
 const text=JSON.stringify({turns:[{speakerId:2,lines:[{kind:'action',text:'他看向窗外，继续等雨停。'}]}]});
 opts.validateEnsembleTurn(text);return text;
};
const result=await context.requestSceneRound(args);
assert.ok(result.content.includes('继续等雨停'),'short but valid prose survives editorial checks');
let activeScene=true;
root.callAI=async(_messages,opts)=>{
 const text=JSON.stringify({turns:[{speakerId:2,lines:[{kind:'action',text:'旧场次的回复。'}]}]});
 opts.validateEnsembleTurn(text);
 activeScene=false;
 return text;
};
await assert.rejects(context.requestSceneRound({...args,assertScene(){if(!activeScene)throw Error('账号、会话或在场角色已切换');}}),/已切换/);

// A bookkeeping failure after a successful completion must carry the original response back to the UI.
const settings=fs.readFileSync('js/settings.js','utf8');
const start=settings.indexOf('async function fetchAI(cfg, messages, opts)'),end=settings.indexOf('function readApiFormConfig',start);
let requests=0;
root.runTrackedChatCompletion=async()=>{requests++;return{choices:[{message:{content:'已经完整返回的正文。'}}]};};
root.MemoryJournal={prepare:async(_db,_messages,opts)=>opts,capture:async()=>{throw Error('事项写入失败');}};
Object.assign(context,{getToolSession:()=>({cache:{}}),getChatCompletionMessage:json=>json.choices[0].message,readAIResponseText:json=>json.choices[0].message.content});
vm.runInContext(settings.slice(start,end),context);
await assert.rejects(context.fetchAI({url:'https://mock.invalid',key:'test'},[],{}),error=>error.generatedText==='已经完整返回的正文。');
assert.equal(requests,1);
console.log('PASS 保存失败后可再次生成、切号隔离、暂存失败仍显示原文、格式重试断网保留首轮内容、记账异常保留成功响应');
